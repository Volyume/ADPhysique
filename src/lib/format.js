/**
 * format.js — shared number formatting, pinned to en-GB.
 *
 * Volyume is British-English throughout (CLAUDE.md). Big numbers (tonnage,
 * kcal, grams) were previously formatted three different ways — some with
 * `toLocaleString('en-GB')`, some with a bare `toLocaleString()` (device
 * locale), some with no separator at all — so a UK user on a non-UK device
 * locale saw inconsistent grouping and 4-digit values printed as `3400`
 * rather than `3,400` (D2 X2). This is the single display helper for any
 * user-facing number; use it at every numeric display site.
 */

const GB = 'en-GB';

/**
 * `v.toLocaleString('en-GB', { minimumFractionDigits, maximumFractionDigits })`, digit for digit, without asking the
 * phone. On Android each of those calls builds a formatter and takes milliseconds, and one draw of the logger or Today
 * makes dozens (26 Dec 2026: 0.4 seconds of the wait after Start). Rounds the written decimal half away from zero.
 */
function britishNumber(v, minDp, maxDp) {
  const written = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(v));
  // A size written with an exponent, and minus zero, are left to the platform.
  if (!written || Object.is(v, -0)) return v.toLocaleString(GB, { minimumFractionDigits: minDp, maximumFractionDigits: maxDp });
  let whole = written[2];
  let part = written[3] ?? '';
  if (part.length > maxDp) {
    const digits = (whole + part.slice(0, maxDp)).split('');
    if (part[maxDp] >= '5') {
      let i = digits.length - 1;
      while (i >= 0 && digits[i] === '9') { digits[i] = '0'; i -= 1; }
      if (i < 0) digits.unshift('1'); else digits[i] = String(Number(digits[i]) + 1);
    }
    const all = digits.join('');
    whole = all.slice(0, all.length - maxDp);
    part = all.slice(all.length - maxDp);
  }
  part = part.replace(/0+$/, '').padEnd(minDp, '0');
  return `${written[1]}${whole.replace(/\B(?=(\d{3})+$)/g, ',')}${part ? `.${part}` : ''}`;
}

/**
 * Format a number for display with en-GB thousands grouping.
 * Non-finite input returns the fallback (default '0') so a UI label never
 * prints "NaN"/"undefined".
 *
 * @param {number} n
 * @param {{ fallback?: string }} [opts]
 * @returns {string}
 */
export function formatNumber(n, opts = {}) {
  const fallback = opts.fallback ?? '0';
  if (n == null || !Number.isFinite(Number(n))) return fallback;
  return britishNumber(Number(n), 0, 3);
}

/**
 * Format with a fixed number of decimal places, en-GB grouping.
 * @param {number} n
 * @param {number} [dp=0]
 * @param {{ fallback?: string }} [opts]
 */
export function formatDecimal(n, dp = 0, opts = {}) {
  const fallback = opts.fallback ?? '0';
  if (n == null || !Number.isFinite(Number(n))) return fallback;
  return britishNumber(Number(n), dp, dp);
}

// ─── Energy unit (kcal ⇄ kJ) ───────────────────────────────────────────────
// A UK/EU audience reads packaged-food energy in kilojoules (EU food-labelling
// law gives kJ first). The toggle is a DISPLAY-ONLY preference (store key
// accessibility.energyUnit: 'kcal' | 'kj', default 'kcal'): every stored value,
// every nutrition target, and the entire deterministic coaching engine keep
// working in kcal — these helpers only change how an energy number is *shown*.
// 1 kcal = 4.184 kJ (the thermochemical factor EU labelling uses).
export const KJ_PER_KCAL = 4.184;

// Convert a kcal value to the chosen display unit, rounded to a whole number.
// Non-finite input → 0 (a label never prints NaN). kcal rounds to whole too, so
// callers can pass a raw total without pre-rounding.
export function toEnergy(kcal, unit = 'kcal') {
  const k = Number(kcal);
  if (!Number.isFinite(k)) return 0;
  return unit === 'kj' ? Math.round(k * KJ_PER_KCAL) : Math.round(k);
}

// The unit's display label.
export function energyUnitLabel(unit = 'kcal') {
  return unit === 'kj' ? 'kJ' : 'kcal';
}

