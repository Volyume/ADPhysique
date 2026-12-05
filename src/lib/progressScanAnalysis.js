import bfEstimatorAsset from '../../assets/ml/progress_scan_bf_estimator_v1.json';
import { localDayKey, parseLocalDay } from './dayKey';

export const REQUIRED_SCAN_POSES = ['front', 'back'];
export const OPTIONAL_SCAN_POSES = ['side'];
export const PHOTO_SCAN_SOURCE = 'photo_scan';
export const PROGRESS_SCAN_CONSENT_VERSION = 'progress_scan_v1_2026-07-04';
export const PROGRESS_SCAN_ESTIMATOR_VERSION = bfEstimatorAsset.id;
// Kept in sync with progressScanVision.js (v2, builtin-ops conversion --
// see that file's header comment for the VOLYUME-1F root cause).
export const PROGRESS_SCAN_SEGMENTATION_MODEL_VERSION = 'mediapipe_selfie_segmentation_general_builtin_ops_v2';
export const PROGRESS_SCAN_SCORE_VERSION = 'volyume_physique_scan_score_v2';
export const PROGRESS_SCAN_MIN_COMPARISON_INTERVAL_MS = 7 * 86400000;

const REQUIRED_SCORE_RATIO_KEYS = ['waistToShoulder', 'waistToHip', 'waistToHeight', 'bodyAreaRatio'];
const FINAL_SCAN_QUALITY_GATES = {
  lighting: 0.25,
  blur: 0.18,
  framing: 0.25,
  pose: 0.22,
  segmentation: 0.30,
  separation: 0.20,
  // 20 -> 10 (founder real-device evidence 2026-07-13): an 11-degree tilt
  // distorted the silhouette enough to collapse the shoulder measurement
  // while sailing under the old gate.
  tiltDegrees: 10,
};

const SCORE_WITHHOLD_REASONS = new Set([
  'missing_required_pose',
  'model_unavailable',
  'measured_signals_incomplete',
  'no_person_detected',
  'native_preprocess_unavailable',
  'native_preprocess_shape_unusable',
  'mask_shape_unusable',
  'too_dark',
  'too_blurry',
  'whole_body_not_visible',
  'multiple_people',
  'pose_not_clear',
  'estimate_out_of_range',
  'duplicate_pose_content',
  // Anatomically impossible measured ratios (e.g. waist reading 1.79x the
  // shoulders on the founder's tilted-phone scan, 2026-07-13): a broken
  // capture must withhold the score, never hand out a confidently wrong one.
  'silhouette_implausible',
]);

export const PROGRESS_SCAN_LEANNESS_BANDS = [
  { key: 'foundation', label: 'Foundation', min: 0, max: 49 },
  { key: 'active', label: 'Active', min: 50, max: 59 },
  { key: 'athletic', label: 'Athletic', min: 60, max: 69 },
  { key: 'defined', label: 'Defined', min: 70, max: 79 },
  { key: 'lean', label: 'Lean', min: 80, max: 89 },
  { key: 'very_lean', label: 'Very Lean', min: 90, max: 96 },
  { key: 'peak_condition', label: 'Peak Condition', min: 97, max: 100 },
];

const PROGRESS_SIGNAL_COPY = {
  baseline: 'Baseline set',
  clear_positive: 'Clear positive trend',
  slight_positive: 'Slight positive trend',
  holding_steady: 'Holding steady',
  slight_drift: 'Slight drift',
  clear_drift: 'Clear drift',
  trend_pending: 'Trend not ready',
  inconclusive: 'Inconclusive',
};

const SCAN_CONFIDENCE_COPY = {
  high: 'High',
  moderate: 'Moderate',
  low: 'Low',
  not_enough: 'Not enough confidence',
  unknown: 'Unknown',
};

const SCAN_CONFIDENCE_RANK = {
  high: 3,
  moderate: 2,
  low: 1,
  not_enough: 0,
  unknown: 0,
};

const COMPETITION_GOALS = new Set([
  'mens_physique',
  'classic_physique',
  'bodybuilding',
  'bikini',
  'wellness',
  'figure',
  'womens_physique',
  'womens_bodybuilding',
]);

const QUALITY_KEYS = [
  'landmarkConfidence',
  'segmentationConfidence',
  'blurScore',
  'lightingScore',
  'framingScore',
];

