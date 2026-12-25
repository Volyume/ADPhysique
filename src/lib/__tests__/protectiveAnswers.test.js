/**
 * The protective additions of 24 Dec 2026: the pregnancy or postnatal answer, the prescribed weight-loss medicine answer
 * and the length of a cut in weeks. Pins that each fires in its cases, that none can loosen anything already there, and
 * that no caller of the deficit hold leaves the pregnancy answer out.
 */
import fs from 'fs';
import path from 'path';
import {
  BODY_ANSWER_COPY, keepBodyAnswers, medicineLineFor, pregnancyOf, withBodyAnswers,
} from '../bodyAnswers';
import { phaseLengthLine } from '../phaseLength';
import { calculateNutritionTargets, deficitHoldReason } from '../nutritionEngine';
import { energyChoiceBounds, floorInputsFromProfile } from '../energyChoice';
import { goalsOffered, profileHoldReason, reviewShown } from '../deficitHold';
import { buildMaintenanceInputs } from '../maintenanceInputs';
import { buildNutritionEngineInputs, TRAINING_PHASES } from '../coachingGoals';
import { normaliseMaintenanceInputs } from '../effectiveMaintenanceService';
import { deriveSafetyState, weightReminderPromptAllowed, withholdsFiguresWiderChain } from '../safetyState';
import { coachFiguresWithheld } from '../coachOutput/coachLines';
import { protectIncomingProfile } from '../scoffScoreRaise';
import { runWeeklyCoach } from '../weeklyCoach';
import { R2_BLACKLIST } from '../observability/r2Wording';

const ANSWERS = ['pregnant', 'postnatal'];
const DAY = 86400000;
const NOW = new Date(2026, 11, 21, 9).getTime();
const body = { sex: 'female', ageYears: 30, heightCm: 168, weightKg: 70, activityLevel: 'moderate' };
const clear = deriveSafetyState({ mode: 'normal', edFlag: null });

const weights = (from, perDay, days = 60) => Array.from({ length: days }, (_, i) => ({
  weightKg: from + perDay * i, loggedAt: NOW - (days - 1 - i) * DAY,
}));
const review = (over = {}) => runWeeklyCoach({
  checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'yes', trainingPerformance: 'hit' },
  morningWeights: weights(66, 0.09), sessionsCompleted: 4, sessionsPlanned: 4,
  goalPhase: 'maint', weeksInPhase: 8, consecutiveOffTargetWeeks: 5, lastCalAdjustmentWeeksAgo: 9,
  currentCalTarget: 2600, currentMaintenanceKcal: 2200, currentProteinG: 140, currentCarbsG: 320, currentFatG: 80,
  bodyweightKg: 70, sex: 'female', ageYears: 30, heightCm: 168, recentIntakeAvgKcal: 2600, recentIntakeDaysLogged: 7,
  fullDayIntakeAvgKcal: 2600, fullDaysLogged: 7, nowMs: NOW, ...over,
});

