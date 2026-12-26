/**
 * D218 (founder order 2026-10-03: "I need you to check across the board and
 * ensure all exercises are logged and reported correct after the workout
 * ends"; audit docs/audit/exercise-logging-reporting-audit-2026-10-03/
 * 00-FINDINGS.md, F-23 and P38): creating a custom exercise hands the picker's
 * caller THE ROW JUST CREATED, found by its id.
 *
 * Before D218 the new row was re-found by NAME (`all.find(e => e.name ===
 * typedName)`). The "Use it instead?" nudge for a name a canonical exercise
 * already carries is advisory and creating anyway is allowed, so `find` could
 * return the canonical row first: the session then logged against the
 * canonical id, and the custom exercise the person had just defined (its
 * muscle, type and load semantics) was created and never used.
 *
 * Pinned here, against the real component (a runtime mount, not a source
 * match): the create form's save hands `onSelect` the custom row's id when a
 * canonical exercise has exactly the same name; an ordinary custom name still
 * resolves to the stored row; and when the insert returns no id the name match
 * and the WK-6 fallback object (which carries the typed fields) still apply.
 */
import { create, act } from 'react-test-renderer';
import { Modal } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('../../lib/database', () => ({
  getAllExercises: jest.fn(),
  insertExercise: jest.fn(),
  getRecentlyUsedExerciseIds: jest.fn(() => Promise.resolve([])),
  getExerciseUsageStats: jest.fn(() => Promise.resolve([])),
  getActiveBlock: jest.fn(() => Promise.resolve(null)),
  clearExerciseIntent: jest.fn(() => Promise.resolve()),
}));

// No exercise intent or capability state: nothing is set aside, nothing is filtered.
jest.mock('../../lib/exercise/intent', () => ({
  loadExerciseIntentState: jest.fn(() => Promise.resolve(null)),
  isEligible: jest.fn(() => true),
  isEligibleExercise: jest.fn(() => true),
  intentFor: jest.fn(() => null),
  isFamilyBlocked: jest.fn(() => false),
  movementFamilyOf: jest.fn(() => null),
}));

// A host stand-in for the text field: its props (value, onChangeText) are what the form drives.
jest.mock('../TextField', () => {
  const React = require('react');
  return { __esModule: true, default: React.forwardRef((props, _ref) => React.createElement('TextField', props)) };
});

// The Guide over the picker, without its body: these cases are about its button and the line under its title.
jest.mock('../exercise/GuideExtras', () => ({ __esModule: true, default: () => null }));
jest.mock('../workout/exerciseDetail/GuideBody', () => ({ __esModule: true, default: () => null }));

jest.mock('../../lib/capability/resolve', () => {
  const actual = jest.requireActual('../../lib/capability/resolve');
  return { ...actual, capabilityBlockReason: jest.fn(() => null), demandConflicts: jest.fn(() => []) };
});
jest.mock('../AppAlert', () => ({ appAlert: jest.fn() }));

import ExercisePickerModal from '../ExercisePickerModal';
import { getAllExercises, insertExercise } from '../../lib/database';

const TYPED_NAME = 'Barbell Bench Press';

// The canonical twin (name-hashed id on every install) and the custom row the person just defined.
const CANONICAL_BENCH = {
  id: 'canon-bench', name: TYPED_NAME, primaryMuscle: 'chest', isCustom: 0, exerciseType: 'weight_reps', loadSemantics: 'total',
};
const CUSTOM_BENCH = {
  id: 'custom-uuid-9', name: TYPED_NAME, primaryMuscle: 'triceps', isCustom: 1, exerciseType: 'weight_reps', loadSemantics: 'per_hand',
};

async function flush() {
  for (let i = 0; i < 4; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  }
}

let currentTree = null;

