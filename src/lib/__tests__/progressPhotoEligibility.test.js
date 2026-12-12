/**
 * LOC-876 s3 (owner answer 11 Dec 2026; F-101, F-102): progress photos are
 * for adults only, and a set is never analysed or scored under calm mode, an
 * open ED flag or a failed suppression read. Pins the pure rule (fails
 * closed on an unknown date of birth) and the screen wiring that consumes it.
 */
import fs from 'fs';
import path from 'path';
import {
  photoAgeVerdict, photoCaptureAllowed, photoScoringAllowed, photoAgeNote,
} from '../progressPhotoEligibility';

const NOW = new Date(2026, 11, 11);

describe('progress photo eligibility', () => {
  test('18th birthday today is adult; the day before is minor', () => {
    expect(photoAgeVerdict('2008-12-11', NOW)).toBe('adult');
    expect(photoAgeVerdict('2008-12-12', NOW)).toBe('minor');
  });

  test('missing or unreadable date of birth fails closed', () => {
    for (const dob of [null, undefined, '', 'not-a-date']) {
      const v = photoAgeVerdict(dob, NOW);
      expect(v).toBe('unknown');
      expect(photoCaptureAllowed(v)).toBe(false);
      expect(photoScoringAllowed({ ageVerdict: v, suppressed: false })).toBe(false);
    }
  });

  test('a minor can neither capture nor be scored', () => {
    expect(photoCaptureAllowed('minor')).toBe(false);
    expect(photoScoringAllowed({ ageVerdict: 'minor', suppressed: false })).toBe(false);
    expect(photoAgeNote('minor')).toMatch(/18 and over/);
  });

  test('suppression (calm, flag or failed read) always closes scoring for an adult', () => {
    expect(photoScoringAllowed({ ageVerdict: 'adult', suppressed: true })).toBe(false);
    expect(photoScoringAllowed({ ageVerdict: 'adult', suppressed: undefined })).toBe(false);
    expect(photoScoringAllowed({ ageVerdict: 'adult', suppressed: false })).toBe(true);
  });

  test('pending verdict keeps capture closed with no note', () => {
    expect(photoCaptureAllowed('pending')).toBe(false);
    expect(photoAgeNote('pending')).toBeNull();
  });
});

describe('ProgressPhotosScreen wiring', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../screens/ProgressPhotosScreen.js'), 'utf8');

  test('the scored route is offered only when scoring is allowed', () => {
    expect(src).toMatch(/includeScan:\s*scoringAllowed/);
    expect(src).not.toMatch(/includeScan:\s*true/);
  });

  test('start, capture-analyse and finish each re-check scoring at the moment of use', () => {
    expect(src).toMatch(/async function openProgressScan[\s\S]{0,120}if \(!scoringAllowedRef\.current\) return;/);
    const guards = src.match(/if \(!scoringAllowedRef\.current\)/g) || [];
    expect(guards.length).toBeGreaterThanOrEqual(3);
    expect(src).toMatch(/if \(!scoringAllowedRef\.current\) \{[\s\S]{0,200}deleteProgressScanSession\([^)]*deleteFiles: false/);
  });

  test('adding a photo is closed to anyone not known to be an adult', () => {
    expect(src).toMatch(/function onAdd\(\) \{\s*if \(!captureAllowed\) return;/);
  });
});
