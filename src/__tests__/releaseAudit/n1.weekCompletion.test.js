/**
 * RELEASE AUDIT N1: week completion ("4 of 4") and the week boundary.
 *
 * Approved rules cited:
 *  - LOC-1118 (owner, 14 Dec 2026), weeklyWorkoutCount.js and blockProgression.js executionSummary:
 *    "N of M" is distinct REQUIRED plan sessions the lifter finished (completed, or ended early) over the plan
 *    week's required sessions. A skipped or outstanding session is not done.
 *  - CLAUDE.md section 3 (IDs/dates): the week is the UK-local week, starting MONDAY (dayKey.localWeekStartMs).
 *  - LS-06 (dayKey.js): the next Monday is found by calendar arithmetic, so a clock-change week is 167h or 169h.
 *
 * Expected values below are worked by hand in the comments; production code is never asked for an expected value.
 * Run with TZ=Europe/London.
 */
const fs = require('fs');
const path = require('path');
import { resolveWeekSessions, executionSummary } from '../../lib/blockProgression';
import { weeklyWorkoutCount } from '../../lib/progress/weeklyWorkoutCount';
import { buildPlanWeekSummary, sessionsThisWeek } from '../../lib/progress/planWeek';
import { localWeekStartMs, localWeekEndMs } from '../../lib/dayKey';

const { runUnderTz } = require('./_tz');
const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');

const routines = [
  { id: 'rA', name: 'Upper A', position: 0 },
  { id: 'rB', name: 'Lower A', position: 1 },
  { id: 'rC', name: 'Upper B', position: 2 },
  { id: 'rD', name: 'Lower B', position: 3 },
];
const W1 = 'week-1';
const wk = (id, routineId, extra = {}) => ({
  id, routineId, mesocycleWeekId: W1, isCompleted: 1, deletedAt: null, startedAt: 1, ...extra,
});
const positionFor = (workouts, resolutions = []) => {
  const sessions = resolveWeekSessions({ weekId: W1, routines, workouts, resolutions });
  return { sessions, execution: executionSummary(sessions), weekResolved: true };
};

describe('N1 plan-week count: "4 of 4" on every surface that reads the one producer', () => {
  const four = [wk('w1', 'rA'), wk('w2', 'rB'), wk('w3', 'rC'), wk('w4', 'rD')];

  test('four distinct scheduled sessions done read "4 of 4" (Today ring, Progress, Train card, widget)', () => {
    const pos = positionFor(four);
    // Hand: 4 required routines, each with 1 completed workout in week-1 -> finished 4, required 4.
    const c = weeklyWorkoutCount({ position: pos });
    expect(c.value).toBe('4 of 4');
    expect(c.ring).toEqual([4, 4]);
    // Train / Progress plan-week card
    const s = buildPlanWeekSummary({ position: pos, now: new Date(2026, 9, 1, 14).getTime() });
    expect(s.headlineNumber).toBe('4 of 4');
  });

  test('the same session done twice (duplicate) counts once: 3 distinct of 4', () => {
    // Hand: rA done twice (w1, w1b), rB, rC done, rD not -> distinct finished = 3 (A, B, C); required 4.
    const pos = positionFor([wk('w1', 'rA'), wk('w1b', 'rA'), wk('w2', 'rB'), wk('w3', 'rC')]);
    expect(weeklyWorkoutCount({ position: pos }).value).toBe('3 of 4');
  });

  test('an extra unplanned (blank) session is not a required session: still 4 of 4, never "5 of 4"', () => {
    // Hand: four routines done = 4; the blank workout has routineId null so it matches no required session.
    const pos = positionFor([...four, wk('w5', null)]);
    expect(weeklyWorkoutCount({ position: pos }).value).toBe('4 of 4');
  });

  test('a missed session leaves 3 of 4', () => {
    const pos = positionFor(four.slice(0, 3));
    expect(weeklyWorkoutCount({ position: pos }).value).toBe('3 of 4');
  });

  test('a deleted session is not counted: 3 of 4', () => {
    // Hand: w4 carries deletedAt, so rD is outstanding; finished = 3.
    const pos = positionFor([...four.slice(0, 3), wk('w4', 'rD', { deletedAt: 5 })]);
    expect(weeklyWorkoutCount({ position: pos }).value).toBe('3 of 4');
  });

  test('a session edited to another day stays in its plan week (plan count is keyed by week id, not date)', () => {
    // Hand: moving startedAt from Tue to Fri changes no (weekId, routineId) pair; count stays 4 of 4.
    const moved = four.map((w, i) => (i === 1 ? { ...w, startedAt: 9_999_999_999 } : w));
    expect(weeklyWorkoutCount({ position: positionFor(moved) }).value).toBe('4 of 4');
  });

  test('a session ended early counts as finished (LOC-1118): 4 of 4', () => {
    // Hand: rD has a completed workout w4 plus an ended_early resolution naming w4. executionSummary.finished =
    // completed (3) + endedEarly (1) = 4.
    const res = [{ mesocycleWeekId: W1, routineId: 'rD', resolution: 'ended_early', workoutId: 'w4', updatedAt: 10 }];
    const pos = positionFor(four, res);
    expect(pos.execution.endedEarly).toBe(1);
    expect(weeklyWorkoutCount({ position: pos }).value).toBe('4 of 4');
  });

  test('a skipped session is resolved but not done: 3 of 4', () => {
    const res = [{ mesocycleWeekId: W1, routineId: 'rD', resolution: 'skipped_by_user', updatedAt: 10 }];
    expect(weeklyWorkoutCount({ position: positionFor(four.slice(0, 3), res) }).value).toBe('3 of 4');
  });
});

