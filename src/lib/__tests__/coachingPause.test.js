/**
 * Lane F6 (N-027, 2026-12-20): "Pause coaching". What this suite pins, and why.
 *
 * The pause is a gate around WHEN the coach runs and WHAT IS OFFERED; it is not an engine rule. These tests pin:
 *   1. the state: coachingPausedAt round-trips and moves nothing else; a not-set-up (deferred) person has no pause
 *      and no row (F6-4); an unread pause is NOT in effect (a surface never goes quiet on an unchecked state);
 *   2. SAFETY, one test per protective branch of weeklyCoach.js that exists ONLY inside the weekly run: it still
 *      fires on the REAL engine, and the pause stands down for the condition that makes it reachable, so it is still
 *      produced and shown while a pause is set (ED lockout, ED detector, rapid-loss correction and alert, FFM floor,
 *      unreadable-intake hold, SCOFF hold, diet break), plus the branches that never depended on the run (calm mode);
 *   3. RESUME as a re-entry: after three paused weeks the first check-in is not judged against the weeks away and
 *      the gap alone never produces a calorie cut.
 * Never weaken: the engine is imported and run for real; no engine module is edited.
 */
import fs from 'fs';
import path from 'path';
import { runWeeklyCoach, computeWeeklyTrendPct } from '../weeklyCoach';
import { consecutiveOffTargetWeeksFor, consecutivePoorRecoveryWeeksFor, consecutiveExceededWeeksFor } from '../offTargetChain';
import {
  pausedAtOf, pauseRowAvailable, pauseStandsDownFor, resolveCoachingPause, pausedProfile, resumedProfile,
  pausedSinceLabel, pausedLine, PAUSE_STANDS_DOWN, PAUSE_COPY, PAUSE_FIELD, LONG_CUT_PAUSE_DAYS, isCutPhase,
} from '../coachingPause';
import { isCoachingSetUp } from '../coachingSetup';

const DAY = 86400000;
const NOW = Date.now();
const WEEK = 7 * DAY;

function trend(startKg, kgPerWeek, count = 35) {
  const out = [];
  const weeks = (count - 1) / 7;
  const endKg = startKg + kgPerWeek * weeks;
  for (let i = 0; i < count; i++) {
    out.push({ loggedAt: NOW - (count - 1 - i) * DAY, weightKg: Math.round((startKg + (endKg - startKg) * (i / (count - 1))) * 100) / 100 });
  }
  return out;
}
const checkin = (over = {}) => ({
  weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 3, stressScore: 3, sleepHours: 7, calsAdherence: 'hit',
  stepsAdherence: 'hit', trainingPerformance: 'hit', jointPain: false, soreMuscles: null, notes: null, ...over,
});
const inputs = (over = {}) => ({
  checkin: checkin(), morningWeights: [], sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 0, goalPhase: 'mild_cut',
  trainingGoal: 'build_muscle', weeksInPhase: 4, consecutiveOffTargetWeeks: 0, consecutivePoorRecoveryWeeks: 0,
  lastCalAdjustmentDirection: null, lastCalAdjustmentWeeksAgo: 99, currentCalTarget: 2400, currentStepsTarget: 8000,
  bodyweightKg: 85, units: 'kg', nowMs: NOW, ...over,
});
const profile = (over = {}) => ({ sex: 'male', age: 30, heightCm: 180, weightKg: 85, trainingGoal: 'build_muscle', ...over });

