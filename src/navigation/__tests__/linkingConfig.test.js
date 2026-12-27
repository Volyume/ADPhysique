/**
 * Deep-link routing — the navigator's REAL linking config, resolved through
 * the same `getStateFromPath` the navigator installs.
 *
 * What this pins: every URL the app itself mints or hands to the OS resolves
 * to a registered route in the right tab, with the params that route reads.
 * The config is read out of RootNavigator.js rather than restated here, so a
 * path deleted or renamed in the navigator fails this suite instead of
 * quietly passing against a copy.
 *
 * Why it exists: route-graph certification 2026-09-05.
 *   A2 — the retired Partners feature minted volyume://partner/<CODE> and
 *        https://volyume.app/partner/<CODE>, app.json carries the autoVerify
 *        intent filter for /partner, and the old PartnerScreen read
 *        route.params.code — but no path in the config matched, so the whole
 *        invite path was unwired and the code had to be typed by hand.
 *   A3 — the Android foreground-service notification hands
 *        volyume://active-workout to the OS
 *        (lib/notifications/activeWorkout.js:152) and nothing matched it.
 *
 * Params are asserted, not just route names: A2's sibling failure (audit
 * 2026-07-01) was a path whose param was named `:id` while the screen read
 * `planId`, which routes perfectly and dead-ends on a blank screen.
 *
 * REWRITTEN under D232 (LOC-742 Step 3, docs/ux-world-class-audit-2026-07-09/
 * DECISIONS-2026-07-09.md): the config is read out of RootNavigator.js for BOTH
 * shells of the one redesign flag (the source spreads a Progress-tab entry in
 * and the Coach `progress` entry out when the flag is on). Flag off is exactly
 * what these tests pinned before (D231); the flag-on describe at the end pins
 * `volyume://progress` on the Progress tab and that every other link is
 * unchanged.
 *
 * AMENDED 2026-10-22 (D231, app layout rework, batch 4): the Progress tab is
 * gone, so `volyume://progress` opens the Coach tab root (the You screen, where
 * Your progress and Looking back live), and the legacy partner link opens the
 * Community tab with no code (batch 5 retired the "Partner invites have moved"
 * notice, the only reader of the code).
 *
 * AMENDED 2026-09-06 (social-discovery blueprint sections 1 and 8):
 *   - The partner invite path now lands on Community with the code in hand,
 *     so an old share message opens the "Partner invites have moved" card
 *     instead of a screen that no longer has a home. React Navigation 6
 *     allows one path per screen and Community already owns `community`, so
 *     the remap is a rewrite in front of the resolver
 *     (`rewriteLegacyCommunityPath`) rather than a second config entry. The
 *     rewrite is READ OUT OF RootNavigator.js and evaluated here, the same
 *     way the config below is, so a change to it fails this suite rather
 *     than quietly passing against a copy.
 *   - The three Community share pages (`u`, `p`, `s`) carry their argument
 *     as a QUERY, because the site is static GitHub Pages with no path
 *     rewriting.
 */
const fs = require('fs');
const path = require('path');

const { safeGetStateFromPath } = require('../safeGetStateFromPath');

const extractPathFromURL = require(
  '@react-navigation/native/lib/commonjs/extractPathFromURL',
).default;

const ROOT_NAVIGATOR = path.join(__dirname, '..', 'RootNavigator.js');
const source = fs.readFileSync(ROOT_NAVIGATOR, 'utf8');

/**
 * Strip line comments outside string literals, so a `{` written inside an
 * explanatory comment cannot throw the brace count off.
 */
function stripLineComments(src) {
  return src.split('\n').map((line) => {
    let quote = null;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (quote) {
        if (c === '\\') { i += 1; continue; }
        if (c === quote) quote = null;
        continue;
      }
      if (c === '\'' || c === '"' || c === '`') { quote = c; continue; }
      if (c === '/' && line[i + 1] === '/') return line.slice(0, i);
    }
    return line;
  }).join('\n');
}

/**
 * Extract the `config: { ... }` object literal from the `linking` constant,
 * evaluated for one value of the redesign flag (D232: the literal spreads
 * entries on `REDESIGN_ENABLED`).
 */
