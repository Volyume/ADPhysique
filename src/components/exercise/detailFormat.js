/**
 * detailFormat: the pure writing rules of the Exercise Detail screen
 * (LOC-868, F-163, F-233, F-241, F-242). No React, no I/O, no store.
 *
 * One reading of each fact, so the screen cannot say the same thing two ways:
 *   - a date is "14 Sep" (displayFormat's short form), with the year only when it
 *     is not this year; a date that cannot be read says so ("Date unavailable");
 *   - a set is the one description sessionSetFormat gives, written with plain
 *     spaces so the numeral lockup can split the figure from its unit;
 *   - the plateau title names the weeks when it has them ("No new best in about
 *     6 weeks") and says "No new best lately" when it has none (the authored
 *     plan's own stall rule carries no week count);
 *   - a score is "3 of 5", a stored token is a sentence-case word;
 *   - the chart's y rules sit at round values and its x labels are the first and
 *     last session dates.
 * Gym loads are held in the person's own unit (never converted here): the kg to
 * lb conversion of displayFormat.formatLoad is for values held in kg.
 */
import { formatDate, plural } from '../../lib/displayFormat';
import { safeDate } from '../../lib/safeFormat';
import { setParts } from '../../lib/format';
import { describeSet } from '../../lib/sessionSetFormat';

export const DATE_UNAVAILABLE = 'Date unavailable';

/** "14 Sep", or "14 Sep 2025" when the year is not this one. */
export function detailDate(value, now = new Date()) {
  const d = safeDate(value);
  if (!d) return DATE_UNAVAILABLE;
  return formatDate(d, d.getFullYear() === now.getFullYear() ? 'short' : 'short-year');
}

/** A figure, unit and the rest written with plain spaces (the lockup splits on them). */
const plainSpaces = (text) => String(text).replace(/[  ]/g, ' ');

/**
 * One set as the numeral lockup draws it ("100 kg × 5", "30 kg assistance × 10",
 * "40 kg × 12 reps"). The text is sessionSetFormat's; only an assistance
 * machine's number is written as the help it is.
 * @param {{ weight: number, reps: number }} set
 * @param {{ units?: string, exerciseType?: string, assisted?: boolean, repsWord?: boolean }} [opts]
 */
export function lockupSet({ weight, reps }, { units = 'kg', exerciseType, assisted = false, repsWord = false } = {}) {
  let text;
  if (assisted) {
    const p = setParts(weight, reps, { units, assisted: true });
    text = plainSpaces(p.text);
  } else {
    text = plainSpaces(describeSet({ weight, actualReps: reps }, units, exerciseType).text);
  }
  if (!text) return '';
  return repsWord && reps != null && reps !== '' && Number(reps) > 0 ? `${text} reps` : text;
}

/** The plateau line's title (F-241): weeks when the stall carries them, else "No new best lately". */
export function plateauTitle(plateau) {
  const weeks = Number(plateau?.durationWeeks ?? plateau?.weeks);
  if (Number.isFinite(weeks) && weeks >= 1) {
    const n = Math.round(weeks);
    return `No new best in about ${n} ${plural(n, 'week')}`;
  }
  return 'No new best lately';
}

/** "3 of 5": a one-to-five score in words (F-242). */
export const scoreWords = (n) => `${n} of 5`;

/** A stored token or label as one sentence-case phrase: "Rear Delts" and "compound" read "Rear delts" and "Compound". */
export function sentenceCase(text) {
  const s = String(text ?? '').replace(/_/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
}

/**
 * The values the chart's horizontal rules sit at (F-163): round numbers inside
 * the data's own range, about three of them. Null when the range is flat or the
 * series too short (the chart then spaces its rules itself).
 * @param {number[]} values
 * @returns {number[]|null}
 */
export function chartYTicks(values) {
  const v = (values || []).filter(Number.isFinite);
  if (v.length < 2) return null;
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  if (!(hi > lo)) return null;
  const rough = (hi - lo) / 3;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow;
  const out = [];
  for (let x = Math.ceil(lo / step) * step; x <= hi + 1e-9; x += step) out.push(Math.round(x * 1e6) / 1e6);
  return out.length >= 2 ? out : [lo, hi];
}

/**
 * The chart's points for one lens (F-163): the value, the session's own time
 * (`t`, so the points are spaced by time and a gap in training reads as a gap),
 * and the date label on the first and last point only.
 * @param {Array<{date:number}>} points windowed, oldest first
 * @param {string} key the lens
 * @param {Date} [now]
 */
export function chartSeries(points, key, now = new Date()) {
  const last = points.length - 1;
  return points.map((p, i) => ({
    value: p[key],
    t: Number.isFinite(p.date) ? p.date : 0,
    ...(i === 0 || i === last ? { label: detailDate(p.date, now) } : {}),
  }));
}

/**
 * Split form-tip or notes prose into ordered steps for numbered rendering (moved unchanged from the old Exercise
 * detail screen). Explicit line breaks win; otherwise it splits on sentence boundaries (". " before a capital or a
 * digit), which leaves en-dash ranges ("30–45°", "2–10") whole. A caller showing fewer than 2 steps should fall back
 * to the paragraph, since one "step" is just the original text.
 * @param {string} text
 * @returns {string[]}
 */
export function splitInstructionSteps(text) {
  if (!text || typeof text !== 'string') return [];
  const trimmed = text.trim();
  if (!trimmed) return [];
  const lines = trimmed.split(/\r?\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1) return lines;
  return trimmed
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((x) => x.trim())
    .filter(Boolean);
}
