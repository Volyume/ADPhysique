/**
 * allRecords.test.js - LOC-855 piece 20c-4 (F-237): the all-time personal records list.
 *
 * Pins, against the REAL records function (buildExerciseHistory): one row per exercise with a record, newest
 * record first; the figure is the same one the exercise's Records tab shows; warm-ups, failed and deleted sets
 * never make a record; a records reset floor is honoured; kinds without a weight list their own record; pounds
 * are display only; every record names itself in words with a date.
 */
import { buildAllRecordsList, headlineRecord } from '../allRecords';
import { buildExerciseHistory } from '../exerciseHistory';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-10T12:00:00Z').getTime();
let n = 0;
const set = (weight, reps, daysAgo, extra = {}) => ({
  id: `s${n++}`, weight, actualReps: reps, createdAt: NOW - daysAgo * DAY, workoutId: `w${daysAgo}`, setType: 'straight', ...extra,
});

const bench = { exerciseId: 'bench', name: 'Bench press', sets: [set(80, 5, 30), set(100, 3, 20), set(60, 10, 2)] };
const squat = { exerciseId: 'squat', name: 'Squat', sets: [set(140, 5, 3), set(120, 8, 40)] };
const curl = { exerciseId: 'curl', name: 'Curl', sets: [set(20, 10, 90)] };

describe('buildAllRecordsList', () => {
  test('one row per exercise, newest record first', () => {
    const rows = buildAllRecordsList({ entries: [curl, bench, squat], now: NOW });
    expect(rows.map((r) => r.exerciseId)).toEqual(['squat', 'bench', 'curl']);
  });

  test('every row names its record in words, with a date and a figure (never colour alone)', () => {
    const rows = buildAllRecordsList({ entries: [bench], now: NOW });
    expect(rows[0].record.label).toBe('Heaviest lift');
    expect(rows[0].record.dateLabel).toBeTruthy();
    expect(rows[0].record.figure).toMatch(/100/);
    expect(rows[0].record.figure).toMatch(/3/);
  });

  test('the figure is the Records tab\'s own heaviest set', () => {
    const built = buildExerciseHistory({ sets: bench.sets, now: NOW });
    const row = buildAllRecordsList({ entries: [bench], now: NOW })[0];
    expect(row.record.at).toBe(built.records.lifetime.heaviest.at);
    expect(row.record.dateLabel).toBe(built.records.lifetime.heaviest.dateLabel);
  });

  test('warm-ups, failed and deleted sets never make a record', () => {
    const entry = {
      exerciseId: 'dead', name: 'Deadlift',
      sets: [set(100, 5, 10), set(200, 5, 1, { setType: 'warmup' }), set(220, 1, 1, { failed: true }), set(240, 5, 1, { deletedAt: NOW })],
    };
    const row = buildAllRecordsList({ entries: [entry], now: NOW })[0];
    expect(row.record.figure).toMatch(/100/);
    expect(row.record.figure).not.toMatch(/200|220|240/);
  });

  test('a records reset floor leaves out earlier sets, and an exercise with nothing since drops off the list', () => {
    const floored = { ...bench, floorMs: NOW - 10 * DAY };
    const row = buildAllRecordsList({ entries: [floored], now: NOW })[0];
    expect(row.record.figure).toMatch(/60/);
    const none = { ...curl, floorMs: NOW - 1 * DAY };
    expect(buildAllRecordsList({ entries: [none], now: NOW })).toEqual([]);
  });

  test('a reps-only, a timed and a distance exercise list their own record', () => {
    const rows = buildAllRecordsList({
      now: NOW,
      entries: [
        { exerciseId: 'pu', name: 'Press-up', kind: 'reps_only', sets: [{ ...set(0, 12, 1) }, { ...set(0, 20, 5) }] },
        { exerciseId: 'plank', name: 'Plank', kind: 'duration', sets: [set(0, 90, 2)] },
        { exerciseId: 'run', name: 'Run', kind: 'distance', sets: [set(5000, 1500, 3)] },
      ],
    });
    const by = Object.fromEntries(rows.map((r) => [r.exerciseId, r.record]));
    expect(by.pu.label).toBe('Most reps in a set');
    expect(by.pu.figure).toBe('20 reps');
    expect(by.plank.label).toBe('Longest set');
    expect(by.run.label).toBe('Farthest set');
    expect(rows.map((r) => r.exerciseId)).toEqual(['plank', 'run', 'pu']);
    expect(rows.every((r) => Number.isFinite(r.record.at) && r.record.at > 0)).toBe(true);
  });

  test('an assisted exercise lists its least assistance', () => {
    const row = buildAllRecordsList({
      now: NOW,
      entries: [{ exerciseId: 'chin', name: 'Assisted chin-up', loadSemantics: 'assisted', sets: [set(40, 6, 9), set(30, 5, 2)] }],
    })[0];
    expect(row.record.label).toBe('Least assistance');
    expect(row.record.figure).toMatch(/30/);
  });

  test('pounds are display only: the stored kilograms are unchanged and the list is in the person\'s unit', () => {
    const kgRow = buildAllRecordsList({ entries: [bench], units: 'kg', now: NOW })[0];
    const lbRow = buildAllRecordsList({ entries: [bench], units: 'lb', now: NOW })[0];
    expect(kgRow.record.figure).toMatch(/kg/);
    expect(lbRow.record.figure).toMatch(/lb/);
    expect(lbRow.record.at).toBe(kgRow.record.at);
    expect(bench.sets[1].weight).toBe(100);
  });

  test('no exercises, no sets and bad entries give an empty list, never a throw', () => {
    expect(buildAllRecordsList()).toEqual([]);
    expect(buildAllRecordsList({ entries: [null, {}, { exerciseId: 'x', name: 'X', sets: [] }], now: NOW })).toEqual([]);
  });
});

describe('headlineRecord', () => {
  test('is null with no record', () => {
    expect(headlineRecord({ records: {} })).toBeNull();
  });
});
