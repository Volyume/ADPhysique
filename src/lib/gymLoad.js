/**
 * gymLoad: the one place a gym weight changes between the kilograms the app
 * stores and the pounds a lifter may type and read (LOC-1090, F-174; ruling on
 * LOC-1096).
 *
 * RULE (owner's ruling, 18 Dec 2026, superseding LOC-1096): gym weights are
 * kilograms for everyone. Pounds are an explicit, separate choice (profile field
 * `gymUnits`, 'kg' | 'lbs', absent means 'kg'). The body-weight unit never
 * decides it, and the gym unit never changes the body-weight unit.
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
 * Pure, no I/O, deterministic. lib/format.js is the producer that converts
 * (kg(), kgByReps(), setParts(), loadIn(), loadTotal()): every surface hands
 * it stored kilograms and the person's gym unit (F-174, LOC-1210).
 */
import { kg as formatKg, kgByReps as formatKgByReps, KG_PER_LB, kgToLb, isPoundUnit } from './format';

export { KG_PER_LB, kgToLb, isPoundUnit };

const roundTo = (n, dp) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

/**
 * Normalise a CHOSEN gym unit to the one the logger uses. Only an explicit
 * 'lbs' (or 'lb') gives pounds; absent, null or anything else is kilograms.
 * Never pass the body-weight unit here.
 * @param {string} [gymUnits] 'kg' | 'lbs'
 * @returns {'kg'|'lbs'} the unit gym weights are typed and shown in
 */
export function gymUnitFor(gymUnits) {
  return gymUnits === 'lbs' || gymUnits === 'lb' ? 'lbs' : 'kg';
}

/**
 * The gym unit a saved profile holds. The old `units` field is ignored on
 * purpose: from 18 Dec 2026 morning it could hold 'lbs' that was only derived
 * from the body-weight unit, never chosen.
 * @param {object|null|undefined} profile
 * @returns {'kg'|'lbs'}
 */
export function gymUnitOfProfile(profile) {
  return gymUnitFor(profile?.gymUnits);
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

/**
 * The kilograms to store for a weight box. A box whose text is still exactly what the stored load showed when the
 * box was opened keeps the stored kilograms: a stored load never goes through display rounding (0.1 lb) and back
 * (0.001 kg) without an edit, or an untouched 100 kg set saves as 100.017. Only a box the person changed converts.
 * @param {number|string} text the box text, in the gym unit
 * @param {'kg'|'lbs'} unit
 * @param {number|string|null|undefined} storedKg the stored load the box was opened with, if any
 * @returns {number}
 */
export function entryTextToStoredKg(text, unit, storedKg) {
  if (unit === 'lbs' && storedKg != null && storedKg !== '' && String(text ?? '').trim() === kgToEntryText(storedKg, unit)) {
    const n = Number(storedKg);
    if (Number.isFinite(n)) return n;
  }
  return entryTextToKg(text, unit);
}

/** A stored kg load as a number in the gym unit (for figures drawn as numbers). */
export function kgToUnit(kg, unit) {
  const n = Number(kg);
  if (!Number.isFinite(n)) return n;
  return unit === 'lbs' ? kgToLb(n) : n;
}

/** True for either spelling the app uses for pounds: 'lbs' (stored) or 'lb' (written). */
export const isPounds = isPoundUnit;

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
  // format.js converts the stored kilograms for pounds (F-174).
  return formatKg(kgValue, { ...opts, units: unitWord(unit), maxDp: opts.maxDp ?? (lb ? 1 : undefined) });
}

/** "135 lb × 8" or "61.2 kg × 8": a stored kg set written in the gym unit. */
export function showSet(kgValue, reps, unit, opts = {}) {
  return formatKgByReps(kgValue, reps, { ...opts, units: unitWord(unit) });
}
