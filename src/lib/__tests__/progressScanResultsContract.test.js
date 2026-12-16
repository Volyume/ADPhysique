// Wave 3 (results-ui-and-copy-blueprint.md, governing; scoring-accuracy-and-
// validation-blueprint.md §5/§9). Pins the pure tier-rendered-contract and
// receipt-builder view-models against the REAL engine (progressScanAnalysis.js
// is imported transitively, never mocked): per-tier what a caller may show,
// the fixed confidence chip labels, the Low-tier reveal gate, and the receipt
// sentence + Why? lines built from reason/setup-finding codes.
import {
  buildScanReceipt,
  buildScoreTierContract,
  CONFIDENCE_CHIP_LABEL,
  confidenceChipLabel,
  confidenceTierWord,
  isRecalibratedAssessment,
  photoFiguresOffLine,
  resolveConfidenceTier,
  SCAN_CHANGE_SENTENCE,
  SCAN_CHANGE_WORD,
  scanChangeWord,
  scanDeltaChangeSentence,
} from '../progressScanResultsContract';
import { SCAN_CALIBRATION_NOTE } from '../progressScanAnalysis';

function assessment(overrides = {}) {
  return {
    visualLeannessScore: 74,
    leannessBandLabel: 'Defined',
    scanConfidenceTier: 'high',
    scanConfidenceLabel: 'High',
    progressSignalLabel: 'Slight positive trend',
    ...overrides,
  };
}

function scanWith(overrides = {}) {
  return {
    id: 'scan-1',
    analysisStatus: 'complete',
    signals: { physiqueAssessment: assessment(overrides.assessment) },
    ...overrides,
  };
}

describe('confidenceChipLabel / resolveConfidenceTier', () => {
  test('fixed chip label set matches the results blueprint §2 wording exactly', () => {
    expect(CONFIDENCE_CHIP_LABEL).toEqual({
      high: 'High confidence',
      moderate: 'Moderate confidence',
      low: 'Low confidence',
      not_enough: 'Not enough confidence',
    });
  });

  test('an unrecognised or missing tier resolves to not_enough (never rendered as a real tier)', () => {
    expect(resolveConfidenceTier(scanWith({ assessment: { scanConfidenceTier: 'unknown' } }))).toBe('not_enough');
    expect(resolveConfidenceTier(scanWith({ assessment: { scanConfidenceTier: undefined } }))).toBe('not_enough');
    expect(resolveConfidenceTier(scanWith({ assessment: { scanConfidenceTier: 'bogus' } }))).toBe('not_enough');
    expect(confidenceChipLabel('bogus')).toBe('Not enough confidence');
  });
});

// LOC-1217 (owner answer 11 Dec 2026, s3 and s4; register F-102, F-105 to F-108, F-110). These fail on the code before
// LOC-1217: the contract handed out "74/100", the band label "Defined" and a Low-tier reveal, and there was no change
// word or reason line at all.
describe('buildScoreTierContract: no number, no band, no reveal at any tier (F-105, F-106, F-108, F-110)', () => {
  test.each(['high', 'moderate', 'low', 'not_enough', 'nonsense'])('%s: nothing score-shaped is handed out', (tierIn) => {
    const c = buildScoreTierContract(scanWith({ assessment: { scanConfidenceTier: tierIn } }));
    expect(c.showScore).toBe(false);
    expect(c.showBand).toBe(false);
    expect(c.showTrendDirection).toBe(false);
    expect(c.showTrendSize).toBe(false);
    expect(c).not.toHaveProperty('scoreText');
    expect(c).not.toHaveProperty('bandLabel');
    expect(c).not.toHaveProperty('requiresRevealAffordance');
    expect(c).not.toHaveProperty('revealed');
    const text = JSON.stringify(c);
    expect(text).not.toMatch(/74|\/100|Defined|Show anyway|Volyume Score/);
  });

  test('the tier and its chip still render, and a reveal request is ignored', () => {
    const c = buildScoreTierContract(scanWith({ assessment: { scanConfidenceTier: 'low' } }), { revealed: true });
    expect(c.tier).toBe('low');
    expect(c.chipLabel).toBe('Low confidence');
    expect(c.tierWord).toBe('Low');
    expect(c.accessibilityLabel).toBe('Low confidence.');
    expect(c.showScore).toBe(false);
  });

  test('an unrecognised tier renders as Not enough, never as if it were real', () => {
    expect(buildScoreTierContract(scanWith({ assessment: { scanConfidenceTier: 'nonsense' } })).tier).toBe('not_enough');
  });

  test('suppression hides the chip too', () => {
    const c = buildScoreTierContract(scanWith({ assessment: { scanConfidenceTier: 'high' } }), { suppressed: true });
    expect(c.chipLabel).toBeNull();
    expect(c.tierWord).toBeNull();
    expect(c.accessibilityLabel).toBe('Photo figures are off.');
  });

  test('the module has no "N/100" formatter left to call (F-108)', () => {
    // eslint-disable-next-line global-require
    expect(require('../progressScanDisplay').formatVolyumeScore).toBeUndefined();
  });
});

