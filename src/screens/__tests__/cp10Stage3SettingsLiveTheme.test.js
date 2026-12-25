/**
 * CP-10 stage 3, Settings-family batch (docs/ux-world-class-audit-2026-07-09/
 * CP-10-restart-free-theming-plan.md): pins the settingsStyles unfreeze
 * (`useSettingsStyles()`, src/components/SettingsPrimitives.js) and a sample
 * of the ~14 Settings sub-screens that consume it directly, following the
 * same "restart-free -- flips live on the SAME mounted instance, no remount"
 * pattern as src/components/__tests__/cp10Stage1LiveTheme.test.js and
 * cp10Stage2LiveChrome.test.js.
 *
 * Not exhaustive over every converted screen (that would duplicate near-
 * identical assertions 14 times); this covers the shared hook/page chrome
 * plus one screen that reads settingsStyles.* raw (bypassing SettingRow,
 * SettingsAccountScreen) and one screen with its own colour-bearing local
 * styles (SettingsDietaryScreen), which are the two shapes every other
 * converted screen in this batch repeats.
 *
 * RE-PINNED for the redesign (LOC-852, owner ruling D1): with the flag on the
 * app resolves ONE light palette, and the saved theme choice (dark, light,
 * match phone) is kept in the store but not read. So the old "dark flips to
 * light" pins are now "flag on: one light palette, theme choice does not
 * change colours": the same mounted instance re-renders on a store write and
 * still reads the same live token for either choice.
 */
import { create, act } from 'react-test-renderer';
import { Text, StyleSheet } from 'react-native';
import { NavigationContext, NavigationRouteContext } from '@react-navigation/native';
import useAppStore from '../../store/useAppStore';
import { useSettingsStyles, SettingsPage } from '../../components/SettingsPrimitives';
import SettingsAccountScreen from '../SettingsAccountScreen';
import * as theme from '../../styles/theme';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
  NavigationContext: require('react').createContext(undefined),
  NavigationRouteContext: require('react').createContext(undefined),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../hooks/useAccountActions', () => () => ({
  signingOut: false, deletingAccount: false, handleSignOut: jest.fn(), handleDeleteAccount: jest.fn(),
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

