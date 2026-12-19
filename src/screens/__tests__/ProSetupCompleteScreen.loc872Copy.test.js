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
    default: { View },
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
jest.mock('../../lib/haptics', () => ({ planReady: jest.fn() }));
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

  test('without a targets card the steps are 1, 2, 3 (no gap)', async () => {
    withTargets(false);
    const text = await renderScreen();
    expect(text).toContain('1. Log your weight');
    expect(text).toContain('2. Train your split');
    expect(text).toContain('3. Check in once a week');
    expect(text).not.toContain('4. Check in once a week');
    expect(text).not.toContain('Hit your daily targets');
  });

  test('with the targets card the steps are 1, 2, 3, 4', async () => {
    withTargets(true);
    const text = await renderScreen();
    expect(text).toContain('3. Hit your daily targets');
    expect(text).toContain('4. Check in once a week');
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
