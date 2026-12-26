/**
 * Pins LOC-1163 (owner rows R158, R200, R202): Today and Progress read ONE weekly workout count. Before the fix
 * each screen built "N of M" from its own formula (Today from programmePosition.execution, Progress from
 * buildPlanWeekSummary), so the two could disagree and the no-plan case differed. Behaviour is tested on the real
 * producer in both states; the source guard fails if either screen goes back to its own count.
 */
const fs = require('fs');
const path = require('path');
const { weeklyWorkoutCount } = require('../weeklyWorkoutCount');
const { trainingWeekFigures } = require('../progressHome');
const { SESSION_STATE } = require('../../blockProgression');

const S = SESSION_STATE;
const sessions = (states) => states.map((state, i) => ({ routineId: `r${i}`, state }));

describe('weeklyWorkoutCount', () => {
  test('with a live plan week: "<done> of <N>", the ring, and ended-early counted as done (LOC-1118)', () => {
    const position = { sessions: sessions([S.COMPLETED, S.ENDED_EARLY, S.OUTSTANDING, S.SKIPPED_BY_USER]) };
    const c = weeklyWorkoutCount({ position, calendarCount: 9 });
    expect(c).toMatchObject({ done: 2, of: 4, hasPlan: true, value: '2 of 4', ring: [2, 4] });
  });

  test('with no plan: the calendar count, no "of N", no ring', () => {
    expect(weeklyWorkoutCount({ position: null, calendarCount: 3 }))
      .toMatchObject({ done: 3, of: null, hasPlan: false, value: '3', ring: null, label: 'Workouts this week' });
  });

  test('a finished block awaiting a decision claims no plan week, only the calendar count', () => {
    const position = { sessions: sessions([S.COMPLETED, S.OUTSTANDING]) };
    expect(weeklyWorkoutCount({ position, finished: true, calendarCount: 1 }).of).toBeNull();
  });

  test('Progress draws exactly what the producer returns', () => {
    const position = { sessions: sessions([S.COMPLETED, S.OUTSTANDING, S.OUTSTANDING, S.OUTSTANDING]) };
    const c = weeklyWorkoutCount({ position });
    expect(trainingWeekFigures(c, null).workouts).toEqual({ value: c.value, label: c.label, ring: c.ring });
    expect(c.value).toBe('1 of 4');
  });
});

describe('Train and Consistency plan-week card: no-plan count is the shared calendar count', () => {
  const { buildPlanWeekSummary } = require('../planWeek');
  test('an unfinished workout with a set does not make Train say more than Today and Progress', () => {
    const now = Date.now();
    const sets = [{ workoutId: 'a', createdAt: now }, { workoutId: 'b', createdAt: now }, { workoutId: 'c', createdAt: now }];
    // three workouts have sets this week, two are finished: the shared count (getWeeklySessionStats.finished) is 2.
    const card = buildPlanWeekSummary({ position: null, sets, calendarCount: 2, now });
    expect(card.done).toBe(2);
    expect(card.hasPlan).toBe(false);
  });
  test('a finished block reads the calendar count, as Today and Progress do', () => {
    const position = { sessions: sessions([S.COMPLETED, S.OUTSTANDING]) };
    expect(buildPlanWeekSummary({ position, finished: true, calendarCount: 3 })).toMatchObject({ hasPlan: false, done: 3 });
  });
  test('with a plan the card takes done and required from the producer', () => {
    const position = { sessions: sessions([S.COMPLETED, S.ENDED_EARLY, S.OUTSTANDING]) };
    expect(buildPlanWeekSummary({ position, calendarCount: 9 })).toMatchObject({ done: 2, required: 3 });
  });
});