function finiteNumber(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function rounded1(n) {
  return Math.round(n * 10) / 10;
}

function rounded2(n) {
  return Math.round(n * 100) / 100;
}

function rounded0(n) {
  return Math.round(n);
}

function clamp01(n) {
  return clamp(n, 0, 1);
}

export function normalisePose(pose) {
  return ['front', 'back', 'side'].includes(pose) ? pose : null;
}

function isRequiredPose(pose) {
  return REQUIRED_SCAN_POSES.includes(normalisePose(pose));
}

function requiredPoseAssets(assets = []) {
  return (assets || []).filter((asset) => isRequiredPose(asset?.pose));
}

export function requiredPosesComplete(assets = []) {
  const poses = new Set((assets || []).map((a) => normalisePose(a?.pose)).filter(Boolean));
  return REQUIRED_SCAN_POSES.every((pose) => poses.has(pose));
}

function canonicalReason(reason) {
  if (reason === 'multiple_people_detected') return 'multiple_people';
  return reason;
}

function assetSignals(asset = {}) {
  // `?.` (not the default param) carries the null case: a null element inside
  // an assets array must abstain, never throw (audit E-F1).
  return parseMaybeJson(asset?.signals ?? asset?.signalsJson, null);
}

function hasRequiredScoreRatios(asset = {}) {
  const ratios = assetSignals(asset)?.silhouetteRatios;
  return REQUIRED_SCORE_RATIO_KEYS.every((key) => finiteNumber(ratios?.[key]) != null);
}

function hasModelBackedAssets(assets = []) {
  return (assets || []).some((asset) => assetSignals(asset)?.modelBacked);
}

export function requiredModelBackedPosesComplete(assets = []) {
  const poses = new Set(
    (assets || [])
      .filter((asset) => assetSignals(asset)?.modelBacked)
      .map((asset) => normalisePose(asset.pose))
      .filter(Boolean),
  );
  return REQUIRED_SCAN_POSES.every((pose) => poses.has(pose));
}

export function qualityScoreForAsset(asset = {}) {
  const values = QUALITY_KEYS
    .map((key) => finiteNumber(asset?.[key]))
    .filter((v) => v != null)
    .map((v) => clamp(v, 0, 1));
  if (values.length === 0) return null;
  return rounded1(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export function aggregateQuality(assets = []) {
  const scores = (assets || []).map((a) => finiteNumber(a?.qualityScore) ?? qualityScoreForAsset(a)).filter((v) => v != null);
  if (scores.length === 0) return { score: null, label: 'unknown' };
  const rawScore = scores.reduce((sum, v) => sum + v, 0) / scores.length;
  const label = rawScore >= 0.82 ? 'good' : rawScore >= 0.64 ? 'usable' : 'poor';
  return { score: rounded1(rawScore), label };
}

// Duplicate-content defence (scoring-accuracy-and-validation-blueprint.md §4/§6): a duplicated
// front/back photo previously scored as MORE consistent (frontBackWaistSpread ~0), rewarding a
// degenerate input. `contentHash` is a SHA-256 digest of the saved photo's bytes, computed at
// asset-add time (progressScanStore.addProgressScanAsset) and stored in the asset's existing
// signals_json column (no schema change). Two or more DIFFERENT poses sharing the same hash
// within one scan session means the same photo file was reused across poses.
function contentHashForAsset(asset = {}) {
  const hash = assetSignals(asset)?.contentHash;
  return typeof hash === 'string' && hash.length > 0 ? hash : null;
}

function hasDuplicateContentAcrossPoses(assets = []) {
  const posesByHash = new Map();
  for (const asset of assets || []) {
    const pose = normalisePose(asset?.pose);
    const hash = contentHashForAsset(asset);
    if (!pose || !hash) continue;
    const poses = posesByHash.get(hash) ?? new Set();
    poses.add(pose);
    posesByHash.set(hash, poses);
  }
  for (const poses of posesByHash.values()) {
    if (poses.size >= 2) return true;
  }
  return false;
}

export function abstentionReasonsForAssets(assets = []) {
  const reasons = new Set();
  if (!requiredPosesComplete(assets)) reasons.add('missing_required_pose');
  else if (!requiredModelBackedPosesComplete(assets)) reasons.add('model_unavailable');
  if (hasDuplicateContentAcrossPoses(assets)) reasons.add('duplicate_pose_content');
  for (const asset of requiredPoseAssets(assets)) {
    const signals = assetSignals(asset);
    if (signals?.modelBacked && !hasRequiredScoreRatios(asset)) reasons.add('measured_signals_incomplete');
    for (const reason of signals?.abstentionReasons || []) {
      const canonical = canonicalReason(reason);
      if (canonical && canonical !== 'model_unavailable') reasons.add(canonical);
    }
    const lighting = finiteNumber(asset.lightingScore);
    const blur = finiteNumber(asset.blurScore);
    const framing = finiteNumber(asset.framingScore);
    const landmarks = finiteNumber(asset.landmarkConfidence ?? signals?.quality?.poseConfidence);
    const segmentation = finiteNumber(asset.segmentationConfidence);
    const tilt = finiteNumber(asset.cameraTiltDegrees ?? signals?.quality?.cameraTiltDegrees);
    const separation = finiteNumber(signals?.quality?.backgroundSeparation);
    if (lighting != null && lighting < FINAL_SCAN_QUALITY_GATES.lighting) reasons.add('too_dark');
    if (blur != null && blur < FINAL_SCAN_QUALITY_GATES.blur) reasons.add('too_blurry');
    if (framing != null && framing < FINAL_SCAN_QUALITY_GATES.framing) reasons.add('whole_body_not_visible');
    if (landmarks != null && landmarks < FINAL_SCAN_QUALITY_GATES.pose) reasons.add('pose_not_clear');
    if (segmentation != null && segmentation < FINAL_SCAN_QUALITY_GATES.segmentation) reasons.add('segmentation_low_confidence');
    if (tilt != null && Math.abs(tilt) > FINAL_SCAN_QUALITY_GATES.tiltDegrees) reasons.add('camera_tilted');
    if (separation != null && separation < FINAL_SCAN_QUALITY_GATES.separation) reasons.add('clothing_or_background_uncertain');
    // Belt-and-braces plausibility gate on the stored ratios (mirrors the
    // vision-layer gate so legacy signals and any alternative measurement
    // path are covered): impossible ratios mean a broken capture.
    const ratios = signals?.silhouetteRatios || {};
    const w2s = finiteNumber(ratios.waistToShoulder);
    const w2h = finiteNumber(ratios.waistToHip);
    const s2h = finiteNumber(ratios.shoulderToHeight);
    if ((w2s != null && w2s > 1.3) || (w2h != null && w2h > 2.2) || (s2h != null && s2h < 0.12)) {
      reasons.add('silhouette_implausible');
    }
  }
  return [...reasons];
}

export function deriveProgressScanBiasFlagsFromProfile(profile = {}) {
  const flags = [];
  const goal = profile.trainingGoal ?? profile.primaryGoal ?? null;
  const phase = profile.trainingPhase ?? profile.goalPhase ?? profile.goal ?? null;
  if (COMPETITION_GOALS.has(goal)) flags.push('physique_competition_context');
  if (COMPETITION_GOALS.has(goal) && !['bikini', 'figure'].includes(goal)) flags.push('very_muscular');
  if (/(cut|prep|lean)/i.test(String(phase || ''))) flags.push('stage_lean_or_prep');
  if (profile.darkerSkinOverestimationRisk === true) flags.push('darker_skin_overestimation_risk');
  return flags;
}

// Flag semantics (audit C-F5): `quality_limited` and `model_signal_limited`
// are COMMUNICATION flags -- they surface in limitations/receipts so reduced
// quality is explained to the user. Quality's NUMERIC effect on confidence and
// uncertainty flows through the measured metrics and quality.label directly
// (computeScanConfidenceScore, uncertaintyMarginPctPoints); giving these flags
// their own penalty would double-count it.
export function deriveBiasFlags({ sex = null, userFlags = [], modelValidated = false, quality = {} } = {}) {
  const flags = new Set(Array.isArray(userFlags) ? userFlags.filter(Boolean) : []);
  if (sex === 'female') flags.add('female_overestimation_risk');
  if (!modelValidated) flags.add('physique_athlete_validation_pending');
  if (!modelValidated) flags.add('skin_tone_not_collected_validation_gap');
  if (quality?.label === 'poor' || quality?.label === 'unknown') flags.add('quality_limited');
  if (quality?.label === 'usable') flags.add('model_signal_limited');
  return [...flags];
}

export function uncertaintyMarginPctPoints({ quality = {}, biasFlags = [], baseMargin = 3.5 } = {}) {
  let margin = Number.isFinite(baseMargin) ? baseMargin : 3.5;
  if (quality?.label === 'usable') margin += 1.0;
  if (quality?.label === 'poor' || quality?.label === 'unknown') margin += 2.0;
  const flags = new Set(biasFlags || []);
  if (flags.has('female_overestimation_risk')) margin += 1.0;
  if (flags.has('darker_skin_overestimation_risk')) margin += 1.2;
  if (flags.has('skin_tone_not_collected_validation_gap')) margin += 0.8;
  if (flags.has('very_muscular')) margin += 1.0;
  if (flags.has('large_body')) margin += 0.8;
  if (flags.has('stage_lean_or_prep')) margin += 1.4;
  if (flags.has('physique_competition_context')) margin += 0.8;
  if (flags.has('model_signal_limited')) margin += 0.8;
  if (flags.has('physique_athlete_validation_pending')) margin += 1.0;
  if (flags.has('anthropometric_limited')) margin += 0.8;
  if (flags.has('side_pose_missing')) margin += 0.5;
  return rounded1(clamp(margin, 3.5, 9));
}

export function buildEstimateRange(estimate, opts = {}) {
  const n = finiteNumber(estimate);
  if (n == null || n <= 0 || n >= 60) return null;
  const margin = uncertaintyMarginPctPoints(opts);
  return {
    midpoint: rounded1(n),
    low: rounded1(clamp(n - margin, 1, 60)),
    high: rounded1(clamp(n + margin, 1, 60)),
    margin,
  };
}

export function compareScanEstimates(current, previous) {
  if (!current || !previous) {
    return { direction: 'uncertain', magnitudePctPoints: null, explanation: 'This is your baseline scan.' };
  }
  const cur = finiteNumber(current.estimateBodyFatPercent);
  const prev = finiteNumber(previous.estimateBodyFatPercent);
  if (cur == null || prev == null) {
    return { direction: 'uncertain', magnitudePctPoints: null, explanation: 'There is not enough scan data for a trend yet.' };
  }
  const delta = rounded1(cur - prev);
  const curLow = finiteNumber(current.estimateRangeLow);
  const curHigh = finiteNumber(current.estimateRangeHigh);
  const prevLow = finiteNumber(previous.estimateRangeLow);
  const prevHigh = finiteNumber(previous.estimateRangeHigh);
  const hasRanges = [curLow, curHigh, prevLow, prevHigh].every((v) => v != null)
    && curLow <= curHigh
    && prevLow <= prevHigh;

  if (hasRanges && curLow <= prevHigh && prevLow <= curHigh) {
    return {
      direction: 'steady',
      magnitudePctPoints: Math.abs(delta),
      explanation: 'The legacy uncertainty ranges overlap, so treat this as steady rather than a clear directional change.',
    };
  }
  if (!hasRanges) {
    const curMargin = Math.abs((finiteNumber(current.estimateRangeHigh) ?? cur) - cur);
    const prevMargin = Math.abs((finiteNumber(previous.estimateRangeHigh) ?? prev) - prev);
    const noise = Math.max(1.5, Math.min(6, (curMargin + prevMargin) / 2));
    if (Math.abs(delta) <= noise) {
      return {
        direction: 'steady',
        magnitudePctPoints: Math.abs(delta),
        explanation: 'The legacy estimate moved, but it is still inside the uncertainty range. Treat this as steady.',
      };
    }
  }
  return {
    direction: delta < 0 ? 'down' : 'up',
    magnitudePctPoints: Math.abs(delta),
    explanation: delta < 0
      ? 'The legacy uncertainty ranges do not overlap and support a lower visual trend.'
      : 'The legacy uncertainty ranges do not overlap and support a higher visual trend.',
  };
}

function scanSignals(scan = {}) {
  const safeScan = scan || {};
  return parseMaybeJson(safeScan.signals ?? safeScan.signalsJson, null) || {};
}

function averagedSignalRatios(signals = {}) {
  if (signals.estimatorInputs) {
    return {
      waistToShoulder: finiteNumber(signals.estimatorInputs.waistToShoulder),
      waistToHip: finiteNumber(signals.estimatorInputs.waistToHip),
      waistToHeight: finiteNumber(signals.estimatorInputs.waistToHeight),
      bodyAreaRatio: finiteNumber(signals.estimatorInputs.bodyAreaRatio),
    };
  }
  const assets = Array.isArray(signals.assets) ? signals.assets : [];
  const avg = (key) => averageFinite(assets.map((a) => a?.silhouetteRatios?.[key]));
  return {
    waistToShoulder: avg('waistToShoulder'),
    waistToHip: avg('waistToHip'),
    waistToHeight: avg('waistToHeight'),
    bodyAreaRatio: avg('bodyAreaRatio'),
  };
}

function roundedRatio(value) {
  const n = finiteNumber(value);
  return n == null ? null : Math.round(n * 1000) / 1000;
}

function measuredInputsFromAssets(assets = []) {
  const signals = (assets || []).map((asset) => assetSignals(asset)).filter(Boolean);
  const avg = (key) => averageFinite(signals.map((signal) => signal?.silhouetteRatios?.[key]));
  return {
    waistToShoulder: roundedRatio(avg('waistToShoulder')),
    waistToHip: roundedRatio(avg('waistToHip')),
    waistToHeight: roundedRatio(avg('waistToHeight')),
    bodyAreaRatio: roundedRatio(avg('bodyAreaRatio')),
  };
}

function qualityMetricForAsset(asset = {}, assetKey, signalKey = assetKey) {
  const signals = assetSignals(asset);
  return finiteNumber(asset?.[assetKey]) ?? finiteNumber(signals?.quality?.[signalKey]);
}

function averageQualityMetric(assets = [], assetKey, signalKey = assetKey, fallback = null) {
  const value = averageFinite((assets || []).map((asset) => qualityMetricForAsset(asset, assetKey, signalKey)));
  return value == null ? fallback : clamp01(value);
}

function clothingAndOcclusionScore(assets = []) {
  const scores = (assets || []).map((asset) => {
    const signals = assetSignals(asset);
    const reasons = new Set((signals?.abstentionReasons || []).map(canonicalReason));
    if (reasons.has('clothing_or_background_uncertain') || reasons.has('whole_body_not_visible')) return 0.35;
    const separation = finiteNumber(signals?.quality?.backgroundSeparation);
    return separation == null ? 0.75 : clamp01(separation);
  });
  const score = averageFinite(scores);
  return score == null ? 0.75 : clamp01(score);
}

function viewCompletenessScore(assets = []) {
  const poses = new Set((assets || []).map((asset) => normalisePose(asset?.pose)).filter(Boolean));
  const hasRequired = REQUIRED_SCAN_POSES.every((pose) => poses.has(pose));
  if (!hasRequired) return 0.25;
  return poses.has('side') ? 1 : 0.92;
}

function biasConfidencePenalty(biasFlags = []) {
  const flags = new Set(biasFlags || []);
  let penalty = 0;
  if (flags.has('female_overestimation_risk')) penalty += 0.04;
  if (flags.has('darker_skin_overestimation_risk')) penalty += 0.06;
  if (flags.has('skin_tone_not_collected_validation_gap')) penalty += 0.015;
  if (flags.has('very_muscular')) penalty += 0.04;
  if (flags.has('large_body')) penalty += 0.03;
  if (flags.has('stage_lean_or_prep')) penalty += 0.05;
  if (flags.has('physique_competition_context')) penalty += 0.03;
  if (flags.has('model_signal_limited')) penalty += 0.025;
  if (flags.has('physique_athlete_validation_pending')) penalty += 0.025;
  if (flags.has('side_pose_missing')) penalty += 0.01;
  return clamp(penalty, 0, 0.22);
}

function confidenceTier(score, { measuredScoreReady = false } = {}) {
  const n = finiteNumber(score);
  if (n == null) return 'unknown';
  if (n >= 0.85) return 'high';
  if (n >= (measuredScoreReady ? 0.64 : 0.70)) return 'moderate';
  if (n >= (measuredScoreReady ? 0.28 : 0.40)) return 'low';
  return 'not_enough';
}

function reasonsThatWithholdScore(reasons = []) {
  return (reasons || []).filter((reason) => SCORE_WITHHOLD_REASONS.has(canonicalReason(reason)));
}

export function scanConfidenceLabel(tier) {
  return SCAN_CONFIDENCE_COPY[tier] || SCAN_CONFIDENCE_COPY.unknown;
}

// True when both metrics the score itself is built from (segmentation mask
// and pose landmarks) were actually measured. Without them the confidence
// tier is capped below 'high' (audit C-F1).
export function scanFoundationalMetricsPresent(assets = []) {
  const scoringAssets = requiredPoseAssets(assets);
  const metricAssets = scoringAssets.length ? scoringAssets : assets;
  return averageQualityMetric(metricAssets, 'segmentationConfidence', 'segmentationConfidence') != null
    && averageQualityMetric(metricAssets, 'landmarkConfidence', 'poseConfidence') != null;
}

export function computeScanConfidenceScore({ assets = [], biasFlags = [], inputs = null } = {}) {
  const scoringAssets = requiredPoseAssets(assets);
  const metricAssets = scoringAssets.length ? scoringAssets : assets;
  // Audit C-F1: a missing metric is DROPPED and the remaining weights
  // renormalised -- never backfilled with a favourable aggregate, which
  // inflated confidence on exactly the captures that measured least.
  // Audit C-F4: the old `setupConsistency` constant (0.82/0.84) masqueraded as
  // a measured signal; the slot now carries the real within-scan front/back
  // read consistency, or drops out when unmeasured.
  const components = [
    { value: averageQualityMetric(metricAssets, 'segmentationConfidence', 'segmentationConfidence'), weight: 0.22 },
    { value: averageQualityMetric(metricAssets, 'landmarkConfidence', 'poseConfidence'), weight: 0.18 },
    { value: averageQualityMetric(metricAssets, 'framingScore', 'framingScore'), weight: 0.14 },
    { value: averageQualityMetric(metricAssets, 'lightingScore', 'lightingScore'), weight: 0.12 },
    { value: clothingAndOcclusionScore(metricAssets), weight: 0.14 },
    { value: viewCompletenessScore(assets), weight: 0.10 },
    { value: averageQualityMetric(metricAssets, 'blurScore', 'blurScore'), weight: 0.05 },
    { value: withinScanConsistencyScore(inputs), weight: 0.05 },
  ].filter((component) => component.value != null);
  const totalWeight = components.reduce((sum, component) => sum + component.weight, 0);
  if (totalWeight === 0) return null;
  const base = components.reduce((sum, component) => sum + component.value * component.weight, 0) / totalWeight;
  return rounded2(clamp01(base - biasConfidencePenalty(biasFlags)));
}

function inverseRatioScore(value, leanAt, softAt) {
  const n = finiteNumber(value);
  if (n == null || softAt === leanAt) return null;
  return clamp01((softAt - n) / (softAt - leanAt));
}

// Score-path spread component -- byte-identical to the live formula (0.65
// fallback when unmeasured). See the D1 note at the call site.
function scoreConsistencyFromSpread(value) {
  const spread = finiteNumber(value);
  if (spread == null) return 0.65;
  return clamp01(1 - (Math.abs(spread) / 0.08));
}

// Within-scan capture consistency from the front/back waist-read spread.
// Null (not a guessed constant) when the spread was not measured, so the
// confidence mean renormalises honestly (audit C-F4).
function withinScanConsistencyScore(inputs = null) {
  const spread = finiteNumber(inputs?.frontBackWaistSpread);
  if (spread == null) return null;
  return clamp01(1 - (Math.abs(spread) / 0.08));
}

function scoreComponent(value, leanAt, softAt, fallback = 0.5) {
  const score = inverseRatioScore(value, leanAt, softAt);
  return score == null ? fallback : score;
}

function physiqueInputsFromAssets(assets = []) {
  const frontRatios = ratiosForPose(assets, 'front');
  const backRatios = ratiosForPose(assets, 'back');
  if (!frontRatios || !backRatios) return measuredInputsFromAssets(assets);
  const sideRatios = ratiosForPose(assets, 'side');
  const waistToHeight = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'waistToHeight');
  const waistToShoulder = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'waistToShoulder');
  const waistToHip = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'waistToHip');
  const bodyAreaRatio = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'bodyAreaRatio');
  return {
    waistToShoulder: roundedRatio(waistToShoulder),
    waistToHip: roundedRatio(waistToHip),
    waistToHeight: roundedRatio(waistToHeight),
    bodyAreaRatio: roundedRatio(bodyAreaRatio),
    frontBackWaistSpread: roundedRatio(Math.abs((finiteNumber(frontRatios.waistToHeight) ?? waistToHeight) - (finiteNumber(backRatios.waistToHeight) ?? waistToHeight))),
    sideWaistToHeight: roundedRatio(sideRatios?.waistToHeight),
  };
}

