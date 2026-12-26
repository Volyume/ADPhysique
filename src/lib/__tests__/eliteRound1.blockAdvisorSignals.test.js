/**
 * Elite coaching standards round one, T4 (2026-12-20): early-deload advice also
 * listens to performance and joints. Two new HIGH signals:
 *   performance_drop        best-set estimated max down 5% or more on 2+ main
 *                           lifts between their last two sessions of the block
 *   joint_pain_persistent   joint pain flagged in two consecutive weekly check-ins
 * The recommendation stays ADVISORY and uses the existing thresholds (2 high
 * signals, 1 at age 40+). The next-block recommendation is not moved by them.
 * Real blockAdvisor, real algorithms; only the database reads are stubbed.
 */
jest.mock('../database', () => ({
  getRecentCheckins: jest.fn(),
  getRecentCompletedWorkouts: jest.fn(),
  getWorkoutSetsSince: jest.fn(),
  getAllExercises: jest.fn(),
}));
jest.mock('../mesocycle', () => ({
  getBlockStatus: jest.fn(),
  parseBlockStartMs: (v) => v,
}));

import { getBlockAdvice, compareMainLifts } from '../blockAdvisor';
import {
  getRecentCheckins, getWorkoutSetsSince, getAllExercises,
} from '../database';
import { getBlockStatus } from '../mesocycle';

const DAY = 86_400_000;
const NOW = Date.now();
const BLOCK_START = NOW - 20 * DAY;
const block = { startDate: BLOCK_START, plannedWeeks: 6 };
const active = (currentWeek = 4) => ({ status: 'active', currentWeek, totalWeeks: 6, recoveryWeek: 6, weeksOverdue: 0 });
const finished = { status: 'completed_awaiting_decision', currentWeek: 6, totalWeeks: 6, recoveryWeek: 6, weeksOverdue: 0 };
const fine = (daysAgo, extra = {}) => ({
  weekStart: NOW - daysAgo * DAY, energyScore: 4, sorenessScore: 2, sleepHours: 7.5, jointPain: 0, ...extra,
});

const set = (exerciseId, workoutId, weight, reps, daysAgo, extra = {}) => ({
  exerciseId, workoutId, weight, actualReps: reps, setType: 'straight', createdAt: NOW - daysAgo * DAY, ...extra,
});
// reps = 1 so the estimated max equals the load exactly (clean percentage boundaries)
const lift = (id, prev, latest, extra = {}) => [
  set(id, `${id}-1`, prev, 1, 6, extra),
  set(id, `${id}-2`, latest, 1, 2, extra),
];

const exercises = [
  { id: 'bench', exerciseCategory: 'compound' },
  { id: 'squat', exerciseCategory: 'compound' },
  { id: 'row', exerciseCategory: 'compound' },
  { id: 'curl', exerciseCategory: 'isolation' },
];

beforeEach(() => {
  jest.clearAllMocks();
  getBlockStatus.mockReturnValue(active(4));
  getAllExercises.mockResolvedValue(exercises);
  getWorkoutSetsSince.mockResolvedValue([]);
});

const advise = (opts = {}, profile = { experience: 'intermediate', age: 30 }) =>
  getBlockAdvice('u1', block, profile, { isPro: true, ...opts });
const types = (a) => a.signals.map((s) => s.type);

