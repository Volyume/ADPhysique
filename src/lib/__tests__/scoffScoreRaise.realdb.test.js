/**
 * Where two copies of a Wellbeing check score meet, the later answer stands, and the higher one when either has no
 * time (src/lib/scoffScoreRaise.js). The REAL store, sync runner, pull and
 * database.js on an in-memory SQLite, and the launch's own hydrateLocalAccount, run from its source. Each block
 * below was written to fail when the part of the rule it names is taken out.
 */
const mockSql = { afterRead: null }; // runs between a single-row read and its answer
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => {
      const found = raw.prepare(sql).get(...params) ?? null;
      await mockSql.afterRead?.(sql);
      return found;
    },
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
jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = require('@react-native-async-storage/async-storage/jest/async-storage-mock');
  return { __esModule: true, default: mock.default ?? mock };
});
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../notifications/scheduler', () => ({
  relayWeighInFromPrefs: jest.fn(async () => {}), restoreNotifications: jest.fn(async () => {}),
  cancelMorningNotification: async () => {}, cancelMealReminders: async () => {}, cancelPlannedMealConfirm: async () => {},
}));
jest.mock('../energyChoiceEnforce', () => ({ enforceEnergyChoice: jest.fn(async () => {}) }));

// The cloud: what each table answers to a read (`onRead` sees each one), and the body profile rows sent up.
const mockCloud = { tables: {}, fail: new Set(), onRead: null, sentRows: [], sentPrefs: [], noColumn: false };
jest.mock('../supabase', () => {
  const from = (table) => {
    let write = false;
    let single = false;
    const run = () => {
      if (mockCloud.fail.has(table)) return { data: null, error: { message: 'boom' } };
      if (write && table === 'user_body_profile' && mockCloud.noColumn && 'scoff_score_at' in mockCloud.sentRows.at(-1)) {
        return { data: null, error: { code: 'PGRST204', message: "Could not find the 'scoff_score_at' column" } };
      }
      if (write) {
        // A cloud with no row takes the one sent. Where a test puts one there it stays, as for a write left out as older.
        if (table === 'user_body_profile') mockCloud.tables[table] ??= [mockCloud.sentRows.at(-1)];
        return { data: null, error: null };
      }
      mockCloud.onRead?.(table);
      const rows = mockCloud.tables[table] ?? [];
      return { data: single ? rows[0] ?? null : rows, error: null };
    };
    const q = new Proxy({}, {
      get: (_, m) => {
        if (m === 'then') return (ok, bad) => Promise.resolve().then(run).then(ok, bad);
        if (m === 'upsert' || m === 'insert' || m === 'update') {
          return (rows) => {
            write = true;
            if (table === 'user_body_profile') mockCloud.sentRows.push({ ...rows });
            if (table === 'user_prefs') mockCloud.sentPrefs.push(...[].concat(rows));
            return q;
          };
        }
        if (m === 'maybeSingle' || m === 'single') return () => { single = true; return q; };
        return () => q;
      },
    });
    return q;
  };
  const client = {
    from,
    rpc: async () => ({ data: null, error: null }),
    auth: { getSession: async () => ({ data: { session: { user: { id: 'x' }, expires_at: 4e9 } }, error: null }) },
  };
  return { getSupabaseClient: () => client, withClockSkewRetry: (fn) => fn() };
});

const fs = require('fs');
const path = require('path');
const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const useAppStore = require('../../store/useAppStore').default;
const { db, getUserBodyProfile, saveUserBodyProfile } = require('../database');
const raise = require('../scoffScoreRaise');
const { restoreMissingScoffScore, mergeScoffScore, protectIncomingProfile, laterAnswer, answerOf, answeredNow } = raise;
const { bulkUploadLocalData, pullFromCloud, pushUserBodyProfileNow, syncAll, PREF_WRITE_STAMP_PREFIX } = require('../sync');
const { beginNewAccountEpoch } = require('../accountEpoch');
const { setSignOutWiping } = require('../sync/signOutGuard');
const { enforceEnergyChoice } = require('../energyChoiceEnforce');
const { relayWeighInFromPrefs } = require('../notifications/scheduler');
const { deriveSafetyState, higherScoffScore } = require('../safetyState');

const T = Date.parse('2026-12-20T10:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
let seq = 0;
let u;
const key = (id = u) => `@volyume_user_profile_${id}`;
const store = () => useAppStore.getState();
const storeScore = () => store().userProfile?.scoffScore;
const rowScore = async (id = u) => (await getUserBodyProfile(id))?.scoffScore ?? undefined;
const disk = async () => JSON.parse(await AsyncStorage.getItem(key()));
const settle = async () => { for (let i = 0; i < 30; i += 1) await new Promise((r) => setImmediate(r)); };
const ticks = async (n) => { for (let i = 0; i < n; i += 1) await Promise.resolve(); };
const setProfile = async (profile, owner = u) => {
  useAppStore.setState({ userProfile: profile, userProfileOwnerId: owner, _profileBlobRebuilt: false });
  if (profile) await AsyncStorage.setItem(key(), JSON.stringify(profile));
};
const setEdited = (ms) => AsyncStorage.setItem(PREF_WRITE_STAMP_PREFIX + key(), String(ms));
const setRow = async (row, ms = T) => {
  await saveUserBodyProfile(u, { sex: 'female', ...row }, { screener: true });
  await (await db()).runAsync('UPDATE user_body_profile SET updated_at = ? WHERE user_id = ?', [ms, u]);
};
const cloudProfile = (profile, ms = T) => { mockCloud.tables.user_prefs = [{ key: key(), value: JSON.stringify(profile), updated_at: iso(ms) }]; };
const cloudRow = (row, ms = T) => { mockCloud.tables.user_body_profile = [{ user_id: u, sex: 'female', ...row, updated_at: iso(ms) }]; };
const everywhere = async () => [storeScore(), (await disk())?.scoffScore];
// What the Wellbeing check screen does on Save.
const finishCheck = async (score) => {
  const scoffScoreAt = answeredNow(store().userProfile, await getUserBodyProfile(u));
  await store().saveLocalProfile(u, { ...store().userProfile, scoffScore: score, scoffScoreAt }, { screener: true });
  const existing = await getUserBodyProfile(u);
  await saveUserBodyProfile(u, { ...(existing || {}), scoffScore: score, scoffScoreAt }, { screener: true });
};
// The launch's own function, taken from RootNavigator (nothing mounts the navigator in this repo).
const hydrateLocalAccount = (() => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8');
  const from = src.indexOf('async function hydrateLocalAccount(');
  const code = src.slice(from, src.indexOf('\n    }\n', from) + 7);
  const load = (id) => ({
    '../lib/coachingGoals': () => require('../coachingGoals'),
    '../lib/energyChoiceEnforce': () => require('../energyChoiceEnforce'),
  })[id]();
  // eslint-disable-next-line no-new-func
  return new Function('AsyncStorage', 'useAppStore', 'gymUnitOfProfile', 'mergeScoffScore', 'profileEditedAt', 'restoreMissingScoffScore', 'require',
    `${code}; return hydrateLocalAccount;`)(AsyncStorage, useAppStore, require('../gymLoad').gymUnitOfProfile,
    mergeScoffScore, raise.profileEditedAt, restoreMissingScoffScore, load);
})();
const restart = async () => {
  useAppStore.setState({ userProfile: null, userProfileOwnerId: null });
  await hydrateLocalAccount(u);
  await settle();
};

