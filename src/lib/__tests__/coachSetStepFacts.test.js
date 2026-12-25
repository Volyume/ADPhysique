/**
 * coachSetStepFacts.test.js: which plan week a change of sets was made for, whether the log shows its sets done, and
 * that a failed read answers nothing.
 */
import { stepPlan, plannedSetsDone, readSetStepFacts } from '../coachSetStepFacts';

jest.mock('../database', () => ({
  getAllMesocycles: jest.fn(), getPlannedMuscleVolumeForBlock: jest.fn(), getWorkoutSetsSince: jest.fn(), getExerciseLookup: jest.fn(),
}));
const db = require('../database');

const day = (d, h = 10) => new Date(2026, 9, d, h).getTime();
// Starts on Wednesday 7 October 2026: the weeks run Wednesday to Tuesday.
const BLOCK = { id: 'b1', startDate: '2026-10-07', plannedWeeks: 5, endDate: '2026-11-10' };
const BENCH = { id: 'bench', primaryMuscle: 'chest', secondaryMuscles: [] };
const set = (d, over = {}) => ({ exerciseId: 'bench', setType: 'working', actualReps: 8, weight: 60, createdAt: day(d), ...over });

describe('stepPlan', () => {
  test('the block week after the one it was applied in', () => {
    expect(stepPlan([BLOCK], day(11))).toMatchObject({ blockId: 'b1', weekIndex: 2, startMs: day(14, 0), endMs: day(21, 0), planUntil: new Date(2026, 10, 11).getTime() });
  });
  test('the plan ends early when it was left or another block began', () => {
    expect(stepPlan([{ ...BLOCK, endDate: '2026-10-20' }], day(11)).planUntil).toBe(day(21, 0));
    expect(stepPlan([{ id: 'b2', startDate: '2026-10-19', plannedWeeks: 5 }, BLOCK], day(11)).planUntil).toBe(day(19, 0));
  });
  test('no block, before it, after it, or in its last week: nothing', () => {
    expect(stepPlan([], day(11))).toBeNull();
    expect(stepPlan([BLOCK], day(5))).toBeNull();
    expect(stepPlan([BLOCK], new Date(2026, 10, 20).getTime())).toBeNull();
    expect(stepPlan([BLOCK], new Date(2026, 10, 6).getTime())).toBeNull();
    expect(stepPlan([BLOCK], undefined)).toBeNull();
  });
});

describe('plannedSetsDone', () => {
  const rows = [{ muscle: 'chest', planned_sets: 3, source: 'coach' }, { muscle: 'back', planned_sets: 10, source: 'template' }];
  test('only the muscles the coach set count, and warm-ups do not', () => {
    expect(plannedSetsDone(rows, [set(15), set(15), set(15)], { bench: BENCH })).toBe(true);
    expect(plannedSetsDone(rows, [set(15), set(15), set(15, { setType: 'warmup' })], { bench: BENCH })).toBe(false);
  });
  test('no target of the coach\'s is not a yes', () => {
    expect(plannedSetsDone([rows[1]], [set(15)], { bench: BENCH })).toBe(false);
    expect(plannedSetsDone(undefined, undefined, {})).toBe(false);
  });
});

describe('readSetStepFacts', () => {
  const history = [{ weekStart: 1, appliedAdjustments: { training: { volumeDelta: 1, appliedAt: day(11) } } }, { weekStart: 2 }];
  beforeEach(() => {
    db.getAllMesocycles.mockResolvedValue([BLOCK]);
    db.getPlannedMuscleVolumeForBlock.mockResolvedValue([{ muscle: 'chest', planned_sets: 2, source: 'coach', week_index: 2 }, { muscle: 'chest', planned_sets: 9, source: 'coach', week_index: 3 }]);
    db.getWorkoutSetsSince.mockResolvedValue([set(15), set(20)]);
    db.getExerciseLookup.mockResolvedValue({ byId: new Map([['bench', BENCH]]) });
  });
  test('reads the week the step was for, and only its sets', async () => {
    expect((await readSetStepFacts('u1', history)).get(1)).toMatchObject({ setsDone: true });
    db.getWorkoutSetsSince.mockResolvedValue([set(15), set(21)]);
    expect((await readSetStepFacts('u1', history)).get(1)).toMatchObject({ setsDone: false });
  });
  test('nothing applied reads nothing; a failed read answers nothing', async () => {
    db.getAllMesocycles.mockClear();
    expect((await readSetStepFacts('u1', [{ weekStart: 2 }])).size).toBe(0);
    expect(db.getAllMesocycles).not.toHaveBeenCalled();
    db.getExerciseLookup.mockRejectedValue(new Error('locked'));
    expect((await readSetStepFacts('u1', history)).size).toBe(0);
  });
});
