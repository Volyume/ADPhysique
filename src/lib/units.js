/**
 * Body weight unit helpers.
 *
 * Gym weights (barbells, dumbbells) always use the `units` store value (kg|lbs).
 * Body weight uses the separate `bodyWeightUnits` value (st|kg|lbs).
 *
 * All internal storage is kg. These functions convert for display/input only.
 */

// ─── The one default unit (F-044, LOC-870) ────────────────────────────────────

const BODY_WEIGHT_UNITS = ['st', 'kg', 'lbs'];

/**
 * The unit a helper uses when the caller did not pass a valid one. There is ONE
 * default: the unit the person chose in Settings > Units, read from the store
 * (`bodyWeightUnits`). Before, each helper defaulted a missing unit to stone on
 * its own, so a caller reading the unit from a stale or empty profile copy
 * printed "12st 13.5lb" for someone who chose kg. 'st' remains only when the
 * store has no valid value (its own initial state) or cannot be read. An explicit
 * valid unit always wins. The store is read lazily to avoid an import cycle.
 *
 * @param {string} [unit]
 * @returns {'st'|'kg'|'lbs'}
 */
export function resolveBodyWeightUnit(unit) {
  if (BODY_WEIGHT_UNITS.includes(unit)) return unit;
  try {
    // eslint-disable-next-line global-require
    const fromStore = require('../store/useAppStore').default?.getState?.()?.bodyWeightUnits;
    if (BODY_WEIGHT_UNITS.includes(fromStore)) return fromStore;
  } catch (_) { /* store unavailable: fall through to the store's initial unit */ }
  return 'st';
}

// ─── Conversions ──────────────────────────────────────────────────────────────

// A typed number may use a comma decimal separator on a comma-locale device
// (pre-release sweep 2026-07-27, B1). parseFloat would silently truncate it.
import { parseDecimalInput, parseIntegerInput } from './parseDecimalInput';

export function stoneLbsToKg(stone, lbs = 0) {
  const totalLbs = (parseIntegerInput(stone) || 0) * 14 + (parseDecimalInput(lbs) || 0);
  return totalLbs * 0.453592;
}

export function kgToStoneLbs(kg) {
  const totalLbs = kg / 0.453592;
  let stone = Math.floor(totalLbs / 14);
  let lbs   = Math.round((totalLbs % 14) * 2) / 2; // round to nearest 0.5 lb
  // Carry when rounding pushes the remainder up to a full stone (audit
  // 2026-07-01): e.g. 13.8 lb rounds to 14.0, which must read as the next
  // stone + 0 lb, not "N st 14 lb". Without this the st/lb display and the
  // st/lb round-trip on edit both corrupt near every stone boundary.
  if (lbs >= 14) { stone += 1; lbs = 0; }
  return { stone, lbs };
}

export function kgToLbs(kg) {
  return kg / 0.453592;
}

export function lbsToKg(lbs) {
  return lbs * 0.453592;
}

// ─── Parsing input → kg ───────────────────────────────────────────────────────

/**
 * Parses a body weight value (or stone+lbs pair) and returns kg.
 *
 * @param {string}  value           - main input string
 * @param {string}  bodyWeightUnits - 'st' | 'kg' | 'lbs'
 * @param {string}  [stoneLbsExtra] - lbs remainder when unit is 'st'
 * @returns {number} weight in kg, or NaN if unparseable
 */
export function parseBodyWeightToKg(value, bodyWeightUnits, stoneLbsExtra = '0') {
  const unit = resolveBodyWeightUnit(bodyWeightUnits);
  if (unit === 'st') {
    return stoneLbsToKg(value, stoneLbsExtra);
  }
  if (unit === 'lbs') {
    return lbsToKg(parseDecimalInput(value));
  }
  return parseDecimalInput(value); // kg
}

// ─── Formatting kg → display string ──────────────────────────────────────────

/**
 * Formats a kg value for display in the given body weight unit.
 *
 * @param {number}  kg
 * @param {string}  bodyWeightUnits - 'st' | 'kg' | 'lbs'
 * @returns {string}
 */
export function formatBodyWeight(kg, bodyWeightUnits) {
  if (kg == null || isNaN(kg)) return '';
  const unit = resolveBodyWeightUnit(bodyWeightUnits);
  if (unit === 'st') {
    const { stone, lbs } = kgToStoneLbs(kg);
    return lbs > 0 ? `${stone} st ${lbs} lb` : `${stone} st`;
  }
  if (unit === 'lbs') {
    return `${Math.round(kgToLbs(kg))} lb`;
  }
  return `${parseFloat(kg.toFixed(1))} kg`;
}

/**
 * The name the Today strip and the check-in call. It was a second, tighter
 * spelling ("12st 8.5lb" beside "12 st 9.5 lb" elsewhere); it is now the one
 * formatter above, so the two cannot differ again.
 */
export const formatBodyWeightShort = formatBodyWeight;

/**
 * Weekly body-weight rate in the user's DISPLAY units (Campaign 23 §15:
 * units stay single-system — never a kg rate beside a pounds weight on one
 * surface). Stone users read small weekly changes in lbs (the stone
 * system's own sub-unit); lbs users read lbs; kg users read kg. One
 * decimal, signed.
 *
 * @param {number} kgPerWeek - signed weekly change in kg
 * @param {'st'|'lbs'|'kg'} bodyWeightUnits
 * @returns {string} e.g. "-0.4 kg a week", "+0.9 lb a week", "" for bad input (the app's one spelling of a rate, census P10)
 */
