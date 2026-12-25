/**
 * ux-review item 42 (founder 24 Dec 2026, "Yes, fix both"): a raised wellbeing state withholds at once, in every
 * gate, without a relaunch. Run against the REAL store and the REAL database.js on an in-memory SQLite. Written to FAIL if:
 *  - a reader handed an older render's score still shows figures after the Wellbeing check raised it;
 *  - a flag opened on this phone (the coach's run, or a pull) is not live in the same tick as its write;
 *  - a lowered score, or a cleared flag, loosens a verdict that is still held (the reverse must not get faster);
 *  - a gate that never read the screening score starts to, or a surface stops applying what is raised.
 */
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }) };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({ scheduleSync: () => {}, notePrefWrite: () => {}, syncAll: async () => {} }));
jest.mock('../notifications/scheduler', () => ({
  cancelMorningNotification: async () => {}, cancelMealReminders: async () => {}, cancelPlannedMealConfirm: async () => {},
}));

const fs = require('fs');
const path = require('path');
const useAppStore = require('../../store/useAppStore').default;
const { db, raiseEdPatternFlag, clearEdPatternFlag, getOpenEdPatternFlag, upsertEdPatternFlagFromCloud } = require('../database');
const {
  readSafetyState, raiseSafetyState, higherScoffScore, deriveSafetyState, weightRemindersAllowedNow,
  withholdsFiguresWiderChain, withholdsWeightFigures, SAFETY_STATE_UNKNOWN,
} = require('../safetyState');
const { edFlagRaisedFor, subscribeEdFlagRaised, markEdFlagOpened } = require('../safetyRaised');
const { beginNewAccountEpoch } = require('../accountEpoch');
const { readRemainingToday, readDayBankContext, raiseRemaining } = require('../food/remainingToday');
const { raiseReviewFacts } = require('../home/raiseReviewFacts');
const { readEdOrCalmSuppressed } = require('../../hooks/usePhotoSuppression');

let seq = 0;
let u;
// What the Wellbeing check does on Save: the store's own writer, with the whole profile.
const saveCheck = (score) => useAppStore.getState().saveLocalProfile(u, { ...useAppStore.getState().userProfile, scoffScore: score });

beforeAll(async () => { await db(); });
beforeEach(() => {
  u = `user-raise-${++seq}`;
  useAppStore.setState({ user: { id: u }, session: null, userProfile: { scoffScore: 0, sex: 'male' } });
});

describe('the Wellbeing check raises: the next reader withholds, whatever score its caller holds', () => {
  const stale = 0;
  test('Today, food search, insights and meal plan (remaining and bank reads)', async () => {
    const dayKey = '2026-12-24';
    expect((await readRemainingToday({ userId: u, dayKey, scoffScore: stale })).withheld).toBe(false);
    await saveCheck(3);
    const after = await readRemainingToday({ userId: u, dayKey, scoffScore: stale });
    expect(after).toMatchObject({ withheld: true, eatenKcal: null, targetKcal: null, remainingKcal: null, remainingProteinG: null, effective: null });
    const bank = await readDayBankContext({ userId: u, scoffScore: stale });
    expect(bank.withheld).toBe(true);
    expect(bank.bankingAvailable).toBe(false);
  });

  test('the shared verdict, and the weigh-in reminders', async () => {
    expect(withholdsFiguresWiderChain(await readSafetyState(u, { scoffScore: stale }))).toBe(false);
    expect(await weightRemindersAllowedNow()).toBe(true);
    await saveCheck(2);
    expect(withholdsFiguresWiderChain(await readSafetyState(u, { scoffScore: stale }))).toBe(true);
    expect(await weightRemindersAllowedNow()).toBe(false);
  });

  test('a caller whose own rule leaves the screening score out still gets none (that gate is not widened)', async () => {
    await saveCheck(3);
    expect((await readSafetyState(u)).scoffPositive).toBe(false);
  });

  test('the reverse is not loosened: a caller still holding the positive score stays withheld after a lower one is saved', async () => {
    await saveCheck(3);
    await saveCheck(0);
    expect(higherScoffScore(u, 3)).toBe(3);
    expect(withholdsFiguresWiderChain(await readSafetyState(u, { scoffScore: 3 }))).toBe(true);
    expect((await readRemainingToday({ userId: u, dayKey: '2026-12-24', scoffScore: 3 })).withheld).toBe(true);
  });

  test('another person\'s score is never used', () => {
    useAppStore.setState({ userProfile: { scoffScore: 4 } });
    expect(higherScoffScore('someone-else', 0)).toBe(0);
  });
});