beforeAll(async () => { await db(); });
beforeEach(async () => {
  u = `user-copies-${++seq}`;
  jest.clearAllMocks();
  await AsyncStorage.clear();
  Object.assign(mockCloud, { tables: {}, fail: new Set(), onRead: null, sentRows: [], sentPrefs: [], noColumn: false });
  setSignOutWiping(false);
  useAppStore.setState({
    user: { id: u }, session: null, healthConsent: true, userProfile: null, userProfileOwnerId: null, _profileBlobRebuilt: false,
  });
});
afterEach(settle);

describe('two phones: a pulled profile', () => {
  test.each([['none', {}], ['an older 1', { scoffScore: 1 }], ['an older 0', { scoffScore: 0 }]])(
    'with %s never lowers this phone\'s 3, in the store or on disk, and the rest of it is taken', async (_, theirs) => {
      await setProfile({ firstName: 'Sam', coachTone: 'old', scoffScore: 3 });
      await setRow({ scoffScore: 3 });
      cloudProfile({ firstName: 'Sam', coachTone: 'new', ...theirs });
      const seen = [];
      const stop = useAppStore.subscribe((s) => seen.push(s.userProfile?.scoffScore));
      await pullFromCloud(u);
      await settle();
      stop();
      expect(new Set(seen)).toEqual(new Set([3])); // not even between two writes
      expect(store().userProfile.coachTone).toBe('new');
      expect(await disk()).toEqual({ firstName: 'Sam', coachTone: 'new', scoffScore: 3 });
      // It keeps the pulled copy's own time, so it never passes for a newer edit.
      expect(await AsyncStorage.getItem(PREF_WRITE_STAMP_PREFIX + key())).toBe(String(T));
      await restart();
      expect(await everywhere()).toEqual([3, 3]);
    },
  );

  test('finding 9: the row alone holds the 3, and the lower pulled score is never written or shown', async () => {
    await setRow({ scoffScore: 3 });
    cloudProfile({ firstName: 'Sam', scoffScore: 1 });
    const seen = [];
    const stop = useAppStore.subscribe((s) => { if (s.userProfile) seen.push(s.userProfile.scoffScore); });
    await pullFromCloud(u);
    await settle();
    stop();
    expect(new Set(seen)).toEqual(new Set([3]));
    const written = AsyncStorage.multiSet.mock.calls.flatMap(([entries]) => entries).filter(([k]) => k === key());
    expect(written.map(([, v]) => JSON.parse(v).scoffScore)).toEqual([3]);
    expect(JSON.parse(await protectIncomingProfile(u, '{"scoffScore":1}'))).toEqual({ scoffScore: 3 });
  });
});

describe('what the row gives the store', () => {
  test('a 3 is brought back at launch, kept on disk without a new time, and followed up', async () => {
    await AsyncStorage.setItem(key(), JSON.stringify({ firstName: 'Sam' }));
    await setRow({ scoffScore: 3 });
    await restart();
    expect(await everywhere()).toEqual([3, 3]);
    expect(store().userProfileOwnerId).toBe(u);
    expect(await AsyncStorage.getItem(PREF_WRITE_STAMP_PREFIX + key())).toBeNull();
    expect(relayWeighInFromPrefs).toHaveBeenCalled();
  });

  test('the real follow-up at launch puts a chosen target below the engine\'s back up', async () => {
    const real = jest.requireActual('../energyChoiceEnforce');
    const { saveNutritionTargets, getNutritionTargets } = require('../database');
    await AsyncStorage.setItem('@volyume_wellbeing_mode', 'normal');
    await setRow({ scoffScore: 3 });
    await saveNutritionTargets(u, { targetKcal: 1500, proteinG: 120, fatG: 50, carbsG: 143 });
    await real.writeChoiceRecord({
      position: -1, appliedPosition: -1, chosenKcal: 1500, base: { targetKcal: 1900, proteinG: 130, fatG: 60, carbsG: 210 },
    });
    await AsyncStorage.setItem(key(), JSON.stringify({ firstName: 'Sam' }));
    // The launch's own call is left out: the one that follows the score is on trial.
    enforceEnergyChoice.mockImplementationOnce(async () => {}).mockImplementationOnce(real.enforceEnergyChoice);
    await restart();
    expect(enforceEnergyChoice).toHaveBeenCalledTimes(2);
    expect((await getNutritionTargets(u)).targetKcal).toBe(1900);
  });

  test('finding 1: a 0 or 1 is never copied, so it can never pass for an answer', async () => {
    for (const score of [0, 1]) {
      await setProfile({ firstName: 'Sam' });
      await setRow({ scoffScore: score });
      await restoreMissingScoffScore(u);
      expect(await everywhere()).toEqual([undefined, undefined]);
    }
  });

  const SCORES = [undefined, 0, 1, 2, 4];
  test.each(SCORES.flatMap((s) => SCORES.map((r) => [s, r])))('store %p, row %p: never lowered, across a restart too (finding 7)', async (s, r) => {
    await setProfile({ firstName: 'Sam', ...(s === undefined ? {} : { scoffScore: s }) });
    await setRow({ scoffScore: r });
    const row = await getUserBodyProfile(u);
    await Promise.all([restoreMissingScoffScore(u), restoreMissingScoffScore(u)]);
    const expected = r >= 2 && !(s >= r) ? r : s;
    expect(await everywhere()).toEqual([expected, expected]);
    const profile = store().userProfile;
    AsyncStorage.mergeItem.mockClear();
    await restoreMissingScoffScore(u);
    expect(store().userProfile).toBe(profile); // a second run writes nothing
    expect(AsyncStorage.mergeItem).not.toHaveBeenCalled();
    expect(await getUserBodyProfile(u)).toEqual(row);
    await restart();
    expect(await everywhere()).toEqual([expected, expected]);
  });

  test('finding 7: a 3 on the store alone, with a lower row, is put on disk', async () => {
    await setProfile({ firstName: 'Sam' });
    await setRow({ scoffScore: 0 });
    useAppStore.setState({ userProfile: { firstName: 'Sam', scoffScore: 3 } });
    await restoreMissingScoffScore(u);
    await restart();
    expect(await everywhere()).toEqual([3, 3]);
  });
});