describe('source guard: every reader of the weekly workout count feeds the producer the same inputs', () => {
  const root = path.join(__dirname, '..', '..', '..');
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const FINISHED = /finished: !!(?:currentMesoWeek|mesoWeek)\??\.awaitingDecision/;
  const SURFACES = {
    Today: 'components/home/TodayRedesign.js',
    'Progress hook': 'hooks/useProgressTab.js',
    Widget: 'lib/widgets/writer.js',
  };

  test.each(Object.entries(SURFACES))('%s calls the producer with the meso week\'s own finished fact (never a card-state flag)', (_n, rel) => {
    const src = read(rel);
    expect(src).toMatch(/weeklyWorkoutCount\(/);
    const call = src.slice(src.indexOf('weeklyWorkoutCount({'));
    expect(call.slice(0, 400)).toMatch(FINISHED);
    expect(call.slice(0, 400)).not.toMatch(/finished: blockAwaitingDecision/);
  });

  test('the calendar figure comes from the one reader (Today, the progress data hook, the widget)', () => {
    expect(read('screens/HomeScreen.js')).toMatch(/readCalendarWeekWorkouts\(/);
    expect(read('hooks/useProgressData.js')).toMatch(/readCalendarWeekWorkouts\(/);
    expect(read('lib/widgets/writer.js')).toMatch(/stats\?\.finished/);
  });

  test('every plan-week card builder passes the shared calendarCount, and no screen keeps its own count', () => {
    for (const rel of ['hooks/useTrainWeek.js', 'hooks/useProgressTab.js', 'screens/ConsistencyScreen.js']) {
      expect(read(rel)).toMatch(/buildPlanWeekSummary\([\s\S]*?calendarCount: calendarWeekCount/);
    }
    expect(read('components/home/TodayRedesign.js')).not.toMatch(/execution\??\.(finished|completed)/);
    expect(read('components/progress/ProgressHome.js')).not.toMatch(/trainingWeekFigures\(planWeek/);
  });
});

describe('planned workouts and extras are said apart (defect seen on c923a04af)', () => {
  const { buildPlanWeekSummary } = require('../planWeek');
  const now = new Date(2026, 8, 18, 12).getTime(); // Friday
  const at = (day) => new Date(2026, 8, day, 9).getTime();
  const position = {
    activeWeekIndex: 2,
    sessions: ['a', 'b', 'c'].map((r, i) => ({ routineId: r, state: S.COMPLETED, workoutId: `w${i}` })),
    blockWorkouts: [
      ...['a', 'b', 'c'].map((r, i) => ({ id: `w${i}`, routineId: r, startedAt: at(14 + i), weekIndex: 2 })),
      { id: 'x', routineId: 'a', startedAt: at(17), weekIndex: 2 },
    ],
  };

  test('3 of 3, plus 1 extra: the same on Today, Progress and the plan-week card', () => {
    const c = weeklyWorkoutCount({ position, now });
    expect(c).toMatchObject({ done: 3, of: 3, extra: 1, value: '3 of 3', label: 'Plus 1 extra' });
    expect(trainingWeekFigures(c, null).workouts.label).toBe('Plus 1 extra');
    expect(buildPlanWeekSummary({ position, now })).toMatchObject({ headlineNumber: '3 of 3', headlineWords: 'workouts', accountNote: 'Thursday\'s workout was an extra workout' });
  });

  test('no extra, no words', () => {
    const c = weeklyWorkoutCount({ position: { ...position, blockWorkouts: position.blockWorkouts.slice(0, 3) }, now });
    expect(c).toMatchObject({ extra: 0, label: 'Workouts' });
  });
});

// Device walk 2026-12-26: the week card was stale after a workout finished offline. Saving a finished workout on the
// phone now says so, and Today reads its week again on that, never on a sync.
describe('a finished workout saved on the phone refreshes the week card', () => {
  test('the signal reaches a listener until it unsubscribes, and a throwing listener never fails the save', () => {
    const { subscribeWorkoutSaved, notifyWorkoutSaved } = require('../../workoutSaved');
    const fn = jest.fn();
    const offBad = subscribeWorkoutSaved(() => { throw new Error('x'); });
    const off = subscribeWorkoutSaved(fn);
    expect(() => notifyWorkoutSaved()).not.toThrow();
    off(); offBad();
    notifyWorkoutSaved();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('the database raises it on a completion, and Today listens and re-reads both figures', () => {
    const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
    expect(read('database.js')).toMatch(/data\?\.isCompleted === 1\)\) return;\s*notifyWorkoutSaved\(\);/);
    const home = read('..', 'screens', 'HomeScreen.js');
    expect(home).toMatch(/subscribeWorkoutSaved\(\(\) => \{\s*readCalendarWeekWorkouts\(user\.id\)\.then\(setCalendarWeekCount\)[\s\S]{0,200}resolveProgrammePosition\(user\.id\)/);
  });
});
