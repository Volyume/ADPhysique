/**
 * Pins the one rule behind every check-in week counter (LOC-1205, F-066 review): with the gate pages gone a check-in
 * can be made early, and a check-in under six days after the one before it must not advance an off-target,
 * exceeded or poor-recovery run. Runs the real counters, the real engine and the real screen source.
 */
import fs from 'fs';
import path from 'path';
import { runWeeklyCoach } from '../weeklyCoach';
import {
  markEarlyRepeats, consecutivePoorRecoveryWeeksFor, consecutiveExceededWeeksFor, MIN_CHAIN_GAP_MS,
} from '../offTargetChain';

const DAY = 86_400_000;
const W0 = new Date(2026, 10, 30).getTime(); // a Monday, local
const row = (weekOffset, madeAtDays, extra = {}) => ({
  weekStart: W0 + weekOffset * 7 * DAY, createdAt: W0 + madeAtDays * DAY, ...extra,
});

describe('markEarlyRepeats', () => {
  test('a check-in two days after the one before it is marked, one seven days after is not', () => {
    // Saturday W (day 5), Monday W+1 (day 7), Monday W+2 (day 14), newest first.
    const rows = [row(2, 14), row(1, 7), row(0, 5)];
    expect(markEarlyRepeats(rows).map((r) => !!r.earlyRepeat)).toEqual([false, false, true]);
  });
  test('rows without a completion time are never marked', () => {
    expect(markEarlyRepeats([{ weekStart: W0 }, { weekStart: W0 - 7 * DAY, createdAt: null }]).some((r) => r.earlyRepeat)).toBe(false);
  });
  test('the gap is six days', () => { expect(MIN_CHAIN_GAP_MS).toBe(6 * DAY); });
});

describe('consecutiveExceededWeeksFor', () => {
  const ex = { trainingPerformance: 'exceeded' };
  test('three adjacent weeks only nine days of check-ins apart count two, not three', () => {
    const rows = [row(2, 14, ex), row(1, 7, ex), row(0, 5, ex)];
    expect(consecutiveExceededWeeksFor(rows)).toBe(2);
  });
  test('three check-ins a week apart still count three', () => {
    expect(consecutiveExceededWeeksFor([row(2, 14, ex), row(1, 7, ex), row(0, 0, ex)])).toBe(3);
  });
  test('rows with no completion time keep the old behaviour', () => {
    const bare = (o) => ({ weekStart: W0 + o * 7 * DAY, ...ex });
    expect(consecutiveExceededWeeksFor([bare(2), bare(1), bare(0)])).toBe(3);
  });
});

describe('consecutivePoorRecoveryWeeksFor', () => {
  const poor = { energyScore: 2, sorenessScore: 3 };
  test('two ratings two days apart count one poor week, not two', () => {
    expect(consecutivePoorRecoveryWeeksFor([row(1, 7, poor), row(0, 5, poor)])).toBe(1);
  });
  test('two ratings a week apart count two', () => {
    expect(consecutivePoorRecoveryWeeksFor([row(1, 7, poor), row(0, 0, poor)])).toBe(2);
  });
  test('a row with no scores still neither counts nor ends the run', () => {
    expect(consecutivePoorRecoveryWeeksFor([row(2, 14, poor), row(1, 7, {}), row(0, 0, poor)])).toBe(2);
  });
});

describe('through the real engine', () => {
  const weights = () => Array.from({ length: 35 }, (_, i) => ({ loggedAt: Date.now() - (34 - i) * DAY, weightKg: 85 }));
  const inputs = (checkinOver, top) => ({
    checkin: {
      weekStart: Date.now() - 7 * DAY, energyScore: 3, sorenessScore: 2, stressScore: 3, calsAdherence: 'hit',
      trainingPerformance: 'hit', jointPain: false, notes: null, ...checkinOver,
    },
    morningWeights: weights(), sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 0, goalPhase: 'maint',
    weeksInPhase: 4, currentCalTarget: 2400, currentStepsTarget: 8000, bodyweightKg: 85, units: 'kg', ...top,
  });
  const ex = { trainingPerformance: 'exceeded' };

  test('exceeded escalation: close check-ins do not reach three weeks, a week apart do', () => {
    const close = consecutiveExceededWeeksFor([row(2, 14, ex), row(1, 7, ex), row(0, 5, ex)]);
    const spaced = consecutiveExceededWeeksFor([row(2, 14, ex), row(1, 7, ex), row(0, 0, ex)]);
    expect(runWeeklyCoach(inputs({}, { consecutiveExceededWeeks: close })).exceededEscalationApplied).toBe(false);
    expect(runWeeklyCoach(inputs({}, { consecutiveExceededWeeks: spaced })).exceededEscalationApplied).toBe(true);
  });

  test('poor recovery: two close ratings do not add a deload trigger, two a week apart do', () => {
    const poor = { energyScore: 2, sorenessScore: 3 };
    const base = { weeksInPhase: 6, goalPhase: 'mild_cut' };
    const close = consecutivePoorRecoveryWeeksFor([row(1, 7, poor), row(0, 5, poor)]);
    const spaced = consecutivePoorRecoveryWeeksFor([row(1, 7, poor), row(0, 0, poor)]);
    expect(runWeeklyCoach(inputs(poor, { ...base, consecutivePoorRecoveryWeeks: close })).deloadSuggested).toBe(false);
    expect(runWeeklyCoach(inputs(poor, { ...base, consecutivePoorRecoveryWeeks: spaced })).deloadSuggested).toBe(true);
  });
});

describe('wiring: CoachOutputScreen derives every counter through the shared rule', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../screens/CoachOutputScreen.js'), 'utf8');
  test('each counter calls its shared function with the check-in rows', () => {
    expect(src).toContain('consecutivePoorRecoveryWeeksFor(recentCheckins)');
    expect(src).toContain('consecutiveExceededWeeksFor(recentCheckins)');
    expect(src).toMatch(/consecutiveOffTargetWeeksFor\(\{[^}]*checkins: recentCheckins/);
  });
  test('no inline calendar-adjacency walk is left in the screen', () => {
    expect(src).not.toContain('const isAdjacent');
    expect(src).not.toMatch(/for \(const ci of recentCheckins\)\s*\{\s*const ws = ci\.weekStart/);
  });
});
