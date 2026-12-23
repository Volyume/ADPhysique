// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * planWeek.carriedWeek.loc1118.test.js - LOC-1118 owner requirement 2: the "Your plan week" card's headline,
 * sentence and seven day cells must never contradict each other.
 *
 * Every lit cell and every counted session is accounted for in words, from the position's own ledger: a workout of
 * this plan week (the count), a workout attributed to an EARLIER plan week, any other workout (blank or a repeat),
 * and a counted session done before this calendar week.
 *
 * Drives the REAL `resolveProgrammePosition` (mocked database, the row shapes production stores, as
 * blockProgression.production.test.js does) into `buildPlanWeekSummary`. The resolver moves the programme on the
 * moment an earlier plan week closes, so a Monday workout that finished week 3 lights a Monday cell on a card
 * whose count is week 4 ("3 of 4" beside Mon Tue Thu Sat). The card must say so in words, from the resolver's
 * own attribution (each workout's plan week), never by matching dates.
 */
jest.mock('../lib/database', () => ({
  getActivePlan: jest.fn(),
  getRoutinesForPlan: jest.fn(),
  getAllMesocyclesForUser: jest.fn(),
  getMesocycleWeeks: jest.fn(),
  getBlockTrainingData: jest.fn(),
  getLiveSessionResolutions: jest.fn(),
  getCurrentMesocycleWeek: jest.fn(),
}));

import { resolveProgrammePosition } from '../lib/programmePosition';
import { buildPlanWeekSummary } from '../lib/progress/planWeek';
import { localDayKey } from '../lib/dayKey';

// eslint-disable-next-line global-require
const db = require('../lib/database');

// Saturday 3 Oct 2026, 18:00 local: the calendar week runs Mon 28 Sep .. Sun 4 Oct, plan week 4.
const NOW = new Date(2026, 9, 3, 18, 0, 0).getTime();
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
}

// Weeks 1 and 2 done long ago; week 3's first three sessions last week, its fourth on THIS Monday.
const earlier = () => [
  ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_1', r, day(8, 1 + i))),
  ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_2', r, day(8, 8 + i))),
  ...['r_ua', 'r_la', 'r_ub'].map((r, i) => w('wk_3', r, day(8, 21 + i))),
  w('wk_3', 'r_lb', day(8, 28)),
];

// Weeks 1 to 3 done in full long before this calendar week.
const earlierThrough3NotMonday = () => [
  ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_1', r, day(8, 1 + i))),
  ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_2', r, day(8, 8 + i))),
  ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_3', r, day(8, 21 + i))),
];

async function card(workouts, completedDays) {
  setup(workouts);
  const position = await resolveProgrammePosition('u1');
  return { position, vm: buildPlanWeekSummary({ position, completedDays: completedDays.map(localDayKey), now: NOW }) };
}

beforeEach(() => jest.clearAllMocks());

describe('the plan-week card explains this week\'s workouts that finished an earlier plan week', () => {
  test('week 3 closed on Monday, week 4 done Tue, Thu, Sat: "3 of 4" beside four cells says Monday finished week 3', async () => {
    const wk4 = [w('wk_4', 'r_ua', day(8, 29)), w('wk_4', 'r_la', day(9, 1)), w('wk_4', 'r_ub', day(9, 3))];
    const { position, vm } = await card([...earlier(), ...wk4], [day(8, 28), day(8, 29), day(9, 1), day(9, 3)]);
    expect(position.activeWeekIndex).toBe(4);
    expect(position.calendarWeekIndex).toBe(4);
    expect(vm.headlineNumber).toBe('3 of 4');
    expect(vm.trainedDays).toEqual(['mon', 'tue', 'thu', 'sat']);
    expect(vm.subline).toContain("Monday's workout counted towards week 3");
    expect(vm.accessibilityLabel).toContain("Monday's workout counted towards week 3");
  });

  test('week 4 done on Tuesday only: "1 of 4" beside Mon and Tue says Monday finished week 3', async () => {
    const { vm } = await card([...earlier(), w('wk_4', 'r_ua', day(8, 29))], [day(8, 28), day(8, 29)]);
    expect(vm.headlineNumber).toBe('1 of 4');
    expect(vm.trainedDays).toEqual(['mon', 'tue']);
    expect(vm.subline).toContain("Monday's workout counted towards week 3");
  });

  test('a blank workout on Wednesday: "2 of 4" beside Tue, Wed, Thu says Wednesday was not one of the plan\'s sessions', async () => {
    const blank = { ...w('wk_4', 'r_x', day(8, 30)), id: 'w_blank', routine_id: null };
    const { vm } = await card(
      [...earlierThrough3NotMonday(), w('wk_4', 'r_ua', day(8, 29)), w('wk_4', 'r_la', day(9, 1)), blank],
      [day(8, 29), day(8, 30), day(9, 1)],
    );
    expect(vm.headlineNumber).toBe('2 of 4');
    expect(vm.trainedDays).toEqual(['tue', 'wed', 'thu']);
    expect(vm.subline).toContain("Wednesday's workout was outside your plan");
  });

  test('a repeat of a session already counted is not a plan session either, and an extra in a finished earlier week says "counted towards", never "finished"', async () => {
    const repeat = { ...w('wk_4', 'r_ua', day(9, 1)), id: 'w_repeat' };
    const extraOldWeek = { ...w('wk_2', 'r_la', day(8, 28)), id: 'w_extra_wk2' };
    const { vm } = await card(
      [...earlierThrough3NotMonday(), extraOldWeek, w('wk_4', 'r_ua', day(8, 29)), repeat],
      [day(8, 28), day(8, 29), day(9, 1)],
    );
    expect(vm.headlineNumber).toBe('1 of 4');
    expect(vm.subline).toContain("Monday's workout counted towards week 2");
    expect(vm.subline).toContain("Thursday's workout was an extra workout");
    expect(vm.subline).not.toMatch(/finished week/);
  });

  test('sessions of the plan week done before this calendar week are counted in words: "3 of 4" with no cell lit', async () => {
    // Calendar week 4 (Mon 28 Sep) but the programme is still on week 3: three of its sessions were done last week.
    const rows = [
      ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_1', r, day(8, 1 + i))),
      ...['r_ua', 'r_la', 'r_ub', 'r_lb'].map((r, i) => w('wk_2', r, day(8, 8 + i))),
      ...['r_ua', 'r_la', 'r_ub'].map((r, i) => w('wk_3', r, day(8, 21 + i))),
    ];
    const { position, vm } = await card(rows, []);
    expect(position.activeWeekIndex).toBe(3);
    expect(vm.headlineNumber).toBe('3 of 4');
    expect(vm.trainedDays).toEqual([]);
    expect(vm.subline).toContain('3 workouts were done before this week');
  });

  test('nothing to account for: no extra words', async () => {
    const rows = [...earlierThrough3NotMonday(), w('wk_4', 'r_ua', day(8, 29))];
    const { vm } = await card(rows, [day(8, 29)]);
    expect(vm.headlineNumber).toBe('1 of 4');
    expect(vm.subline).toBe('in week 4 of your plan · R_LA is next');
  });
});
