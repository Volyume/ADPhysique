// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * sessionStart.owedWeek.loc1118.test.js - LOC-1118 owner requirement 1: a workout the lifter did must be matched to
 * the plan session it was, whichever door started it.
 *
 * The defect (reviewer-opus-1, 14 Dec): four doors start a routine of the active plan with no programme week
 * (Plan detail, the Plans template start, Routine detail, Repeat). `createWorkout` then files the workout under the
 * CALENDAR week, so when the plan week lags the calendar (a session is still owed) the resolver never matches it to
 * the owed session and the card calls a plan session "not one of the plan's sessions".
 *
 * The fix is at the producer every door shares (`commitSessionStart`), not in four doors. This drives the REAL
 * `resolveProgrammePosition` (mocked database, the row shapes production stores) through the real
 * `commitSessionStart`, then the real plan-week card.
 */
jest.mock('../lib/database', () => ({
  getActivePlan: jest.fn(),
  getRoutinesForPlan: jest.fn(),
  getAllMesocyclesForUser: jest.fn(),
  getMesocycleWeeks: jest.fn(),
  getBlockTrainingData: jest.fn(),
  getLiveSessionResolutions: jest.fn(),
  getCurrentMesocycleWeek: jest.fn(),
  createWorkout: jest.fn(),
}));
jest.mock('../lib/sessionAdjustments', () => ({ computeAndLogSessionAdjustments: jest.fn(async () => null) }));

import fs from 'fs';
import path from 'path';
import { commitSessionStart, NO_READINESS } from '../lib/sessionStart';
import { resolveProgrammePosition } from '../lib/programmePosition';
import { buildPlanWeekSummary } from '../lib/progress/planWeek';
import { localDayKey } from '../lib/dayKey';

// eslint-disable-next-line global-require
const db = require('../lib/database');

// Tuesday 29 Sep 2026, 10:00: calendar week 4, but plan week 3 still owes Lower B.
const NOW = new Date(2026, 8, 29, 18, 0, 0).getTime();
const day = (m, d, h = 10) => new Date(2026, m, d, h, 0, 0).getTime();
const ROUTINES = ['r_ua', 'r_la', 'r_ub', 'r_lb'].map((id, position) => ({ id, name: id.toUpperCase(), position }));
const WEEKS = Array.from({ length: 6 }, (_, i) => ({ id: `wk_${i + 1}`, week_index: i + 1 }));
const w = (weekId, routineId, startedAt) => ({
  id: `w_${weekId}_${routineId}`, routine_id: routineId, mesocycle_week_id: weekId, is_completed: 1, deleted_at: null, started_at: startedAt,
});

function setup(workouts) {
  db.getActivePlan.mockResolvedValue({ id: 'plan_1' });
  db.getRoutinesForPlan.mockResolvedValue(ROUTINES);
  db.getAllMesocyclesForUser.mockResolvedValue([{
    id: 'blk_1', isActive: 1, deletedAt: null, createdAt: 1, plannedWeeks: 6, durationWeeks: 6, deloadWeek: 6, progressionAnchorWeek: 1,
  }]);
  db.getMesocycleWeeks.mockResolvedValue(WEEKS);
  db.getBlockTrainingData.mockResolvedValue({ workouts, sets: [] });
  db.getLiveSessionResolutions.mockResolvedValue([]);
  db.getCurrentMesocycleWeek.mockResolvedValue({
    weekIndex: 4, isDeload: false, awaitingDecision: false, mesocycleId: 'blk_1', plannedWeeks: 6, deloadWeek: 6,
  });
  db.createWorkout.mockImplementation(async (userId, routineId, opts) => ({ id: 'w_new', routineId, mesocycleWeekId: opts?.mesocycleWeekId }));
}

// Weeks 1 and 2 done; week 3's first three sessions done, Lower B still owed.
const lagging = () => [
  ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_1', r, day(8, 1 + i))),
  ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_2', r, day(8, 8 + i))),
  ...['r_ua', 'r_la', 'r_ub'].map((r, i) => w('wk_3', r, day(8, 21 + i))),
];

