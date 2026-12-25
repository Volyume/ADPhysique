/**
 * The pregnancy and medicine answers through the REAL store, sync runner, pull and launch (founder rulings 2 and 3, 24 Dec 2026):
 * the harness of scoffScoreRaise.realdb.test.js. Fails when sync.js or the launch stops carrying them.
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
const { db } = require('../database');
const { pregnancyIn } = require('../bodyAnswers');
const { keepBodyAnswers } = require('../bodyAnswers');
const raise = require('../scoffScoreRaise');
const { restoreMissingScoffScore, mergeScoffScore } = raise;
const { bulkUploadLocalData, pullFromCloud, PREF_WRITE_STAMP_PREFIX } = require('../sync');
const { setSignOutWiping } = require('../sync/signOutGuard');

const T = Date.parse('2026-12-20T10:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
let seq = 0;
let u;
const key = (id = u) => `@volyume_user_profile_${id}`;
const store = () => useAppStore.getState();
const disk = async () => JSON.parse(await AsyncStorage.getItem(key()));
const settle = async () => { for (let i = 0; i < 30; i += 1) await new Promise((r) => setImmediate(r)); };
const setProfile = async (profile, owner = u) => {
  useAppStore.setState({ userProfile: profile, userProfileOwnerId: owner, _profileBlobRebuilt: false });
  if (profile) await AsyncStorage.setItem(key(), JSON.stringify(profile));
};
const setEdited = (ms) => AsyncStorage.setItem(PREF_WRITE_STAMP_PREFIX + key(), String(ms));
const cloudProfile = (profile, ms = T) => { mockCloud.tables.user_prefs = [{ key: key(), value: JSON.stringify(profile), updated_at: iso(ms) }]; };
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
  return new Function('AsyncStorage', 'useAppStore', 'gymUnitOfProfile', 'mergeScoffScore', 'profileEditedAt', 'restoreMissingScoffScore', 'keepBodyAnswers', 'require',
    `${code}; return hydrateLocalAccount;`)(AsyncStorage, useAppStore, require('../gymLoad').gymUnitOfProfile,
    mergeScoffScore, raise.profileEditedAt, restoreMissingScoffScore, keepBodyAnswers, load);
})();
const restart = async () => {
  useAppStore.setState({ userProfile: null, userProfileOwnerId: null });
  await hydrateLocalAccount(u);
  await settle();
};

beforeAll(async () => { await db(); });
beforeEach(async () => {
  u = `user-answers-${++seq}`;
  jest.clearAllMocks();
  await AsyncStorage.clear();
  Object.assign(mockCloud, { tables: {}, fail: new Set(), onRead: null, sentRows: [], sentPrefs: [], noColumn: false });
  setSignOutWiping(false);
  useAppStore.setState({
    user: { id: u }, session: null, healthConsent: true, userProfile: null, userProfileOwnerId: null, _profileBlobRebuilt: false,
    profileReadPending: false, savedProfileAbsentFor: null, firstRunChecked: true, firstRunComplete: true,
  });
});
afterEach(settle);

const PREGNANT = { pregnancyAnswer: 'pregnant', pregnancyAnswerAt: T };
const sentProfiles = () => mockCloud.sentPrefs.filter((r) => r.key === key()).map((r) => JSON.parse(r.value));

test('an answer given offline goes up inside a newer cloud profile, and keeps the rest of it', async () => {
  await setProfile({ coachTone: 'old', ...PREGNANT });
  await setEdited(T);
  cloudProfile({ coachTone: 'new', weightLossMedicine: true, weightLossMedicineAt: T + 1 }, T + 5000);
  await bulkUploadLocalData(u, u);
  expect(sentProfiles()).toEqual([{ coachTone: 'new', ...PREGNANT, weightLossMedicine: true, weightLossMedicineAt: T + 1 }]);
});

test('a newer profile of this phone takes the cloud\'s answer with it, and this phone has it too', async () => {
  await setProfile({ coachTone: 'new' });
  await setEdited(T + 9000);
  cloudProfile({ coachTone: 'old', ...PREGNANT }, T);
  await bulkUploadLocalData(u, u);
  await settle();
  expect(sentProfiles()).toEqual([{ coachTone: 'new', ...PREGNANT }]);
  expect([pregnancyIn(store()), (await disk()).pregnancyAnswer]).toEqual(['pregnant', 'pregnant']);
});

test('when the cloud\'s copy cannot be read, the profile is not sent over it', async () => {
  await setProfile({ coachTone: 'new' });
  await setEdited(T + 9000);
  mockCloud.fail.add('user_prefs');
  await bulkUploadLocalData(u, u);
  expect(sentProfiles()).toEqual([]);
});

test('a newer pulled profile without the answer: the store and the disk keep it, after a restart too', async () => {
  await setProfile({ coachTone: 'old', ...PREGNANT });
  cloudProfile({ coachTone: 'new' });
  await pullFromCloud(u);
  await settle();
  expect(await disk()).toMatchObject({ coachTone: 'new', ...PREGNANT });
  expect(store().userProfile).toMatchObject({ coachTone: 'new', ...PREGNANT });
  await restart();
  expect(pregnancyIn(store())).toBe('pregnant');
});

test('an older pulled profile still brings its answer to a phone with newer settings', async () => {
  await setProfile({ coachTone: 'new' });
  await setEdited(T + 9000);
  cloudProfile({ coachTone: 'old', ...PREGNANT }, T);
  await pullFromCloud(u);
  await settle();
  expect(store().userProfile).toMatchObject({ coachTone: 'new', ...PREGNANT });
});

describe('signing in on a new phone (the SIGNED_IN path)', () => {
  const signIn = async (createdAt) => {
    store().awaitSavedProfile(u, { createdAt });
    const during = pregnancyIn(store());
    await store().restoreSessionFromCloud(u, { id: u, created_at: createdAt });
    await settle();
    return during;
  };
  const OLD = iso(T);
  const saveCut = () => store().saveLocalProfile(u, { ...store().userProfile, trainingPhase: 'cut' });

  test('the listener marks the read before it signs anybody in', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8').replace(/\r\n/g, '\n');
    expect(src).toMatch(/if \(isAuthEnter\) useAppStore\.getState\(\)\.awaitSavedProfile\(session\.user\.id, \{ createdAt: session\.user\.created_at \}\);\n\s*setSession\(session\);\n\s*setUser\(/);
  });

  test.each([['the app', true], ['set-up, sent there by mistake', false]])('a returning account in %s: held until the pull, then the answer', async (_, complete) => {
    await AsyncStorage.setItem(`@volyume_first_run_complete_${u}`, String(complete));
    mockCloud.tables.users_profile = [{ first_name: 'Sam', first_run_complete: complete }];
    cloudProfile({ coachTone: 'new', ...PREGNANT });
    expect(await signIn(OLD)).toBe('unknown');
    expect([store().firstRunComplete, pregnancyIn(store())]).toEqual([complete, 'unknown']);
    await saveCut(); // a save made meanwhile does not pass for a profile that was read
    expect(pregnancyIn(store())).toBe('unknown');
    await pullFromCloud(u);
    await settle();
    expect(pregnancyIn(store())).toBe('pregnant');
  });

  test('a returning account whose reads and pull fail stays held', async () => {
    mockCloud.fail.add('user_prefs');
    mockCloud.tables.users_profile = [{ first_name: 'Sam', first_run_complete: false }];
    await signIn(OLD);
    await pullFromCloud(u).catch(() => {});
    await settle();
    expect(pregnancyIn(store())).toBe('unknown');
  });

  test('a new sign-up is never held, even with every read failing, and its set-up saves a goal', async () => {
    ['user_prefs', 'users_profile'].forEach((t) => mockCloud.fail.add(t));
    expect(await signIn(iso(Date.now() - 2000))).toBeNull();
    expect([store().firstRunComplete, pregnancyIn(store())]).toEqual([false, null]);
    await hydrateLocalAccount(u); // the launch path does not start the wait again
    expect(pregnancyIn(store())).toBeNull();
    await saveCut();
    expect([store().userProfile.trainingPhase, pregnancyIn(store())]).toEqual(['cut', null]);
    expect(store().userProfile).not.toHaveProperty('bodyAnswersUnread');
  });

  test.each([['no cloud row', undefined], ['an unfinished cloud row', [{ first_run_complete: false }]]])(
    'a slow sign-up (email confirmed late) with %s: free as soon as the cloud says nothing is saved', async (_, row) => {
      if (row) mockCloud.tables.users_profile = row;
      expect(await signIn(OLD)).toBe('unknown');
      expect(store().firstRunComplete).toBe(false);
      expect(pregnancyIn(store())).toBeNull();
      await saveCut();
      expect(pregnancyIn(store())).toBeNull();
    },
  );

  test('a phone clock behind the server proves nothing new', () => {
    store().awaitSavedProfile(u, { createdAt: iso(Date.now() + 3600000) });
    expect(pregnancyIn(store())).toBe('unknown');
  });
});

describe('a new phone: held until the saved profile has been looked for', () => {
  test('the launch with nothing on disk holds, and a cloud with nothing saved ends it', async () => {
    await restart();
    expect(pregnancyIn(store())).toBe('unknown');
    await pullFromCloud(u);
    await settle();
    expect(pregnancyIn(store())).toBeNull();
  });
  test('a pull that fails keeps holding', async () => {
    await restart();
    mockCloud.fail.add('user_prefs');
    await pullFromCloud(u).catch(() => {});
    await settle();
    expect(pregnancyIn(store())).toBe('unknown');
  });
  test.each([['with the answer', PREGNANT, 'pregnant'], ['with none', {}, null]])('a pulled profile %s ends it', async (_, answer, expected) => {
    await restart();
    cloudProfile({ coachTone: 'new', ...answer });
    await pullFromCloud(u);
    await settle();
    expect(pregnancyIn(store())).toBe(expected);
  });
  test('a saved profile on the phone ends it at launch', async () => {
    await setProfile({ coachTone: 'a' });
    await restart();
    expect([store().profileReadPending, pregnancyIn(store())]).toEqual([false, null]);
  });
});