describe('a flag opened on this phone is live in the tick of its write', () => {
  test('raise: subscribers are told and every reader withholds; clear: the mark goes and a held verdict stands', async () => {
    const seen = [];
    const stop = subscribeEdFlagRaised(() => seen.push(edFlagRaisedFor(u)));
    expect(await readEdOrCalmSuppressed(u)).toBe(false);
    const before = await readSafetyState(u);
    await raiseEdPatternFlag(u, { reason: 'multi-signal harm check', signals: {} });
    expect(seen).toEqual([true]);
    const during = await readSafetyState(u);
    expect(withholdsWeightFigures(raiseSafetyState(before, { edFlag: edFlagRaisedFor(u) }))).toBe(true);
    expect(withholdsWeightFigures(during)).toBe(true);
    expect(await readEdOrCalmSuppressed(u)).toBe(true);
    await clearEdPatternFlag(u);
    expect(edFlagRaisedFor(u)).toBe(false);
    expect(withholdsWeightFigures(raiseSafetyState(during, { edFlag: false }))).toBe(true); // until it reads again
    expect(withholdsWeightFigures(await readSafetyState(u))).toBe(false);
    stop();
  });

  test('a pulled open flag is live too; a pulled clear never closes a flag open here', async () => {
    const iso = new Date().toISOString();
    const row = { id: `f-${u}`, flag_state: 'raised', raised_at: iso, updated_at: iso, cleared_at: null, deleted_at: null };
    await upsertEdPatternFlagFromCloud(u, row);
    expect(edFlagRaisedFor(u)).toBe(true);
    await upsertEdPatternFlagFromCloud(u, { ...row, cleared_at: iso });
    await upsertEdPatternFlagFromCloud(u, { ...row, id: `old-${u}`, cleared_at: iso });
    expect(edFlagRaisedFor(u)).toBe(true);
    expect(await getOpenEdPatternFlag(u)).toBeTruthy(); // the mark and the row agree
    await clearEdPatternFlag(u); // this phone's own engine clears it
    expect(await getOpenEdPatternFlag(u)).toBeNull();
    expect(edFlagRaisedFor(u)).toBe(false);
  });

  test('the mark is one person\'s and does not outlive a sign-out', () => {
    markEdFlagOpened(u);
    expect(edFlagRaisedFor('someone-else')).toBe(false);
    beginNewAccountEpoch();
    expect(edFlagRaisedFor(u)).toBe(false);
  });
});

describe('the helpers a mounted screen renders through only ever add a withhold', () => {
  const NONE = { scoff: false, edFlag: false };
  test('nothing raised: the same object back', () => {
    const state = deriveSafetyState({ mode: 'normal', edFlag: null });
    const facts = { edFlagOpen: true, weightFiguresWithheld: true };
    const left = { withheld: false, remainingKcal: 900 };
    expect(raiseSafetyState(state, NONE)).toBe(state);
    expect(raiseReviewFacts(facts, NONE)).toBe(facts);
    expect(raiseRemaining(left, NONE)).toBe(left);
    expect(raiseSafetyState(SAFETY_STATE_UNKNOWN, { scoff: true, edFlag: true })).toBe(SAFETY_STATE_UNKNOWN);
  });

  test('a score alone keeps its scope: the wider chain, never `suppressed` or the weight figures arm', () => {
    const s = raiseSafetyState(deriveSafetyState({ mode: 'normal', edFlag: null }), { scoff: true });
    expect(s).toMatchObject({ scoffPositive: true, suppressed: false, edFlagOpen: false });
    expect(withholdsFiguresWiderChain(s)).toBe(true);
    expect(raiseReviewFacts({ edFlagOpen: false, weightFiguresWithheld: false }, { scoff: true })).toEqual({ edFlagOpen: true, weightFiguresWithheld: false });
    expect(raiseReviewFacts({ edFlagOpen: false, weightFiguresWithheld: false }, { edFlag: true })).toEqual({ edFlagOpen: true, weightFiguresWithheld: true });
    expect(raiseRemaining({ withheld: false, remainingKcal: 900, eatenKcal: 1, targetKcal: 2 }, { scoff: true })).toMatchObject({ withheld: true, remainingKcal: null, eatenKcal: null, targetKcal: null });
  });
});

