/**
 * CP-10 stage 2 (docs/ux-world-class-audit-2026-07-09/
 * CP-10-restart-free-theming-plan.md, "Stage 2 -- Root chrome") -- risk
 * register #7: "resolvedTheme and colour must migrate together, not colour
 * alone. If Stage 2 (root chrome) lags behind colour going live in screens,
 * the status bar/native nav chrome could show the old scheme while card
 * backgrounds show the new one." This suite proves the fix: App.js's
 * StatusBar props, RootNavigator.js's NavigationContainer theme (via
 * src/navigation/navTheme.js), and a Stage-1-migrated primitive (Card, see
 * the "Lay the live theming foundation" commit) all read the SAME useTheme()
 * snapshot, so a single theme-preference write updates all three inside one
 * React commit -- no torn state, no staggered chrome.
 *
 * WHY A HARNESS, NOT App.js/RootNavigator.js DIRECTLY: neither module is
 * mountable in this jest config. App.js is never imported by any existing
 * test (confirmed: no test in the repo imports it); RootNavigator.js
 * (confirmed directly, and documented in
 * src/__tests__/appLockGateRouting.guard.test.js's header comment) throws
 * at require-time because @react-navigation/bottom-tabs pulls in a native
 * module this config does not mock. Rendering the real `expo-status-bar`
 * StatusBar component hits the same wall (its Android implementation calls
 * `useColorScheme` from `react-native`, which this project's RN mock does
 * not provide). None of that is theming-specific -- it is the pre-existing,
 * documented state of this test environment.
 *
 * So this harness renders the exact PROP VALUE App.js's <StatusBar>
 * receives (`t.resolvedTheme`-derived `style`) into a plain, always-mountable
 * View instead of the real native component, next to the REAL
 * src/navigation/navTheme.js derivation (useNavTheme -- no react-navigation
 * import, genuinely mountable, see that file's header comment) and a REAL
 * Stage-1 primitive (Card). All three are driven by the same useTheme() call
 * inside one component, exactly as App.js/RootNavigator.js wire it. What
 * this proves: the shared hook mechanism that makes "no torn state"
 * possible. What it does NOT prove: that `expo-status-bar`'s native module
 * itself repaints the OS status bar on a physical device -- that is the
 * on-device manual check this task's test plan calls for.
 *
 * NOTE (2026-07-10, edge-to-edge StatusBar fix): App.js's <StatusBar> no
 * longer passes `backgroundColor` -- under Android edge-to-edge (enforced in
 * this app, targetSdk 35) it is a documented no-op that only logs a dev
 * warning (node_modules/expo-status-bar/src/StatusBar.android.tsx). The
 * probe below was updated to drop the matching prop/assertions so it keeps
 * mirroring App.js's real JSX exactly; the Card and navTheme
 * backgroundColor-sync assertions are untouched -- they pin a different,
 * still-live prop path -- so the "no torn state across chrome consumers"
 * guarantee this suite exists to prove is unweakened.
 */
import { create, act } from 'react-test-renderer';
import { View, Text, StyleSheet } from 'react-native';
import useAppStore from '../../store/useAppStore';
import useTheme from '../../hooks/useTheme';
import { useNavTheme } from '../../navigation/navTheme';
import Card from '../Card';
import * as theme from '../../styles/theme';

// LOC-852: the redesign is on in 4.0.0, so the chrome resolves ONE light
// palette whatever theme is stored. The original flip-on-one-write pin
// describes the retired dark/light path, which stays on disk until the flag
// is on for good, so it runs with the flag mocked false. The getter reads a
// global so it is safe while imports run before this file's own consts exist.
const setFlag = (on) => { global.redesignFlagOn = on; };
jest.mock('../../lib/redesign', () => ({
  get REDESIGN_ENABLED() { return global.redesignFlagOn !== false; },
}));
afterAll(() => setFlag(true));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

function setTheme(themeName, extra = {}) {
  act(() => {
    useAppStore.setState({
      accessibility: {
        ...useAppStore.getState().accessibility,
        theme: themeName,
        higherContrast: false,
        colorBlindSafe: false,
        largerText: false,
        ...extra,
      },
    });
  });
}

function flat(node) {
  return StyleSheet.flatten(node.props.style);
}

// Card (a function component) and its rendered host View both carry
// testID='probe-card' (Card forwards it), so findAllByProps returns both the
// composite Card instance (props.style undefined -- we never pass Card a
// `style` prop, it builds its own internally) and the host node that
// actually carries the computed style. Only the host (string `type`) node is
// useful here.
function findHostByTestID(root, testID) {
  return root.findAllByProps({ testID }).find((n) => typeof n.type === 'string');
}

// Mirrors App.js's live StatusBar JSX (post CP-10 stage 2, and post the
// 2026-07-10 edge-to-edge fix that dropped the dead `backgroundColor` prop)
// exactly, minus the real native component -- see the file header for why.
// `style` (via accessibilityValue.text here) is the only prop with any
// on-device effect under edge-to-edge, so it is the only one pinned.
function StatusBarProbe({ t }) {
  return (
    <View
      testID="statusbar-probe"
      accessibilityValue={{ text: t.resolvedTheme === 'light' ? 'dark' : 'light' }}
    />
  );
}