describe('T4 performance_drop', () => {
  test('fires when two main lifts are down 5% or more (exactly 5% counts)', async () => {
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 95), ...lift('squat', 200, 190)]);
    const a = await advise();
    expect(types(a)).toContain('performance_drop');
    expect(a.signals.find((s) => s.type === 'performance_drop').severity).toBe('high');
  });

  test('does not fire just under the boundary (4.9%), with only one lift down, or when a lift went up', async () => {
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 95.1), ...lift('squat', 200, 190.2)]);
    expect(types(await advise())).not.toContain('performance_drop');
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 90), ...lift('squat', 200, 205)]);
    expect(types(await advise())).not.toContain('performance_drop');
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 90)]);
    expect(types(await advise())).not.toContain('performance_drop');
  });

  // Founder ruling, 26 Dec 2026: falls are only a sign of fatigue when they outnumber the rises.
  test('two lifts down with others up says nothing; falls that outnumber rises say both counts', async () => {
    const ids = ['bench', 'squat', 'row', 'press', 'dip'];
    getAllExercises.mockResolvedValue(ids.map((id) => ({ id, exerciseCategory: 'compound' })));
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    const down = (...l) => l.flatMap((id) => lift(id, 100, 90));
    const up = (...l) => l.flatMap((id) => lift(id, 100, 102));
    getWorkoutSetsSince.mockResolvedValue([...down('bench', 'squat'), ...up('row', 'press', 'dip')]);
    expect(types(await advise())).not.toContain('performance_drop');
    getWorkoutSetsSince.mockResolvedValue([...down('bench', 'squat'), ...up('row', 'press')]);
    expect(types(await advise())).not.toContain('performance_drop');
    getWorkoutSetsSince.mockResolvedValue([...down('bench', 'squat', 'dip'), ...up('row')]);
    expect((await advise()).signals.find((s) => s.type === 'performance_drop').label)
      .toBe('Your estimated max is down on three of your main lifts and up on one since you last trained each');
  });

  test('it never contradicts a weekly decision that said the main lifts are moving up', async () => {
    const db = require('../database');
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 90), ...lift('squat', 200, 180)]);
    const saved = (signal, daysAgo = 5) => ({ weekStart: NOW - daysAgo * DAY, context: { training: { progress: { signal } } } });
    const withBlockId = () => getBlockAdvice('u1', { ...block, id: 'b1' }, { experience: 'intermediate', age: 30 }, { isPro: true });
    db.getLatestCoachOutput = jest.fn(async () => saved('good'));
    expect(types(await withBlockId())).not.toContain('performance_drop');
    db.getLatestCoachOutput = jest.fn(async () => saved('flat'));
    expect(types(await withBlockId())).toContain('performance_drop');
    db.getLatestCoachOutput = jest.fn(async () => saved('good', 20));
    expect(types(await withBlockId())).toContain('performance_drop');
    delete db.getLatestCoachOutput;
  });

  // The owner's own card: week 7 of 8, energy high, soreness mild, two lifts down and more up.
  test('a good Push week reads as one, with the choice beside it', async () => {
    const db = require('../database');
    getBlockStatus.mockReturnValue({ status: 'active', currentWeek: 7, totalWeeks: 8, recoveryWeek: 8, weeksOverdue: 0 });
    db.getMesocycleWeeks = jest.fn(async () => Array.from({ length: 8 }, (_, i) => ({ id: `w${i + 1}`, week_index: i + 1, is_deload: i === 7 ? 1 : 0 })));
    getRecentCheckins.mockResolvedValue([fine(3, { energyScore: 4, sorenessScore: 2 }), fine(10)]);
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 90), ...lift('squat', 200, 180), ...lift('row', 80, 84)].slice(0, 6));
    db.getLatestCoachOutput = jest.fn(async () => ({ weekStart: NOW - 5 * DAY, context: { training: { progress: { signal: 'good' } } } }));
    const a = await getBlockAdvice('u1', { ...block, id: 'b1', plannedWeeks: 8 }, { experience: 'advanced', age: 30 }, { isPro: true });
    expect(a.action).toBe('continue');
    expect(a.body).toBe('Push week, with your recovery week next. Nothing in your check-ins or lifts says you need it yet, so building on is reasonable too.');
    expect(a.recoveryChoice).toMatchObject({ keep: true, take: false });
    delete db.getMesocycleWeeks; delete db.getLatestCoachOutput;
  });

  test('both sessions must be inside the current block, and a lift needs two sessions', async () => {
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    const before = (id, w) => set(id, `${id}-old`, w, 1, 40); // before the block started
    getWorkoutSetsSince.mockResolvedValue([
      before('bench', 100), set('bench', 'bench-2', 90, 1, 2),
      before('squat', 200), set('squat', 'squat-2', 180, 1, 2),
    ]);
    expect(types(await advise())).not.toContain('performance_drop');
    getWorkoutSetsSince.mockResolvedValue([set('bench', 'b', 90, 1, 2), set('squat', 's', 180, 1, 2)]);
    expect(types(await advise())).not.toContain('performance_drop');
  });

  test('warm-ups, cluster rows and isolation lifts never count (isE1rmEligibleRow, main lifts only)', async () => {
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    getWorkoutSetsSince.mockResolvedValue([
      ...lift('bench', 100, 90, { setType: 'warmup' }),
      ...lift('squat', 200, 180, { setType: 'myo_reps' }),
      ...lift('curl', 40, 30),
    ]);
    expect(types(await advise())).not.toContain('performance_drop');
  });

  test('best set of each session is used, not the last set', async () => {
    const rows = [
      set('bench', 'b1', 100, 1, 6), set('bench', 'b1', 60, 1, 6),
      set('bench', 'b2', 96, 1, 2), set('bench', 'b2', 50, 1, 2), // best 96: only 4% down
      ...lift('squat', 200, 180),
    ];
    // RE-POINTED (founder ruling, 26 Dec 2026): falls are read beside rises (compareMainLifts), never alone.
    expect(compareMainLifts(rows, BLOCK_START, new Set(['bench', 'squat'])).falls.map((d) => d.exerciseId)).toEqual(['squat']);
  });

  test('a failed or missing read is no signal, never a fabricated one', async () => {
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    getWorkoutSetsSince.mockRejectedValue(new Error('db'));
    const a = await advise();
    expect(types(a)).not.toContain('performance_drop');
    expect(a.action).toBe('continue');
  });

  test('pure and deterministic', () => {
    const rows = [...lift('bench', 100, 90), ...lift('squat', 200, 180)];
    const ids = new Set(['bench', 'squat']);
    expect(compareMainLifts(rows, BLOCK_START, ids)).toEqual(compareMainLifts(rows, BLOCK_START, ids));
  });
});