describe('CP-10 stage 3 (Settings family): useSettingsStyles() reads the live theme, one light palette, no remount', () => {
  // Owner order 18 Dec 2026: no saved appearance is Graphite dark; a stale `theme` is never read.
  const lightColors = theme.resolveTheme({}).colors;

  test('flag on: the saved theme choice does not change what resolveTheme gives', () => {
    expect(theme.resolveTheme({ theme: 'dark' }).colors).toEqual(lightColors);
    expect(theme.resolveTheme({ theme: 'system' }).colors).toEqual(lightColors);
    expect(theme.resolveTheme({ theme: 'light' }).colors).toEqual(lightColors);
    expect(theme.resolveTheme({ theme: 'dark' }).resolvedTheme).toBe('dark');
  });

  test('useSettingsStyles() itself derives its colours from the live theme, and a theme choice does not change them', () => {
    setTheme('dark');
    let captured;
    function Probe() {
      captured = useSettingsStyles();
      return null;
    }
    let tree;
    act(() => { tree = create(<Probe />); });
    expect(captured.section.backgroundColor).toBe(theme.resolveTheme({ theme: 'dark' }).colors.surface);
    const darkChoiceBg = captured.section.backgroundColor;

    // Write the SAME store, without unmounting/re-requiring anything: the
    // still-mounted Probe re-renders (restart-free contract) and, with one
    // light palette, reads the same colour.
    setTheme('light');
    expect(captured.section.backgroundColor).toBe(lightColors.surface);
    expect(captured.section.backgroundColor).toBe(darkChoiceBg);
    act(() => { tree.unmount(); });
  });

  test('SettingsPage: page background is the one light background whichever theme is chosen, on the same mounted instance', () => {
    setTheme('dark');
    let tree;
    act(() => { tree = create(<SettingsPage title="Test"><Text>body</Text></SettingsPage>); });
    const safeArea = tree.root.findAll(
      (n) => Array.isArray(n.props.edges) && n.props.edges.includes('top') && n.props.style,
    )[0];
    const darkChoiceBg = flat(safeArea).backgroundColor;
    expect(darkChoiceBg).toBe(theme.resolveTheme({ theme: 'dark' }).colors.background);

    setTheme('light');
    const lightChoiceBg = flat(safeArea).backgroundColor;
    expect(lightChoiceBg).toBe(darkChoiceBg);
    expect(lightChoiceBg).toBe(lightColors.background);
    act(() => { tree.unmount(); });
  });

  test('SettingsAccountScreen: reads settingsStyles.section directly (bypassing SettingRow); one light surface whichever theme is chosen', () => {
    setTheme('dark');
    useAppStore.setState({ user: { id: 'u1', email: 'a@b.com' }, tier: 'free' });
    let tree;
    act(() => { tree = create(<SettingsAccountScreen navigation={{ navigate: jest.fn() }} />); });
    // Flag on, the section is the redesign's panel (redesignTokens.round.panel),
    // no longer radius.lg.
    const panelRadius = theme.redesignTokens.round.panel;
    const sections = tree.root.findAll(
      (n) => typeof n.type !== 'string' && n.props.style && Array.isArray(n.props.style)
        && StyleSheet.flatten(n.props.style).borderRadius === panelRadius,
    );
    // Fall back to any host View carrying the section's borderRadius if the
    // composite-node search above finds nothing (react-test-renderer host
    // nodes use string types).
    const hostSections = tree.root.findAll(
      (n) => n.props.style && StyleSheet.flatten(n.props.style).borderRadius === panelRadius,
    );
    const target = sections.length ? sections[0] : hostSections[0];
    expect(target).toBeDefined();
    const darkChoiceBg = flat(target).backgroundColor;
    expect(darkChoiceBg).toBe(theme.resolveTheme({ theme: 'dark' }).colors.surface);

    setTheme('light');
    const lightChoiceBg = flat(target).backgroundColor;
    expect(lightChoiceBg).toBe(darkChoiceBg);
    expect(lightChoiceBg).toBe(lightColors.surface);
    act(() => { tree.unmount(); });
  });

  test('SettingsDietaryScreen: its own liveText (Ionicons colour) is the one light primary whichever theme is chosen', () => {
    setTheme('dark');
    useAppStore.setState({
      userProfile: { dietPreference: 'omnivore', mealPlanExcludeTags: [], mealPlanExcludeFoods: [] },
      setDietPreference: jest.fn(),
      setAllergenExcludes: jest.fn(),
      removeMealPlanExcludedFood: jest.fn(),
    });
    let tree;
    // The Settings page drops the icon tiles (owner order 19 Dec 2026); the meal builder's sheet keeps them,
    // so the live-colour check mounts the editor in that form.
    // eslint-disable-next-line global-require
    const DietaryPreferencesEditor = require('../../components/food/DietaryPreferencesEditor').default;
    act(() => { tree = create(<DietaryPreferencesEditor />); });
    const icon = tree.root.findByProps({ name: 'nutrition-outline' });
    const darkChoiceColor = icon.props.color;
    expect(darkChoiceColor).toBe(theme.resolveTheme({ theme: 'dark' }).colors.primary);

    setTheme('light');
    const lightChoiceColor = tree.root.findByProps({ name: 'nutrition-outline' }).props.color;
    expect(lightChoiceColor).toBe(darkChoiceColor);
    expect(lightChoiceColor).toBe(lightColors.primary);
    act(() => { tree.unmount(); });
  });
});

// Emulator pass, 25 Dec 2026: the tab band owns the bottom inset wherever it is drawn, so a page claiming it again left a
// blank strip its content was cut off above. Without the band the page owns it.
describe('SettingsPage and the bottom inset', () => {
  const under = (type) => ({ getParent: () => ({ getState: () => ({ type }) }) });
  function edges(type, name = 'TrackerSync') {
    let tree;
    act(() => {
      tree = create(
        <NavigationContext.Provider value={under(type)}>
          <NavigationRouteContext.Provider value={{ name }}>
            <SettingsPage title="Test"><Text>body</Text></SettingsPage>
          </NavigationRouteContext.Provider>
        </NavigationContext.Provider>,
      );
    });
    const out = tree.root.findAll((n) => Array.isArray(n.props.edges))[0].props.edges;
    act(() => { tree.unmount(); });
    return out;
  }
  afterEach(() => { act(() => { useAppStore.setState({ activeWorkout: null }); }); });

  test('under the tab band the page claims the top only; without one (onboarding) the bottom too', () => {
    expect(edges('tab')).toEqual(['top']);
    expect(edges('stack')).toEqual(['top', 'bottom']);
  });

  test('the records pages take the bottom back over a running workout, where the band is hidden', () => {
    act(() => { useAppStore.setState({ activeWorkout: { id: 'w' } }); });
    expect(edges('tab', 'ManageRecords')).toEqual(['top', 'bottom']);
    expect(edges('tab', 'TrackerSync')).toEqual(['top']);
  });
});
