/**
 * RELEASE AUDIT N2: what counts. One exercise, three candidate sets:
 *   - a warm-up of 140 kg x 1 (HEAVIER than the working set);
 *   - one valid logged working set, 100 kg x 10;
 *   - a heavier set (150 kg x 5) typed into the logger but never ticked.
 *
 * Approved rules cited:
 *  - ActiveWorkoutScreen C5-P15-01 (D96): a warm-up is never a record attempt, nor part of the bar.
 *  - pastWorkoutPRs.js header: warm-up never a record; the first set ever beats nothing; one record per exercise.
 *  - algorithms.js isE1rmEligibleRow / isEstimatedMaxRow (C10D, D218 F-12): warm-ups, myo-reps, rest-pause and
 *    ballistic rows feed no estimated max or record.
 *  - algorithms.js isHardSet / calculateWeeklyVolume: a warm-up never counts toward volume or set counts.
 *  - exerciseHistory.js header: "Warm-ups are left out of everything."
 *  - detectPR: a record needs a strict improvement (best1RM * 1.001, heaviest strictly greater, reps strictly more),
 *    so a tie is not a record (pinned by detectPR.tie.test.js).
 *
 * An unticked set is not a row: workout_sets is written only by createWorkoutSet, which the logger calls from one
 * place (the tick handler). Nothing reads the typed-in entry, so it cannot feed any figure.
 *
 * e1RM by hand (calculate1RM): reps 1 returns the weight; 2 to 10 reps blend 0.6 Epley + 0.4 Brzycki; above 10 reps
 * Epley alone; the rep count is clamped at 20.
 *   100 x 10: Epley 100 * (1 + 10/30) = 133.3333; Brzycki 100 / (1.0278 - 0.278) = 133.3689;
 *             blend = 0.6 * 133.3333 + 0.4 * 133.3689 = 80 + 53.3476 = 133.3476.
 *    90 x 10: Epley 120; Brzycki 90 / 0.7498 = 120.0320; blend = 72 + 48.0128 = 120.0128.
 */
const fs = require('fs');
const path = require('path');
import {
  detectPR, detectSetRecords, calculate1RM, calculateTonnage, calculateWeeklyVolume, summariseWorkoutSets, sessionBestE1rm,
} from '../../lib/algorithms';
import { pastWorkoutPRs } from '../../lib/pastWorkoutPRs';
import { buildExerciseHistory } from '../../lib/exerciseHistory';
import { buildExerciseMetricSeries } from '../../lib/liftProgress';
import { buildSessionReport, finishCountLine } from '../../lib/sessionReport';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');

const BENCH = { id: 'bench', name: 'Bench Press', exerciseType: 'weight_reps', loadSemantics: 'total', primaryMuscle: 'chest', secondaryMuscles: [] };
const DAY = 86400000;
const T0 = Date.UTC(2026, 9, 1, 10, 0);

const row = (id, workoutId, setType, weight, reps, at, extra = {}) => ({
  id, workoutId, exerciseId: 'bench', setType, weight, actualReps: reps, createdAt: at, ...extra,
});
const prior = [row('p1', 'wPrior', 'straight', 90, 10, T0 - 7 * DAY)];
// Today's stored rows: warm-up 140 x 1 then the one ticked working set 100 x 10. The unticked 150 x 5 has no row.
const todayRows = [
  row('t1', 'wToday', 'warmup', 140, 1, T0, { setNumber: 1 }),
  row('t2', 'wToday', 'straight', 100, 10, T0 + 60000, { setNumber: 2 }),
];

