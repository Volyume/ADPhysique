/**
 * trainDisplay (LOC-864, piece 7): the words the Train tab and the Training blocks screen say. Written to fail
 * against the raw codes and bare decimals they replace (F-158: "upper_lower · 4 workouts", "Week 2 of 6 ·
 * hypertrophy", "1.4 Soreness"), and against a skipped workout reading as done.
 */
const { SESSION_STATE } = require('../blockProgression');
const {
  buildWorkoutSequence, blockProgress, recentSessionDetail, splitName, focusName, recoveryReading, noPlanWeekLine,
} = require('../trainDisplay');

const S = (name, order, state, routineId = `r${order}`) => ({ routineId, name, order, state });

describe('buildWorkoutSequence', () => {
  const sessions = [
    S('Upper A', 1, SESSION_STATE.COMPLETED),
    S('Lower A', 2, SESSION_STATE.SKIPPED_BY_USER),
    S('Upper B', 3, SESSION_STATE.OUTSTANDING),
    S('Lower B', 4, SESSION_STATE.OUTSTANDING),
  ];
  const position = { sessions, nextSession: sessions[2] };

  test('programme order, done and next marked, the rest still to do', () => {
    const seq = buildWorkoutSequence(position, { r1: 6, r3: 5 });
    expect(seq.map((x) => x.state)).toEqual(['done', 'todo', 'next', 'todo']);
    expect(seq.map((x) => x.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B']);
    expect(seq[0].detail).toBe('Completed · 6 exercises');
    expect(seq[2].detail).toBe('Next workout · 5 exercises');
  });
  test('an ended-early workout was finished so it is done and says so; a skipped one is not done', () => {
    const seq = buildWorkoutSequence({ sessions: [S('A', 1, SESSION_STATE.ENDED_EARLY)], nextSession: null });
    expect(seq[0].state).toBe('done');
    expect(seq[0].detail).toBe('Completed, ended early');
    expect(buildWorkoutSequence(position)[1].state).toBe('todo');
    expect(buildWorkoutSequence(position)[1].detail).toBe('Skipped');
  });
  test('no position, no sessions: nothing drawn', () => {
    expect(buildWorkoutSequence(null)).toEqual([]);
    expect(buildWorkoutSequence({ sessions: [] })).toEqual([]);
  });
});

describe('blockProgress', () => {
  test('the three states in plain words and the bar numbers', () => {
    expect(blockProgress({ status: 'accumulation', currentWeek: 3, totalWeeks: 8 })).toEqual({ label: 'Week 3 of 8', total: 8, done: 2, current: true });
    expect(blockProgress({ status: 'recovery', currentWeek: 6, totalWeeks: 6 }).label).toBe('Recovery week, week 6 of 6');
    expect(blockProgress({ status: 'completed_awaiting_decision', currentWeek: 6, totalWeeks: 6 })).toEqual({ label: 'Block finished', total: 6, done: 6, current: false });
    expect(blockProgress(null)).toBeNull();
  });
});

describe('recentSessionDetail', () => {
  test('date, minutes and sets, each left out when it has no value', () => {
    const at = new Date(2026, 11, 1, 10).getTime();
    expect(recentSessionDetail({ startedAt: at, durationMinutes: 52 }, 18)).toBe('Tue 1 Dec · 52 min · 18 sets');
    expect(recentSessionDetail({ startedAt: at }, 1)).toBe('Tue 1 Dec · 1 set');
    expect(recentSessionDetail({ startedAt: at, durationMinutes: 0 }, 0)).toBe('Tue 1 Dec · Under 1 min');
    expect(recentSessionDetail({ startedAt: at, durationMinutes: null }, 0)).toBe('Tue 1 Dec');
    expect(recentSessionDetail({}, 3)).toBe('3 sets');
  });
});

describe('F-158 words for codes', () => {
  test('a split code is a name, never the raw code', () => {
    expect(splitName('upper_lower')).not.toContain('_');
    expect(splitName('some_new_split')).toBe('Some new split');
    expect(splitName(null)).toBe('');
  });
  test('a focus is words; an unknown one is sentence-cased, never raw', () => {
    expect(focusName('hypertrophy')).toBe('Muscle building');
    expect(focusName('lean_gain')).toBe('Lean gain');
    expect(focusName('')).toBe('');
  });
  test('a recovery average carries its scale and a word', () => {
    expect(recoveryReading(1.4)).toBe('1.4 of 5, low');
    expect(recoveryReading(3)).toBe('3.0 of 5, moderate');
    expect(recoveryReading(4.2)).toBe('4.2 of 5, high');
    expect(recoveryReading(null)).toBeNull();
  });
});

describe('F-158 on the Training blocks screen (source guard: the screen mounts the whole database graph)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'screens', 'MesocycleBuilderScreen.js'), 'utf8');
  test('no raw split or focus code, no bare decimal, no second Active card', () => {
    expect(src).not.toMatch(/\{activePlan\.splitType \? `\$\{activePlan\.splitType\}/);
    expect(src).not.toMatch(/\{meso\.focus\}<\/Text>/);
    expect(src).not.toMatch(/\.toFixed\(1\)\}<\/Text>/);
    expect(src).not.toContain('>Active</Text>');
    // LOC-1117: the open Current block header carries the name and the week once; no dashboard identity block.
    expect(src).not.toContain('showIdentity');
    expect(src).toContain('<SegmentBar total={totalWeeks}');
    expect(src).toContain('recoveryReading(value)');
  });
});

describe('noPlanWeekLine (F-156)', () => {
  test('a count above zero is one line; zero draws nothing, never a big "0 sessions"', () => {
    expect(noPlanWeekLine({ done: 2, headlineNumber: '2', headlineWords: 'sessions so far this week' })).toBe('2 sessions so far this week');
    expect(noPlanWeekLine({ done: 0, headlineNumber: '0', headlineWords: 'sessions so far this week' })).toBeNull();
    expect(noPlanWeekLine(null)).toBeNull();
  });
});
