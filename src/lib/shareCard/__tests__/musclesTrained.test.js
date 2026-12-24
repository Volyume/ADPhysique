import { shareSetRows, musclesTrained } from '../musclesTrained';

const LOOKUP = {
  bench: { id: 'bench', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'front_delts'] },
  raise: { id: 'raise', primaryMuscle: 'side_delts', secondaryMuscles: [] },
};
const sets = (n, over = {}) => Array.from({ length: n }, () => ({ setType: 'straight', weight: 50, reps: 8, ...over }));

test('a set counts once for the main muscle and half for each that helps; most trained first', () => {
  const rows = shareSetRows([{ exerciseId: 'bench', loggedSets: sets(4) }, { exerciseId: 'raise', loggedSets: sets(3) }]);
  expect(musclesTrained(rows, LOOKUP)).toEqual([
    { key: 'chest', name: 'Chest', sets: 4, share: 1 },
    { key: 'side_delts', name: 'Side delts', sets: 3, share: 0.75 },
    { key: 'front_delts', name: 'Front delts', sets: 2, share: 0.5 },
    { key: 'triceps', name: 'Triceps', sets: 2, share: 0.5 },
  ]);
});

test('warm-ups and explosive sets credit nothing', () => {
  const rows = shareSetRows([{ exerciseId: 'raise', loggedSets: [...sets(2, { setType: 'warmup' }), ...sets(2, { evidenceClass: 'ballistic' }), ...sets(1)] }]);
  expect(rows).toHaveLength(3);
  expect(musclesTrained(rows, LOOKUP)).toEqual([{ key: 'side_delts', name: 'Side delts', sets: 1, share: 1 }]);
});

test('no lookup, no sets or an unknown exercise says nothing', () => {
  expect(musclesTrained(shareSetRows([{ exerciseId: 'x', loggedSets: sets(2) }]), LOOKUP)).toEqual([]);
  expect(musclesTrained([{ exerciseId: 'bench' }], null)).toEqual([]);
  expect(shareSetRows(null)).toEqual([]);
});

test('the rows carry no weight, reps or notes', () => {
  expect(Object.keys(shareSetRows([{ exerciseId: 'bench', loggedSets: sets(1) }])[0]).sort()).toEqual(['evidenceClass', 'exerciseId', 'exerciseName', 'setType']);
});
