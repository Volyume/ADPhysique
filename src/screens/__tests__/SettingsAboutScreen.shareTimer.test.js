/**
 * Help & about: a pending "share the build identifier" does not outlive the
 * screen.
 *
 * Tapping the version shares the build identifier 400 ms later (the delay is
 * what lets seven quick taps reach the support log instead). The timer lived
 * at module scope and nothing dropped it, so tapping the version and going
 * back inside that beat opened the share sheet over the next screen. It was
 * also one of the faults behind GitHub's red test job: the timer fired after
 * its test file had finished and reached for a module that was gone.
 *
 * Pinned: a tap followed by the screen going shares nothing; a tap with the
 * screen still up shares once.
 */
const {
  useAppStore, mountScreen, requireScreen, unmountTree, STATE_VARIANTS, preloadScreens,
} = require('../../__tests__/screenMountHarness');

preloadScreens(['SettingsAboutScreen']);

const { act } = require('react');
const { Share } = require('react-native');

const VERSION_LABEL = 'App version. Tap to share the build identifier.';

function versionButton(tree) {
  const hit = tree.root.findAll((n) => n.props && n.props.label === VERSION_LABEL && typeof n.props.onPress === 'function');
  expect(hit.length).toBeGreaterThan(0);
  return hit[0];
}

describe('Help & about: the delayed share', () => {
  let shareSpy;
  let tree = null;

  beforeEach(() => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
  });

  afterEach(() => {
    unmountTree(tree);
    tree = null;
    jest.useRealTimers();
    shareSpy.mockRestore();
  });

  test('a tap followed by leaving the screen shares nothing', async () => {
    const Screen = requireScreen('SettingsAboutScreen');
    ({ tree } = await mountScreen(Screen));
    jest.useFakeTimers();
    act(() => { versionButton(tree).props.onPress(); });
    act(() => { tree.unmount(); });
    act(() => { jest.advanceTimersByTime(1000); });
    expect(shareSpy).not.toHaveBeenCalled();
  });

  test('a tap with the screen still up shares once', async () => {
    const Screen = requireScreen('SettingsAboutScreen');
    ({ tree } = await mountScreen(Screen));
    jest.useFakeTimers();
    act(() => { versionButton(tree).props.onPress(); });
    act(() => { jest.advanceTimersByTime(1000); });
    expect(shareSpy).toHaveBeenCalledTimes(1);
  });
});