// The energy as a screen reader should SAY it: "265 calories", "1 calorie",
// "1,109 kilojoules" - never the letters "kcal" or "kJ" (food audit follow-up
// 2026-10-16; the same wording EntryRow's row label has always used). For
// accessibilityLabel strings only; the visible text keeps energyUnitLabel.
export function spokenEnergy(kcal, unit = 'kcal') {
  const value = toEnergy(kcal, unit);
  const word = unit === 'kj'
    ? (value === 1 ? 'kilojoule' : 'kilojoules')
    : (value === 1 ? 'calorie' : 'calories');
  return `${formatEnergy(kcal, unit)} ${word}`;
}

// The INVERSE of toEnergy: a number the user TYPED in their chosen unit, back
// to the kcal every stored value and the whole engine works in.
//
// The block comment above says these helpers only change how a number is
// SHOWN. That was true until an input surface needed the same preference, and
// the gap is exactly what caused the bug this exists to fix: Quick Add had no
// unit awareness at all, so a kJ user's "2090" for a ~500 kcal snack was stored
// as kcal: 2090 -- a ~4.18x inflation written straight into
// daily_intake_rollups, the one source every kcal surface reads, and from there
// into adherence and the intake figures ED-safety code consumes.
//
// Every input that accepts an energy figure MUST come through here. Do not
// hand-roll the division at a call site: one place to be right, one place to
// audit. Non-finite input returns NaN so callers validate rather than silently
// storing a zero.
export function fromEnergy(value, unit = 'kcal') {
  // Number(null), Number(undefined via ''), and Number('') are 0, not NaN, so a
  // bare Number() here would answer "0 kcal" for an empty field -- logging a
  // real meal as nothing at all. Reject absent input explicitly, the same way
  // parseDecimalInput does, so the caller is forced to validate.
  if (value == null || value === '') return NaN;
  const n = Number(value);
  if (!Number.isFinite(n)) return NaN;
  return unit === 'kj' ? n / KJ_PER_KCAL : n;
}

// Format a kcal value for display in the chosen unit with en-GB grouping.
// `opts.withUnit` appends the unit label ("7,029 kJ"); otherwise returns the
// grouped number only so a caller can render the unit in its own styled node.
export function formatEnergy(kcal, unit = 'kcal', opts = {}) {
  const num = formatNumber(toEnergy(kcal, unit), opts);
  return opts.withUnit ? `${num} ${energyUnitLabel(unit)}` : num;
}

// ─── Unit-display spacing (P-15, ux-copy-polish audit 2026-07-12) ─────────
// A plain space between a number and its unit ("100 kg") can line-wrap
// between the two tokens, splitting the unit onto its own line. A
// non-breaking space keeps a number+unit pair on one visual line wherever
// they are rendered as a single string (kg, lb, kcal, cm). This is the one
// central helper for that join; do not hand-roll the join at call sites.
export const NBSP = ' ';

/**
 * The word a person reads for a stored unit. The stored gym and body-weight
 * unit is 'kg' or 'lbs' (database, store, sync, props and comparisons keep it);
 * the one display word for pounds is "lb", singular and plural ("1 lb",
 * "70 lb"), the same as the Settings Units labels and `formatLoad`. Anything
 * else passes through; a missing value reads "kg".
 * @param {string} [units]
 * @returns {string}
 */
export function unitLabel(units) {
  if (units === 'lbs') return 'lb';
  return units || 'kg';
}

/**
 * Joins an already-formatted number (e.g. from formatNumber/formatDecimal)
 * with a short unit label using a non-breaking space, so the pair never
 * wraps mid-token. A stored 'lbs' is written "lb" (see unitLabel).
 * @param {string|number} formattedValue
 * @param {string} unit - e.g. 'kg', 'lb', 'kcal', 'cm'
 * @returns {string}
 */
export function formatWithUnit(formattedValue, unit) {
  return `${formattedValue}${NBSP}${unitLabel(unit)}`;
}