// eslint-disable-next-line no-unused-vars -- read by name inside the eval below
function readLinkingConfig(src, REDESIGN_ENABLED = false, GYM_CHALLENGES_ENABLED = true) {
  const clean = stripLineComments(src);
  const start = clean.indexOf('const linking = {');
  if (start < 0) throw new Error('linking constant not found in RootNavigator.js');
  const configAt = clean.indexOf('config: {', start);
  if (configAt < 0) throw new Error('linking.config not found in RootNavigator.js');
  const open = clean.indexOf('{', configAt);
  let depth = 0;
  let quote = null;
  for (let i = open; i < clean.length; i += 1) {
    const c = clean[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '\'' || c === '"' || c === '`') { quote = c; continue; }
    if (c === '{') depth += 1;
    if (c === '}') {
      depth -= 1;
      // eslint-disable-next-line no-eval
      if (depth === 0) return eval(`(${clean.slice(open, i + 1)})`);
    }
  }
  throw new Error('linking.config braces never closed');
}

/** Extract one named top-level function declaration's source text. */
function readFunctionSource(src, name) {
  const clean = stripLineComments(src);
  const at = clean.indexOf(`function ${name}(`);
  if (at < 0) throw new Error(`${name} not found in RootNavigator.js`);
  const open = clean.indexOf('{', at);
  let depth = 0;
  let quote = null;
  for (let i = open; i < clean.length; i += 1) {
    const c = clean[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '\'' || c === '"' || c === '`') { quote = c; continue; }
    if (c === '{') depth += 1;
    if (c === '}') {
      depth -= 1;
      if (depth === 0) return clean.slice(at, i + 1);
    }
  }
  throw new Error(`${name} braces never closed`);
}

const config = readLinkingConfig(source, false);
const configOn = readLinkingConfig(source, true);
// The legacy-path rewrite the navigator installs in front of the resolver,
// evaluated together with the regex constant it closes over (declared
// immediately above it in the source) so the pair runs exactly as written.
// eslint-disable-next-line no-eval
const rewriteLegacyCommunityPath = eval(`(() => {
  ${source.match(/^const LEGACY_PARTNER_PATH = .*$/m)[0]}
  ${readFunctionSource(source, 'rewriteLegacyCommunityPath')}
  return rewriteLegacyCommunityPath;
})()`);
const PREFIXES = ['volyume://', 'https://volyume.app'];

/** The exact pair the navigator uses: prefix extraction, then its resolver. */
function routeFor(url, cfg = config) {
  const p = extractPathFromURL(PREFIXES, url);
  if (p === undefined) return undefined;
  const state = safeGetStateFromPath(rewriteLegacyCommunityPath(p), cfg);
  // Walk to the deepest route: [MainTabs-level tab] → [stack screen].
  let route = state?.routes?.[0];
  const tab = route?.name;
  while (route?.state?.routes?.length) route = route.state.routes[route.state.routes.length - 1];
  return route ? { tab, name: route.name, params: route.params } : undefined;
}

describe('linking config — legacy partner invite links now open Community', () => {
  test.each([
    'volyume://partner/ABCD12',
    'https://volyume.app/partner/ABCD12',
  ])('%s opens Community in the Community tab, and carries no code', (url) => {
    // RE-POINTED (D231, batch 4): the code is no longer handed over (the Hub's
    // "Partner invites have moved" notice, its only reader, is retired).
    const route = routeFor(url);
    expect(route).toMatchObject({ tab: 'CommunityTab', name: 'Community' });
    expect(route.params?.legacyPartnerCode).toBeUndefined();
  });

  test('a real server-issued code still resolves, to Community, without being carried', () => {
    // Codes were uppercase hex, 8 characters or more. Partners itself retired on
    // 2026-09-06 (SD-03), so nothing parses the code any more, but links
    // already out in share messages must still resolve.
    const route = routeFor('volyume://partner/9F3A1C7B');

    expect(route).toMatchObject({ tab: 'CommunityTab', name: 'Community' });
    expect(route.params?.legacyPartnerCode).toBeUndefined();
  });

  test('a bare partner link still resolves, to Community with no code', () => {
    expect(routeFor('volyume://partner')).toMatchObject({
      tab: 'CommunityTab',
      name: 'Community',
    });
  });

  test('the Partner route is no longer a deep-link destination', () => {
    // Retired outright on 2026-09-06 (SD-03): the screen and its
    // registration are gone, so there is nothing left to link to.
    expect(config.screens.ProfileTab.screens.Partner).toBeUndefined();
    expect(source).not.toMatch(/<Stack\.Screen name="Partner"/);
  });
});

