/**
 * Anonymous scan calibration telemetry (D81, founder order 2026-07-13).
 *
 * After a scan completes, ONE anonymous row of measurement numbers goes to
 * the scan_calibration_events cloud table so scoring can be fine-tuned
 * against the real user population as it grows. Anonymous BY CONSTRUCTION:
 * no user id, no photo, no uri, no note, no exact timestamp (the table
 * defaults to the day), height/weight in 5-unit bands. The stored data is
 * not personal data (GDPR recital 26); the Article 9 consent screen names
 * the purpose. Photos and per-user scan records remain device-only -- this
 * is one-way fire-and-forget telemetry, never sync, and a failed or offline
 * send is simply dropped (no queue, no retry, no error surfaced).
 */
import { Platform } from 'react-native';

function finiteNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// 5-unit band string, e.g. 175 -> '175-180'. Coarse on purpose: bands plus
// day-resolution timing keep rows unlinkable to a person.
export function fiveUnitBand(value) {
  const n = finiteNumber(value);
  if (n == null || n <= 0) return null;
  const low = Math.floor(n / 5) * 5;
  return `${low}-${low + 5}`;
}

function parseMaybeJson(value, fallback = null) {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch (_) { return fallback; }
}

function assetSignal(asset = {}) {
  return parseMaybeJson(asset.signals ?? asset.signalsJson, null) || {};
}

const RATIO_KEYS = [
  'shoulderToHeight', 'waistToHeight', 'hipToHeight', 'waistToShoulder',
  'waistToHip', 'hipToShoulder', 'thighToHeight', 'bodyAreaRatio',
  'bboxHeightRatio', 'bboxWidthRatio',
];

function numbersOnly(source = {}, keys) {
  const out = {};
  for (const key of keys) {
    const n = finiteNumber(source?.[key]);
    if (n != null) out[key] = n;
  }
  return out;
}

/**
 * Pure builder. Returns the anonymous row, or null when the scan produced
 * no score (nothing to calibrate against). Never includes strings from
 * user content: every field is either a bounded number, a known enum
 * string from the engine, or a version identifier.
 */
export function buildScanCalibrationRow({
  assets = [],
  physiqueAssessment = null,
  estimatorInputs = null,
  abstentionReasons = null,
  sex = null,
  heightCm = null,
  weightKg = null,
  appVersion = null,
} = {}) {
  const score = finiteNumber(physiqueAssessment?.visualLeannessScore);
  // Abstained and withheld scans MUST send a row too (founder blind spot,
  // 2026-07-13 night: a "not confident enough" scan produced no telemetry,
  // making the exact failures we most need to diagnose invisible). score is
  // null and abstention_reasons carries the engine's own reason codes.
  const reasons = Array.isArray(abstentionReasons)
    ? abstentionReasons.filter((r) => typeof r === 'string').slice(0, 12)
    : [];
  if (score == null && reasons.length === 0 && !physiqueAssessment) return null;
  const poseRatios = {};
  const quality = {};
  let engine = null;
  let modelVersion = null;
  let measurementVersion = null;
  for (const asset of assets) {
    const pose = asset?.pose;
    if (!pose) continue;
    const signal = assetSignal(asset);
    if (signal.silhouetteRatios) {
      poseRatios[pose] = numbersOnly(signal.silhouetteRatios, RATIO_KEYS);
    }
    if (signal.quality) {
      quality[pose] = numbersOnly(signal.quality, [
        'segmentationConfidence', 'framingScore', 'blurScore', 'lightingScore',
        'poseConfidence', 'backgroundSeparation', 'cameraTiltDegrees',
        'componentDominance', 'connectedComponents', 'foregroundThreshold',
      ]);
    }
    engine = engine ?? signal.engine ?? null;
    modelVersion = modelVersion ?? signal.modelVersion ?? null;
    measurementVersion = measurementVersion ?? signal.measurementVersion ?? null;
  }
  let resolvedAppVersion = typeof appVersion === 'string' ? appVersion : null;
  if (resolvedAppVersion == null) {
    try {
      // Same source observability.js uses for its build tag.
      // eslint-disable-next-line global-require
      resolvedAppVersion = require('expo-constants').default?.expoConfig?.version ?? null;
    } catch (_) { resolvedAppVersion = null; }
  }
  return {
    app_version: resolvedAppVersion,
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    sex: sex === 'male' || sex === 'female' ? sex : null,
    height_band: fiveUnitBand(heightCm),
    weight_band: fiveUnitBand(weightKg),
    score,
    band: typeof physiqueAssessment?.leannessBandLabel === 'string' ? physiqueAssessment.leannessBandLabel : null,
    confidence: typeof physiqueAssessment?.scanConfidenceTier === 'string' ? physiqueAssessment.scanConfidenceTier : null,
    abstention_reasons: reasons.length ? reasons : null,
    ratios: numbersOnly(estimatorInputs, [
      'waistToShoulder', 'waistToHip', 'waistToHeight', 'bodyAreaRatio',
      'frontBackWaistSpread', 'sideWaistToHeight', 'bmi',
    ]),
    pose_ratios: poseRatios,
    quality,
    engine,
    model_version: modelVersion,
    measurement_version: measurementVersion,
  };
}