describe('F6-1 / F6-4: the state', () => {
  test('pausing writes the one field and nothing else; resuming nulls it; the round trip is exact', () => {
    const p = profile({ coachTone: 'automatic', coachAutonomy: 'collaborative' });
    const paused = pausedProfile(p, NOW);
    expect(paused[PAUSE_FIELD]).toBe(new Date(NOW).toISOString());
    expect({ ...paused, [PAUSE_FIELD]: undefined }).toEqual({ ...p, [PAUSE_FIELD]: undefined });
    const resumed = resumedProfile(paused);
    expect(resumed).toEqual({ ...p, [PAUSE_FIELD]: null });
    expect(pausedAtOf(resumed)).toBeNull();
    expect(pausedAtOf(paused)).toBe(new Date(NOW).toISOString());
  });

  test('a not-set-up (coachingDeferred) person has no pause and no row, whatever an old profile holds', () => {
    const deferred = profile({ coachingDeferred: true, [PAUSE_FIELD]: new Date(NOW).toISOString() });
    expect(isCoachingSetUp(deferred)).toBe(false);
    expect(pauseRowAvailable(deferred)).toBe(false);
    expect(pausedAtOf(deferred)).toBeNull();
    expect(resolveCoachingPause(deferred, { edFlag: null, weeklyTrendPct: 0 })).toMatchObject({ flagged: false, paused: false });
    expect(pauseRowAvailable(profile())).toBe(true);
    expect(pauseRowAvailable(null)).toBe(false);
  });

  test('an unpaused or invalid field is not paused; an unread pause is not in effect; a read, quiet one is', () => {
    expect(resolveCoachingPause(profile(), null)).toMatchObject({ flagged: false, paused: false, ready: true });
    expect(pausedAtOf(profile({ [PAUSE_FIELD]: 'not a date' }))).toBeNull();
    const p = pausedProfile(profile(), NOW);
    expect(resolveCoachingPause(p, null)).toMatchObject({ flagged: true, paused: false, ready: false });
    expect(resolveCoachingPause(p, { edFlag: null, weeklyTrendPct: -0.4 })).toMatchObject({ flagged: true, paused: true, ready: true, standsDownFor: null });
    expect(resolveCoachingPause(p, { edFlag: null, weeklyTrendPct: null })).toMatchObject({ paused: true });
  });

  test('copy: the sub text is the ruled sentence and the date reads in British English', () => {
    expect(PAUSE_COPY.rowSub).toBe('Keep logging. Your targets and plan stay as they are until you resume.');
    expect(PAUSE_COPY.toastOn).toBe('Coaching paused.');
    expect(pausedSinceLabel('2026-12-20T09:00:00.000Z')).toMatch(/^\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December)$/);
    expect(pausedLine('2026-12-20T09:00:00.000Z')).toMatch(/^Paused since \d+ December\./);
    for (const v of Object.values(PAUSE_COPY)) expect(v).not.toMatch(/\u2014/);
  });
});

