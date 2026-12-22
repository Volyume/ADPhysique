/**
 * food/recipeMethod.js
 *
 * A method for the person's own recipes, with no schema change. A recipe has one
 * free-text field, `notes`, which already syncs, so the method is kept at the END
 * of that text after a line that is exactly `Method:`, one numbered step per line:
 *
 *   Freezes well.
 *
 *   Method:
 *   1. Brown the mince.
 *   2. Simmer for 20 minutes.
 *
 * An older build shows the whole text as notes, which still reads well.
 *
 * Pure: no I/O.
 */

const MARKER = 'Method:';
export const MAX_METHOD_STEPS = 30;
export const MAX_STEP_CHARS = 300;
/** The most the whole notes text may hold: a longer row is refused by the sync pull (applyRecipeFromCloud). */
export const MAX_RECIPE_NOTES = 5000;

// Leading list numbering or bullets ("1. ", "2) ", "- "). The space after the
// mark is required, so "1.5 litres of water" is left alone.
const NUMBERING = /^(?:(?:\d{1,2}[.)]|[-*•])(?:\s+|$))+/;

const stripNumbering = (line) => String(line).trim().replace(NUMBERING, '').trim();

/** Typed or imported multiline text as steps: trimmed, unnumbered, no blanks, capped. */
export function stepsFromText(multiline) {
  return String(multiline ?? '')
    .split(/\r\n?|\n/)
    .map(stripNumbering)
    .filter(Boolean)
    .slice(0, MAX_METHOD_STEPS)
    .map((line) => line.slice(0, MAX_STEP_CHARS).trim());
}

/**
 * The stored notes text as its two parts. With no `Method:` line everything is
 * notes. The last such line wins, which is where joinRecipeNotes writes it.
 * @returns {{ notes: string, steps: string[] }}
 */
export function splitRecipeNotes(text) {
  const lines = String(text ?? '').split(/\r\n?|\n/);
  let at = -1;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i].trimEnd() === MARKER) { at = i; break; }
  }
  if (at === -1) return { notes: String(text ?? '').trim(), steps: [] };
  return {
    notes: lines.slice(0, at).join('\n').trim(),
    // Not capped here: reading never drops text that is already stored.
    steps: lines.slice(at + 1).map(stripNumbering).filter(Boolean),
  };
}

/** The two parts as one notes text. No marker when there are no steps. */
export function joinRecipeNotes({ notes, steps } = {}) {
  const head = String(notes ?? '').trim();
  const list = stepsFromText((steps ?? []).map((s) => String(s).replace(/\s*[\r\n]+\s*/g, ' ')).join('\n'));
  if (!list.length) return head;
  const method = [MARKER, ...list.map((s, i) => `${i + 1}. ${s}`)].join('\n');
  return head ? `${head}\n\n${method}` : method;
}

/**
 * The steps that fit beside `notes` inside MAX_RECIPE_NOTES, and how many had to
 * be left off the end, so the caller can say so.
 */
export function fitSteps(notes, steps) {
  const kept = [...(steps ?? [])];
  while (kept.length && joinRecipeNotes({ notes, steps: kept }).length > MAX_RECIPE_NOTES) kept.pop();
  return { steps: kept, leftOut: (steps?.length ?? 0) - kept.length };
}
