/**
 * displayFormat.js: the one writing style for every figure and date the
 * redesign draws (LOC-742 Step 2, review items 5, 51, 60, 61 and 63; ported
 * from the approved preview kit `format.js`, tag loc742-samples). Display
 * only: stored values, units and the engine are never touched, and nothing
 * here reads the redesign flag, so a screen can call it before the flag is on.
 *
 * A screen calls these and never types its own "x", " - ", "Sept" or
 * hyphen-minus:
 *   times      weight × reps ("34 kg × 8"), the multiplication sign, not the letter x
 *   SEP        the one separator between parts of a line, " · "
 *   DASH       the one range dash, "–" (en dash)
 *   MINUS      a true minus sign "−" (U+2212) for negatives
 *   "Sep"      three-letter months everywhere (never "Sept")
 *   1,625      thousands separators, en-GB
 *   228 g      a figure, a space, its unit (never "228g")
 *
 * Inline text keeps a figure and its unit together with a no-break space
 * (`joinFigureUnit`); a display figure is a wrapping row of whole pieces
 * (`splitDisplayFigure`, drawn by components/DisplayFigure.js), never shrunk
 * and never clipped (items 60 and 61). Complements lib/format.js (energy,
 * `formatNumber`, `NBSP`), which stays as it is.
 */
import { kgToLbs } from './units';
import { formatNumber, NBSP } from './format';

export const SEP = ' · ';
export const DASH = '–';
export const MINUS = '−';

/** "180 kg" or "397 lb": a load in the person's gym-weight unit ('kg' or 'lbs', as stored; written "lb"). */
export function formatLoad(kg, units = 'kg') {
  if (kg == null || Number.isNaN(kg)) return '';
  if (units === 'lbs') return `${Math.round(kgToLbs(kg))} lb`;
  return `${parseFloat(Number(kg).toFixed(1))} kg`;
}

/**
 * A mass in grams with the space every figure and its unit take: "228 g"
 * (item 63, the class of item 5). Accepts a number or an already formatted
 * figure such as formatSigned's "−28".
 * @param {number|string} n
 */
export function formatGrams(n) {
  if (n == null || (typeof n === 'number' && Number.isNaN(n))) return '';
  return `${n} g`;
}

/** A whole number with thousands separators: "1,625" (item 51). */
export function formatCount(n) {
  if (n == null || !Number.isFinite(Number(n))) return '';
  return formatNumber(Math.round(Number(n)));
}

/**
 * The word for a count: "set" at 1, "sets" otherwise (zero and fractions are
 * plural, as "0 sets" and "1.5 weeks" read). Returns the word only, so the
 * caller keeps its own count format: `${formatCount(n)} ${plural(n, 'set')}`.
 * `irregular` is the plural form where adding "s" is wrong
 * (`plural(n, 'person', 'people')`). F-424: a screen never writes its own
 * one-or-many ternary.
 * @param {number|string} n
 * @param {string} word  the singular
 * @param {string} [irregular]  the plural, when it is not word + "s"
 */
export function plural(n, word, irregular) {
  return Number(n) === 1 ? word : (irregular ?? `${word}s`);
}

/** "34 kg × 8". `reps` may be a number or text. */
export function formatSet(kg, reps, units = 'kg') {
  return `${formatLoad(kg, units)} × ${reps}`;
}

/**
 * DISPLAY ONLY: the coach's sentences are written for a model with a plain "x" between a load and its reps
 * ("248 lb x 4"); on screen it reads "248 lb × 4", as everywhere else. Non-strings pass through.
 * @param {any} text
 */
export function timesSign(text) {
  return typeof text === 'string' ? text.replace(/(\d(?: (?:kg|lb))?(?: each hand| each side)?) x (?=\d)/g, '$1 \u00d7 ') : text;
}

/** "3 × 6–10": a set count by a rep range or figure (the logger's subtitle). `reps` is already written (see formatRange). */
export function formatSetsByReps(sets, reps) {
  return `${sets} × ${reps}`;
}

/**
 * Round 3 (N-005): a heading or title never breaks after a hyphen ("Weekly check-/in", "Upper Lower 4-/Day"). The
 * hyphen between two letters or digits is drawn as U+2011 (the non-breaking hyphen, present in every Inter face the
 * app ships), which looks the same. DISPLAY ONLY, for headings and row titles: never stored, searched or spoken, so
 * the accessibility label and any data keep the plain hyphen. Non-strings pass through.
 * @param {any} text
 */
export function holdHyphens(text) {
  return typeof text === 'string' ? text.replace(/([\p{L}\p{N}])-(?=[\p{L}\p{N}])/gu, '$1\u2011') : text;
}