describe('scanChangeWord: a change is named, never ranked or sized (F-107, F-108)', () => {
  const withSignal = (progressSignal, tier = 'high', comparisonStatus = 'comparable', extra = {}) => scanWith({
    assessment: { scanConfidenceTier: tier, progressSignal, progressSignalLabel: 'Slight drift' },
    deltaExplanation: { comparisonStatus, trendSummary: 'Visual progress change shows a drift to watch', summary: 'Volyume Score is down 3 points', ...extra },
  });

  test('a rise and a fall read the same, for every goal: "Change seen"', () => {
    for (const signal of ['clear_positive', 'slight_positive', 'slight_drift', 'clear_drift']) {
      expect(scanChangeWord(withSignal(signal))).toBe('Change seen');
    }
  });

  test('steady, baseline, setup change and low confidence each have their own calm word', () => {
    expect(scanChangeWord(withSignal('holding_steady'))).toBe('Looks steady');
    expect(scanChangeWord(withSignal('baseline', 'high', 'baseline'))).toBe('Starting set');
    expect(scanChangeWord(withSignal('slight_drift', 'high', 'not_comparable'))).toBe('Not compared');
    expect(scanChangeWord(withSignal('clear_drift', 'low'))).toBe('Not clear yet');
    expect(scanChangeWord(withSignal('inconclusive'))).toBe('Not clear yet');
    expect(scanChangeWord(scanWith({ assessment: { visualLeannessScore: null } }))).toBe('Not read');
  });

  test('a legacy set whose stored text says "Slight drift" and "down 3 points" never shows it', () => {
    const word = scanChangeWord(withSignal('slight_drift'));
    expect(Object.values(SCAN_CHANGE_WORD)).toContain(word);
    for (const w of Object.values(SCAN_CHANGE_WORD)) expect(w).not.toMatch(/drift|positive|lean|points|\d/i);
  });

  test('the pairwise sentence comes from codes, never the engine sentence with its point delta', () => {
    const delta = { comparisonStatus: 'comparable', pairConfidenceTier: 'high', progressSignal: 'clear_drift', summary: 'Volyume Score is down 6 points', trendSummary: 'drift to watch' };
    expect(scanDeltaChangeSentence(delta)).toBe(SCAN_CHANGE_SENTENCE.changed);
    expect(scanDeltaChangeSentence({ ...delta, pairConfidenceTier: 'low' })).toBe(SCAN_CHANGE_SENTENCE.unclear);
    expect(scanDeltaChangeSentence({ ...delta, progressSignal: 'holding_steady' })).toBe(SCAN_CHANGE_SENTENCE.steady);
    expect(scanDeltaChangeSentence({ comparisonStatus: 'not_comparable' })).toBe(SCAN_CHANGE_SENTENCE.not_compared);
    expect(scanDeltaChangeSentence(null)).toBeNull();
    for (const line of Object.values(SCAN_CHANGE_SENTENCE)) expect(line).not.toMatch(/drift|points|\d|leaner|softer/i);
  });
});

