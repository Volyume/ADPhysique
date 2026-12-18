/**
 * RELEASE AUDIT N3: exercise kinds. Bodyweight (reps only), weighted bodyweight, ASSISTED movements, unilateral
 * (per-side) work, per-hand dumbbells, duration.
 *
 * Approved rules cited:
 *  - algorithms.js "D107-2 load semantics (LOAD-SEMANTICS-SPEC)": per_hand = the entered weight is ONE of two
 *    implements, real load per rep is weight x 2; assisted = the entered weight is the ASSISTANCE, not load, so it is
 *    excluded from tonnage and from every estimated max, and LESS assistance is stronger; added_bodyweight = external
 *    addition only, counted as entered (bodyweight is deliberately not estimated, an ED-adjacent law).
 *  - algorithms.js detectPR assisted branch: records are lower assistance at no fewer reps, and more reps at the same
 *    assistance; heavier assistance is never progress.
 *  - exerciseHistory.js / D220 addendum 34: a reps-only or timed exercise needs its reps (seconds, for timed work).
 *  - unilateral.js D9: a per-side pair commits as ONE row whose reps are the LOWER side, "so a per-side set still
 *    counts as exactly one working set": volume is NOT doubled.
 *  - liftProgress.js header (D218): the volume lens counts load as the workout summary's "Total lifted" does
 *    (loadMultiplierFor), so one dumbbell lift cannot show two totals.
 */
import {
  detectPR, detectSetRecords, calculateTonnage, calculate1RM, isEstimatedMaxRow, loadMultiplierFor,
  summariseWorkoutSets, detectPlateau, detectProgressionConsistency,
} from '../../lib/algorithms';
import { buildExerciseHistory } from '../../lib/exerciseHistory';
import { buildExerciseMetricSeries } from '../../lib/liftProgress';
import { lowerSideReps } from '../../lib/unilateral';
import { loggedSetFields, editedSetFields } from '../../lib/loggedSetFields';

const DAY = 86400000;
const T0 = Date.UTC(2026, 9, 1, 10, 0);
const set = (id, ex, workoutId, weight, reps, at, extra = {}) => ({
  id, exerciseId: ex, workoutId, setType: 'straight', weight, actualReps: reps, createdAt: at, ...extra,
});