describe('N1 week boundary: Monday 00:00 UK-local, the same helper everywhere', () => {
  test('TZ is Europe/London for this suite', () => {
    expect(process.env.TZ).toBe('Europe/London');
  });

  test('Sunday 23:59 belongs to the old week, Monday 00:01 to the new (ordinary week, 12 Oct 2026)', () => {
    // 11 Oct 2026 is a Sunday (BST, UTC+1). Sunday 23:59 BST = 22:59Z. Week start = Mon 5 Oct 00:00 BST = 4 Oct 23:00Z.
    const sun = new Date(2026, 9, 11, 23, 59).getTime();
    expect(localWeekStartMs(sun)).toBe(Date.UTC(2026, 9, 4, 23, 0));
    // Monday 12 Oct 00:01 BST starts the week of 12 Oct 00:00 BST = 11 Oct 23:00Z.
    const mon = new Date(2026, 9, 12, 0, 1).getTime();
    expect(localWeekStartMs(mon)).toBe(Date.UTC(2026, 9, 11, 23, 0));
  });

  test('spring change 29 Mar 2026: week of 23 Mar is 167h; Sun 23:59 and Mon 00:01 land in different weeks', () => {
    // Mon 23 Mar 00:00 GMT = 23 Mar 00:00Z. Next Monday 30 Mar 00:00 BST = 29 Mar 23:00Z.
    // Length = 6 days 23h = 167h. (29 Mar 00:00Z to 23:00Z is 23h; 6*24 = 144; 144+23 = 167.)
    const start = Date.UTC(2026, 2, 23, 0, 0);
    const end = Date.UTC(2026, 2, 29, 23, 0);
    expect((end - start) / 3600000).toBe(167);
    // Sunday 29 Mar 23:59 BST = 22:59Z -> inside the week of 23 Mar.
    const sun = Date.UTC(2026, 2, 29, 22, 59);
    expect(localWeekStartMs(sun)).toBe(start);
    expect(localWeekEndMs(sun)).toBe(end);
    // Monday 30 Mar 00:01 BST = 29 Mar 23:01Z -> new week starting 29 Mar 23:00Z.
    const mon = Date.UTC(2026, 2, 29, 23, 1);
    expect(localWeekStartMs(mon)).toBe(end);
  });

  test('autumn change 25 Oct 2026: week of 19 Oct is 169h; Sun 23:59 and Mon 00:01 land in different weeks', () => {
    // Mon 19 Oct 00:00 BST = 18 Oct 23:00Z. Mon 26 Oct 00:00 GMT = 26 Oct 00:00Z.
    // Length = 18 Oct 23:00Z -> 26 Oct 23:00Z would be 8 days; to 26 Oct 00:00Z is 7 days minus 23h... worked:
    // 18 Oct 23:00Z + 7*24h = 25 Oct 23:00Z; the end is 26 Oct 00:00Z, which is 1h later = 169h.
    const start = Date.UTC(2026, 9, 18, 23, 0);
    const end = Date.UTC(2026, 9, 26, 0, 0);
    expect((end - start) / 3600000).toBe(169);
    // Sunday 25 Oct 23:59 GMT = 23:59Z -> inside the week of 19 Oct.
    const sun = Date.UTC(2026, 9, 25, 23, 59);
    expect(localWeekStartMs(sun)).toBe(start);
    expect(localWeekEndMs(sun)).toBe(end);
    // Monday 26 Oct 00:01 GMT = 00:01Z -> new week.
    expect(localWeekStartMs(Date.UTC(2026, 9, 26, 0, 1))).toBe(end);
  });

  test('the no-plan calendar count on the clock-change Sunday/Monday pair lands each session in its own week', () => {
    // Hand: one workout Sun 29 Mar 23:30 BST (22:30Z), one Mon 30 Mar 00:30 BST (23:30Z), viewed on Wed 1 Apr.
    // Week of 30 Mar holds only the Monday session -> 1.
    const sets = [
      { workoutId: 'a', createdAt: Date.UTC(2026, 2, 29, 22, 30) },
      { workoutId: 'b', createdAt: Date.UTC(2026, 2, 29, 23, 30) },
    ];
    const wed = Date.UTC(2026, 3, 1, 12, 0);
    expect(sessionsThisWeek(sets, wed)).toBe(1);
    // Viewed on Sat 28 Mar (week of 23 Mar) neither is in the week yet (both are in the future): 0... the
    // Sunday session (22:30Z 29 Mar) is inside that week (ends 22:59Z/23:00Z), the Monday one is not -> 1.
    expect(sessionsThisWeek(sets, Date.UTC(2026, 2, 28, 12, 0))).toBe(1);
  });

  test('device timezone change between logging and viewing: the week follows the clock of the viewing device (by design)', () => {
    // Logged Mon 8 Jun 2026 00:30 BST = Sun 7 Jun 23:30Z. Viewed from London it is week 8 Jun (start 7 Jun 23:00Z).
    const logged = Date.UTC(2026, 5, 7, 23, 30);
    expect(localWeekStartMs(logged)).toBe(Date.UTC(2026, 5, 7, 23, 0));
    // The viewing device's clock is simulated in a child Node process that loads the real dayKey.js source.
    // Hand: 23:30Z Sun 7 Jun = 19:30 EDT Sun 7 Jun (UTC-4), so the NY week starts Mon 1 Jun 00:00 EDT = 1 Jun 04:00Z.
    expect(runUnderTz('America/New_York', 'src/lib/dayKey.js', `localWeekStartMs(${logged})`)).toBe(Date.UTC(2026, 5, 1, 4, 0));
    // Hand: Berlin is UTC+2 in June; 23:30Z = 01:30 Mon 8 Jun there, so the week starts Mon 8 Jun 00:00 CEST = 7 Jun 22:00Z.
    expect(runUnderTz('Europe/Berlin', 'src/lib/dayKey.js', `localWeekStartMs(${logged})`)).toBe(Date.UTC(2026, 5, 7, 22, 0));
    // Consequence: the same session sits in a different week depending on the viewing clock. The rule (dayKey.js:
    // "the user's local Monday") makes this intended; there is no stored per-session week.
  });
});