// ─── The one grammar for a figure, a set and a list of facts (P1-07) ───────
// Display only. Stored values, unit conversion (kg / lb / stone) and every
// engine output are untouched: these helpers take a number that is already in
// the unit being shown and decide how it is WRITTEN, so a weight, a set and a
// count read the same on the logger, the summary, the history, the Diary and
// the share card ("72.5 kg × 8", "1,625 kcal", "3 sets · 41 min").
//
// Characters:
//   NBSP  (U+00A0) between a number and its unit, so the pair never wraps.
//   GAP   (U+2009, thin space) either side of the ×. It is a breaking space,
//         so a set that does not fit its box stacks instead of overflowing:
//         the reps drop to the next line after the × where "82.5 kg ×" fits
//         and before it where it does not ("82.5 kg" then "× 6"), the same
//         stacking the plain "x" gave. The weight and its unit never part
//         (NBSP). Inter carries both glyphs and the × (checked in the bundled faces).
//   MIDDLE_DOT with plain spaces between facts in a line.
export const GAP = ' ';
export const TIMES = `${GAP}×${GAP}`;
export const MIDDLE_DOT = '·';
export const DOT_JOIN = ` ${MIDDLE_DOT} `;
export const MINUS = '−';

function present(part) {
  if (part == null || part === false) return false;
  return String(part).trim() !== '';
}

/**
 * Join facts into one line with a middle dot: joinDot('Push', '6 exercises',
 * null, '55 min') is "Push · 6 exercises · 55 min". Empty, null and false
 * parts are dropped, so a caller never prints a dangling separator. Accepts
 * the parts as arguments or as one array. This replaces every hand-written
 * " - " join (the lint guard forbids those in user-facing strings).
 * @param {...(string|number|null|undefined|false|Array)} parts
 * @returns {string}
 */
export function joinDot(...parts) {
  const list = parts.length === 1 && Array.isArray(parts[0]) ? parts[0] : parts;
  return list.filter(present).map((p) => String(p).trim()).join(DOT_JOIN);
}

/**
 * A whole number with en-GB thousands grouping ("1,625"). Rounds. Non-finite
 * input returns the fallback (default '0').
 * @param {number} n
 * @param {{ fallback?: string }} [opts]
 */
export function int(n, opts = {}) {
  const fallback = opts.fallback ?? '0';
  if (n == null || n === '' || !Number.isFinite(Number(n))) return fallback;
  return formatDecimal(Math.round(Number(n)), 0, opts);
}

/**
 * A percentage, whole number by default ("38%"). Takes the figure already in
 * percent (38, not 0.38). Non-finite input returns the fallback.
 * @param {number} n
 * @param {{ dp?: number, fallback?: string }} [opts]
 */
export function pct(n, opts = {}) {
  const fallback = opts.fallback ?? '';
  if (n == null || n === '' || !Number.isFinite(Number(n))) return fallback;
  const dp = opts.dp ?? 0;
  return `${formatDecimal(Number(n), dp)}%`;
}

/**
 * A duration in minutes ("55 min"). Rounds to whole minutes; 0 and non-finite
 * input return the fallback so a missing duration prints nothing.
 * @param {number} n
 * @param {{ fallback?: string }} [opts]
 */
export function minutes(n, opts = {}) {
  const fallback = opts.fallback ?? '';
  if (n == null || n === '' || !Number.isFinite(Number(n))) return fallback;
  const m = Math.round(Number(n));
  if (m <= 0) return fallback;
  return `${formatDecimal(m, 0)}${NBSP}min`;
}

/**
 * How long a finished workout took, the one wording for the summary, the history rows, the share card and Community:
 * "55 min", or "Under 1 min" for one kept at less than a minute. A length that was never recorded is null, not zero.
 * @param {number|null|undefined} n minutes
 * @returns {string|null}
 */
export function workoutMinutes(n) {
  if (n == null || n === '' || !Number.isFinite(Number(n)) || Number(n) < 0) return null;
  const m = Math.round(Number(n));
  return m < 1 ? 'Under 1 min' : `${m} min`;
}

// ─── Gym load unit (kg ⇄ lb), converted HERE, at the producer (F-174) ───────
// Every gym weight is STORED in kilograms (database, store, sync, engine).
// `units` on kg(), kgByReps(), setParts() and loadIn() is the unit the person
// reads gym weights in ('kg', or 'lbs'/'lb' when the person chose Pounds for
// the gym: the profile's gymUnits, read through gymUnitFor in gymLoad.js; never
// the body-weight unit). A caller always hands in the
// STORED kilograms; this file converts for pounds, so no screen, share card or
// post has to remember to. Pounds are shown to one decimal at most.
export const KG_PER_LB = 0.45359237;

/** True for either spelling the app uses for pounds: 'lbs' (stored) or 'lb' (written). */
export function isPoundUnit(units) {
  return units === 'lbs' || units === 'lb';
}

