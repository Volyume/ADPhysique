/**
 * Regression guards for the check-in/coach audit fixes whose logic lives in
 * SQLite queries (database.js) or screen load effects (CoachOutputScreen,
 * WeeklyCheckInScreen). Per the repo convention those paths are exercised on
 * device, not under jest (no SQL engine, no native screen mounts here), so
 * these are scoped source guards in the same style as database.writeGuards and
 * the consent-routing guards. Each guard fails if its fix is reverted.
 *
 * The behavioural signal/parsing layer (stress, joint pain, note flags,
 * adherence vocabulary) is covered directly in weeklyCoach.signals.audit.test.
 */
const fs = require('fs');
const path = require('path');
const { weekWindowsEndingAt } = require('../database');

const read = (p) => fs.readFileSync(path.resolve(__dirname, p), 'utf8');
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DB = read('../database.js');
const COACH = read('../../screens/CoachOutputScreen.js');
const CHECKIN = read('../../screens/WeeklyCheckInScreen.js');

// Slice a single function body from `export ... function NAME` to the next
// top-level `export` declaration, so a regex can't match an unrelated function.
function fnBody(src, decl) {
  const start = src.indexOf(decl);
  if (start === -1) throw new Error(`not found: ${decl}`);
  const next = src.indexOf('\nexport ', start + decl.length);
  return src.slice(start, next === -1 ? undefined : next);
}

describe('ALGO-001: weekly volume anchors to the check-in week', () => {
  // Behavioural: the window math is a pure helper now, so prove it directly.
  test('builds weeksBack windows ending at the anchor, oldest first', () => {
    const anchor = 1_700_000_000_000;
    const w = weekWindowsEndingAt(anchor, 2);
    expect(w).toHaveLength(2);
    expect(w[1]).toEqual({ weekStart: anchor - WEEK_MS, weekEnd: anchor });           // this week
    expect(w[0]).toEqual({ weekStart: anchor - 2 * WEEK_MS, weekEnd: anchor - WEEK_MS }); // last week
  });
  test('anchoring to the end of the check-in week makes this-week = [weekStart, weekStart+7d]', () => {
    const weekStartMs = Date.UTC(2026, 5, 1); // a Monday-anchored start
    const w = weekWindowsEndingAt(weekStartMs + WEEK_MS, 2);
    expect(w[1]).toEqual({ weekStart: weekStartMs, weekEnd: weekStartMs + WEEK_MS });
    expect(w[0]).toEqual({ weekStart: weekStartMs - WEEK_MS, weekEnd: weekStartMs });
  });
  test('a non-finite anchor falls back to now', () => {
    const w = weekWindowsEndingAt(NaN, 1);
    expect(w[0].weekEnd).toBeGreaterThan(Date.now() - 2000);
    expect(w[0].weekEnd).toBeLessThanOrEqual(Date.now() + 2000);
  });
  // Contract: getWeeklyVolumeByMuscle uses the helper and the check-in passes
  // the week-end anchor.
  test('source guard: getWeeklyVolumeByMuscle uses the helper; the check-in passes the week end', () => {
    const body = fnBody(DB, 'export async function getWeeklyVolumeByMuscle');
    expect(body).toMatch(/weekWindowsEndingAt\(now, weeksBack\)/);
    expect(CHECKIN).toMatch(/getWeeklyVolumeByMuscle\(user\.id, 2, localWeekEndMs\(weekStartMs\)\)/);
  });
});

describe('ALGO-002: planned sessions come from the active plan', () => {
  const body = fnBody(DB, 'export async function getWeeklySessionStats');
  test('source guard: reads the active plan routine count, falls back to the average', () => {
    expect(body).toMatch(/getActivePlan\(userId\)/);
    expect(body).toMatch(/getRoutinesForPlan\(plan\.id\)/);
    expect(body).toMatch(/plannedFromPlan/);
    // The trailing-average must now be a fallback, not the sole source.
    expect(body).toMatch(/plannedFromPlan != null/);
  });
});

