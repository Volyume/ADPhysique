// progressScanResultsContract.js — progress-photos wave 3 (results-ui-and-copy
// blueprint, governing; scoring-accuracy-and-validation-blueprint.md §5/§9).
//
// Presentation-only pure view-model. Reads the engine's already-computed
// tier/reason/setup-finding codes (progressScanAnalysis.js) and turns them
// into the RENDERED CONTRACT the results blueprint requires: what a caller is
// ALLOWED to show for a confidence tier, plus the calm receipt sentence + Why?
// lines built from existing reason codes. No maths, no thresholds, no new
// reason codes; zero engine changes. Every UI surface that renders a score
// (the timeline "score row", the compare summary, the trend view) is meant to
// build its rendered strings through this module and progressScanTrendViewModel.js,
// so the tier contract is enforced in exactly one place.
import {
  scanSetupStability, SCAN_CALIBRATION_NOTE,
} from './progressScanAnalysis';
import { progressScanAssessmentForDisplay } from './progressScanDisplay';

// Fixed chip label set (results-ui-and-copy-blueprint.md §2). An unknown or
// missing tier renders as "Not enough confidence" (scoring blueprint §5: "A
// score with an unknown tier renders as the Not-enough state").
export const CONFIDENCE_CHIP_LABEL = {
  high: 'High confidence',
  moderate: 'Moderate confidence',
  low: 'Low confidence',
  not_enough: 'Not enough confidence',
};

// The tier as one word, for a cell already labelled "Confidence" ("High", never "Confidence High confidence").
// The chip label above stays the spoken and compare-surface wording.
const CONFIDENCE_TIER_WORD = {
  high: 'High',
  moderate: 'Moderate',
  low: 'Low',
  not_enough: 'Not enough',
};

export function confidenceTierWord(tier) {
  return CONFIDENCE_TIER_WORD[tier] || CONFIDENCE_TIER_WORD.not_enough;
}

const KNOWN_TIERS = new Set(['high', 'moderate', 'low', 'not_enough']);

export function confidenceChipLabel(tier) {
  return CONFIDENCE_CHIP_LABEL[tier] || CONFIDENCE_CHIP_LABEL.not_enough;
}

// Resolves the tier the engine computed, folding any unrecognised/missing
// value down to 'not_enough' (never rendered as if it were a real tier).
export function resolveConfidenceTier(scan) {
  const assessment = progressScanAssessmentForDisplay(scan);
  const tier = assessment?.scanConfidenceTier;
  return KNOWN_TIERS.has(tier) ? tier : 'not_enough';
}

// The rendered contract for a single scan (scoring-accuracy-and-
// validation-blueprint.md §5 table), reflected here as booleans a caller
// checks before rendering, plus the accessibility label.
//
// s4 (owner answer 11 Dec 2026, register F-105, F-106, F-108, F-110): no
// surface shows the 0-100 number, the band ladder, the display floor or a
// point delta, at any confidence tier, and nothing can reveal them. The
// engine still computes and stores its own figures (the maths is untouched);
// this contract is the one place a surface learns what it may draw, so it no
// longer hands out score text, a band label or a reveal affordance at all.
// What a surface may draw is the confidence tier and the change word below.
export function buildScoreTierContract(scan, { suppressed = false } = {}) {
  const assessment = progressScanAssessmentForDisplay(scan);
  const hasNumericScore = assessment?.visualLeannessScore != null;
  const hidden = {
    showScore: false,
    showBand: false,
    showTrendDirection: false,
    showTrendSize: false,
  };

  if (suppressed) {
    return {
      ...hidden,
      tier: null,
      chipLabel: null,
      tierWord: null,
      hasNumericScore,
      accessibilityLabel: 'Photo figures are off.',
    };
  }

  const tier = hasNumericScore ? resolveConfidenceTier(scan) : 'not_enough';
  const chipLabel = confidenceChipLabel(tier);
  return {
    ...hidden,
    tier,
    chipLabel,
    tierWord: confidenceTierWord(tier),
    hasNumericScore,
    accessibilityLabel: `${chipLabel}.`,
  };
}