export function computeVisualLeannessScore(inputs = {}) {
  if (!inputs || [
    inputs.waistToShoulder,
    inputs.waistToHip,
    inputs.waistToHeight,
    inputs.bodyAreaRatio,
  ].some((value) => finiteNumber(value) == null)) return null;

  // KNOWN LIMITATION (audit A-F2 / decision D1, 2026-07-12): the spread
  // component is capture-consistency, not physique, and belongs in confidence
  // only. Removing it recalibrates every existing score (verified: two release
  // calibration-corpus cases leave their ratified bands), so the founder-
  // directed launch-stability call keeps the score path unchanged tonight.
  // The D1/D2 fast-follow moves it out alongside the corpus/curve retune and
  // a device check. Do not change these weights without re-running
  // progressScanCalibrationCorpus.test.js.
  const components = [
    { score: scoreComponent(inputs.waistToShoulder, 0.45, 0.75), weight: 0.30 },
    { score: scoreComponent(inputs.waistToHip, 0.68, 1.00), weight: 0.20 },
    { score: scoreComponent(inputs.waistToHeight, 0.18, 0.34), weight: 0.15 },
    { score: scoreComponent(inputs.bodyAreaRatio, 0.26, 0.42), weight: 0.15 },
    { score: scoreConsistencyFromSpread(inputs.frontBackWaistSpread), weight: 0.10 },
  ];
  if (finiteNumber(inputs.sideWaistToHeight) != null) {
    components.push({ score: scoreComponent(inputs.sideWaistToHeight, 0.18, 0.34), weight: 0.10 });
  }
  const totalWeight = components.reduce((sum, item) => sum + item.weight, 0);
  const weighted = components.reduce((sum, item) => sum + item.score * item.weight, 0);
  return rounded0(clamp((weighted / totalWeight) * 100, 0, 100));
}

function interpolateBodyFatIndex(value, points = []) {
  const n = finiteNumber(value);
  if (n == null || points.length === 0) return null;
  if (n <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i];
    const [prevX, prevY] = points[i - 1];
    if (x === prevX) continue; // zero-width segment would divide by zero
    if (n <= x) {
      const progress = (n - prevX) / (x - prevX);
      return prevY + (y - prevY) * progress;
    }
  }
  return points[points.length - 1][1];
}

function visualIndexFromEstimatedBodyFat(value, sex = null) {
  const maleCurve = [
    [5, 100], [6, 98], [8, 96], [10, 92], [12, 87], [15, 81],
    [17, 77], [20, 70], [25, 58], [30, 46], [40, 25], [55, 5],
  ];
  const femaleCurve = [
    [10, 100], [12, 98], [15, 93], [18, 87], [20, 83], [23, 77],
    [27, 68], [32, 58], [40, 40], [55, 10],
  ];
  const curve = normalisedSex(sex) === 'female' ? femaleCurve : maleCurve;
  const score = interpolateBodyFatIndex(value, curve);
  return score == null ? null : rounded0(clamp(score, 0, 100));
}

const ESTIMATOR_ANCHOR_MAX_UPWARD_POINTS = 20;
const ESTIMATOR_ANCHOR_MAX_DOWNWARD_POINTS = 8;
const ESTIMATOR_ANCHOR_LARGE_BODY_DOWNWARD_POINTS = 24;
const ESTIMATOR_ANCHOR_NEAR_LARGE_BODY_BMI = 29.25;

// F1(a) (scoring-accuracy-and-validation-blueprint.md §5, founder-approved 2026-07-08): while
// the provisional regressor's validation is pending, its influence on the VISIBLE (blended)
// score is bounded far tighter than the pre-existing clamps above (+20 / up to -26), and
// engaging that tighter bound by more than a few points caps confidence at Moderate and flags
// `anchorEngaged`. `estimatorIsProvisional()` reads bfEstimatorAsset.status fresh on every call
// (not cached), so if the asset's status ever becomes 'validated' the pre-existing clamps above
// apply again unchanged, with no further code change.
const PROVISIONAL_ANCHOR_MAX_POINTS = 8;
const PROVISIONAL_ANCHOR_CONFIDENCE_CAP_THRESHOLD_POINTS = 4;

function estimatorIsProvisional() {
  return bfEstimatorAsset.status === 'provisional_validation_pending';
}

export function calibrateVolyumeScore(rawScore) {
  const n = finiteNumber(rawScore);
  if (n == null) return null;
  // D80 (founder order "Retune now", 2026-07-13): the original top end mapped
  // every strong raw score to 87+ (raw 65 -> 87, 75 -> 92), so a lean-but-not-
  // stage physique landed within a few points of Peak Condition and a full
  // cut moved the score almost nothing. The top half is stretched so Lean
  // (80-89) covers visibly lean condition with real headroom, and Very Lean /
  // Peak are reserved for stage-level leanness. The lower half (Foundation /
  // Active / Athletic) is UNCHANGED: softer physiques keep the same calm
  // floors (display never below 40), and the BodyM population invariants pin
  // that region. Re-ratified against the calibration corpus, the BodyM
  // external dataset and the founder's real measured scan in the same change.
  const curve = [
    [0, 40], [10, 50], [20, 60], [30, 66], [35, 70],
    [45, 77], [55, 79], [65, 81], [75, 85], [85, 89],
    [92, 94], [100, 100],
  ];
  return rounded0(clamp(interpolateBodyFatIndex(n, curve), 0, 100));
}

function isLeanSilhouetteForAnchorProtection(inputs = {}) {
  const waistToHeight = finiteNumber(inputs?.waistToHeight);
  const waistToShoulder = finiteNumber(inputs?.waistToShoulder);
  const sideWaistToHeight = finiteNumber(inputs?.sideWaistToHeight);
  return waistToHeight != null
    && waistToShoulder != null
    && waistToHeight <= 0.205
    && waistToShoulder <= 0.66
    && (sideWaistToHeight == null || sideWaistToHeight <= 0.145);
}

function hasExplicitLeanAnchorProtection(flags = new Set()) {
  return flags.has('very_muscular')
    || flags.has('stage_lean_or_prep')
    || flags.has('physique_competition_context');
}

function estimatorAnchorDownwardLimit(inputs = {}, biasFlags = []) {
  const flags = new Set(biasFlags || []);
  const bmi = finiteNumber(inputs?.bmi);
  if (hasExplicitLeanAnchorProtection(flags)) {
    return ESTIMATOR_ANCHOR_MAX_DOWNWARD_POINTS;
  }
  if (
    (bmi == null || bmi < ESTIMATOR_ANCHOR_NEAR_LARGE_BODY_BMI)
    && isLeanSilhouetteForAnchorProtection(inputs)
  ) {
    return ESTIMATOR_ANCHOR_MAX_DOWNWARD_POINTS;
  }
  const waistToHeight = finiteNumber(inputs?.waistToHeight);
  const sideWaistToHeight = finiteNumber(inputs?.sideWaistToHeight);
  let limit = ESTIMATOR_ANCHOR_MAX_DOWNWARD_POINTS;
  if (flags.has('large_body')) limit = ESTIMATOR_ANCHOR_LARGE_BODY_DOWNWARD_POINTS;
  if (bmi != null && bmi >= 34) limit = Math.max(limit, 26);
  else if (bmi != null && bmi >= 30) limit = Math.max(limit, ESTIMATOR_ANCHOR_LARGE_BODY_DOWNWARD_POINTS);
  else if (bmi != null && bmi >= ESTIMATOR_ANCHOR_NEAR_LARGE_BODY_BMI) limit = Math.max(limit, 16);
  else if (bmi != null && bmi >= 28 && waistToHeight != null && waistToHeight >= 0.22) {
    limit = Math.max(limit, 16);
  }
  if (waistToHeight != null && waistToHeight >= 0.23 && sideWaistToHeight != null && sideWaistToHeight >= 0.16) {
    limit = Math.max(limit, 18);
  }
  return limit;
}