describe('ALGO-003: PR detection uses estimated 1RM', () => {
  // RE-ANCHORED 2026-09-11 (migrate_172 client half): the query/reduction
  // this guard pins moved out of getWeeklyPRCount and into
  // getPRCountInWindow, which getWeeklyPRCount now delegates to (byte-
  // identical behaviour, pinned by weeklyPRCount.formulaConsistency.test.js
  // and prCountInWindow.test.js) so a rolling 28-day window
  // (trainingConsistency.js's loadConsistency, Community progress strip)
  // can share the exact same method as the calendar-week tally. The guard
  // follows the logic to its new home rather than a thin wrapper that no
  // longer contains any of it.
  const body = fnBody(DB, 'export async function getPRCountInWindow');
  // RE-ANCHORED 2026-07-30 (cross-surface audit X4). This used to pin the
  // raw Epley SQL (`wk_e1rm`, `1.0 + COALESCE(ws.actual_reps, 1) / 30.0`), but
  // that formula was the DEFECT: it disagreed with the blended
  // Epley/Brzycki `calculate1RM` the live in-session PR banner uses, and it
  // compared with a zero margin where the live path requires 0.1%. A set could
  // therefore celebrate a PR on finishing a workout and be reported as "0 PRs"
  // by the weekly recap one screen away.
  //
  // The test's INTENT is unchanged and now stronger: PR detection must use an
  // estimated 1RM rather than raw load, AND it must be the SAME estimate the
  // user already sees. Pinning the shared function instead of an inlined
  // formula is what makes a second divergent implementation impossible.
  test('source guard: uses the SHARED blended e1RM and the same margin as the live path', () => {
    expect(body).toMatch(/calculate1RM\(/);
    expect(body).toMatch(/actual_reps|actualReps/);
    // The 0.1% margin detectPR applies, so both paths agree on borderline sets.
    expect(body).toMatch(/1\.001/);
    // The superseded inline Epley must not come back.
    expect(body).not.toMatch(/1\.0 \+ COALESCE\(ws\.actual_reps, 1\) \/ 30\.0/);
    // The old weight-only distinct-exercise count must stay gone.
    expect(body).not.toMatch(/COUNT\(DISTINCT ws\.exercise_id\) AS pr_count/);
  });
});

describe('ALGO-005: real elapsed weeks since the last calorie change', () => {
  test('source guard: computes weeks from the carried week-start, not a binary 1/99', () => {
    expect(COACH).toMatch(/prevCalAdjustmentWeekStart = lastOutput\?\.lastCalAdjustmentWeekStart/);
    expect(COACH).toMatch(/Math\.round\(\(weekStart - prevCalAdjustmentWeekStart\) \/ \(7 \* 86400000\)\)/);
    expect(COACH).not.toMatch(/lastCalAdjustmentWeeksAgo = lastCalAdjustmentDirection \? 1 : 99/);
  });
  test('source guard: carries lastCalAdjustmentWeekStart into the saved output', () => {
    // RE-PINNED (LOC-866): the same rule, as a function of the pass it is applied to (the saved week's own pass, or the
    // live safety pass when that is the one shown).
    expect(COACH).toMatch(/const lastCalAdjustmentWeekStartFor = \(r\) => \(r\.adjustments\?\.calories\?\.change/);
    expect(COACH).toMatch(/saveCoachOutput\(user\.id, \{ weekStart, \.\.\.persistedResult \}\)/);
  });
});

describe('PIPE-005: historical calorie adherence keeps its direction', () => {
  test('source guard: reads each past week own intake average and maps with it', () => {
    expect(COACH).toMatch(/localDayKey\(ci\.weekStart \+ 6 \* 86400000\)/);
    expect(COACH).toMatch(/getRecentIntakeSummary\(user\.id, weekEndKey\)/);
    expect(COACH).toMatch(/adherence: mapCals\(ci\.calsAdherence, weekAvg\)/);
  });
});

describe('PIPE-006: the check-in loader does not fail open', () => {
  test('source guard: a load failure routes to a recoverable error, not the form', () => {
    expect(CHECKIN).toMatch(/setGateState\('load_error'\)/);
    // The old unconditional fail-open must be gone.
    expect(CHECKIN).not.toMatch(/fail open so users aren't permanently blocked/);
  });
  test('source guard: the load_error state is recoverable via a retry', () => {
    expect(CHECKIN).toMatch(/gateState === 'load_error'/);
    expect(CHECKIN).toMatch(/setReloadKey\(k => k \+ 1\)/);
  });
});
