import { describe, it, expect, vi } from "vitest";
import { saveApplication, type SaveApplicationDeps } from "@/lib/save-application";
import type { ApplicationInput } from "@/lib/validation";

const input: ApplicationInput = {
  company: "Globex",
  positionTitle: "Backend Engineer",
  status: "Applied",
};
const pdf = new File(["%PDF"], "cv.pdf", { type: "application/pdf" });
const noFiles = { cvFile: undefined, coverLetterFile: undefined };

function fakeDeps(overrides: Partial<SaveApplicationDeps> = {}): SaveApplicationDeps {
  return {
    create: vi.fn(async () => ({ id: "new-id" })),
    update: vi.fn(async () => {}),
    copyLibraryCv: vi.fn(async (_cvId, appId) => `u/${appId}/cv.pdf`),
    uploadFile: vi.fn(async (appId, kind) => `u/${appId}/${kind}.pdf`),
    removeFile: vi.fn(async () => {}),
    ...overrides,
  };
}

describe("saveApplication", () => {
  it("creates the application, uploads its files and records their paths", async () => {
    const deps = fakeDeps();
    const result = await saveApplication(
      { input, files: { cvFile: pdf, coverLetterFile: pdf } },
      deps,
    );
    expect(result).toEqual({ filesFailed: false });
    expect(deps.update).toHaveBeenCalledWith("new-id", {
      cvFilePath: "u/new-id/cv.pdf",
      coverLetterFilePath: "u/new-id/cover_letter.pdf",
    });
  });

  it("uses the library CV instead of an uploaded one", async () => {
    const deps = fakeDeps();
    await saveApplication(
      { input, files: { cvFile: pdf, coverLetterFile: undefined }, libraryCvId: "lib-1" },
      deps,
    );
    expect(deps.copyLibraryCv).toHaveBeenCalledWith("lib-1", "new-id");
    expect(deps.uploadFile).not.toHaveBeenCalled();
  });

  it("clears the path of a file removed while editing", async () => {
    const deps = fakeDeps();
    await saveApplication(
      { editingId: "app-1", input, files: { cvFile: "remove", coverLetterFile: undefined } },
      deps,
    );
    expect(deps.removeFile).toHaveBeenCalledWith("app-1", "cv");
    expect(deps.update).toHaveBeenLastCalledWith("app-1", { cvFilePath: null });
    expect(deps.create).not.toHaveBeenCalled();
  });

  it("fails when the application itself cannot be saved", async () => {
    const deps = fakeDeps({
      create: vi.fn(async () => {
        throw new Error("offline");
      }),
    });
    await expect(saveApplication({ input, files: noFiles }, deps)).rejects.toThrow("offline");
  });

  // Saving again would create a second copy, so this must not look like a failed save.
  it("reports a new application whose files failed as saved without files", async () => {
    const deps = fakeDeps({
      uploadFile: vi.fn(async () => {
        throw new Error("too large");
      }),
    });
    const result = await saveApplication(
      { input, files: { cvFile: pdf, coverLetterFile: undefined } },
      deps,
    );
    expect(result).toEqual({ filesFailed: true });
  });

  it("fails an edit whose upload fails, so it can be retried", async () => {
    const deps = fakeDeps({
      uploadFile: vi.fn(async () => {
        throw new Error("too large");
      }),
    });
    await expect(
      saveApplication(
        { editingId: "app-1", input, files: { cvFile: pdf, coverLetterFile: undefined } },
        deps,
      ),
    ).rejects.toThrow("too large");
  });
});