function boundedEstimatorAnchorScore(silhouetteScore, estimateScore, inputs = {}, biasFlags = []) {
  const silhouette = finiteNumber(silhouetteScore);
  const estimate = finiteNumber(estimateScore);
  if (silhouette == null || estimate == null) return estimate;
  const lower = silhouette - estimatorAnchorDownwardLimit(inputs, biasFlags);
  const upper = silhouette + ESTIMATOR_ANCHOR_MAX_UPWARD_POINTS;
  return rounded0(clamp(estimate, lower, upper));
}

// Returns the blended score plus the ACTUAL clamp applied to it, so persisted
// telemetry describes the visible number (audit A-F4: the old
// estimatorAnchorAdjustment described the non-provisional clamp path even
// while the provisional ±8 clamp governed the score).
function blendedVisualLeannessDetails(inputs = {}, modelEstimate = null, biasFlags = []) {
  const rawSilhouetteScore = computeVisualLeannessScore(inputs);
  const silhouetteScore = calibrateVolyumeScore(rawSilhouetteScore);
  const estimateScore = visualIndexFromEstimatedBodyFat(
    modelEstimateValue(modelEstimate),
    modelEstimate?.inputs?.sex,
  );
  if (silhouetteScore == null) {
    return {
      score: estimateScore,
      pureEstimate: estimateScore != null,
      appliedDownwardLimit: null,
      appliedUpwardLimit: null,
      appliedClampAdjustment: null,
    };
  }
  if (estimateScore == null) {
    return {
      score: silhouetteScore,
      pureEstimate: false,
      appliedDownwardLimit: null,
      appliedUpwardLimit: null,
      appliedClampAdjustment: null,
    };
  }
  const gap = Math.abs(silhouetteScore - estimateScore);
  const anchorBiasFlags = [
    ...biasFlags,
    ...(Array.isArray(modelEstimate?.biasFlags) ? modelEstimate.biasFlags : []),
  ];
  const flags = new Set(anchorBiasFlags);
  const bmi = finiteNumber(inputs?.bmi);
  let estimateWeight = estimateScore >= 80 && gap >= 15 ? 0.75 : gap >= 20 ? 0.60 : 0.50;
  if (
    !hasExplicitLeanAnchorProtection(flags)
    && flags.has('large_body')
    && estimateScore < silhouetteScore
    && bmi != null
    && bmi >= 34
  ) {
    estimateWeight = Math.max(estimateWeight, 0.67);
  } else if (
    !hasExplicitLeanAnchorProtection(flags)
    && estimateScore < silhouetteScore
    && gap >= 15
    && bmi != null
    && bmi >= ESTIMATOR_ANCHOR_NEAR_LARGE_BODY_BMI
  ) {
    estimateWeight = Math.max(estimateWeight, 0.67);
  }
  const weighted = silhouetteScore * (1 - estimateWeight) + estimateScore * estimateWeight;
  const provisional = estimatorIsProvisional();
  // F1(a) bounds the PROVISIONAL estimator's influence to ±8 so an
  // unvalidated regressor can never drag a lean athlete's score around. That
  // protection was one-size-fits-all and also blocked the estimator's
  // legitimate LARGE-BODY downward correction, which the pre-existing clamps
  // deliberately allowed (up to -24/-26): with the ±8 floor, a real BodyM
  // subject at BMI 37.5 and tape waist-to-height over 0.60 rode the
  // silhouette score to "Defined" (caught by the external-dataset invariant,
  // 2026-07-13). The downward room now comes from estimatorAnchorDownwardLimit,
  // which returns 8 for lean/protected physiques (explicit lean-anchor
  // protection unchanged, so athletes keep the full F1(a) guarantee) and
  // opens to 16-26 only via the high-BMI / large-body gates where pulling the
  // score DOWN is the honest reading. Upward influence stays capped at 8.
  const downwardLimit = provisional
    ? Math.max(PROVISIONAL_ANCHOR_MAX_POINTS, estimatorAnchorDownwardLimit(inputs, anchorBiasFlags))
    : estimatorAnchorDownwardLimit(inputs, anchorBiasFlags);
  const upwardLimit = provisional
    ? PROVISIONAL_ANCHOR_MAX_POINTS
    : ESTIMATOR_ANCHOR_MAX_UPWARD_POINTS;
  // Explicit final bound (audit A-F7): safe by construction today, pinned so a
  // future clamp edit can never let an out-of-range number reach a user.
  const preClampScore = rounded0(weighted);
  const score = rounded0(clamp(
    clamp(weighted, silhouetteScore - downwardLimit, silhouetteScore + upwardLimit),
    0,
    100,
  ));
  return {
    score,
    pureEstimate: false,
    appliedDownwardLimit: downwardLimit,
    appliedUpwardLimit: upwardLimit,
    appliedClampAdjustment: score - preClampScore,
  };
}

export function leannessBandForScore(score) {
  const n = finiteNumber(score);
  if (n == null) return null;
  // Bands are integer-keyed with a (96, 97) boundary; a fractional caller value
  // (e.g. 96.5) fell into no band. Scores are integers everywhere internally,
  // so rounding here is a no-op for real scores and closes the gap (audit A-F6).
  const r = clamp(rounded0(n), 0, 100);
  return PROGRESS_SCAN_LEANNESS_BANDS.find((band) => r >= band.min && r <= band.max) || null;
}

export function normaliseStoredPhysiqueAssessment(assessment = null) {
  if (!assessment || typeof assessment !== 'object') return assessment ?? null;
  if (assessment.assessmentVersion !== 'volyume_physique_scan_score_v1') {
    const score = finiteNumber(assessment.visualLeannessScore);
    const rawScore = finiteNumber(assessment.indexInputs?.rawSilhouetteScore);
    const calibratedScore = finiteNumber(assessment.indexInputs?.calibratedSilhouetteScore);
    if (
      score != null
      && rawScore != null
      && calibratedScore != null
      && Math.abs(score - rawScore) < 0.5
      && calibratedScore > score
      && Math.abs(calibratedScore - score) >= 8
    ) {
      const band = leannessBandForScore(calibratedScore);
      return {
        ...assessment,
        visualLeannessScore: calibratedScore,
        leannessBand: band?.key ?? assessment.leannessBand ?? null,
        leannessBandLabel: band?.label ?? assessment.leannessBandLabel ?? null,
        indexInputs: {
          ...(assessment.indexInputs || {}),
          displayScoreRecoveredFromStoredRawScore: score,
        },
      };
    }
    return assessment;
  }
  const oldScore = finiteNumber(assessment.visualLeannessScore);
  const nextScore = calibrateVolyumeScore(oldScore);
  if (nextScore == null) return assessment;
  const band = leannessBandForScore(nextScore);
  return {
    ...assessment,
    assessmentVersion: PROGRESS_SCAN_SCORE_VERSION,
    legacyAssessmentVersion: assessment.assessmentVersion,
    visualLeannessScore: nextScore,
    leannessBand: band?.key ?? assessment.leannessBand ?? null,
    leannessBandLabel: band?.label ?? assessment.leannessBandLabel ?? null,
    indexInputs: {
      ...(assessment.indexInputs || {}),
      legacyVisualLeannessScore: oldScore,
      displayScoreCalibratedFrom: assessment.assessmentVersion,
    },
  };
}

export function normaliseStoredProgressScanSignals(signals = null) {
  if (!signals || typeof signals !== 'object') return signals ?? null;
  const assessment = normaliseStoredPhysiqueAssessment(signals.physiqueAssessment);
  if (assessment === signals.physiqueAssessment) return signals;
  return {
    ...signals,
    physiqueAssessment: assessment,
    physiqueScoreVersion: PROGRESS_SCAN_SCORE_VERSION,
    legacyPhysiqueScoreVersion: signals.physiqueScoreVersion ?? 'volyume_physique_scan_score_v1',
  };
}

export function progressSignalLabel(signal) {
  return PROGRESS_SIGNAL_COPY[signal] || PROGRESS_SIGNAL_COPY.inconclusive;
}

function progressSignalFromDelta(delta, confidence = 'low') {
  const n = finiteNumber(delta);
  if (n == null) return { signal: 'baseline', direction: 'baseline', label: progressSignalLabel('baseline') };
  if (confidence === 'not_enough' || confidence === 'unknown') {
    return { signal: 'inconclusive', direction: 'uncertain', label: progressSignalLabel('inconclusive') };
  }
  if (confidence === 'low') {
    return { signal: 'inconclusive', direction: 'uncertain', label: progressSignalLabel('inconclusive') };
  }
  const slightThreshold = confidence === 'high' ? 4 : confidence === 'moderate' ? 5 : 7;
  const clearThreshold = confidence === 'high' ? 9 : confidence === 'moderate' ? 11 : Infinity;
  if (n >= clearThreshold) return { signal: 'clear_positive', direction: 'positive', label: progressSignalLabel('clear_positive') };
  if (n >= slightThreshold) return { signal: 'slight_positive', direction: 'positive', label: progressSignalLabel('slight_positive') };
  if (n <= -clearThreshold) return { signal: 'clear_drift', direction: 'drift', label: progressSignalLabel('clear_drift') };
  if (n <= -slightThreshold) return { signal: 'slight_drift', direction: 'drift', label: progressSignalLabel('slight_drift') };
  return { signal: 'holding_steady', direction: 'steady', label: progressSignalLabel('holding_steady') };
}

function previousPhysiqueAssessment(scan = null) {
  return scanSignals(scan)?.physiqueAssessment ?? null;
}

