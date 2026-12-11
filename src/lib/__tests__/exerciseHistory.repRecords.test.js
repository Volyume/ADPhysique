/**
 * Pins the LOC-960 additions to src/lib/exerciseHistory.js (plan revision 3,
 * D2, D9, D10, D11): `repRecords` (the best weight at every rep count
 * actually achieved), the session fields the exercise detail screen opens
 * ("that exact session": workout id, volume, notes, RIR, best estimated
 * max), the volume comparison, the assisted records, and the reset floor
 * (`floorMs`), which only the records and bests honour: history, the chart's
 * sessions and the row count are never filtered, so a reset can never hide or
 * remove a logged set.
 *
 * Written to fail on the code before the change: none of these exports or
 * fields existed.
 */
import { buildExerciseHistory, repRecords } from '../exerciseHistory';
import { calculate1RM } from '../algorithms';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 10, 12, 0, 0); // 10 Dec 2026
const ago = (days, extraMs = 0) => NOW - days * DAY + extraMs;

const set = (workoutId, weight, reps, createdAt, extra = {}) => ({
  id: `${workoutId}-${weight}-${reps}-${createdAt}`,
  workoutId,
  weight,
  actualReps: reps,
  createdAt,
  setType: 'straight',
  ...extra,
});

const rr = (sets, opts = {}) => repRecords(sets, { now: NOW, ...opts });

describe('repRecords: every rep count actually achieved', () => {
  const sets = [
    set('w1', 75, 5, ago(40)),
    set('w1', 70, 8, ago(40, 1000)),
    set('w2', 72.5, 8, ago(20)),
    set('w2', 65, 10, ago(20, 1000)),
    set('w3', 60, 12, ago(5)),
    set('w3', 67.5, 6, ago(5, 1000)),
  ];

  test('lists exactly the rep counts achieved, ascending, and no others', () => {
    expect(rr(sets).map((r) => r.reps)).toEqual([5, 6, 8, 10, 12]);
  });

  test('each rep count keeps its heaviest weight, with its date and workout id', () => {
    const eight = rr(sets).find((r) => r.reps === 8);
    expect(eight).toMatchObject({ weight: 72.5, workoutId: 'w2', createdAt: ago(20) });
    expect(eight.dateLabel).toBe('20 Nov');
  });

  test('a tie on weight goes to the EARLIEST set (the record was first set then)', () => {
    const tied = [set('late', 80, 5, ago(2)), set('early', 80, 5, ago(30)), set('mid', 80, 5, ago(10))];
    const five = rr(tied)[0];
    expect(five).toMatchObject({ reps: 5, weight: 80, workoutId: 'early' });
  });

  test('a rep count is dominated when a set with more reps matched or beat its weight', () => {
    // 6 reps at 67.5 is beaten by 8 reps at 72.5; 5 at 75 is not beaten by anything heavier.
    const byReps = Object.fromEntries(rr(sets).map((r) => [r.reps, r.dominated]));
    expect(byReps).toEqual({ 5: false, 6: true, 8: false, 10: false, 12: false });
  });

  test('equal weight at more reps also dominates (matched counts)', () => {
    const out = rr([set('a', 70, 6, ago(3)), set('b', 70, 8, ago(2))]);
    expect(out.find((r) => r.reps === 6).dominated).toBe(true);
    expect(out.find((r) => r.reps === 8).dominated).toBe(false);
  });

  test('every rep count is returned even when dominated (nothing is hidden from the caller)', () => {
    expect(rr([set('a', 70, 6, ago(3)), set('b', 70, 8, ago(2))])).toHaveLength(2);
  });
});

