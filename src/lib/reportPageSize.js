/**
 * reportPageSize.js: the paper a PDF is laid out for. expo-print defaults to US Letter, so A4 is asked for unless the
 * device's region is one that prints on Letter. Points at 72 to the inch, as expo-print takes them. Pure apart from
 * reading the device locale.
 */
export const A4 = Object.freeze({ width: 595, height: 842 });
export const US_LETTER = Object.freeze({ width: 612, height: 792 });

const LETTER_REGIONS = new Set(['US', 'CA', 'MX']);

/** The region of a language tag ("en-GB", "es-Latn-MX", "en-US-u-ca-gregory"), or null when it names none. */
export function regionOfLocale(locale) {
  if (typeof locale !== 'string') return null;
  for (const part of locale.split(/[-_]/).slice(1)) {
    if (part.length === 1) return null; // an extension follows; its values are not a region
    if (/^[A-Za-z]{2}$/.test(part)) return part.toUpperCase();
  }
  return null;
}

function deviceLocale() {
  try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch (_) { return null; }
}

/** @returns {{ width: number, height: number }} */
export function reportPageSize(locale = deviceLocale()) {
  return LETTER_REGIONS.has(regionOfLocale(locale)) ? US_LETTER : A4;
}