describe('N1 findings: surfaces that do not read the one count', () => {
  // RELEASE AUDIT FINDING N-01 (repaired; the stored coach output keeps the engine evidence count, history is not rewritten)
  // LOC-1118 says a finished session counts as done "on every surface". The weekly recap SHARE CARD is built from the
  // stored coach output (`weeklyRecapData: output`), whose sessionsCompleted is the engine's evidence count
  // (`sessionStats.completed`, which drops an ended-early session), not `finished`. A four-session week with one session
  // cut short reads "4 of 4" on Today and "3/4" on the share card ("You hit 3 of your 4 sessions").
  test('FINDING N-01: the share card is handed the lifter-facing finished count', () => {
    const src = read('src/screens/CoachOutputScreen.js');
    const m = src.match(/navigation\.navigate\('ShareCard', \{[\s\S]*?\}\);/);
    expect(m).not.toBeNull();
    // Wiring pin only: the behaviour is asserted in n1c.weekCountReaders.test.js (real database, real param builder).
    // `shown` is the same output with a deficit goal and its rate verdict left out for somebody under 18 or at a low BMI
    // (deficitHold.js); it never touches the counts, so the finished count still reaches the card (second half below).
    expect(m[0]).toMatch(/weeklyRecapDataFor\(shown, sessionsFinished\)/);
    expect(src).toMatch(/const shown = reviewShown\(output, deficitHeld\);/);
    const { reviewShown } = require('../../lib/deficitHold');
    const { weeklyRecapDataFor } = require('../../lib/shareCard/greatWeek');
    const stored = { goalPhase: 'mild_cut', weekLabel: 'Week 4 \u00b7 Mild cut', sessionsPlanned: 4, sessionsCompleted: 3, trend: { delta: -0.4, onTarget: true, inBand: true } };
    for (const reason of [null, 'under_18', 'low_bmi']) {
      expect(weeklyRecapDataFor(reviewShown(stored, reason), 4)).toMatchObject({ sessionsCompleted: 4, sessionsPlanned: 4 });
    }
    expect(weeklyRecapDataFor(reviewShown(stored, 'low_bmi'), 4)).toMatchObject({ goalPhase: null, weekLabel: 'Week 4', trend: { onTarget: null, inBand: null } });
  });

  // RELEASE AUDIT FINDING N-02
  // The coach/check-in count is a raw SQL COUNT(*) of workouts in the Monday week (database.js getWeeklySessionStats),
  // not distinct required sessions, while Today/Train/Progress count distinct plan routines. The same session done
  // twice reads "3 of 4" on Today and "4 of 4" in the coach summary; an extra unplanned session reads "5 of 4".
  // Repaired (release audit): behaviour is pinned against a real in-memory database in n1b.weekCountDb.test.js; this
  // guard keeps the distinct-routine count in the stats reader.
  test('FINDING N-02: the calendar-week finished count counts distinct plan sessions, not raw workout rows', () => {
    const src = read('src/lib/database.js');
    const fn = src.slice(src.indexOf('export async function getWeeklySessionStats'), src.indexOf('// True when a workout exists for the given calendar day'));
    expect(fn).toMatch(/COUNT\(DISTINCT routine_id\) AS n FROM workouts/);
    expect(fn).toMatch(/finishedPlanSessions != null \? finishedPlanSessions/);
  });

  test('every other "this week" boundary reads the shared Monday helper, none uses getDay-Sunday weeks', () => {
    for (const f of ['src/lib/progress/calendarWeekWorkouts.js', 'src/lib/weeklyStory.js', 'src/lib/widgets/writer.js']) {
      const src = read(f);
      expect(src).not.toMatch(/getDay\(\)\s*===?\s*0\s*\?\s*0/);
    }
    expect(read('src/lib/progress/calendarWeekWorkouts.js')).toMatch(/localWeekStartMs\(now\)/);
  });
});
