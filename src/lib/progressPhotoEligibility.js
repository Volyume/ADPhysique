/**
 * progressPhotoEligibility: who may take progress photos, and when a photo
 * set may be scored (LOC-876 s3, owner answer 11 Dec 2026: "Progress photos:
 * 18+ only, and no scoring under calm mode or a flag"; F-101, F-102, F-103).
 *
 * Pure. Fails CLOSED: an unknown date of birth is treated as not adult, so a
 * missing or unreadable profile never opens body photos or a score. The
 * suppression input is the screen's existing gate (usePhotoSuppression OR its
 * raw calm read): calm mode, an open flag or a failed read.
 */
import { ageYearsFromDateOfBirth } from './profileAge';

export const PHOTO_MIN_AGE_YEARS = 18;

/** 'adult' | 'minor' | 'unknown' from the profile's date of birth. */
export function photoAgeVerdict(dateOfBirth, now = new Date()) {
  const age = ageYearsFromDateOfBirth(dateOfBirth ?? null, now);
  if (age == null) return 'unknown';
  return age >= PHOTO_MIN_AGE_YEARS ? 'adult' : 'minor';
}

/** May this person take progress photos at all? Adults only. */
export function photoCaptureAllowed(ageVerdict) {
  return ageVerdict === 'adult';
}

/** May a photo set be analysed and scored now? Adults, and never under suppression. */
export function photoScoringAllowed({ ageVerdict, suppressed }) {
  return ageVerdict === 'adult' && suppressed === false;
}

/** The one calm line shown in place of capture when photos are not open to this person. */
export function photoAgeNote(ageVerdict) {
  if (ageVerdict === 'minor') return 'Progress photos are for people aged 18 and over.';
  if (ageVerdict === 'unknown') return 'Progress photos are for people aged 18 and over. Add your date of birth in your profile to use them.';
  return null;
}