// (`quality` was dropped from the destructure when C-F1 moved confidence onto
// per-metric renormalisation; callers may still pass it harmlessly.)
export function buildPhysiqueAssessment({
  assets = [],
  biasFlags = [],
  modelEstimate = null,
  previousScan = null,
} = {}) {
  const inputs = modelEstimate?.inputs ?? physiqueInputsFromAssets(assets);
  const rawSilhouetteScore = computeVisualLeannessScore(inputs);
  const calibratedSilhouetteScore = calibrateVolyumeScore(rawSilhouetteScore);
  const estimatorAnchorScore = visualIndexFromEstimatedBodyFat(
    modelEstimateValue(modelEstimate),
    modelEstimate?.inputs?.sex,
  );
  const anchorBiasFlags = [
    ...biasFlags,
    ...(Array.isArray(modelEstimate?.biasFlags) ? modelEstimate.biasFlags : []),
  ];
  const estimatorAnchorMaxDownwardPoints = estimatorAnchorDownwardLimit(inputs, anchorBiasFlags);
  const boundedEstimatorAnchor = boundedEstimatorAnchorScore(
    calibratedSilhouetteScore,
    estimatorAnchorScore,
    inputs,
    anchorBiasFlags,
  );
  const scanConfidenceScore = computeScanConfidenceScore({
    assets,
    biasFlags,
    inputs,
  });
  const blendDetails = blendedVisualLeannessDetails(inputs, modelEstimate, biasFlags);
  const measuredScore = blendDetails.score;
  const measuredScoreReady = measuredScore != null;
  let scanConfidenceTier = confidenceTier(scanConfidenceScore, { measuredScoreReady });
  // F1(a): the clamped anchor still shifted the calibrated silhouette score by more than the
  // confidence-cap threshold, so confidence is capped at Moderate and the shift is surfaced as a
  // machine-readable flag (persisted via the existing signals_json pathway; no new table).
  // Audit C-F3: a score that is a PURE provisional estimate (no silhouette to
  // anchor against) is the least-corroborated case of all, so it always
  // engages the cap while the estimator's validation is pending.
  const anchorEngaged = estimatorIsProvisional()
    && measuredScore != null
    && (
      calibratedSilhouetteScore == null
      || Math.abs(measuredScore - calibratedSilhouetteScore) > PROVISIONAL_ANCHOR_CONFIDENCE_CAP_THRESHOLD_POINTS
    );
  if (anchorEngaged) scanConfidenceTier = lowerConfidenceTier(scanConfidenceTier, 'moderate');
  // Audit C-F1: 'high' confidence requires that segmentation and pose -- the
  // metrics the score is built from -- were actually measured.
  if (!scanFoundationalMetricsPresent(assets)) {
    scanConfidenceTier = lowerConfidenceTier(scanConfidenceTier, 'moderate');
  }
  const score = measuredScoreReady ? measuredScore : null;
  const band = leannessBandForScore(score);
  const previousAssessment = previousPhysiqueAssessment(previousScan);
  const previousScore = finiteNumber(previousAssessment?.visualLeannessScore);
  const delta = score != null && previousScore != null ? rounded0(score - previousScore) : null;
  const signal = progressSignalFromDelta(delta, scanConfidenceTier);
  const measuredSignalsUsed = ['waist_to_shoulder', 'waist_to_hip', 'waist_to_height', 'body_area'];
  if (finiteNumber(inputs?.sideWaistToHeight) != null) measuredSignalsUsed.push('side_depth');

  return {
    source: PHOTO_SCAN_SOURCE,
    assessmentVersion: PROGRESS_SCAN_SCORE_VERSION,
    analysisType: 'visual_physique_score',
    visualLeannessScore: score,
    leannessBand: band?.key ?? null,
    leannessBandLabel: band?.label ?? null,
    scanConfidenceScore,
    scanConfidenceTier,
    scanConfidenceLabel: scanConfidenceLabel(scanConfidenceTier),
    progressSignal: signal.signal,
    progressSignalLabel: signal.label,
    progressDirection: signal.direction,
    progressDeltaScore: delta,
    previousLeannessScore: previousScore,
    inputs,
    measuredSignalsUsed,
    indexInputs: {
      silhouetteScore: rawSilhouetteScore,
      rawSilhouetteScore,
      calibratedSilhouetteScore,
      estimatorAnchorScore,
      boundedEstimatorAnchorScore: boundedEstimatorAnchor,
      estimatorAnchorMaxDownwardPoints,
      // Describes the standalone (non-provisional) anchor clamp path only --
      // NOT necessarily the visible score. The applied* fields below are the
      // clamp that actually produced visualLeannessScore (audit A-F4).
      estimatorAnchorAdjustment: (
        finiteNumber(estimatorAnchorScore) != null
        && finiteNumber(boundedEstimatorAnchor) != null
      )
        ? rounded0(boundedEstimatorAnchor - estimatorAnchorScore)
        : null,
      appliedAnchorDownwardLimitPoints: blendDetails.appliedDownwardLimit,
      appliedAnchorUpwardLimitPoints: blendDetails.appliedUpwardLimit,
      appliedBlendClampAdjustment: blendDetails.appliedClampAdjustment,
      pureEstimateScore: blendDetails.pureEstimate === true,
    },
    biasFlags,
    anchorEngaged,
    calibrationStatus: 'still_calibrating_for_your_body_type',
    limitations: [
      'not_body_fat_estimate',
      'not_dexa_equivalent',
      'photo_context_only',
      'never_authoritative_for_safety_floors',
      'bias_confidence_penalty_applied',
    ],
  };
}

// The honesty line shown when the provisional anchor engaged (safety-privacy-blueprint.md §3). One constant, read by the
// scan's stored copy below and by the results receipt (progressScanResultsContract.js), so the two cannot drift.
export const SCAN_CALIBRATION_NOTE = 'Scoring is still being calibrated for your build, so confidence is reduced. Your comparisons over time are still meaningful.';

export function progressScanAssessmentCopy(assessment = null) {
  if (!assessment) return 'Progress photos saved. Volyume could not read enough from the photos for a useful score.';
  if (assessment.visualLeannessScore == null) {
    return 'Progress photos saved, but the photo read did not have enough confidence for a score. Retake with clearer lighting, your full body in frame, and a similar camera setup next time.';
  }
  const numericScore = finiteNumber(assessment.visualLeannessScore);
  if (numericScore == null) {
    return 'Progress photos saved, but the photo read did not have enough confidence for a score. Retake with clearer lighting, your full body in frame, and a similar camera setup next time.';
  }
  const score = `${Math.round(numericScore)}/100`;
  const band = assessment.leannessBandLabel ? `${assessment.leannessBandLabel} band` : 'No band';
  const progress = assessment.progressSignalLabel || progressSignalLabel('baseline');
  const confidence = assessment.scanConfidenceLabel || scanConfidenceLabel(assessment.scanConfidenceTier);
  const prefix = assessment.progressSignal === 'baseline'
    ? `Baseline Volyume Score ${score}`
    : `Volyume Score ${score}`;
  // F1(a): when the provisional anchor engaged, reflect it in the receipt with the safety
  // blueprint's exact calibration honesty line (safety-privacy-blueprint.md §3), so reduced
  // confidence is explained by the model's own validation state, not the person or the photos.
  const calibrationNote = assessment.anchorEngaged ? ` ${SCAN_CALIBRATION_NOTE}` : '';
  return `${prefix}. ${band}. Scan Confidence: ${confidence}. Progress Signal: ${progress}. Score from photos taken in similar conditions.${calibrationNote}`;
}

function scanPoseSet(scan = {}) {
  const signals = scanSignals(scan);
  const signalAssets = Array.isArray(signals.assets) ? signals.assets : [];
  const directAssets = Array.isArray(scan.assets) ? scan.assets : [];
  return new Set([...signalAssets, ...directAssets].map((asset) => normalisePose(asset?.pose)).filter(Boolean));
}

function scanAssetsForComparison(scan = {}) {
  const signals = scanSignals(scan);
  const signalAssets = Array.isArray(signals.assets) ? signals.assets : [];
  const directAssets = Array.isArray(scan.assets) ? scan.assets : [];
  const byPose = new Map();
  for (const asset of signalAssets) {
    const pose = normalisePose(asset?.pose);
    if (pose) byPose.set(pose, asset);
  }
  for (const asset of directAssets) {
    const pose = normalisePose(asset?.pose);
    if (pose) byPose.set(pose, { ...(byPose.get(pose) || {}), ...asset });
  }
  return [...byPose.values()];
}

function scanAssetForPose(scan = {}, pose) {
  return scanAssetsForComparison(scan).find((asset) => normalisePose(asset?.pose) === pose) || null;
}

function scanComparisonConfidenceTier(scan = {}) {
  const tier = scanSignals(scan)?.physiqueAssessment?.scanConfidenceTier;
  if (Object.prototype.hasOwnProperty.call(SCAN_CONFIDENCE_RANK, tier)) return tier;
  if (['good', 'usable'].includes(scan?.qualityLabel ?? scan?.quality_label)) return 'low';
  return 'unknown';
}

function lowerConfidenceTier(a, b) {
  const left = Object.prototype.hasOwnProperty.call(SCAN_CONFIDENCE_RANK, a) ? a : 'unknown';
  const right = Object.prototype.hasOwnProperty.call(SCAN_CONFIDENCE_RANK, b) ? b : 'unknown';
  return SCAN_CONFIDENCE_RANK[left] <= SCAN_CONFIDENCE_RANK[right] ? left : right;
}

function metricFromAsset(asset = {}, key) {
  const signals = assetSignals(asset);
  if (key === 'lightingScore') return finiteNumber(asset?.lightingScore ?? asset?.quality?.lightingScore ?? signals?.quality?.lightingScore);
  if (key === 'framingScore') return finiteNumber(asset?.framingScore ?? asset?.quality?.framingScore ?? signals?.quality?.framingScore);
  if (key === 'segmentationConfidence') return finiteNumber(asset?.segmentationConfidence ?? asset?.quality?.segmentationConfidence ?? signals?.quality?.segmentationConfidence);
  if (key === 'cameraTiltDegrees') return finiteNumber(asset?.cameraTiltDegrees ?? asset?.quality?.cameraTiltDegrees ?? signals?.quality?.cameraTiltDegrees);
  return finiteNumber(asset?.[key] ?? asset?.quality?.[key] ?? signals?.quality?.[key]);
}

function bodyBoxFromAsset(asset = {}) {
  return asset?.bodyBox ?? assetSignals(asset)?.bodyBox ?? null;
}

function compareSetupMetric({ current, previous, key, threshold, reason, absolute = false }) {
  const cur = absolute ? Math.abs(metricFromAsset(current, key)) : metricFromAsset(current, key);
  const prev = absolute ? Math.abs(metricFromAsset(previous, key)) : metricFromAsset(previous, key);
  if (cur == null || prev == null) return { compared: false, issue: null };
  return { compared: true, issue: Math.abs(cur - prev) > threshold ? reason : null };
}

function compareBodyBoxMetric({ current, previous, key, threshold, reason }) {
  const cur = finiteNumber(bodyBoxFromAsset(current)?.[key]);
  const prev = finiteNumber(bodyBoxFromAsset(previous)?.[key]);
  if (cur == null || prev == null) return { compared: false, issue: null };
  return { compared: true, issue: Math.abs(cur - prev) > threshold ? reason : null };
}

function scanCameraFacing(scan = {}) {
  const facing = scan?.cameraFacing ?? scan?.camera_facing;
  return facing === 'front' || facing === 'back' ? facing : null;
}

// How the silhouette was MEASURED (progressScanVision measurement bands and
// segment handling), independent of which segmentation model ran. Scans
// measured by different methods must never be compared as physique change:
// the v1 bands read the wrong anatomical stations (waist at the crotch, hip
// at mid-thigh), so a v1-vs-v2 pair would show a huge fake "change" for an
// identical body. Scans predating the field are 'legacy' (v1 by definition),
// so a legacy pair still compares among itself. Fails CLOSED across versions
// on purpose.
function scanMeasurementVersion(scan = {}) {
  const assets = scanAssetsForComparison(scan);
  for (const asset of assets) {
    const version = assetSignals(asset)?.measurementVersion;
    if (typeof version === 'string' && version) return version;
  }
  return 'legacy';
}

const MIN_COMPARED_SETUP_SIGNALS = 3;