describe('repRecords: eligibility is the record system\'s own', () => {
  const good = set('w', 100, 5, ago(3));

  test.each([
    ['a warm-up', { setType: 'warmup' }],
    ['a failed set', { failed: 1 }],
    ['a deleted set', { deletedAt: ago(1) }],
    ['a deleted set (snake_case)', { deleted_at: ago(1) }],
    ['a myo-rep set', { setType: 'myo_reps' }],
    ['a rest-pause set', { setType: 'rest_pause' }],
    ['a ballistic set', { evidenceClass: 'circuit_ballistic' }],
  ])('%s never makes a record', (_label, extra) => {
    expect(rr([set('w', 200, 3, ago(2), extra), good]).map((r) => [r.reps, r.weight])).toEqual([[5, 100]]);
  });

  test.each([
    ['no weight', { weight: 0 }],
    ['no reps', { actualReps: 0 }],
    ['a non-numeric weight', { weight: 'x' }],
    ['a negative weight', { weight: -5 }],
  ])('an incomplete set (%s) never makes a record', (_label, extra) => {
    expect(rr([{ ...set('w', 200, 3, ago(2)), ...extra }, good]).map((r) => r.reps)).toEqual([5]);
  });

  test('a reps-only, timed or distance exercise has no rep table', () => {
    for (const kind of ['reps_only', 'duration', 'distance']) {
      expect(rr([good], { kind })).toEqual([]);
    }
  });

  test('empty and malformed input returns an empty list and never throws', () => {
    for (const input of [[], null, undefined, 'x', [{}], [null]]) {
      expect(rr(input)).toEqual([]);
    }
  });

  test('editing a historical set changes the record, and deleting it removes it', () => {
    const before = rr([set('a', 80, 5, ago(10)), set('b', 85, 5, ago(5))]);
    expect(before[0]).toMatchObject({ weight: 85, workoutId: 'b' });
    const edited = rr([set('a', 90, 5, ago(10)), set('b', 85, 5, ago(5))]);
    expect(edited[0]).toMatchObject({ weight: 90, workoutId: 'a' });
    const deleted = rr([set('a', 90, 5, ago(10), { deletedAt: ago(1) }), set('b', 85, 5, ago(5))]);
    expect(deleted[0]).toMatchObject({ weight: 85, workoutId: 'b' });
  });
});

describe('repRecords: assistance machines (less help is stronger)', () => {
  test('the best at a rep count is the LEAST assistance', () => {
    const sets = [set('a', 30, 8, ago(9)), set('b', 25, 8, ago(4)), set('c', 20, 6, ago(2))];
    const out = rr(sets, { loadSemantics: 'assisted' });
    expect(out.find((r) => r.reps === 8)).toMatchObject({ weight: 25, workoutId: 'b' });
  });

  test('domination reads the other way: more reps with the same or less help', () => {
    const sets = [set('a', 25, 6, ago(9)), set('b', 25, 8, ago(4))];
    const out = rr(sets, { loadSemantics: 'assisted' });
    expect(out.find((r) => r.reps === 6).dominated).toBe(true);
    expect(out.find((r) => r.reps === 8).dominated).toBe(false);
  });
});

describe('repRecords: scope and reset floor', () => {
  const sets = [set('old', 100, 5, ago(200)), set('mid', 90, 5, ago(60)), set('new', 80, 5, ago(10))];

  test('the reset floor drops sets before it and keeps the rest', () => {
    expect(rr(sets, { floorMs: ago(100) })[0]).toMatchObject({ weight: 90, workoutId: 'mid' });
  });

  test('the next eligible set after a reset is the new record (the reset leaves nothing to beat)', () => {
    expect(rr(sets, { floorMs: ago(1) })).toEqual([]);
    expect(rr([...sets, set('after', 50, 5, ago(0, -1000))], { floorMs: ago(1) })[0]).toMatchObject({ weight: 50 });
  });

  test('the 3 months scope is the later of the floor and 90 days ago', () => {
    expect(rr(sets, { sinceMs: NOW - 90 * DAY })[0]).toMatchObject({ weight: 90 });
    expect(rr(sets, { sinceMs: NOW - 90 * DAY, floorMs: ago(30) })[0]).toMatchObject({ weight: 80 });
  });
});