/** Kilograms to a pound figure, one decimal (the one rounding for every pound figure). */
export function kgToLb(kgValue) {
  return Math.round((Number(kgValue) / KG_PER_LB) * 10) / 10;
}

/**
 * A STORED kilogram load as a number in the unit it is read in. Kilograms are
 * returned as they came; non-numeric input is returned unchanged.
 * @param {number|string} kgValue
 * @param {string} [units]
 */
export function loadIn(kgValue, units) {
  if (!isPoundUnit(units)) return kgValue;
  const n = Number(kgValue);
  if (kgValue == null || kgValue === '' || !Number.isFinite(n)) return kgValue;
  return kgToLb(n);
}

/**
 * A figure labelled in a unit back to STORED kilograms: pounds are converted,
 * kilograms returned as they came. For data that carries its own unit label
 * (a Community post's payload), so the reader can show it in THEIR unit.
 * @param {number|string} value
 * @param {string} [units] the unit the figure is labelled in
 */
export function toStoredKg(value, units) {
  if (!isPoundUnit(units)) return value;
  const n = Number(value);
  if (value == null || value === '' || !Number.isFinite(n)) return value;
  return Math.round(n * KG_PER_LB * 1000) / 1000;
}

/**
 * A STORED load trimmed to one decimal for a summary, unless it was lifted in pounds: 90 lb is stored as 40.823 kg, and
 * 40.8 would read back as 89.9 lb. A load that is a half or whole pound, and not one kilogram plates make, keeps its stored decimals.
 */
export function roundLoad(kgValue) {
  const n = Number(kgValue);
  const halves = (n / KG_PER_LB) * 2;
  // 0.024: how far storing (three decimals) or a sync or import (two) can move a half-pound count.
  const inPounds = Math.abs(halves - Math.round(halves)) < 0.024 && Math.abs(n / 1.25 - Math.round(n / 1.25)) > 1e-6;
  return inPounds ? Math.round(n * 1000) / 1000 : Math.round(n * 10) / 10;
}

/**
 * A total in STORED kilograms, rounded so that it is whole in the unit it will be read in. For a total that is kept or
 * passed on; loadTotal writes one.
 */
export function wholeTotalKg(kgValue, units) {
  return isPoundUnit(units) ? toStoredKg(Math.round(kgToLb(kgValue)), units) : Math.round(kgValue);
}

/**
 * A total of STORED kilograms (tonnage, volume) written in the unit it is read
 * in, as a whole number: "1,625 kg", "3,583 lb". It rounds AFTER converting, so
 * a caller hands in the raw kilograms (rounding first would drift a pound
 * total by one). Non-finite input returns the fallback.
 * @param {number|string} kgValue
 * @param {string} [units]
 * @param {{ fallback?: string }} [opts]
 */
export function loadTotal(kgValue, units, opts = {}) {
  const n = Number(loadIn(kgValue, units));
  if (kgValue == null || kgValue === '' || !Number.isFinite(n)) return opts.fallback ?? '';
  return formatWithUnit(formatDecimal(Math.round(n), 0), units || 'kg');
}

// The weight figure alone: whole numbers stay whole, otherwise up to two
// decimals with no trailing zero (92.5 keeps its half plate, 1.25 its
// microplate, 90 is "90"), en-GB grouped above a thousand ("1,625").
export function weightFigure(n, maxDp = 2) {
  const v = Number(n);
  if (n == null || n === '' || !Number.isFinite(v)) return '';
  return britishNumber(v, 0, maxDp);
}

/**
 * A weight with its unit ("72.5 kg"). `value` is the STORED kilograms;
 * `units` is the unit it is read in ('kg', or 'lbs' written "lb"), and pounds
 * are converted here (loadIn). Non-finite input returns the fallback (default '').
 * `maxDp` caps the decimals (default 2, so a 1.25 kg plate keeps its second
 * decimal; an estimated max passes 1).
 * @param {number|string} value
 * @param {{ units?: string, fallback?: string, maxDp?: number }} [opts]
 */
export function kg(value, opts = {}) {
  const lb = isPoundUnit(opts.units);
  const fig = weightFigure(loadIn(value, opts.units), opts.maxDp ?? (lb ? 1 : undefined));
  if (!fig) return opts.fallback ?? '';
  return formatWithUnit(fig, opts.units || 'kg');
}

