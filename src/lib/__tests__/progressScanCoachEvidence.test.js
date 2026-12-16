/**
 * ProgressScanCoachEvidence v1 -- shape-pin + honesty guards (integration
 * blueprint §8, §9 test 9). Pins:
 *  1. the exact key set of the v1 interface;
 *  2. `affectsTargets` is a hard-coded `false` literal in source, never a
 *     variable or expression (so flipping it requires editing this test);
 *  3. `usedFor` can only ever be the single approved enum value in source;
 *  4. null/absent scan or note (suppressed, withheld, low-confidence, or no
 *     scan at all) produces null evidence -- never a half-filled object;
 *  5. the documented gaps (scanId, baselineScanId, captureQuality) stay
 *     honestly null rather than fabricated;
 *  6. trendOnly hiding carries through from the note into score/band.
 */
import fs from 'fs';
import path from 'path';
import {
  buildProgressScanCoachEvidence,
  PROGRESS_SCAN_COACH_EVIDENCE_USED_FOR_VALUES,
} from '../progressScanCoachEvidence';
import { resolveProgressScanCoachNote } from '../progressScanCoachResolver';
import { comparableChainCount } from '../progressScanChain';

const DAY = 86400000;
const base = Date.UTC(2026, 0, 1);

// A REAL chain of scans (through the real producer, comparableChainCount),
// shaped to satisfy the real scanComparability gate -- not a hand-typed
// trendWindow.count. S7-2a (progress-tab audit second pass, 2026-09-25,
// register D200 item 7): scan.comparableCount used to be
// scanComparability's own per-pair POSE count (always 2 or 0), never a
// running count of comparable SCANS.
function chainScan(id, day) {
  return {
    id,
    status: 'complete',
    requiredPosesComplete: true,
    capturedAt: base + day * DAY,
    analysisStatus: 'complete',
    qualityLabel: 'good',
    signals: {
      physiqueAssessment: { visualLeannessScore: 66, scanConfidenceTier: 'moderate' },
    },
    assets: [
      { pose: 'front', lightingScore: 0.7, framingScore: 0.88, segmentationConfidence: 0.9, cameraTiltDegrees: 0 },
      { pose: 'back', lightingScore: 0.7, framingScore: 0.88, segmentationConfidence: 0.9, cameraTiltDegrees: 0 },
    ],
  };
}

const SOURCE = fs.readFileSync(path.resolve(__dirname, '../progressScanCoachEvidence.js'), 'utf8');

const baseScan = {
  source: 'photo_scan',
  confidence: 'moderate',
  capturedAt: 1720000000000,
  visualLeannessScore: 66,
  leannessBand: 'lean',
  leannessBandLabel: 'Lean',
  trendDirection: 'down',
  trendMagnitudePctPoints: 3.2,
  comparisonStatus: 'comparable',
  comparableCount: 3,
  limitations: [
    'photo_scan_visual_context_only',
    'not_body_fat_estimate',
    'not_dexa_equivalent',
    'not_target_setting_input',
    'never_authoritative_for_safety_floors',
    'large_body',
  ],
};