describe('finding 2: a missing score never replaces one on a row', () => {
  test('this phone\'s newer row without a score takes the cloud\'s 3, and nothing else of the older row', async () => {
    await setProfile({ firstName: 'Sam' });
    await setRow({ heightCm: 171 }, T + 5000);
    cloudRow({ height_cm: 160, scoff_score: 3 });
    await pullFromCloud(u);
    expect(await getUserBodyProfile(u)).toMatchObject({ heightCm: 171, scoffScore: 3, updatedAt: T + 5000 });
    expect(storeScore()).toBe(3);
  });

  test('an older 0 or 1 is not put on a newer row without one: it would go up as a newer answer', async () => {
    for (const score of [0, 1]) {
      await setRow({ heightCm: 171, scoffScore: null }, T + 5000);
      cloudRow({ scoff_score: score });
      await pullFromCloud(u);
      expect(await rowScore()).toBeUndefined();
    }
  });

  test('a newer pulled row without a score leaves this phone\'s 3', async () => {
    await setProfile({ scoffScore: 3 });
    await setRow({ heightCm: 160, scoffScore: 3 });
    cloudRow({ height_cm: 171, scoff_score: null }, T + 5000);
    await pullFromCloud(u);
    expect(await getUserBodyProfile(u)).toMatchObject({ heightCm: 171, scoffScore: 3 });
    expect(storeScore()).toBe(3);
  });

  test('a push names the score only when there is one', async () => {
    await setRow({ heightCm: 171 });
    await pushUserBodyProfileNow(u);
    await setRow({ scoffScore: 0 });
    await pushUserBodyProfileNow(u);
    expect(mockCloud.sentRows[0]).not.toHaveProperty('scoff_score');
    expect(mockCloud.sentRows[1]).toHaveProperty('scoff_score', 0);
  });

  test('a settings save built on a row read before the 3 arrived keeps it', async () => {
    await setRow({ scoffScore: 3 });
    await saveUserBodyProfile(u, { sex: 'female', heightCm: 180, scoffScore: null });
    await saveUserBodyProfile(u, { sex: 'female', heightCm: 181, scoffScore: 1 });
    expect(await getUserBodyProfile(u)).toMatchObject({ heightCm: 181, scoffScore: 3 });
  });
});

describe('finding 3: on a restore the score comes first', () => {
  const old = { created_at: '2020-01-01T00:00:00Z' };
  beforeEach(() => {
    mockCloud.tables.users_profile = [{ first_name: 'Sam', first_run_complete: true }];
    cloudRow({ scoff_score: 3 });
  });

  test('the real runner reads the row before any other table, and the store has the 3 before the training is read', async () => {
    await AsyncStorage.setItem(key(), JSON.stringify({ firstName: 'Sam' }));
    await hydrateLocalAccount(u);
    const read = [];
    let atWorkouts;
    mockCloud.onRead = (table) => { read.push(table); if (table === 'workouts') atWorkouts ??= storeScore(); };
    await syncAll({ userId: u, localUserId: u, triggeredBy: 'sign_in' });
    const pulled = read.filter((t) => ['users_profile', 'user_body_profile', 'exercises', 'workouts'].includes(t));
    expect(pulled[0]).toBe('user_body_profile');
    expect(atWorkouts).toBe(3);
  });

  test('a new phone with no saved profile: the 3 is there as soon as the first profile is', async () => {
    Object.assign(mockCloud.tables.users_profile[0], { updated_at: iso(T), column_updates_at: { first_name: iso(T) } });
    let atWorkouts;
    mockCloud.onRead = (table) => { if (table === 'workouts') atWorkouts ??= store().userProfile && storeScore(); };
    await syncAll({ userId: u, localUserId: u, triggeredBy: 'sign_in' });
    await settle();
    expect(store().userProfile).toMatchObject({ firstName: 'Sam', scoffScore: 3 });
    expect(atWorkouts).toBe(3);
  });

  test('it comes back when the exercises, workouts and preferences reads all fail', async () => {
    ['exercises', 'workouts', 'user_prefs'].forEach((t) => mockCloud.fail.add(t));
    await setProfile({ firstName: 'Sam' });
    await pullFromCloud(u);
    expect(await everywhere()).toEqual([3, 3]);
  });

  test.each([['the row first', true], ['the rebuilt profile first', false]])('preferences unread, %s: 3, and still marked rebuilt', async (_, rowFirst) => {
    mockCloud.fail.add('user_prefs');
    const steps = [() => pullFromCloud(u), () => store().restoreSessionFromCloud(u, old)];
    for (const step of rowFirst ? steps : steps.reverse()) await step();
    await settle();
    expect(store().userProfile.firstName).toBe('Sam');
    expect(await everywhere()).toEqual([3, 3]);
    // Rebuilt defaults must never go over the cloud's full profile: no fresh time, and the push still leaves them out.
    expect(store()._profileBlobRebuilt).toBe(true);
    expect(await AsyncStorage.getItem(PREF_WRITE_STAMP_PREFIX + key())).toBeNull();
  });
});

