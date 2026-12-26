/**
 * docsTruth.guard.test.js (F-033, F-042, F-358, F-392, F-393, F-394, F-395, F-396,
 * LOC-874 / LOC-855 piece 17)
 *
 * Pins that the written record and the dead-code clean-up stay true, at the
 * places where they went stale before:
 *   - CLAUDE.md's screen count is within a few of the real registered screens,
 *     and its tab sentence names the six registered tabs of the live shell;
 *   - CLAUDE.md says the Android widget IS wired (app.json carries it);
 *   - the documents that describe a retired design carry their banner;
 *   - the decision register carries the clarification entry;
 *   - the retired partner mirror helpers, the Login shim and the two
 *     never-sent notification categories do not come back;
 *   - the dormant billing screens say they are dormant;
 *   - nothing under src/ describes the deleted LoginScreen as if it still
 *     existed (F-033, F-395: the class the Login shim removal leaves behind).
 *
 * Not covered: any document that is not named here, and the full text of any
 * banner (only that the banner is present).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const exists = (...p) => fs.existsSync(path.join(ROOT, ...p));

describe('CLAUDE.md facts match the code (F-392, F-395)', () => {
  const claude = read('CLAUDE.md');
  const nav = read('src', 'navigation', 'RootNavigator.js');

  test('"about N registered screens" is within 5 of the screens RootNavigator registers', () => {
    // LOC-1026: shared routes are mounted by name, so count the expanded source.
    const expanded = require('../navigation/expandSharedScreens').expandSharedScreens(nav);
    const names = new Set([...expanded.matchAll(/<(?:Stack|Tab)\.Screen\s+name="(\w+)"/g)].map((m) => m[1]));
    const claimed = Number(/about (\d+) registered screens/.exec(claude)[1]);
    expect(Math.abs(claimed - names.size)).toBeLessThanOrEqual(5);
  });

  test('the tab sentence names the six registered tabs of the live shell', () => {
    // eslint-disable-next-line global-require
    const { getShellTabs } = require('../navigation/shellTabs');
    const { REDESIGN_ENABLED } = require('../lib/redesign');
    const titles = getShellTabs(REDESIGN_ENABLED).map((t) => t.title);
    expect(titles).toHaveLength(6);
    const sentence = /UI \(src\/screens:[\s\S]*?the full/.exec(claude)[0];
    for (const title of titles) expect(sentence).toContain(title);
  });

  test('the Android widget is wired in app.json and CLAUDE.md says so', () => {
    const app = JSON.parse(read('app.json'));
    const pluginNames = app.expo.plugins.map((p) => (Array.isArray(p) ? p[0] : p));
    expect(pluginNames).toContain('react-native-android-widget');
    expect(pluginNames).not.toContain('./plugins/withVolyumeWidget');
    expect(claude).toMatch(/Android widgets[^.]*are wired in app\.json/);
    expect(claude).not.toMatch(/the plugin exists but is not wired in app\.json; the iOS extension is parked, see liveActivity\.wiring\.test\.js\) \+/);
  });
});

describe('documents of a retired design carry their banner (F-392, F-393)', () => {
  test.each([
    ['docs/DESIGN_SYSTEM.md', /SUPERSEDED FOR VISUAL DESIGN/],
    ['docs/UI_FLOWS_LOCKED.md', /Partly stale/],
    ['docs/COMPLETE_TIER_SCOPE_LOCKED.md', /DORMANT BILLING DESIGN/],
    ['docs/SUBSCRIPTION_AND_PAYMENT_LOCKED.md', /DORMANT BILLING DESIGN/],
    ['docs/NOTIFICATIONS_LOCKED.md', /Banner added 2026-12-05/],
    ['docs/design-redesign-2026-09-14/README.md', /SUPERSEDED \(banner added 2026-12-05/],
    ['CURRENT-APP-MAP.md', /Tab model corrected 2026-12-05/],
    ['docs/app-rework-2026-10/TAB-INVENTORY.md', /Dated 3\.4\.0/],
    ['APPMAP.md', /SUPERSEDED/],
    ['ARCHITECTURE.md', /SUPERSEDED/],
    ['VOLYUME_DEEPMAP.md', /SUPERSEDED/],
    ['CURRENT-STATE-DOSSIER.md', /SUPERSEDED/],
  ])('%s', (file, banner) => {
    expect(read(...file.split('/'))).toMatch(banner);
  });

  test('the design system doc no longer contains the em dash example', () => {
    expect(read('docs', 'DESIGN_SYSTEM.md')).not.toContain('"Set not saved — try again"');
  });

  test('styling.md no longer cites the deleted designDirectionD guard as live', () => {
    expect(exists('src', '__tests__', 'designDirectionD.guard.test.js')).toBe(false);
    expect(read('docs', 'rules', 'styling.md')).not.toMatch(/Guarded by\s+`src\/__tests__\/designDirectionD/);
  });

  test('the decision register carries the F-394 clarification entry', () => {
    const reg = read('docs', 'ux-world-class-audit-2026-07-09', 'DECISIONS-2026-07-09.md');
    expect(reg).toContain('## Register clarifications (2026-12-05, LOC-874, F-394)');
    expect(reg).toContain('**D48 versus D53.**');
  });
});

describe('retired code does not come back (F-010, F-011, F-042, F-358, F-396)', () => {
  test('database.js has no partner mirror helpers; the partner tables stay in the wipe lists', () => {
    const db = read('src', 'lib', 'database.js');
    expect(db).not.toMatch(/export (async )?function \w*(Partner|Partnership|PairShared|PairWeek)\w*/);
    expect(db).toContain("'partner_cheers'");
    expect(db).toContain('PARTNER_LOCAL_WIPE_TABLES');
  });

  test('the Login route and its shim are gone', () => {
    expect(exists('src', 'screens', 'LoginScreen.js')).toBe(false);
    expect(read('src', 'navigation', 'RootNavigator.js')).not.toMatch(/name="Login"/);
  });

  test('the unused email and password fields component is gone, and nothing in src names it', () => {
    expect(exists('src', 'components', 'auth', 'EmailPasswordFields.js')).toBe(false);
    const walkSrc = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) return walkSrc(rel);
      return /\.js$/.test(e.name) ? [rel] : [];
    });
    const naming = walkSrc('src').filter(f => f !== 'src/__tests__/docsTruth.guard.test.js' && /EmailPasswordFields/.test(read(...f.split('/'))));
    expect(naming).toEqual([]);
  });

  test('the legacy /partner link still opens Community (old share messages), without a code', () => {
    expect(read('src', 'navigation', 'RootNavigator.js')).toMatch(/const LEGACY_PARTNER_PATH = /);
  });

  test('the two notification categories nothing sent are not in the enum', () => {
    const cats = read('src', 'lib', 'notifications', 'categories.js');
    expect(cats).not.toMatch(/^\s+SUBSCRIPTION_EXPIRING: '/m);
    expect(cats).not.toMatch(/^\s+COACH_TRIAL_ENDING: '/m);
  });

  test.each([
    'src/screens/ProUpgradeScreen.js',
    'src/screens/SubscriptionScreen.js',
    'src/screens/SubscriptionPolicyScreen.js',
    'src/screens/CascadeGateScreen.js',
  ])('%s is deleted on the founder\'s instruction, 26 Dec 2026, and is not registered', (file) => {
    expect(fs.existsSync(path.join(ROOT, ...file.split('/')))).toBe(false);
    const screen = path.basename(file, '.js');
    expect(read('src', 'navigation', 'RootNavigator.js')).not.toMatch(new RegExp(`lazyScreen\\(\\(\\) => require\\('\\.\\./screens/${screen}'\\)`));
  });
});