/**
 * Round 5 (LQ-006): a middle-dot meta line ("26 sessions · last 16 Sep") that wraps at large text leaves the dot at the end
 * of one line or the start of the next. At large text each fact is its own line and the dot is not drawn. Display only
 * (Text applies it above the large-text switch); normal text keeps the one-line form.
 * @param {any} text
 */
export const stackMetaParts = (text) => (typeof text === 'string' && text.includes(SEP) ? text.split(SEP).join('\n') : text);

/** The parts of one line joined with the one separator; empty parts are dropped. */
export function joinSep(...parts) {
  return parts.flat().filter((p) => p !== null && p !== undefined && p !== false && p !== '').join(SEP);
}

/**
 * U+2060 WORD JOINER: zero width, invisible, and forbids a line break on
 * either side of it. Chosen over a no-break hyphen or a different dash
 * because it keeps the en dash glyph the approved frames show; U+2011 would
 * draw a hyphen. (LOC-1085, render finding M8: "3 × 6–" / "10 reps" at 360dp
 * and 2.0x text.)
 */
export const WORD_JOINER = '\u2060';
const UNBROKEN_DASH = `${WORD_JOINER}${DASH}${WORD_JOINER}`;

/**
 * A number range such as reps or protein per kilo: "8–10", "2.2–3.0". The en dash, never a hyphen (LOC-872, D7), with no
 * line break at it (LOC-1085); equal ends collapse to one figure, so a plan of "8 to 8" reads "8".
 */
export function formatRange(a, b) {
  return String(a) === String(b) ? `${a}` : `${a}${UNBROKEN_DASH}${b}`;
}

