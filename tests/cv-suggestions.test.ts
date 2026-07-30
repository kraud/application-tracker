import { describe, it, expect } from "vitest";
import {
  applySuggestions,
  createUiSuggestions,
  toggleAllSuggestions,
} from "@/lib/cv-suggestions-utils";

// ─── createUiSuggestions ────────────────────────────────────────

describe("createUiSuggestions", () => {
  it("maps raw suggestions to UiSuggestion with all unaccepted", () => {
    const raw = [
      { current: "old text", suggested: "new text", rationale: "better" },
    ];
    const result = createUiSuggestions(raw);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("sug-0");
    expect(result[0].current).toBe("old text");
    expect(result[0].suggested).toBe("new text");
    expect(result[0].rationale).toBe("better");
    expect(result[0].accepted).toBe(false);
    expect(result[0].editedSuggested).toBe("new text");
  });

  it("handles missing rationale", () => {
    const raw = [{ current: "a", suggested: "b" }];
    const result = createUiSuggestions(raw);
    expect(result[0].rationale).toBeUndefined();
  });

  it("assigns sequential ids", () => {
    const raw = [
      { current: "a", suggested: "b" },
      { current: "c", suggested: "d" },
    ];
    const result = createUiSuggestions(raw);
    expect(result.map((s) => s.id)).toEqual(["sug-0", "sug-1"]);
  });
});

// ─── toggleAllSuggestions ───────────────────────────────────────

describe("toggleAllSuggestions", () => {
  const items = createUiSuggestions([
    { current: "a", suggested: "b" },
    { current: "c", suggested: "d" },
  ]);

  it("sets all accepted to true", () => {
    const result = toggleAllSuggestions(items, true);
    expect(result.every((s) => s.accepted)).toBe(true);
  });

  it("sets all accepted to false", () => {
    // First toggle to true, then back to false
    const toggled = toggleAllSuggestions(items, true);
    const result = toggleAllSuggestions(toggled, false);
    expect(result.every((s) => !s.accepted)).toBe(true);
  });

  it("does not mutate the original array", () => {
    const original = items.map((s) => ({ ...s }));
    toggleAllSuggestions(items, true);
    // Original should still have all unaccepted
    expect(items.every((s) => !s.accepted)).toBe(true);
  });
});

// ─── applySuggestions ───────────────────────────────────────────

describe("applySuggestions", () => {
  it("replaces accepted suggestions in the source", () => {
    const source = "Hello world, this is a test.";
    const items: ReturnType<typeof createUiSuggestions> = [
      {
        id: "sug-0",
        current: "Hello",
        suggested: "Hi",
        editedSuggested: "Hi",
        accepted: true,
      },
    ];
    const { merged, skipped } = applySuggestions(source, items);
    expect(merged).toBe("Hi world, this is a test.");
    expect(skipped).toBe(0);
  });

  it("skips unaccepted suggestions", () => {
    const source = "Hello world";
    const items: ReturnType<typeof createUiSuggestions> = [
      {
        id: "sug-0",
        current: "Hello",
        suggested: "Hi",
        editedSuggested: "Hi",
        accepted: false,
      },
    ];
    const { merged, skipped } = applySuggestions(source, items);
    expect(merged).toBe("Hello world");
    expect(skipped).toBe(0);
  });

  it("applies multiple accepted suggestions in sequence", () => {
    const source = "The quick brown fox jumps over the lazy dog.";
    const items: ReturnType<typeof createUiSuggestions> = [
      {
        id: "sug-0",
        current: "quick",
        suggested: "fast",
        editedSuggested: "fast",
        accepted: true,
      },
      {
        id: "sug-1",
        current: "lazy",
        suggested: "sleepy",
        editedSuggested: "sleepy",
        accepted: true,
      },
    ];
    const { merged, skipped } = applySuggestions(source, items);
    expect(merged).toBe("The fast brown fox jumps over the sleepy dog.");
    expect(skipped).toBe(0);
  });

  it("skips suggestions whose current is not found and reports count", () => {
    const source = "Hello world";
    const items: ReturnType<typeof createUiSuggestions> = [
      {
        id: "sug-0",
        current: "not found anywhere",
        suggested: "replaced",
        editedSuggested: "replaced",
        accepted: true,
      },
    ];
    const { merged, skipped } = applySuggestions(source, items);
    expect(merged).toBe("Hello world"); // unchanged
    expect(skipped).toBe(1);
  });

  it("only replaces the first occurrence of current", () => {
    const source = "Hello Hello world";
    const items: ReturnType<typeof createUiSuggestions> = [
      {
        id: "sug-0",
        current: "Hello",
        suggested: "Hi",
        editedSuggested: "Hi",
        accepted: true,
      },
    ];
    const { merged, skipped } = applySuggestions(source, items);
    expect(merged).toBe("Hi Hello world");
    expect(skipped).toBe(0);
  });

  it("uses editedSuggested over original suggested", () => {
    const source = "Hello world";
    const items: ReturnType<typeof createUiSuggestions> = [
      {
        id: "sug-0",
        current: "Hello",
        suggested: "Hi",
        editedSuggested: "Greetings",
        accepted: true,
      },
    ];
    const { merged, skipped } = applySuggestions(source, items);
    expect(merged).toBe("Greetings world");
    expect(skipped).toBe(0);
  });

  it("returns skipped=0 when no suggestions are provided", () => {
    const source = "Hello world";
    const { merged, skipped } = applySuggestions(source, []);
    expect(merged).toBe("Hello world");
    expect(skipped).toBe(0);
  });

  it("counts only accepted items for skip, not unaccepted", () => {
    const source = "Hello world";
    const items: ReturnType<typeof createUiSuggestions> = [
      {
        id: "sug-0",
        current: "missing1",
        suggested: "x",
        editedSuggested: "x",
        accepted: true,
      },
      {
        id: "sug-1",
        current: "missing2",
        suggested: "y",
        editedSuggested: "y",
        accepted: false,
      },
    ];
    const { merged, skipped } = applySuggestions(source, items);
    expect(merged).toBe("Hello world");
    // Only 1 skip, not 2, because the second is unaccepted
    expect(skipped).toBe(1);
  });
});