/**
 * DEVELOPMENT BUILDS ONLY (D83, narrowed by LOC-876 / F-115 on the owner's
 * answer of 11 Dec 2026): attach the in-memory model input + mask from the
 * most recent analysis run to the telemetry row, so cross-device divergences
 * can be diagnosed from the cloud table. The gate is the calibration
 * export's, which no release build passes. For every other account the row is
 * returned untouched: user photo-derived pixels NEVER leave the device (the
 * consent copy promises exactly that).
 */
export function withFounderVisionDebug(row) {
  if (!row) return row;
  try {
    // eslint-disable-next-line global-require
    const { default: store } = require('../store/useAppStore');
    const email = store.getState()?.user?.email ?? null;
    // eslint-disable-next-line global-require
    const { isProgressScanCalibrationExportAllowed } = require('./progressScanCalibrationAccess');
    if (!isProgressScanCalibrationExportAllowed({ email })) return row;
    // eslint-disable-next-line global-require
    const { getLastVisionDebug } = require('./progressScanVision');
    const debug = getLastVisionDebug();
    if (debug && Object.keys(debug).length > 0) {
      return { ...row, vision_debug: debug };
    }
  } catch (_) { /* diagnostics only */ }
  return row;
}

/**
 * F-255 (owner decision 11 Dec 2026): the anonymous calibration upload runs
 * ONLY when the person has switched usage-data sharing on, and never while
 * calm mode is on or an ED-pattern flag is open. Fails CLOSED: a failed
 * consent or safety read means no upload. Two independent gates, both must
 * pass; neither consults tier.
 *
 * @param {string} userId
 * @returns {Promise<boolean>}
 */
export async function isCalibrationUploadAllowed(userId) {
  try {
    // eslint-disable-next-line global-require
    const { isTelemetryEnabled } = require('./telemetry/transport');
    if (!isTelemetryEnabled()) return false;
    // eslint-disable-next-line global-require
    const { readEdOrCalmSuppressed } = require('../hooks/usePhotoSuppression');
    return (await readEdOrCalmSuppressed(userId)) === false;
  } catch (_) {
    return false;
  }
}

/**
 * Fire-and-forget send. Missing client, missing table, offline, RLS refusal:
 * all silently dropped -- calibration telemetry must never affect the scan
 * experience or surface an error.
 */
export async function submitScanCalibrationRow(row) {
  if (!row) return;
  try {
    // eslint-disable-next-line global-require
    const { getSupabaseClient } = require('./supabase');
    const c = getSupabaseClient();
    if (!c) return;
    const { error } = await c.from('scan_calibration_events').insert(row);
    // Schema lag must never silently kill the whole row (founder blind spot,
    // 2026-07-13 night: builds attaching vision_debug before the column
    // existed lost EVERY row). Retry once without the optional columns.
    if (error && /column|schema/i.test(error.message ?? '')) {
      const { vision_debug: _vd, abstention_reasons: _ar, ...base } = row;
      await c.from('scan_calibration_events').insert(base);
    }
  } catch (_) { /* best effort by design */ }
}
