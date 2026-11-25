// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ApplicationSheet } from "@/components/applications/ApplicationSheet";
import type { ComponentProps } from "react";
import { makeApplication } from "./support-data";

// A server action: it needs a request and a database, neither of which exist here.
vi.mock("@/lib/actions/cvs", () => ({ listCvs: async () => [] }));

function renderSheet(overrides: Partial<ComponentProps<typeof ApplicationSheet>> = {}) {
  const props: ComponentProps<typeof ApplicationSheet> = {
    open: true,
    editing: makeApplication(),
    companies: ["Globex"],
    onClose: vi.fn(),
    onSave: vi.fn(async () => {}),
    ...overrides,
  };
  const view = render(<ApplicationSheet {...props} />);
  return { props, rerender: (next: typeof overrides) => view.rerender(<ApplicationSheet {...props} {...next} />) };
}

const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;

describe("ApplicationSheet", () => {
  it("shows that it is saving and cannot be dismissed meanwhile", async () => {
    let finish!: () => void;
    const { props } = renderSheet({
      onSave: vi.fn(() => new Promise<void>((resolve) => (finish = resolve))),
    });
    fireEvent.click(button("Save Changes"));

    await waitFor(() => expect(button(/saving/i).disabled).toBe(true));
    expect(button("Cancel").disabled).toBe(true);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(props.onClose).not.toHaveBeenCalled();

    finish();
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
  });

  it("stays open and usable when saving fails", async () => {
    const { props } = renderSheet({
      onSave: vi.fn(async () => {
        throw new Error("offline");
      }),
    });
    fireEvent.click(button("Save Changes"));

    await waitFor(() => expect(props.onSave).toHaveBeenCalled());
    await waitFor(() => expect(button("Save Changes").disabled).toBe(false));
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it("keeps the pre-filled values when it opens", () => {
    const prefill = { company: "Acme Corp", positionTitle: "Engineer", jobUrl: "https://example.com" };
    const { rerender } = renderSheet({ open: false, editing: null });
    rerender({ open: false, editing: null, prefill });
    rerender({ open: true, editing: null, prefill });
    expect((screen.getByLabelText("Position *") as HTMLInputElement).value).toBe("Engineer");
    expect((screen.getByLabelText("Job URL") as HTMLInputElement).value).toBe("https://example.com");
  });
});