describe.each(ANSWERS)('pregnancy answer: %s', (pregnancy) => {
  test('no goal is worked out below maintenance, and nothing else moves', () => {
    for (const goal of ['recomp', 'mild_cut', 'aggressive_cut']) {
      const before = calculateNutritionTargets({ ...body, goal });
      const held = calculateNutritionTargets({ ...body, goal, pregnancy });
      expect(before.targetKcal).toBeLessThan(before.maintenanceKcal);
      expect(held.targetKcal).toBeGreaterThanOrEqual(held.maintenanceKcal - 5);
      expect(held.floorApplied).toBe(true);
    }
    for (const goal of ['maintain', 'lean_gain']) {
      expect(calculateNutritionTargets({ ...body, goal, pregnancy })).toEqual(calculateNutritionTargets({ ...body, goal }));
    }
  });

  test('the slider stops at maintenance, and the goals that lose weight are not offered', () => {
    const inputs = floorInputsFromProfile({ ...body, pregnancy });
    expect(energyChoiceBounds({ targetKcal: 2200, maintenanceKcal: 2200, ...inputs }).min).toBe(2200);
    const offered = goalsOffered(TRAINING_PHASES, profileHoldReason({ ...body, pregnancyAnswer: pregnancy }));
    expect(offered.map((p) => p.nutritionKey)).not.toContain('mild_cut');
    expect(offered.length).toBeGreaterThan(0);
  });

  test('the saved answer reaches the engine through both builders', () => {
    const read = normaliseMaintenanceInputs(buildMaintenanceInputs({ userProfile: { ...body, pregnancyAnswer: pregnancy } }));
    expect(deficitHoldReason(read)).toBe('pregnancy');
    expect(buildNutritionEngineInputs({ sex: 'female', daysPerWeek: 4, trainingPhase: 'cut', pregnancy }).pregnancy).toBe(pregnancy);
  });

  test('the weekly review never lowers calories, not from a surplus either', () => {
    for (const goalPhase of ['mild_bulk', 'mod_bulk', 'mild_cut']) {
      expect(review({ goalPhase }).adjustments.calories.change).toBeLessThan(0);
      const held = review({ goalPhase, pregnancy });
      expect(held.adjustments.calories).toBeNull();
      expect(held.heldDecisions.map((d) => d.code)).toContain('weight_read_off');
      expect(held.adjustments.steps?.change ?? 0).toBeLessThanOrEqual(0);
      expect(held.dietBreakSuggested).toBe(false);
      expect(held.heldDecisions.filter((d) => /weight trend/i.test(d.reason ?? ''))).toEqual([]);
    }
  });

  test('nothing the review says, as it is shown, judges the weight or speaks of a deficit', () => {
    for (const goalPhase of ['maint', 'mild_bulk', 'mild_cut', 'aggressive_cut']) {
      for (const [from, perDay] of [[66, 0.05], [75, -0.045], [75, -0.06]]) {
        const out = review({ goalPhase, pregnancy, morningWeights: weights(from, perDay), currentCalTarget: 2200, stepsAvg: 6000 });
        const shown = reviewShown(out, 'pregnancy');
        const said = [shown.whyThisWeek, shown.dietBreakNote, ...shown.whatWorking, ...shown.heldDecisions.map((d) => d.reason),
          shown.adjustments.calories?.note, shown.adjustments.training?.note, shown.adjustments.steps?.note].filter(Boolean).join(' ');
        if (!out.rapidLossCorrectionApplied) expect(said).not.toMatch(/weight trend|deficit|\bcut\b|below maintenance|rate you chose/i);
      }
    }
  });

  test('the rapid-loss raise and its alert are the same with the answer', () => {
    const fast = { morningWeights: weights(80, -0.25), goalPhase: 'mild_cut', currentCalTarget: 1700, checkin: { energyScore: 1, calsAdherence: 'yes' } };
    const a = review(fast);
    const b = review({ ...fast, pregnancy });
    expect(a.rapidWeightLossFlag).toBe(true);
    expect(b.rapidWeightLossFlag).toBe(true);
    expect(b.rapidLossCorrectionApplied).toBe(a.rapidLossCorrectionApplied);
    expect(b.edPatternResult).toEqual(a.edPatternResult);
    expect(a.adjustments.calories.change).toBeGreaterThan(0);
    expect(b.adjustments.calories).toEqual(a.adjustments.calories);
  });

  test('weight figures and reminders are withheld; food figures and calm mode are not touched', () => {
    const state = deriveSafetyState({ mode: 'normal', edFlag: null, pregnancy });
    expect(state.weightReadOff).toBe(true);
    expect(weightReminderPromptAllowed(state)).toBe(false);
    expect(withholdsFiguresWiderChain(state)).toBe(false);
    expect(state.suppressed).toBe(false);
    expect(coachFiguresWithheld({ safety: clear, ...body, pregnancy })).toBe(true);
  });
});

test('a review of any goal loses its trend verdict in pregnancy, and keeps the name of a goal that is not a cut', () => {
  const out = {
    goalPhase: 'maint', weekLabel: 'Week 3 \u00b7 Maintenance', primary: { reasonKey: 'on_target_holding' }, whyThisWeek: 'On target.',
    trend: { onTarget: true, inBand: true, goalRatePct: 0 }, weight: { onTarget: true, goalPhase: 'maint' }, heldDecisions: [],
  };
  const shown = reviewShown(out, 'pregnancy');
  expect(shown).toMatchObject({ goalPhase: 'maint', weekLabel: out.weekLabel, whyThisWeek: null, trend: { onTarget: null }, weight: { onTarget: null } });
  expect(reviewShown(out, 'low_bmi')).toBe(out);
});

test('the check-in still asks the food question, which the safety detector reads', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../screens/WeeklyCheckInScreen.js'), 'utf8');
  expect(src).toMatch(/const withholdWeight = withholdsWeightFigures\(safety\);\n\s*const withholdTrend = withholdWeight \|\| scoreWithheld \|\| weightReadOff;/);
});

