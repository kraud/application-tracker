import type { UiSuggestion } from "@/lib/validation";

/**
 * Applies accepted suggestions to a LaTeX source string via literal `.replace`.
 * Returns the merged text and a count of suggestions whose `current` fragment
 * could not be located in the (evolving) source.
 */
export function applySuggestions(
  source: string,
  items: UiSuggestion[],
): { merged: string; skipped: number } {
  let result = source;
  let skipped = 0;
  for (const item of items) {
    if (!item.accepted) continue;
    const idx = result.indexOf(item.current);
    if (idx === -1) {
      skipped++;
      continue;
    }
    result =
      result.slice(0, idx) +
      item.editedSuggested +
      result.slice(idx + item.current.length);
  }
  return { merged: result, skipped };
}

/**
 * Creates UI suggestion objects from the raw suggestion response,
 * initializing each as unaccepted with the suggested text as the editable value.
 */
export function createUiSuggestions(
  suggestions: { current: string; suggested: string; rationale?: string }[],
): UiSuggestion[] {
  return suggestions.map((s, i) => ({
    id: `sug-${i}`,
    current: s.current,
    suggested: s.suggested,
    rationale: s.rationale,
    accepted: false,
    editedSuggested: s.suggested,
  }));
}

/**
 * Toggles all suggestions' accepted state to the given value.
 */
export function toggleAllSuggestions(
  items: UiSuggestion[],
  accepted: boolean,
): UiSuggestion[] {
  return items.map((s) => ({ ...s, accepted }));
}
