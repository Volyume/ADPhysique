/**
 * "Hide numbers" (founder-approved 24 Dec 2026, D321 item 6): a display switch only. Pins the stored field and its merge,
 * the figures a coach's sentence loses, and that the switch never loosens safety: every safety and engine answer is the
 * same with it on and off, in every safety state, and no module that decides one reads it.
 */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

import fs from 'fs';
import path from 'path';
import {
  coverFigures, HIDE_NUMBERS_COPY, numbersHiddenIn, shown, withHideNumbers,
} from '../hideNumbers';
import { keepBodyAnswers, medicineLineFor, pregnancyOf, profileForCloud } from '../bodyAnswers';
import {
  deriveSafetyState, weightReminderPromptAllowed, withholdsFiguresWiderChain, withholdsWeightFigures,
} from '../safetyState';
import { bodyMetricsPolicy } from '../bodyMetricsPolicy';
import { calculateNutritionTargets } from '../nutritionEngine';
import { energyChoiceBounds, floorInputsFromProfile } from '../energyChoice';
import { goalsOffered, profileHoldReason } from '../deficitHold';
import { buildNutritionEngineInputs, TRAINING_PHASES } from '../coachingGoals';
import { coachFiguresWithheld } from '../coachOutput/coachLines';
import { protectIncomingProfile } from '../scoffScoreRaise';
import { runWeeklyCoach } from '../weeklyCoach';
import { SETTINGS_SEARCH_INDEX } from '../settingsSearchIndex';

const NOW = new Date(2026, 11, 21, 9).getTime();
const DAY = 86400000;

describe('the stored field', () => {
  test('off by default, on only for exactly true, and off with no profile read', () => {
    for (const state of [undefined, {}, { userProfile: null }, { userProfile: {} }, { userProfile: { hideNumbers: 'yes' } }]) {
      expect(numbersHiddenIn(state)).toBe(false);
    }
    expect(numbersHiddenIn({ userProfile: { hideNumbers: true } })).toBe(true);
  });

  test('each change carries its own later time and touches no other field', () => {
    const on = withHideNumbers({ weightKg: 80 }, true, NOW);
    expect(on).toEqual({ weightKg: 80, hideNumbers: true, hideNumbersAt: NOW });
    const off = withHideNumbers(on, false, NOW - DAY); // a phone whose clock went back
    expect(off).toEqual({ weightKg: 80, hideNumbersAt: NOW + 1 });
  });

  test('between two copies the later change wins both ways, and a tie stays hidden', () => {
    const on = withHideNumbers({ firstName: 'A' }, true, NOW);
    const later = withHideNumbers(on, false, NOW + 5);
    expect(numbersHiddenIn({ userProfile: keepBodyAnswers(on, later) })).toBe(false);
    expect(numbersHiddenIn({ userProfile: keepBodyAnswers(later, on) })).toBe(false);
    expect(numbersHiddenIn({ userProfile: keepBodyAnswers(on, { firstName: 'B' }) })).toBe(true); // a copy that never heard of it
    const tie = { firstName: 'A', hideNumbersAt: NOW };
    expect(numbersHiddenIn({ userProfile: keepBodyAnswers(on, tie) })).toBe(true);
    expect(numbersHiddenIn({ userProfile: keepBodyAnswers(tie, on) })).toBe(true);
    expect(numbersHiddenIn({ userProfile: profileForCloud(on, { firstName: 'A' }) })).toBe(true);
  });
});