describe('linking config — Community share links (blueprint section 8)', () => {
  test('volyume://community opens the hub', () => {
    expect(routeFor('volyume://community')).toMatchObject({
      tab: 'CommunityTab',
      name: 'Community',
    });
  });

  test.each([
    ['https://volyume.app/u/?h=rowan_lifts', 'CommunityProfile', { h: 'rowan_lifts' }],
    ['https://volyume.app/s/?id=post-1', 'CommunityPost', { id: 'post-1' }],
  ])('%s opens %s with its query param', (url, name, params) => {
    expect(routeFor(url)).toMatchObject({ tab: 'CommunityTab', name, params });
  });

  test('the app-scheme forms resolve the same way', () => {
    expect(routeFor('volyume://u/?h=priya')).toMatchObject({
      name: 'CommunityProfile',
      params: { h: 'priya' },
    });
  });
});

describe('linking config — active workout notification (A3)', () => {
  // The foreground-service notification survives a force-close, so this can
  // arrive on a cold start with no session in memory. It maps to Today, which
  // rehydrates the session (HomeScreen restoreActiveWorkout) and shows the
  // "Continue active workout" card — not to ActiveWorkout, which would mount
  // with nothing to show.
  test('volyume://active-workout opens the Today tab root', () => {
    expect(routeFor('volyume://active-workout')).toMatchObject({
      tab: 'HomeTab',
      name: 'Home',
    });
  });
});

describe('linking config — existing paths still resolve', () => {
  test.each([
    ['volyume://workout/start', 'HomeTab', 'BuildWorkout'],
    ['volyume://diary/2026-09-02', 'DiaryTab', 'Diary'],
    ['volyume://routine/plan-7', 'PlansTab', 'PlanDetail'],
    // D231 (batch 4): the Progress tab is gone; the link opens the Coach tab root.
    ['volyume://progress', 'ProfileTab', 'You'],
    ['volyume://coach', 'ProfileTab', 'CoachOutput'],
    ['volyume://checkin', 'ProfileTab', 'WeeklyCheckIn'],
  ])('%s → %s / %s', (url, tab, name) => {
    expect(routeFor(url)).toMatchObject({ tab, name });
  });

  test('the plan deep link still names the param PlanDetailScreen reads', () => {
    expect(routeFor('volyume://routine/plan-7').params).toEqual({ planId: 'plan-7' });
  });

  test('an unowned host is still rejected', () => {
    expect(routeFor('https://evil.example/partner/9F3A1C7B')).toBeUndefined();
  });

  // Vacuity guard: a parse that silently stopped matching would let every
  // assertion above run against an empty config and fail loudly rather than
  // pass — but an over-permissive parse (e.g. one that returned `{}`) is
  // caught here, at the source.
  test('the config was actually parsed out of RootNavigator.js', () => {
    expect(Object.keys(config.screens).sort())
      .toEqual(['CommunityTab', 'DiaryTab', 'HomeTab', 'PlansTab', 'ProfileTab']);
    expect(config.screens.ProfileTab.screens.You).toBe('progress');
    expect(config.screens.HomeTab.screens.Home).toBe('active-workout');
    expect(config.screens.CommunityTab.screens.Community).toBe('community');
  });

  // Same vacuity guard, for the rewrite: an extraction that stopped matching
  // would leave every legacy-link assertion above running against an
  // identity function.
  test('the legacy rewrite was actually read out of RootNavigator.js', () => {
    expect(rewriteLegacyCommunityPath('partner/ABCD12')).toBe('community');
    expect(rewriteLegacyCommunityPath('diary/2026-09-02')).toBe('diary/2026-09-02');
  });
});

// ─── APPENDED 2026-09-06 (product review, item 23) ──────────────────────
//
// The "Open in Volyume" button on the three static share pages hands the OS
// exactly the string `src/lib/community/links.js` builds. That exact form
// (`volyume://p/?id=`, with the slash before the query) was never resolved
// through the real config, and the pages were emitting `volyume://p?id=`.
// The URLs here are BUILT BY links.js rather than typed out, so the app
// form and the route it must reach can never drift apart again.
describe('linking config — the exact app-scheme forms links.js builds', () => {
  const {
    appProfileUrl, appStoryUrl,
  } = require('../../lib/community/links');

  test.each([
    [appProfileUrl('rowan_lifts'), 'CommunityProfile', { h: 'rowan_lifts' }],
    [appStoryUrl('post-1'), 'CommunityPost', { id: 'post-1' }],
  ])('%s resolves to %s with its param', (url, name, params) => {
    expect(url).toContain('/?');
    expect(routeFor(url)).toMatchObject({ tab: 'CommunityTab', name, params });
  });
});