describe('every surface that holds a verdict renders through the live raise (source guard)', () => {
  const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
  test.each([
    ['screens/HomeScreen.js', /raiseReviewFacts\(loadedReviewFacts, raised\)[\s\S]*raiseRemaining\(loadedRemaining, raised\)/],
    ['screens/YouScreen.js', /raised\.scoff \|\| raised\.edFlag\) \? \{ \.\.\.loadedReadiness, edSuppressed: true \}/],
    ['screens/DiaryScreen.js', /const figuresWithheld = loadedWithheld \|\| raised\.scoff \|\| raised\.edFlag;/],
    ['screens/FoodSearchScreen.js', /const figuresShown = loadedShown && !raisedAny;/],
    ['screens/BodyMetricsScreen.js', /const edFlag = \(raised\.edFlag \|\| raised\.scoffHeld\) && readFlag === null \? true : readFlag;/],
    ['screens/NutritionTargetsScreen.js', /if \(raised\.edFlag\) \{ setSuppressed\(true\)/],
    ['screens/WorkoutSummaryScreen.js', /raisedAny = raised\.edFlag \|\| raised\.scoffHeld;[\s\S]*const calmSuppressed = loadedSuppressed \|\| raisedAny;/],
    ['screens/ShareCardScreen.js', /const suppress = suppressParam \|\| suppressedLive \|\| scoffHeld \|\| weightReadOff;/],
    ['screens/ProSetupCompleteScreen.js', /const firstReviewLabel = raised\.edFlag \? null : loadedReviewLabel;/],
    ['screens/WorkoutSummaryScreen.js', /if \(raisedAnyRef\.current\) gateOpen = false;\n\s+if \(!gateOpen\)/],
    ['screens/WorkoutSummaryScreen.js', /: \(raisedAny \|\| !calmKnown \|\| flagOpen \? null : comparisonCopy\(comparison, \{ calmSuppressed \}\)\);/],
    ['screens/FoodInsightsScreen.js', /const quiet = safety\.suppressed \|\| scoffHeld;/],
    ['screens/WeeklyStoryScreen.js', /suppress: storyInput\.suppress \|\| raised\.edFlag \|\| raised\.scoffHeld \}\)/],
    ['screens/LiftProgressScreen.js', /const withholdWeight = withholdsWeightFigures\(safety\) \|\| safety\.scoffPositive === true;/],
    ['screens/ProgressPhotosScreen.js', /const photoSuppressed = usePhotoComparisonSuppression\(userId\);/],
    ['components/BeforeAfterShareSheet.js', /const suppressed = usePhotoComparisonSuppression\(\);/],
    ['components/ProgressPhotoCompare.js', /const suppressed = usePhotoComparisonSuppression\(\);/],
    ['components/ProgressPhotoViewer.js', /const suppressed = usePhotoComparisonSuppression\(\);/],
    ['components/ProgressScanCompare.js', /const suppressed = usePhotoComparisonSuppression\(\);/],
    ['components/ProgressScanTrend.js', /const suppressed = usePhotoComparisonSuppression\(\);/],
    ['screens/WeeklyCheckInScreen.js', /const scanHidden = photoScanSuppressed \|\| scoreWithheld \|\| weightReadOff;/],
    ['hooks/usePhotoComparisonSuppression.js', /return suppressed \|\| scoffHeld \|\| weightReadOff;/],
    ['screens/YearOfLiftsScreen.js', /const neutral = raised\.edFlag \|\| raised\.scoffHeld \|\| loadedNeutral;/],
    ['screens/CoachHeldHistoryScreen.js', /useRaisedSafety\(user\?\.id\)\.edFlag \|\| loadedSuppress/],
    ['hooks/useSafetyState.js', /raiseSafetyState\(state, raised\)/],
    ['hooks/usePhotoSuppression.js', /return suppressed \|\| raised\.edFlag;/],
    ['hooks/useWeightTrend.js', /inputs\.calm \|\| \(raised\.scoff && !edFlagOpen\)/],
  ])('%s', (rel, re) => { expect(read(rel)).toMatch(re); });
});