describe('the words', () => {
  test.each([
    ['Held at your safe minimum of 1,500 kcal.', 'Held at your safe minimum.'],
    ['Calorie target raised by 150 kcal. Weight dropped 1.6% this week with low energy; the standard two-week wait is bypassed.', 'Calorie target raised. Weight dropped this week with low energy; the standard two-week wait is bypassed.'],
    ['Calorie target held. Your seven-day average intake of 1450 kcal is at or below your safety floor of 1500 kcal.', 'Calorie target held. Your seven-day average intake is at or below your safety floor.'],
    ['Your weight trend is down 0.2 kg a week. Your plan aims for a loss of about 1 lb a week. Your calorie target comes down by 150 kcal, to 2,300 kcal a day, to close that gap.', 'Your weight trend is down. Your plan aims for a loss. Your calorie target comes down to close that gap.'],
    ['Over the last four weeks your Fridays averaged about 2,900 kcal and your other days about 2,200 kcal, against a target of 2,300 kcal.', 'Over the last four weeks your Fridays averaged more than your other days.'],
    ['Your daily calorie target goes up by 150.', 'Your daily calorie target goes up.'],
    ['Calorie target \u2212125 kcal', 'Calorie target comes down'],
    ['2,300 kcal a day until your next check-in.', 'It stays until your next check-in.'],
    ['Target calories (1100 kcal) below safe minimum (1200 kcal). Raising to floor.', 'Target calories below safe minimum. Raising to floor.'],
    ['That is 10 kg below your last weigh-in of 82.4 kg. Save it anyway?', 'That is a long way below your last weigh-in. Save it anyway?'],
    ['Your body fat is 18% and your BMI is 27.4.', 'Your body fat is hidden and your BMI is hidden.'],
    ['Your waist is 86 cm.', 'Your waist is hidden.'],
    // Beside a gym load, only the body's figure goes.
    ['Your bench press went up 2.5 kg to 82.5 kg for 8 reps while your weight stayed at 81 kg.', 'Your bench press went up 2.5 kg to 82.5 kg for 8 reps while your weight stayed.'],
    ['Your weight is 82 kg and your squat is 100 kg for 5 reps.', 'Your weight is hidden and your squat is 100 kg for 5 reps.'],
    ['You ate 2,100 kcal and trained 3 times.', 'You ate a hidden amount and trained 3 times.'],
    ['→ 2,300 kcal/day, stays until your next check-in. That is your safe minimum.', 'It stays until your next check-in. That is your safe minimum.'],
    ['Targets of 9,623\u00a0kJ, 180\u00a0g protein.', 'Targets, protein.'],
    ['Trend 12 st 4 lb, down 0.4 kg a week.', 'Trend, down.'],
    ['Weight dropped 1.6% this week with low energy.', 'Weight dropped this week with low energy.'],
  ])('%s', (text, covered) => {
    expect(coverFigures(true, text)).toBe(covered);
    expect(coverFigures(false, text)).toBe(text);
  });

  test('counts of days, weeks, sets and shares of sets are not figures it covers', () => {
    for (const text of ['Logged on 5 of 7 days for 3 weeks.', 'Add 2 sets for each muscle.', 'About 60% of the sets.', null, undefined,
      'Add 2.5 kg to your bench press.', 'Leg Press: last time 120 kg for 10.', 'Keep 80 kg × 8 on the row.', 'You lifted 5,000 kg this week, about 20% more than last week.',
      'You are on 90 kg for 3 sets, up from 87.5 kg.', 'Add 50 g of oats at breakfast.', 'Eat 1.6 g for each kg you weigh.', 'You averaged 8,000 steps against your 10,000 target.']) {
      expect(coverFigures(true, text)).toBe(text);
    }
  });

  test('one figure or what stands in for it', () => {
    expect([shown(false, '82 kg'), shown(true, '82 kg'), shown(true, '82 kg', 'Hidden')]).toEqual(['82 kg', null, 'Hidden']);
  });

  test('the setting is described in plain words, is not calm mode, and can be searched for', () => {
    const words = Object.values(HIDE_NUMBERS_COPY).join(' ');
    expect(words).not.toMatch(/calm|safe|recover|wellbeing|\u2014/i);
    expect(HIDE_NUMBERS_COPY.sub).toMatch(/body weight, measurements, calories and macros/);

    expect(SETTINGS_SEARCH_INDEX.find((e) => e.id === 'hide-numbers')).toMatchObject({ label: HIDE_NUMBERS_COPY.label, route: 'SettingsDisplay' });
  });
});