describe('N2 the unticked set is not a stored row', () => {
  test('createWorkoutSet is called from exactly one place in the logger (the tick handler)', () => {
    const src = read('src/screens/ActiveWorkoutScreen.js');
    expect((src.match(/createWorkoutSet\(/g) || []).length).toBe(1);
    expect(src).toMatch(/const savedSet = await createWorkoutSet\(/);
  });
});

describe('N2 (a) personal records', () => {
  test('a warm-up never records, even against an empty bar', () => {
    expect(detectPR(todayRows[0], prior, BENCH)).toEqual([]);
  });

  test('the working set is judged against working sets only: one record, at 100 x 10, none at 140', () => {
    const found = pastWorkoutPRs({
      sets: todayRows, priorSetsByExercise: { bench: prior }, exerciseById: { bench: BENCH },
    });
    // Hand: bar = 90 x 10 only (warm-up filtered). new e1RM 133.3476 > 120.0128 * 1.001 = 120.1329 -> 1rm_estimate;
    // 100 > 90 heaviest with 10 >= 10 reps -> heaviest_weight; the collapse keeps the top-ranked one (1rm_estimate).
    expect(found).toHaveLength(1);
    expect(found[0].type).toBe('1rm_estimate');
    expect(found[0].weight).toBe(100);
    expect(found[0].reps).toBe(10);
    expect(found[0].value).toBeCloseTo(133.3476, 2);
    // The warm-up (140) as the heaviest weight would have made 100 no "heaviest" at all; it did not.
  });

  test('the warm-up is not in the bar: first working set on record is NOT a record when only a warm-up exists', () => {
    // Hand: with no prior working set the bar is empty after the warm-up filter, so nothing beats nothing.
    const found = pastWorkoutPRs({ sets: todayRows, priorSetsByExercise: {}, exerciseById: { bench: BENCH } });
    expect(found).toEqual([]);
  });

  test('a TIE with the record (100 x 10 against 100 x 10) is not a new record', () => {
    const tie = row('x', 'wTie', 'straight', 100, 10, T0 + DAY);
    const bar = [row('b', 'wOld', 'straight', 100, 10, T0 - DAY)];
    // Hand: e1RM equal, so not > 1.001x; heaviest 100 is not > 100; reps 10 not > 10 at 100.
    expect(detectPR(tie, bar, BENCH)).toEqual([]);
    expect(detectSetRecords(tie, bar, BENCH, 'kg', { celebratedOnly: true })).toEqual([]);
  });

  test('one more rep at the same weight IS a record (most reps at weight)', () => {
    const more = row('x', 'wMore', 'straight', 100, 11, T0 + DAY);
    const bar = [row('b', 'wOld', 'straight', 100, 10, T0 - DAY)];
    const prs = detectPR(more, bar, BENCH);
    expect(prs.map((p) => p.type)).toContain('most_reps_at_weight');
    expect(prs.find((p) => p.type === 'most_reps_at_weight').value).toBe(11);
  });

  test('a set under the 0.1 per cent margin is not an estimated-max record', () => {
    // Hand: bar 100 x 1 (e1RM 100). New 100.05 x 1: 100.05 < 100 * 1.001 = 100.1 -> no 1rm_estimate.
    const near = row('x', 'w2', 'straight', 100.05, 1, T0 + DAY);
    const prs = detectPR(near, [row('b', 'w1', 'straight', 100, 1, T0 - DAY)], BENCH);
    expect(prs.find((p) => p.type === '1rm_estimate')).toBeUndefined();
  });

  test('reps outside the prescribed range: 111 x 24 beats 100 x 12 on the clamped Epley estimate (RULE UNCLEAR)', () => {
    // CHARACTERISATION, not a verdict. calculate1RM clamps reps at 20 (A2-040) and uses Epley alone above 10 reps
    // (C10L); its own comment says high-rep fidelity "is a separate founder question". detectPR ignores the
    // prescribed rep range entirely. Options for the owner: (1) keep as is, any rep count earns a record;
    // (2) only sets inside the prescribed range (or up to N reps) can set an estimated max; (3) show such a record
    // with a "high-rep estimate" note. No approved rule chooses between them.
    // Hand: 111 x 24 -> r = 20, Epley 111 * (1 + 20/30) = 185.0. Prior 100 x 12 -> 100 * (1 + 12/30) = 140.0.
    expect(calculate1RM(111, 24)).toBeCloseTo(185.0, 6);
    expect(calculate1RM(100, 12)).toBeCloseTo(140.0, 6);
    const high = row('x', 'w2', 'straight', 111, 24, T0 + DAY);
    const prs = detectPR(high, [row('b', 'w1', 'straight', 100, 12, T0 - DAY)], BENCH);
    expect(prs.map((p) => p.type)).toContain('1rm_estimate');
    // And 24 reps is no different from 20 reps for the estimate: 111 x 20 -> 185.0 as well.
    expect(calculate1RM(111, 20)).toBeCloseTo(185.0, 6);
  });
});

describe('N2 (b) volume and set counts', () => {
  const map = { bench: BENCH };

  test('weekly muscle volume counts the one working set, not the warm-up', () => {
    const vol = calculateWeeklyVolume(todayRows, map);
    // Hand: chest primary credit 1.0 per working set; warm-up skipped -> 1 set. Reps 10, tonnage 100 * 10 = 1000.
    expect(vol.chest.workingSets).toBe(1);
    expect(vol.chest.reps).toBe(10);
    expect(vol.chest.tonnage).toBe(1000);
  });

  test('session tonnage and working set count exclude the warm-up', () => {
    // Hand: tonnage = 100 * 10 = 1000 (140 * 1 = 140 not added); workingSetCount = 1; totalSets = 2 (warm-up included).
    const s = summariseWorkoutSets(todayRows);
    expect(s.tonnage).toBe(1000);
    expect(s.workingSetCount).toBe(1);
    expect(s.totalSets).toBe(2);
    expect(calculateTonnage(todayRows)).toBe(1000);
  });

  test('Exercise history: one working set, volume 1000, warm-up left out', () => {
    const h = buildExerciseHistory({ sets: todayRows, now: T0 + DAY });
    expect(h.history).toHaveLength(1);
    expect(h.history[0].workingSetCount).toBe(1);
    expect(h.history[0].volume).toBe(1000);
    expect(h.history[0].sets).toHaveLength(1);
  });

  test('Lift Progress volume series excludes the warm-up: 1000', () => {
    const series = buildExerciseMetricSeries(todayRows, null, null).get('bench');
    expect(series.volume).toEqual([1000]);
    expect(series.heaviest).toEqual([100]);
  });

  test('the session report separates "logged sets" (2, with warm-up) from working sets (1)', () => {
    const r = buildSessionReport(todayRows, null);
    expect(r.workingSetCount).toBe(1);
    expect(r.setCount).toBe(2);
  });

  // RELEASE AUDIT FINDING N-03
  // The finish prompt says "You have logged N sets across M exercises" from buildSessionReport().setCount, which
  // INCLUDES warm-ups, while the summary and the stored workouts.set_count use the working-set count. One warm-up
  // plus one working set reads "2 sets" at the prompt and "1 set" on the summary a moment later.
  test('FINDING N-03: the finish prompt says "2 sets" for one warm-up and two working sets (behaviour)', () => {
    const rows = [
      { exerciseId: 'bench', weight: 60, actualReps: 5, setType: 'warmup', createdAt: T0 },
      { exerciseId: 'bench', weight: 100, actualReps: 10, setType: 'straight', createdAt: T0 + 1 },
      { exerciseId: 'bench', weight: 100, actualReps: 9, setType: 'straight', createdAt: T0 + 2 },
    ];
    // Hand: working sets = 2 (the warm-up is not counted), 1 exercise.
    expect(finishCountLine(buildSessionReport(rows, null))).toBe('You have logged 2 sets across 1 exercise.');
    // One working set reads singular.
    expect(finishCountLine(buildSessionReport(rows.slice(0, 2), null))).toBe('You have logged 1 set across 1 exercise.');
  });

  test('N-03 follow-up: a warm-up-only workout is not "could not be counted"', () => {
    const warmOnly = [{ exerciseId: 'bench', weight: 60, actualReps: 5, setType: 'warmup', createdAt: T0 }];
    expect(finishCountLine(buildSessionReport(warmOnly, null))).toBe('You have logged warm-up sets only and no working sets yet.');
    expect(finishCountLine(buildSessionReport([], null))).toBe('The sets for this workout could not be counted just now.');
  });
});

describe('N2 (c) estimated 1RM', () => {
  test('the warm-up (e1RM 140) does not become the estimated max: best is 133.3476 from 100 x 10', () => {
    // Hand: warm-up 140 x 1 would give 140 (> 133.3476); the answer 133.3476 proves it was left out.
    expect(sessionBestE1rm(todayRows)).toBeCloseTo(133.3476, 3);
    const h = buildExerciseHistory({ sets: todayRows, now: T0 + DAY });
    expect(h.records.lifetime.bestEstimatedMax.value).toBe(133.3);
    expect(h.records.lifetime.heaviest.weight).toBe(100);
  });

  test('the e1RM series on Lift Progress ignores the warm-up', () => {
    const series = buildExerciseMetricSeries(todayRows, null, null).get('bench');
    expect(series.e1rm).toEqual([133.3]);
  });

  test('myo-rep and rest-pause rows (summed reps) feed no estimated max', () => {
    const myo = [row('m', 'w', 'myo_reps', 100, 30, T0), row('s', 'w', 'straight', 100, 5, T0 + 1)];
    // Hand: 100 x 5 = 0.6 * 116.6667 + 0.4 * 112.5113 = 70 + 45.0045 = 115.0045; the myo 30-rep row would give
    // 100 * (1 + 20/30) = 166.67 had it counted.
    expect(sessionBestE1rm(myo)).toBeCloseTo(115.0045, 3);
  });
});