export function scanSetupStability(currentScan = null, previousScan = null) {
  if (!currentScan || !previousScan) {
    return { stable: false, issues: ['missing_scan'], comparedSignalCount: 0 };
  }
  const issues = [];
  let comparedSignalCount = 0;

  // Scan-level camera facing (Codex progress-scan audit, 2026-07-12). A
  // front/back lens switch changes the field of view and lens distortion,
  // which shifts the silhouette ratios the score is built from WITHOUT moving
  // any per-pose proxy (lighting/framing/bbox/tilt), so a back->front change
  // would otherwise read as fake physique change. This became a live risk when
  // the capture default flipped to the front camera. Treat a known facing
  // change like a camera-angle change. Fail OPEN when either facing is unknown
  // (legacy scans predating the recorded field) so old pairs are not voided.
  const currentFacing = scanCameraFacing(currentScan);
  const previousFacing = scanCameraFacing(previousScan);
  if (currentFacing && previousFacing) {
    comparedSignalCount += 1;
    if (currentFacing !== previousFacing) issues.push('camera_facing_changed');
  }

  for (const pose of [...REQUIRED_SCAN_POSES, ...OPTIONAL_SCAN_POSES]) {
    const current = scanAssetForPose(currentScan, pose);
    const previous = scanAssetForPose(previousScan, pose);
    if (!current || !previous) continue;
    const metricIssues = [
      compareSetupMetric({
        current, previous, key: 'lightingScore', threshold: 0.24, reason: 'lighting_changed',
      }),
      compareSetupMetric({
        current, previous, key: 'framingScore', threshold: 0.22, reason: 'framing_changed',
      }),
      compareSetupMetric({
        current, previous, key: 'segmentationConfidence', threshold: 0.22, reason: 'outline_confidence_changed',
      }),
      compareSetupMetric({
        current, previous, key: 'cameraTiltDegrees', threshold: 4, reason: 'camera_angle_changed',
      }),
      compareBodyBoxMetric({
        current, previous, key: 'height', threshold: 0.09, reason: 'camera_distance_changed',
      }),
      compareBodyBoxMetric({
        current, previous, key: 'width', threshold: 0.10, reason: 'camera_distance_changed',
      }),
      compareBodyBoxMetric({
        current, previous, key: 'centerX', threshold: 0.11, reason: 'body_position_changed',
      }),
      compareBodyBoxMetric({
        current, previous, key: 'centerY', threshold: 0.11, reason: 'camera_height_changed',
      }),
    ];
    for (const metric of metricIssues) {
      if (!metric.compared) continue;
      comparedSignalCount += 1;
      if (metric.issue) issues.push(`${pose}_${metric.issue}`);
    }
  }

  // Fail closed on an empty comparison (audit D-F3): zero or near-zero compared
  // signals means the two scans shared almost no measurable setup data, so
  // "no issues found" would be vacuous. Any real pair of measured scans carries
  // 8+ per-pose metrics, so this floor only trips genuinely bare records.
  if (comparedSignalCount < MIN_COMPARED_SETUP_SIGNALS) {
    issues.push('insufficient_setup_signals');
  }

  return {
    stable: issues.length === 0,
    issues: [...new Set(issues)],
    comparedSignalCount,
  };
}

function hasRequiredPoseSet(scan = {}) {
  const poses = scanPoseSet(scan);
  return REQUIRED_SCAN_POSES.every((pose) => poses.has(pose));
}

function scanCapturedAtMs(scan = {}) {
  return finiteNumber(scan?.capturedAt ?? scan?.captured_at);
}

// Calendar-day difference on the device's local clock (DST-correct): the pair
// of local midnights differs by n*24h ± 1h across a DST change, so rounding
// recovers the exact civil-day count.
function localCivilDayDifference(aMs, bMs) {
  const a = parseLocalDay(localDayKey(aMs)).getTime();
  const b = parseLocalDay(localDayKey(bMs)).getTime();
  return Math.abs(Math.round((a - b) / 86400000));
}

export function scanComparability(currentScan = null, previousScan = null) {
  if (!currentScan) {
    return { comparable: false, status: 'missing_current', reason: 'Current scan is missing.', comparableCount: 0 };
  }
  if (!previousScan) {
    return { comparable: false, status: 'baseline', reason: 'This is the first scan in the comparison set.', comparableCount: 0 };
  }
  const currentStatus = currentScan.analysisStatus ?? currentScan.analysis_status ?? 'measured';
  const previousStatus = previousScan.analysisStatus ?? previousScan.analysis_status ?? 'measured';
  if (!['complete', 'measured'].includes(currentStatus) || !['complete', 'measured'].includes(previousStatus)) {
    return { comparable: false, status: 'not_comparable', reason: "One scan didn't pass the quality check.", comparableCount: 0 };
  }
  if (!hasRequiredPoseSet(currentScan) || !hasRequiredPoseSet(previousScan)) {
    return { comparable: false, status: 'not_comparable', reason: 'Front and back photos are needed on both scans.', comparableCount: 0 };
  }
  const currentCapturedAt = scanCapturedAtMs(currentScan);
  const previousCapturedAt = scanCapturedAtMs(previousScan);
  // A scan with no capture time cannot prove the fair-comparison interval, so
  // it fails closed (audit D-F3) -- capturedAt is stamped at capture, so this
  // only trips corrupt records.
  if (currentCapturedAt == null || previousCapturedAt == null) {
    return {
      comparable: false,
      status: 'not_comparable',
      reason: 'One scan is missing its capture time, so a fair comparison window cannot be confirmed.',
      comparableCount: 0,
    };
  }
  // Civil-day gate, not raw elapsed ms (audit D-F4): a legitimate weekly retake
  // across the UK spring-forward is 167 elapsed hours and was falsely blocked.
  if (localCivilDayDifference(currentCapturedAt, previousCapturedAt) < 7) {
    return {
      comparable: false,
      status: 'not_comparable',
      reason: 'Photo sets are too close together for a fair progress comparison.',
      comparableCount: 0,
    };
  }
  const currentQuality = currentScan.qualityLabel ?? 'unknown';
  const previousQuality = previousScan.qualityLabel ?? 'unknown';
  if (['poor', 'unknown'].includes(currentQuality) || ['poor', 'unknown'].includes(previousQuality)) {
    return { comparable: false, status: 'not_comparable', reason: 'Scan quality was not strong enough for a fair comparison.', comparableCount: 0 };
  }
  const currentConfidence = scanComparisonConfidenceTier(currentScan);
  const previousConfidence = scanComparisonConfidenceTier(previousScan);
  if (SCAN_CONFIDENCE_RANK[currentConfidence] <= 0 || SCAN_CONFIDENCE_RANK[previousConfidence] <= 0) {
    return { comparable: false, status: 'not_comparable', reason: 'One scan did not have enough confidence for a fair comparison.', comparableCount: 0 };
  }
  // Cross-measurement-version pairs fail CLOSED: the measuring method itself
  // changed between the scans, so any ratio difference would read as fake
  // physique change (the v1 bands measured the wrong anatomical stations).
  if (scanMeasurementVersion(currentScan) !== scanMeasurementVersion(previousScan)) {
    return {
      comparable: false,
      status: 'not_comparable',
      reason: 'The scan measuring method was updated between these two photo sets, so they cannot be fairly compared. Your next two scans will compare normally.',
      comparableCount: 0,
    };
  }
  const setup = scanSetupStability(currentScan, previousScan);
  if (!setup.stable) {
    return {
      comparable: false,
      status: 'not_comparable',
      reason: 'The photo setup changed too much for a fair comparison.',
      comparableCount: 0,
      setupIssues: setup.issues,
      setupComparedSignalCount: setup.comparedSignalCount,
    };
  }
  return {
    comparable: true,
    status: 'comparable',
    reason: 'Comparable photo set.',
    comparableCount: REQUIRED_SCAN_POSES.length,
    scanConfidenceTier: lowerConfidenceTier(currentConfidence, previousConfidence),
    setupComparedSignalCount: setup.comparedSignalCount,
  };
}

function scanWeightKg(scan = {}) {
  const signals = scanSignals(scan);
  return finiteNumber(signals.stats?.weightKg ?? scan.stats?.weightKg);
}

function ratioDeltaLine({ current, previous, key, label, threshold = 0.015, lowerText, higherText }) {
  const cur = finiteNumber(current?.[key]);
  const prev = finiteNumber(previous?.[key]);
  if (cur == null || prev == null) return null;
  const delta = cur - prev;
  if (Math.abs(delta) < threshold) return null;
  return `${label} ${delta < 0 ? lowerText : higherText}.`;
}