// ─── APPENDED 2026-09-06 (discovery blueprint, messaging lane) ───────────
//
// The message push hands the OS `volyume://m/?id=<conversation>` (discovery
// blueprint `docs/social-discovery-2026-09-06/70-DISCOVERY-BLUEPRINT.md`
// section 10, "Deep link `m` (`volyume://m/?id=`) for the conversation push
// tap"). It takes the same query shape as the three share pages above,
// because the site is static and the app form must match what the push
// mints. The param must arrive as `id`: that is what
// CommunityConversationScreen reads to resolve the thread, and a link that
// routes with the wrong param name opens an empty conversation.
describe('linking config — the conversation deep link (discovery section 10)', () => {
  test.each([
    'volyume://m/?id=conv-1',
    'https://volyume.app/m/?id=conv-1',
  ])('%s opens the conversation in the Community tab', (url) => {
    expect(routeFor(url)).toMatchObject({
      tab: 'CommunityTab',
      name: 'CommunityConversation',
      params: { id: 'conv-1' },
    });
  });

  test('the query form without the slash resolves the same way', () => {
    expect(routeFor('volyume://m?id=conv-1')).toMatchObject({
      name: 'CommunityConversation',
      params: { id: 'conv-1' },
    });
  });

  test('the path was actually read out of RootNavigator.js', () => {
    expect(config.screens.CommunityTab.screens.CommunityConversation).toBe('m');
  });
});

describe('linking config — gym challenge links while hidden for launch', () => {
  const hidden = readLinkingConfig(source, false, false);

  test('the switch is off in the shipped build', () => {
    expect(require('../../lib/challenges/enabled').GYM_CHALLENGES_ENABLED).toBe(false);
  });

  test.each([
    'volyume://c/volt-nov',
    'https://volyume.app/c/volt-nov',
  ])('%s reaches no challenge screen', (url) => {
    expect(JSON.stringify(hidden)).not.toMatch(/ChallengeJoin|c\/:code/);
    expect(routeFor(url, hidden)?.name).not.toBe('ChallengeJoin');
    // The navigator hands back no state at all, so the app opens where it normally would.
    expect(source).toMatch(/if \(challengeCode && !GYM_CHALLENGES_ENABLED\) return undefined;/);
  });
});

describe('linking config — gym challenge links (gym challenge SPEC section 2)', () => {
  test.each([
    'volyume://c/volt-nov',
    'https://volyume.app/c/volt-nov',
  ])('%s opens the join screen in the Community tab with the code', (url) => {
    expect(routeFor(url)).toEqual({
      tab: 'CommunityTab',
      name: 'ChallengeJoin',
      params: { code: 'volt-nov' },
    });
  });

  test('the path is stashed as a pending code before resolving', () => {
    // The stash still runs first, before the path is resolved (F-036 then holds any other link, never a challenge one).
    expect(source).toMatch(/const challengeCode = stashChallengePath\(path\);\s*\n\s*const state = safeGetStateFromPath/);
    expect(source).toMatch(/const CHALLENGE_PATH = /);
  });

  // The stash function the navigator installs, evaluated with the two regex
  // constants it closes over (declared immediately above it in the source) and
  // a recording stand-in for the pending store, so it runs exactly as written.
  describe('stashChallengePath parses the path form and the query form', () => {
    const stashed = [];
    // eslint-disable-next-line no-eval
    const stashChallengePath = eval(`((setPendingChallenge) => {
      ${source.match(/^const CHALLENGE_PATH = .*$/m)[0]}
      ${source.match(/^const CHALLENGE_QUERY_PATH = .*$/m)[0]}
      ${readFunctionSource(source, 'stashChallengePath')}
      return stashChallengePath;
    })`)((code) => { stashed.push(code); return Promise.resolve(true); });

    beforeEach(() => { stashed.length = 0; });

    test.each([
      ['/c/volt-nov-3f9a1c2e'],
      ['c/volt-nov-3f9a1c2e'],
      ['c/volt-nov-3f9a1c2e/'],
      ['c/volt-nov-3f9a1c2e?utm_source=poster'],
      ['/c/?code=volt-nov-3f9a1c2e'],
      ['c/?code=volt-nov-3f9a1c2e'],
      ['c?code=volt-nov-3f9a1c2e'],
      ['c/?utm_source=poster&code=volt-nov-3f9a1c2e'],
      ['c/?code=volt-nov-3f9a1c2e&utm_source=poster'],
      ['c/?code=volt%2Dnov%2D3f9a1c2e'],
    ])('%s stashes volt-nov-3f9a1c2e', (p) => {
      expect(stashChallengePath(p)).toBe('volt-nov-3f9a1c2e');
      expect(stashed).toEqual(['volt-nov-3f9a1c2e']);
    });

    test('the URLs the website and the poster hand to the OS reach it through the real prefix extraction', () => {
      for (const url of [
        'https://volyume.app/c/?code=volt-nov-3f9a1c2e',
        'https://volyume.app/c/volt-nov-3f9a1c2e',
        'volyume://c/?code=volt-nov-3f9a1c2e',
      ]) {
        stashed.length = 0;
        stashChallengePath(extractPathFromURL(PREFIXES, url));
        expect(stashed).toEqual(['volt-nov-3f9a1c2e']);
      }
    });

    test.each([
      ['c/?code='],
      ['c/?other=1'],
      ['c/'],
      ['c'],
      ['community?code=volt-nov-3f9a1c2e'],
      ['workout/start'],
      ['/c/?x=1#code=volt-nov-3f9a1c2e'],
    ])('%s stashes nothing', (p) => {
      expect(stashChallengePath(p)).toBeNull();
      expect(stashed).toEqual([]);
    });

    test('a non-string path is ignored', () => {
      expect(stashChallengePath(undefined)).toBeNull();
      expect(stashed).toEqual([]);
    });
  });

  test('the Android intent filter and the Apple association carry /c/', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'app.json'), 'utf8'));
    const filters = appJson.expo.android.intentFilters;
    const prefixes = filters.flatMap((f) => f.data.map((d) => d.pathPrefix));
    expect(prefixes).toContain('/c/');
    const c = filters.find((f) => f.data.some((d) => d.pathPrefix === '/c/'));
    expect(c.autoVerify).toBe(true);
    expect(c.data[0]).toMatchObject({ scheme: 'https', host: 'volyume.app' });
    const aasa = JSON.parse(fs.readFileSync(
      path.join(__dirname, '..', '..', '..', 'public', '.well-known', 'apple-app-site-association'), 'utf8'));
    expect(aasa.applinks.details[0].paths).toContain('/c/*');
  });
});