describe('photoFiguresOffLine: the withheld figures say why (F-102)', () => {
  test('calm mode uses the register wording verbatim', () => {
    expect(photoFiguresOffLine({ calm: true })).toBe('Scores are off while you have calmer mode on.');
  });

  test('a flag or a failed read gets the plain line, which names nothing more', () => {
    const line = photoFiguresOffLine({ calm: false });
    expect(line).toBe('Scores are off for now, to keep this space calm.');
    expect(line).not.toMatch(/eating|disorder|flag|Beat/i);
  });
});

describe('buildScanReceipt: one calm sentence + Why? lines per outcome', () => {
  test('withheld: uses the engine copySummary verbatim and turns abstention reasons into fix-tip lines', () => {
    const scan = {
      id: 'w1',
      analysisStatus: 'abstained',
      copySummary: 'No score this time. The back photo was too dark to read reliably. Your photos are saved.',
      abstentionReasons: ['too_dark', 'too_blurry'],
      signals: { physiqueAssessment: { visualLeannessScore: null } },
    };
    const receipt = buildScanReceipt(scan);
    expect(receipt.outcome).toBe('withheld');
    expect(receipt.sentence).toBe(scan.copySummary);
    expect(receipt.whyLines).toEqual([
      'One of the photos was too dark to read reliably. Even front light will fix this next time.',
      'One of the photos was too blurry to read reliably.',
    ]);
  });

  test('duplicate-pose-content withhold carries the exact safety-blueprint copy', () => {
    const scan = {
      id: 'w2',
      analysisStatus: 'abstained',
      copySummary: 'Two poses used the same photo, so this set was not scored. Retake each pose separately and the set will score.',
      abstentionReasons: ['duplicate_pose_content'],
      signals: { physiqueAssessment: { visualLeannessScore: null } },
    };
    const receipt = buildScanReceipt(scan);
    expect(receipt.whyLines).toEqual([
      'Two poses used the same photo, so this set was not scored. Retake each pose separately and the set will score.',
    ]);
  });

  test('scored: the sentence reads neither the stored figures nor the stored comparison (F-116, F-108)', () => {
    const { progressScanAssessmentCopy } = require('../progressScanAnalysis');
    // LOC-1217: the stored comparison summary spells out "up 3 points" and a weight change, so it is no longer read.
    const base = scanWith({ deltaExplanation: { comparisonStatus: 'comparable', summary: 'Volyume Score is up 3 points from the last comparable photo set. Weight for this photo set is down 0.8 kg.' } });
    const scan = { ...base, copySummary: progressScanAssessmentCopy(base.signals.physiqueAssessment) };
    expect(scan.copySummary).toMatch(/Volyume Score \d+\/100.*Scan Confidence:.*Progress Signal:/);
    const receipt = buildScanReceipt(scan);
    expect(receipt.outcome).toMatch(/^scored/);
    expect(receipt.sentence).toBe('');
    expect(receipt.sentence).not.toMatch(/Volyume Score|Scan Confidence|Progress Signal|\d+\/100|points|kg/);
  });

  test('scored with nothing the figures do not say: an empty sentence, and the calibration line when the anchor engaged', () => {
    const plain = buildScanReceipt({ ...scanWith({ deltaExplanation: { comparisonStatus: 'comparable' } }), copySummary: 'Volyume Score 70/100. Lean band.' });
    expect(plain.sentence).toBe('');
    const anchored = buildScanReceipt(scanWith({
      deltaExplanation: { comparisonStatus: 'comparable' },
      signals: { physiqueAssessment: { visualLeannessScore: 70, scanConfidenceTier: 'moderate', anchorEngaged: true } },
    }));
    expect(anchored.sentence).toBe(SCAN_CALIBRATION_NOTE);
  });

  test('every score contract carries the tier as one word for a cell already labelled Confidence', () => {
    expect(confidenceTierWord('high')).toBe('High');
    expect(confidenceTierWord('not_enough')).toBe('Not enough');
    expect(confidenceTierWord('nonsense')).toBe('Not enough');
    expect(buildScoreTierContract(scanWith({}), {}).tierWord).toBe('High');
    expect(buildScoreTierContract(scanWith({}), { suppressed: true }).tierWord).toBeNull();
  });

  test('baseline: exact blueprint copy, no Why? lines', () => {
    const scan = scanWith({ deltaExplanation: { comparisonStatus: 'baseline' } });
    const receipt = buildScanReceipt(scan);
    expect(receipt.outcome).toBe('baseline');
    expect(receipt.sentence).toBe('Your starting set is saved. Take your next set the same way, at least a week from now, to see how you compare.');
    expect(receipt.whyLines).toEqual([]);
  });

  test('not comparable: one fixed sentence (a stored one can carry a delta), Why? lines from setup drift codes', () => {
    const previousScan = { id: 'prev', assets: [{ pose: 'front', lightingScore: 0.8 }] };
    const scan = scanWith({
      deltaExplanation: { comparisonStatus: 'not_comparable', summary: 'Volyume Score is down 4 points.' },
      assets: [{ pose: 'front', lightingScore: 0.2 }],
    });
    const receipt = buildScanReceipt(scan, { previousScan });
    expect(receipt.outcome).toBe('not_comparable');
    expect(receipt.sentence).toBe('This photo set is saved, but the setup changed too much for a fair comparison.');
    expect(receipt.whyLines).toEqual(['Confidence is lower this time because the lighting changed between sets.']);
  });

  test('scored: High/Moderate tier with no downgrade reasons', () => {
    const scan = scanWith({ assessment: { scanConfidenceTier: 'moderate' }, deltaExplanation: { comparisonStatus: 'comparable' } });
    const receipt = buildScanReceipt(scan);
    expect(receipt.outcome).toBe('scored');
    expect(receipt.whyLines).toEqual([]);
  });

  test('scored_downgraded: Low tier or an engaged anchor produces the downgraded outcome', () => {
    const lowTier = scanWith({ assessment: { scanConfidenceTier: 'low' }, deltaExplanation: { comparisonStatus: 'comparable' } });
    expect(buildScanReceipt(lowTier).outcome).toBe('scored_downgraded');

    const anchorEngaged = scanWith({
      assessment: { scanConfidenceTier: 'moderate', anchorEngaged: true },
      deltaExplanation: { comparisonStatus: 'comparable' },
    });
    expect(buildScanReceipt(anchorEngaged).outcome).toBe('scored_downgraded');
  });

  test('scored_downgraded Why? lines surface quality warnings as calm condition-blaming sentences, never internal flag names', () => {
    const scan = scanWith({
      assessment: { scanConfidenceTier: 'low' },
      deltaExplanation: { comparisonStatus: 'comparable' },
      qualityWarnings: ['clothing_or_background_uncertain', 'camera_tilted'],
    });
    const receipt = buildScanReceipt(scan);
    expect(receipt.whyLines).toEqual([
      'Clothing or background made the outline less certain.',
      'The camera was tilted more than usual.',
    ]);
    expect(receipt.whyLines.join(' ')).not.toMatch(/female_overestimation_risk|darker_skin|very_muscular|large_body/);
  });
});

describe('isRecalibratedAssessment', () => {
  test('true only when the wave-1 migration flags are present', () => {
    expect(isRecalibratedAssessment({ indexInputs: { displayScoreCalibratedFrom: 'volyume_physique_scan_score_v1' } })).toBe(true);
    expect(isRecalibratedAssessment({ indexInputs: { displayScoreRecoveredFromStoredRawScore: 41 } })).toBe(true);
    expect(isRecalibratedAssessment({ indexInputs: {} })).toBe(false);
    expect(isRecalibratedAssessment(null)).toBe(false);
    expect(isRecalibratedAssessment({})).toBe(false);
  });
});