describe('no answer changes nothing', () => {
  test('no field, no hold, no extra key', () => {
    expect(pregnancyOf({})).toBeNull();
    expect(pregnancyOf({ pregnancyAnswer: null })).toBeNull();
    expect(pregnancyOf({ pregnancyAnswer: 'a word from a later version' })).not.toBeNull();
    expect(deficitHoldReason(body)).toBeNull();
    expect(Object.keys(clear)).not.toContain('weightReadOff');
    expect(buildMaintenanceInputs({ userProfile: body })).not.toHaveProperty('pregnancy');
    expect(review({ pregnancy: null })).toEqual(review());
  });

  test('the hold it joins still answers for age and BMI', () => {
    expect(deficitHoldReason({ ageYears: 17 })).toBe('under_18');
    expect(deficitHoldReason({ heightCm: 170, weightKg: 50 })).toBe('low_bmi');
  });
});

describe('the later answer stands between two copies', () => {
  const given = withBodyAnswers({ coachTone: 'automatic' }, { pregnancyAnswer: 'pregnant' }, 1000);
  test('an older or missing one never replaces it, a later one does', () => {
    expect(keepBodyAnswers(given, { coachTone: 'direct' })).toMatchObject({ coachTone: 'direct', pregnancyAnswer: 'pregnant', pregnancyAnswerAt: 1000 });
    const lifted = withBodyAnswers(given, { pregnancyAnswer: null }, 500); // a clock gone back
    expect(lifted.pregnancyAnswerAt).toBe(1001);
    expect(keepBodyAnswers(given, lifted)).toBe(lifted);
    expect(keepBodyAnswers(lifted, given)).not.toHaveProperty('pregnancyAnswer');
  });
  test('a pulled profile without the answer keeps this phone\'s', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default ?? require('@react-native-async-storage/async-storage');
    await AsyncStorage.setItem('@volyume_user_profile_u1', JSON.stringify(given));
    const kept = JSON.parse(await protectIncomingProfile('u1', JSON.stringify({ coachTone: 'direct' }), 2000));
    expect(kept).toMatchObject({ coachTone: 'direct', pregnancyAnswer: 'pregnant' });
  });
});

describe('prescribed weight-loss medicine', () => {
  const on = { weightLossMedicine: true };
  test('one line, never where figures are withheld or with a pregnancy answer, and withheld unless told otherwise', () => {
    expect(medicineLineFor(on, { withheld: false })).toBe(BODY_ANSWER_COPY.medicineLine);
    expect(medicineLineFor(on, { withheld: true })).toBeNull();
    expect(medicineLineFor(on)).toBeNull();
    expect(medicineLineFor({}, { withheld: false })).toBeNull();
    expect(medicineLineFor({ ...on, pregnancyAnswer: 'pregnant' }, { withheld: false })).toBeNull();
  });
  test('no engine or safety module reads it', () => {
    for (const f of ['nutritionEngine', 'weeklyCoach', 'coachApply', 'edPatternDetector', 'energyChoiceEnforce', 'safetyState', 'deficitHold']) {
      expect(fs.readFileSync(path.join(__dirname, `../${f}.js`), 'utf8')).not.toMatch(/weightLossMedicine|onWeightLossMedicine/);
    }
  });
});

describe('the length of a cut', () => {
  test('said for a cut only, as a range', () => {
    expect(phaseLengthLine({ goal: 'cut', safety: clear })).toBe('This cut is planned for 10 to 12 weeks.');
    for (const goal of ['maintain', 'recomp', 'lean_gain', null]) expect(phaseLengthLine({ goal, safety: clear })).toBeNull();
  });
  test('hidden by every safety state and every hold; after week 12 it says how long the cut has run', () => {
    for (const safety of [
      null, deriveSafetyState({ mode: 'calm', edFlag: null }), deriveSafetyState({ mode: 'normal', edFlag: { id: 1 } }),
      deriveSafetyState({ mode: 'read_failed', edFlag: null }), deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 2 }),
      deriveSafetyState({ mode: 'normal', edFlag: null, pregnancy: 'pregnant' }),
    ]) expect(phaseLengthLine({ goal: 'cut', safety })).toBeNull();
    for (const holdReason of ['under_18', 'low_bmi', 'pregnancy']) expect(phaseLengthLine({ goal: 'cut', safety: clear, holdReason })).toBeNull();
    expect(phaseLengthLine({ goal: 'cut', safety: clear, startedAt: NOW - 83 * DAY, nowMs: NOW })).toBe('This cut is planned for 10 to 12 weeks.');
    expect(phaseLengthLine({ goal: 'cut', safety: clear, startedAt: NOW - 84 * DAY, nowMs: NOW })).toBe('This cut has run for 12 weeks.');
    expect(phaseLengthLine({ goal: 'cut', safety: clear, startedAt: new Date(NOW - 100 * DAY).toISOString(), nowMs: NOW })).toBe('This cut has run for 14 weeks.');
    for (const holdReason of ['under_18', 'low_bmi', 'pregnancy']) expect(phaseLengthLine({ goal: 'cut', safety: clear, holdReason, startedAt: NOW - 100 * DAY, nowMs: NOW })).toBeNull();
  });
});