describe('no prose describes the deleted LoginScreen as live (F-033, F-395, F-396)', () => {
  // The Sentry log keys keep their `LoginScreen.*` names on purpose (history
  // stays continuous), and AuthSheet.js documents that. These three files pin
  // the removal itself. Anything else naming LoginScreen is stale prose.
  const ALLOWED_FILES = new Set([
    'src/components/auth/AuthSheet.js',
    'src/__tests__/docsTruth.guard.test.js',
    'src/__tests__/campaign5.firstUse.test.js',
    'src/screens/__tests__/WelcomeSignInSheet.test.js',
  ]);
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return walk(rel);
    return /\.js$/.test(e.name) ? [rel] : [];
  });

  test('only the log keys and the guards that pin the removal still name it', () => {
    const offenders = [];
    for (const file of walk('src')) {
      if (ALLOWED_FILES.has(file)) continue;
      const lines = read(...file.split('/')).split('\n');
      lines.forEach((line, i) => {
        // The documented exception is a quoted Sentry log key: `LoginScreen.` straight after a quote
        // (or its regex-escaped form `LoginScreen\.` inside a quoted pattern). A dotted name in prose,
        // such as `LoginScreen.handleOAuth` or `LoginScreen.js`, is stale and stays flagged.
        const rest = line.replace(/['"]LoginScreen\\?\.\w+/g, '');
        if (/LoginScreen/.test(rest)) offenders.push(`${file}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