describe('finding 4: a profile save keeps the higher score', () => {
  test('one built before the score came back', async () => {
    await setProfile({ firstName: 'Sam' });
    const stale = { ...store().userProfile, coachTone: 'new' };
    await setRow({ scoffScore: 3 });
    await restoreMissingScoffScore(u);
    await store().saveLocalProfile(u, stale);
    expect(store().userProfile.coachTone).toBe('new');
    expect(await everywhere()).toEqual([3, 3]);
    // A lower copy already on disk is put right by the write that refuses it.
    await AsyncStorage.setItem(key(), JSON.stringify({ firstName: 'Merged', scoffScore: 1 }));
    store().setUserProfile({ firstName: 'Merged', scoffScore: 1 });
    await settle();
    expect(await everywhere()).toEqual([3, 3]);
  });

  test.each([
    ['saveLocalProfile', () => store().saveLocalProfile(u, { firstName: 'Sam' })],
    ['setGymUnits', () => store().setGymUnits('lbs')],
    ['setBodyWeightUnits', () => store().setBodyWeightUnits('kg')],
    ['setDietPreference', () => store().setDietPreference('vegan')],
    ['setAllergenExcludes', () => store().setAllergenExcludes(['milk'])],
    ['addMealPlanExcludedFood', () => store().addMealPlanExcludedFood('egg')],
    ['removeMealPlanExcludedFood', () => store().removeMealPlanExcludedFood('ham')],
    ['setMealPlanPrefs', () => store().setMealPlanPrefs({ mealPlanVariety: 2 })],
    ['setCalorieBank', () => store().setCalorieBank({ bigDayKey: 'x' })],
    ['setBarWeight', () => store().setBarWeight(15)],
  ])('%s in flight while the score comes back, at every timing', async (_, write) => {
    await setRow({ scoffScore: 3 });
    for (let wait = 0; wait < 16; wait += 1) {
      for (const fillFirst of [true, false]) {
        await setProfile({ firstName: 'Sam', mealPlanExcludeFoods: ['ham'] });
        const first = fillFirst ? restoreMissingScoffScore(u) : write();
        await ticks(wait);
        const second = fillFirst ? write() : restoreMissingScoffScore(u);
        await Promise.all([first, second]);
        await settle();
        expect([wait, fillFirst, ...await everywhere()]).toEqual([wait, fillFirst, 3, 3]);
        // What goes to the cloud under a fresh time carries it as well.
        const sent = mockCloud.sentPrefs.filter((r) => r.key === key()).pop();
        if (sent) expect(JSON.parse(sent.value).scoffScore).toBe(3);
      }
    }
  });
});

describe('a backup restore never takes away a 3', () => {
  const { restoreAllTables, BACKUP_TABLES } = require('../database');
  const backup = (rows) => ({ tables: { ...Object.fromEntries(BACKUP_TABLES.map((t) => [t, []])), user_body_profile: rows } });

  test.each([['a lower score', 1], ['no score', null]])('the backup\'s row has %s', async (_, score) => {
    await setRow({ scoffScore: 3, heightCm: 160 });
    await restoreAllTables(backup([{ id: `b-${u}`, user_id: u, height_cm: 171, scoff_score: score, updated_at: T }]), u);
    expect(await getUserBodyProfile(u)).toMatchObject({ heightCm: 171, scoffScore: 3 });
  });

  test('a 3 without a time put on an older row: only the score moves, and the saved profile still knows how late it may be', async () => {
    await setProfile({ firstName: 'Sam', scoffScore: 3 });
    await setEdited(T + 5000);
    await setRow({ scoffScore: 3 }, T + 5000);
    await restoreAllTables(backup([{ id: `b-${u}`, user_id: u, scoff_score: null, updated_at: T - 9000 }]), u);
    expect(await getUserBodyProfile(u)).toMatchObject({ scoffScore: 3, updatedAt: T - 9000 });
    cloudRow({ scoff_score: 0, scoff_score_at: iso(T + 1000) }, T + 1000); // an answer from before the 3's last edit
    await pullFromCloud(u);
    await settle();
    expect(await everywhere()).toEqual([3, 3]);
  });

  test('the backup has no row: this phone\'s stays; a later answer in a backup counts', async () => {
    await setRow({ scoffScore: 3 });
    await restoreAllTables(backup([]), u);
    expect(await rowScore()).toBe(3);
    await setRow({ scoffScore: 1, scoffScoreAt: T });
    await restoreAllTables(backup([{ id: `b-${u}`, user_id: u, scoff_score: 0, scoff_score_at: T + 1, updated_at: T }]), u);
    expect(await getUserBodyProfile(u)).toMatchObject({ scoffScore: 0, scoffScoreAt: T + 1 });
  });
});

test('finding 5: a setter that makes the first profile says whose it is, so the score can come back', async () => {
  await setRow({ scoffScore: 3 });
  await store().setBodyWeightUnits('kg');
  expect(store().userProfileOwnerId).toBe(u);
  await settle();
  expect(await everywhere()).toEqual([3, 3]);
});

test('finding 6: nothing is followed up once a sign-out has begun, at any timing', async () => {
  await setRow({ scoffScore: 3 });
  for (let wait = 0; wait < 40; wait += 1) {
    await setProfile({ firstName: 'Sam' });
    const fill = restoreMissingScoffScore(u);
    await ticks(wait);
    enforceEnergyChoice.mockClear();
    relayWeighInFromPrefs.mockClear();
    beginNewAccountEpoch();
    await fill;
    expect([wait, enforceEnergyChoice.mock.calls.length, relayWeighInFromPrefs.mock.calls.length]).toEqual([wait, 0, 0]);
  }
});

