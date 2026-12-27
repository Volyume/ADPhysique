/**
 * MyRecipesScreen.undoToast.test.js
 *
 * D230 R12, R15, R16 and R18 (food level-up 2026-10-16). Logging a recipe used
 * to close the sheet and the screen in silence: no confirmation, no Undo. It
 * now shows the house undo toast ("Chilli added to Breakfast.") and its Undo
 * deletes the one diary row the write returned. This suite mounts the screen
 * (db mocked, as the other MyRecipes suites do) and pins:
 *   1. the toast text and variant, and that Undo calls deleteFoodEntries with
 *      exactly the id applyRecipeToDiary returned;
 *   2. that a recipe with no resolvable ingredients (the write returns null)
 *      shows no undo toast, only the existing "Add at least one ingredient"
 *      info;
 *   3. the failure sentence ("That recipe was not logged. Try again in a
 *      moment.") with the cause logged first, the delete failure sentence,
 *      and a failed Undo that is not silent;
 *   4. the row icons reach 48 dp (a 40 dp box plus 4 dp of hit slop a side)
 *      and the servings sheet's title carries the header role.
 *
 * Mocking follows MyRecipesScreen.loadState.test.js (same heavy-mount
 * boundaries), with a shared toast spy and deleteFoodEntry added to the db mock.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
jest.mock('../../lib/food/diaryGrouping', () => ({ ...jest.requireActual('../../lib/food/diaryGrouping'), isDiaryGrouped: () => true }));
import { create, act } from 'react-test-renderer';

const mockToastShow = jest.fn();

jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../components/ModalHeader', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return ({ title, rightAccessory }) => React.createElement(View, null, React.createElement(Text, null, title), rightAccessory);
});
jest.mock('../../components/Button', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ title, onPress, accessibilityLabel }) => (
    React.createElement(
      TouchableOpacity,
      { onPress, accessibilityLabel: accessibilityLabel || title },
      React.createElement(Text, null, title),
    )
  );
});
jest.mock('../../components/BottomSheet', () => {
  const React = require('react');
  const { View } = require('react-native');
  return ({ visible, children }) => (visible ? React.createElement(View, null, children) : null);
});
jest.mock('../../components/Skeleton', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { SkeletonRow: () => React.createElement(Text, null, 'loading row') };
});
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({ data = [], renderItem }) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, null, data.map((item, index) => renderItem({ item, index })));
  },
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback) => {
    const React = require('react');
    React.useEffect(() => callback(), [callback]);
  },
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ user: { id: 'u1' }, accessibility: { reduceMotion: true, energyUnit: 'kcal' } })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/food/db', () => ({
  listRecipesWithTotals: jest.fn(),
  deleteRecipe: jest.fn(),
  applyRecipeToDiary: jest.fn(),
  getRecipeWithIngredients: jest.fn(),
  deleteFoodEntry: jest.fn(),
  deleteFoodEntries: jest.fn(),
  // The added rows, read back for the add's Undo (undoForAdd): live and unchanged.
  getFoodEntriesByIds: jest.fn(async (_u, ids) => ids.map((id) => ({ id, deleted_at: null }))),
}));
jest.mock('../../lib/food/sources/localCache', () => ({ resolveFoodRef: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn() }));

import MyRecipesScreen from '../MyRecipesScreen';
import { ICON_ROLES } from '../../components/Icon';
import { appAlert } from '../../components/AppAlert';
import {
  listRecipesWithTotals, applyRecipeToDiary, deleteFoodEntries, deleteRecipe,
} from '../../lib/food/db';
import { logError } from '../../lib/errorLog';

const CHILLI = {
  id: 'r1',
  name: 'Chilli',
  total_servings: 4,
  notes: null,
  totals: { kcal: 2000, protein: 160, carbs: 200, fat: 60 },
};

function makeNav() {
  return { navigate: jest.fn(), goBack: jest.fn() };
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

async function mount(params = { mealSlot: 'breakfast', entryDate: '2026-10-16' }) {
  const nav = makeNav();
  let tree;
  await act(async () => { tree = create(<MyRecipesScreen navigation={nav} route={{ params }} />); });
  await flush();
  return { nav, tree };
}

function byLabel(tree, label) {
  return tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props?.onPress === 'function')[0];
}

// Open the servings sheet for Chilli and press the log button.
async function logChilli(tree) {
  await act(async () => { byLabel(tree, 'Log Chilli').props.onPress(); });
  await act(async () => { await byLabel(tree, 'Add to Breakfast').props.onPress(); });
  await flush();
}

beforeEach(() => {
  jest.clearAllMocks();
  listRecipesWithTotals.mockResolvedValue([CHILLI]);
  applyRecipeToDiary.mockResolvedValue('entry-9');
  deleteFoodEntries.mockResolvedValue(1);
  deleteRecipe.mockResolvedValue(undefined);
});

describe('MyRecipesScreen recipe log toast (D230 R12)', () => {
  test('logging shows the house undo toast naming the meal, then returns to the add screen\'s caller', async () => {
    const { nav, tree } = await mount();
    await logChilli(tree);

    expect(applyRecipeToDiary).toHaveBeenCalledWith('u1', 'r1', { mealSlot: 'breakfast', entryDate: '2026-10-16', servings: 1 });
    expect(mockToastShow).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith('Chilli, 1 serving added to Breakfast.', expect.objectContaining({
      variant: 'undo',
      action: expect.objectContaining({ label: 'Undo', onPress: expect.any(Function) }),
    }));
    expect(nav.goBack).toHaveBeenCalledTimes(1);
  });

  test('Undo deletes the row the write returned, and only that row', async () => {
    const { tree } = await mount();
    await logChilli(tree);

    const [, opts] = mockToastShow.mock.calls[0];
    expect(deleteFoodEntries).not.toHaveBeenCalled();
    await act(async () => { await opts.action.onPress(); });
    expect(deleteFoodEntries).toHaveBeenCalledTimes(1);
    expect(deleteFoodEntries).toHaveBeenCalledWith('u1', ['entry-9']);
  });

  test('a recipe with nothing to log shows no undo toast, only the existing hint', async () => {
    applyRecipeToDiary.mockResolvedValue(null);
    const { nav, tree } = await mount();
    await logChilli(tree);

    expect(mockToastShow).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith('Add at least one ingredient first.', { variant: 'info' });
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test('a failed Undo is not silent: the cause is logged and the person is told', async () => {
    deleteFoodEntries.mockRejectedValue(new Error('locked'));
    const { tree } = await mount();
    await logChilli(tree);
    const [, opts] = mockToastShow.mock.calls[0];
    await act(async () => { await opts.action.onPress(); });

    expect(logError).toHaveBeenCalledWith('MyRecipes.undoRecipeLog', expect.any(Error));
    expect(mockToastShow).toHaveBeenCalledWith('That recipe was not removed. You can remove it from the diary.', { variant: 'error' });
  });
});

describe('MyRecipesScreen failures are full sentences with a logged cause (D230 R15, R18)', () => {
  test('a failed log says what happened and what to do', async () => {
    applyRecipeToDiary.mockRejectedValue(new Error('disk'));
    const { nav, tree } = await mount();
    await logChilli(tree);

    expect(logError).toHaveBeenCalledWith('MyRecipes.applyRecipe', expect.any(Error), { mealSlot: 'breakfast' });
    expect(mockToastShow).toHaveBeenCalledWith('That recipe was not logged. Try again in a moment.', { variant: 'error' });
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test('a failed delete says what happened and what to do', async () => {
    jest.useFakeTimers();
    try {
      deleteRecipe.mockRejectedValue(new Error('locked'));
      const { tree } = await mount();
      await act(async () => { byLabel(tree, 'Delete Chilli').props.onPress(); });
      // The row leaves at once and the delete is committed when the Undo window closes.
      await act(async () => { jest.advanceTimersByTime(9000); });
      await flush();

      expect(logError).toHaveBeenCalledWith('MyRecipes.deleteRecipe', expect.any(Error), { hasId: true });
      expect(mockToastShow).toHaveBeenCalledWith('That recipe was not deleted. Try again in a moment.', { variant: 'error' });
      // The failed delete puts the row back.
      expect(byLabel(tree, 'Log Chilli')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});

// B3 (best-practice audit): deleting a recipe is an undo toast, not a confirm. There is no recipe restore in the data
// layer, so the row is hidden at once and the soft delete commits when the Undo window closes (or the screen closes).
describe('MyRecipesScreen delete with Undo (B3)', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('Delete hides the row, shows an Undo toast, asks nothing, and commits after the window', async () => {
    deleteRecipe.mockResolvedValue(undefined);
    const { tree } = await mount();
    await act(async () => { byLabel(tree, 'Delete Chilli').props.onPress(); });
    expect(appAlert).not.toHaveBeenCalled();
    expect(byLabel(tree, 'Log Chilli')).toBeUndefined();
    const [message, options] = mockToastShow.mock.calls.find((c) => c[0] === 'Chilli deleted.');
    expect(options.variant).toBe('undo');
    expect(options.action.label).toBe('Undo');
    expect(deleteRecipe).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(9000); });
    await flush();
    expect(deleteRecipe).toHaveBeenCalledWith('u1', 'r1');
    expect(message).toBe('Chilli deleted.');
  });

  test('Undo inside the window brings the row back in place and deletes nothing', async () => {
    deleteRecipe.mockResolvedValue(undefined);
    const { tree } = await mount();
    await act(async () => { byLabel(tree, 'Delete Chilli').props.onPress(); });
    const [, options] = mockToastShow.mock.calls.find((c) => c[0] === 'Chilli deleted.');
    await act(async () => { options.action.onPress(); });
    expect(byLabel(tree, 'Log Chilli')).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(9000); });
    await flush();
    expect(deleteRecipe).not.toHaveBeenCalled();
  });

  test('leaving the screen inside the window commits the delete', async () => {
    deleteRecipe.mockResolvedValue(undefined);
    const { tree } = await mount();
    await act(async () => { byLabel(tree, 'Delete Chilli').props.onPress(); });
    await act(async () => { tree.unmount(); });
    await flush();
    expect(deleteRecipe).toHaveBeenCalledWith('u1', 'r1');
  });
});

// The swipe is a faster route to the row's own Edit and Delete buttons. The pan itself is unproven until run on a device.
describe('MyRecipesScreen swipe actions', () => {
  test('Edit and Delete run the same handlers as the row buttons; Delete commits with an Undo toast and there is no full swipe', async () => {
    const { nav, tree } = await mount();
    const sw = tree.root.findAll((n) => n.type === 'Swipeable')[0];
    expect(sw).toBeTruthy();
    let actions;
    await act(async () => { actions = create(<>{sw.props.renderRightActions({}, { addListener: () => 'id', removeListener: () => {} })}</>); });
    const press = (id) => actions.root.findAll((n) => n.props?.testID === id && typeof n.props.onPress === 'function')[0];

    await act(async () => { byLabel(tree, 'Edit Chilli').props.onPress(); });
    const viaButton = nav.navigate.mock.calls.slice();
    nav.navigate.mockClear();
    await act(async () => { press('volyume-swipe-edit').props.onPress(); });
    expect(nav.navigate.mock.calls).toEqual(viaButton);

    // Every swipe action is an accessibility action on the Log row.
    expect(byLabel(tree, 'Log Chilli').props.accessibilityActions.map((a) => a.name)).toEqual(['edit', 'delete']);
    await act(async () => { press('volyume-swipe-delete').props.onPress(); });
    expect(deleteRecipe).not.toHaveBeenCalled();
    expect(appAlert).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith('Chilli deleted.', expect.objectContaining({ variant: 'undo' }));
    await act(async () => { tree.unmount(); }); // commits the held delete
  });
});

describe('MyRecipesScreen 48 dp icons and heading roles (D230 R16)', () => {
  test('view, edit and delete reach 48 dp: a 24 dp glyph plus 12 dp of hit slop on each side', async () => {
    // LOC-865 piece 8: the row icons are the shared Press around the shared Icon at its
    // 'control' role (24), and Press works the hit slop out from the drawn size, so the
    // pinned 48 dp is read from the drawn host (its hitSlop) and the icon role, not from
    // a local 40 dp box.
    const { tree } = await mount();
    for (const label of ['View Chilli', 'Edit Chilli', 'Delete Chilli']) {
      const button = byLabel(tree, label);
      const slop = button.props.hitSlop;
      expect(ICON_ROLES.control + slop.left + slop.right).toBeGreaterThanOrEqual(48);
      expect(ICON_ROLES.control + slop.top + slop.bottom).toBeGreaterThanOrEqual(48);
    }
  });

  test('the servings sheet title is a heading', async () => {
    const { tree } = await mount();
    await act(async () => { byLabel(tree, 'Log Chilli').props.onPress(); });
    const headings = tree.root.findAll((n) => n.props?.accessibilityRole === 'header');
    expect(headings.map((n) => n.props.children)).toContain('Chilli');
  });
});