/**
 * A change in weight with an explicit sign ("+2.5 kg", "−2.5 kg", "0 kg").
 * The minus is the true minus sign (U+2212), not a hyphen, so it lines up with
 * the plus in a column. Display only: it carries no colour or judgement.
 * @param {number|string} delta
 * @param {{ units?: string, fallback?: string }} [opts]
 */
export function signedKg(delta, opts = {}) {
  const v = Number(delta);
  if (delta == null || delta === '' || !Number.isFinite(v)) return opts.fallback ?? '';
  const rounded = Math.round(v * 100) / 100;
  if (rounded === 0) return kg(0, opts);
  const sign = rounded > 0 ? '+' : MINUS;
  return `${sign}${kg(Math.abs(rounded), opts)}`;
}

/**
 * The one way to write a set: "72.5 kg × 8". Every logger, summary, history,
 * share-card and community string for a weight-by-reps set comes through here,
 * so they cannot disagree.
 *
 *   kgByReps(72.5, 8)                        -> "72.5 kg × 8"
 *   kgByReps(70, 8, { units: 'lbs' })        -> "70 lb × 8"
 *   kgByReps(0, 12)                          -> "BW × 12"   (no load: "BW")
 *   kgByReps(40, 8, { assisted: true })      -> "40 kg assistance × 8"
 *   kgByReps(72.5, null)                     -> "72.5 kg"   (no reps logged)
 *   kgByReps(null, null)                     -> ""
 *
 * Options:
 *   units      the unit to show ('kg' default, 'lbs'; a stored 'lbs' is written "lb").
 *   showUnit   false drops the unit: a column whose heading already says KG
 *              ("137.5 × 15"). The set is otherwise written the same.
 *   compact    true drops the thin spaces around the ×: the one fixed-width
 *              column (the logger's Last cell) at larger text sizes.
 *   noLoad     the load text for a set with no weight and reps ('BW');
 *              null prints nothing for such a set.
 *   assisted   adds the word "assistance" after the load.
 *
 * @param {number|string} weight
 * @param {number|string} reps
 * @param {{ units?: string, showUnit?: boolean, compact?: boolean, noLoad?: string|null, assisted?: boolean }} [opts]
 * @returns {string}
 */
export function kgByReps(weight, reps, opts = {}) {
  return setParts(weight, reps, opts).text;
}

/**
 * The same set as kgByReps(), in the pieces the lockup draws: the figure in
 * the numeral role, the unit smaller beside it, then the × and the reps.
 * `parts.text` is the one string; a call site that draws the lockup (the
 * SetLockup component) and one that wants a string (a label, a share card, a
 * test) can therefore never disagree. Options as kgByReps().
 *
 * @param {number|string} weight
 * @param {number|string} reps
 * @param {{ units?: string, showUnit?: boolean, compact?: boolean, noLoad?: string|null, assisted?: boolean }} [opts]
 * @returns {{ figure: string, unit: string, times: string, reps: string, text: string }}
 */
export function setParts(weight, reps, opts = {}) {
  const units = unitLabel(opts.units);
  const w = Number(weight);
  const hasWeight = weight != null && weight !== '' && Number.isFinite(w) && w > 0;
  // A count of zero (or less) is "no reps logged", the same as a missing one,
  // so a set never prints "× 0"; a range such as "8-10" is kept as written.
  const repsNum = Number(reps);
  const noReps = reps == null || reps === '' || (Number.isFinite(repsNum) && repsNum <= 0);
  const r = noReps ? '' : String(reps).trim();
  let figure = '';
  let unit = '';
  if (hasWeight) {
    figure = weightFigure(loadIn(w, opts.units), isPoundUnit(opts.units) ? 1 : undefined);
    const shownUnit = opts.showUnit === false ? '' : units;
    unit = opts.assisted ? `${shownUnit} assistance`.trim() : shownUnit;
  } else if (r && opts.noLoad !== null) {
    figure = opts.noLoad ?? 'BW';
  }
  if (!figure) return { figure: '', unit: '', times: '', reps: '', text: '' };
  const load = unit ? `${figure}${NBSP}${unit}` : figure;
  if (!r) return { figure, unit, times: '', reps: '', text: load };
  const times = opts.compact ? '\u00D7' : TIMES;
  return { figure, unit, times, reps: r, text: `${load}${times}${r}` };
}