// The row can hold an answer time the profile does not have yet, no earlier than this phone's clock: the same millisecond,
// a clock put back, or another phone a little fast. A check finished here must still be the later answer.
describe('a check finished while the row holds an answer time the clock has not passed', () => {
  afterEach(() => { mockSql.afterRead = null; jest.restoreAllMocks(); });
  // A fill whose read of the row is answered only when the test lets go.
  const heldFill = () => {
    let letGo;
    const held = new Promise((r) => { letGo = r; });
    let first = true;
    mockSql.afterRead = (sql) => {
      if (!first || !sql.includes('user_body_profile')) return undefined;
      first = false;
      return held;
    };
    const done = restoreMissingScoffScore(u);
    return async () => { letGo(); await done; };
  };

  const CASES = [[3, 0], [0, 3]].flatMap(([was, now]) => [0, 60000].map((ahead) => [was, now, ahead]));
  test.each(CASES)('a %p, then a check scoring %p, the time %p ms ahead: a fill already under way changes neither copy', async (was, now, ahead) => {
    const clock = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(clock);
    await setProfile({ firstName: 'Sam', scoffScore: was });
    await setRow({ scoffScore: was, scoffScoreAt: clock + ahead });
    const finishFill = heldFill();
    await ticks(20); // the fill's read of the old row is made, and waits
    await finishCheck(now);
    await finishFill();
    await settle();
    expect([...await everywhere(), await rowScore()]).toEqual([now, now, now]);
    await restoreMissingScoffScore(u);
    await restart();
    expect([...await everywhere(), await rowScore()]).toEqual([now, now, now]);
  });

  test.each([[3, 0], [0, 3]])('a %p, then a check scoring %p whose row write failed: it stands after a restart too', async (was, now) => {
    await setProfile({ firstName: 'Sam', scoffScore: was });
    await setRow({ scoffScore: was, scoffScoreAt: Date.now() + 60000 });
    const scoffScoreAt = answeredNow(store().userProfile, await getUserBodyProfile(u));
    await store().saveLocalProfile(u, { ...store().userProfile, scoffScore: now, scoffScoreAt }, { screener: true });
    await restoreMissingScoffScore(u);
    expect(await everywhere()).toEqual([now, now]);
    await restart();
    expect(await everywhere()).toEqual([now, now]);
  });

  test('its time is after the one on the row, unless that one is too far ahead to count', () => {
    const soon = Date.now() + 300000;
    expect(answeredNow({}, { scoffScoreAt: soon, updatedAt: T })).toBe(soon + 1);
    expect(answeredNow({}, { scoffScoreAt: Date.now() + 9e10, updatedAt: T })).toBeLessThan(soon);
  });
});