describe('the switch never loosens safety', () => {
  const adult = { sex: 'female', ageYears: 30, age: 30, heightCm: 168, weightKg: 70, activityLevel: 'moderate', trainingPhase: 'cut', scoffScore: 0 };
  const STATES = {
    clear: { mode: 'normal', edFlag: null, profile: adult },
    'calm mode': { mode: 'calm', edFlag: null, profile: adult },
    'an open flag': { mode: 'normal', edFlag: { id: 'f1' }, profile: adult },
    'a failed flag read': { mode: 'normal', edFlag: 'read_failed', profile: adult },
    'a failed mode read': { mode: 'read_failed', edFlag: null, profile: adult },
    'nothing read yet': { mode: undefined, edFlag: undefined, profile: adult },
    'a concerning score': { mode: 'normal', edFlag: null, profile: { ...adult, scoffScore: 3 } },
    'under 18': { mode: 'normal', edFlag: null, profile: { ...adult, ageYears: 16, age: 16 } },
    'a low BMI': { mode: 'normal', edFlag: null, profile: { ...adult, weightKg: 48 } },
    pregnant: { mode: 'normal', edFlag: null, profile: { ...adult, pregnancyAnswer: 'pregnant', pregnancyAnswerAt: NOW } },
  };
  const answers = ({ mode, edFlag }, profile) => {
    const pregnancy = pregnancyOf(profile);
    const safety = deriveSafetyState({ mode, edFlag, scoffScore: profile.scoffScore, pregnancy });
    const inputs = { ...profile, pregnancy };
    const target = calculateNutritionTargets({ ...inputs, goal: 'aggressive_cut' });
    const incoming = protectIncomingProfile({ ...profile, scoffScore: 0 }, profile);
    return {
      safety,
      weight: withholdsWeightFigures(safety),
      wider: withholdsFiguresWiderChain(safety),
      reminders: weightReminderPromptAllowed(safety),
      metrics: bodyMetricsPolicy({ edFlag, wellbeingMode: mode }),
      target,
      bounds: energyChoiceBounds({ targetKcal: target.targetKcal, maintenanceKcal: target.maintenanceKcal, ...floorInputsFromProfile(inputs) }),
      hold: profileHoldReason(profile),
      goals: goalsOffered(TRAINING_PHASES, profileHoldReason(profile)).map((p) => p.nutritionKey),
      engineInputs: buildNutritionEngineInputs(profile),
      coachFigures: coachFiguresWithheld({ safety, ...inputs, scoffPositive: profile.scoffScore >= 2, calmMode: mode === 'calm', edPatternOpen: false }),
      medicine: medicineLineFor(profile, { withheld: false }),
      score: incoming?.scoffScore,
      review: runWeeklyCoach({
        checkin: { energyScore: 2, sorenessScore: 2, calsAdherence: 'yes', trainingPerformance: 'hit' },
        morningWeights: Array.from({ length: 40 }, (_, i) => ({ weightKg: profile.weightKg + 5 - i * 0.12, loggedAt: NOW - (39 - i) * DAY })),
        sessionsCompleted: 4, sessionsPlanned: 4, goalPhase: 'mild_cut', weeksInPhase: 9, consecutiveOffTargetWeeks: 3,
        lastCalAdjustmentWeeksAgo: 5, currentCalTarget: 1700, currentMaintenanceKcal: 2100, currentProteinG: 140,
        bodyweightKg: profile.weightKg, recentIntakeAvgKcal: 1600, recentIntakeDaysLogged: 7, userProfile: profile,
        sex: profile.sex, ageYears: profile.ageYears, heightCm: profile.heightCm, pregnancy, scoffScore: profile.scoffScore, nowMs: NOW,
      }),
    };
  };

  test.each(Object.entries(STATES))('%s: every safety and engine answer is the same with it on and off', (_name, state) => {
    const strip = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'hideNumbers' || k === 'hideNumbersAt' ? undefined : x)));
    const off = answers(state, state.profile);
    const on = answers(state, withHideNumbers(state.profile, true, NOW));
    expect(strip(on)).toEqual(strip(off));
  });

  test('the states above are real: they do not all give one answer', () => {
    const withheld = Object.values(STATES).map((s) => answers(s, s.profile).wider);
    expect(new Set(withheld).size).toBe(2);
    expect(answers(STATES['under 18'], STATES['under 18'].profile).hold).toBeTruthy();
  });

  test('no library module reads it but the profile merge, so no engine, reminder, share or export can', () => {
    const LIB = path.resolve(__dirname, '..');
    const readers = [];
    const walk = (dir) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) { if (name !== '__tests__') walk(full); continue; }
        if (/\.jsx?$/.test(name) && /hideNumbers/i.test(fs.readFileSync(full, 'utf8'))) readers.push(name);
      }
    };
    walk(LIB);
    expect(readers.sort()).toEqual(['bodyAnswers.js', 'hideNumbers.js', 'hideNumbersKept.js']);
    const merge = fs.readFileSync(path.join(LIB, 'bodyAnswers.js'), 'utf8');
    expect(merge).not.toMatch(/numbersHiddenIn|\.hideNumbers\b/);
  });

  test('every surface asks the one question, so the last-known copy covers each of them at launch', () => {
    const SRC = path.resolve(__dirname, '../..');
    const direct = [];
    const walk = (dir) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) { if (name !== '__tests__' && name !== 'lib') walk(full); continue; }
        if (/\.jsx?$/.test(name) && /[pP]rofile\??\.hideNumbers\b/.test(fs.readFileSync(full, 'utf8'))) direct.push(name);
      }
    };
    walk(SRC);
    expect(direct).toEqual([]);
  });

  test('no screen folds it into the variable that also decides targets, banking, goals or reminders', () => {
    const src = (f) => fs.readFileSync(path.resolve(__dirname, '../..', f), 'utf8');
    for (const f of ['screens/NutritionTargetsScreen.js', 'screens/DiaryScreen.js', 'screens/MealPlanScreen.js', 'screens/FoodSearchScreen.js', 'screens/CoachOutputScreen.js', 'screens/BodyMetricsScreen.js']) {
      expect({ f, hit: /const (?:suppressed|figuresWithheld|chooseActive|policy)\s*=[^;]*[hH]ideNumbers/.test(src(f)) }).toEqual({ f, hit: false });
    }
    expect(src('components/TodayStrip.js')).toMatch(/if \(withholdFigures\) setReminderOffer\(false\)/);
  });
});

