import { openingReps, isTimedExercise } from '../openingReps';
import { CORPUS_BY_NAME, corpusEntryToSeedRow } from '../exerciseCorpus';

const STOCK = { recommendedRepsMin: 8, recommendedRepsMax: 12 };
const row = (name) => corpusEntryToSeedRow(CORPUS_BY_NAME.get(name));

describe('openingReps: a timed set never opens at a rep count read as seconds', () => {
  test.each([['Side Plank', 20], ['Suitcase Carry', 20], ['Kettlebell Suitcase Carry', 20]])('%s, added mid-workout, opens at its own time', (name, seconds) => {
    expect(isTimedExercise(row(name))).toBe(true);
    expect(openingReps({ exercise: row(name), plan: STOCK })).toBe(seconds);
    expect(openingReps({ exercise: row(name) })).toBe(seconds);
  });
  test('every hold in the library opens at its own shortest time with the stock range, never at the stock 8', () => {
    const timed = [...CORPUS_BY_NAME.values()].map(corpusEntryToSeedRow).filter((e) => e?.exerciseType === 'duration');
    expect(timed.length).toBeGreaterThan(5);
    expect(timed.filter((e) => openingReps({ exercise: e, plan: STOCK }) !== e.defaultRepMin).map((e) => e.name)).toEqual([]);
  });
  test('the time done last time comes first, in either column spelling', () => {
    expect(openingReps({ exercise: row('Side Plank'), plan: STOCK, last: { actualReps: 47 } })).toBe(47);
    expect(openingReps({ exercise: row('Side Plank'), plan: { recommendedRepsMin: 30, recommendedRepsMax: 45 }, last: { actual_reps: 12 } })).toBe(12);
  });
  test('then the plan\'s own time, but not a rep band kept from the lift that was swapped out', () => {
    expect(openingReps({ exercise: row('Side Plank'), plan: { recommendedRepsMin: 30, recommendedRepsMax: 45 } })).toBe(30);
    expect(openingReps({ exercise: row('Side Plank'), plan: { recommendedRepsMin: 6, recommendedRepsMax: 10 } })).toBe(20);
  });
  test('else 30 seconds: a custom hold, and a distance exercise, whose range is not a time', () => {
    expect(openingReps({ exercise: { exerciseType: 'duration' }, plan: STOCK })).toBe(30);
    expect(openingReps({ exercise: { exercise_type: 'distance', default_rep_min: 5 }, plan: STOCK })).toBe(30);
  });
  test('counted exercises are as they were: the plan, else 8', () => {
    expect(openingReps({ exercise: { exerciseType: 'weight_reps' }, plan: { recommendedRepsMin: 6 }, last: { actualReps: 11 } })).toBe(6);
    expect(openingReps({ exercise: {} })).toBe(8);
  });
});
