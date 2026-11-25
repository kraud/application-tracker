// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ApplicationDetailsDialog } from "@/components/applications/ApplicationDetailsDialog";
import type { Application } from "@/lib/validation";
import { makeApplication } from "./support-data";

function renderDialog(application: Application) {
  const handlers = { onClose: vi.fn(), onEdit: vi.fn(), onFileClick: vi.fn() };
  render(<ApplicationDetailsDialog application={application} {...handlers} />);
  return handlers;
}

describe("ApplicationDetailsDialog", () => {
  it("shows every detail without any editable field", () => {
    renderDialog(
      makeApplication({
        job_url: "https://example.com/job",
        follow_up_date: "2026-12-01",
        contact_name: "Dana Smith",
        contact_email: "dana@example.com",
        notes: "First line\nSecond line",
      }),
    );
    const text = screen.getByRole("dialog").textContent;
    for (const value of ["Globex", "Backend Engineer", "Applied", "2026-11-02", "2026-12-01", "Dana Smith", "Second line"]) {
      expect(text).toContain(value);
    }
    expect(screen.getByRole("link", { name: "https://example.com/job" }).getAttribute("href")).toBe("https://example.com/job");
    expect(screen.getByRole("link", { name: "dana@example.com" }).getAttribute("href")).toBe("mailto:dana@example.com");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("does not turn a non-web job URL into a link", () => {
    renderDialog(makeApplication({ job_url: "javascript:alert(1)" }));
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("dialog").textContent).toContain("javascript:alert(1)");
  });

  it("offers the attached files and a way into editing", () => {
    const application = makeApplication({ cv_file_path: "u/app-1/cv.pdf" });
    const handlers = renderDialog(application);
    fireEvent.click(screen.getByRole("button", { name: "Open CV" }));
    expect(handlers.onFileClick).toHaveBeenCalledWith("app-1", "cv");
    expect(screen.queryByRole("button", { name: "Open cover letter" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(handlers.onEdit).toHaveBeenCalledWith(application);
  });
});