// ── Change word (register F-107, F-108) ────────────────────────────────────
// The one wording for "what changed" on every photo surface. It is built from
// the engine's stored CODES, never from its stored sentences, because sets
// saved before this change carry "Slight drift", "up 3 points" and "N/100" in
// their stored text. A higher leanness read is not progress for someone
// building, so no direction word is shown for anyone: a change is named as a
// change, never as better or worse, and never with a size.
export const SCAN_CHANGE_WORD = {
  not_read: 'Not read',
  baseline: 'Starting set',
  not_compared: 'Not compared',
  unclear: 'Not clear yet',
  steady: 'Looks steady',
  changed: 'Change seen',
};

const CHANGED_SIGNALS = new Set(['clear_positive', 'slight_positive', 'slight_drift', 'clear_drift']);

export function scanChangeKey(scan) {
  const assessment = progressScanAssessmentForDisplay(scan);
  if (assessment?.visualLeannessScore == null) return 'not_read';
  const status = scan?.deltaExplanation?.comparisonStatus ?? null;
  const signal = assessment?.progressSignal ?? scan?.deltaExplanation?.progressSignal ?? null;
  if (status === 'baseline' || signal === 'baseline') return 'baseline';
  if (status === 'not_comparable') return 'not_compared';
  const tier = resolveConfidenceTier(scan);
  if (tier === 'low' || tier === 'not_enough') return 'unclear';
  if (signal === 'holding_steady') return 'steady';
  if (CHANGED_SIGNALS.has(signal)) return 'changed';
  const direction = scan?.deltaExplanation?.trendDirection ?? null;
  if (direction === 'steady') return 'steady';
  if (direction === 'up' || direction === 'down') return 'changed';
  return 'unclear';
}

export function scanChangeWord(scan) {
  return SCAN_CHANGE_WORD[scanChangeKey(scan)];
}

// The same rule for a fresh pairwise comparison (explainMeasuredScanDelta's
// codes), as one calm sentence. Never its stored or returned sentences, which
// carry point deltas and weight changes.
export const SCAN_CHANGE_SENTENCE = {
  not_compared: 'The setup changed too much between these sets for a fair comparison.',
  unclear: 'Confidence is too low to say whether anything changed between these sets.',
  steady: 'These sets look broadly the same.',
  changed: 'A change was seen between these sets. It is a broad visual change, not an exact number, and not a judgement of better or worse.',
};

export function scanDeltaChangeKey(delta) {
  if (!delta) return null;
  if (delta.comparisonStatus !== 'comparable') return 'not_compared';
  const tier = delta.pairConfidenceTier;
  if (tier !== 'high' && tier !== 'moderate') return 'unclear';
  if (delta.progressSignal === 'holding_steady') return 'steady';
  if (CHANGED_SIGNALS.has(delta.progressSignal)) return 'changed';
  if (delta.trendDirection === 'steady') return 'steady';
  if (delta.trendDirection === 'up' || delta.trendDirection === 'down') return 'changed';
  return 'unclear';
}

export function scanDeltaChangeSentence(delta) {
  const key = scanDeltaChangeKey(delta);
  return key ? SCAN_CHANGE_SENTENCE[key] : null;
}

// ── Why the figures are off (register F-102) ───────────────────────────────
// Under the shared withhold the figures are not drawn, and the line that
// stands in for them says why. The calm wording is the register's own.
export const PHOTO_FIGURES_OFF_CALM = 'Scores are off while you have calmer mode on.';
export const PHOTO_FIGURES_OFF_PAUSED = 'Scores are off for now, to keep this space calm.';

export function photoFiguresOffLine({ calm = false } = {}) {
  return calm ? PHOTO_FIGURES_OFF_CALM : PHOTO_FIGURES_OFF_PAUSED;
}