export function explainMeasuredScanDelta({ currentScan = null, previousScan = null } = {}) {
  if (!currentScan) return null;
  const comparability = scanComparability(currentScan, previousScan);
  if (!previousScan) {
    return {
      measuredSignalsOnly: true,
      comparisonStatus: 'baseline',
      comparableCount: 0,
      trendDirection: 'uncertain',
      lines: ['This is your baseline scan.'],
      summary: 'This is your baseline scan. Future scans will compare only measured changes from stored scan signals.',
      trendSummary: 'Baseline set saved.',
      coachSummary: 'Progress photos have a baseline saved, but no comparable trend yet.',
    };
  }
  if (!comparability.comparable) {
    return {
      measuredSignalsOnly: true,
      comparisonStatus: comparability.status,
      comparableCount: 0,
      trendDirection: 'uncertain',
      lines: [comparability.reason],
      summary: `This scan is saved, but Volyume is not comparing it yet. ${comparability.reason}`,
      trendSummary: 'Not enough comparable photo data yet.',
      coachSummary: 'Progress photos are saved, but Volyume is not using them as a comparison because the setup changed too much.',
    };
  }

  const lines = [];
  const trendVotes = [];
  let comparedSignalCount = 0;
  let trendMagnitudePctPoints = null;
  let progressDeltaScore = null;
  let progressSignal = null;
  const pairConfidenceTier = comparability.scanConfidenceTier || 'low';
  const canCallPairTrend = SCAN_CONFIDENCE_RANK[pairConfidenceTier] >= SCAN_CONFIDENCE_RANK.moderate;

  const curAssessment = scanSignals(currentScan)?.physiqueAssessment ?? null;
  const prevAssessment = scanSignals(previousScan)?.physiqueAssessment ?? null;
  const curScore = finiteNumber(curAssessment?.visualLeannessScore);
  const prevScore = finiteNumber(prevAssessment?.visualLeannessScore);
  if (curScore != null && prevScore != null) {
    comparedSignalCount += 1;
    const delta = rounded0(curScore - prevScore);
    progressDeltaScore = delta;
    progressSignal = progressSignalFromDelta(delta, pairConfidenceTier);
    trendMagnitudePctPoints = progressSignal.signal === 'inconclusive' ? null : Math.abs(delta);
    if (progressSignal.signal === 'holding_steady') {
      lines.push('Volyume Score is broadly level against the last comparable photo set.');
    } else if (progressSignal.signal === 'inconclusive') {
      lines.push(`Volyume Score changed by ${Math.abs(delta)} points, but scan confidence was low, so Volyume is not calling a progress trend from this pair.`);
    } else {
      lines.push(`Volyume Score is ${delta > 0 ? 'up' : 'down'} ${Math.abs(delta)} points from the last comparable photo set.`);
      trendVotes.push(delta > 0 ? 'leaner' : 'softer');
    }
  }

  const curWeight = scanWeightKg(currentScan);
  const prevWeight = scanWeightKg(previousScan);
  if (curWeight != null && prevWeight != null) {
    comparedSignalCount += 1;
    const delta = rounded1(curWeight - prevWeight);
    if (Math.abs(delta) >= 0.2) {
      lines.push(`Weight for this photo set is ${delta < 0 ? 'down' : 'up'} ${Math.abs(delta)} kg from the nearest logged weigh-in.`);
    } else {
      lines.push('Weight for this photo set is broadly level against the nearest logged weigh-in.');
    }
  }

  const curRatios = averagedSignalRatios(scanSignals(currentScan));
  const prevRatios = averagedSignalRatios(scanSignals(previousScan));
  const ratioComparisonCount = ['waistToHeight', 'waistToShoulder']
    .filter((key) => finiteNumber(curRatios?.[key]) != null && finiteNumber(prevRatios?.[key]) != null)
    .length;
  const ratioLines = [
    ratioDeltaLine({
      current: curRatios,
      previous: prevRatios,
      key: 'waistToHeight',
      label: 'Measured waist-to-height signal is',
      threshold: 0.01,
      lowerText: 'lower',
      higherText: 'higher',
    }),
    ratioDeltaLine({
      current: curRatios,
      previous: prevRatios,
      key: 'waistToShoulder',
      label: 'Measured waist-to-shoulder signal is',
      threshold: 0.015,
      lowerText: 'lower',
      higherText: 'higher',
    }),
  ].filter(Boolean);
  lines.push(...ratioLines.slice(0, 2));
  comparedSignalCount += ratioComparisonCount;
  if (canCallPairTrend) {
    if (ratioLines.some((line) => /lower/i.test(line))) trendVotes.push('leaner');
    if (ratioLines.some((line) => /higher/i.test(line))) trendVotes.push('softer');
  }

  if (comparedSignalCount === 0) {
    return {
      measuredSignalsOnly: true,
      comparisonStatus: 'not_comparable',
      comparableCount: 0,
      trendDirection: 'uncertain',
      lines: ['There are not enough measured scan signals to compare these photos yet.'],
      summary: 'This photo set is saved, but Volyume is not comparing it yet. There are not enough measured signals to make a fair comparison.',
      trendSummary: 'Not enough measured scan data yet.',
      coachSummary: 'Progress photos are saved, but Volyume is not using them as a comparison because the measured signals are incomplete.',
    };
  }

  if (lines.length === 0) {
    lines.push('Measured scan signals are broadly steady against the last comparable scan.');
  }
  const leanerVotes = trendVotes.filter((v) => v === 'leaner').length;
  const softerVotes = trendVotes.filter((v) => v === 'softer').length;
  const visualTrendDirection = canCallPairTrend
    ? (leanerVotes > softerVotes ? 'leaner' : softerVotes > leanerVotes ? 'softer' : 'steady')
    : 'uncertain';
  const trendDirection = visualTrendDirection === 'leaner'
    ? 'down'
    : visualTrendDirection === 'softer'
      ? 'up'
      : visualTrendDirection === 'uncertain'
        ? 'uncertain'
        : 'steady';
  const trendSummary = !canCallPairTrend
    ? 'Comparable photo set saved. Scan confidence is low, so Volyume is not calling progress from this pair yet.'
    : visualTrendDirection === 'leaner'
      ? 'Visual progress change is positive against the last comparable photo set.'
      : visualTrendDirection === 'softer'
        ? 'Visual progress change shows a drift to watch against the last comparable photo set.'
        : 'Visual progress change is holding steady against the last comparable photo set.';

  return {
    measuredSignalsOnly: true,
    comparisonStatus: 'comparable',
    comparableCount: comparability.comparableCount,
    pairConfidenceTier,
    trendDirection,
    visualTrendDirection,
    trendMagnitudePctPoints,
    progressDeltaScore,
    previousLeannessScore: prevScore,
    progressSignal: progressSignal?.signal ?? null,
    progressSignalLabel: progressSignal?.label ?? null,
    progressDirection: progressSignal?.direction ?? null,
    lines,
    summary: `${lines.slice(0, 3).join(' ')} This is a visual physique signal for progress context only.`,
    trendSummary,
    coachSummary: `${trendSummary} Volyume is treating it as photo context only.`,
  };
}

export function explainProgressScan(scan) {
  if (!scan) return null;
  if (scan.analysisStatus === 'abstained') {
    return 'The scan was saved, but the photo read was withheld because the data was not reliable enough.';
  }
  const signals = scanSignals(scan);
  if (signals.physiqueAssessment) {
    return signals.deltaExplanation?.trendSummary
      ? `${progressScanAssessmentCopy(signals.physiqueAssessment)} ${signals.deltaExplanation.trendSummary}`
      : progressScanAssessmentCopy(signals.physiqueAssessment);
  }
  if (scan.analysisStatus === 'measured') {
    return signals.deltaExplanation?.trendSummary
      || scan.copySummary
      || 'The scan measured outline signals only.';
  }
  return 'The scan is saved. Physique scan analysis is not available for this scan.';
}

function signalForAsset(asset = {}) {
  return assetSignals(asset);
}

function averageFinite(values = []) {
  const nums = values.map(finiteNumber).filter((v) => v != null);
  if (nums.length === 0) return null;
  return nums.reduce((sum, v) => sum + v, 0) / nums.length;
}

function normalisedSex(sex) {
  return sex === 'female' || sex === 'male' ? sex : null;
}

function bmiFrom(heightCm, weightKg) {
  const h = finiteNumber(heightCm);
  const w = finiteNumber(weightKg);
  if (h == null || w == null || h < 120 || h > 230 || w < 30 || w > 250) return null;
  const metres = h / 100;
  return w / (metres * metres);
}

function ratiosForPose(assets = [], pose) {
  const signal = (assets || [])
    .map((asset) => ({ asset, signal: assetSignals(asset) }))
    .find(({ asset, signal }) => {
      if (normalisePose(asset?.pose) !== pose || !signal?.modelBacked) return false;
      if (isRequiredPose(asset?.pose)) return true;
      const reasons = new Set((signal?.abstentionReasons || []).map(canonicalReason).filter(Boolean));
      return reasons.size === 0;
    });
  return signal?.signal?.silhouetteRatios ?? null;
}

function averageRatioFromRequiredPoseSignals(frontRatios = {}, backRatios = {}, key) {
  return averageFinite([frontRatios?.[key], backRatios?.[key]]);
}

function estimatorInputsFromAssets({ assets = [], sex = null, heightCm = null, weightKg = null } = {}) {
  const frontRatios = ratiosForPose(assets, 'front');
  const backRatios = ratiosForPose(assets, 'back');
  if (!frontRatios || !backRatios) return null;
  const sideRatios = ratiosForPose(assets, 'side');
  const inputSex = normalisedSex(sex);
  if (!inputSex) return null;
  const bmi = bmiFrom(heightCm, weightKg);
  if (bmi == null) return null;
  const waistToHeight = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'waistToHeight');
  const waistToShoulder = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'waistToShoulder');
  const waistToHip = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'waistToHip');
  const bodyAreaRatio = averageRatioFromRequiredPoseSignals(frontRatios, backRatios, 'bodyAreaRatio');
  if ([waistToHeight, waistToShoulder, waistToHip, bodyAreaRatio].some((v) => finiteNumber(v) == null)) return null;

  return {
    sex: inputSex,
    bmi: bmi == null ? null : rounded1(bmi),
    waistToHeight: roundedRatio(waistToHeight),
    waistToShoulder: roundedRatio(waistToShoulder),
    waistToHip: roundedRatio(waistToHip),
    bodyAreaRatio: roundedRatio(bodyAreaRatio),
    frontBackWaistSpread: roundedRatio(Math.abs((finiteNumber(frontRatios.waistToHeight) ?? waistToHeight) - (finiteNumber(backRatios.waistToHeight) ?? waistToHeight))),
    sideWaistToHeight: roundedRatio(sideRatios?.waistToHeight),
  };
}

function estimatorTerm(inputs, key) {
  const value = finiteNumber(inputs?.[key]);
  const centre = finiteNumber(bfEstimatorAsset.centres?.[key]);
  const coefficient = finiteNumber(bfEstimatorAsset.coefficients?.[key]);
  if (value == null || centre == null || coefficient == null) return 0;
  return (value - centre) * coefficient;
}

export function estimateBodyFatFromScanAssets({ assets = [], sex = null, heightCm = null, weightKg = null } = {}) {
  if (!requiredModelBackedPosesComplete(assets)) return null;
  const inputs = estimatorInputsFromAssets({ assets, sex, heightCm, weightKg });
  if (!inputs) return null;

  const coefficients = bfEstimatorAsset.coefficients || {};
  let value = finiteNumber(coefficients.intercept) ?? 18;
  if (inputs.sex === 'female') value += finiteNumber(coefficients.sexFemale) ?? 0;
  value += estimatorTerm(inputs, 'bmi');
  value += estimatorTerm(inputs, 'waistToHeight');
  value += estimatorTerm(inputs, 'waistToShoulder');
  value += estimatorTerm(inputs, 'waistToHip');
  value += estimatorTerm(inputs, 'bodyAreaRatio');
  value += estimatorTerm(inputs, 'frontBackWaistSpread');
  value += estimatorTerm(inputs, 'sideWaistToHeight');

  const clampMin = finiteNumber(bfEstimatorAsset.output?.clampMin) ?? 4;
  const clampMax = finiteNumber(bfEstimatorAsset.output?.clampMax) ?? 55;
  const biasFlags = [];
  if (inputs.bmi >= 30) biasFlags.push('large_body');
  if (inputs.sideWaistToHeight == null) biasFlags.push('side_pose_missing');

  return {
    value: rounded1(clamp(value, clampMin, clampMax)),
    confidence: 'low',
    source: PHOTO_SCAN_SOURCE,
    provisional: true,
    validationStatus: bfEstimatorAsset.status,
    assetId: bfEstimatorAsset.id,
    estimatorVersion: bfEstimatorAsset.id,
    modelVersion: bfEstimatorAsset.segmentationModelVersion ?? PROGRESS_SCAN_SEGMENTATION_MODEL_VERSION,
    baseMarginPctPoints: finiteNumber(bfEstimatorAsset.output?.baseMarginPctPoints) ?? 4.5,
    inputs,
    biasFlags,
    limitations: bfEstimatorAsset.limitations || [],
  };
}

function estimatorUnavailableCopy({ assets = [], sex = null, heightCm = null, weightKg = null } = {}) {
  if (!requiredModelBackedPosesComplete(assets)) {
    return 'Scan measured and saved. Volyume needs model-backed front and back photos for a useful score.';
  }
  if (!normalisedSex(sex)) {
    return 'Scan measured and saved. The Volyume Score can still be used as photo context.';
  }
  if (bmiFrom(heightCm, weightKg) == null) {
    return 'Scan measured and saved. The Volyume Score can still be used as photo context.';
  }
  return 'Scan measured and saved. The measured signals were not complete enough for a useful score.';
}