// One component tree, one useTheme() call, feeding all three chrome/primitive
// consumers -- exactly App.js -> RootNavigator.js -> screen composition, just
// collapsed into one render for the test.
function AppChromeHarness() {
  const t = useTheme();
  const navTheme = useNavTheme();
  return (
    <View testID="root">
      <StatusBarProbe t={t} />
      <View testID="nav-theme-probe" accessibilityValue={{ text: JSON.stringify(navTheme) }} />
      <Card testID="probe-card">
        <Text>content</Text>
      </Card>
    </View>
  );
}

describe('flag on (owner order 18 Dec 2026): two palettes, dark by default, the chrome agrees and a stale theme choice changes nothing', () => {
  beforeEach(() => setFlag(true));

  // The chrome (status bar, nav theme, Card) for one appearance: read before and after stale writes.
  function chromeFor(appearance, expected) {
    setTheme('dark', appearance ? { appearance } : {});
    let tree;
    act(() => { tree = create(<AppChromeHarness />); });
    const want = theme.resolveTheme(appearance ? { appearance } : {});
    const read = () => ({
      statusBar: tree.root.findByProps({ testID: 'statusbar-probe' }).props.accessibilityValue.text,
      nav: JSON.parse(tree.root.findByProps({ testID: 'nav-theme-probe' }).props.accessibilityValue.text),
      cardBg: flat(findHostByTestID(tree.root, 'probe-card')).backgroundColor,
    });
    const before = read();
    expect(before.statusBar).toBe(expected.statusBar);
    expect(before.nav.dark).toBe(expected.navDark);
    expect(before.nav.colors.background).toBe(want.colors.background);
    expect(before.cardBg).toBe(want.colors.surface);
    // A stale theme choice (the pre-redesign key) and the retired contrast palettes cannot tear the chrome.
    for (const stale of ['light', 'system', 'dark']) {
      setTheme(stale, { ...(appearance ? { appearance } : {}), higherContrast: true, colorBlindSafe: true });
      expect(read()).toEqual(before);
    }
    act(() => { tree.unmount(); });
  }

  test('no saved appearance: Graphite dark, light status-bar icons, nav dark flag true', () => {
    chromeFor(undefined, { statusBar: 'light', navDark: true });
  });

  test('appearance light: the light ground, dark status-bar icons, nav dark flag false', () => {
    chromeFor('light', { statusBar: 'dark', navDark: false });
  });
});

describe('CP-10 stage 2 (flag off): StatusBar + nav theme + a Stage-1 primitive flip in ONE render pass', () => {
  beforeEach(() => setFlag(false));

  test('a single theme-preference write updates all three together, no torn state', () => {
    setTheme('dark');
    let tree;
    act(() => { tree = create(<AppChromeHarness />); });

    const darkResolved = theme.resolveTheme({ theme: 'dark' });
    const statusBarBefore = tree.root.findByProps({ testID: 'statusbar-probe' });
    const navProbeBefore = tree.root.findByProps({ testID: 'nav-theme-probe' });
    const cardBefore = findHostByTestID(tree.root, 'probe-card');

    expect(statusBarBefore.props.accessibilityValue.text).toBe('light'); // dark theme -> light status-bar text
    expect(JSON.parse(navProbeBefore.props.accessibilityValue.text).dark).toBe(true);
    expect(flat(cardBefore).backgroundColor).toBe(darkResolved.colors.surface);

    // ONE theme flip, ONE act() -- this is the "one commit" the CP-10 plan's
    // risk register #7 requires: no intermediate render where one consumer
    // has already flipped and another has not.
    setTheme('light');

    const lightResolved = theme.resolveTheme({ theme: 'light' });
    const statusBarAfter = tree.root.findByProps({ testID: 'statusbar-probe' });
    const navProbeAfter = tree.root.findByProps({ testID: 'nav-theme-probe' });
    const cardAfter = findHostByTestID(tree.root, 'probe-card');

    expect(statusBarAfter.props.accessibilityValue.text).toBe('dark'); // light theme -> dark status-bar text
    expect(JSON.parse(navProbeAfter.props.accessibilityValue.text).dark).toBe(false);
    expect(flat(cardAfter).backgroundColor).toBe(lightResolved.colors.surface);

    // None of the remaining consumers is still showing the old (dark)
    // values -- proves the flip is not staggered across consumers. (The
    // StatusBar's own before/after check is the accessibilityValue.text
    // assertions above -- 'light' before, 'dark' after -- since
    // backgroundColor is no longer a live prop to compare here.)
    expect(JSON.parse(navProbeAfter.props.accessibilityValue.text).colors.background)
      .not.toBe(darkResolved.colors.background);
    expect(flat(cardAfter).backgroundColor).not.toBe(darkResolved.colors.surface);

    act(() => { tree.unmount(); });
  });
});
