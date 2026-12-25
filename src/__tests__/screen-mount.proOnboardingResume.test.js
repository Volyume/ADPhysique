/**
 * Screen mount harness: "ProOnboarding resumes past Step 1 after the consent detour".
 *
 * One group of the former single src/__tests__/screen-mount.test.js, split
 * out (LOC-397, roadmap P0-2) so each group runs in its own Jest module
 * registry and in parallel, and a failure in one group cannot empty the
 * screens of the next. The shared mocks, store reset and mount helpers are
 * src/__tests__/screenMountHarness.js; its header says what this harness
 * catches and what it does not. The screens this group mounts are loaded
 * below at module scope, outside the per-test budget
 * (src/__tests__/mountGuards.js says why). The tests are moved verbatim.
 */
const {
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ProOnboardingScreen']);

// ─── ProOnboarding resume after the Article 9 consent gate ───────────────────
//
// Regression: creating an account manually looped. The Article 9 consent
// gate unmounts the onboarding stack right after sign-up, wiping the
// screen's local `step` state. On remount the recovery effect used to be
// blocked by `if (userProfile) return`, but the sign-up sync hydrates a
// profile, so it stranded the user on Step 1 (Create your account). The
// persisted store flag proOnboardingAccountCreated drives the resume now.


describe('ProOnboarding resumes past Step 1 after the consent detour', () => {
  function collectText(node, out = []) {
    if (node == null) return out;
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out; }
    if (Array.isArray(node)) { node.forEach(n => collectText(n, out)); return out; }
    if (node.children) collectText(node.children, out);
    return out;
  }

  test('a created account with a hydrated profile still advances to Step 2', async () => {
    useAppStore.setState({
      user: { id: 'u-cloud', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u-cloud' } },
      tier: 'pro',
      firstRunComplete: false,
      healthConsent: true,
      healthConsentChecked: true,
      proOnboardingAccountCreated: true,
      // A hydrated profile is exactly what used to (wrongly) block the resume.
      userProfile: { tier: 'pro' },
    });
    const Screen = require('../screens/ProOnboardingScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      const text = collectText(tree.toJSON()).join('');
      expect(text).not.toMatch(/Create account and continue/i);
      // RA-3 (Review A, D96): the internal step is still 2, but the visible
      // counter no longer counts the finished sign-in leg, so the first
      // rendered wizard screen reads "Step 1 of 6" (CC28 added the optional Injuries and limitations step). Same meaning
      // as the old "Step 2 of" pin: the user is past the account step.
      // RE-ANCHORED (LOC-870, F-035): the step line is the count only; the step's
      // name was a second copy of the title ("Set your starting baseline") and is
      // gone from the visible line. The pin is the resume step, which is unchanged.
      // RE-PINNED (emulator pass, 2026-12-23): the total was 6 here only because no age is typed yet in this mount,
      // and an unread age was counted as under 18. On a phone that made the count grow from 6 to 7 as an adult typed
      // their age. Until an age is typed the header now shows the adult count, 7. The resume step (1) is the same.
      // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): the total is 5
      // at any age (body fat and Community left the run). The resume step (1) is the same.
      expect(text).toMatch(/Step\s*1\s*of\s*5/i);
      expect(text).not.toMatch(/Step\s*1\s*of\s*5\s*[-·]\s*Baseline/i);
    } finally {
      unmountTree(tree);
    }
  });

  test('a local user with no created account still sees Step 1', async () => {
    useAppStore.setState({
      user: { id: 'u-local', isLocal: true },
      session: null,
      tier: 'pro',
      firstRunComplete: false,
      healthConsent: null,
      healthConsentChecked: false,
      proOnboardingAccountCreated: false,
      userProfile: null,
    });
    const Screen = require('../screens/ProOnboardingScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      const text = collectText(tree.toJSON()).join('');
      expect(text).toMatch(/Step\s*1\s*of/i);
    } finally {
      unmountTree(tree);
    }
  });
});