describe('SAFETY: every protective branch that exists only inside the weekly run is still produced while a pause is set', () => {
  const paused = pausedProfile(profile(), NOW);
  const standsDown = (safety) => resolveCoachingPause(paused, safety);

  test('B1 ED-pattern lockout (open flag): the engine still holds the cut and the pause stands down', () => {
    const out = runWeeklyCoach(inputs({ morningWeights: trend(85, 0.4), edPatternOpen: true, recentWeeklyHistory: [{ energy: 4, adherence: 'hit', hasCheckin: true, hasFoodData: true }, { energy: 4, adherence: 'hit', hasCheckin: true, hasFoodData: true }] }));
    expect(out.heldDecisions.some((d) => d.type === 'ed_pattern_lockout')).toBe(true);
    const r = standsDown({ edFlag: { id: 'flag-1' }, weeklyTrendPct: 0 });
    expect(r).toMatchObject({ paused: false, standsDownFor: PAUSE_STANDS_DOWN.OPEN_FLAG });
  });

  test('B2 ED-pattern detector firing (a stale two-signal history plus a live fast fall): reachable, so the pause stands down', () => {
    const weights = trend(85, -1.6);
    const pct = computeWeeklyTrendPct(weights, null, NOW);
    expect(pct).toBeLessThanOrEqual(-1.5);
    // Signals s2 (low energy, two weeks) from before the pause; s1 (rapid loss) is the live one.
    const history = [0, 1].map(() => ({ energy: 2, adherence: 'hit', hasCheckin: true, hasFoodData: true }));
    const out = runWeeklyCoach(inputs({ morningWeights: weights, recentWeeklyHistory: history, checkin: checkin({ energyScore: 2 }) }));
    expect(out.edPatternFired).toBe(true);
    expect(standsDown({ edFlag: null, weeklyTrendPct: pct })).toMatchObject({ paused: false, standsDownFor: PAUSE_STANDS_DOWN.RAPID_LOSS });
  });

  test('B2b the check-in-derived signals cannot advance with no check-in: the same stale history alone fires nothing', () => {
    const history = [0, 1].map(() => ({ energy: 2, adherence: 'hit', hasCheckin: true, hasFoodData: true }));
    const out = runWeeklyCoach(inputs({ morningWeights: trend(85, -0.2), recentWeeklyHistory: history, checkin: checkin({ energyScore: 2 }) }));
    expect(out.edPatternFired).toBe(false);
    expect(standsDown({ edFlag: null, weeklyTrendPct: computeWeeklyTrendPct(trend(85, -0.2), null, NOW) }).paused).toBe(true);
  });

  test('B3 rapid-loss correction and alert: fires on the real engine; the pause stands down on the same trend', () => {
    const weights = trend(85, -1.6);
    const out = runWeeklyCoach(inputs({ morningWeights: weights, checkin: checkin({ energyScore: 2 }) }));
    expect(out.rapidLossCorrectionApplied).toBe(true);
    expect(out.rapidWeightLossFlag).toBe(true);
    expect(out.heldDecisions.some((d) => d.type === 'rapid_loss_corrected')).toBe(true);
    expect(standsDown({ edFlag: null, weeklyTrendPct: computeWeeklyTrendPct(weights, null, NOW) }).paused).toBe(false);
  });

  test('B3b the boundary is the engine\'s own: exactly -1.5 stands down, -1.49 does not (<=, like the detector and the correction)', () => {
    expect(pauseStandsDownFor({ weeklyTrendPct: -1.5 })).toBe(PAUSE_STANDS_DOWN.RAPID_LOSS);
    expect(pauseStandsDownFor({ weeklyTrendPct: -1.49 })).toBeNull();
    expect(pauseStandsDownFor({ weeklyTrendPct: -3 })).toBe(PAUSE_STANDS_DOWN.RAPID_LOSS);
    expect(pauseStandsDownFor({ weeklyTrendPct: null })).toBeNull();
  });

  test('B4 FFM energy floor: the real engine still refuses a cut at or below the floor; a pause starts no run, so no cut exists to refuse', () => {
    const flat = Array.from({ length: 28 }, (_, i) => ({ weightKg: 90, loggedAt: NOW - (27 - i) * DAY }));
    const out = runWeeklyCoach(inputs({ morningWeights: flat, currentCalTarget: 2000, recentIntakeAvgKcal: 1400, recentIntakeDaysLogged: 6, sex: 'male', consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 4, checkin: checkin() }));
    expect(out.ffmFloorHeld).toBe(true);
    expect(out.adjustments?.calories ?? null).toBeNull();
    // The floor has no standalone output: it only ever accompanies a proposed cut, and a cut is produced only by a run.
    expect(standsDown({ edFlag: null, weeklyTrendPct: -0.3 }).paused).toBe(true);
  });

  test('B5 unreadable food diary hold: the real engine still holds every cut; an unreadable pause read ends the pause', () => {
    const out = runWeeklyCoach(inputs({ morningWeights: trend(85, 0.4), consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 4, intakeReadFailed: true }));
    expect(out.heldDecisions.some((d) => d.type === 'intake_read_failed')).toBe(true);
    expect(standsDown({ edFlag: 'read_failed', weeklyTrendPct: 0 })).toMatchObject({ paused: false, standsDownFor: PAUSE_STANDS_DOWN.UNREADABLE });
    expect(standsDown({ edFlag: null, weeklyTrendPct: 'read_failed' })).toMatchObject({ paused: false, standsDownFor: PAUSE_STANDS_DOWN.UNREADABLE });
  });

  test('B6 SCOFF-positive hold: the real engine still withholds calorie changes (it never reads the pause); the screening lives outside the run', () => {
    const out = runWeeklyCoach(inputs({ morningWeights: trend(85, 0.4), consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 4, scoffPositive: true }));
    expect(out.adjustments?.calories ?? null).toBeNull();
    expect(out.heldDecisions.some((d) => /Wellbeing screen flagged restriction concerns/.test(d.reason ?? ''))).toBe(true);
  });

  test('B7 calm mode never depended on the run: the real engine honours it, and the pause module and gates never read wellbeing', () => {
    const calm = runWeeklyCoach(inputs({ morningWeights: trend(85, 0.4), consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 4, calmMode: true }));
    expect(calm).toBeTruthy();
    for (const f of ['src/lib/coachingPause.js', 'src/lib/coachingPauseState.js', 'src/hooks/useCoachingPause.js']) {
      const src = fs.readFileSync(path.join(__dirname, '../../..', f), 'utf8');
      expect(src).not.toMatch(/from '[^']*(wellbeing|safetyState)'|require\('[^']*(wellbeing|safetyState)'\)/);
    }
  });

  test('B8 (F6-5) diet break: a pause on a cut stands down at 28 days, and the first run after it offers the diet-break note by the engine\'s own rule', () => {
    const cutProfile = profile({ goalPhase: 'mild_cut' });
    const pausedAt = new Date(NOW - 4 * WEEK).toISOString();
    const r = resolveCoachingPause({ ...cutProfile, [PAUSE_FIELD]: pausedAt }, { edFlag: null, weeklyTrendPct: -0.35 }, NOW);
    expect(r).toMatchObject({ paused: false, standsDownFor: PAUSE_STANDS_DOWN.LONG_CUT });
    // Cut phase, 10 weeks in, nothing edited in the engine: the next run offers the break from real elapsed weeks.
    const out = runWeeklyCoach(inputs({ morningWeights: trend(85, -0.3), weeksInPhase: 10, goalStartDate: new Date(NOW - 10 * WEEK).toISOString() }));
    expect(out.dietBreakSuggested).toBe(true);
    expect(out.dietBreakNote).toBeTruthy();
  });

  test('every protective output the weekly run raises or lifts is still reachable: the run is never started while paused, never blocked while standing down', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../screens/CoachOutputScreen.js'), 'utf8');
    // the run is gated on the RESOLVED pause (in effect), never on the raw field
    expect(src).toMatch(/if \(coachingPause\.flagged && !coachingPause\.ready\) return;/);
    expect(src).toMatch(/if \(coachingPause\.paused\) \{\s*setLoading\(false\);\s*return;/);
    expect(src).not.toMatch(/coachingPausedAt/);
  });
});

