/**
 * F-036 (LOC-1027): the navigator holds a tapped notification or an opened link
 * that the app cannot show yet, and replays it when it can. Source-level, like
 * the other rootNavigator guards (RootNavigator is far too large to mount for
 * one rule); the hold's own behaviour is driven in
 * src/lib/notifications/__tests__/pendingTarget.test.js.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');
const tapEffect = SRC.slice(SRC.indexOf('function onTap(response)'), SRC.indexOf('const disposeListeners = installNotificationListeners'));

describe('a tapped notification', () => {
  test('is no longer retried 20 times and dropped', () => {
    expect(tapEffect).not.toMatch(/attempts < 20/);
    expect(tapEffect).not.toMatch(/setTimeout/);
  });

  // RE-POINTED (LOC-1095 combine): a ready tap opens after LOC-1024's Community reset to Feed resolves (F-342); the
  // open-or-hold decision is still made at the tap.
  test('opens at once when the app is ready, and is held when it is not', () => {
    expect(tapEffect).toMatch(/if \(appReadyForTargetsRef\.current && navigationRef\.isReady\(\)\) ready\.then\(\(\) => openTarget\(target\)\);\s*else holdTapTarget\(target\);/);
  });
});

describe('readiness', () => {
  test('ready means signed in, first run complete, Article 9 consent granted and the navigator mounted', () => {
    expect(SRC).toMatch(/const appReadyForTargets = !!user && !!firstRunComplete && healthConsent === true && navContainerReady;/);
    expect(SRC).toMatch(/onReady=\{\(\) => \{\s*setNavContainerReady\(true\);/);
  });

  test('the replay runs only when ready, takes the hold once, and does not push a screen already showing', () => {
    const effect = SRC.slice(SRC.indexOf('setLinksReady(appReadyForTargets);'));
    const body = effect.slice(0, effect.indexOf('}, [appReadyForTargets, user?.id]);'));
    expect(body).toMatch(/if \(!appReadyForTargets\) return;\s*const held = takeHeld\(Date.now\(\), user\?\.id\);/);
    expect(body).toMatch(/isAlreadyShowing\(target,/);
    expect(body).toMatch(/openTarget\(target\);/);
  });

  test('the consent gate is not touched: nothing opens ahead of it', () => {
    // healthConsent === true is part of the one readiness test the replay waits on.
    const idx = SRC.indexOf('const appReadyForTargets');
    expect(SRC.slice(idx, idx + 160)).toMatch(/healthConsent === true/);
  });
});

describe('an opened link', () => {
  test('is held while the app cannot show it, except a challenge link which keeps its own hold', () => {
    expect(SRC).toMatch(/const challengeCode = stashChallengePath\(path\);/);
    expect(SRC).toMatch(/if \(state && !challengeCode && !areLinksReady\(\)\) holdLinkPath\(rewriteLegacyCommunityPath\(path\)\);/);
  });

  test('is replayed through the same resolver that bounds and validates it', () => {
    expect(SRC).toMatch(/targetFromLinkState\(safeGetStateFromPath\(held\.path, linking\.config\)\)/);
  });
});

describe('the same class: no deferred open retries on a timer and gives up', () => {
  test('the challenge join and the password-recovery open wait for the navigator instead of 20 x 150 ms', () => {
    expect(SRC).not.toMatch(/attempts < 20/);
    expect(SRC).not.toMatch(/setTimeout\(\(\) => (?:go|tryOpen|tryNavigate)\(attempts/);
    expect(SRC).toMatch(/if \(!recoveryReady \|\| !navContainerReady\) return undefined;/);
    expect(SRC).toMatch(/\}, \[challengeReady, challengePending, navContainerReady\]\);/);
  });

  test('the challenge code is taken only after the navigator is known to be ready, so a not-yet-mounted navigator cannot lose it', () => {
    const effect = SRC.slice(SRC.indexOf('if (!challengeReady || !challengePending || !navContainerReady) return;'));
    const body = effect.slice(0, effect.indexOf('}, [challengeReady, challengePending, navContainerReady]);'));
    expect(body.indexOf('navigationRef.isReady()')).toBeGreaterThan(-1);
    expect(body.indexOf('navigationRef.isReady()')).toBeLessThan(body.indexOf('takePendingChallenge()'));
  });

  test('the navigator tells the hold who is signed in, so one person\'s tap is not replayed for the next', () => {
    expect(SRC).toMatch(/useEffect\(\(\) => \{ noteSignedInUser\(user\?\.id\); \}, \[user\?\.id\]\);/);
  });
});
