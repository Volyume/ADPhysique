/**
 * LOC-877 piece 20a, p1 (owner decision 11 Dec 2026, card e8cd6940):
 *   F-006  usage-data sharing is OPT-IN and syncs with the account
 *   F-255  the anonymous photo-calibration upload runs only with that
 *          consent, and never under calm mode or an open ED flag
 *
 * Written to fail on the old behaviour: opt-out default, device-only choice,
 * unconditional calibration upload. Behavioural where the code is pure,
 * source-level where the mechanism spans screens.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..', '..', '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

const mockSuppressed = jest.fn();
jest.mock('../../hooks/usePhotoSuppression', () => ({
  __esModule: true,
  readEdOrCalmSuppressed: (...a) => mockSuppressed(...a),
  default: jest.fn(),
}));

let mockEnabled = false;
jest.mock('../telemetry/transport', () => ({
  isTelemetryEnabled: () => mockEnabled,
  setTelemetryEnabled: (v) => { mockEnabled = v !== false; },
}));

describe('F-006: the consent key syncs with the account, guarded, and the legacy key stays inert', () => {
  const { shouldSyncPref, isGuardedPref } = require('../sync');
  const { USAGE_DATA_CONSENT_KEY, PRIVACY_PREFS_KEY } = require('../privacyPrefs');

  test('the new consent key is a synced guarded pref (a stale device cannot turn it back on)', () => {
    expect(shouldSyncPref(USAGE_DATA_CONSENT_KEY)).toBe(true);
    expect(isGuardedPref(USAGE_DATA_CONSENT_KEY)).toBe(true);
  });

  test('the legacy opt-out key is still never synced in either direction', () => {
    expect(shouldSyncPref(PRIVACY_PREFS_KEY)).toBe(false);
  });

  test('the pull re-reads the consent into the store and transport after applying it', () => {
    const sync = read('src', 'lib', 'sync.js');
    expect(sync).toMatch(/kept\.some\(r => r\.key === '@volyume_usage_data_consent'\)[\s\S]{0,300}loadPrivacyPrefs\(\)/);
  });
});

describe('F-006: stored value shape and reading', () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  const { loadPrivacyPrefs, usageDataConsentValue, USAGE_DATA_CONSENT_KEY, PRIVACY_PREFS_KEY } = require('../privacyPrefs');
  const store = () => (AsyncStorage.default ?? AsyncStorage);

  beforeEach(async () => { await store().clear(); });

  test('nothing stored is no consent; a stored granted:true is consent', async () => {
    expect((await loadPrivacyPrefs('u1')).prefs).toBeNull();
    await store().setItem(USAGE_DATA_CONSENT_KEY, usageDataConsentValue(true, 'u1'));
    expect((await loadPrivacyPrefs('u1')).prefs).toEqual({ analyticsConsent: true });
    await store().setItem(USAGE_DATA_CONSENT_KEY, usageDataConsentValue(false, 'u1'));
    expect((await loadPrivacyPrefs('u1')).prefs).toEqual({ analyticsConsent: false });
  });

  test('a yes that belongs to another account, or to nobody, is not consent', async () => {
    await store().setItem(USAGE_DATA_CONSENT_KEY, usageDataConsentValue(true, 'u1'));
    expect((await loadPrivacyPrefs('u2')).prefs).toEqual({ analyticsConsent: false });
    expect((await loadPrivacyPrefs(null)).prefs).toBeNull();
    await store().setItem(USAGE_DATA_CONSENT_KEY, '{"granted":true}');
    expect((await loadPrivacyPrefs('u1')).prefs).toEqual({ analyticsConsent: false });
  });

  test('an old analyticsOptOut:false is NOT read as a yes', async () => {
    await store().setItem(PRIVACY_PREFS_KEY, JSON.stringify({ analyticsOptOut: false }));
    expect((await loadPrivacyPrefs('u1')).prefs).toBeNull();
  });

  test('a malformed value is not consent', async () => {
    await store().setItem(USAGE_DATA_CONSENT_KEY, '{"granted":"yes","uid":"u1"}');
    expect((await loadPrivacyPrefs('u1')).prefs).toEqual({ analyticsConsent: false });
  });
});

describe('F-255: isCalibrationUploadAllowed', () => {
  const { isCalibrationUploadAllowed } = require('../progressScanCalibrationTelemetry');

  beforeEach(() => { mockSuppressed.mockReset(); mockEnabled = false; });

  test('no usage-data consent: no upload, and the safety read is not even needed', async () => {
    mockEnabled = false;
    mockSuppressed.mockResolvedValue(false);
    expect(await isCalibrationUploadAllowed('u1')).toBe(false);
  });

  test('consent given, calm mode or ED flag open: no upload', async () => {
    mockEnabled = true;
    mockSuppressed.mockResolvedValue(true);
    expect(await isCalibrationUploadAllowed('u1')).toBe(false);
  });

  test('consent given and not suppressed: upload allowed', async () => {
    mockEnabled = true;
    mockSuppressed.mockResolvedValue(false);
    expect(await isCalibrationUploadAllowed('u1')).toBe(true);
    expect(mockSuppressed).toHaveBeenCalledWith('u1');
  });

  test('a failed safety read fails closed', async () => {
    mockEnabled = true;
    mockSuppressed.mockRejectedValue(new Error('io'));
    expect(await isCalibrationUploadAllowed('u1')).toBe(false);
  });
});

describe('F-255 / F-006: wiring', () => {
  test('finishProgressScanSession sends the row only after the gate says yes', () => {
    const src = read('src', 'lib', 'progressScanStore.js');
    expect(src).toMatch(/telemetry\.isCalibrationUploadAllowed\(userId\)[\s\S]{0,200}allowed[\s\S]{0,200}telemetry\.submitScanCalibrationRow/);
    // The ungated direct call is gone.
    expect(src).not.toMatch(/telemetry\.submitScanCalibrationRow\(telemetry\.withFounderVisionDebug\(row\)\)\.catch/);
  });

  test('the Settings switch reads and writes the consent, off by default', () => {
    const src = read('src', 'screens', 'SettingsPrivacyScreen.js');
    expect(src).toMatch(/value=\{privacy\?\.analyticsConsent === true\}/);
    expect(src).toMatch(/onValueChange=\{v => setAnalyticsConsent\(v\)\}/);
    expect(src).not.toMatch(/analyticsOptOut/);
  });

  test('the transport starts disabled', () => {
    expect(read('src', 'lib', 'telemetry', 'transport.js')).toMatch(/let _enabled = false;/);
  });
});
