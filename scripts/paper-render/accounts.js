/**
 * scripts/paper-render/accounts.js
 *
 * The seeded accounts and their snapshots, shared by the state-coverage pass (stateCoverage.js) and the journey pass
 * (journeys.js). restore(account) is a cold start: all modules reloaded, the SQLite file and AsyncStorage put back to
 * the account's snapshot, Math.random reseeded so ids repeat from run to run.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { WORK_DIR } = require('./paths');

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createAccounts(h) {
  const { ENV, A11Y } = h;
  const AsyncStorage = () => require('@react-native-async-storage/async-storage').default;
  const snapshots = {};
  const dbDir = process.env.PAPER_RENDER_SQLITE_DIR;
  let livePath = null;

  const settle = () => h.settle();
  // Work a previous step started without awaiting finishes before the file it reads is closed.
  const closeDatabases = async () => { await settle(); await require('./expoSqliteShim').__closeAllForTests(); };

  /**
   * A cold app: every module reloaded, so nothing a screen or lib keeps in memory (a once-per-launch check, a cache)
   * carries from one mount to the next. The database is closed first, so the file on disk is whole.
   */
  async function coldStart() {
    await closeDatabases();
    jest.resetModules();
    ENV.React = require('react');
    ENV.TestRenderer = require('react-test-renderer');
    require('../../src/styles/theme').applyAccessibility(A11Y.prefs);
    ENV.useAppStore = require('../../src/store/useAppStore').default;
    h.loadKitStyles();
    Math.random = seededRandom(20260917);
  }

  async function snapshot(account, seed) {
    const file = path.join(WORK_DIR, `snapshot-${account}.sqlite`);
    const keys = await AsyncStorage().getAllKeys();
    const storage = (await AsyncStorage().multiGet(keys)).map((p) => [...p]);
    await closeDatabases();
    fs.copyFileSync(livePath, file);
    snapshots[account] = { seed, file, storage };
  }

  /** The stored state an account was left in, under freshly loaded modules. */
  async function restore(account) {
    const snap = snapshots[account];
    await coldStart();
    for (const suffix of ['-wal', '-shm', '-journal']) fs.rmSync(`${livePath}${suffix}`, { force: true });
    fs.copyFileSync(snap.file, livePath);
    await AsyncStorage().clear();
    await AsyncStorage().multiSet(snap.storage);
    await require('../../src/lib/database').initDatabase();
    return snap.seed;
  }

  /** The two accounts: a brand-new one alone in the database, and the persona. Both from the same seeded exercises. */
  async function seedAccounts() {
    Math.random = seededRandom(1);
    await require('../../src/lib/database').initDatabase();
    await require('../../src/lib/seedExercises').runExerciseSeedChain();
    const names = fs.readdirSync(dbDir).filter((f) => !/-(wal|shm|journal)$/.test(f));
    if (names.length !== 1) throw new Error(`paper-render: expected one database file in ${dbDir}, found ${names.join(', ')}`);
    livePath = path.join(dbDir, names[0]);
    await AsyncStorage().clear();
    await snapshot('base', null);

    await restore('base');
    const dayZero = await h.dayZeroSeedFor({});
    await snapshot('empty', { userId: dayZero.userId });

    await restore('base');
    Math.random = seededRandom(2);
    const seed = await h.seedPersona();
    await snapshot('full', seed);
    // A brand-new account has the params' shape but none of the persona's records.
    snapshots.empty.seed = { ...seed, userId: dayZero.userId, communityMe: null };
    return seed;
  }

  return { AsyncStorage, settle, snapshots, snapshot, restore, seedAccounts };
}

module.exports = { createAccounts, seededRandom };