// ── Receipts (scoring-accuracy-and-validation-blueprint.md §9) ─────────────
// Condition-blaming, never person-blaming (safety-privacy-blueprint.md §2):
// every line names the PHOTO/CONDITION, never "you" or "your body".
const REASON_LINES = {
  missing_required_pose: 'Front and back photos are both needed to score a set.',
  model_unavailable: 'The photo reader was not available for these photos.',
  measured_signals_incomplete: 'The measurements from the photos were not complete enough for a useful score.',
  no_person_detected: 'A person could not be detected clearly enough in one of the photos.',
  native_preprocess_unavailable: 'The photo outline could not be read on this device.',
  native_preprocess_shape_unusable: 'The photo outline could not be read reliably.',
  mask_shape_unusable: 'The photo outline could not be read reliably.',
  too_dark: 'One of the photos was too dark to read reliably. Even front light will fix this next time.',
  too_blurry: 'One of the photos was too blurry to read reliably.',
  whole_body_not_visible: 'The whole body was not visible in one of the photos.',
  multiple_people: 'More than one person was visible in one of the photos.',
  pose_not_clear: 'The pose was not clear enough in one of the photos.',
  estimate_out_of_range: 'The result from the photos fell outside a usable range.',
  duplicate_pose_content: 'Two poses used the same photo, so this set was not scored. Retake each pose separately and the set will score.',
  segmentation_low_confidence: 'The outline was less clear than usual in one of the photos.',
  clothing_or_background_uncertain: 'Clothing or background made the outline less certain.',
  camera_tilted: 'The camera was tilted more than usual.',
  silhouette_implausible: 'The body outline could not be read reliably in one of the photos, so this set was not scored.',
};

// scanSetupStability issues are pose-prefixed (e.g. "front_lighting_changed");
// strip the pose and phrase the remainder as the "Confidence is lower this
// time because..." sentence family (results blueprint §2, §6).
const SETUP_ISSUE_PHRASES = {
  lighting_changed: 'the lighting changed between sets',
  framing_changed: 'the framing changed between sets',
  outline_confidence_changed: 'the outline was less clear in one of the sets',
  camera_angle_changed: 'the camera angle changed between sets',
  camera_distance_changed: 'the camera distance changed between sets',
  body_position_changed: 'your position in frame changed between sets',
  camera_height_changed: 'the camera height changed between sets',
  camera_facing_changed: 'the camera switched between the front and rear lens between sets',
};

function reasonCodesToLines(codes = []) {
  const seen = new Set();
  const lines = [];
  for (const code of codes || []) {
    const line = REASON_LINES[code];
    if (line && !seen.has(line)) { seen.add(line); lines.push(line); }
  }
  return lines;
}

function setupIssuesToLines(issues = []) {
  const seen = new Set();
  const lines = [];
  for (const issue of issues || []) {
    const suffix = String(issue).replace(/^(front|back|side)_/, '');
    const phrase = SETUP_ISSUE_PHRASES[suffix];
    if (!phrase) continue;
    const line = `Confidence is lower this time because ${phrase}.`;
    if (!seen.has(line)) { seen.add(line); lines.push(line); }
  }
  return lines;
}

function collectReasonCodes(scan) {
  return [
    ...(Array.isArray(scan?.abstentionReasons) ? scan.abstentionReasons : []),
    ...(Array.isArray(scan?.signals?.abstentionReasons) ? scan.signals.abstentionReasons : []),
  ];
}

function collectQualityWarnings(scan) {
  return [
    ...(Array.isArray(scan?.qualityWarnings) ? scan.qualityWarnings : []),
    ...(Array.isArray(scan?.signals?.qualityWarnings) ? scan.signals.qualityWarnings : []),
  ];
}