/** Text that already holds a range ("2.2–3.0 g/kg"): the same no-break dash, for copy that is not built from two numbers. */
export function keepRangeUnbroken(text) {
  return typeof text === 'string' ? text.replace(/(\d)–(\d)/g, `$1${UNBROKEN_DASH}$2`) : text;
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
 * A date in one of the styles the screens use, read in the phone's own day
 * (the app's local-day rule, dayKey.js).
 *   'day'        "Tue 24 Nov"
 *   'header'     "Tue, 24 Nov"
 *   'short'      "24 Nov"
 *   'weekday'    "Tuesday"
 *   'long'       "24 November 2026"
 *   'longDay'    "Tuesday 24 Nov"
 *   'month'      "November"
 *   'short-year' "24 Nov 2026"
 * @param {Date} d
 * @param {'day'|'header'|'short'|'weekday'|'long'|'longDay'|'month'|'short-year'} [style]
 */
export function formatDate(d, style = 'day') {
  const dd = d.getDate();
  const m = MONTHS[d.getMonth()];
  const dow = DAYS[d.getDay()];
  switch (style) {
    case 'header': return `${dow}, ${dd} ${m}`;
    case 'short': return `${dd} ${m}`;
    case 'weekday': return DAYS_LONG[d.getDay()];
    case 'long': return `${dd} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
    case 'longDay': return `${DAYS_LONG[d.getDay()]} ${dd} ${m}`;
    case 'month': return MONTHS_LONG[d.getMonth()];
    case 'short-year': return `${dd} ${m} ${d.getFullYear()}`;
    default: return `${dow} ${dd} ${m}`;
  }
}

/**
 * A figure and its unit are one unit (items 60 and 61). Inline text joins them
 * with a no-break space so "92.4 kg" never wraps to "92.4" over "kg". The unit
 * must end at a non-letter, so "kcal/day" joins and "30 grams" does not.
 */
const FIGURE_UNIT = /(\d) (kg|lbs?|kcal|g|cm|mins?|reps?|sets?|%)(?![A-Za-z0-9])/g;
export const joinFigureUnit = (text) => (typeof text === 'string' ? text.replace(FIGURE_UNIT, `$1${NBSP}$2`) : text);

/**
 * Round 5 (LQ-002, LQ-007): the other pair that must not part at large text. A day and its month are one date
 * ("13 / Sep"), so the space between them is a no-break space (short and long month names, and a year after them stays a
 * normal break point). A figure and its unit ("3.0 litres") are held by the rule above, so "0.0 of 3.0 litres" breaks only
 * before "3.0 litres" and never strands the unit. Display only, like the rest of shapeInline.
 */
const FIGURE_UNIT_MORE = /(\d) (litres?|ml|km)(?![A-Za-z0-9])/g;
const DAY_MONTH = /\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December)\b/g;
export const joinMoreUnits = (text) => (typeof text === 'string' ? text.replace(FIGURE_UNIT_MORE, `$1${NBSP}$2`) : text);
export const keepDateTogether = (text) => (typeof text === 'string' ? text.replace(DAY_MONTH, `$1${NBSP}$2`) : text);


/**
 * A rep range is one unit (LOC-1100, R68). A line may break after an en dash, so "3 × 6–10 reps" split as "3 × 6–" over
 * "10 reps" at large text. A word joiner (U+2060, zero width) after the dash forbids that break, and the spaces round
 * the multiplication sign and before "reps" become no-break spaces, so the prescription wraps whole or not at all.
 * Only a digit range, a × between figures and a figure before "rep(s)" are touched.
 */
export const keepRangeTogether = (text) => (typeof text === 'string'
  ? text
    .replace(/(\d)–(?=\d)/g, `$1–${WORD_JOINER}`)
    .replace(/(\d|×) (?=[×\d]|reps?\b)/g, `$1${NBSP}`)
  : text);

/**
 * A web address has no space to break at, so a long one is wider than its line
 * at 2.0x text. A zero-width space after each dot gives it break points beside
 * a dot and never inside a word. Only an address is touched.
 */
const WEB_ADDRESS = /\b[A-Za-z][A-Za-z0-9-]*(?:\.[A-Za-z][A-Za-z0-9-]*)*\.(?:com|org|app|uk|net|io|gov|dev|eu)\b(?:\/\S*)?/g;
// An email address is one unit read aloud and typed whole, so it never parts at a dot ("support@volyume. / app"). It may
// part once, after the "@", which is where a reader expects it when the line is too narrow for the whole address.
const EMAIL_AT = /([A-Za-z0-9._%+-]@)(?=[A-Za-z0-9-]+\.[A-Za-z])/g;
export const breakAtDots = (text) => (typeof text === 'string'
  ? text
    .replace(WEB_ADDRESS, (a, offset, whole) => (whole[offset - 1] === '@' ? a : a.replace(/\./g, '.​')))
    .replace(EMAIL_AT, '$1​')
  : text);

/**
 * Round 4 (Q-001/N-005, 2026-12-20): "check-in" never breaks at its hyphen ("From your weekly check- / in"). Drawn with
 * U+2011 (the non-breaking hyphen, in every Inter face the app ships). Display only: Text applies it at render and
 * hands a screen reader the plain-hyphen words; stored data and engine strings keep their source.
 */
const CHECK_IN = /\b(check)-(ins?)\b/gi;
export const holdCheckIn = (text) => (typeof text === 'string' ? text.replace(CHECK_IN, '$1\u2011$2') : text);

/**
 * Round 4 (Q-002): a weight (or any figure) times its reps is one unit: "85 kg × 2" and "3 × 8" never break at the
 * multiplication sign, so the count is not left alone on a line. No-break spaces round the sign, only between a figure
 * or unit before it and a digit after it.
 */
const TIMES_FIGURE = /(\d|%|kg|lbs?|lb|g) × (?=\d)/g;
export const keepTimesTogether = (text) => (typeof text === 'string' ? text.replace(TIMES_FIGURE, `$1${NBSP}×${NBSP}`) : text);

// Round 5 (Q-002): the set writer (lib/format.js `TIMES`) draws its × between U+2009 thin spaces, a BREAKING space, so the
// banner's "85 kg × / 2" still stranded the reps at large text. Each thin space is wrapped in word joiners (U+2060, zero
// width), which keeps its width and forbids a break at either side. Applied at large text only, where a set wraps.
const TIMES_THIN = /(\d|%|kg|lbs?|lb|g)\u2009×\u2009(?=\d)/g;
export const keepThinTimesTogether = (text) => (typeof text === 'string'
  ? text.replace(TIMES_THIN, `$1${WORD_JOINER}\u2009${WORD_JOINER}×${WORD_JOINER}\u2009${WORD_JOINER}`)
  : text);

/** Every rule for inline text, in the one order every caller uses. `large`: the phone's text is at or above the large-text switch. */
export const shapeInline = (text, large = false) => {
  const base = holdCheckIn(keepTimesTogether(breakAtDots(joinFigureUnit(text))));
  // Round 5: the pairs that only part when a line is narrow against the text size are held from the large-text switch up,
  // so normal text is drawn exactly as before.
  return large ? keepDateTogether(keepThinTimesTogether(joinMoreUnits(base))) : base;
};

const UNIT_PIECE = /^(\S*\d) ((?:kg|lbs?|kcal|g|cm|mins?|reps?|sets?|%)(?![A-Za-z0-9])\S*)(?: (.+))?$/;
/**
 * A display text read as figure, unit and what follows ("34 kg × 8" is "34",
 * "kg", "× 8"); null when it is not a figure with a unit at its start. A
 * display figure draws these as separate whole pieces in a wrapping row.
 * @param {string|null} text
 */
export function splitDisplayFigure(text) {
  const m = typeof text === 'string' ? UNIT_PIECE.exec(text) : null;
  return m ? { figure: m[1], unit: m[2], rest: m[3] || null } : null;
}