describe('a check finished again may lower it', () => {
  test('here: both copies, and nothing brings the 3 back, at any timing of a fill or a save already under way', async () => {
    for (let wait = 0; wait < 30; wait += 1) {
          await setProfile({ firstName: 'Sam', scoffScore: 3 });
      await setRow({ scoffScore: 3 });
      const before = [restoreMissingScoffScore(u), store().setBarWeight(15), store().saveLocalProfile(u, { ...store().userProfile })];
      await ticks(wait);
      const check = finishCheck(0);
      await Promise.all([...before, check, restoreMissingScoffScore(u)]);
      await restoreMissingScoffScore(u);
      await settle();
      expect([wait, ...await everywhere(), await rowScore()]).toEqual([wait, 0, 0, 0]);
    }
    await restart();
    expect(await everywhere()).toEqual([0, 0]);
  });

  test('here, while a pull is bringing an older 3: the new answer stands', async () => {
    await setProfile({ firstName: 'Sam', scoffScore: 3 });
    await setRow({ scoffScore: 3 });
    cloudProfile({ firstName: 'Sam', scoffScore: 3 });
    cloudRow({ scoff_score: 3 });
    let check;
    mockCloud.onRead = (table) => { if (table === 'user_prefs') check ??= finishCheck(0); };
    await pullFromCloud(u);
    await check;
    await settle();
    expect([...await everywhere(), await rowScore()]).toEqual([0, 0, 0]);
  });

  test('here, when its row write failed: the answer stands after a restart too, as it is later than the row', async () => {
    await setProfile({ scoffScore: 3 });
    await setRow({ scoffScore: 3 });
    await store().saveLocalProfile(u, { scoffScore: 0, scoffScoreAt: Date.now() }, { screener: true });
    await restoreMissingScoffScore(u);
    expect(await everywhere()).toEqual([0, 0]);
    await restart();
    expect(await everywhere()).toEqual([0, 0]);
  });

  test('an old 3 without a time, then a check here scoring 0: it stays 0 after a sync that still brings the 3', async () => {
    await setProfile({ firstName: 'Sam', scoffScore: 3 });
    await setEdited(T);
    await setRow({ scoffScore: 3 });
    await finishCheck(0);
    // The cloud as it was before the check reached it, and as an equal push re-stamps it.
    cloudRow({ scoff_score: 3 }, T + 9000);
    cloudProfile({ firstName: 'Sam', scoffScore: 3 }, T + 9000);
    await AsyncStorage.removeItem(PREF_WRITE_STAMP_PREFIX + key()); // even with nothing to say the pulled profile is old
    await syncAll({ userId: u, localUserId: u, triggeredBy: 'manual' });
    await settle();
    expect(mockCloud.sentRows.pop()).toMatchObject({ scoff_score: 0, scoff_score_at: expect.any(String) });
    expect([...await everywhere(), await rowScore()]).toEqual([0, 0, 0]);
    await restart();
    expect(await everywhere()).toEqual([0, 0]);
  });

  test.each([['the row', true, false], ['the saved profile', false, true], ['both', true, true]])(
    'and on a second phone, still holding the old 3 without a time, brought by %s', async (_, byRow, byProfile) => {
      await setProfile({ firstName: 'Sam', scoffScore: 3 });
      await setEdited(T);
      await setRow({ scoffScore: 3 });
      if (byRow) cloudRow({ scoff_score: 0, scoff_score_at: iso(T + 4000) }, T + 5000);
      if (byProfile) cloudProfile({ firstName: 'Sam', scoffScore: 0, scoffScoreAt: T + 4000 }, T + 5000);
      await pullFromCloud(u);
      await settle();
      expect(await everywhere()).toEqual([0, 0]);
      await restart();
      expect(await everywhere()).toEqual([0, 0]);
    },
  );

  test('and a saved profile from before it, pulled later, does not bring the 3 back', async () => {
    await setProfile({ firstName: 'Sam', scoffScore: 0, scoffScoreAt: T + 4000 });
    await setEdited(T);
    cloudProfile({ firstName: 'Sam', coachTone: 'new', scoffScore: 3 }, T + 1000);
    await pullFromCloud(u);
    await settle();
    expect(store().userProfile).toMatchObject({ coachTone: 'new', scoffScore: 0, scoffScoreAt: T + 4000 });
    expect(await disk()).toMatchObject({ coachTone: 'new', scoffScore: 0, scoffScoreAt: T + 4000 });
  });

  test('a copy without a time edited after the check is not known to be older: the higher score stands, either way round', async () => {
    const at = T + 1000;
    for (const [mine, theirs] of [[3, 0], [0, 3]]) {
      await setProfile({ firstName: 'Sam', scoffScore: mine, scoffScoreAt: at });
      await setRow({ scoffScore: mine, scoffScoreAt: at });
      cloudRow({ height_cm: 171, scoff_score: theirs }, T + 5000);
      await pullFromCloud(u);
      await settle();
      expect([...await everywhere(), await rowScore()]).toEqual([3, 3, 3]);
    }
  });

  test.each([['the row', true, false], ['the saved profile', false, true], ['both', true, true]])(
    'on another phone, later, brought by %s: it lowers this one, for good', async (_, byRow, byProfile) => {
      const [first, later] = [T - 9000, T + 4000];
      await setProfile({ firstName: 'Sam', scoffScore: 3, scoffScoreAt: first });
      await setRow({ scoffScore: 3, scoffScoreAt: first });
      if (byRow) cloudRow({ scoff_score: 0, scoff_score_at: iso(later) }, T + 5000);
      if (byProfile) cloudProfile({ firstName: 'Sam', scoffScore: 0, scoffScoreAt: later }, T + 5000);
      await pullFromCloud(u);
      await settle();
      expect(await everywhere()).toEqual([0, 0]);
      await restart();
      expect(await disk()).toMatchObject({ scoffScore: 0, scoffScoreAt: later });
      if (byRow) expect(await getUserBodyProfile(u)).toMatchObject({ scoffScore: 0, scoffScoreAt: later });
      expect(storeScore()).toBe(0);
    },
  );

  test('a later answer counts even on a row older than this phone\'s, and nothing else of that row does', async () => {
    await setProfile({ scoffScore: 0, scoffScoreAt: T - 9000 });
    await setRow({ scoffScore: 0, scoffScoreAt: T - 9000, heightCm: 171 }, T + 5000);
    cloudRow({ scoff_score: 3, scoff_score_at: iso(T - 1000), height_cm: 160 });
    await pullFromCloud(u);
    await settle();
    expect(await getUserBodyProfile(u)).toMatchObject({ scoffScore: 3, scoffScoreAt: T - 1000, heightCm: 171, updatedAt: T + 5000 });
    expect(await everywhere()).toEqual([3, 3]);
  });

  test.each([
    ['with the time of an older answer', { scoffScoreAt: T - 1000 }, { scoff_score_at: iso(T - 90000) }],
    ['with no time, against a 3 that has one', { scoffScoreAt: T - 1000 }, {}],
    ['with no time, against a 3 without one', {}, {}],
    ['with a time, against a 3 without one edited since', {}, { scoff_score_at: iso(T - 1000) }],
    ['with a time no clock has reached', { scoffScoreAt: T - 1000 }, { scoff_score_at: iso(Date.now() + 9e10) }],
  ])('the stale phone: an old 0 on a newer row (a height edit) %s never lowers a 3', async (_, held, theirs) => {
    await setProfile({ firstName: 'Sam', scoffScore: 3, ...held });
    await setRow({ scoffScore: 3, ...held });
    cloudRow({ height_cm: 171, scoff_score: 0, ...theirs }, T + 5000);
    await pullFromCloud(u);
    await settle();
    expect([...await everywhere(), await rowScore()]).toEqual([3, 3, 3]);
    expect((await getUserBodyProfile(u)).heightCm).toBe(171);
    await restart();
    expect(await everywhere()).toEqual([3, 3]);
  });

  test('on the stale phone itself: its old 0 gives way to the 3, on an older cloud row too', async () => {
    await setProfile({ scoffScore: 0 });
    await setRow({ scoffScore: 0, heightCm: 171 }, T + 5000);
    cloudRow({ scoff_score: 3 });
    await pullFromCloud(u);
    await settle();
    expect([...await everywhere(), await rowScore()]).toEqual([3, 3, 3]);
  });

  test('an older pulled row with a 0 lowers nothing', async () => {
    await setProfile({ scoffScore: 3 });
    await setRow({ scoffScore: 3 });
    cloudRow({ scoff_score: 0 }, T - 5000);
    await pullFromCloud(u);
    await settle();
    expect([...await everywhere(), await rowScore()]).toEqual([3, 3, 3]);
  });

  test('the Wellbeing check screen marks both its saves, and no other screen does', () => {
    const root = path.join(__dirname, '..', '..');
    const files = fs.readdirSync(path.join(root, 'screens')).filter((f) => f.endsWith('.js'));
    const uses = files.filter((f) => /screener: true/.test(fs.readFileSync(path.join(root, 'screens', f), 'utf8')));
    expect(uses).toEqual(['WellbeingCheckScreen.js']);
    const src = fs.readFileSync(path.join(root, 'screens', 'WellbeingCheckScreen.js'), 'utf8');
    expect(src).toMatch(/saveLocalProfile\(user\.id, \{ [^\n]*scoffScore: score, scoffScoreAt \}, \{ screener: true \}\)/);
    expect(src).toMatch(/saveUserBodyProfile\(user\.id, \{ [^\n]*scoffScore: score, scoffScoreAt \}, \{ screener: true \}\)/);
  });
});

