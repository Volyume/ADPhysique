/**
 * The founder's rulings on the pregnancy, after-birth and weight-loss medicine answers (24 and 25 Dec 2026), one block
 * each. Every block fails when the rule it names is taken out.
 */
import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BODY_ANSWER_COPY, cloudWithAnswers, keepBodyAnswers, pregnancyIn, pregnancyOf, profileForCloud, reviewSince, trendReadFrom, withBodyAnswers,
} from '../bodyAnswers';
import { readPregnancy } from '../bodyAnswersRead';
import { readDeficitHold, reviewShown } from '../deficitHold';
import { mayPromptWeightReminders } from '../safetyState';
import { bankingAvailableFor, effectiveTargetsForDay, readDayBankContext } from '../food/remainingToday';
import { runWeeklyCoach, WEIGHT_READ_OFF_NOTE } from '../weeklyCoach';
import { consecutiveOffTargetWeeksFor } from '../offTargetChain';
import { earlyCheckinReason } from '../earlyCheckin';
import { buildCoachReportHtml } from '../coachReport';
import { cutUnderWay, phaseLengthLine } from '../phaseLength';
import { buildOwnDataSections } from '../ownDataExport';
import { scrubBreadcrumb, scrubEvent } from '../observability/sentryScrub';
import { coachFacts } from '../askCoach/facts';
import { buildFeedbackPrompt } from '../askForFeedback/buildFeedbackPrompt';
import { lift, SAFE, START } from '../askForFeedback/__tests__/fixtures';
import useAppStore from '../../store/useAppStore';

const mockDb = {};
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../database', () => ({
  getOpenEdPatternFlag: jest.fn(async () => null), getNutritionTargets: jest.fn(async () => mockDb.targets), getUserBodyProfile: jest.fn(async () => mockDb.body),
  getLatestBodyComposition: jest.fn(async () => null), getLatestBodyWeight: jest.fn(async () => null), getMorningWeights: jest.fn(async () => []),
}));

const SRC = path.join(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\r\n/g, '\n');
const DAY = 86400000;
const NOW = new Date(2026, 11, 21, 9).getTime();
const KEY = '@volyume_user_profile_u1';
const store = (over) => useAppStore.setState({ user: { id: 'u1' }, userProfile: null, profileReadPending: false, savedProfileAbsentFor: null, firstRunChecked: false, firstRunComplete: false, ...over });
const weights = (from, perDay, days = 60) => Array.from({ length: days }, (_, i) => ({ weightKg: from + perDay * i, loggedAt: NOW - (days - 1 - i) * DAY }));
const review = (over = {}) => runWeeklyCoach({
  checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'yes', trainingPerformance: 'hit' },
  morningWeights: weights(66, 0.09), sessionsCompleted: 4, sessionsPlanned: 4, goalPhase: 'maint', weeksInPhase: 8, consecutiveOffTargetWeeks: 5,
  lastCalAdjustmentWeeksAgo: 9, currentCalTarget: 2600, currentMaintenanceKcal: 2200, currentProteinG: 140, currentCarbsG: 320, currentFatG: 80,
  bodyweightKg: 70, sex: 'female', ageYears: 30, heightCm: 168, recentIntakeAvgKcal: 2600, recentIntakeDaysLogged: 7,
  fullDayIntakeAvgKcal: 2600, fullDaysLogged: 7, nowMs: NOW, ...over,
});

beforeEach(async () => {
  await AsyncStorage.clear();
  Object.assign(mockDb, { targets: { targetKcal: 2400, proteinG: 180, carbsG: 250, fatG: 70 }, body: { sex: 'female', heightCm: 168 } });
  store();
});