test('the wording holds no R2 term, em dash or medicine name', () => {
  const lines = [...Object.values(BODY_ANSWER_COPY).filter((v) => typeof v === 'string'), ...BODY_ANSWER_COPY.pregnancyOptions.map((o) => o.label)];
  for (const line of lines) {
    expect(line).not.toMatch(/\u2014|semaglutide|tirzepatide|wegovy|mounjaro|\bmg\b/i);
    for (const re of R2_BLACKLIST) expect(line).not.toMatch(re);
  }
});

test('every caller of the hold, the coach gate and the engine passes the pregnancy answer', () => {
  const root = path.join(__dirname, '../..');
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
  // Reads kept apart on purpose: weightJump is silent before it is asked (weightJumpFacts), and Send to AI and the
  // check-in's extra question are closed by their callers' own gates.
  const ELSEWHERE = ['lib/weightJump.js', 'lib/bestCoach/reads.js', 'lib/askForFeedback/buildFeedbackPrompt.js'];
  const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    if (e.name === '__tests__') return [];
    const f = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(f) : (f.endsWith('.js') ? [f] : []);
  });
  const missing = [];
  for (const f of ['lib', 'screens', 'hooks', 'components'].flatMap(walk)) {
    const src = read(f);
    for (const m of src.matchAll(/(?<!function )\b(?:deficitHoldReason|coachFiguresWithheld)\(\{([\s\S]*?)\}\)/g)) {
      if (!m[1].includes('pregnancy') && !ELSEWHERE.includes(f)) missing.push(f);
    }
  }
  expect(missing).toEqual([]);
  for (const f of ['lib/goalPhaseSave.js', 'screens/NutritionTargetsScreen.js', 'screens/ProOnboardingScreen.js', 'screens/CoachOutputScreen.js']) {
    expect(read(f)).toMatch(/pregnancy:\s+pregnancy(?:Now|In\()/);
  }
  // Every screen that withholds a weight figure by the shared verdict also withholds it for this answer.
  for (const f of ['screens', 'hooks', 'components'].flatMap(walk)) {
    if (/withholdsWeightFigures\(/.test(read(f))) expect([f, /weightReadOff|pregnancyIn\(/.test(read(f))]).toEqual([f, true]);
  }
  expect(read('screens/BodyMetricsScreen.js')).toMatch(/edFlag: liveRaise\.edFlag \|\| weightReadOff, scoffHeld: liveRaise\.scoffHeld \|\| weightReadOff \}/);
  expect(read('screens/WeeklyStoryScreen.js')).toMatch(/suppress: readInput\.suppress \|\| weightReadOff,/);
  expect(read('lib/coachReport.js')).toMatch(/\(await readPregnancy\(userId\)\) \? \[\] : weights/);
  expect(read('screens/HomeScreen.js')).toMatch(/pregnancyIn\(useAppStore\.getState\(\)\) \? \{ edFlagOpen: true, weightFiguresWithheld: true \}/);
  // Weight gained in pregnancy never teaches the maintenance estimate, which would lower the point calories are held at.
  expect(read('screens/CoachOutputScreen.js')).toMatch(/confounded: [^\n]*\|\| !!pregnancyIn\(useAppStore\.getState\(\)\)/);
  expect(read('lib/weightJumpFacts.js')).toMatch(/pregnancyOf\(held\) \|\| pregnancyOf\(userProfile\)\) return null/);
});

test('Settings saves the answer on the live profile, then raises an old deficit and re-lays the reminders', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../screens/SettingsCoachingScreen.js'), 'utf8');
  expect(src).toMatch(/await saveLocalProfile\(user\.id, withBodyAnswers\(current, answers, Date\.now\(\)\)\);[\s\S]{0,260}noteTargetInputsChanged\(user\.id\);[\s\S]{0,160}relayWeighInFromPrefs\(\)/);
  expect(src).toMatch(/!== 'male' \|\| pregnancy\) \?/);
});

test('the answers are read by no telemetry, share, Community or Send to AI module', () => {
  const root = path.join(__dirname, '../..');
  const files = ['lib/observability', 'lib/community', 'lib/shareCard', 'lib/askForFeedback'].flatMap((d) => fs.readdirSync(path.join(root, d))
    .filter((n) => n.endsWith('.js')).map((n) => `${d}/${n}`));
  expect(files.length).toBeGreaterThan(10);
  for (const f of files) expect([f, /pregnancyAnswer|weightLossMedicine|bodyAnswers/.test(fs.readFileSync(path.join(root, f), 'utf8'))]).toEqual([f, false]);
});
