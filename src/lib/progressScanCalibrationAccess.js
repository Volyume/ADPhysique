// LOC-876 / F-115 (owner answer 11 Dec 2026, p16: "founder-only diagnostic
// out of release builds"). The calibration export and the founder vision
// debug (progressScanCalibrationTelemetry.withFounderVisionDebug, which
// attaches photo-derived pixels to a telemetry row) are DEVELOPMENT-BUILD
// ONLY. The release gate used to compare SHA-256 digests of three personal
// email addresses compiled into the bundle (C7 F-12 had replaced the plain
// addresses with digests); both the digests and the release path are gone,
// so no release build can export scan signals or send photo-derived pixels
// for any account, and no personal identifier ships in the binary.
//
// The two exports keep their names and shapes so their callers are
// unchanged: the check is synchronous, and the awaitable warm-up resolves to
// the same answer.

function isDevelopmentBuild() {
  return typeof __DEV__ !== 'undefined' && __DEV__ === true;
}

// eslint-disable-next-line no-unused-vars
export async function warmCalibrationAccess(_user = null) {
  return isDevelopmentBuild();
}

// eslint-disable-next-line no-unused-vars
export function isProgressScanCalibrationExportAllowed(_user = null) {
  return isDevelopmentBuild();
}
