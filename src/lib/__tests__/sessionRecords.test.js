/**
 * The logger keeps one record per exercise. Deleting (or editing down) the set
 * that held it used to leave the exercise with none, though an earlier set of
 * the same session had broken the old record first.
 */
jest.mock('../haptics', () => ({}));

import { sessionRecordsFor } from '../sessionRecords';

const exercise = { id: 'bench', name: 'Bench Press' };
const history = [{ id: 'old', weight: 80, actualReps: 5, setType: 'straight', createdAt: 1000 }];
const set = (id, weight, actualReps, setType = 'straight') => ({ id, weight, actualReps, setType, createdAt: 5000 });
const run = (sets, extra = {}) => sessionRecordsFor({ sets, history, exercise, units: 'kg', ...extra });

test('the best set holds the record; without it the earlier record is back, under its own set and number', () => {
  const [a, b, c] = [set('a', 60, 5, 'warmup'), set('b', 90, 5), set('c', 100, 5)];
  expect(run([a, b, c])).toEqual([expect.objectContaining({ setId: 'c', exerciseId: 'bench', setNumber: 2 })]);
  const left = run([a, b]);
  expect(left).toEqual([expect.objectContaining({ setId: 'b', setNumber: 1, exerciseName: 'Bench Press', units: 'kg' })]);
  expect(left[0].records.length).toBeGreaterThan(0);
});

test('nothing left that beat the past, no past to beat, or only a warm-up: no record', () => {
  expect(run([set('b', 60, 5)])).toEqual([]);
  expect(run([set('b', 100, 5)], { history: [] })).toEqual([]);
  expect(run([set('b', 100, 5, 'warmup')])).toEqual([]);
  expect(run([])).toEqual([]);
});

test('sets from before a records reset are not a bar', () => {
  expect(run([set('b', 100, 5)], { floorMs: 2000 })).toEqual([]);
});
