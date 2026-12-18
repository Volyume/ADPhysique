/**
 * LOC-1118 (owner, 14 Dec 2026): "I edit the session at times (swap exercises, extra sets) but that
 * shouldn't mean the session doesn't count." A session the lifter finished counts as done on every surface,
 * including one the finish prompt recorded as ended early.
 *
 * Pins, as source guards: getWeeklySessionStats returns a lifter-facing `finished` that does not drop an
 * ended-early session, the screens that print "N of M sessions" read it, and the engine input
 * (CoachOutputScreen's sessionsCompleted into runWeeklyCoach) still reads the evidence-only `completed`, so
 * no coaching output changes. Swap, extra sets and a planned exercise left untouched are pinned at the producer
 * of `ended_early` (classifyFinish) in finishedSession.producer.loc1118.test.js; the resolver is pinned in
 * blockProgression.test.js (CASE 9, CASE 22) and progress/__tests__/planWeek.test.js (that file's CASE 9 covers
 * the routine match only).
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');

describe('LOC-1118: a finished session counts', () => {
  test('getWeeklySessionStats returns `finished` and its query has no ended-early exclusion', () => {
    const src = read('src/lib/database.js');
    const m = src.match(/SELECT COUNT\(\*\) AS finished FROM workouts[\s\S]*?\[userId, weekStartMs, weekEnd\]/);
    expect(m).not.toBeNull();
    expect(m[0]).not.toMatch(/ended_early/);
    expect(m[0]).toMatch(/workout_sets/);
    // RE-POINTED (release audit N-02): with a plan the count is the distinct plan sessions finished; without one it is
    // still the raw finished count, never below the evidence count.
    expect(src).toMatch(/finishedWorkouts = Math\.max\(completed, finishedRow\?\.finished \?\? completed\)/);
  });

  test.each([
    ['src/screens/CoachReviewScreen.js', /sessionStats\?\.finished/],
    ['src/lib/weeklyStory.js', /sessionStats\?\.finished/],
    ['src/lib/widgets/writer.js', /stats\?\.finished/],
    ['src/screens/WeeklyCheckInScreen.js', /sessions\?\.finished/],
    ['src/screens/CoachOutputScreen.js', /sessionStats\.finished/],
    ['src/screens/CoachOutputScreen.js', /completedSessions: sessionStats\.finished/],
    // RE-POINTED (LOC-1349): since LOC-1163 Today draws the shared weekly count, whose one calendar reader takes the finished figure.
    ['src/lib/progress/calendarWeekWorkouts.js', /stats\?\.finished \?\? stats\?\.completed/],
    ['src/components/home/TodayRedesign.js', /weeklyWorkoutCount\(/],
  ])('%s reads the lifter-facing count', (file, re) => {
    expect(read(file)).toMatch(re);
  });

  test('the engine input still reads the evidence-only count', () => {
    expect(read('src/screens/CoachOutputScreen.js')).toMatch(/sessionsCompleted: sessionStats\.completed,/);
  });
});
