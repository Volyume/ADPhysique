/**
 * Display helpers for the kit. S13: every weight on a screen follows the
 * person's unit setting. Storage is kg (units.js); only display converts.
 * `units` is the app's gym-weight setting, 'kg' or 'lbs' (the stored value; the unit is written "lb", as "kg" is). Body weight has its
 * own setting ('st', 'kg', 'lbs'): screens call units.formatBodyWeight for it.
 */
import { kgToLbs } from '../../lib/units';

/** "180 kg" or "397 lb": a load in the person's unit. */
export function formatLoad(kg, units = 'kg') {
  if (kg == null || Number.isNaN(kg)) return '';
  if (units === 'lbs') return `${Math.round(kgToLbs(kg))} lb`;
  return `${parseFloat(kg.toFixed(1))} kg`;
}

/**
 * A mass in grams, written the one way every sample writes a figure and its unit: a space between them, "228 g"
 * (LOC-768 item 63, class of item 5). `T` joins the pair with a no-break space (items 60 and 61), so it never splits.
 * Accepts a number or an already formatted figure such as formatSigned's "−28". No screen or sample types the pair together itself.
 * @param {number|string} n
 */
export function formatGrams(n) {
  if (n == null || (typeof n === 'number' && Number.isNaN(n))) return '';
  return `${n} g`;
}

/** Whole number with thousands separators, "17,192". */
export function formatCount(n) {
  if (n == null || Number.isNaN(n)) return '';
  return Math.round(n).toLocaleString('en-GB');
}

/*
 * One writing style for every figure and date in both halves (LOC-768 item 5).
 * Screens and sample data call these; none of them types its own "x", " - ",
 * "Sept" or hyphen-minus. `sampleWorld.test.js` (item 5) scans every
 * frame for the old spellings.
 *
 *   times      weight × reps ("34 kg × 8"), the multiplication sign, not the letter x
 *   SEP        the one separator between parts of a line, " · "
 *   DASH       the one range dash, "–" (en dash)
 *   MINUS      a true minus sign "−" (U+2212) for negatives
 *   "Sep"      three-letter months everywhere (never "Sept")
 */
export const SEP = ' · ';
export const DASH = '–';
export const MINUS = '−';

/** "34 kg × 8". `reps` may be a number or text. */
export function formatSet(kg, reps, units = 'kg') {
  return `${formatLoad(kg, units)} × ${reps}`;
}

/** The parts of one line joined with the one separator; empty parts are dropped. */
export function joinSep(...parts) {
  return parts.flat().filter((p) => p !== null && p !== undefined && p !== false && p !== '').join(SEP);
}

/** A number range such as reps or protein per kilo: "8–10", "2.2–3.0". */
export function formatRange(a, b) {
  return `${a}${DASH}${b}`;
}

/** A date range: "Mon 16 Nov – Sun 22 Nov". */
export function formatDateRange(a, b) {
  return `${a} ${DASH} ${b}`;
}

/**
 * A signed figure: "+0.2", "−0.4" (true minus), "0.0" at zero. `digits` fixes the decimals.
 * @param {number} n
 * @param {number} [digits]
 */
export function formatSigned(n, digits = 1) {
  if (n == null || Number.isNaN(n)) return '';
  const abs = Math.abs(n).toFixed(digits);
  if (parseFloat(abs) === 0) return abs;
  return `${n < 0 ? MINUS : '+'}${abs}`;
}

/** "−28" for a negative whole number, "28" otherwise (no plus sign). */
export function formatNegative(n) {
  return n < 0 ? `${MINUS}${Math.abs(n)}` : String(n);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * A date, in one of the styles the screens use. Dates are UTC midnights (sampleWorld.js),
 * so the text never moves with the machine's time zone.
 *   'day'      "Tue 24 Nov"
 *   'header'   "Tue, 24 Nov" (the approved Today header)
 *   'short'    "24 Nov"
 *   'weekday'  "Tuesday"
 *   'long'     "24 November 2026"
 *   'longDay'  "Tuesday 24 Nov"
 *   'month'    "November"
 *   'monthYear' "Nov 2026"
 *   'short-year' "24 Nov 2026"
 * @param {Date} d
 * @param {'day'|'header'|'short'|'weekday'|'long'|'longDay'|'month'|'short-year'} [style]
 */
export function formatDate(d, style = 'day') {
  const dd = d.getUTCDate();
  const m = MONTHS[d.getUTCMonth()];
  const dow = DAYS[d.getUTCDay()];
  switch (style) {
    case 'header': return `${dow}, ${dd} ${m}`;
    case 'short': return `${dd} ${m}`;
    case 'weekday': return DAYS_LONG[d.getUTCDay()];
    case 'long': return `${dd} ${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    case 'longDay': return `${DAYS_LONG[d.getUTCDay()]} ${dd} ${m}`;
    case 'month': return MONTHS_LONG[d.getUTCMonth()];
    case 'short-year': return `${dd} ${m} ${d.getUTCFullYear()}`;
    default: return `${dow} ${dd} ${m}`;
  }
}