describe('T4 joint_pain_persistent', () => {
  test('fires for joint pain in two consecutive weekly check-ins', async () => {
    getRecentCheckins.mockResolvedValue([fine(3, { jointPain: 1 }), fine(10, { jointPain: 1 })]);
    const a = await advise();
    expect(types(a)).toContain('joint_pain_persistent');
    expect(a.signals.find((s) => s.type === 'joint_pain_persistent').severity).toBe('high');
  });

  test('does not fire for one flagged week, for flags two weeks apart, or when the older row is unflagged', async () => {
    getRecentCheckins.mockResolvedValue([fine(3, { jointPain: 1 }), fine(10, { jointPain: 0 })]);
    expect(types(await advise())).not.toContain('joint_pain_persistent');
    getRecentCheckins.mockResolvedValue([fine(3, { jointPain: 1 }), fine(17, { jointPain: 1 })]);
    expect(types(await advise())).not.toContain('joint_pain_persistent');
    getRecentCheckins.mockResolvedValue([fine(3, { jointPain: 0 }), fine(10, { jointPain: 1 })]);
    expect(types(await advise())).not.toContain('joint_pain_persistent');
  });
});

describe('T4 early-deload advice uses the existing thresholds and stays advisory', () => {
  const twoSignals = async () => {
    getRecentCheckins.mockResolvedValue([fine(3, { jointPain: 1 }), fine(10, { jointPain: 1 })]);
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 90), ...lift('squat', 200, 180)]);
  };

  test('performance drop + persistent joint pain = two high signals = early deload advice, in plain words', async () => {
    await twoSignals();
    const a = await advise();
    expect(a.action).toBe('early_deload');
    expect(a.body).toMatch(/estimated max is down on two of your main lifts/);
    expect(a.body).toMatch(/joint pain has been flagged two weeks in a row/);
    expect(a.body).toMatch(/not an instruction/);
    expect(JSON.stringify(a)).not.toMatch(/—|programme/i);
  });

  test('one new signal alone is a heads-up under 40, and early-deload advice at 40 and over (existing masters rule)', async () => {
    getRecentCheckins.mockResolvedValue([fine(3, { jointPain: 1 }), fine(10, { jointPain: 1 })]);
    expect((await advise({}, { experience: 'intermediate', age: 30 })).action).toBe('heads_up');
    expect((await advise({}, { experience: 'intermediate', age: 45 })).action).toBe('early_deload');
  });

  test('without the new data nothing changes: a healthy block stays on continue', async () => {
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    expect((await advise()).action).toBe('continue');
  });

  test('INVARIANT: the new signals never move the next-block recommendation', async () => {
    getBlockStatus.mockReturnValue(finished);
    getRecentCheckins.mockResolvedValue([fine(3), fine(10)]);
    getWorkoutSetsSince.mockResolvedValue([]);
    const calm = await advise();
    getRecentCheckins.mockResolvedValue([fine(3, { jointPain: 1 }), fine(10, { jointPain: 1 })]);
    getWorkoutSetsSince.mockResolvedValue([...lift('bench', 100, 90), ...lift('squat', 200, 180)]);
    const flagged = await advise();
    expect(types(flagged)).toEqual(expect.arrayContaining(['performance_drop', 'joint_pain_persistent']));
    expect(flagged.nextBlock.recommendation).toBe(calm.nextBlock.recommendation);
  });

  test('deterministic', async () => {
    await twoSignals();
    expect(await advise()).toEqual(await advise());
  });
});