/** Mount the picker, open the create form from the list footer, type the name, and press save. */
async function createCustomExercise({ onSelect, onClose }) {
  let tree;
  await act(async () => {
    tree = create(<ExercisePickerModal visible onClose={onClose} onSelect={onSelect} />);
  });
  currentTree = tree;
  await flush();

  // The list mounts once the Modal reports it is shown (the first-open gate).
  await act(async () => { tree.root.findAllByType(Modal)[0].props.onShow(); });
  await flush();

  // The list host carries its footer as a prop (FlashList is a passthrough host in Jest).
  const list = tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'FlatList')[0];
  expect(list).toBeTruthy();
  await act(async () => { list.props.ListFooterComponent.props.onPress(); });
  await flush();

  const field = tree.root.findAll(
    (n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'New exercise name',
  )[0];
  expect(field).toBeTruthy();
  await act(async () => { field.props.onChangeText(TYPED_NAME); });

  const save = tree.root.findAll(
    (n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Add exercise' && typeof n.props.onPress === 'function',
  )[0];
  expect(save).toBeTruthy();
  await act(async () => { save.props.onPress(); });
  await flush();
}

beforeEach(() => {
  jest.clearAllMocks();
  getAllExercises.mockResolvedValue([CANONICAL_BENCH]);
});

afterEach(() => {
  if (currentTree) {
    try { act(() => { currentTree.unmount(); }); } catch (_) { /* already unmounted */ }
    currentTree = null;
  }
});

describe('D218 (F-23, P38): the exercise just created is the one handed back, found by id', () => {
  test('a custom exercise named exactly like a canonical one hands onSelect the CUSTOM id', async () => {
    insertExercise.mockResolvedValue({ id: CUSTOM_BENCH.id, name: TYPED_NAME });
    // After the insert the library read lists the canonical row first, as the name-ordered query does.
    getAllExercises.mockResolvedValue([CANONICAL_BENCH, CUSTOM_BENCH]);
    const onSelect = jest.fn();
    const onClose = jest.fn();

    await createCustomExercise({ onSelect, onClose });

    expect(insertExercise).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
    const handed = onSelect.mock.calls[0][0];
    expect(handed.id).toBe('custom-uuid-9');
    expect(handed.id).not.toBe('canon-bench');
    // It is the row the person defined (its muscle and load meaning), not the canonical twin.
    expect(handed).toMatchObject({ primaryMuscle: 'triceps', loadSemantics: 'per_hand' });
    expect(onClose).toHaveBeenCalled();
  });

  test('an ordinary custom name resolves to the stored row, by id', async () => {
    insertExercise.mockResolvedValue({ id: CUSTOM_BENCH.id, name: TYPED_NAME });
    getAllExercises.mockResolvedValue([CUSTOM_BENCH]);
    const onSelect = jest.fn();

    await createCustomExercise({ onSelect, onClose: jest.fn() });

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toBe(CUSTOM_BENCH);
  });

  test('WK-6: when the library read cannot find the new id, the fallback object carries the created id and the typed fields', async () => {
    insertExercise.mockResolvedValue({ id: 'custom-uuid-9', name: TYPED_NAME });
    getAllExercises.mockResolvedValue([]);
    const onSelect = jest.fn();

    await createCustomExercise({ onSelect, onClose: jest.fn() });

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toMatchObject({ id: 'custom-uuid-9', name: TYPED_NAME, exerciseType: 'weight_reps' });
  });

  test('when the insert returns no id, the name match still applies (today\'s path, kept for that case only)', async () => {
    insertExercise.mockResolvedValue({});
    getAllExercises.mockResolvedValue([CUSTOM_BENCH]);
    const onSelect = jest.fn();

    await createCustomExercise({ onSelect, onClose: jest.fn() });

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toBe(CUSTOM_BENCH);
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// Lane P-1 (usability round one, 2026-12-20): add several exercises in one
// visit. In ADD mode, with an onSelectMany handler, a tap ticks a row and a
// pinned button adds everything ticked, in the order ticked, in ONE callback.
// Swap mode and callers without onSelectMany stay one-tap pick-and-close.
// Same runtime mount as above (FlashList is a passthrough host in Jest, so
// rows are produced by calling the list's own renderItem). Kept in this file so
// the react-test-renderer file count ratchet does not grow.
// ─────────────────────────────────────────────────────────────────────────────
const EXS = [
  { id: 'a', name: 'Alpha Squat', primaryMuscle: 'quads', exerciseType: 'weight_reps' },
  { id: 'b', name: 'Bravo Press', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
  { id: 'c', name: 'Charlie Row', primaryMuscle: 'back', exerciseType: 'weight_reps' },
  { id: 'd', name: 'Delta Curl', primaryMuscle: 'biceps', exerciseType: 'weight_reps' },
];

let tree = null;
async function mount(props) {
  await act(async () => { tree = create(<ExercisePickerModal visible onClose={props.onClose} {...props} />); });
  await flush();
  await act(async () => { tree.root.findAllByType(Modal)[0].props.onShow(); });
  await flush();
}
const host = (pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props));
const list = () => host(() => true).find((n) => n.type === 'FlatList');
/** The pressable row for an exercise, built from the list's own renderItem. */
function rowFor(name) {
  const item = list().props.data.find((d) => d.name === name);
  let r;
  act(() => { r = create(list().props.renderItem({ item })); });
  const press = r.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onPress === 'function')[0];
  const flat = JSON.stringify(r.toJSON());
  return { press, state: press.props.accessibilityState, label: press.props.accessibilityLabel, flat };
}
const tap = async (name) => { const { press } = rowFor(name); await act(async () => { press.props.onPress(); }); };
const addButton = () => host((p) => p.testID === 'picker-add-many')[0];

describe('P-1 multi-pick', () => {
beforeEach(() => { jest.clearAllMocks(); getAllExercises.mockResolvedValue(EXS); });
afterEach(() => {
  if (tree) { try { act(() => { tree.unmount(); }); } catch (_) { /* gone */ } tree = null; }
});

// Owner report from the phone, 22 Dec 2026: with the keyboard up, nothing put it away, so the pinned "Add N exercises"
// button (and every row under the keyboard) could not be reached. Three ways now put it away; each is pinned here.
describe('the keyboard gets out of the way of the picker', () => {
  const { Keyboard } = require('react-native');
  let dismiss;
  beforeEach(() => { dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {}); });
  afterEach(() => { dismiss.mockRestore(); });

  test('ticking an exercise puts the keyboard away, so the Add button is in view', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    dismiss.mockClear();
    await tap('Charlie Row');
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(addButton().props.accessibilityLabel).toBe('Add 1 exercise');
  });

  test("the keyboard's Search key puts it away, and so does dragging the results", async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    const field = tree.root.findAll((n) => n.props?.placeholder === 'Search exercises' && typeof n.props.onSubmitEditing === 'function')[0];
    expect(field).toBeTruthy();
    dismiss.mockClear();
    act(() => { field.props.onSubmitEditing(); });
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(list().props.keyboardDismissMode).toBe('on-drag');
    expect(list().props.keyboardShouldPersistTaps).toBe('handled'); // a tap on a row still lands with the keyboard up
  });

  // Device walk 2026-12-26: one Android Back with the keyboard up closed the whole picker.
  test('Back puts the keyboard away first and closes the picker second', async () => {
    const onClose = jest.fn();
    const had = Keyboard.isVisible; // not on the jest Keyboard
    const visible = jest.fn(() => true);
    Keyboard.isVisible = visible;
    await mount({ onClose, onSelect: jest.fn() });
    dismiss.mockClear();
    act(() => { tree.root.findAllByType(Modal)[0].props.onRequestClose(); });
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    visible.mockReturnValue(false);
    act(() => { tree.root.findAllByType(Modal)[0].props.onRequestClose(); });
    expect(onClose).toHaveBeenCalledTimes(1);
    Keyboard.isVisible = had;
  });

  test('swap mode (one tap picks): the results still put the keyboard away on a drag', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), isSwapAction: true });
    expect(list().props.keyboardDismissMode).toBe('on-drag');
  });
});

