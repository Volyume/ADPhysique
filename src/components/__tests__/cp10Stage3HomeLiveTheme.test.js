/**
 * CP-10 stage 3, Home-family batch (docs/ux-world-class-audit-2026-07-09/
 * CP-10-restart-free-theming-plan.md): pins the "restart-free -- flips live
 * on the SAME mounted instance, no remount" contract for the Home* extracted
 * components + VolyumeTabBar migrated in this batch, following the same
 * pattern as src/components/__tests__/cp10Stage1LiveTheme.test.js and
 * cp10Stage3SettingsLiveTheme.test.js.
 *
 * Not exhaustive over every converted file in this batch (that would
 * duplicate near-identical assertions); this covers a representative sample
 * of the two shapes every other file in the batch repeats: (a) a
 * presentational card/sheet with no store dependency (WeeklyStreakStrip,
 * CoachBriefCard, TodayStrip), and (b) a component that
 * ALSO reads the live store for its own data (ActiveSessionMiniBar,
 * VolyumeTabBar).
 *
 * FOUNDER DECISION (fully free, no tier split): AttentionCard is deleted
 * (its trial/free_line/differential variants are all retired), so its own
 * flip-live pin is retired with it.
 *
 * D231 (app layout rework, batch 1): HomeWelcomeCard is deleted (the Welcome
 * card left Today), so its own flip-live pin is retired with it.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import useAppStore from '../../store/useAppStore';
import CoachBriefCard from '../CoachBriefCard';
import TodayStrip from '../TodayStrip';
import ActiveSessionMiniBar from '../ActiveSessionMiniBar';
import VolyumeTabBar from '../VolyumeTabBar';
import * as theme from '../../styles/theme';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  getFocusedRouteNameFromRoute: (route) => route?.state?.routes?.[route.state.index]?.name,
}));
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

// LOC-852 (the redesign is on in 4.0.0, owner ruling D1): the app resolves ONE
// light palette and the saved theme choice is kept but not read, so flipping
// dark <-> light on the same mounted instance changes no colour. These pins
// were "flips live"; they are now "flag on: one light palette, the theme choice
// does not change colours", read from the live resolver, same instances, no remount.
const LIGHT = theme.resolveTheme({}).colors;

describe('CP-10 stage 3 (Home family): one light palette, the theme choice changes no colour, no remount', () => {
  test('CoachBriefCard: headline ink is the light palette ink whatever the theme choice', () => {
    setTheme('dark');
    const brief = { type: 'go', headline: 'Ready to train', body: 'Good signs across the board.' };
    let tree;
    act(() => { tree = create(<CoachBriefCard brief={brief} onDismiss={() => {}} />); });
    const headline = tree.root.findByProps({ children: 'Ready to train' });
    const darkColor = flat(headline).color;
    expect(darkColor).toBe(LIGHT.textPrimary);
    expect(theme.resolveTheme({ theme: 'dark' }).colors.textPrimary).toBe(LIGHT.textPrimary);

    setTheme('light');
    const lightColor = flat(tree.root.findByProps({ children: 'Ready to train' })).color;
    expect(lightColor).toBe(darkColor);
    expect(lightColor).toBe(LIGHT.textPrimary);
  });

  test('TodayStrip: the empty-state card background is the light surface whatever the theme choice', () => {
    setTheme('dark');
    let tree;
    act(() => { tree = create(<TodayStrip bwu="kg" todayWeight={null} onLogWeight={() => {}} />); });
    const card = tree.root.findAllByType('View')[0];
    const darkBg = flat(card).backgroundColor;
    expect(darkBg).toBe(LIGHT.surface);
    expect(theme.resolveTheme({ theme: 'dark' }).colors.surface).toBe(LIGHT.surface);

    setTheme('light');
    const lightBg = flat(tree.root.findAllByType('View')[0]).backgroundColor;
    expect(lightBg).toBe(darkBg);
    expect(lightBg).toBe(LIGHT.surface);
  });
});

describe('CP-10 stage 3 (Home family): components that also read the live store (one light palette)', () => {
  const SESSION = {
    activeWorkout: { id: 'w1', name: 'Push Day' },
    workoutExercises: [{
      exercise: { name: 'Bench Press' },
      routineExercise: { recommendedSets: 4 },
      sets: [{ id: 's1' }],
    }],
    currentExerciseIndex: 0,
    restTimerActive: false,
    restTimerRemaining: 0,
    hasUnseenCoachChange: false,
  };

  test('ActiveSessionMiniBar: the exercise ink is the light palette ink on the same mounted instance, whatever the theme choice', () => {
    setTheme('dark', {});
    act(() => { useAppStore.setState({ ...SESSION, accessibility: { ...useAppStore.getState().accessibility, reduceMotion: true } }); });
    let tree;
    act(() => { tree = create(<ActiveSessionMiniBar navigation={{ navigate: jest.fn() }} />); });
    const exercise = tree.root.findByProps({ children: 'Bench Press' });
    const darkColor = flat(exercise).color;
    expect(darkColor).toBe(LIGHT.textPrimary);

    setTheme('light');
    const lightColor = flat(tree.root.findByProps({ children: 'Bench Press' })).color;
    expect(lightColor).toBe(darkColor);
    expect(lightColor).toBe(LIGHT.textPrimary);
  });

  test('VolyumeTabBar: bar background is the light palette on the same mounted instance, whatever the theme choice', () => {
    setTheme('dark');
    act(() => { useAppStore.setState({ activeWorkout: null }); });
    const routes = [{ key: 'home-1', name: 'HomeTab' }, { key: 'plans-1', name: 'PlansTab' }];
    const descriptors = Object.fromEntries(routes.map((r) => [r.key, {
      options: { title: r.name.replace('Tab', ''), tabBarIcon: () => null },
    }]));
    let tree;
    act(() => {
      tree = create(
        <VolyumeTabBar state={{ index: 0, routes }} descriptors={descriptors} navigation={{ emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() }} />,
      );
    });
    const bar = tree.root.findAll((n) => n.props.onLayout)[0];
    const darkBg = flat(bar).backgroundColor;
    expect(darkBg).toBe(LIGHT.surfaceElevated);

    setTheme('light');
    const lightBg = flat(tree.root.findAll((n) => n.props.onLayout)[0]).backgroundColor;
    expect(lightBg).toBe(darkBg);
    expect(lightBg).toBe(LIGHT.surfaceElevated);
  });
});
