/**
 * campaign10h.choiceWriters.test.js — Campaign 10H, the store-side half
 * of "the user made a choice, so Volyume must respect it".
 *
 * Two writers, pinned behaviourally rather than by source guard:
 *
 * F-4. setAllergenExcludes must actually PRODUCE the authoritative
 *      per-field timestamp. It always asked for one, but
 *      _stampProfileFields only records fields listed in
 *      PROFILE_FIELDS_TRACKED and mealPlanExcludeTags was missing from
 *      that list, so the stamp was silently dropped and the profile push
 *      carried no column_updates_at entry for allergen_excludes. What the
 *      missing stamp then costs is pinned in
 *      src/lib/__tests__/campaign10h.userChoice.test.js.
 *
 * F-3. The Share usage data toggle must still drive telemetry on THIS
 *      device immediately. Excluding the pref from sync must not have
 *      touched what the setting does locally.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../lib/database', () => ({
  wipeAllUserData: jest.fn().mockResolvedValue(undefined),
  wipeAllUserDataWithRetry: jest.fn().mockResolvedValue({ ok: true }),
}));

// pushPrefSoon defers a syncUserPref call onto a 0ms timer; without this
// the real (heavy) sync module loads after the test environment is torn
// down. The push itself is not what this suite pins.
const mockNotePrefWrite = jest.fn();
jest.mock('../../lib/sync', () => ({ syncUserPref: jest.fn(() => Promise.resolve()), notePrefWrite: (...a) => mockNotePrefWrite(...a) }));

const mockSetTelemetryEnabled = jest.fn();
jest.mock('../../lib/telemetry/transport', () => ({
  setTelemetryEnabled: (...a) => mockSetTelemetryEnabled(...a),
}));

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const useAppStore = require('../useAppStore').default;
const { USAGE_DATA_CONSENT_KEY } = require('../../lib/privacyPrefs');

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  useAppStore.setState({
    user: { id: 'user-1' },
    userProfile: { firstName: 'Sam', mealPlanExcludeTags: [], mealPlanExcludeFoods: [] },
    userProfileFieldUpdatedAt: {},
    privacy: { analyticsConsent: false },
  });
});

// Let pushPrefSoon's 0ms timer fire inside the test environment; firing it
// after teardown logs a spurious module-load error.
afterEach(async () => { await new Promise((r) => setTimeout(r, 5)); });

describe('F-4: setAllergenExcludes stamps the field it claims to stamp', () => {
  test('a new exclusion writes the value AND a per-field timestamp', async () => {
    const before = Date.now();
    await useAppStore.getState().setAllergenExcludes(['peanuts']);
    const s = useAppStore.getState();
    expect(s.userProfile.mealPlanExcludeTags).toEqual(['peanuts']);
    const stamp = s.userProfileFieldUpdatedAt.mealPlanExcludeTags;
    expect(typeof stamp).toBe('number');
    expect(stamp).toBeGreaterThanOrEqual(before);
  });

  test('the stamp advances on a later edit, so newer-wins can tell them apart', async () => {
    await useAppStore.getState().setAllergenExcludes(['peanuts']);
    const first = useAppStore.getState().userProfileFieldUpdatedAt.mealPlanExcludeTags;
    // Date.now() has millisecond resolution; force a distinguishable gap
    // rather than sleeping.
    const spy = jest.spyOn(Date, 'now').mockReturnValue(first + 5000);
    await useAppStore.getState().setAllergenExcludes(['peanuts', 'milk']);
    spy.mockRestore();
    const second = useAppStore.getState().userProfileFieldUpdatedAt.mealPlanExcludeTags;
    expect(second).toBeGreaterThan(first);
  });

  test('stamping allergens does not stamp every other profile field', async () => {
    await useAppStore.getState().setAllergenExcludes(['peanuts']);
    expect(Object.keys(useAppStore.getState().userProfileFieldUpdatedAt))
      .toEqual(['mealPlanExcludeTags']);
  });

  test('the timestamp survives a restart (persisted, not in-memory only)', async () => {
    await useAppStore.getState().setAllergenExcludes(['peanuts']);
    const raw = await AsyncStorage.getItem('@volyume_user_profile_ts_user-1');
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw).mealPlanExcludeTags).toBeGreaterThan(0);
  });

  test('the list is de-duplicated and junk-filtered, and replacement is total', async () => {
    await useAppStore.getState().setAllergenExcludes(['peanuts', 'peanuts', '', null, 'milk']);
    expect(useAppStore.getState().userProfile.mealPlanExcludeTags).toEqual(['peanuts', 'milk']);
    // The Dietary needs screen owns the whole selection: removing an
    // exclusion is a shorter list, not a merge.
    await useAppStore.getState().setAllergenExcludes(['milk']);
    expect(useAppStore.getState().userProfile.mealPlanExcludeTags).toEqual(['milk']);
  });

  test('the generic unstamped meal-plan writer still refuses allergen tags', async () => {
    // Routing allergens through setMealPlanPrefs would write the value with
    // NO stamp — exactly the pre-fix failure, reintroduced by the back door.
    await useAppStore.getState().setAllergenExcludes(['peanuts']);
    await useAppStore.getState().setMealPlanPrefs({
      mealPlanExcludeTags: [], mealPlanMealsPerDay: 5,
    });
    const s = useAppStore.getState();
    expect(s.userProfile.mealPlanExcludeTags).toEqual(['peanuts']);
    expect(s.userProfile.mealPlanMealsPerDay).toBe(5);
  });

  test('an unauthenticated store writes nothing (no orphan stamp)', async () => {
    useAppStore.setState({ user: null });
    await useAppStore.getState().setAllergenExcludes(['peanuts']);
    expect(useAppStore.getState().userProfileFieldUpdatedAt).toEqual({});
  });
});

describe('F-3 / F-006: the Share usage data toggle is opt-in and drives telemetry on this device', () => {
  test('opting in enables telemetry immediately, persists locally and stamps the synced pref', async () => {
    await useAppStore.getState().setAnalyticsConsent(true);
    expect(useAppStore.getState().privacy.analyticsConsent).toBe(true);
    expect(mockSetTelemetryEnabled).toHaveBeenLastCalledWith(true);
    const raw = await AsyncStorage.getItem(USAGE_DATA_CONSENT_KEY);
    expect(JSON.parse(raw)).toEqual({ granted: true, uid: 'user-1' });
    expect(mockNotePrefWrite).toHaveBeenCalledWith(USAGE_DATA_CONSENT_KEY);
  });

  test('opting back out disables it and pushes the choice to the account', async () => {
    const { syncUserPref } = require('../../lib/sync');
    await useAppStore.getState().setAnalyticsConsent(true);
    await useAppStore.getState().setAnalyticsConsent(false);
    expect(mockSetTelemetryEnabled).toHaveBeenLastCalledWith(false);
    expect(syncUserPref).toHaveBeenLastCalledWith('user-1', USAGE_DATA_CONSENT_KEY, JSON.stringify({ granted: false, uid: 'user-1' }));
  });

  test('a stored yes is honoured on load', async () => {
    await AsyncStorage.setItem(USAGE_DATA_CONSENT_KEY, JSON.stringify({ granted: true, uid: 'user-1' }));
    await useAppStore.getState().loadPrivacyPrefs();
    expect(useAppStore.getState().privacy.analyticsConsent).toBe(true);
    expect(mockSetTelemetryEnabled).toHaveBeenLastCalledWith(true);
  });

  test('the default is OFF: nothing stored reads as no consent', async () => {
    await useAppStore.getState().loadPrivacyPrefs();
    expect(useAppStore.getState().privacy.analyticsConsent).toBe(false);
    expect(mockSetTelemetryEnabled).toHaveBeenLastCalledWith(false);
  });

  test('the legacy opt-out key is never read as consent', async () => {
    await AsyncStorage.setItem('@volyume_privacy_prefs', JSON.stringify({ analyticsOptOut: false }));
    await useAppStore.getState().loadPrivacyPrefs();
    expect(useAppStore.getState().privacy.analyticsConsent).toBe(false);
    expect(mockSetTelemetryEnabled).toHaveBeenLastCalledWith(false);
  });
});

// D228 addendum Q6 (founder, 2026-10-15): the calorie bank is a real user
// write, so it stamps the guarded profile blob and pushes at once; before,
// it rode the next bulk push with the blob's old time and a second phone
// dropped it as not newer. Written to FAIL without the stamp and the push.
describe('Q6: setCalorieBank stamps the blob and pushes it', () => {
  test('a bank write stamps the profile key and schedules a push of the blob carrying the bank', async () => {
    mockNotePrefWrite.mockClear();
    const { syncUserPref } = require('../../lib/sync');
    syncUserPref.mockClear();
    useAppStore.setState({ user: { id: 'u-bank' }, userProfile: { name: 'A' } });
    const bank = { weekStartKey: '2026-10-12', bigDayKey: '2026-10-17', perDayDeltaKcal: 80, appliedAt: 1 };
    await useAppStore.getState().setCalorieBank(bank);
    const key = `@volyume_user_profile_u-bank`;
    expect(mockNotePrefWrite).toHaveBeenCalledWith(key);
    await new Promise((r) => setTimeout(r, 5));
    expect(syncUserPref).toHaveBeenCalled();
    const call = syncUserPref.mock.calls.find((c) => c[1] === key);
    expect(call).toBeDefined();
    expect(JSON.parse(call[2]).calorieBank).toEqual(bank);
    expect(useAppStore.getState().userProfile.calorieBank).toEqual(bank);
  });
  test('an unauthenticated store writes nothing', async () => {
    mockNotePrefWrite.mockClear();
    useAppStore.setState({ user: null });
    await useAppStore.getState().setCalorieBank({ weekStartKey: 'x' });
    expect(mockNotePrefWrite).not.toHaveBeenCalled();
  });
  test('a machine-rebuilt blob is neither stamped nor pushed by a bank write (C6 F4 kept)', async () => {
    mockNotePrefWrite.mockClear();
    const { syncUserPref } = require('../../lib/sync');
    syncUserPref.mockClear();
    useAppStore.setState({ user: { id: 'u-rebuilt' }, userProfile: { name: 'B' }, _profileBlobRebuilt: true });
    await useAppStore.getState().setCalorieBank({ weekStartKey: '2026-10-12' });
    await new Promise((r) => setTimeout(r, 5));
    expect(mockNotePrefWrite).not.toHaveBeenCalled();
    expect(syncUserPref.mock.calls.find((c) => c[1] === '@volyume_user_profile_u-rebuilt')).toBeUndefined();
    expect(useAppStore.getState().userProfile.calorieBank).toEqual({ weekStartKey: '2026-10-12' });
    useAppStore.setState({ _profileBlobRebuilt: false });
  });
});
