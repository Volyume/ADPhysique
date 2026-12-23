/**
 * Help & about: a pending "share the build identifier" does not open over
 * another screen.
 *
 * Tapping the version shares the build identifier 400 ms later (the delay is
 * what lets seven quick taps reach the support log instead). Nothing checked
 * where the person was when the beat ended, so tapping the version and going
 * back inside it opened the share sheet over the next screen. The timer also
 * loaded a module when it fired, which, in a test that had already finished,
 * was one of the faults behind GitHub's red test job.
 *
 * Pinned: a tap followed by leaving the screen shares nothing; a tap with the
 * screen still in focus shares once; and the timer's own body loads nothing
 * (the identifier is built at the tap).
 */
const fs = require('fs');
const path = require('path');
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

function navigationOf(tree) {
  const hit = tree.root.findAll((n) => n.props && n.props.navigation && typeof n.props.navigation.isFocused === 'function');
  expect(hit.length).toBeGreaterThan(0);
  return hit[0].props.navigation;
}

describe('Help & about: the delayed share', () => {
  let shareSpy;
  let tree = null;

  beforeEach(() => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
  });

  afterEach(() => {
    jest.useRealTimers();
    unmountTree(tree);
    tree = null;
    shareSpy.mockRestore();
  });

  test('a tap followed by leaving the screen shares nothing', async () => {
    const Screen = requireScreen('SettingsAboutScreen');
    ({ tree } = await mountScreen(Screen));
    const navigation = navigationOf(tree);
    jest.useFakeTimers();
    act(() => { versionButton(tree).props.onPress(); });
    navigation.isFocused.mockReturnValue(false);
    act(() => { jest.advanceTimersByTime(1000); });
    expect(shareSpy).not.toHaveBeenCalled();
  });

  test('a tap with the screen still in focus shares once', async () => {
    const Screen = requireScreen('SettingsAboutScreen');
    ({ tree } = await mountScreen(Screen));
    jest.useFakeTimers();
    act(() => { versionButton(tree).props.onPress(); });
    act(() => { jest.advanceTimersByTime(1000); });
    expect(shareSpy).toHaveBeenCalledTimes(1);
    expect(shareSpy.mock.calls[0][0].message).toMatch(/^Volyume v/);
  });

  test('the timer loads nothing when it fires', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'SettingsAboutScreen.js'), 'utf8');
    const start = src.indexOf('debugShareTimer = setTimeout(');
    const body = src.slice(start, src.indexOf('}, 400);', start));
    expect(start).toBeGreaterThan(-1);
    expect(body).not.toMatch(/require\(/);
    expect(body).toMatch(/navigation\.isFocused\(\)/);
  });
});