function modelEstimateValue(modelEstimate) {
  if (!modelEstimate || typeof modelEstimate !== 'object') return null;
  if (modelEstimate.source !== PHOTO_SCAN_SOURCE) return null;
  if (modelEstimate.estimatorVersion !== PROGRESS_SCAN_ESTIMATOR_VERSION) return null;
  return finiteNumber(modelEstimate.value);
}

export function measuredSignalsSummaryFromAssets(assets = [], estimate = null, extras = {}) {
  return {
    measuredSignalsOnly: true,
    modelBacked: (assets || []).some((a) => signalForAsset(a)?.modelBacked),
    modelVersion: estimate?.modelVersion ?? PROGRESS_SCAN_SEGMENTATION_MODEL_VERSION,
    estimatorVersion: estimate?.estimatorVersion ?? PROGRESS_SCAN_ESTIMATOR_VERSION,
    physiqueScoreVersion: PROGRESS_SCAN_SCORE_VERSION,
    estimatorAssetId: estimate?.assetId ?? null,
    estimatorProvisional: estimate?.provisional ?? null,
    estimatorLimitations: estimate?.limitations ?? [],
    estimatorInputs: estimate?.inputs ?? measuredInputsFromAssets(assets),
    physiqueAssessment: extras.physiqueAssessment ?? null,
    stats: extras.stats ?? null,
    deltaExplanation: extras.deltaExplanation ?? null,
    assets: (assets || []).map((a) => {
      const signals = signalForAsset(a);
      return {
        pose: a?.pose ?? null,
        qualityScore: a?.qualityScore ?? null,
        segmentationConfidence: a?.segmentationConfidence ?? signals?.quality?.segmentationConfidence ?? null,
        framingScore: a?.framingScore ?? signals?.quality?.framingScore ?? null,
        blurScore: a?.blurScore ?? signals?.quality?.blurScore ?? null,
        lightingScore: a?.lightingScore ?? signals?.quality?.lightingScore ?? null,
        cameraTiltDegrees: a?.cameraTiltDegrees ?? signals?.quality?.cameraTiltDegrees ?? null,
        bodyBox: signals?.bodyBox ?? null,
        engine: signals?.engine ?? null,
        modelVersion: signals?.modelVersion ?? null,
        unavailableReason: signals?.unavailableReason ?? signals?.fallbackReason ?? null,
        quality: signals?.quality ? {
          foregroundThreshold: signals.quality.foregroundThreshold ?? null,
          poseConfidence: signals.quality.poseConfidence ?? null,
          backgroundSeparation: signals.quality.backgroundSeparation ?? null,
          componentDominance: signals.quality.componentDominance ?? null,
          connectedComponents: signals.quality.connectedComponents ?? null,
        } : null,
        mask: signals?.mask ? {
          foregroundRatio: signals.mask.foregroundRatio ?? null,
          foregroundMeanProbability: signals.mask.foregroundMeanProbability ?? null,
          backgroundMeanProbability: signals.mask.backgroundMeanProbability ?? null,
        } : null,
        silhouetteRatios: signals?.silhouetteRatios ?? null,
        abstentionReasons: signals?.abstentionReasons ?? [],
      };
    }),
  };
}

export function analyseProgressScan({
  assets = [],
  modelEstimate = null,
  previousScan = null,
  sex = null,
  heightCm = null,
  weightKg = null,
  userBiasFlags = [],
  modelValidated = false,
} = {}) {
  const scoringAssets = requiredPoseAssets(assets);
  const quality = aggregateQuality(scoringAssets.length ? scoringAssets : assets);
  const reasons = abstentionReasonsForAssets(assets);
  const resolvedModelEstimate = modelEstimate == null ? null : modelEstimate;
  const estimateBiasFlags = Array.isArray(resolvedModelEstimate?.biasFlags) ? resolvedModelEstimate.biasFlags : [];
  const biasFlags = deriveBiasFlags({ sex, userFlags: [...userBiasFlags, ...estimateBiasFlags], modelValidated, quality });
  const resolvedEstimateValue = modelEstimateValue(resolvedModelEstimate);
  const physiqueAssessment = buildPhysiqueAssessment({
    assets,
    quality,
    biasFlags,
    modelEstimate: resolvedModelEstimate,
    previousScan,
  });
  const withholdingReasons = reasonsThatWithholdScore(reasons);
  const softQualityWarnings = reasons.filter((reason) => !withholdingReasons.includes(reason));

  if (withholdingReasons.length > 0) {
    const modelUnavailable = withholdingReasons.includes('model_unavailable');
    const duplicateContent = withholdingReasons.includes('duplicate_pose_content');
    return {
      analysisStatus: 'abstained',
      qualityScore: quality.score,
      qualityLabel: quality.label,
      estimate: null,
      range: null,
      modelEstimate: null,
      physiqueAssessment: {
        ...physiqueAssessment,
        visualLeannessScore: null,
        leannessBand: null,
        leannessBandLabel: null,
        progressSignal: 'inconclusive',
        progressSignalLabel: progressSignalLabel('inconclusive'),
        progressDirection: 'uncertain',
      },
      trend: {
        direction: 'uncertain',
        magnitudePctPoints: null,
        explanation: duplicateContent
          ? 'Two poses used the same photo, so this set was not scored.'
          : modelUnavailable
            ? 'On-device scan analysis was not available for the required photos.'
            : 'The scan quality was not strong enough for a useful measured trend.',
      },
      abstentionReasons: withholdingReasons,
      qualityWarnings: softQualityWarnings,
      biasFlags,
      // Exact copy per safety-privacy-blueprint.md §3 (duplicate) and the scoring blueprint's
      // withheld example (model-unavailable / generic quality withhold).
      copySummary: duplicateContent
        ? 'Two poses used the same photo, so this set was not scored. Retake each pose separately and the set will score.'
        : modelUnavailable
          ? 'The scan was saved, but on-device analysis was not available for the required photos.'
          : 'The scan was saved, but measured analysis was withheld because the data was not reliable enough.',
    };
  }

  if (resolvedEstimateValue == null) {
    if (hasModelBackedAssets(assets) && requiredModelBackedPosesComplete(assets)) {
      const hasScore = physiqueAssessment.visualLeannessScore != null;
      return {
        analysisStatus: hasScore ? 'complete' : 'measured',
        qualityScore: quality.score,
        qualityLabel: quality.label,
        estimate: null,
        range: null,
        modelEstimate: null,
        physiqueAssessment,
        trend: previousScan
          ? { direction: 'uncertain', magnitudePctPoints: null, explanation: 'This scan needs a comparable previous photo set before a trend is shown.' }
          : { direction: 'uncertain', magnitudePctPoints: null, explanation: 'This is your baseline scan.' },
        abstentionReasons: [],
        qualityWarnings: softQualityWarnings,
        biasFlags,
        copySummary: hasScore ? progressScanAssessmentCopy(physiqueAssessment) : estimatorUnavailableCopy({
          assets, sex, heightCm, weightKg,
        }),
      };
    }
    return {
      analysisStatus: 'abstained',
      qualityScore: quality.score,
      qualityLabel: quality.label,
      estimate: null,
      range: null,
      modelEstimate: null,
      physiqueAssessment: null,
      trend: { direction: 'uncertain', magnitudePctPoints: null, explanation: 'The scan is saved as a baseline.' },
      abstentionReasons: ['model_unavailable'],
      biasFlags,
      copySummary: 'The guided photos are saved. Physique scan analysis is not available for this scan, so use it as visual trend context only.',
    };
  }

  const range = buildEstimateRange(resolvedEstimateValue, {
    quality,
    biasFlags,
    baseMargin: resolvedModelEstimate?.baseMarginPctPoints,
  });
  if (!range) {
    return {
      analysisStatus: 'abstained',
      qualityScore: quality.score,
      qualityLabel: quality.label,
      estimate: null,
      range: null,
      modelEstimate: null,
      physiqueAssessment: null,
      trend: { direction: 'uncertain', magnitudePctPoints: null, explanation: 'The model estimate was outside a usable range.' },
      abstentionReasons: ['estimate_out_of_range'],
      biasFlags,
      copySummary: 'The photo read was withheld because it fell outside a usable range.',
    };
  }

  const trend = {
    direction: physiqueAssessment.progressDirection === 'positive'
      ? 'down'
      : physiqueAssessment.progressDirection === 'drift'
        ? 'up'
        : physiqueAssessment.progressDirection === 'steady'
          ? 'steady'
          : 'uncertain',
    magnitudePctPoints: physiqueAssessment.progressDeltaScore == null ? null : Math.abs(physiqueAssessment.progressDeltaScore),
    explanation: progressScanAssessmentCopy(physiqueAssessment),
  };
  return {
    analysisStatus: 'complete',
    qualityScore: quality.score,
    qualityLabel: quality.label,
    estimate: null,
    range: null,
    modelEstimate: resolvedModelEstimate,
    hiddenLegacyRange: range,
    physiqueAssessment,
    trend,
    abstentionReasons: [],
    qualityWarnings: softQualityWarnings,
    biasFlags,
    copySummary: progressScanAssessmentCopy(physiqueAssessment),
  };
}

export function coachSummaryFromScan(scan, { suppressed = false } = {}) {
  if (suppressed || !scan || !['complete', 'measured'].includes(scan.analysisStatus)) return null;
  const signals = scanSignals(scan);
  const delta = signals.deltaExplanation ?? null;
  const assessment = signals.physiqueAssessment ?? null;
  return {
    source: PHOTO_SCAN_SOURCE,
    capturedAt: scan.capturedAt,
    confidence: assessment?.scanConfidenceTier || 'low',
    scanConfidenceScore: assessment?.scanConfidenceScore ?? null,
    qualityLabel: scan.qualityLabel || 'unknown',
    visualLeannessScore: assessment?.visualLeannessScore ?? null,
    leannessBand: assessment?.leannessBand ?? null,
    leannessBandLabel: assessment?.leannessBandLabel ?? null,
    progressSignal: assessment?.progressSignal ?? null,
    progressSignalLabel: assessment?.progressSignalLabel ?? null,
    progressDirection: assessment?.progressDirection ?? null,
    rangeLow: null,
    rangeHigh: null,
    trendDirection: delta?.trendDirection || scan.trendDirection || 'uncertain',
    trendMagnitudePctPoints: scan.trendMagnitudePctPoints ?? null,
    comparisonStatus: delta?.comparisonStatus || 'baseline',
    comparableCount: delta?.comparableCount ?? 0,
    supportingSignals: delta?.trendSummary ? [delta.trendSummary] : [],
    limitations: [
      'photo_scan_visual_context_only',
      'not_body_fat_estimate',
      'not_dexa_equivalent',
      'not_target_setting_input',
      'never_authoritative_for_safety_floors',
      ...parseMaybeJson(scan.biasFlagsJson),
    ],
    copy: explainProgressScan(scan),
    deltaSummary: delta?.coachSummary ?? null,
  };
}

export function parseMaybeJson(value, fallback = []) {
  if (value == null) return fallback;
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') return value;
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch (_) {
    return fallback;
  }
}