// The receipt shape from scoring-accuracy-and-validation-blueprint.md §9,
// rendered as one calm sentence (reusing the engine's own already-calm
// copySummary/deltaExplanation text, tested elsewhere) plus a "Why?"
// expansion built fresh here from reason/setup-finding codes. `previousScan`
// is optional; when supplied (the chronologically preceding scan), setup
// drift codes are available for the Why? lines.
export function buildScanReceipt(scan, { previousScan = null } = {}) {
  const assessment = progressScanAssessmentForDisplay(scan);
  const hasScore = assessment?.visualLeannessScore != null;
  const comparisonStatus = scan?.deltaExplanation?.comparisonStatus ?? null;
  const abstentionReasons = collectReasonCodes(scan);
  const qualityWarnings = collectQualityWarnings(scan);

  if (!hasScore) {
    return {
      outcome: 'withheld',
      sentence: scan?.copySummary
        || 'Progress photos saved. Volyume could not make a useful reading from them yet.',
      whyLines: reasonCodesToLines(abstentionReasons.length ? abstentionReasons : qualityWarnings),
    };
  }

  if (comparisonStatus === 'baseline') {
    return {
      outcome: 'baseline',
      sentence: 'Your starting set is saved. Take your next set the same way, at least a week from now, to see how you compare.',
      whyLines: [],
    };
  }

  if (comparisonStatus === 'not_comparable') {
    const setup = previousScan ? scanSetupStability(scan, previousScan) : null;
    return {
      outcome: 'not_comparable',
      // Fixed wording: a stored summary can carry a point delta (F-108).
      sentence: 'This photo set is saved, but the setup changed too much for a fair comparison.',
      whyLines: setup?.issues?.length ? setupIssuesToLines(setup.issues) : [],
    };
  }

  const tier = resolveConfidenceTier(scan);
  const downgraded = tier === 'low' || tier === 'not_enough' || assessment?.anchorEngaged === true;
  const setup = previousScan ? scanSetupStability(scan, previousScan) : null;
  const whyLines = [
    ...(setup?.issues?.length ? setupIssuesToLines(setup.issues) : []),
    ...reasonCodesToLines(qualityWarnings),
  ];

  // LOC-867 (F-116, "without repetition"): a scored set's four figures (score, band, change, confidence) are drawn beside
  // its receipt on every surface, and the stored `copySummary` for a scored set is those same four figures written out
  // ("Volyume Score 66/100. Lean band. Scan Confidence: High confidence. Progress Signal: ..."). So the receipt sentence
  // for a scored set carries only what the figures do not: what the measured comparison found, and the calibration
  // honesty line when the provisional anchor engaged. It can be empty, and a caller draws nothing then.
  // s4 (F-108): the stored comparison summary is no longer read. It spells out the point delta ("up 3 points") and a
  // weight change, both exact figures the owner asked to take off the photo surfaces; the change word carries the
  // comparison instead.
  const sentence = assessment?.anchorEngaged === true ? SCAN_CALIBRATION_NOTE : '';
  return {
    outcome: downgraded ? 'scored_downgraded' : 'scored',
    sentence,
    whyLines,
  };
}

// ── Recalibration note (results-ui-and-copy-blueprint.md §1) ───────────────
// normaliseStoredPhysiqueAssessment (progressScanAnalysis.js, wave 1) marks a
// version-migrated assessment with one of these two indexInputs flags; this
// reads that mark only, it never recomputes or alters the score.
export function isRecalibratedAssessment(assessment) {
  const inputs = assessment?.indexInputs;
  return !!(inputs && (
    inputs.displayScoreCalibratedFrom != null
    || inputs.displayScoreRecoveredFromStoredRawScore != null
  ));
}

export const RECALIBRATION_NOTE_TEXT = 'Photo readings were recalibrated in an update. Your photos are unchanged.';

// ── Before your first photos (register F-100, p9) ───────────────────────────
// The meaning text, shown BEFORE the first capture as the photo feature's own
// point-of-use disclosure, with its own agreement. It adds to the Article 9
// consent and never replaces or weakens it. It can be re-read at any time
// from the photo menu and from the info tip on Latest set.
export const MEANING_MOMENT_TITLE = 'Before your first photos';
export const MEANING_MOMENT_BODY = 'Volyume reads your own photos, with your height and weight, to show broad change between photo sets taken the same way. '
  + 'It gives no score and no body rating. It is not a body fat measurement, a medical assessment, or a comparison with anyone else. '
  + 'You can delete any photo set at any time.';
export const MEANING_MOMENT_BUTTON = 'Agree and continue';
export const MEANING_MOMENT_DECLINE = 'Not now';
export const MEANING_MOMENT_CLOSE = 'Close';
