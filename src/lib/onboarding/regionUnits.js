/**
 * regionUnits.js: which units setup offers first, from the phone's region
 * (LOC-870, F-403).
 *
 * Setup used to open every person on stone and feet, wherever they were. The
 * region the phone reports picks the starting choice instead:
 *
 *   body weight   UK -> stone and pounds ('st'), US -> pounds ('lbs'), anywhere
 *                 else, or a phone that does not say -> kilograms ('kg')
 *   height        UK and US -> feet and inches ('imperial'), anywhere else, or
 *                 a phone that does not say -> centimetres ('metric')
 *
 * It is only the starting choice. The person can change both with the unit
 * switch beside the field, and nothing saved or converted changes: the picker
 * still writes the same values and the same conversions read them.
 *
 * The locale comes from `Intl.DateTimeFormat().resolvedOptions().locale`, the
 * way the app already reads it elsewhere (no new dependency). Pure apart from
 * that one read, which is wrapped and falls back to "does not say".
 */

/** The region part of a BCP 47 / POSIX locale tag ("en-GB", "en_US", "en-Latn-US"), upper-case, or null. */
export function regionFromLocale(locale) {
  if (typeof locale !== 'string') return null;
  const parts = locale.split(/[-_]/).slice(1);
  const region = parts.find((p) => /^[A-Za-z]{2}$/.test(p) || /^\d{3}$/.test(p));
  return region ? region.toUpperCase() : null;
}

/** The phone's locale tag, or null when it cannot be read. */
export function deviceLocale() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || null;
  } catch (_) {
    return null;
  }
}

/** 'st' | 'kg' | 'lbs' for a locale tag. */
export function defaultBodyWeightUnit(locale = deviceLocale()) {
  const region = regionFromLocale(locale);
  if (region === 'GB') return 'st';
  if (region === 'US') return 'lbs';
  return 'kg';
}

/** 'imperial' | 'metric' for a locale tag. */
export function defaultHeightUnit(locale = deviceLocale()) {
  const region = regionFromLocale(locale);
  return region === 'GB' || region === 'US' ? 'imperial' : 'metric';
}