// LOC-970 review: ONE rule for a set with no usable time once a reset is in force. The PR check (setsSince) kept
// it while the Records tab dropped it, so the two could disagree. Both now use countsAfterFloor: such a set cannot
// be shown to be older than the reset, so it counts; it never falls inside a dated window (3 months).
describe('a set with no usable time and a reset floor: the PR check and the Records tab agree', () => {
  const { setsSince, countsAfterFloor } = require('../recordsResets');
  const undated = set('wU', 120, 3, undefined);
  const dated = set('wD', 80, 5, ago(10));
  const sets = [undated, dated];

  test('countsAfterFloor: no floor counts everything, an undated set counts, an older set does not', () => {
    expect(countsAfterFloor(ago(500), 0)).toBe(true);
    expect(countsAfterFloor(undefined, ago(100))).toBe(true);
    expect(countsAfterFloor(0, ago(100))).toBe(true);
    expect(countsAfterFloor(ago(200), ago(100))).toBe(false);
    expect(countsAfterFloor(ago(50), ago(100))).toBe(true);
  });

  test('the PR check keeps the undated set and so does the Records tab (rep records and the heaviest card)', () => {
    expect(setsSince(sets, ago(100)).map((r) => r.workoutId)).toContain('wU');
    expect(rr(sets, { floorMs: ago(100) }).map((r) => r.workoutId)).toContain('wU');
    const built = buildExerciseHistory({ sets, now: NOW, floorMs: ago(100) });
    expect(built.records.lifetime.heaviest.weight).toBe(120);
  });

  test('the same undated set is not inside a dated window: the 3 months rep records leave it out', () => {
    expect(rr(sets, { sinceMs: NOW - 90 * DAY }).map((r) => r.workoutId)).not.toContain('wU');
  });
});

describe('buildExerciseHistory: sessions the detail screen can open', () => {
  const sets = [
    set('w2', 70, 8, ago(3), { rir: 2, notes: 'Felt strong' }),
    set('w2', 70, 8, ago(3, 1000), { rir: 1 }),
    set('w2', 70, 7, ago(3, 2000), { failed: 1 }),
    set('w1', 65, 8, ago(10)),
    set('w1', 65, 8, ago(10, 1000)),
    set('w1', 40, 10, ago(10, 2000), { setType: 'warmup' }),
  ];
  const out = buildExerciseHistory({ sets, now: NOW });

  test('each session carries its workout id, date, volume and working set count', () => {
    expect(out.history.map((h) => h.workoutId)).toEqual(['w2', 'w1']);
    expect(out.history[0]).toMatchObject({ sessionKey: 'w2', workingSetCount: 2, volume: 1120 });
    expect(out.history[1]).toMatchObject({ workingSetCount: 2, volume: 1040 });
  });

  test('a failed set is shown in history, flagged, and never counted', () => {
    expect(out.history[0].sets).toHaveLength(3);
    expect(out.history[0].sets[2]).toMatchObject({ failed: true, reps: 7 });
    expect(out.records.lifetime.heaviest).toMatchObject({ weight: 70, reps: 8 });
  });

  test('RIR and the note come through only where a set has them', () => {
    expect(out.history[0].sets.map((s) => s.rir)).toEqual([2, 1, null]);
    expect(out.history[1].sets.map((s) => s.rir)).toEqual([null, null]);
    expect(out.history[0].notes).toEqual(['Felt strong']);
    expect(out.history[1].notes).toEqual([]);
  });

  test('the best estimated max of a session uses the app\'s own estimate', () => {
    expect(out.history[0].bestEstimatedMax).toBe(Math.round(calculate1RM(70, 8) * 10) / 10);
  });

  test('volume change compares with the prior session only when both have working sets', () => {
    expect(out.volumeChange).toEqual({ current: 1120, previous: 1040, percent: 7.7 });
    const single = buildExerciseHistory({ sets: sets.slice(0, 2), now: NOW });
    expect(single.volumeChange).toBeNull();
    const priorAllWarmup = buildExerciseHistory({
      sets: [...sets.slice(0, 2), set('w1', 40, 10, ago(10), { setType: 'warmup' })],
      now: NOW,
    });
    expect(priorAllWarmup.volumeChange).toBeNull();
  });

  test('a deleted set is not shown at all', () => {
    const gone = buildExerciseHistory({ sets: [...sets, set('w2', 200, 1, ago(3, 3000), { deletedAt: ago(1) })], now: NOW });
    expect(gone.history[0].sets).toHaveLength(3);
    expect(gone.records.lifetime.heaviest.weight).toBe(70);
  });
});

