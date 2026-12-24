/** Engine review 2026-12-24, training maths: 3.2, 3.11, 3.12, 3.13, 3.14, 3.15, 3.16. */
import {
  detectPlateau, detectPR, computeAdaptiveLandmarks, runAdaptiveEngine, generateDeloadPrescription,
  buildLast4WeekDeloadBuckets, shouldDeload, VOLUME_LANDMARKS,
} from '../algorithms';

const DAY = 86400000;
const NOW = Date.UTC(2026, 5, 22, 12, 0, 0);
/** Newest-first weekly sessions of one set each, from [weight, reps] pairs. */
const sessions = (pairs) => pairs.map(([weight, reps], i) => [{ weight, actualReps: reps, setType: 'straight', createdAt: NOW - i * 7 * DAY }]);

describe('3.2 the plateau run ends at the newest session', () => {
  test('a personal best today is not a plateau', () => {
    expect(detectPlateau(sessions([[110, 10], [100, 10], [100, 10], [100, 10]])).plateau).toBe(false);
  });
  test('three flat sessions now are one, whatever came before', () => {
    expect(detectPlateau(sessions([[100, 10], [100, 10], [100, 10], [90, 10]]))).toMatchObject({ plateau: true, consecutiveStalls: 2, sessions: 3 });
  });
  test('assisted: less help today is not a plateau, three flat sessions are', () => {
    const o = { loadSemantics: 'assisted' };
    expect(detectPlateau(sessions([[20, 8], [30, 8], [30, 8], [30, 8]]), 6, 12, o).plateau).toBe(false);
    expect(detectPlateau(sessions([[30, 8], [30, 8], [30, 8], [40, 8]]), 6, 12, o).plateau).toBe(true);
  });
});

describe('3.11 more reps past the estimate clamp are progress', () => {
  test('50 kg for 20, 22, 25, 30 is not a plateau; the same reps are', () => {
    expect(detectPlateau(sessions([[50, 30], [50, 25], [50, 22], [50, 20]])).plateau).toBe(false);
    expect(detectPlateau(sessions([[50, 25], [50, 25], [50, 25], [50, 25]])).plateau).toBe(true);
  });
  test('a lighter weight for more reps is still no progress', () => {
    expect(detectPlateau(sessions([[45, 30], [50, 25], [50, 25], [50, 25]])).plateau).toBe(true);
  });
});

describe('3.12 adapted limits stay in order', () => {
  test('minimum <= target <= maximum for every muscle and signal', () => {
    for (const muscle of Object.keys(VOLUME_LANDMARKS)) {
      for (const weeklyVolume of [0, 2, 6, 12, 20, 24, 40]) {
        for (const signal of [
          { pumpScore: 5, sorenessScore: 1, performanceTrend: 1, prFrequency: 2 },
          { pumpScore: 5, sorenessScore: 2 },
          { pumpScore: 2, sorenessScore: 5, jointDiscomfort: 3, performanceTrend: -1, missedReps: 3 },
        ]) {
          const out = computeAdaptiveLandmarks(Array.from({ length: 3 }, () => ({ muscle, weeklyVolume, ...signal })))[muscle];
          expect(out.mev).toBeLessThanOrEqual(out.mav);
          expect(out.mav).toBeLessThanOrEqual(out.mrv);
        }
      }
    }
  });
});

describe('3.13 a planned recovery week is not a rep drop', () => {
  const week = (w, reps, weekId) => ({
    workout: { id: `w${w}`, isCompleted: 1, startedAt: NOW - (3 - w) * 7 * DAY - DAY, mesocycleWeekId: weekId },
    set: { exerciseId: 'e', workoutId: `w${w}`, weight: 100, actualReps: reps, setType: 'straight', createdAt: NOW - (3 - w) * 7 * DAY - DAY },
  });
  const run = (reps, recoveryWeekIds) => {
    const weeks = reps.map((r, i) => week(i, r, `mw${i}`));
    return shouldDeload(buildLast4WeekDeloadBuckets(weeks.map((x) => x.set), weeks.map((x) => x.workout), null, {
      now: NOW, weeksSinceLastDeloadOverride: 99, recoveryWeekIds,
    }));
  };
  test('10, 10, 10 then the recovery week at 7 does not ask for a recovery week', () => {
    expect(run([10, 10, 10, 7], new Set(['mw3'])).deload).toBe(false);
  });
  test('a real drop still does, with or without a recovery week in the window', () => {
    expect(run([10, 10, 10, 7], new Set()).deload).toBe(true);
    expect(run([10, 7, 10, 7], new Set(['mw1'])).deload).toBe(true);
  });
  test('the ids come from the block-week rows', async () => {
    jest.resetModules();
    jest.doMock('../database', () => ({
      getMesocycleWeekById: jest.fn(async (id) => {
        if (id === 'bad') throw new Error('read failed');
        return { id, is_deload: id === 'mw3' ? 1 : 0 };
      }),
    }));
    const { loadRecoveryWeekIds } = require('../recoveryWeekIds');
    const w = (id, days) => ({ mesocycleWeekId: id, startedAt: NOW - days * DAY });
    expect(await loadRecoveryWeekIds([w('mw3', 1), w('mw2', 8), w('bad', 9), w(null, 2)], NOW - 28 * DAY)).toEqual(new Set(['mw3']));
    expect(await loadRecoveryWeekIds([w('mw3', 60)], NOW - 28 * DAY)).toEqual(new Set());
    jest.dontMock('../database');
  });
});

describe('3.14 the first unassisted set is a record', () => {
  const ex = { loadSemantics: 'assisted' };
  const set = (weight, actualReps) => ({ weight, actualReps, setType: 'straight' });
  test('0 kg of help beats 10 kg at the same reps', () => {
    expect(detectPR(set(0, 8), [set(10, 8)], ex).map((p) => p.type)).toEqual(['least_assistance']);
  });
  test('with an unassisted set on record, 10 kg of help is no record, and an unknown weight never is', () => {
    expect(detectPR(set(10, 8), [set(0, 8), set(20, 8)], ex)).toEqual([]);
    expect(detectPR(set(null, 8), [set(10, 8)], ex)).toEqual([]);
    expect(detectPR(set('', 8), [set(10, 8)], ex)).toEqual([]);
  });
  test('a loaded lift at 0 kg is still no record', () => {
    expect(detectPR(set(0, 8), [set(10, 8)], {})).toEqual([]);
  });
});

test('3.15 a myo-rep or rest-pause total never sizes a recovery-week set', () => {
  const rows = [
    { weight: 60, actualReps: 10, setType: 'straight' },
    { weight: 50, actualReps: 27, setType: 'myo_reps' },
    { weight: 50, actual_reps: 22, set_type: 'rest_pause' },
  ];
  expect(generateDeloadPrescription(rows, true).map((s) => [s.weight, s.reps])).toEqual([[60, 7]]);
  expect(generateDeloadPrescription(rows.slice(1), true)).toEqual([]);
});

test('3.16 a dropped set never comes out as a rise', () => {
  const drop = (currentSets) => runAdaptiveEngine({ chest: { soreness: 4, performance: 2, pump: 2, joint: 0, currentSets, mev: 6, mav: 14, mrv: 20 } }).chest;
  expect(drop(4).delta).toBe(-1);
  expect(drop(4).nextWeekSets).toBe(3);
  expect(drop(6).nextWeekSets).toBe(6);
  expect(drop(10).nextWeekSets).toBe(9);
});
