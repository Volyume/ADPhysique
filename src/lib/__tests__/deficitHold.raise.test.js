/**
 * deficitHold.raise.test.js (founder rulings, 24 Dec 2026): when a change of age or body data puts somebody under 18 or
 * under a BMI of 18.5, a calorie target under the engine's maintenance goes up to it at once, however it was set, and
 * never down; and the goals that lose weight are not offered while that holds.
 */
const mockStore = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k) => Promise.resolve(Object.prototype.hasOwnProperty.call(mockStore, k) ? mockStore[k] : null)),
  setItem: jest.fn((k, v) => { mockStore[k] = v; return Promise.resolve(); }),
  removeItem: jest.fn((k) => { delete mockStore[k]; return Promise.resolve(); }),
}));
const mockDb = {};
jest.mock('../database', () => ({
  getOpenEdPatternFlag: jest.fn(() => Promise.resolve(null)),
  getNutritionTargets: jest.fn(() => Promise.resolve(mockDb.targets)),
  saveNutritionTargets: jest.fn((uid, t) => { mockDb.saved.push(t); mockDb.targets = { ...t }; return Promise.resolve('id'); }),
  getUserBodyProfile: jest.fn(() => (mockDb.bodyThrows ? Promise.reject(new Error('locked')) : Promise.resolve(mockDb.body))),
  getLatestBodyComposition: jest.fn(() => Promise.resolve(null)),
  getMorningWeights: jest.fn(() => Promise.resolve(mockDb.weights)),
  getEffectiveMaintenanceMemo: jest.fn(() => Promise.resolve(null)),
  saveEffectiveMaintenanceMemo: jest.fn(),
  getRecapData: jest.fn(() => Promise.resolve(null)),
  getCoachOutputHistory: jest.fn(() => Promise.resolve(mockDb.history ?? [])),
}));
jest.mock('../food/db', () => ({ getRecentIntakeSummary: jest.fn(() => Promise.resolve({ avgKcal: null, daysLogged: 0, days: [] })) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const fs = require('fs');
const path = require('path');
const { calculateNutritionTargets, SAFE_MINIMUM_LINE } = require('../nutritionEngine');
const { TRAINING_PHASES } = require('../coachingGoals');
const { goalsOffered, goalNamed, profileHoldReason, reviewShown, RATE_HOLD_LINES } = require('../deficitHold');
const { enforceDeficitHold, enforceEnergyChoice, writeChoiceRecord, readChoiceRecord } = require('../energyChoiceEnforce');
const { subscribeTargetRaised } = require('../targetInputsSignal');
const { ownTargetsToRow } = require('../ownTargets');
const useAppStore = require('../../store/useAppStore').default;

const src = (p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', p), 'utf8');
const dob = (years) => `${new Date().getFullYear() - years}-01-01`;
const inputsAt = (o = {}) => ({ sex: 'male', heightCm: 180, weightKg: 84, activityLevel: 'moderate', goal: 'mild_cut', ...o });
const engineAt = (ageYears, o) => calculateNutritionTargets({ ageYears, ...inputsAt(o) });
const ageNow = (d) => require('../ageFromDateOfBirth').ageFromDateOfBirth(d, Date.now());

const before = useAppStore.getState();
beforeEach(() => {
  for (const k of Object.keys(mockStore)) delete mockStore[k];
  Object.assign(mockDb, {
    saved: [], bodyThrows: false, body: { sex: 'male', dateOfBirth: dob(34), heightCm: 180 }, weights: [{ weightKg: 84, loggedAt: Date.now() }],
  });
  const cut = engineAt(ageNow(dob(34)));
  mockDb.targets = { ...cut, gdprConsented: 1, tdee: cut.tdee };
  useAppStore.setState({ user: { id: 'u1' }, userProfile: { daysPerWeek: 3 } });
});
afterAll(() => useAppStore.setState({ user: before.user, userProfile: before.userProfile }));

const minor = () => { mockDb.body.dateOfBirth = dob(17); };
const lowBmi = () => { mockDb.weights = [{ weightKg: 56, loggedAt: Date.now() }]; }; // 17.3

describe('raised at once, and only raised', () => {
  test('an adult at a normal BMI: nothing is written', async () => {
    expect(await enforceDeficitHold('u1')).toBe('not_held');
    expect(await enforceEnergyChoice('u1')).toBe('not_suppressed');
    expect(mockDb.saved).toHaveLength(0);
  });

  test('under 18: the engine\'s own cut goes to what Recalculate gives for them now, in one write', async () => {
    minor();
    const now = engineAt(ageNow(mockDb.body.dateOfBirth));
    expect(mockDb.targets.targetKcal).toBeLessThan(now.maintenanceKcal);
    const told = jest.fn();
    const stop = subscribeTargetRaised(told);
    expect(await Promise.all([enforceDeficitHold('u1'), enforceEnergyChoice('u1')])).toEqual(['raised', 'not_suppressed']);
    stop();
    expect(mockDb.saved).toHaveLength(1);
    expect(told).toHaveBeenCalledTimes(1);
    expect(mockDb.targets).toMatchObject({ targetKcal: now.targetKcal, tdee: now.maintenanceKcal, goal: 'mild_cut' });
    expect(mockDb.targets.warnings.filter((w) => w === SAFE_MINIMUM_LINE)).toHaveLength(1);
    const { proteinG, fatG, carbsG, targetKcal } = mockDb.targets;
    expect(Math.abs(proteinG * 4 + fatG * 9 + carbsG * 4 - targetKcal)).toBeLessThanOrEqual(4);
  });

  test('low BMI, by weight or by height', async () => {
    lowBmi();
    mockDb.targets.targetKcal = 1700;
    expect(await enforceDeficitHold('u1')).toBe('raised');
    expect(mockDb.targets.targetKcal).toBe(engineAt(ageNow(dob(34)), { weightKg: 56 }).maintenanceKcal);
    mockDb.weights = [{ weightKg: 70, loggedAt: Date.now() }];
    mockDb.body.heightCm = 200; // 17.5
    mockDb.targets.targetKcal = 1900;
    expect(await enforceDeficitHold('u1')).toBe('raised');
    expect(mockDb.targets.targetKcal).toBe(engineAt(ageNow(dob(34)), { weightKg: 70, heightCm: 200 }).maintenanceKcal);
  });

  test('a slider choice: raised, and its record no longer names the old deficit as the engine\'s target', async () => {
    const base = { ...mockDb.targets };
    await writeChoiceRecord({ position: -1, appliedPosition: -1, chosenKcal: 2200, base });
    mockDb.targets.targetKcal = 2200;
    minor();
    expect(await enforceEnergyChoice('u1')).toBe('raised');
    const raised = mockDb.targets.targetKcal;
    const rec = await readChoiceRecord();
    expect(rec).toMatchObject({ chosenKcal: raised, appliedPosition: 0, base: { targetKcal: raised } });
    // Calm mode afterwards finds the engine's figure already there.
    mockStore[require('../wellbeing').WELLBEING_KEY] = 'calm';
    expect(await enforceEnergyChoice('u1')).toBe('nothing_to_revert');
    expect(mockDb.targets.targetKcal).toBe(raised);
  });

  test('a coach-changed target, which matches no choice record', async () => {
    await writeChoiceRecord({ position: 0, appliedPosition: 0, chosenKcal: 2427, base: mockDb.targets });
    mockDb.targets.targetKcal -= 150;
    minor();
    expect(await enforceDeficitHold('u1')).toBe('raised');
  });

  test('a figure the person typed: raised, and it stays their own row', async () => {
    mockDb.targets = ownTargetsToRow({ kcal: 1800, proteinG: 120, gdprConsented: true });
    minor();
    expect(await enforceDeficitHold('u1')).toBe('raised');
    expect(mockDb.targets).toMatchObject({
      targetKcal: engineAt(ageNow(mockDb.body.dateOfBirth)).maintenanceKcal, proteinG: 120, bmrMethod: 'own', carbsG: null, goal: null, tdee: null, warnings: null,
    });
    expect(mockStore['@volyume_nutrition_targets']).toBeUndefined();
  });

  test('a figure typed by somebody who only tracks food, with no training days saved, goes up as well', async () => {
    const typed = ownTargetsToRow({ kcal: 1700, gdprConsented: true });
    useAppStore.setState({ userProfile: {} });
    mockDb.targets = typed;
    expect(await enforceDeficitHold('u1')).toBe('not_held');
    lowBmi();
    expect(await enforceDeficitHold('u1')).toBe('raised');
    expect(mockDb.targets.targetKcal).toBe(engineAt(ageNow(dob(34)), { weightKg: 56, activityLevel: 'light' }).maintenanceKcal);
    expect(mockDb.targets).toMatchObject({ bmrMethod: 'own', activityLevel: null });
  });

  test('an engine row with no activity level or training days uses its stored maintenance, not the lower no-days one', async () => {
    useAppStore.setState({ userProfile: {} });
    mockDb.targets = { ...mockDb.targets, activityLevel: null, targetKcal: 2300, tdee: 2900 };
    minor();
    expect(await enforceDeficitHold('u1')).toBe('raised');
    expect(mockDb.targets.targetKcal).toBe(2900);
  });

  test('a typed figure with nothing to work maintenance out from is left as it is', async () => {
    mockDb.targets = ownTargetsToRow({ kcal: 1800, gdprConsented: true });
    mockDb.body = { sex: null, dateOfBirth: dob(17), heightCm: null };
    expect(await enforceDeficitHold('u1')).toBe('no_maintenance');
    expect(mockDb.saved).toHaveLength(0);
  });

  test.each([['at', 0], ['above', 300]])('a target %s maintenance is untouched', async (_l, over) => {
    minor();
    mockDb.targets.targetKcal = engineAt(ageNow(mockDb.body.dateOfBirth)).maintenanceKcal + over;
    expect(await enforceDeficitHold('u1')).toBe('nothing_to_raise');
    expect(mockDb.saved).toHaveLength(0);
  });

  test('back to an adult at a normal BMI, the raised target stays', async () => {
    minor();
    await enforceDeficitHold('u1');
    const raised = mockDb.targets.targetKcal;
    mockDb.body.dateOfBirth = dob(34);
    expect(await enforceDeficitHold('u1')).toBe('not_held');
    expect(mockDb.targets.targetKcal).toBe(raised);
  });

  test('a failed read writes nothing, and another account\'s profile in the store is never used', async () => {
    mockDb.bodyThrows = true;
    expect(await enforceDeficitHold('u1')).toBe('not_held');
    mockDb.bodyThrows = false;
    mockDb.body = null;
    useAppStore.setState({ userProfile: { age: 15, sex: 'male', heightCm: 180 } });
    expect(await enforceDeficitHold('u2')).toBe('not_held');
    expect(mockDb.saved).toHaveLength(0);
  });
});

describe('when it runs', () => {
  test('database.js says so after each write the rule depends on has committed', () => {
    const db = src('src/lib/database.js');
    for (const fn of ['saveNutritionTargets', 'saveUserBodyProfile', 'logMorningWeight', 'updateMorningWeightById', 'deleteMorningWeightById', 'applyCoachCalorieAdjustmentAtomically']) {
      const at = db.indexOf(`export async function ${fn}(`);
      const body = db.slice(at, db.indexOf('\n}', at));
      expect(body).toMatch(/noteTargetInputsChanged\((userId|args\.userId)\)/);
      expect(body.lastIndexOf('noteTargetInputsChanged')).toBeGreaterThan(Math.max(body.lastIndexOf('runAsync'), body.lastIndexOf('InTx')));
    }
  });
  test('App.js answers that, and asks again once a sync has brought rows down', () => {
    const app = src('App.js');
    expect(app).toMatch(/subscribeTargetInputsChanged\([\s\S]{0,140}enforceDeficitHold\(uid\)/);
    expect(app).toMatch(/subscribeTargetRaised\(\(\) => useAppStore\.getState\(\)\.markDataPulled/);
    expect(app).toMatch(/dataPulledVersion !== prev\.dataPulledVersion[\s\S]{0,60}enforceEnergyChoice\(s\.user\.id\)/);
  });
  test('Nutrition targets reads the row again when it was raised underneath it', () => {
    expect(src('src/screens/NutritionTargetsScreen.js')).toMatch(/subscribeTargetRaised\([\s\S]{0,80}setSavedReadAttempt/);
  });
});

describe('the goals below maintenance are not offered while it holds', () => {
  test('only those go, and only with a reason', () => {
    expect(goalsOffered(TRAINING_PHASES, null)).toBe(TRAINING_PHASES);
    for (const reason of ['under_18', 'low_bmi']) {
      expect(goalsOffered(TRAINING_PHASES, reason).map((p) => p.value)).toEqual(TRAINING_PHASES.map((p) => p.value).filter((v) => v !== 'cut' && v !== 'recomp'));
    }
    const keys = ['lean_gain', 'maintain', 'recomp', 'mild_cut', 'aggressive_cut'].map((key) => ({ key }));
    expect(goalsOffered(keys, 'low_bmi').map((g) => g.key)).toEqual(['lean_gain', 'maintain']);
    expect(goalsOffered(keys, null)).toBe(keys);
  });
  test('the profile in memory answers for the first render', () => {
    expect(profileHoldReason({ age: 17 })).toBe('under_18');
    expect(profileHoldReason({ age: 30, heightCm: 180, weightKg: 56 })).toBe('low_bmi');
    expect(profileHoldReason({ age: 30, heightCm: 180, weightKg: 84 })).toBeNull();
    expect(profileHoldReason(null)).toBeNull();
  });
  test('every screen that lists goals lists the offered ones', () => {
    expect(src('src/screens/NutritionTargetsScreen.js')).toMatch(/goalsOffered\(goalOptionsFor\(/);
    expect(src('src/screens/ProGoalSetupScreen.js')).toMatch(/goalsOffered\(TRAINING_PHASES, useDeficitHold\(navigation\)\)/);
    expect(src('src/screens/PlanUpdateScreen.js')).toMatch(/goalsOffered\(TRAINING_PHASES, useDeficitHold\(navigation\)\)/);
    expect(src('src/screens/ProOnboardingScreen.js')).toMatch(/goalsOffered\(TRAINING_PHASES, deficitHoldReason\(/);
    for (const f of ['ProGoalSetupScreen', 'PlanUpdateScreen', 'ProOnboardingScreen']) {
      expect(src(`src/screens/${f}.js`)).not.toMatch(/options=\{TRAINING_PHASES\.map/);
    }
  });
});

describe('a deficit goal already chosen, while the deficit is held', () => {
  const cut = {
    weekLabel: 'Week 4 \u00b7 Mild cut', whyThisWeek: 'x', goalPhase: 'mild_cut', primary: { reasonKey: 'holding_off_target' }, hasEnoughData: true,
    trend: { delta: -0.4, deltaLabel: 'Down 0.4 kg', onTarget: true, inBand: true, goalRatePct: -0.375 },
    weight: { onTarget: true, goalPhase: 'mild_cut' }, sessionsPlanned: 3, sessionsCompleted: 3, prsThisWeek: 1, recoveryFlag: 'normal',
    heldDecisions: [
      { type: 'calories', reason: RATE_HOLD_LINES[0] },
      { type: 'calories', code: 'waiting_for_weeks', reason: 'waits' },
      { type: 'calories', reason: SAFE_MINIMUM_LINE },
      { type: 'ed_pattern_lockout', reason: 'safety' },
    ],
  };
  test('the review leaves out the goal, its rate and the verdict on it, and keeps every safety line and the measured trend', () => {
    for (const goalPhase of ['mild_cut', 'recomp']) {
      const shown = reviewShown({ ...cut, goalPhase }, 'low_bmi');
      expect(shown).toMatchObject({ weekLabel: 'Week 4', whyThisWeek: null, goalPhase: null });
      expect(shown.trend).toMatchObject({ delta: -0.4, deltaLabel: 'Down 0.4 kg', onTarget: null, inBand: null, goalRatePct: null });
      expect(shown.heldDecisions.map((d) => d.reason)).toEqual([SAFE_MINIMUM_LINE, 'safety']);
    }
    for (const reasonKey of ['on_target_holding', 'off_target_cal_up', 'off_target_cal_down']) {
      expect(reviewShown({ ...cut, primary: { reasonKey } }, 'under_18').whyThisWeek).toBeNull();
    }
    expect(cut.trend.onTarget).toBe(true); // the saved review is not touched
  });
  test('anybody else, any other goal and any other sentence is as it came', () => {
    expect(reviewShown(cut, null)).toBe(cut);
    const bulk = { ...cut, goalPhase: 'mild_bulk', weekLabel: 'Week 4 \u00b7 Lean bulk' };
    expect(reviewShown(bulk, 'under_18')).toBe(bulk);
    expect(reviewShown(null, 'under_18')).toBeNull();
    expect(reviewShown({ ...cut, primary: { reasonKey: 'rapid_loss_corrected' } }, 'under_18').whyThisWeek).toBe('x');
  });
  test('the hold lines and codes are the engine\'s own', () => {
    const engine = src('src/lib/weeklyCoach.js');
    RATE_HOLD_LINES.forEach((l) => expect(engine).toContain(l));
    ['step_too_small', 'three_weeks_close', 'waiting_for_weeks'].forEach((c) => expect(engine).toContain(`code: '${c}'`));
  });
  test('the weekly story says no more than the review', () => {
    const { buildWeeklyStory } = require('../weeklyStory');
    const text = (o) => buildWeeklyStory({ coachOutput: o }).chapters.map((c) => c.body).join(' | ');
    expect(text(cut)).toMatch(/on target for your goal[\s\S]*Your weight trend is on target/);
    expect(text(reviewShown(cut, 'under_18'))).not.toMatch(/on target|for your goal/);
    expect(text(reviewShown(cut, 'under_18'))).toContain(SAFE_MINIMUM_LINE);
  });
  test('no share is offered for losing weight at the old rate, and none names it', () => {
    const { isGreatWeek, buildWeeklyRecapParams } = require('../shareCard/greatWeek');
    expect(isGreatWeek(cut).great).toBe(true);
    expect(isGreatWeek(reviewShown(cut, 'low_bmi')).great).toBe(false);
    expect(buildWeeklyRecapParams(cut, { includeProgress: true }).hero.heading).toBe('weight lost this week');
    expect(JSON.stringify(buildWeeklyRecapParams(reviewShown(cut, 'low_bmi'), { includeProgress: true }))).not.toMatch(/weight lost|on target/);
  });
  test('a goal or phase is named only when it still stands', () => {
    for (const k of ['cut', 'recomp', 'mild_cut', 'aggressive_cut']) {
      expect(goalNamed(k, 'low_bmi')).toBeNull();
      expect(goalNamed(k, null)).toBe(k);
    }
    expect(goalNamed('lean_gain', 'under_18')).toBe('lean_gain');
    expect(goalNamed(undefined, null)).toBeNull();
  });
  test.each([
    ['src/screens/CoachOutputScreen.js', /const shown = reviewShown\(output, deficitHeld\);\s+const \{ weekLabel, whyThisWeek \} = shown;/],
    ['src/screens/CoachOutputScreen.js', /isGreatWeek\(shown\)[\s\S]*weeklyRecapDataFor\(shown,[\s\S]*visibleHeldDecisions\(shown\.heldDecisions\)[\s\S]*trendInBand\(shown\.trend\)/],
    ['src/screens/WeeklyStoryScreen.js', /coachOutput: reviewShown\(readInput\.coachOutput, deficitHeld\)/],
    ['src/screens/CoachHeldHistoryScreen.js', /savedWeeks\.map\(\(w\) => reviewShown\(w, deficitHeld\)\)[\s\S]*savedHistory\.map\(\(w\) => reviewShown\(w, deficitHeld\)\)/],
    ['src/screens/BodyMetricsScreen.js', /goalNamed\(savedVerdict\?\.goalPhase, deficitHeld\) \? savedVerdict : null/],
    ['src/hooks/useWeightTrend.js', /goalNamed\(lastCoach\?\.weight\?\.goalPhase, heldNow\)/],
    ['src/screens/YouScreen.js', /PHASE_LABELS\[goalNamed\(safeProfile\.trainingPhase, deficitHeld\)\]/],
    ['src/screens/YouScreen.js', /cutUndone\(latestDecision\) \? null : decisionNumbersLine\([\s\S]*cutUndone\(thisWeekDecision\) \? null : decisionVerdictLine\(/],
    ['src/screens/HomeScreen.js', /if \(!goalNamed\(currentNutritionKey, reason\)\) \{ setPhaseMismatch\(null\); return; \}/],
    ['src/screens/PlanUpdateScreen.js', /phases\.some\(\(ph\) => ph\.value === selectedPhase\)[\s\S]*value=\{phaseLabel\(selectedPhase\) \?\? 'Choose your goal'\}/],
    ['src/screens/GoalChangeSummaryScreen.js', /goalNamed\(previous\.phase, useDeficitHold\(navigation\)\)/],
    ['src/lib/coachReport.js', /held && targets && !goalNamed\(targets\.goal, held\) \? \{ \.\.\.targets, phase: null \}[\s\S]{0,80}reviewShown\(w, held\)/],
  ])('%s shows it that way', (file, re) => {
    expect(src(file)).toMatch(re);
  });
  test('Nutrition targets names the saved goal as its own form does', () => {
    const s = src('src/screens/NutritionTargetsScreen.js');
    expect(s).toMatch(/const shownGoal = goalHeld \? 'maintain' : results\?\.goal;/);
    expect(s).not.toMatch(/(includes\(|\[)results\.goal\b|sentenceCase\(results\??\.phase/);
  });
});

test('the slider on an open targets page: a low weigh-in or an age saved since then sets its lowest point at maintenance', () => {
  const { strictestBounds, floorInputsFromProfile } = require('../energyChoice');
  const { normaliseMaintenanceInputs } = require('../effectiveMaintenanceService');
  const target = { targetKcal: 2322, maintenanceKcal: 2322 };
  const opened = { sex: 'male', weightKg: 83.8, bodyFatPercent: null, bodyFatSource: null, ageYears: 34, heightCm: 180 };
  const now = (over) => floorInputsFromProfile(normaliseMaintenanceInputs({ sex: 'male', weightKg: 83.8, dateOfBirth: '1992-01-01', heightCm: 180, ...over }));
  expect(strictestBounds(target, [opened, null]).min).toBeLessThan(2322);
  expect(strictestBounds(target, [opened, null, now({ weightKg: 53.8 })]).min).toBe(2322);
  expect(strictestBounds(target, [opened, null, now({ dateOfBirth: `${new Date().getFullYear() - 16}-01-01` })]).min).toBe(2322);
  const s = src('src/screens/NutritionTargetsScreen.js');
  expect(s).toMatch(/setHeldFloorInputs\(floorInputsFromProfile\(normaliseMaintenanceInputs\(inputs\)\)\)/);
  expect(s).toMatch(/\}, \[savedFloorInputs, lastCalcInputs, heldFloorInputs\]\);\s+\}, \[rawResults/);
});

test('the live workout summary: a flag open from an earlier launch withholds the comparison, calm mode alone does not', () => {
  const s = src('src/screens/WorkoutSummaryScreen.js');
  expect(s).toMatch(/setFlagOpen\(!!edFlag\)/);
  expect(s).toMatch(/: \(raisedAny \|\| !calmKnown \|\| flagOpen \? null : comparisonCopy\(comparison, \{ calmSuppressed \}\)\)/);
});

describe('a week the engine did not judge names no deficit goal either', () => {
  const { runWeeklyCoach } = require('../weeklyCoach');
  const { displayWeekLabel } = require('../coachGoalLabel');
  const { weeklyRecapDataFor, buildWeeklyRecapParams } = require('../shareCard/greatWeek');
  const { gatherCoachReportData, buildCoachReportHtml } = require('../coachReport');
  const DAY = 86400000;
  const NOW = Date.now();
  // The real engine: too early in the phase, too few workouts, too few weigh-ins.
  const UNJUDGED = { 'first week': { weeksInPhase: 1 }, 'under half the workouts': { sessionsCompleted: 1 }, 'too few weigh-ins': { weighIns: 2 } };
  const review = (goalPhase, { weighIns = 35, ...over }) => runWeeklyCoach({
    checkin: { weekStart: NOW - 7 * DAY, energyScore: 4, sorenessScore: 2, sleepHours: 7.5, calsAdherence: 'hit', trainingPerformance: 'hit' },
    morningWeights: Array.from({ length: weighIns }, (_, i) => ({ weightKg: 56, loggedAt: NOW - (weighIns - 1 - i) * DAY })),
    sessionsCompleted: 4, sessionsPlanned: 4, goalPhase, weeksInPhase: 5, currentCalTarget: 2300, currentMaintenanceKcal: 2300,
    bodyweightKg: 56, sex: 'male', stepsEnabled: false, currentStepsTarget: 0, recentWeeklyHistory: [], nowMs: NOW, ...over,
  });
  const DEFICIT_NAME = /\bcut\b|lose (fat|weight)|recomp/i;
  const PHASE_OF = { mild_cut: 'cut', recomp: 'recomp' };
  const header = (o, phase) => displayWeekLabel(o.weekLabel, phase, o.goalPhase);
  const card = (o, phase) => buildWeeklyRecapParams(weeklyRecapDataFor(o, 4), { includeProgress: true, weekLabel: header(o, phase) || '' });

  describe.each(['under_18', 'low_bmi'])('%s', (reason) => {
    const hold = reason === 'under_18' ? minor : lowBmi;
    test.each(Object.entries(UNJUDGED))('%s: header and share card', (_name, over) => {
      for (const [goalPhase, phase] of Object.entries(PHASE_OF)) {
        const saved = review(goalPhase, over);
        expect(header(saved, phase)).toMatch(DEFICIT_NAME); // what everybody else reads
        const shown = reviewShown(saved, reason);
        expect(shown.weekLabel).toMatch(/^Week \d+$/);
        expect(header(shown, phase)).toBe(shown.weekLabel);
        expect(JSON.stringify(card(shown, phase))).not.toMatch(DEFICIT_NAME);
        expect(shown).toMatchObject({ goalPhase: null, whyThisWeek: saved.whyThisWeek, sessionsCompleted: saved.sessionsCompleted, trend: { onTarget: null } });
      }
      for (const goalPhase of ['maint', 'mild_bulk']) {
        const saved = review(goalPhase, over);
        expect(reviewShown(saved, reason)).toBe(saved);
      }
    });
    test('the report: week headings and the Phase row', async () => {
      mockDb.history = Object.values(UNJUDGED).map((over, i) => ({ ...review('mild_cut', over), weekStart: NOW - (i + 1) * 7 * DAY }));
      useAppStore.setState({ userProfile: { daysPerWeek: 3, trainingPhase: 'cut' } });
      const html = async () => buildCoachReportHtml(await gatherCoachReportData('u1'));
      expect(await html()).toMatch(/<td>Phase<\/td><td class="n">Lose fat/);
      hold();
      for (const goal of ['mild_cut', 'aggressive_cut', 'recomp', null]) { // null: an old row with the phase in words only
        mockDb.targets = { ...mockDb.targets, goal, phase: 'Mild cut' };
        const held = await html();
        expect(held.match(/Week commencing/g)).toHaveLength(3);
        expect(held).not.toMatch(DEFICIT_NAME);
        expect(held).not.toContain('<td>Phase</td>');
      }
      mockDb.history = [];
    });
    test('a line with no week number, an old engine word and a missing key', () => {
      expect(reviewShown({ weekLabel: 'Mild cut', goalPhase: 'mild_cut' }, reason).weekLabel).toBeNull();
      expect(reviewShown({ weekLabel: 'Hold muscle, lose fat', goalPhase: 'maint' }, reason).weekLabel).toBeNull();
      expect(reviewShown({ weekLabel: 'Week 6 \u00b7 Moderate cut' }, reason).weekLabel).toBe('Week 6');
      for (const weekLabel of ['Week 6', 'Maintenance', undefined]) {
        const o = { weekLabel, goalPhase: 'maint' };
        expect(reviewShown(o, reason)).toBe(o);
      }
    });
  });
});