describe('1. consent and privacy', () => {
  test('the privacy notice and the consent list name both answers', () => {
    const notice = read('components/PrivacyPolicyBody.js').replace(/\s+/g, ' ');
    expect(notice).toContain('that you are pregnant or have recently given birth, or that you take a prescribed weight-loss medicine, that answer is also sensitive health data.');
    const consent = read('screens/Article9ConsentScreen.js');
    expect(consent).toContain("'Whether you are pregnant or have recently given birth, if you choose to say',");
    expect(consent).toContain("'Whether you take a prescribed weight-loss medicine, if you choose to say',");
  });

  test('the own-data export holds both, with no body profile row too', () => {
    const csv = (userProfile, rows = []) => JSON.stringify(buildOwnDataSections({ profile: rows }, { userProfile }));
    const both = { pregnancyAnswer: 'postnatal', weightLossMedicine: true };
    for (const rows of [[], [{ sex: 'female' }]]) {
      expect(csv(both, rows)).toMatch(/pregnancy_or_after_birth,weight_loss_medicine/);
      expect(csv(both, rows)).toMatch(/postnatal,yes/);
    }
    expect(csv({})).not.toMatch(/postnatal|pregnancy_or/);
    expect(read('lib/fullExport.js')).toMatch(/buildOwnDataSections\([^;]*userProfile: await savedProfileFor\(userId\)/);
  });

  test('neither reaches a Sentry event, a breadcrumb, the coach\'s facts or the text sent to an AI', () => {
    const secret = { pregnancyAnswer: 'pregnant', pregnancyAnswerAt: 111222333, weightLossMedicine: 'medicine-yes', weightLossMedicineAt: 444555666 };
    const TOLD = /pregnan|postnatal|birth|medicine|111222333|444555666/i;
    const sent = [
      scrubEvent({ message: 'x', extra: { ...secret, profile: { ...secret } }, contexts: { app_state: { ...secret } } }),
      scrubBreadcrumb({ category: 'c', message: 'm', data: { ...secret, pregnancy: 'pregnant' } }),
    ];
    for (const s of sent) expect(JSON.stringify(s)).not.toMatch(/"pregnant"|medicine-yes|111222333|444555666/);
    const held = reviewShown(review({ pregnancy: 'pregnant' }), 'pregnancy');
    expect(JSON.stringify(coachFacts(held))).not.toMatch(TOLD);
    const prompt = buildFeedbackPrompt({
      safety: SAFE, session: { startedAt: START }, profile: secret, lifts: [lift('Bench Press', { past: [[7, 60, [10, 10, 9]]], sets: [[60, 10], [60, 10], [60, 10]] })],
    });
    expect(JSON.stringify(prompt)).not.toMatch(TOLD);
  });
});

describe('2. sync: each answer has its own time', () => {
  test('a newer medicine answer elsewhere does not lose an older pregnancy answer here, either way round', () => {
    const here = withBodyAnswers({ coachTone: 'a' }, { pregnancyAnswer: 'pregnant' }, 1000);
    const there = withBodyAnswers({ coachTone: 'b' }, { weightLossMedicine: true }, 2000);
    for (const [a, b] of [[here, there], [there, here]]) {
      expect(keepBodyAnswers(a, b)).toMatchObject({ coachTone: b.coachTone, pregnancyAnswer: 'pregnant', pregnancyAnswerAt: 1000, weightLossMedicine: true, weightLossMedicineAt: 2000 });
    }
  });
  test.each([['equal', 1000, 1000], ['missing here', undefined, 1000], ['missing there', 1000, undefined], ['missing on both', undefined, undefined]])(
    'times %s: the protective answer stands', (_, mine, theirs) => {
      const says = { pregnancyAnswer: 'postnatal', ...(mine ? { pregnancyAnswerAt: mine } : {}) };
      const none = theirs ? { pregnancyAnswerAt: theirs } : {};
      expect(keepBodyAnswers(says, none).pregnancyAnswer).toBe('postnatal');
      expect(keepBodyAnswers(none, says).pregnancyAnswer).toBe('postnatal');
    },
  );
  test('through the cloud, both ways: an offline answer goes up in a newer profile, and a push takes the cloud\'s', () => {
    const answered = JSON.stringify(withBodyAnswers({ coachTone: 'old' }, { pregnancyAnswer: 'pregnant' }, 1000));
    expect(JSON.parse(cloudWithAnswers(answered, '{"coachTone":"new"}'))).toMatchObject({ coachTone: 'new', pregnancyAnswer: 'pregnant' });
    expect(JSON.parse(profileForCloud('{"coachTone":"new"}', answered))).toMatchObject({ coachTone: 'new', pregnancyAnswer: 'pregnant' });
    expect(JSON.parse(profileForCloud('{"a":1,"bodyAnswersUnread":true}', null))).toEqual({ a: 1 });
  });
});

describe('3. fail closed: unknown is a read that failed or has not finished', () => {
  const reads = async () => [await readPregnancy('u1'), (await readDeficitHold('u1')).reason, await mayPromptWeightReminders('u1', { scoffScore: 0 })];
  const HELD = ['unknown', 'pregnancy', false];
  const OPEN = [null, null, true];

  test('nothing saved and no read under way, or a profile with no answer: nothing is held', async () => {
    expect(await reads()).toEqual(OPEN);
    store({ userProfile: { coachTone: 'a' } });
    expect(await reads()).toEqual(OPEN);
    store({ user: null });
    expect(await reads()).toEqual(OPEN);
  });
  test('a read under way, one that failed, one that is not a profile, and a rebuilt profile: held', async () => {
    store({ profileReadPending: true });
    expect(await reads()).toEqual(HELD);
    store({ userProfile: { coachTone: 'a', bodyAnswersUnread: true } });
    expect(await reads()).toEqual(HELD);
    store();
    for (const bad of ['{broken', '[]', 'null']) {
      await AsyncStorage.setItem(KEY, bad);
      expect(await reads()).toEqual(HELD);
    }
    AsyncStorage.getItem.mockImplementation(async (k) => { if (k === KEY) throw new Error('disk'); return null; });
    expect(await readPregnancy('u1')).toBe('unknown');
    AsyncStorage.getItem.mockImplementation(async () => null);
  });
  test('first set-up is held too while the read is pending, and a profile ends the wait', () => {
    expect(pregnancyIn({ userProfile: null, profileReadPending: true, firstRunChecked: true, firstRunComplete: false })).toBe('unknown');
    expect(pregnancyIn({ userProfile: null, profileReadPending: true, firstRunChecked: true, firstRunComplete: true })).toBe('unknown');
    expect(pregnancyIn({ userProfile: { sex: 'female' }, profileReadPending: true, firstRunChecked: true, firstRunComplete: true })).toBeNull();
  });
  test('a cloud with no profile ends the wait', async () => {
    store({ profileReadPending: true });
    await useAppStore.getState().noSavedBodyAnswers('u1');
    expect(pregnancyIn(useAppStore.getState())).toBeNull();
  });
  test('a save made before the read does not pass for a profile that was read', async () => {
    store({ profileReadPending: true, firstRunChecked: true, firstRunComplete: true });
    await useAppStore.getState().saveLocalProfile('u1', { coachTone: 'a' });
    expect(pregnancyIn(useAppStore.getState())).toBe('unknown');
  });
});

describe('4. calorie banking is closed under every deficit hold', () => {
  const D = '2026-12-04'; const LOW = '2026-12-05';
  const bank = { bigDayKey: D, appliedAt: 1, perDayDeltaKcal: { [D]: 300, [LOW]: -300 } };
  const context = () => readDayBankContext({ userId: 'u1', sex: 'female', calorieBank: bank, scoffScore: 0 });
  test('the gate, and the day it sizes', () => {
    const t = mockDb.targets;
    expect(bankingAvailableFor(t, {})).toBe(true);
    for (const deficitHeld of ['under_18', 'low_bmi', 'pregnancy', 'read_failed']) {
      expect(bankingAvailableFor(t, { deficitHeld })).toBe(false);
      expect(effectiveTargetsForDay(t, { calorieBank: bank, deficitHeld, dayKey: LOW }).targetKcal).toBe(2400);
    }
  });
  test.each([
    ['pregnant', { pregnancyAnswer: 'pregnant' }, {}], ['after birth', { pregnancyAnswer: 'postnatal' }, {}],
    ['under 18', {}, { dateOfBirth: `${new Date().getFullYear() - 16}-01-01` }], ['a low BMI', { weightKg: 48 }, {}],
  ])('%s: no day falls below the held target', async (_, profile, row) => {
    store({ userProfile: { coachTone: 'a' } });
    expect((await context()).effectiveFor(LOW).targetKcal).toBe(2100); // the same bank with no hold
    Object.assign(mockDb.body, row);
    store({ userProfile: { coachTone: 'a', ...profile } });
    const held = await context();
    expect([held.bankingAvailable, held.effectiveFor(LOW).targetKcal, held.effectiveFor(D).targetKcal]).toEqual([false, 2400, 2400]);
  });
});

describe('5. taking the answer back never resumes an old cut', () => {
  const cutting = { trainingPhase: 'cut', goalPhase: 'mild_cut', goal: 'fat_loss', phaseStartedAt: 500, goalStartDate: '2026-10-01', pregnancyAnswer: 'pregnant', pregnancyAnswerAt: 1000 };
  test('the goal is maintenance, here and on a phone that merges it later', () => {
    const lifted = withBodyAnswers(cutting, { pregnancyAnswer: null }, 2000);
    expect(lifted).toMatchObject({ trainingPhase: 'maintain', goalPhase: 'maint', goal: 'maintain', goalStartDate: null });
    expect(keepBodyAnswers(lifted, cutting)).toMatchObject({ trainingPhase: 'maintain', goalStartDate: null });
    // A goal chosen after it is the person's own.
    const chosen = { ...lifted, trainingPhase: 'cut', phaseStartedAt: 3000 };
    expect(keepBodyAnswers(lifted, chosen).trainingPhase).toBe('cut');
  });
  test('the off-target weeks start again, even when the hold lasted less than a week', () => {
    const before = { weekStart: NOW - 7 * DAY, consecutiveOffTargetWeeks: 3, trend: { onTarget: false, offTargetDirection: 1 } };
    const chain = (lastOutput) => consecutiveOffTargetWeeksFor({ lastOutput, weekStart: NOW, nowMs: NOW });
    expect(chain(reviewSince(before, null))).toBeGreaterThan(0);
    const lifted = withBodyAnswers(withBodyAnswers({}, { pregnancyAnswer: 'pregnant' }, NOW - 3 * DAY), { pregnancyAnswer: null }, NOW - DAY);
    expect(chain(reviewSince(before, trendReadFrom(lifted)))).toBe(0);
  });
  test('after birth has no expiry', () => {
    expect(pregnancyOf({ pregnancyAnswer: 'postnatal', pregnancyAnswerAt: 1 })).toBe('postnatal');
    expect(read('lib/bodyAnswers.js').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')).not.toMatch(/Date\.now|expire/i);
  });
});

describe('6. no weigh-in is asked for, and none is missed', () => {
  const saidBy = (out) => {
    const s = reviewShown(out, 'pregnancy');
    return [s.whyThisWeek, s.dataNote, s.cyclePhaseNote, ...(s.whatWorking ?? []), ...(s.heldDecisions ?? []).map((d) => d.reason),
      s.adjustments?.calories?.note, s.adjustments?.training?.note, s.adjustments?.steps?.note].filter(Boolean).join(' ');
  };
  test('with no weigh-ins at all, training is judged as it is with a full week of them', () => {
    const none = review({ pregnancy: 'pregnant', morningWeights: [] });
    const full = review({ pregnancy: 'pregnant' });
    expect(none.adjustments.training).toEqual(full.adjustments.training);
    expect(none.heldDecisions).toEqual(full.heldDecisions);
    for (const out of [none, review({ pregnancy: 'postnatal', morningWeights: [], isFirstWeek: true, weeksInPhase: 0 })]) {
      expect(saidBy(out)).not.toMatch(/weigh-in|weigh in|morning weight|how your weight responds/i);
      expect(out.dataNote ?? WEIGHT_READ_OFF_NOTE).toBe(WEIGHT_READ_OFF_NOTE);
    }
  });
  // Second review, 25 Dec 2026: the answer may never cost a raise, so an ordinary one stands too, in words without weight.
  test('calories are never lowered, a raise given without the answer stands, and no reason speaks of the weight', () => {
    for (const goalPhase of ['maint', 'mild_bulk', 'mod_bulk', 'mild_cut']) {
      for (const [from, perDay] of [[66, 0.09], [66, 0], [75, -0.03]]) {
        const out = review({ goalPhase, pregnancy: 'pregnant', morningWeights: weights(from, perDay) });
        const plain = review({ goalPhase, morningWeights: weights(from, perDay) }).adjustments.calories?.change ?? 0;
        if (!out.rapidLossCorrectionApplied) {
          expect(out.adjustments.calories?.change ?? 0).toBe(Math.max(0, plain));
          expect(saidBy(out)).not.toMatch(/weight trend|your weight (?:is|has)|rate you chose/i);
        }
        expect(saidBy(out)).not.toMatch(/how your weight responds/i);
      }
    }
    const fast = review({ pregnancy: 'pregnant', goalPhase: 'mild_cut', morningWeights: weights(80, -0.25), currentCalTarget: 1700, checkin: { energyScore: 1, calsAdherence: 'yes' } });
    expect(fast.adjustments.calories.change).toBeGreaterThan(0);
    expect(saidBy(fast)).not.toMatch(/how your weight responds/i);
  });
  test('the early check-in note does not blame missing weigh-ins', () => {
    const p = { todayDay: 1, scheduledDay: 1, dayLate: false, daysToWait: 0, distinctMornings: 0, minWeighIns: 3 };
    expect(earlyCheckinReason(p)).not.toBeNull();
    expect(earlyCheckinReason({ ...p, weightReadOff: true })).toBeNull();
  });
});

describe('7. every screen that shows a deficit, a weight verdict or a body figure reads the hold', () => {
  const FIGURE = /deltaLabel|rateLabel|coachingRatePct|formatBodyWeight|bodyFatPercent|bodyFatPct|phaseLengthLine|getProgressScanCoachSummary|usePhotoSuppression\(|usePhotoComparisonSuppression\(|TRAINING_PHASES/;
  const HOLD = /weightReadOff|pregnancyIn\(|useDeficitHold|useWeightReadOff|usePhotoComparisonSuppression|useVisualPillar|useWeightTrend|useSafetyState|readDeficitHold/;
  // Looked at one by one: each has a photo or weight gate and shows no weight verdict, deficit or body figure of its own.
  const NONE_SHOWN = {
    'screens/ActiveWorkoutScreen.js': 'the gate for sharing a workout card',
    'screens/ChallengeJoinScreen.js': 'the gate for a training challenge',
    'screens/ChallengeScreen.js': 'the gate for a training challenge',
    'components/ProgressPhotoPrompt.js': 'offers to take a photo; no figure',
    'components/TodayStrip.js': 'prints what Today gives it, and Today reads the hold',
    'hooks/usePhotoSuppression.js': 'the shared gate itself',
  };
  const walk = (dir) => fs.readdirSync(path.join(SRC, dir), { withFileTypes: true }).flatMap((e) => (e.name === '__tests__' ? []
    : e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []));
  const code = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const showing = ['screens', 'components', 'hooks'].flatMap(walk).filter((f) => FIGURE.test(code(f)));

  test('the list, and no exception that is not needed', () => {
    expect(showing.length).toBeGreaterThan(20);
    expect(showing.filter((f) => !HOLD.test(code(f)) && !NONE_SHOWN[f])).toEqual([]);
    for (const f of Object.keys(NONE_SHOWN)) expect([f, showing.includes(f)]).toEqual([f, true]);
  });
  test('photo weights, scans, the before and after share and the check-in scan', () => {
    expect(read('hooks/usePhotoComparisonSuppression.js')).toMatch(/return suppressed \|\| scoffHeld \|\| weightReadOff;/);
    for (const f of ['BeforeAfterShareSheet', 'ProgressPhotoCompare', 'ProgressPhotoViewer', 'ProgressScanCompare', 'ProgressScanTrend']) {
      expect(read(`components/${f}.js`)).toMatch(/usePhotoComparisonSuppression\(/);
    }
    expect(read('screens/WeeklyCheckInScreen.js')).toMatch(/const scanHidden = photoScanSuppressed \|\| scoreWithheld \|\| weightReadOff;/);
  });
});

test('8. the coach report prints nothing that tells of a hold', () => {
  const T0 = Date.UTC(2026, 3, 6);
  const held = review({ pregnancy: 'pregnant' });
  const html = buildCoachReportHtml({
    startMs: T0, endMs: T0 + 84 * DAY, generatedAt: T0 + 84 * DAY, neutral: false,
    recap: { totalSessions: 30, avgSessionsPerWeek: 2.5, totalSets: 360, tonnage: 240000, uniqueExercises: 18, topExercises: [], topPRs: [] },
    trend: [], targets: { targetKcal: 2350, proteinG: 180, carbsG: 240, fatG: 70, phase: 'maint' },
    weeks: [{ ...held, weekStart: T0 + 70 * DAY, dataNote: WEIGHT_READ_OFF_NOTE }],
  });
  expect(held.heldDecisions.map((d) => d.code)).toContain('weight_read_off');
  expect(html).not.toMatch(/not reading your weight|pregnan|postnatal|birth|weight_read_off|Weight trend/i);
  expect(html).not.toContain(WEIGHT_READ_OFF_NOTE);
  for (const d of held.heldDecisions.filter((x) => x.code === 'weight_read_off')) expect(html).not.toContain(d.reason);
});

test('the pregnancy words are true in every path', () => {
  expect(BODY_ANSWER_COPY.pregnancySub).toBe('Your answer keeps calories at maintenance or above. Your coach stops judging your weight or asking you to weigh in. A fast drop in weight can still raise your calories.');
});

test('9. the medicine words', () => {
  expect(BODY_ANSWER_COPY.medicineLine).toBe('Protein and strength training come first. For anything about your medicine, ask your GP, your pharmacist or whoever prescribed it.');
  expect(BODY_ANSWER_COPY.medicineSub).toBe('Puts protein and strength training first in your nutrition targets and weekly review. Your safety checks stay exactly the same.');
});

test('10. the length of the current cut is read from its stored start, and only from a cut\'s', () => {
  const clear = SAFE;
  const line = (profile, goal = 'mild_cut') => {
    const cut = cutUnderWay(profile);
    return cut.shown ? phaseLengthLine({ goal, safety: clear, startedAt: cut.startedAt, nowMs: NOW }) : null;
  };
  const ago = (weeks) => NOW - weeks * 7 * DAY;
  expect(line({ trainingPhase: 'cut', goalStartDate: new Date(ago(14)).toISOString(), phaseStartedAt: ago(2) })).toBe('This cut has run for 14 weeks.');
  expect(line({ trainingPhase: 'cut', phaseStartedAt: ago(11) })).toBe('This cut is planned for 10 to 12 weeks.');
  // Thirty weeks of maintenance are not thirty weeks of the cut now worked out.
  expect(line({ trainingPhase: 'maintain', phaseStartedAt: ago(30) })).toBe('This cut is planned for 10 to 12 weeks.');
  expect(line({ trainingPhase: 'cut' })).toBeNull();
  expect(line({ trainingPhase: 'cut', phaseStartedAt: ago(30) }, 'maintain')).toBeNull();
  expect(read('screens/NutritionTargetsScreen.js')).toMatch(/const cut = cutUnderWay\(userProfile\);[\s\S]{0,200}startedAt: cut\.startedAt/);
});
