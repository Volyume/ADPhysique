/**
 * scripts/paper-render/stateCoverage.js
 *
 * The state-coverage pass (PAPER_RENDER_STATES=1): every registered screen in each of the nine states of states.js, in
 * the appearance this run was started with (dark, light or fs2). paper-render.test.js calls register() with its own
 * mounting helpers; nothing here runs in the normal pass.
 *
 * Isolation. Every mount is a cold start: all modules reloaded (so nothing kept in memory carries over), the SQLite
 * file and AsyncStorage put back to the account's snapshot, and Math.random reseeded so ids repeat from run to run. The
 * clock is the harness's fixed one. The state's and the screen's own cleanups still run after each mount.
 *
 * Output (under $PAPER_RENDER_SCRATCH/state-renders/<appearance>/): results.json, and through shoot.js one PNG per
 * frame that differs from the screen's full-account frame, plus the full-account frame itself. A mount that fails is
 * collected and fails the Jest test once, at the end.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { SCRATCH, WORK_DIR } = require('./paths');
const { buildStates } = require('./states');
const { APPEARANCES } = require('./coverageCheck');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

function appearanceOf(suffix) {
  const name = suffix ? suffix.slice(1) : 'dark';
  if (!APPEARANCES.includes(name)) throw new Error(`paper-render: state coverage runs in ${APPEARANCES.join(', ')} only, not ${name}`);
  return name;
}

/** The picture's identity: its HTML with this checkout's and this run's folders taken out, so two machines agree. */
function hashHtml(html) {
  const portable = html.split(WORK_DIR).join('<work>').split(REPO_ROOT).join('<repo>');
  return crypto.createHash('sha256').update(portable).digest('hex').slice(0, 16);
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function register(h) {
  const { test, expect, ENV, A11Y, ONLY, REPORT } = h;
  const appearance = appearanceOf(A11Y.suffix);
  const outDir = path.join(SCRATCH, 'state-renders', appearance);
  const theme = A11Y.prefs.theme;
  const states = buildStates(h.existing);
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

  async function renderOne(config, state) {
    const seed = await restore(state.account);
    const empty = state.account === 'empty';
    const community = !empty && /Community/.test(config.name);
    if (community) process.env.PAPER_RENDER_COMMUNITY = 'filled';
    else delete process.env.PAPER_RENDER_COMMUNITY;
    global.__PAPER_RENDER_COMMUNITY_SCREEN__ = config.name;
    const result = { mounted: false, error: null, hash: null, html: null, pageHeightPx: null, spinners: 0, textLength: 0, text: '', renderErrors: [] };
    const read = (tree) => {
      const { json } = h.safeTreeJSON(tree);
      const signals = h.treeSignals(json);
      const themeMod = require('../../src/styles/theme');
      const backgroundColor = A11Y.isDefault
        ? themeMod.colors.background
        : themeMod.resolveTheme({ ...A11Y.prefs, theme }).colors.background;
      const { html, stats } = h.treeToHtml(json, { theme, title: config.name, backgroundColor, fontScale: A11Y.fontScale, width: A11Y.width });
      Object.assign(result, {
        mounted: true, html, hash: hashHtml(html), pageHeightPx: stats.estimatedHeightPx,
        spinners: signals.spinners, textLength: signals.textLength, text: signals.text.slice(0, 200),
      });
    };
    const quiet = { log: console.log, info: console.info, warn: console.warn };
    console.log = () => {}; console.info = () => {}; console.warn = () => {};
    // A rejection nothing handles is recorded against this screen and state (stateEnvironment.js).
    const host = global.__PAPER_RENDER_HOST__;
    const rejections = [];
    const record = (reason) => rejections.push(String((reason && reason.message) || reason).split('\n')[0].slice(0, 200));
    const jestHandlers = host.listeners('unhandledRejection');
    host.removeAllListeners('unhandledRejection');
    host.on('unhandledRejection', record);
    let tree = null;
    try {
      // The persona's mid-workout store and the screens' own set-up are data, which a brand-new account has none of.
      // The Debug log's set-up is not data: it empties the harness's own noise.
      ENV.useAppStore.setState(h.personaStoreState(seed, empty ? h.dayZeroProfile({ coachingDeferred: false }) : (config.storeOverride || {})));
      if (theme === 'light') ENV.useAppStore.setState({ accessibility: { ...ENV.useAppStore.getState().accessibility, theme: 'light', appearance: 'light' } });
      if (seed.communityMe) await h.restoreCommunityMe(seed);
      if (config.prepare && (!empty || config.name === 'DebugLogScreen')) await config.prepare(seed);
      if (state.prepare) await state.prepare(seed);
      const Screen = require(`../../src/screens/${config.name}`).default;
      // As App.js does above every screen: the one toast and the one alert host, so a failure that is told to the
      // person by a toast or a dialog is in the picture.
      global.__PAPER_RENDER_REAL_TOAST__ = true;
      const extra = ENV.React.createElement(
        ENV.React.Fragment, {},
        config.tabBar ? h.buildTabBarElement(config.tabBar.index, config.tabBar.nested) : null,
        ENV.React.createElement(require('../../src/components/AppAlert').AppAlertHost),
      );
      const params = typeof config.params === 'function' ? await config.params(seed) : (config.params || {});
      const mounted = await h.mountScreen(Screen, {
        Screen, params, extra, routeName: config.route, onFirstCommit: state.firstCommit ? (t) => { tree = t; read(t); } : null,
      });
      tree = mounted.tree;
      if (!tree) throw new Error(`mount produced no tree${mounted.errors.length ? `: ${mounted.errors.join(' | ')}` : ''}`);
      if (!state.firstCommit) read(tree);
      result.renderErrors = mounted.errors.slice(0, 5).map((e) => e.slice(0, 300));
    } catch (e) {
      result.mounted = false;
      result.error = `${e && e.message}\n${String((e && e.stack) || '').split('\n').slice(1, 6).join('\n')}`;
    } finally {
      // Let whatever is still reading finish before the tree and then the stored state are taken away.
      try {
        await settle();
        if (tree) await ENV.TestRenderer.act(async () => { tree.unmount(); });
        await settle();
      } catch (_) { /* best-effort teardown */ }
      global.__PAPER_RENDER_NAV__ = undefined;
      global.__PAPER_RENDER_ROUTE__ = undefined;
      global.__PAPER_RENDER_REAL_TOAST__ = undefined;
      for (const cleanup of [state.cleanup, config.cleanup]) {
        if (!cleanup) continue;
        try { await cleanup(seed); } catch (e) { result.cleanupError = String(e && e.message); }
      }
      delete process.env.PAPER_RENDER_COMMUNITY;
      await settle();
      host.removeListener('unhandledRejection', record);
      jestHandlers.forEach((listener) => host.on('unhandledRejection', listener));
      if (rejections.length) result.unhandledRejections = [...new Set(rejections)];
      Object.assign(console, quiet);
    }
    return result;
  }

  let PLAN = null;

  test(`state coverage (${appearance}): seed both accounts`, async () => {
    h.fakeTimers();
    REPORT.a11y = { ...A11Y, set: 'states' };
    REPORT.kitStyles = h.loadKitStyles();
    const seed = await seedAccounts();
    REPORT.dataLayerNote = seed.dataLayer;
    // The last snapshot closed the database.
    await restore('full');
    PLAN = await h.buildScreenPlan(seed);
  }, 600000);

  test(`state coverage (${appearance}): after each state the full frame of HomeScreen is what it was`, async () => {
    const home = PLAN.plan.find((p) => p.name === 'HomeScreen');
    const full = states.find((s) => s.name === 'full');
    const before = await renderOne(home, full);
    expect(before.error).toBeNull();
    const after = {};
    const changed = [];
    for (const state of states) {
      const during = await renderOne(home, state);
      if (during.hash !== before.hash) changed.push(state.name);
      after[state.name] = (await renderOne(home, full)).hash;
    }
    expect(after).toEqual(Object.fromEntries(states.map((s) => [s.name, before.hash])));
    // Not vacuous: the states do reach the screen.
    expect(changed).toEqual(expect.arrayContaining(['empty', 'loading', 'offline']));
  }, 600000);

  test(`state coverage (${appearance}): every screen in every state`, async () => {
    const selected = PLAN.plan.filter((p) => !ONLY.length || ONLY.includes(p.name));
    expect(selected.length).toBeGreaterThan(0);
    fs.rmSync(outDir, { recursive: true, force: true });
    const htmlDir = path.join(WORK_DIR, 'html');
    fs.mkdirSync(htmlDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });
    const results = {};
    const failures = [];
    const started = process.hrtime.bigint();
    for (const config of selected) {
      results[config.name] = {};
      let fullHash = null;
      for (const state of states) {
        const { html, pageHeightPx, ...result } = await renderOne(config, state);
        if (state.name === 'full') fullHash = result.hash;
        else if (result.mounted && result.hash === fullHash) result.sameAs = 'full';
        results[config.name][state.name] = result;
        if (!result.mounted) failures.push(`${config.name} / ${state.name}: ${String(result.error).split('\n')[0]}`);
        if (result.mounted && !result.sameAs) {
          const label = `${config.n}-${config.name}--${state.name}`;
          const htmlPath = path.join(htmlDir, `${label}.html`);
          fs.writeFileSync(htmlPath, html, 'utf8');
          REPORT.screens.push({
            n: config.n, name: config.name, variant: state.name, group: config.group, stacks: config.stacks || [], route: config.route,
            htmlPath, pngHint: `${label}.png`, mounted: true, pageHeightPx,
          });
        }
      }
      const changed = Object.entries(results[config.name]).filter(([n, r]) => n !== 'full' && !r.sameAs).map(([n]) => n);
      process.stdout.write(`[states ${appearance}] ${config.n} ${config.name}: changed by ${changed.join(', ') || 'nothing'}\n`);
    }
    fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({
      appearance, partial: ONLY.length > 0, screens: selected.map((p) => p.name),
      seconds: Number((process.hrtime.bigint() - started) / 1000000000n), results,
    }, null, 1), 'utf8');
    process.stdout.write(`[states ${appearance}] ${selected.length} screens x ${states.length} states; ${REPORT.screens.length} frames; ${failures.length} failed to mount\n`);
    expect(failures).toEqual([]);
  }, 7200000);
}

module.exports = { register, hashHtml };
