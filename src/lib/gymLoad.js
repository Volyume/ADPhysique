/**
 * gymLoad: the one place a gym weight changes between the kilograms the app
 * stores and the pounds a lifter may type and read (LOC-1090, F-174; ruling on
 * LOC-1096).
 *
 * RULE (one helper for both pieces): gym weights show in pounds only when the
 * person's BODY unit is pounds. Stone and kg users see kilograms.
 *
 * STORAGE never changes: every set, record and target is kilograms in the
 * database, the store, the sync layer and the engine. Pounds exist only at the
 * edge of the logger: the text a lifter types and the figures drawn there.
 *
 * ROUND TRIP: pounds are typed to one decimal at most, stored as kilograms to
 * three decimals (finer than a 0.1 lb step is), and shown back rounded to one
 * decimal, so kg -> lb -> kg returns the stored value and a set edited and
 * saved again never drifts.
 *
 * Pure, no I/O, deterministic. This module does NOT change lib/format.js:
 * every other surface keeps showing kilograms with a kg label until 20c-3
 * makes the formatter convert at its producer.
 */
import { kg as formatKg, kgByReps as formatKgByReps } from './format';

export const KG_PER_LB = 0.45359237;

const roundTo = (n, dp) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

/**
 * @param {string} [bodyWeightUnits] 'st' | 'kg' | 'lbs'
 * @returns {'kg'|'lbs'} the unit gym weights are typed and shown in
 */
export function gymUnitFor(bodyWeightUnits) {
  return bodyWeightUnits === 'lbs' ? 'lbs' : 'kg';
}

/** Kilograms to a pound figure, one decimal. */
export function kgToLb(kg) {
  return roundTo(Number(kg) / KG_PER_LB, 1);
}

/** Pounds to kilograms, three decimals (what is stored). */
export function lbToKg(lb) {
  return roundTo(Number(lb) * KG_PER_LB, 3);
}

/**
 * A stored kg weight as the text of the entry field in the gym unit. kg is
 * returned unchanged (its own text); pounds are written without a trailing
 * zero ("135", "137.8"). Empty or non-numeric input is returned as ''.
 * @param {number|string|null|undefined} kg
 * @param {'kg'|'lbs'} unit
 * @returns {string}
 */
export function kgToEntryText(kg, unit) {
  if (kg == null || kg === '') return '';
  if (unit !== 'lbs') return String(kg);
  const n = Number(kg);
  if (!Number.isFinite(n)) return '';
  return String(kgToLb(n));
}

/**
 * The text a lifter typed in the gym unit, as the kilograms to store. A comma
 * is a decimal point. Unparseable input gives NaN (the caller's own check
 * refuses it, as it does for kg).
 * @param {number|string} text
 * @param {'kg'|'lbs'} unit
 * @returns {number}
 */
export function entryTextToKg(text, unit) {
  const n = typeof text === 'number' ? text : parseFloat(String(text ?? '').replace(',', '.'));
  if (!Number.isFinite(n)) return NaN;
  return unit === 'lbs' ? lbToKg(n) : n;
}

/** A stored kg load as a number in the gym unit (for figures drawn as numbers). */
export function kgToUnit(kg, unit) {
  const n = Number(kg);
  if (!Number.isFinite(n)) return n;
  return unit === 'lbs' ? kgToLb(n) : n;
}

/** True for either spelling the app uses for pounds: 'lbs' (stored) or 'lb' (written). */
export function isPounds(unit) {
  return unit === 'lbs' || unit === 'lb';
}

/** The unit as written next to a figure: "lb" or "kg". */
export function unitWord(unit) {
  return isPounds(unit) ? 'lb' : 'kg';
}

/**
 * Display helpers that take a STORED kilogram figure and the gym unit and
 * hand back what the logger draws. They use the format.js producers for the
 * writing (grouping, no-break space, decimals) and only add the conversion.
 */
export function loadFigure(kg, unit) {
  return kgToUnit(kg, isPounds(unit) ? 'lbs' : 'kg');
}

/** "135 lb" or "61.2 kg": a stored kg load written in the gym unit (pounds to one decimal, kg exactly as before). */
export function showLoad(kgValue, unit, opts = {}) {
  const lb = isPounds(unit);
  return formatKg(loadFigure(kgValue, unit), { ...opts, units: unitWord(unit), maxDp: opts.maxDp ?? (lb ? 1 : undefined) });
}

/** "135 lb × 8" or "61.2 kg × 8": a stored kg set written in the gym unit. */
export function showSet(kgValue, reps, unit, opts = {}) {
  return formatKgByReps(loadFigure(kgValue, unit), reps, { ...opts, units: unitWord(unit) });
}