// The pending each door builds: a routine and its exercises, never a week of its own.
const DOORS = [
  { door: 'Plan detail', file: 'screens/PlanDetailScreen.js', pending: { routineId: 'r_lb', initialExercises: [], routineName: 'Lower B' } },
  { door: 'Plans template start', file: 'screens/PlansScreen.js', from: 'async function handleStartTemplate', pending: { routineId: 'r_lb', initialExercises: [], routineName: 'Lower B' } },
  { door: 'Routine detail', file: 'screens/RoutineDetailScreen.js', pending: { routineId: 'r_lb', initialExercises: [], routineName: 'Lower B' } },
  { door: 'Repeat', file: 'hooks/useRepeatSession.js', pending: { routineId: 'r_lb', initialExercises: [] } },
];

async function start(pending) {
  return commitSessionStart({
    userId: 'u1', pending, intent: null, readiness: NO_READINESS,
    startWorkout: jest.fn(), setSessionAdjustments: jest.fn(), navigation: { navigate: jest.fn() },
  });
}

beforeEach(() => jest.clearAllMocks());

describe('a door with no programme week files the session under the week that owes it', () => {
  test.each(DOORS)('$door: Lower B started while week 3 owes it counts in week 3, and the card does not call it extra', async ({ pending }) => {
    setup(lagging());
    const workout = await start(pending);
    expect(db.createWorkout.mock.calls[0][2].mesocycleWeekId).toBe('wk_3');
    expect(workout.mesocycleWeekId).toBe('wk_3');

    // Finished on Tuesday: the real resolver and the card now see the plan's Lower B.
    setup([...lagging(), w('wk_3', 'r_lb', day(8, 29))]);
    const position = await resolveProgrammePosition('u1');
    const vm = buildPlanWeekSummary({ position, completedDays: [localDayKey(day(8, 29))], now: NOW });
    // Week 3 closed with this session, so the card is on week 4 and says the Tuesday cell counted towards week 3.
    expect(vm.subline).toContain("Tuesday's workout counted towards week 3");
    expect(vm.subline).not.toMatch(/outside your plan|extra workout/);
    expect(vm.subline).not.toMatch(/outside your plan|extra session/);
  });

  test.each(DOORS)('$door (calendar attribution, the bug): the same session filed under week 4 is NOT matched', async () => {
    // Pins what the producer prevents: a Lower B attributed to wk_4 leaves week 3 owing Lower B.
    setup([...lagging(), w('wk_4', 'r_lb', day(8, 29))]);
    const position = await resolveProgrammePosition('u1');
    expect(position.nextSession?.routineId ?? position.sessions.find((s) => s.state === 'outstanding')?.routineId).toBe('r_lb');
  });

  test.each(DOORS)('$door: every door leaves the week to the producer', ({ file, from }) => {
    const whole = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const src = from ? whole.slice(whole.indexOf(from)) : whole;
    const begins = (src.match(/sessionStart\.begin\(\{[^}]*\}\)/g) ?? []).slice(0, from ? 1 : undefined);
    expect(begins.length).toBeGreaterThan(0);
    for (const call of begins) expect(call).not.toMatch(/mesocycleWeekId/);
  });
});

describe('what keeps the calendar attribution (an extra, said as an extra)', () => {
  test('a repeat of a routine already counted this plan week', async () => {
    setup(lagging());
    await start({ routineId: 'r_ua', initialExercises: [] });
    expect(db.createWorkout.mock.calls[0][2].mesocycleWeekId).toBeUndefined();
  });

  test('a blank workout (no routine)', async () => {
    setup(lagging());
    await start({ routineId: null, initialExercises: [] });
    expect(db.createWorkout.mock.calls[0][2].mesocycleWeekId).toBeUndefined();
  });

  test('an unreadable position is not evidence', async () => {
    setup(lagging());
    db.getActivePlan.mockRejectedValue(new Error('db down'));
    await start({ routineId: 'r_lb', initialExercises: [] });
    expect(db.createWorkout.mock.calls[0][2].mesocycleWeekId).toBeUndefined();
  });

  test('a door that already holds the programme week keeps it', async () => {
    setup(lagging());
    await start({ routineId: 'r_lb', initialExercises: [], mesocycleWeekId: 'wk_3' });
    expect(db.createWorkout.mock.calls[0][2].mesocycleWeekId).toBe('wk_3');
  });
});