describe('ProgressScanCoachEvidence v1 shape', () => {
  test('null scan or null note produces null evidence (never half-filled)', () => {
    const note = resolveProgressScanCoachNote({ scan: baseScan });
    expect(buildProgressScanCoachEvidence({ scan: null, note })).toBeNull();
    expect(buildProgressScanCoachEvidence({ scan: baseScan, note: null })).toBeNull();
    expect(buildProgressScanCoachEvidence({})).toBeNull();
  });

  test('a suppressed/withheld/low-confidence scan (null note upstream) produces null evidence', () => {
    const suppressedNote = resolveProgressScanCoachNote({ scan: baseScan, suppressed: true });
    const lowConfNote = resolveProgressScanCoachNote({ scan: { ...baseScan, confidence: 'not_enough' } });
    expect(suppressedNote).toBeNull();
    expect(lowConfNote).toBeNull();
    expect(buildProgressScanCoachEvidence({ scan: baseScan, note: suppressedNote })).toBeNull();
    expect(buildProgressScanCoachEvidence({ scan: baseScan, note: lowConfNote })).toBeNull();
  });

  test('exact key set of the v1 interface (blueprint §8)', () => {
    const note = resolveProgressScanCoachNote({ scan: baseScan });
    const evidence = buildProgressScanCoachEvidence({ scan: baseScan, note });
    expect(Object.keys(evidence).sort()).toEqual([
      'affectsTargets',
      'band',
      'baselineScanId',
      'captureQuality',
      'capturedAt',
      'confidenceTier',
      'scanId',
      'score',
      'setupFindings',
      'source',
      'trendWindow',
      'usedFor',
      'validityStatus',
      'withholdReasons',
    ].sort());
    expect(Object.keys(evidence.captureQuality).sort()).toEqual([
      'blur', 'framing', 'lighting', 'pose', 'segmentation', 'tiltDegrees',
    ].sort());
    expect(Object.keys(evidence.trendWindow).sort()).toEqual([
      'comparableOnly', 'count', 'direction', 'magnitudePoints', 'spanDays',
    ].sort());
  });

  test('populates what the resolver already has; never fabricates the documented gaps', () => {
    const note = resolveProgressScanCoachNote({ scan: baseScan });
    const evidence = buildProgressScanCoachEvidence({ scan: baseScan, note });
    expect(evidence).toMatchObject({
      source: 'photo_scan',
      capturedAt: baseScan.capturedAt,
      // LOC-1217 (s4, F-105): the resolver never carries the band, so neither does the evidence, nor the score.
      score: null,
      band: null,
      confidenceTier: 'moderate',
      validityStatus: 'scored',
      withholdReasons: [],
      usedFor: 'visual_trend_context_only',
      affectsTargets: false,
      trendWindow: {
        count: 3,
        spanDays: null,
        direction: 'down',
        magnitudePoints: 3.2,
        comparableOnly: true,
      },
    });
    // Documented gaps: honestly null, not invented.
    expect(evidence.scanId).toBeNull();
    expect(evidence.baselineScanId).toBeNull();
    expect(evidence.captureQuality).toEqual({
      lighting: null, blur: null, framing: null, pose: null, segmentation: null, tiltDegrees: null,
    });
    // Bias-flag-style setup findings survive; the five static safety
    // disclaimers coachSummaryFromScan always prepends do not.
    expect(evidence.setupFindings).toEqual(['large_body']);
  });

  // S7-2a: a REAL chain of scans through the real producer (comparableChainCount),
  // not a hand-fabricated trendWindow.count -- proving the count this evidence
  // carries is reachable from an actual scan history, exactly as
  // progressScanStore.getProgressScanCoachSummary now computes it.
  test('trendWindow.count reflects a real chain of comparable scans, not scanComparability\'s own per-pair pose count', () => {
    const chain = [chainScan('c0', 1), chainScan('c1', 9), chainScan('c2', 17), chainScan('c3', 25)];
    const realCount = comparableChainCount(chain);
    expect(realCount).toBe(3); // c1/c2/c3 each comparable to their predecessor
    const scanWithRealCount = { ...baseScan, comparableCount: realCount };
    const note = resolveProgressScanCoachNote({ scan: scanWithRealCount });
    const evidence = buildProgressScanCoachEvidence({ scan: scanWithRealCount, note });
    expect(evidence.trendWindow.count).toBe(3);
    // Never scanComparability's own per-pair pose count (REQUIRED_SCAN_POSES.length = 2).
    expect(evidence.trendWindow.count).not.toBe(2);
  });

  test('trendOnly hiding on the note carries through to score/band', () => {
    const trendOnlyNote = resolveProgressScanCoachNote({ scan: baseScan, trendOnly: true });
    const evidence = buildProgressScanCoachEvidence({ scan: baseScan, note: trendOnlyNote });
    expect(evidence.score).toBeNull();
    expect(evidence.band).toBeNull();
  });

  test('not-comparable and baseline scans resolve validityStatus without ever claiming "scored"', () => {
    const notComparableScan = { ...baseScan, comparisonStatus: 'not_comparable' };
    const baselineScan = { ...baseScan, comparisonStatus: 'baseline' };
    const notComparableEvidence = buildProgressScanCoachEvidence({
      scan: notComparableScan,
      note: resolveProgressScanCoachNote({ scan: notComparableScan }),
    });
    const baselineEvidence = buildProgressScanCoachEvidence({
      scan: baselineScan,
      note: resolveProgressScanCoachNote({ scan: baselineScan }),
    });
    expect(notComparableEvidence.validityStatus).toBe('not_comparable');
    expect(baselineEvidence.validityStatus).toBe('baseline');
  });
});

describe('ProgressScanCoachEvidence v1 interface honesty (source guard)', () => {
  test('affectsTargets is a hard-coded false literal, never a variable', () => {
    expect(SOURCE).toMatch(/affectsTargets:\s*false,/);
    expect(SOURCE).not.toMatch(/affectsTargets:\s*(?!false,)[a-zA-Z]/);
  });

  test('usedFor enum is pinned to EXACTLY the two founder-approved values', () => {
    // Widened 2026-07-09 (coach/check-in evidence integration) to add
    // 'progress_assessment_context' for the v2 evidence packet
    // (progressScanCheckInEvidence.js). Loudly pinned: this must be exactly
    // these two values, in this order, never silently grown further.
    expect(PROGRESS_SCAN_COACH_EVIDENCE_USED_FOR_VALUES).toEqual([
      'visual_trend_context_only',
      'progress_assessment_context',
    ]);
    // v1's own source, however, is UNCHANGED: the only literal it ever
    // assigns to usedFor is the original approved value (as a fallback) or a
    // pass-through of the resolver's own `note.usedFor`, which is itself
    // pinned to that same single value
    // (progressScanCoachResolver.test.js / progressScanCoachIsolation.guard.test.js).
    // v1 never produces 'progress_assessment_context' -- only the v2 packet
    // builder sets that literal, and it does so independently (source-guarded
    // to import nothing from this module).
    const usedForAssignments = [...SOURCE.matchAll(/usedFor:\s*([^\n,]+)/g)].map((m) => m[1].trim());
    for (const assignment of usedForAssignments) {
      expect(assignment).toMatch(/note\.usedFor \?\? 'visual_trend_context_only'/);
    }
  });

  test('affectsTargets:false pins are unchanged by the enum widening', () => {
    // Re-asserts the existing pins from the "affectsTargets is a hard-coded
    // false literal" test above are still true after the enum change --
    // nothing about the widening touched affectsTargets.
    expect(SOURCE).toMatch(/affectsTargets:\s*false,/);
    expect(SOURCE).not.toMatch(/affectsTargets:\s*(?!false,)[a-zA-Z]/);
  });
});