describe('linking config, the redesign shell (D232, flag on)', () => {
  test('volyume://progress opens the Progress tab root, not Coach', () => {
    expect(routeFor('volyume://progress', configOn)).toMatchObject({ tab: 'ProgressTab', name: 'Progress' });
    expect(configOn.screens.ProgressTab.screens.Progress).toBe('progress');
    expect(configOn.screens.ProfileTab.screens.You).toBeUndefined();
  });

  test.each([
    ['volyume://workout/start', 'HomeTab', 'BuildWorkout'],
    ['volyume://diary/2026-09-02', 'DiaryTab', 'Diary'],
    ['volyume://routine/plan-7', 'PlansTab', 'PlanDetail'],
    ['volyume://coach', 'ProfileTab', 'CoachOutput'],
    ['volyume://checkin', 'ProfileTab', 'WeeklyCheckIn'],
    ['volyume://community', 'CommunityTab', 'Community'],
    ['https://volyume.app/partner/ABCD12', 'CommunityTab', 'Community'],
  ])('%s still resolves to %s / %s', (url, tab, name) => {
    expect(routeFor(url, configOn)).toMatchObject({ tab, name });
  });

  test('the two configs differ only by the progress entry (nothing else moved)', () => {
    const strip = (c) => {
      const copy = JSON.parse(JSON.stringify(c));
      delete copy.screens.ProgressTab;
      delete copy.screens.ProfileTab.screens.You;
      return copy;
    };
    expect(strip(configOn)).toEqual(strip(config));
  });
});

describe('linking config - a link opened from cold has the tab root under it', () => {
  test.each([
    ['volyume://routine/plan-7', 'Plans', 'PlanDetail'],
    ['volyume://coach', 'You', 'CoachOutput'],
    ['volyume://checkin', 'You', 'WeeklyCheckIn'],
    ['https://volyume.app/u/?h=priya', 'Community', 'CommunityProfile'],
    ['volyume://m/?id=conv-1', 'Community', 'CommunityConversation'],
    ['volyume://c/volt-nov', 'Community', 'ChallengeJoin'],
    ['volyume://workout/start', 'Home', 'BuildWorkout'],
  ])('%s is [%s, %s]', (url, root, target) => {
    const p = extractPathFromURL(PREFIXES, url);
    for (const cfg of [config, configOn]) {
      const state = safeGetStateFromPath(rewriteLegacyCommunityPath(p), cfg);
      expect(state.routes[0].state.routes.map((r) => r.name)).toEqual([root, target]);
    }
  });
});