export function formatBodyWeightRate(kgPerWeek, bodyWeightUnits) {
  if (kgPerWeek == null || isNaN(kgPerWeek)) return '';
  const chosen = resolveBodyWeightUnit(bodyWeightUnits);
  const inLbs = chosen === 'st' || chosen === 'lbs';
  const value = inLbs ? kgToLbs(kgPerWeek) : kgPerWeek;
  const unit = inLbs ? 'lb' : 'kg';
  // Two decimals, trimmed: at one decimal a rate of 0.16 and one of 0.22 both
  // printed "0.2", one beside "Holding steady" and one beside "Trending up"
  // (closing review S1: the number shown must be the number judged).
  return `${value > 0 ? '+' : ''}${parseFloat(value.toFixed(2))} ${unit} a week`;
}

/**
 * A weekly rate read off a short window, said as an estimate (LOC-855 ruling Q2 in loc1116-rulings, R156):
 * "about 5.2 lb a week". A slope over a fortnight or less, stretched to a week, cannot support more than the
 * person's scale can show, so the figure is rounded to that resolution and nothing finer, and carries "about".
 * The step is 0.1 lb or 0.05 kg (the latter needs two decimals), confirmed by the CEO on LOC-1154 (15 Dec).
 * The unit word is the one the trend figure beside it prints ("lb", as formatBodyWeight and
 * formatBodyWeightRate spell it): one unit form per line. Two rates the old display told apart (0.16 and
 * 0.22 kg, closing review S1) stay apart: 0.15 and 0.2 kg, or 0.4 and 0.5 lb. The sign is dropped only when
 * the caller says the words beside it already name the direction. The engine's own rate, and
 * formatBodyWeightRate (the coaching review and the nutrition targets), are unchanged.
 *
 * @param {number} kgPerWeek - signed weekly change in kg
 * @param {'st'|'lbs'|'kg'} bodyWeightUnits
 * @param {{ signed?: boolean }} [opts] signed keeps a "+" or "-" (default true)
 * @returns {string} e.g. "about 5.2 lb a week", "" for bad input
 */
export function formatApproxBodyWeightRate(kgPerWeek, bodyWeightUnits, { signed = true } = {}) {
  if (kgPerWeek == null || isNaN(kgPerWeek)) return '';
  const chosen = resolveBodyWeightUnit(bodyWeightUnits);
  const inLbs = chosen === 'st' || chosen === 'lbs';
  const value = inLbs ? kgToLbs(kgPerWeek) : kgPerWeek;
  const step = inLbs ? 0.1 : 0.05;
  const rounded = Math.round(Math.abs(value) / step) * step;
  const text = parseFloat(rounded.toFixed(2));
  const sign = signed && rounded > 0 ? (value > 0 ? '+' : '-') : '';
  return `about ${sign}${text} ${inLbs ? 'lb' : 'kg'} a week`;
}

/**
 * Returns the unit label suffix for body weight (e.g. for input placeholders).
 */
export function bodyWeightUnitLabel(bodyWeightUnits) {
  const unit = resolveBodyWeightUnit(bodyWeightUnits);
  if (unit === 'st')  return 'st / lb';
  if (unit === 'lbs') return 'lb';
  return 'kg';
}

/**
 * Decomposes a known-kg value back into stone+lbs strings for pre-filling
 * two-field inputs.
 *
 * @returns {{ stoneStr: string, lbsStr: string }}
 */
export function kgToStoneLbsStrings(kg) {
  if (!kg || isNaN(kg)) return { stoneStr: '', lbsStr: '' };
  const { stone, lbs } = kgToStoneLbs(kg);
  return { stoneStr: String(stone), lbsStr: lbs > 0 ? String(lbs) : '0' };
}

// ─── Height helpers ───────────────────────────────────────────────────────────

/**
 * Returns true when the given bodyWeightUnits implies imperial height (ft/in).
 * UK users who use st or lbs for body weight also use ft/in for height.
 */
export function usesImperialHeight(bodyWeightUnits) {
  return bodyWeightUnits === 'st' || bodyWeightUnits === 'lbs';
}

export function ftInToCm(ft, inches) {
  return Math.round(((parseIntegerInput(ft) || 0) * 12 + (parseIntegerInput(inches) || 0)) * 2.54);
}

// ─── Tape measurements ───────────────────────────────────────────────────────
//
// Stored in centimetres. There is no length setting: it follows the same rule
// as height (usesImperialHeight), so stone and pound users read inches.

export const CM_PER_INCH = 2.54;

/** @returns {'cm'|'in'} the unit tape measurements are shown and typed in. */
export function lengthUnitFor(bodyWeightUnits) {
  return usesImperialHeight(resolveBodyWeightUnit(bodyWeightUnits)) ? 'in' : 'cm';
}

/** Stored centimetres as a number in the shown unit, to one decimal place. */
export function cmToLength(cm, unit) {
  const value = unit === 'in' ? Number(cm) / CM_PER_INCH : Number(cm);
  return Math.round(value * 10) / 10;
}

/** A figure in the shown unit as centimetres. Three decimals, so no float noise is stored. */
export function lengthToCm(value, unit) {
  const cm = unit === 'in' ? Number(value) * CM_PER_INCH : Number(value);
  return Math.round(cm * 1000) / 1000;
}
