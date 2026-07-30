import { describe, it, expect } from "vitest";
import { uniqueCompanies } from "@/lib/validation";

describe("uniqueCompanies", () => {
  it("returns sorted unique non-empty companies", () => {
    const result = uniqueCompanies([
      { company: "Stripe" },
      { company: "Google" },
      { company: "Apple" },
    ]);
    expect(result).toEqual(["Apple", "Google", "Stripe"]);
  });

  it("deduplicates case-sensitively and sorts case-insensitively", () => {
    const result = uniqueCompanies([
      { company: "Stripe" },
      { company: "stripe" },
      { company: "" },
      { company: "Google" },
    ]);
    // Case-sensitive dedup keeps both casings; case-insensitive sort puts Google first
    expect(result).toEqual(["Google", "Stripe", "stripe"]);
  });

  it("handles empty input", () => {
    expect(uniqueCompanies([])).toEqual([]);
  });

  it("drops whitespace-only companies", () => {
    const result = uniqueCompanies([
      { company: "  " },
      { company: "\t" },
      { company: "Valid" },
    ]);
    expect(result).toEqual(["Valid"]);
  });

  it("preserves first-seen casing per distinct key", () => {
    const result = uniqueCompanies([
      { company: "stripe" },
      { company: "Stripe" },
    ]);
    // Both casings are distinct string keys, sorted case-insensitively (stable sort preserves input order for equal)
    expect(result).toEqual(["stripe", "Stripe"]);
  });
});