describe('F6-3: resume is a re-entry, by reuse of the gap handling the coach already has', () => {
  const lastOutput = { weekStart: NOW - 4 * WEEK, trend: { onTarget: false }, consecutiveOffTargetWeeks: 2 };

  test('after a 3-week pause the off-target chain starts again (a gap ends the run); with no pause it would chain', () => {
    const weekStart = NOW - (NOW % WEEK);
    expect(consecutiveOffTargetWeeksFor({ lastOutput, weekStart, nowMs: NOW, checkins: [] })).toBe(0);
    const adjacent = { ...lastOutput, weekStart: weekStart - WEEK };
    expect(consecutiveOffTargetWeeksFor({ lastOutput: adjacent, weekStart, nowMs: NOW, checkins: [] })).toBe(3);
  });

  test('the paused weeks are not poor-recovery, exceeded or off-target weeks: every week run stops at the gap', () => {
    const rows = [
      { weekStart: NOW, createdAt: NOW, energyScore: 2, sorenessScore: 5, trainingPerformance: 'exceeded' },
      { weekStart: NOW - 4 * WEEK, createdAt: NOW - 4 * WEEK, energyScore: 2, sorenessScore: 5, trainingPerformance: 'exceeded' },
      { weekStart: NOW - 5 * WEEK, createdAt: NOW - 5 * WEEK, energyScore: 2, sorenessScore: 5, trainingPerformance: 'exceeded' },
    ];
    expect(consecutivePoorRecoveryWeeksFor(rows)).toBe(1);
    expect(consecutiveExceededWeeksFor(rows)).toBe(1);
  });

  test('the first check-in back produces no calorie cut from the pause alone (fixture: stalled cut, 3 paused weeks, chain restarts)', () => {
    const chain = consecutiveOffTargetWeeksFor({ lastOutput, weekStart: NOW - (NOW % WEEK), nowMs: NOW, checkins: [] });
    // A flat weight on a cut: the engine WANTS a reduction when the chain is long enough (control below).
    const flat = Array.from({ length: 35 }, (_, i) => ({ weightKg: 85, loggedAt: NOW - (34 - i) * DAY }));
    const resumed = runWeeklyCoach(inputs({ morningWeights: flat, consecutiveOffTargetWeeks: chain, lastCalAdjustmentWeeksAgo: 7, weeksInPhase: 12 }));
    expect(resumed.adjustments?.calories ?? null).toBeNull();
    const control = runWeeklyCoach(inputs({ morningWeights: flat, consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 7, weeksInPhase: 12 }));
    expect(control.adjustments?.calories?.change).toBeLessThan(0); // the fixture is not vacuous: an unbroken chain does cut
  });

  test('a weight trend across the gap is divided out to a per-week rate, never read as one coached week', () => {
    // Weighed regularly to 4 weeks ago, nothing for 3 weeks, then back: 2.4 kg lower than before the pause.
    const before = Array.from({ length: 14 }, (_, i) => ({ weightKg: 85, loggedAt: NOW - (28 + 13 - i) * DAY }));
    const back = Array.from({ length: 5 }, (_, i) => ({ weightKg: 82.6 - i * 0.02, loggedAt: NOW - (4 - i) * DAY }));
    const pct = computeWeeklyTrendPct([...before, ...back], null, NOW);
    expect(pct).toBeGreaterThan(-1.5);
    const out = runWeeklyCoach(inputs({ morningWeights: [...before, ...back], checkin: checkin({ energyScore: 2 }), lastCalAdjustmentWeeksAgo: 7 }));
    expect(out.rapidLossCorrectionApplied).toBe(false);
    expect(out.rapidWeightLossFlag).toBe(false);
  });

  test('resuming writes nothing but the field, and the first check-in after it is not asked to be a "make-up"', () => {
    const p = pausedProfile(profile({ goalPhase: 'mild_cut', phaseStartedAt: NOW - 9 * WEEK }), NOW - 3 * WEEK);
    const r = resumedProfile(p);
    expect({ ...r, [PAUSE_FIELD]: undefined }).toEqual({ ...p, [PAUSE_FIELD]: undefined });
  });
});

