/**
 * LOC-872 (F-446): the setup-complete screen's words and numbering.
 *   - steps read 1, 2, 3 with no gap whether or not the daily-targets card shows;
 *   - one name for the gentler mode, the one Settings uses ("Calmer coaching");
 *   - full sentences, no "Precision Coaching" in the body lines;
 *   - the three status tiles are one list, not a 2 + 1 grid.
 * Render harness as ProSetupCompleteScreen.d15AdherenceWhy.test.js.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('@react-navigation/native', () => ({ useFocusEffect: (effect) => { require('react').useEffect(effect, []); } }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const chain = (kind) => ({ __kind: kind, duration: () => chain(kind), delay: () => chain(kind) });
  return {
    __esModule: true,
    // Re-pinned 2026-12-20: usability round one (the screen's rows are now the kit NavRow, which draws through PressableCard).
    default: { View, createAnimatedComponent: (C) => C },
    useSharedValue: (v) => ({ value: v }),
    useAnimatedStyle: () => ({}),
    withSpring: (v) => v,
    interpolate: () => 0,
    FadeInDown: { duration: () => chain('FadeInDown') },
    FadeInUp: { duration: () => chain('FadeInUp') },
  };
});
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('../../components/BrandMark', () => ({ VolyumeIcon: () => null }));
jest.mock('../../components/Button', () => {
  const { Text } = require('react-native');
  return ({ title }) => <Text>{title}</Text>;
});
jest.mock('../../components/Card', () => {
  const { View } = require('react-native');
  return ({ children }) => <View>{children}</View>;
});
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn() }));
jest.mock('../../lib/database', () => ({
  getActivePlan: jest.fn(),
  getRoutinesForPlan: jest.fn(),
  getMorningWeightsLast14Days: jest.fn(),
  getOpenEdPatternFlag: jest.fn(),
}));
jest.mock('../../lib/trialActivation', () => ({ firstReviewUnlockDate: jest.fn(() => new Date('2026-07-12T08:00:00Z')) }));
jest.mock('../../lib/coachLedger', () => ({ formatUnlockDate: jest.fn(() => 'Sunday 12 July') }));
jest.mock('../../lib/food/mealPlanService', () => ({ planNextWeek: jest.fn() }));
// Re-pinned 2026-12-20: usability round one (the in-card rows are the kit NavRow, which ticks a selection haptic).
jest.mock('../../lib/haptics', () => ({ planReady: jest.fn(), selection: jest.fn() }));
jest.mock('../../lib/notifications/permissions', () => ({ getNotificationPermissionStatus: jest.fn(async () => 'granted') }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import {
  getActivePlan, getRoutinesForPlan, getMorningWeightsLast14Days, getOpenEdPatternFlag,
} from '../../lib/database';
import ProSetupCompleteScreen from '../ProSetupCompleteScreen';

const store = {
  user: { id: 'u1' },
  userProfile: { firstName: 'Alex', trainingGoal: 'lean_gain', trainingPhase: 'build', daysPerWeek: 4, planWeakPoints: [] },
  accessibility: { reduceMotion: true, energyUnit: 'kcal' },
  completeFirstRun: jest.fn(),
  setPostSetupLanding: jest.fn(),
};

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

async function renderScreen() {
  let tree;
  await act(async () => {
    tree = create(<ProSetupCompleteScreen navigation={{ navigate: jest.fn() }} />);
  });
  await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
  return flattenText(tree.toJSON());
}

function withTargets(on) {
  AsyncStorage.getItem.mockImplementation(async (key) => (
    on && key === '@volyume_nutrition_targets'
      ? JSON.stringify({ targetKcal: 2400, proteinG: 180, carbsG: 250, fatG: 70 })
      : null
  ));
}

describe('F-446: ProSetupComplete', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.mockImplementation((selector) => selector(store));
    getActivePlan.mockResolvedValue(null);
    getRoutinesForPlan.mockResolvedValue([]);
    getMorningWeightsLast14Days.mockResolvedValue([{ loggedAt: Date.UTC(2026, 6, 5) }]);
    getOpenEdPatternFlag.mockResolvedValue(null);
  });

  test('without a targets card the steps are 1, 2, 3, 4 (no gap)', async () => {
    withTargets(false);
    const text = await renderScreen();
    expect(text).toContain('1. Log your weight');
    expect(text).toContain('2. Train your split');
    // Re-pinned 2026-12-20: usability round one (F4-6): "Log your first meal" is step 3, so the check-in is 4.
    expect(text).toContain('3. Log your first meal');
    expect(text).toContain('4. Check in once a week');
    expect(text).not.toContain('5. Check in once a week');
    expect(text).not.toContain('Hit your daily targets');
  });

  test('with the targets card the steps are 1 to 5 (no gap)', async () => {
    withTargets(true);
    const text = await renderScreen();
    expect(text).toContain('3. Hit your daily targets');
    expect(text).toContain('4. Log your first meal');
    expect(text).toContain('5. Check in once a week');
  });

  // F4-6 (2026-12-20): the food step lands the person on the Nutrition tab (post-setup landing, then first run completes),
  // its action is the quiet row kind, and the screen keeps ONE primary ("Start training").
  test('"Log your first meal" sets the Nutrition landing, then completes first run; Start training stays the one primary', async () => {
    withTargets(false);
    const calls = [];
    store.setPostSetupLanding.mockImplementation((v) => calls.push(['landing', v]));
    store.completeFirstRun.mockImplementation(async () => { calls.push(['complete']); });
    let tree;
    await act(async () => { tree = create(<ProSetupCompleteScreen navigation={{ navigate: jest.fn() }} />); });
    await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
    // Re-pinned 2026-12-20: usability round one (R2-5): the row is the kit NavRow, so the host pressable is the innermost match.
    const rows = tree.root.findAll((n) => n.props?.testID === 'setup-log-first-meal' && typeof n.props?.onPress === 'function');
    const row = rows[rows.length - 1];
    expect(row.props.accessibilityRole).toBe('button');
    expect(row.props.accessibilityLabel).toBe('Log your first meal. Opens the Nutrition tab.');
    await act(async () => { await row.props.onPress(); });
    expect(calls).toEqual([['landing', 'DiaryTab'], ['complete']]);
    const text = flattenText(tree.toJSON());
    expect(text.split('Start training')).toHaveLength(2);
  });

  // Usability round one, R2-5 (2026-12-20): the in-card action rows are the kit NavRow. Step 1 ("Log your weight") deliberately has NO
  // action: weighing is a morning action and setup can finish at any time of day.
  test('R2-5: "Open Nutrition" and "How your coaching works" are kit NavRows; the weight step has no action row', async () => {
    withTargets(false);
    let tree;
    await act(async () => { tree = create(<ProSetupCompleteScreen navigation={{ navigate: jest.fn() }} />); });
    await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
    const { NavRow } = require('../../components/NavRow');
    const labels = tree.root.findAllByType(NavRow).map((n) => n.props.label);
    expect(labels).toEqual(expect.arrayContaining(['Open Nutrition', 'How your coaching works']));
    expect(labels.some((l) => /weigh|weight/i.test(String(l)))).toBe(false);
    expect(labels).toHaveLength(2);
  });

  test('one name for the gentler mode, full sentences, no Precision Coaching in the body', async () => {
    withTargets(false);
    const text = await renderScreen();
    expect(text).toContain('Prefer gentler coaching? You can turn on Calmer coaching any time in Settings, under Coaching.');
    expect(text).not.toMatch(/switch to Calm/);
    expect(text).not.toContain('Precision Coaching');
    expect(text).not.toContain('Three seconds. Feeds');
    expect(text).toContain('so Coach can make steadier weekly decisions.');
  });

  test('the three status tiles are a list, one full-width row each', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'ProSetupCompleteScreen.js'), 'utf8');
    const readyItem = src.slice(src.indexOf('readyItem: {'), src.indexOf('readyText:'));
    expect(readyItem).toMatch(/flexBasis: '100%'/);
    expect(readyItem).not.toMatch(/flexBasis: 150/);
  });
});
