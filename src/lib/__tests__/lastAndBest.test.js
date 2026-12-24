jest.mock('../exerciseRecordSources', () => ({ loadExerciseRecordSources: jest.fn(), recordSetsOf: jest.fn() }));
import { lastAndBestLine } from '../exercise/lastAndBest';

const set = (workoutId, day, weight, reps) => ({ id: `${workoutId}-${weight}-${reps}`, workoutId, setType: 'straight', setNumber: 1, weight, actualReps: reps, createdAt: `2026-12-${day}T10:00:00.000Z` });
const bench = { id: 'b', name: 'Bench Press', exerciseType: 'weight_reps' };

describe('the About line: last and best', () => {
  test('names the last session and the best, in kilograms', () => {
    const line = lastAndBestLine({ sets: [set('w2', 17, 60, 8), set('w1', 10, 70, 8)], exercise: bench });
    expect(line).toMatch(/^Last 60\skg\s×\s8 · Best 70\skg\s×\s8$/);
  });
  test('says nothing for a lift never done', () => {
    expect(lastAndBestLine({ sets: [], exercise: bench })).toBeNull();
  });
  test('a bodyweight lift gives reps and no best', () => {
    expect(lastAndBestLine({ sets: [set('w1', 10, 0, 12)], exercise: { ...bench, exerciseType: 'reps_only' } })).toBe('Last 12 reps');
  });
});
