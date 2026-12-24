import { unlikelyEntry, unlikelyQuestion } from '../unlikelyEntry';

const bench = { name: 'Barbell Bench Press', equipment: 'Barbell' };
const history = [{ weight: 60, actualReps: 8 }, { weight: 57.5, actualReps: 8 }, { weight: 200, actualReps: 1, setType: 'warmup' }];
const check = (weight, reps, more = {}) => unlikelyEntry({ weight, reps, exercise: bench, history, ...more });

describe('unlikelyEntry', () => {
  test('a slip of the thumb on the weight is unlikely', () => {
    expect(check('160', '8').weight).toBe(true);
    expect(check(460, 8).weight).toBe(true);
  });
  test('a real jump is not: a new single, the next step, a light set', () => {
    for (const w of [62.5, 70, 80, 90]) expect(check(w, 1).weight).toBe(false);
    expect(check(20, 8)).toMatchObject({ weight: false, reps: false });
  });
  test('a light lift still has room to grow', () => {
    const raise = unlikelyEntry({ weight: 12, reps: 12, history: [{ weight: 5, actualReps: 12 }] });
    expect(raise.weight).toBe(false);
  });
  test('reps: 88 for 8 is unlikely, a burnout set of 25 is not', () => {
    expect(check(60, 88).reps).toBe(true);
    expect(check(30, 25).reps).toBe(false);
  });
  test('a warm-up in the history never sets the bar', () => {
    expect(check(160, 1).heaviest).toBe(60);
  });
  test('no history: generous, by the kind of lift', () => {
    const none = (name, weight, equipment) => unlikelyEntry({ weight, reps: 5, exercise: { name, equipment } }).weight;
    expect(none('Barbell Bench Press', 200)).toBe(false);
    expect(none('Barbell Bench Press', 460)).toBe(true);
    expect(none('Leg Press', 400)).toBe(false);
    expect(none('Dumbbell Bench Press', 60, 'Dumbbell')).toBe(false);
    expect(none('Dumbbell Bench Press', 160, 'Dumbbell')).toBe(true);
  });
  test('an assisted machine, a timed hold and an empty box are never marked', () => {
    expect(check(160, 8, { assisted: true }).weight).toBe(false);
    expect(check(0, 600, { exercise: { exerciseType: 'duration' } }).reps).toBe(false);
    expect(check('', '')).toMatchObject({ weight: false, reps: false });
  });
});

describe('unlikelyQuestion', () => {
  const load = (n) => `${n} kg`;
  test('names the number and what it is judged against', () => {
    const q = unlikelyQuestion(check(160, 8), { weight: '160', reps: 8, load });
    expect(q.title).toBe('Is 160 kg right?');
    expect(q.message).toContain('The most you have logged on this lift is 60 kg.');
    expect(q.field).toBe('weight');
  });
  test('nothing unlikely, no question', () => {
    expect(unlikelyQuestion(check(60, 8), { weight: 60, reps: 8, load })).toBeNull();
  });
});
