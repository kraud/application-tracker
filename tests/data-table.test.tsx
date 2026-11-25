// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { DataTable } from "@/components/applications/DataTable";
import type { ComponentProps } from "react";
import { makeApplication } from "./support-data";

function renderTable(overrides: Partial<ComponentProps<typeof DataTable>> = {}) {
  const props: ComponentProps<typeof DataTable> = {
    data: [
      makeApplication(),
      makeApplication({ id: "app-2", company: "Initech", position_title: "Designer" }),
    ],
    search: "",
    statusFilter: "",
    companyFilter: [],
    includeArchived: false,
    savingStatus: {},
    onView: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(async () => {}),
    onStatusChange: vi.fn(),
    onNew: vi.fn(),
    onFileClick: vi.fn(),
    ...overrides,
  };
  render(<DataTable {...props} />);
  return props;
}

const row = (company: string) => screen.getByRole("row", { name: new RegExp(company) });

describe("DataTable", () => {
  it("opens the read-only view from the view button and from the position title", () => {
    const props = renderTable();
    fireEvent.click(screen.getByRole("button", { name: "View Globex application" }));
    fireEvent.click(screen.getByRole("button", { name: "Designer" }));
    expect(props.onView).toHaveBeenNthCalledWith(1, "app-1");
    expect(props.onView).toHaveBeenNthCalledWith(2, "app-2");
    expect(props.onEdit).not.toHaveBeenCalled();
  });

  it("shows the pending status with a saving indicator, on that row only", () => {
    renderTable({ savingStatus: { "app-1": "Offer" } });
    const status = within(row("Globex")).getByRole("combobox", { name: "Status for Globex" });
    expect(status.textContent).toContain("Offer");
    expect(status.hasAttribute("disabled") || status.getAttribute("data-disabled") !== null).toBe(true);
    expect(within(row("Globex")).getByRole("status", { name: "Saving status" })).toBeTruthy();
    expect(within(row("Initech")).queryByRole("status")).toBeNull();
  });
});
