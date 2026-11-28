/**
 * Display helpers for the kit. S13: every weight on a screen follows the
 * person's unit setting. Storage is kg (units.js); only display converts.
 * `units` is the app's gym-weight setting, 'kg' or 'lbs'. Body weight has its
 * own setting ('st', 'kg', 'lbs'): screens call units.formatBodyWeight for it.
 */
import { kgToLbs } from '../../lib/units';

/** "180 kg" or "397 lbs": a load in the person's unit. */
export function formatLoad(kg, units = 'kg') {
  if (kg == null || Number.isNaN(kg)) return '';
  if (units === 'lbs') return `${Math.round(kgToLbs(kg))} lbs`;
  return `${parseFloat(kg.toFixed(1))} kg`;
}

/** Whole number with thousands separators, "17,192". */
export function formatCount(n) {
  if (n == null || Number.isNaN(n)) return '';
  return Math.round(n).toLocaleString('en-GB');
}