describe('P-1 add mode picks several exercises in one visit', () => {
  test('three ticks add in the order ticked with ONE callback, then close', async () => {
    const onSelect = jest.fn(); const onSelectMany = jest.fn(); const onClose = jest.fn();
    await mount({ onClose, onSelect, onSelectMany, saveLabel: 'Add to workout' });

    expect(addButton().props.accessibilityLabel).toBe('Add exercise');
    expect(addButton().props.accessibilityState).toMatchObject({ disabled: true });

    await tap('Charlie Row');
    expect(addButton().props.accessibilityLabel).toBe('Add 1 exercise');
    await tap('Alpha Squat');
    await tap('Delta Curl');
    expect(addButton().props.accessibilityLabel).toBe('Add 3 exercises');
    expect(onClose).not.toHaveBeenCalled(); // ticking never closes
    expect(onSelect).not.toHaveBeenCalled();

    await act(async () => { addButton().props.onPress(); });
    expect(onSelectMany).toHaveBeenCalledTimes(1);
    expect(onSelectMany.mock.calls[0][0].map((e) => e.id)).toEqual(['c', 'a', 'd']);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Re-pinned 2026-12-25: founder request for tick boxes; each multi-pick row is now a checkbox whose checked state is spoken.
  test('a row is a checkbox that reports checked once ticked, a second tap un-ticks, and the row stays in place', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    const before = list().props.data.map((d) => d.id);
    expect(rowFor('Bravo Press').press.props.accessibilityRole).toBe('checkbox');
    expect(rowFor('Bravo Press').state).toMatchObject({ checked: false });
    await tap('Bravo Press');
    expect(rowFor('Bravo Press').state).toMatchObject({ checked: true });
    expect(list().props.data.map((d) => d.id)).toEqual(before);
    await tap('Bravo Press');
    expect(rowFor('Bravo Press').state).toMatchObject({ checked: false });
    expect(addButton().props.accessibilityLabel).toBe('Add exercise');
  });

  test('ticks survive a search change, including an exercise the search filters out', async () => {
    const onSelectMany = jest.fn();
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany, saveLabel: 'Add to workout' });
    await tap('Alpha Squat');
    await tap('Bravo Press');
    const search = host((p) => typeof p.onChangeText === 'function' && p.placeholder === 'Search exercises')[0];
    await act(async () => { search.props.onChangeText('curl'); });
    await flush();
    expect(list().props.data.map((d) => d.name)).toEqual(['Delta Curl']);
    expect(addButton().props.accessibilityLabel).toBe('Add 2 exercises'); // the count still shows the filtered-out ticks
    await tap('Delta Curl');
    await act(async () => { addButton().props.onPress(); });
    expect(onSelectMany.mock.calls[0][0].map((e) => e.id)).toEqual(['a', 'b', 'd']);
  });

  test('a muscle filter keeps the ticks, and clearing it shows the row still ticked', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    await tap('Alpha Squat');
    // Re-pinned 26 Dec 2026: the choices are on the Filters page, opened from the header; an applied filter comes off
    // from its own chip above the list.
    const press = async (label) => {
      const node = host((p) => p.accessibilityLabel === label && typeof p.onPress === 'function')[0];
      await act(async () => { node.props.onPress(); });
    };
    await press('Filters');
    await press('Filter by Chest');
    await press('Show results');
    expect(list().props.data.map((d) => d.name).filter(Boolean)).toEqual(['Bravo Press']);
    expect(addButton().props.accessibilityLabel).toBe('Add 1 exercise');
    await press('Remove filter: Chest');
    expect(rowFor('Alpha Squat').state).toMatchObject({ checked: true });
  });

  test('the About control opens the guide and ticks nothing', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    const item = list().props.data.find((d) => d.name === 'Alpha Squat');
    let r;
    act(() => { r = create(list().props.renderItem({ item })); });
    const about = r.root.findAll((n) => n.props.label === 'About Alpha Squat' && typeof n.props.onPress === 'function')[0];
    await act(async () => { about.props.onPress(); });
    expect(tree.root.findAll((n) => n.props.exercise?.id === 'a').length).toBeGreaterThan(0);
    expect(rowFor('Alpha Squat').state).toMatchObject({ checked: false });
    expect(addButton().props.accessibilityLabel).toBe('Add exercise');
  });

  test('"Use it instead?" for an exercise already ticked keeps the tick', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    await tap('Alpha Squat');
    await act(async () => { list().props.ListFooterComponent.props.onPress(); });
    const name = host((p) => p.accessibilityLabel === 'New exercise name')[0];
    await act(async () => { name.props.onChangeText('Alpha Squat'); });
    const use = host((p) => /Use it instead/.test(p.accessibilityLabel || '') && typeof p.onPress === 'function')[0];
    await act(async () => { use.props.onPress(); });
    await flush();
    expect(addButton().props.accessibilityLabel).toBe('Add 1 exercise');
  });

  test('closing with ticks asks nothing and discards them for the next visit', async () => {
    const onSelectMany = jest.fn(); const onClose = jest.fn();
    await mount({ onClose, onSelect: jest.fn(), onSelectMany, saveLabel: 'Add to workout' });
    await tap('Alpha Squat');
    await act(async () => { tree.update(<ExercisePickerModal visible={false} onClose={onClose} onSelect={jest.fn()} onSelectMany={onSelectMany} saveLabel="Add to workout" />); });
    await act(async () => { tree.update(<ExercisePickerModal visible onClose={onClose} onSelect={jest.fn()} onSelectMany={onSelectMany} saveLabel="Add to workout" />); });
    await flush();
    await act(async () => { tree.root.findAllByType(Modal)[0].props.onShow(); });
    await flush();
    expect(onSelectMany).not.toHaveBeenCalled();
    expect(addButton().props.accessibilityLabel).toBe('Add exercise');
    expect(addButton().props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('P-1 single-pick callers are unchanged', () => {
  test('swap mode: one tap picks and closes, no bottom button, no tick state', async () => {
    const onSelect = jest.fn(); const onSelectMany = jest.fn(); const onClose = jest.fn();
    await mount({ onClose, onSelect, onSelectMany, actionLabel: 'Swap in' });
    expect(addButton()).toBeUndefined();
    expect(rowFor('Bravo Press').state).toBeUndefined();
    await tap('Bravo Press');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].id).toBe('b');
    expect(onSelectMany).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('add mode without onSelectMany: still one tap picks and closes', async () => {
    const onSelect = jest.fn(); const onClose = jest.fn();
    await mount({ onClose, onSelect, saveLabel: 'Add to workout' });
    expect(addButton()).toBeUndefined();
    await tap('Alpha Squat');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
});

// ─────────────────────────────────────────────────────────────────────────────
// Usability round one (R1-1, R1-2): the picker has a header (title at the left, ONE close at the right), the search field
// runs full width below it with only its own clear control, and the row tick sits on the list's right gutter.
// ─────────────────────────────────────────────────────────────────────────────
describe('R1-1 picker header and R1-2 tick gutter', () => {
  beforeEach(() => { jest.clearAllMocks(); getAllExercises.mockResolvedValue(EXS); });
  afterEach(() => {
    if (tree) { try { act(() => { tree.unmount(); }); } catch (_) { /* gone */ } tree = null; }
  });
  const headings = () => host((p) => p.accessibilityRole === 'header').map((n) => [].concat(n.props.children).join(''));
  const closes = () => host((p) => typeof p.accessibilityLabel === 'string' && /^Close/.test(p.accessibilityLabel) && typeof p.onPress === 'function');

  test.each([
    ['multi-pick', { onSelectMany: jest.fn(), saveLabel: 'Add to workout' }, 'Add exercises'],
    ['single add', { saveLabel: 'Add to workout' }, 'Add exercise'],
    ['swap', { actionLabel: 'Swap in' }, 'Swap exercise'],
  ])('%s: the header reads "%s" and there is exactly one close control', async (_n, props, title) => {
    const onClose = jest.fn();
    await mount({ onClose, onSelect: jest.fn(), ...props });
    expect(headings()).toContain(title);
    expect(closes()).toHaveLength(1);
    await act(async () => { closes()[0].props.onPress(); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('typing shows the field\'s own clear control, and the header still has the one close (no second X beside the field)', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    const field = host((p) => p.placeholder === 'Search exercises')[0];
    await act(async () => { field.props.onChangeText('alp'); });
    expect(host((p) => p.accessibilityLabel === 'Clear search' && typeof p.onPress === 'function')).toHaveLength(1);
    expect(closes()).toHaveLength(1);
  });

  test('the tick circle is pushed to the right gutter of its row, with its 48 dp box kept', async () => {
    await mount({ onClose: jest.fn(), onSelect: jest.fn(), onSelectMany: jest.fn(), saveLabel: 'Add to workout' });
    const item = list().props.data.find((d) => d.name === 'Alpha Squat');
    let r;
    act(() => { r = create(list().props.renderItem({ item })); });
    const { StyleSheet } = require('react-native');
    const boxes = r.root.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.width === 48 && StyleSheet.flatten(n.props.style)?.alignItems
      // Re-pinned 2026-12-24: the "About" control is a second 48 dp box, after the row's press; the circle ends the press.
      && n.props.accessibilityLabel == null);
    expect(boxes).toHaveLength(1);
    const flat = StyleSheet.flatten(boxes[0].props.style);
    expect(flat.alignItems).toBe('flex-end');
    expect(flat.minHeight).toBeGreaterThanOrEqual(48);
    // An empty tick box, not a circle, and there before anything is ticked (owner, 24 Dec 2026).
    const mark = StyleSheet.flatten(boxes[0].children[0].props.style);
    expect(mark.borderWidth).toBe(2);
    expect(mark.borderRadius).toBeLessThan(mark.width / 2);
  });
});

describe('read about it, then choose it, and how often it has been done', () => {
  const { getExerciseUsageStats } = require('../../lib/database');
  const useAppStore = require('../../store/useAppStore').default;
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({ user: { id: 'u1' } });
    getAllExercises.mockResolvedValue(EXS);
    getExerciseUsageStats.mockResolvedValue([{ exerciseId: 'b', sessions: 12, lastTrainedMs: 0 }]);
  });
  afterEach(() => {
    useAppStore.setState({ user: null });
    getExerciseUsageStats.mockResolvedValue([]);
    if (tree) { try { act(() => { tree.unmount(); }); } catch (_) { /* gone */ } tree = null; }
  });

  /** Press the row's "About" control, which opens the Guide over the list. */
  async function about(name) {
    const item = list().props.data.find((d) => d.name === name);
    let r;
    act(() => { r = create(list().props.renderItem({ item })); });
    const info = r.root.findAll((n) => n.props.label === `About ${name}`)[0];
    await act(async () => { info.props.onPress(); });
    await flush();
  }
  const choose = () => tree.root.findAll((n) => n.props.testID === 'volyume-picker-guide-choose')[0];
  const press = async () => { await act(async () => { choose().props.onPress(); }); await flush(); };

  test('in a multi-pick the button adds what is ticked and this one, and says how many', async () => {
    const onSelectMany = jest.fn();
    const onClose = jest.fn();
    await mount({ onSelect: jest.fn(), onSelectMany, onClose });
    await tap('Alpha Squat');
    await about('Bravo Press');
    expect(choose().props.title).toBe('Add 2 exercises');
    await press();
    expect(onSelectMany).toHaveBeenCalledWith([EXS[0], EXS[1]]);
    expect(onClose).toHaveBeenCalled();
  });

  test('in a swap it reads "Swap to this" and swaps that exercise', async () => {
    const onSelect = jest.fn();
    await mount({ onSelect, onClose: jest.fn(), actionLabel: 'Swap in' });
    await about('Charlie Row');
    expect(choose().props.title).toBe('Swap to this');
    await press();
    expect(onSelect).toHaveBeenCalledWith(EXS[2]);
  });

  test('an exercise the person keeps out is asked about from the Guide too, and nothing is added until they answer', async () => {
    const { capabilityBlockReason, CAPABILITY_BLOCK } = require('../../lib/capability/resolve');
    const { loadExerciseIntentState } = require('../../lib/exercise/intent');
    const { appAlert } = require('../AppAlert');
    loadExerciseIntentState.mockResolvedValue({ intents: new Map(), capability: { empty: false } });
    capabilityBlockReason.mockImplementation((_state, e) => (e.id === 'c' ? CAPABILITY_BLOCK.CLINICIAN : null));
    const onSelect = jest.fn();
    const onClose = jest.fn();
    await mount({ onSelect, onClose, actionLabel: 'Swap in' });
    const showAll = tree.root.findAll((n) => n.props.accessibilityLabel === 'Show movements that clash with your limitations')[0];
    await act(async () => { showAll.props.onPress(); });
    await about('Charlie Row');
    await press();
    expect(appAlert).toHaveBeenCalledTimes(1);
    expect(appAlert.mock.calls[0][0]).toBe('Charlie Row is one you are keeping out');
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    // The Guide is still there to go on reading.
    expect(choose()).toBeTruthy();
    loadExerciseIntentState.mockResolvedValue(null);
    capabilityBlockReason.mockImplementation(() => null);
  });

  test('the Guide names the exercise\'s other names', async () => {
    getAllExercises.mockResolvedValue([{ ...EXS[0], aliases: ['Back Squat Variation'] }]);
    await mount({ onSelect: jest.fn(), onClose: jest.fn() });
    await about('Alpha Squat');
    const line = tree.root.findAll((n) => n.props.testID === 'volyume-guide-other-names')[0];
    expect(line.props.children).toBe('Also called Back Squat Variation');
  });

  test('a search result says how often it has been done, and nothing for one never done', async () => {
    await mount({ onSelect: jest.fn(), onClose: jest.fn() });
    expect(rowFor('Bravo Press').flat).not.toContain('12 times');
    const search = tree.root.findAll((n) => n.props.placeholder === 'Search exercises' && n.props.onChangeText)[0];
    await act(async () => { search.props.onChangeText('pre'); });
    await flush();
    expect(rowFor('Bravo Press').flat).toContain('12 times');
    // As written: the muscle line's capitalising style would draw it "12 Times".
    const item = list().props.data.find((d) => d.name === 'Bravo Press');
    let drawn;
    act(() => { drawn = create(list().props.renderItem({ item })); });
    const count = drawn.root.findAll((n) => typeof n.type === 'string' && n.props.children === '12 times')[0];
    expect(Object.assign({}, ...[count.props.style].flat(3)).textTransform).toBeUndefined();
    await act(async () => { search.props.onChangeText('alpha'); });
    await flush();
    expect(rowFor('Alpha Squat').flat).not.toMatch(/\d times?"/);
  });
});
