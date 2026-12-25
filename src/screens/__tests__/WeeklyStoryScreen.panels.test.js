// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * LOC-866 (LOC-855 piece 9), F-122 (WeeklyStory) and the design-system sweep gate.
 *
 * The weekly story is drawn as the approved frame draws it (src/preview/b/coach/Review.js,
 * WeeklyStory): one grey panel per chapter, the chapter's name as its eyebrow heading and
 * the body under it. Pins, against the REAL screen (only the reads are mocked):
 *  - all four chapters render, each name a heading a screen reader can jump to;
 *  - the suppression behaviour is unchanged: with an open ED flag the weigh-in chapter
 *    says the direction only, with no figure.
 * Written to fail against the screen it replaces (its chapter names were not headings).
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { require('react').useEffect(cb, [cb]); },
  useNavigation: () => ({ goBack: jest.fn() }),
}));
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: () => null }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve('unspecified')),
}));
jest.mock('../../lib/food/db', () => ({ getRecentIntakeSummary: jest.fn(() => Promise.resolve({ daysLogged: 5, avgKcal: 2400 })) }));
jest.mock('../../lib/database', () => ({
  getWeeklySessionStats: jest.fn(() => Promise.resolve({ completed: 3, planned: 4 })),
  getWeeklyPRCount: jest.fn(() => Promise.resolve(1)),
  getNutritionTargets: jest.fn(() => Promise.resolve({ targetKcal: 2500 })),
  getLatestCoachOutput: jest.fn(() => Promise.resolve({
    weekStart: 0, hasEnoughData: true, whyThisWeek: 'Recovery is good.',
    trend: { delta: -0.4, deltaLabel: '-0.4 kg', onTarget: true },
  })),
  getOpenEdPatternFlag: jest.fn(),
}));

import useAppStore from '../../store/useAppStore';
import { getOpenEdPatternFlag } from '../../lib/database';
import WeeklyStoryScreen from '../WeeklyStoryScreen';

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}

// Text keeps a figure and its unit together with a no-break space: compare as plain spaces.
const plain = (s) => s.replace(/\u00a0/g, ' ');

async function mount() {
  let tree;
  await act(async () => { tree = create(<WeeklyStoryScreen />); });
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
  return tree;
}

beforeEach(() => {
  useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' } }));
  getOpenEdPatternFlag.mockResolvedValue(false);
});

describe('WeeklyStory panels', () => {
  test('all four chapters render and each name is a heading', async () => {
    const tree = await mount();
    const headings = tree.root.findAll((n) => n.props.accessibilityRole === 'header' && typeof n.type !== 'string')
      .map((n) => flattenText(n.props.children));
    for (const h of ['Training', 'Eating', 'Weighing in']) {
      expect(headings).toContain(h);
    }
    // RE-POINTED (LOC-872, F-426): a decision from an earlier week is headed "Your
    // last decision" instead of being pasted behind "From your last coaching decision:".
    expect(headings.some((h) => h === "This week's decision" || h === 'Your last decision')).toBe(true);
  });

  test('under an open ED flag the weigh-in chapter is direction only, with no figure', async () => {
    getOpenEdPatternFlag.mockResolvedValue({ id: 'flag' });
    const text = plain(flattenText((await mount()).toJSON()));
    expect(text).toContain('Your weight trend has been drifting down.');
    expect(text).not.toContain('-0.4 kg');
  });

  test('a failed read draws one notice, never that chapter\'s empty sentence (D255)', async () => {
    const { getRecentIntakeSummary } = require('../../lib/food/db');
    getRecentIntakeSummary.mockRejectedValueOnce(new Error('db'));
    const text = plain(flattenText((await mount()).toJSON()));
    expect(text).toContain('Could not load your week');
    expect(text).not.toContain('No meals logged in the last 7 days.');
    expect(text).toContain('You trained 3 of 4 planned workouts');
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the four chapters stay and their weight and calorie figures go', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const original = useAppStore.getMockImplementation();
  let base;
  original((s) => { base = s; return null; });
  try {
    await expectNumbersHidden({
      mount: async (hideNumbers) => {
        const state = { ...base, userProfile: { ...base.userProfile, hideNumbers } };
        useAppStore.mockImplementation((selector) => selector(state));
        return mount();
      },
      keeps: ['Weighing in', 'Eating', 'Training'],
    });
  } finally { useAppStore.mockImplementation(original); }
});