describe('no figure flashes at launch: this phone keeps its own last-known copy', () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage').default ?? require('@react-native-async-storage/async-storage');
  const useAppStore = require('../../store/useAppStore').default;
  const { HIDE_NUMBERS_KEPT_KEY, readKeptHideNumbers } = require('../hideNumbersKept');
  const { shouldSyncPref } = require('../sync');
  const flush = () => new Promise((r) => { setImmediate(r); });
  const on = () => numbersHiddenIn(useAppStore.getState());
  beforeEach(async () => {
    useAppStore.setState({ user: null, userProfile: null, numbersHiddenLastKnown: false });
    await AsyncStorage.clear();
  });
  afterAll(() => useAppStore.setState({ user: null, userProfile: null, numbersHiddenLastKnown: false }));

  test('on last time: hidden before the profile is read, then as the profile says, and the next launch knows', async () => {
    await AsyncStorage.setItem(HIDE_NUMBERS_KEPT_KEY, '1');
    await useAppStore.getState().loadHideNumbers();
    expect(on()).toBe(true);
    useAppStore.setState({ user: { id: 'u1' } });
    expect(on()).toBe(true);
    // Rebuilt from the account row before the saved profile came down: it knows nothing of the switch.
    useAppStore.setState({ userProfile: { firstName: 'A', bodyAnswersUnread: true } });
    expect(on()).toBe(true);
    useAppStore.setState({ userProfile: { firstName: 'A', hideNumbersAt: NOW } });
    expect(on()).toBe(false);
    await flush();
    expect(await AsyncStorage.getItem(HIDE_NUMBERS_KEPT_KEY)).toBe('0');
    useAppStore.setState({ userProfile: withHideNumbers({ firstName: 'A' }, true, NOW + 1) });
    await flush();
    expect(await AsyncStorage.getItem(HIDE_NUMBERS_KEPT_KEY)).toBe('1');
  });

  test('nothing kept yet: the profile saved on this phone answers; a new install is off; an unreadable one is hidden', async () => {
    expect(await readKeptHideNumbers()).toBe(false);
    await AsyncStorage.setItem('@volyume_user_profile_ts_u1', 'not json');
    await AsyncStorage.setItem('@volyume_user_profile_u1', JSON.stringify({ hideNumbers: true }));
    expect(await readKeptHideNumbers()).toBe(true);
    await AsyncStorage.setItem('@volyume_user_profile_u1', '{broken');
    expect(await readKeptHideNumbers()).toBe(true);
  });

  test('the next account does not start on this one\'s choice, and the copy never leaves the phone', () => {
    useAppStore.setState({ user: { id: 'u1' }, userProfile: withHideNumbers({}, true, NOW) });
    expect(useAppStore.getState().numbersHiddenLastKnown).toBe(true);
    useAppStore.setState({ user: null, userProfile: null });
    expect(on()).toBe(false);
    expect(shouldSyncPref(HIDE_NUMBERS_KEPT_KEY)).toBe(false);
  });

  test('App.js reads it before anything is drawn', () => {
    const app = fs.readFileSync(path.resolve(__dirname, '../../../App.js'), 'utf8');
    const boot = app.slice(app.indexOf('async function bootstrapVisualSystem()'), app.indexOf('installTextDefaults();'));
    expect(boot).toContain('await useAppStore.getState().loadHideNumbers();');
    expect(app).toMatch(/bootstrapVisualSystem\(\)\s*\.catch\(\(\) => \{\}\)\s*\.finally\(\(\) => setThemeReady\(true\)\)/);
  });
});