describe('a 3 answered offline, after another phone made a newer edit', () => {
  // This phone answered 3 at T; the other changed a height after it, so the cloud's row and saved profile are newer.
  const sentProfile = () => mockCloud.sentPrefs.filter((r) => r.key === key());
  beforeEach(async () => {
    await setProfile({ firstName: 'Sam', coachTone: 'old', scoffScore: 3, scoffScoreAt: T });
    await setEdited(T);
    await setRow({ scoffScore: 3, scoffScoreAt: T });
    cloudProfile({ firstName: 'Sam', coachTone: 'new', scoffScore: 0 }, T + 5000);
    cloudRow({ height_cm: 171, scoff_score: 3, scoff_score_at: iso(T) }, T + 6000); // as migrate_213 leaves it
  });

  test('the cloud\'s newer profile gets the score and keeps the rest, and an edit waiting elsewhere still wins', async () => {
    expect((await bulkUploadLocalData(u, u)).errors).toBe(0);
    expect(sentProfile().map((r) => [JSON.parse(r.value), r.updated_at])).toEqual([
      [{ firstName: 'Sam', coachTone: 'new', scoffScore: 3, scoffScoreAt: T }, iso(T + 5001)],
    ]);
  });

  test.each([
    ['a later 0 there', { scoffScore: 3, scoffScoreAt: T }, { scoffScore: 0, scoffScoreAt: T + 1 }],
    ['a 3 there already', { scoffScore: 3, scoffScoreAt: T }, { scoffScore: 3 }],
    ['no concerning score here, even a later one', { scoffScore: 0, scoffScoreAt: T }, { scoffScore: 3, scoffScoreAt: T - 1 }],
  ])('%s: nothing is sent over the newer profile', async (_, mine, theirs) => {
    await setProfile({ firstName: 'Sam', ...mine });
    cloudProfile({ firstName: 'Sam', ...theirs }, T + 5000);
    await bulkUploadLocalData(u, u);
    expect(sentProfile()).toEqual([]);
  });

  test('a cloud profile that cannot be read back is a failed push', async () => {
    let reads = 0;
    mockCloud.onRead = (table) => { if (table === 'user_prefs' && ++reads === 2) throw new Error('offline'); };
    expect((await bulkUploadLocalData(u, u)).errors).toBe(1);
    expect(sentProfile()).toEqual([]);
  });

  test.each([['a lower score', { scoff_score: 0 }], ['none', { scoff_score: null }]])(
    'the cloud row still holds %s: the push failed, and sign-out keeps this phone\'s copy', async (_, row) => {
      cloudRow({ height_cm: 171, ...row }, T + 6000);
      expect(await pushUserBodyProfileNow(u)).toBe(false);
      expect((await bulkUploadLocalData(u, u)).errors).toBe(1);
      expect(await store().clearAuthStateForSignOut()).toEqual({ ok: false, reason: 'unsynced' });
      expect([...await everywhere(), await rowScore()]).toEqual([3, 3, 3]);
      cloudRow({ height_cm: 171, scoff_score: 0, scoff_score_at: iso(T + 1) }, T + 6000); // a later answer is not behind
      expect(await pushUserBodyProfileNow(u)).toBe(true);
    },
  );
});

test('a score saved here while a newer cloud row is being put in place is not overwritten', async () => {
  await setRow({ scoffScore: 0, scoffScoreAt: T });
  cloudRow({ height_cm: 171, scoff_score: 0, scoff_score_at: iso(T) }, T + 5000);
  let landed = false;
  mockSql.afterRead = async (sql) => {
    if (landed || !/SELECT id, updated_at, scoff_score/.test(sql)) return;
    landed = true;
    await saveUserBodyProfile(u, { scoffScore: 3, scoffScoreAt: T + 9000 }, { screener: true });
  };
  try { await pullFromCloud(u); } finally { mockSql.afterRead = null; }
  expect(landed).toBe(true);
  expect(await getUserBodyProfile(u)).toMatchObject({ scoffScore: 3, scoffScoreAt: T + 9000 });
});

describe('whose score it is', () => {
  test('sign out as A with a 3, sign in as B with none: B has none in the store, on disk or on the row', async () => {
    await setProfile({ firstName: 'A', scoffScore: 3 });
    await setRow({ scoffScore: 3 });
    const b = `${u}-b`;
    await saveUserBodyProfile(b, { sex: 'male' });
    // The sign-in publishes B while the store still holds A's profile.
    useAppStore.setState({ user: { id: b } });
    u = b;
    await restoreMissingScoffScore(b);
    await AsyncStorage.setItem(key(), JSON.stringify({ firstName: 'B' }));
    await hydrateLocalAccount(b);
    cloudProfile({ firstName: 'B', coachTone: 'x' });
    await pullFromCloud(b);
    await settle();
    expect(store()).toMatchObject({ userProfile: { firstName: 'B', coachTone: 'x' }, userProfileOwnerId: b });
    expect([...await everywhere(), await rowScore(b)]).toEqual([undefined, undefined, undefined]);
  });

  test('a row never fills a profile that is somebody else\'s or nobody\'s, and a save on one does not claim it', async () => {
    await setRow({ scoffScore: 3 });
    for (const owner of ['somebody-else', null]) {
      useAppStore.setState({ userProfile: { firstName: 'A' }, userProfileOwnerId: owner });
      await restoreMissingScoffScore(u);
      expect(storeScore()).toBeUndefined();
    }
    await store().saveLocalProfile(u, { firstName: 'A', coachTone: 'x' });
    await store().setBarWeight(15);
    expect(store().userProfileOwnerId).toBeNull();
  });

  test('finding 10: the real sign-out clears whose profile it was, with the profile', async () => {
    await setProfile({ scoffScore: 3 });
    expect(await store().clearAuthStateForSignOut({ force: true })).toMatchObject({ ok: true });
    expect(store()).toMatchObject({ user: null, userProfile: null, userProfileOwnerId: null });
  });

  test('storage cleared at any point of a fill stays clear', async () => {
    await setRow({ scoffScore: 3 });
    for (let wait = 0; wait < 14; wait += 1) {
      setSignOutWiping(false);
      await setProfile({ firstName: 'Sam' });
      const fill = restoreMissingScoffScore(u);
      await ticks(wait);
      // The order sign-out uses: the epoch, the wipe guard, then the storage.
      beginNewAccountEpoch();
      setSignOutWiping(true);
      await AsyncStorage.clear();
      await fill;
      await settle();
      expect([wait, await AsyncStorage.getItem(key())]).toEqual([wait, null]);
    }
  });
});

