// LOC-876 / F-115 (owner answer 11 Dec 2026, p16): the scan calibration export
// and the founder vision debug are development-build only. REWRITTEN: this
// suite used to pin that three founder emails were allowed in RELEASE builds
// through compiled-in SHA-256 digests. Written to FAIL if any account (the
// founder's included) is allowed in a release build, or if an email digest
// or a crypto import returns to the gate.
import fs from 'fs';
import path from 'path';
import { isProgressScanCalibrationExportAllowed, warmCalibrationAccess } from '../progressScanCalibrationAccess';

const SRC = fs.readFileSync(path.join(__dirname, '../progressScanCalibrationAccess.js'), 'utf8');

describe('progress scan calibration export access (F-115)', () => {
  const originalDev = global.__DEV__;
  afterEach(() => { global.__DEV__ = originalDev; });

  test('release builds: no account is allowed, the founder included', async () => {
    global.__DEV__ = false;
    for (const email of ['allansdouglas1983@gmail.com', 'athlete@example.com']) {
      expect(await warmCalibrationAccess({ email })).toBe(false);
      expect(isProgressScanCalibrationExportAllowed({ email })).toBe(false);
    }
    expect(isProgressScanCalibrationExportAllowed(null)).toBe(false);
  });

  test('development builds keep the calibration tools', async () => {
    global.__DEV__ = true;
    expect(isProgressScanCalibrationExportAllowed({ email: 'athlete@example.com' })).toBe(true);
    expect(await warmCalibrationAccess(null)).toBe(true);
  });

  test('no email digest or crypto compare ships in the gate', () => {
    expect(SRC).not.toMatch(/[0-9a-f]{64}/);
    expect(SRC).not.toMatch(/expo-crypto|digestStringAsync/);
  });
});