describe('N3 assisted movements: more assistance must never read as more strength', () => {
  const ASSIST = { id: 'ap', exerciseType: 'weight_reps', loadSemantics: 'assisted' };
  const bar = [set('h1', 'ap', 'w0', 40, 8, T0 - 7 * DAY)];

  test('LESS assistance at no fewer reps is a record (least_assistance); never an estimated max', () => {
    // Hand: lowest assistance on record 40 (8 reps). 30 < 40 and 8 >= 8 -> least_assistance. No Epley on assistance.
    const prs = detectPR(set('n', 'ap', 'w1', 30, 8, T0), bar, ASSIST);
    expect(prs.map((p) => p.type)).toEqual(['least_assistance']);
    expect(prs[0].value).toBe(30);
    expect(prs[0].previousValue).toBe(40);
  });

  test('MORE assistance is never a record, even with more reps (50 x 12 against 40 x 8)', () => {
    // Hand: 50 < 40 is false so no least_assistance; reps-at-weight needs a prior set at 50, none -> no record.
    expect(detectPR(set('n', 'ap', 'w1', 50, 12, T0), bar, ASSIST)).toEqual([]);
    // The logger's own call (celebratedOnly) is quiet as well.
    expect(detectSetRecords(set('n', 'ap', 'w1', 50, 12, T0), bar, ASSIST, 'kg', { celebratedOnly: true })).toEqual([]);
  });

  test('more reps at the SAME assistance is a record (most reps at weight), not a strength gain from help', () => {
    const prs = detectPR(set('n', 'ap', 'w1', 40, 10, T0), bar, ASSIST);
    expect(prs.map((p) => p.type)).toEqual(['most_reps_at_weight']);
  });

  test('no estimated max exists for assistance: the row gate, the series and the tonnage all refuse it', () => {
    const s = set('n', 'ap', 'w1', 30, 8, T0);
    expect(isEstimatedMaxRow(s, 'weight_reps', 'assisted')).toBe(false);
    // Hand: assisted multiplier is 0 -> tonnage 30 * 8 * 0 = 0.
    expect(loadMultiplierFor('assisted')).toBe(0);
    expect(calculateTonnage([s], null, { ap: 'assisted' })).toBe(0);
    const series = buildExerciseMetricSeries([s, set('m', 'ap', 'w2', 40, 8, T0 + DAY)], null, { ap: 'assisted' }).get('ap');
    expect(series.e1rm).toEqual([]);
    expect(series.volume).toEqual([0, 0]);
  });

  test('Exercise history records on an assistance machine lead with LEAST assistance', () => {
    const sets = [set('a', 'ap', 'w1', 40, 8, T0), set('b', 'ap', 'w2', 30, 8, T0 + DAY), set('c', 'ap', 'w3', 50, 6, T0 + 2 * DAY)];
    const h = buildExerciseHistory({ sets, now: T0 + 3 * DAY, loadSemantics: 'assisted' });
    expect(h.records.lifetime.leastAssistance.weight).toBe(30);
    expect(h.records.lifetime.bestEstimatedMax).toBeUndefined();
    expect(h.bests.heaviest.weight).toBe(30);
  });

  // RELEASE AUDIT FINDING N-04 (repaired: pickBestOfSession takes the assisted ordering)
  // buildExerciseHistory picks each session's "best set" with pickBestOfSession, which prefers the HIGHEST weight
  // and ignores loadSemantics. On an assistance machine the "best" set of a session is therefore the one with the MOST
  // help. The history row says "best 50 kg x 6" (HistoryBody) and the logger's header strip shows the same. The session
  // here: 40 x 8, 30 x 8, 50 x 6; by D107-2 the best set is 30 x 8 (least assistance).
  test('FINDING N-04: the best set of an assisted session is the one with the LEAST assistance', () => {
    const sets = [
      set('a', 'ap', 'w1', 40, 8, T0), set('b', 'ap', 'w1', 30, 8, T0 + 1000), set('c', 'ap', 'w1', 50, 6, T0 + 2000),
    ];
    const h = buildExerciseHistory({ sets, now: T0 + DAY, loadSemantics: 'assisted' });
    const best = h.history[0].sets.find((s) => s.isBest);
    expect(best.weight).toBe(30);
  });

  // RELEASE AUDIT FINDING N-05 (repaired: detectPlateau and detectProgressionConsistency take loadSemantics)
  // detectPlateau / detectProgressionConsistency (the Home plateau banner, the Exercise screen's plateau card and the
  // exercise-intent progression read) take raw sets with no load semantics. On an assistance machine a lifter who
  // improves every session by taking LESS help (40, 36, 32, 28 kg at 8 reps) has a falling "weight" and a falling
  // estimate, which the detector reads as no progress, so a strengthening lifter can be told they have plateaued.
  // Hand: four sessions, newest first, session average assistance 28, 32, 36, 40 -> each older session is heavier, so a
  // correct assisted reading sees an improvement at every step and no plateau.
  test('FINDING N-05: an improving assisted lifter (less help each session) is not told they have plateaued', () => {
    const sessions = [28, 32, 36, 40].map((w, i) => [
      set(`s${i}a`, 'ap', `w${i}`, w, 8, T0 - i * 7 * DAY), set(`s${i}b`, 'ap', `w${i}`, w, 8, T0 - i * 7 * DAY + 1),
    ]);
    const result = detectPlateau(sessions, 6, 12, { loadSemantics: 'assisted' });
    expect(result.plateau).toBe(false);
    expect(detectProgressionConsistency(sessions, { loadSemantics: 'assisted' }).status).toBe('progressing');
    // The opposite direction (MORE help each session) with the same sets is a real stall and is still seen.
    expect(detectPlateau([...sessions].reverse(), 6, 12, { loadSemantics: 'assisted' }).consecutiveStalls).toBeGreaterThanOrEqual(2);
  });
});

describe('N3 bodyweight, weighted bodyweight, reps-only and duration', () => {
  test('reps-only (bodyweight) has no weight, so no estimated max or heaviest record: detectPR is silent', () => {
    // Hand: weight 0 -> the detector returns [] before any comparison.
    expect(detectPR({ weight: 0, actualReps: 20, exerciseId: 'pu' }, [{ weight: 0, actualReps: 15 }], { loadSemantics: 'total' })).toEqual([]);
  });

  test('reps-only records are most reps in a set and in a session', () => {
    const sets = [
      set('a', 'pu', 'w1', 0, 8, T0), set('b', 'pu', 'w1', 0, 12, T0 + 1),
      set('c', 'pu', 'w2', 0, 10, T0 + DAY), set('d', 'pu', 'w2', 0, 9, T0 + DAY + 1),
    ];
    const h = buildExerciseHistory({ sets, now: T0 + 2 * DAY, kind: 'reps_only' });
    // Hand: sets 8, 12, 10, 9 -> most in a set 12. Session w1 = 8 + 12 = 20, session w2 = 10 + 9 = 19 -> 20.
    expect(h.records.lifetime.mostReps.reps).toBe(12);
    expect(h.records.lifetime.bestSessionReps.value).toBe(20);
  });

  test('duration records are the longest set and longest session in seconds, and never tonnage', () => {
    const sets = [
      set('a', 'pl', 'w1', 0, 30, T0), set('b', 'pl', 'w1', 0, 45, T0 + 1), set('c', 'pl', 'w2', 0, 40, T0 + DAY),
    ];
    const h = buildExerciseHistory({ sets, now: T0 + 2 * DAY, kind: 'duration' });
    // Hand: longest set 45 s; session w1 = 30 + 45 = 75 s, w2 = 40 s -> longest session 75.
    expect(h.records.lifetime.longestSet.reps).toBe(45);
    expect(h.records.lifetime.longestSession.value).toBe(75);
    // A timed set that stored seconds in reps and metres/kg in weight must not become kilograms lifted.
    expect(calculateTonnage([set('x', 'pl', 'w', 20, 60, T0)], { pl: 'duration' })).toBe(0);
  });

  test('weighted bodyweight counts the ADDED load only: 10 kg x 8 = 80 (bodyweight deliberately not estimated)', () => {
    // Hand: tonnage 10 * 8 * 1 = 80. The estimate is on the added 10 kg alone.
    const s = set('a', 'dip', 'w1', 10, 8, T0);
    expect(calculateTonnage([s], { dip: 'weighted_bodyweight' }, { dip: 'added_bodyweight' })).toBe(80);
    expect(isEstimatedMaxRow(s, 'weighted_bodyweight', 'added_bodyweight')).toBe(true);
  });
});

