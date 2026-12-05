/**
 * goalChangeLabels: the words and figures on the "What changed" screen (LOC-866,
 * F-433). Pure, no I/O.
 *
 * The register found the old value as a label and the new value as a raw lowercase
 * enum ("Build muscle (lean gain) -> maintenance"), figures with no space ("170g",
 * "313g->285g(-28g)"). Every stored id now goes through its label table, and an id
 * with no entry reads as plain words, never the raw key. A figure is a number, a
 * space and its unit, and a change is written as words ("down 28 g"), so a sign is
 * never the only thing saying which way it went.
 */
import { formatGrams, DASH } from './displayFormat';

/**
 * "lean_gain" -> "Lean gain". Unknown values fall back to this.
 * @param {string|null|undefined} id
 * @returns {string}
 */
export function humaniseKey(id) {
  if (id == null || id === '') return '';
  const words = String(id).replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The label for a stored id from a label table, or plain words when the table has no entry.
 * @param {string|null|undefined} id
 * @param {Record<string, string|{label?: string}>|null|undefined} table
 * @returns {string}
 */
export function labelFor(id, table) {
  if (id == null || id === '') return '';
  const hit = table?.[id];
  const label = typeof hit === 'string' ? hit : hit?.label;
  return label || humaniseKey(id);
}

/** "170 g", or a dash for a figure that is not there. */
export function gramsText(n) {
  return n == null || Number.isNaN(Number(n)) ? DASH : formatGrams(Math.round(Number(n)));
}

/** "down 28 g" or "up 28 g"; empty for no change. */
export function gramsChangeWords(delta) {
  const d = Math.round(Number(delta));
  if (!Number.isFinite(d) || d === 0) return '';
  return `${d < 0 ? 'down' : 'up'} ${formatGrams(Math.abs(d))}`;
}