describe('the rule itself', () => {
  const a = (score, at = null, edited = undefined) => (score === null ? null : { score, at, edited });
  test.each([
    ['the later answer, lower', a(3, 1), a(0, 2), a(0, 2)],
    ['the later answer, higher', a(0, 1), a(3, 2), a(3, 2)],
    ['the same score keeps the later time', a(3, 1), a(3, 2), a(3, 2)],
    ['the same score, one without a time', a(3), a(3, 2), a(3, 2)],
    ['one time, two scores: the higher, and the time is not its own', a(3, 5), a(0, 5), a(3)],
    ['one without a time, edited before the other was answered: the timed one', a(3, null, 5), a(0, 9), a(0, 9)],
    ['one without a time, edited since: the higher', a(3, null, 9), a(0, 5), a(3, null, 9)],
    ['one without a time, edited at the same moment: the higher', a(3, null, 5), a(0, 5), a(3, null, 5)],
    ['one without a time, its edit time not known: the higher', a(3), a(0, 9), a(3)],
    ['the same score without a time keeps the later edit', a(3, null, 5), a(3, null, 9), a(3, null, 9)],
    ['one without a time: the higher, whichever it is', a(3, 1), a(0), a(3, 1)],
    ['none with a time: the higher', a(1), a(2), a(2)],
    ['none never beats a 0', a(null), a(0), a(0)],
    ['none at all', a(null), a(null), null],
  ])('%s', (_, x, y, stands) => {
    expect(laterAnswer(x, y)).toEqual(stands);
    expect(laterAnswer(y, x)).toEqual(stands);
  });

  test('a time ahead of the clock is no time, and the next check is always after the last', () => {
    expect(answerOf({ scoffScore: 0, scoffScoreAt: Date.now() + 9e10 })).toEqual({ score: 0, at: null });
    const soon = Date.now() + 300000; // the clock has gone back five minutes since
    expect(answeredNow({ scoffScoreAt: soon })).toBe(soon + 1);
    // Never before the row's last edit, or a new answer would lose to the old one there.
    const edit = Date.now() + 3600000;
    expect(answeredNow({}, { updatedAt: edit })).toBe(edit + 1);
    expect(answeredNow(null, null)).toBeGreaterThan(T);
  });

  test('a phone running hours fast proves nothing: 10 minutes ahead is the most that counts', () => {
    const [near, far] = [9, 11].map((min) => Date.now() + min * 60000);
    expect(answerOf({ scoffScore: 0, scoffScoreAt: near }).at).toBe(near);
    expect(answerOf({ scoffScore: 0, scoffScoreAt: far }).at).toBeNull();
    expect(laterAnswer(answerOf({ scoffScore: 0, scoffScoreAt: far }), a(3, T)).score).toBe(3);
  });

  test('only the check\'s own save moves the score or its time on the row', async () => {
    await setRow({ scoffScore: 0, scoffScoreAt: T });
    await saveUserBodyProfile(u, { heightCm: 180, scoffScore: 3, scoffScoreAt: T - 1 });
    expect(await getUserBodyProfile(u)).toMatchObject({ heightCm: 180, scoffScore: 0, scoffScoreAt: T });
  });

  test('a cloud without the column gets the row once more without the time: no failure is counted, so sign-out is not blocked', async () => {
    mockCloud.noColumn = true;
    await setRow({ scoffScore: 3, scoffScoreAt: T, heightCm: 171 });
    const res = await bulkUploadLocalData(u, u);
    expect(res.errors).toBe(0);
    expect(mockCloud.sentRows.map((r) => 'scoff_score_at' in r)).toEqual([true, false]);
    expect(mockCloud.sentRows[1]).toMatchObject({ scoff_score: 3, height_cm: 171 });
    expect(await pushUserBodyProfileNow(u)).toBe(true);
    expect(mockCloud.sentRows).toHaveLength(4); // two tries each time, never more
    expect(await getUserBodyProfile(u)).toMatchObject({ scoffScore: 3, scoffScoreAt: T });
  });

  test('a saved profile brought to a phone whose store does not hold this person yet: the disk\'s later answer stands', async () => {
    await setProfile(null);
    await AsyncStorage.setItem(key(), JSON.stringify({ scoffScore: 0, scoffScoreAt: T + 4000 }));
    const out = JSON.parse(await protectIncomingProfile(u, JSON.stringify({ scoffScore: 3 }), T + 1000));
    expect(out).toEqual({ scoffScore: 0, scoffScoreAt: T + 4000 });
  });
});

test('finding 8: the coach report reads the higher of the row and the store', async () => {
  await setProfile({ scoffScore: 3 });
  await setRow({ scoffScore: 0 });
  const { gatherCoachReportData } = require('../coachReport');
  await AsyncStorage.setItem('@volyume_wellbeing_mode', 'normal');
  expect(deriveSafetyState({ scoffScore: higherScoffScore(u, 0) }).scoffPositive).toBe(true);
  expect((await gatherCoachReportData(u)).neutral).toBe(true);
  useAppStore.setState({ userProfile: { scoffScore: 1 } });
  expect((await gatherCoachReportData(u)).neutral).toBe(false);
});