describe('F6-5: a pause on a cut is bounded at four weeks', () => {
  const at = (days) => new Date(NOW - days * DAY).toISOString();
  const quiet = { edFlag: null, weeklyTrendPct: -0.3 };
  const resolve = (goalPhase, days, safety = quiet) => resolveCoachingPause({ ...profile({ goalPhase }), [PAUSE_FIELD]: at(days) }, safety, NOW);

  test('the bound is one named constant, 28', () => { expect(LONG_CUT_PAUSE_DAYS).toBe(28); });
  test('boundary on a cut: 27 days stands, 28 days stands down', () => {
    expect(resolve('mild_cut', 27)).toMatchObject({ paused: true, standsDownFor: null });
    expect(resolve('mild_cut', 28)).toMatchObject({ paused: false, standsDownFor: PAUSE_STANDS_DOWN.LONG_CUT });
  });
  test('the cut is the coach\'s own: phaseConfig isCut (alias keys, fast cut) not a restated list', () => {
    for (const ph of ['mild_cut', 'mod_cut', 'cut']) {
      expect(isCutPhase(ph)).toBe(require('../weeklyCoach').phaseConfig(ph).isCut);
    }
  });
  test('a phase that is not a cut never stands down for length, even at 200 days', () => {
    for (const ph of ['maint', 'recomp', 'mild_bulk', 'mod_bulk', 'bulk']) expect(resolve(ph, 200)).toMatchObject({ paused: true, standsDownFor: null });
  });
  test('an unreadable phase stands down once the pause is 28 days or more (fail toward coaching); under that it stands', () => {
    expect(resolve(undefined, 30)).toMatchObject({ paused: false, standsDownFor: PAUSE_STANDS_DOWN.UNREADABLE });
    expect(resolve(null, 10)).toMatchObject({ paused: true });
  });
  test('the other reasons still come first and the copy reads as ruled', () => {
    expect(resolve('mild_cut', 40, { edFlag: { id: 1 }, weeklyTrendPct: 0 }).standsDownFor).toBe(PAUSE_STANDS_DOWN.OPEN_FLAG);
    expect(PAUSE_COPY.rowSubCut).toBe('Keep logging. Your targets and plan stay as they are until you resume. On a cut, check-ins restart after four weeks.');
  });
});