describe('N3 per-hand and per-side volume, consistently', () => {
  test('per-hand dumbbell: 20 kg x 10 reps x 3 sets counts 1200 in tonnage and on the Lift Progress volume lens', () => {
    const sets = [1, 2, 3].map((n) => set(`d${n}`, 'db', 'w1', 20, 10, T0 + n));
    // Hand: each set 20 * 10 = 200 per implement, x 2 implements = 400; three sets = 1200.
    expect(calculateTonnage(sets, null, { db: 'per_hand' })).toBe(1200);
    expect(buildExerciseMetricSeries(sets, null, { db: 'per_hand' }).get('db').volume).toEqual([1200]);
    expect(summariseWorkoutSets(sets, { loadSemanticsById: { db: 'per_hand' } }).tonnage).toBe(1200);
  });

  // RELEASE AUDIT FINDING N-06 (repaired: history volume uses loadMultiplierFor)
  // Exercise history (the History tab's per-session volume and its "% vs prior" change, and the best-session-volume
  // record) multiplies weight x reps only; it has no per-hand factor. The same dumbbell session reads 1200 on the
  // workout summary and the Lift Progress chart but 600 in Exercise history. Hand: 20 * 10 * 3 = 600 per implement;
  // by the load-semantics spec the real load is x 2 = 1200.
  test('FINDING N-06: Exercise history volume for a per-hand exercise matches the summary (1200)', () => {
    const sets = [1, 2, 3].map((n) => set(`d${n}`, 'db', 'w1', 20, 10, T0 + n));
    const h = buildExerciseHistory({ sets, now: T0 + DAY, loadSemantics: 'per_hand' });
    expect(h.history[0].volume).toBe(1200);
    expect(h.records.lifetime.bestSessionVolume.value).toBe(1200);
  });

  test('unilateral: the engine sees the LOWER side, one working set, volume not doubled', () => {
    // Hand: left 10, right 9 -> stored reps 9. Tonnage 20 * 9 = 180 (not 20 * 19 = 380, not 20 * 18 * 2 = 360).
    expect(lowerSideReps(10, 9)).toBe(9);
    const s = set('u', 'ss', 'w1', 20, lowerSideReps(10, 9), T0, { leftReps: 10, rightReps: 9 });
    expect(calculateTonnage([s])).toBe(180);
    expect(summariseWorkoutSets([s]).workingSetCount).toBe(1);
    // One side only: falls back to that side; neither: 0.
    expect(lowerSideReps(10, null)).toBe(10);
    expect(lowerSideReps(null, null)).toBe(0);
  });

  test('unilateral per-side columns stay consistent with actual_reps through a log and an edit', () => {
    // Hand: logging with sideReps 9 writes both columns as 9; an edit to 8 moves both to 8 (LOC-860 F-171).
    expect(loggedSetFields({ sideReps: 9 })).toMatchObject({ leftReps: 9, rightReps: 9 });
    expect(editedSetFields({ set: { leftReps: 9, rightReps: 9 }, weight: 20, actualReps: 8 })).toMatchObject({ leftReps: 8, rightReps: 8, actualReps: 8 });
    // A set with no sides never gains any.
    expect(editedSetFields({ set: { leftReps: null, rightReps: null }, weight: 20, actualReps: 8 })).toEqual({ weight: 20, actualReps: 8 });
  });

  test('calculate1RM reference points used above: 1 rep returns the weight itself', () => {
    expect(calculate1RM(140, 1)).toBe(140);
  });
});
