import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getProgressScanHideExactPreference,
  PROGRESS_SCAN_HIDE_EXACT_KEY,
  setProgressScanHideExactPreference,
  getProgressPhotoDisclosureAgreed,
  getSeenRecalibrationScanIds,
  markRecalibrationNoteSeen,
  nextSeenRecalibrationIds,
  PROGRESS_PHOTO_DISCLOSURE_AGREED_KEY,
  PROGRESS_SCAN_RECALIBRATION_SEEN_KEY,
  setProgressPhotoDisclosureAgreed,
  getProgressScanCapturePreferences,
  setProgressScanCameraFacingPreference,
  setProgressScanTimerPreference,
  PROGRESS_SCAN_CAMERA_FACING_KEY,
  PROGRESS_SCAN_TIMER_SECONDS_KEY,
  normaliseProgressScanTimerSeconds,
  normaliseProgressScanCameraFacing,
} from '../progressScanPreferences';

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('progressScanPreferences', () => {
  test('new installs default to trend-only Volyume Score details', async () => {
    expect(await getProgressScanHideExactPreference()).toBe(true);
  });

  test('saved hide-exact preference is respected', async () => {
    await setProgressScanHideExactPreference(false);
    expect(await AsyncStorage.getItem(PROGRESS_SCAN_HIDE_EXACT_KEY)).toBe('false');
    expect(await getProgressScanHideExactPreference()).toBe(false);

    await setProgressScanHideExactPreference(true);
    expect(await AsyncStorage.getItem(PROGRESS_SCAN_HIDE_EXACT_KEY)).toBe('true');
    expect(await getProgressScanHideExactPreference()).toBe(true);
  });
});

// Launch capture defaults (founder 2026-07-12): a new user opens the scan
// camera self-facing (front) with a 5-second timer selected. An explicit choice
// is preserved -- including an explicit "no timer" (0), which must not be
// re-defaulted back to 5 (the Number(null)===0 trap the read path guards).
describe('progress-scan capture defaults', () => {
  test('a new install defaults to the front camera and a 5-second timer', async () => {
    const prefs = await getProgressScanCapturePreferences();
    expect(prefs).toEqual({ cameraFacing: 'front', timerSeconds: 5 });
  });

  test('an explicit rear-camera + timer-off choice is preserved, not re-defaulted', async () => {
    await setProgressScanCameraFacingPreference('back');
    await setProgressScanTimerPreference(0);
    expect(await AsyncStorage.getItem(PROGRESS_SCAN_CAMERA_FACING_KEY)).toBe('back');
    expect(await AsyncStorage.getItem(PROGRESS_SCAN_TIMER_SECONDS_KEY)).toBe('0');
    const prefs = await getProgressScanCapturePreferences();
    expect(prefs).toEqual({ cameraFacing: 'back', timerSeconds: 0 });
  });

  test('an explicit 10s / front choice round-trips', async () => {
    await setProgressScanCameraFacingPreference('front');
    await setProgressScanTimerPreference(10);
    const prefs = await getProgressScanCapturePreferences();
    expect(prefs).toEqual({ cameraFacing: 'front', timerSeconds: 10 });
  });

  test('normalise falls back to the launch defaults for null/invalid values', () => {
    expect(normaliseProgressScanCameraFacing(null)).toBe('front');
    expect(normaliseProgressScanCameraFacing('sideways')).toBe('front');
    expect(normaliseProgressScanCameraFacing('back')).toBe('back');
    expect(normaliseProgressScanTimerSeconds('nonsense')).toBe(5);
    expect(normaliseProgressScanTimerSeconds(7)).toBe(5);
    expect(normaliseProgressScanTimerSeconds(0)).toBe(0);
    expect(normaliseProgressScanTimerSeconds(10)).toBe(10);
  });
});

// Wave 3: the recalibration note and the meaning moment each render at most
// once ever, backed by these two device-local flags.
describe('nextSeenRecalibrationIds (pure reducer)', () => {
  test('appends a new id once and is a no-op for a duplicate', () => {
    expect(nextSeenRecalibrationIds([], 'a')).toEqual(['a']);
    const withA = nextSeenRecalibrationIds([], 'a');
    expect(nextSeenRecalibrationIds(withA, 'a')).toBe(withA); // same reference: true no-op
    expect(nextSeenRecalibrationIds(withA, 'b')).toEqual(['a', 'b']);
  });

  test('ignores a missing scan id and a non-array input', () => {
    expect(nextSeenRecalibrationIds(['a'], null)).toEqual(['a']);
    expect(nextSeenRecalibrationIds(undefined, 'a')).toEqual(['a']);
  });

  test('caps the stored list so a long-lived install cannot grow it without bound', () => {
    const many = Array.from({ length: 500 }, (_, i) => `id-${i}`);
    const next = nextSeenRecalibrationIds(many, 'new-id');
    expect(next).toHaveLength(500);
    expect(next[0]).toBe('id-1'); // oldest dropped
    expect(next[next.length - 1]).toBe('new-id');
  });
});

describe('recalibration-seen persistence', () => {
  test('new installs report no scan ids as seen', async () => {
    expect(await getSeenRecalibrationScanIds()).toEqual([]);
  });

  test('marking a scan id seen persists it, and marking it twice is idempotent', async () => {
    await markRecalibrationNoteSeen('scan-1');
    expect(await getSeenRecalibrationScanIds()).toEqual(['scan-1']);
    await markRecalibrationNoteSeen('scan-1');
    expect(await getSeenRecalibrationScanIds()).toEqual(['scan-1']);
    await markRecalibrationNoteSeen('scan-2');
    expect(await getSeenRecalibrationScanIds()).toEqual(['scan-1', 'scan-2']);
  });

  test('a missing scan id is a no-op', async () => {
    await markRecalibrationNoteSeen(null);
    expect(await AsyncStorage.getItem(PROGRESS_SCAN_RECALIBRATION_SEEN_KEY)).toBeNull();
  });

  test('a corrupt stored value fails soft to an empty list rather than throwing', async () => {
    await AsyncStorage.setItem(PROGRESS_SCAN_RECALIBRATION_SEEN_KEY, 'not json');
    expect(await getSeenRecalibrationScanIds()).toEqual([]);
  });
});

// p9 / F-100 (LOC-1217): the photo disclosure's own agreement, asked before the first capture.
describe('photo disclosure agreement', () => {
  test('a new install has not agreed, and the old after-capture meaning-moment flag does not count', async () => {
    await AsyncStorage.setItem('@volyume_progress_scan_meaning_moment_seen', 'true');
    expect(await getProgressPhotoDisclosureAgreed()).toBe(false);
  });

  test('agreeing persists true', async () => {
    await setProgressPhotoDisclosureAgreed();
    expect(await AsyncStorage.getItem(PROGRESS_PHOTO_DISCLOSURE_AGREED_KEY)).toBe('true');
    expect(await getProgressPhotoDisclosureAgreed()).toBe(true);
  });

  test('a failed read fails closed: not agreed, so the person is asked again', async () => {
    const spy = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('read failed'));
    expect(await getProgressPhotoDisclosureAgreed()).toBe(false);
    spy.mockRestore();
  });
});