describe('buildExerciseHistory: the reset floor moves records, never the log', () => {
  const sets = [
    set('new', 70, 8, ago(5)),
    set('mid', 80, 5, ago(60)),
    set('old', 100, 3, ago(200)),
  ];

  test('history is identical with and without a floor', () => {
    const plain = buildExerciseHistory({ sets, now: NOW });
    const floored = buildExerciseHistory({ sets, now: NOW, floorMs: ago(30) });
    expect(floored.history).toEqual(plain.history);
    expect(floored.history).toHaveLength(3);
  });

  test('lifetime records, rep records, bests and reps-at-weight start at the floor', () => {
    const floored = buildExerciseHistory({ sets, now: NOW, floorMs: ago(30), todayWeight: 70 });
    expect(floored.records.lifetime.heaviest).toMatchObject({ weight: 70, reps: 8 });
    expect(floored.repRecords.lifetime.map((r) => r.reps)).toEqual([8]);
    expect(floored.bests.heaviest).toEqual({ weight: 70, reps: 8 });
    expect(floored.repsAtWeightLifetime).toHaveLength(1);
  });

  test('without a floor the lifetime scope has everything and 3 months has only recent sets', () => {
    const out = buildExerciseHistory({ sets, now: NOW });
    expect(out.records.lifetime.heaviest).toMatchObject({ weight: 100 });
    expect(out.records.threeMonths.heaviest).toMatchObject({ weight: 80 });
    expect(out.repRecords.lifetime.map((r) => r.reps)).toEqual([3, 5, 8]);
    expect(out.repRecords.threeMonths.map((r) => r.reps)).toEqual([5, 8]);
    expect(out.repsAtWeightLifetime.map((r) => r.weight)).toEqual([100, 80, 70]);
  });

  test('a floor in the future leaves every record empty and the history whole', () => {
    const out = buildExerciseHistory({ sets, now: NOW, floorMs: NOW + 1000 });
    expect(out.records.lifetime.heaviest).toBeNull();
    expect(out.repRecords.lifetime).toEqual([]);
    expect(out.history).toHaveLength(3);
  });

  test('the input rows are never mutated or removed by a floor (row count unchanged)', () => {
    const input = sets.map((s) => ({ ...s }));
    buildExerciseHistory({ sets: input, now: NOW, floorMs: NOW + 1000 });
    expect(input).toEqual(sets);
    expect(input).toHaveLength(3);
  });
});

describe('buildExerciseHistory: the weight behind "Best at"', () => {
  const sets = [set('w', 70, 8, ago(3)), set('w', 72.5, 6, ago(3, 1000)), set('w', 65, 10, ago(3, 2000))];

  test('uses the weight in the open set', () => {
    const out = buildExerciseHistory({ sets, now: NOW, todayWeight: 70 });
    expect(out.weightForBest).toBe(70);
    expect(out.records.lifetime.mostRepsAtWeight).toMatchObject({ weight: 70, reps: 8 });
  });

  test('falls back to the last session\'s top weight only when asked and no weight is open', () => {
    const asked = buildExerciseHistory({ sets, now: NOW, fallbackToLastWeight: true });
    expect(asked.weightForBest).toBe(72.5);
    expect(asked.records.lifetime.mostRepsAtWeight).toMatchObject({ weight: 72.5, reps: 6 });
    const notAsked = buildExerciseHistory({ sets, now: NOW });
    expect(notAsked.weightForBest).toBeNull();
    expect(notAsked.records.lifetime.mostRepsAtWeight).toBeNull();
  });
});

describe('buildExerciseHistory: assisted exercises', () => {
  const sets = [set('a', 30, 8, ago(9)), set('b', 25, 6, ago(4)), set('b', 25, 9, ago(4, 1000))];
  const out = buildExerciseHistory({ sets, now: NOW, loadSemantics: 'assisted', todayWeight: 25 });

  test('the records are least assistance and most reps, with no estimated max or volume', () => {
    expect(out.records.lifetime.leastAssistance).toMatchObject({ weight: 25, reps: 9 });
    expect(out.records.lifetime.mostRepsAtWeight).toMatchObject({ weight: 25, reps: 9 });
    expect(out.records.lifetime.mostRepsInSet).toMatchObject({ reps: 9 });
    expect(out.records.lifetime.heaviest).toBeUndefined();
    expect(out.records.lifetime.bestEstimatedMax).toBeUndefined();
    expect(out.history[0].bestEstimatedMax).toBeNull();
    expect(out.volumeChange).toBeNull();
  });

  test('rep records read the other way', () => {
    expect(out.repRecords.lifetime.find((r) => r.reps === 8)).toMatchObject({ weight: 30 });
    expect(out.repRecords.lifetime.find((r) => r.reps === 6).dominated).toBe(true);
  });
});
