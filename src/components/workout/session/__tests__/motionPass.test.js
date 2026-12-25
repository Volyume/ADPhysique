/**
 * Motion pass (owner ruling 24 Dec 2026): the set tick settles, a swapped-in exercise fades into the same place, a diary
 * row arrives inside 300 ms. Each snaps under Reduce Motion, uses a motion token and never React Native's Animated.
 * Reanimated is the global mock; the feel needs a device.
 */
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

const fs = require('fs');
const path = require('path');
const { Text } = require('react-native');
const { create, act } = require('react-test-renderer');
const reanimated = require('react-native-reanimated');
const useAppStore = require('../../../../store/useAppStore').default;
const { motion } = require('../../../../styles/theme');
const TickSettle = require('../TickSettle').default;
const SwapArrival = require('../SwapArrival').default;
const { useSwappedIn } = require('../SwapArrival');

const SetTable = require('../SetTable').default;
const { swapInList } = require('../../../../lib/loggerSlots');
const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const reduce = (on) => act(() => { useAppStore.setState({ accessibility: { reduceMotion: on } }); });
const render = (el) => { let t; act(() => { t = create(el); }); return t; };

afterEach(() => { reduce(false); jest.restoreAllMocks(); });

describe('the set tick', () => {
  const settles = (tree) => tree.root.findAll((n) => n.type === 'Animated.View').length;
  const row = (id, check) => ({ id, check, marker: { kind: 'number', number: 1 }, wells: { weight: 50, reps: 8, state: check === 'logged' ? 'logged' : 'pending' } });
  const table = (rows) => <SetTable rows={rows} onCheck={() => {}} />;

  test('only a set logged on screen settles, through the key hand-over and again after a failed save', () => {
    const tree = render(table([row('s1', 'logged'), row('next', 'next')]));
    expect(settles(tree)).toBe(0); // already logged when first drawn
    act(() => { tree.update(table([row('s1', 'logged'), row('s2', 'logged'), row('next', 'next')])); });
    expect(settles(tree)).toBe(1);
    act(() => { tree.update(table([row('s1', 'logged'), row('s2', 'next')])); });
    expect(settles(tree)).toBe(0);
    act(() => { tree.update(table([row('s1', 'logged'), row('s2', 'logged')])); });
    expect(settles(tree)).toBe(1);
  });

  test('it starts a touch large, and at rest under Reduce Motion', () => {
    const starts = jest.spyOn(reanimated, 'useSharedValue');
    render(<TickSettle><Text>t</Text></TickSettle>);
    expect(starts).toHaveBeenLastCalledWith(1.2);
    reduce(true);
    render(<TickSettle><Text>t</Text></TickSettle>);
    expect(starts).toHaveBeenLastCalledWith(1);
  });
});

describe('swap in place', () => {
  const slot = (id, rowId = `r-${id}`) => ({ exercise: { id }, routineExercise: { id: rowId, recommendedSets: 3 }, sets: [] });
  const swap = (list, index, workingLogged) => {
    const out = swapInList(list, index, {
      exercise: { id: 'new' }, routineExercise: { id: 'x' }, loggedSets: [], workingLogged, plannedSets: 3, newSlotId: 'n1',
      swapInSlot: (entry, { exercise }) => ({ ...entry, exercise, sets: [] }),
    });
    out.list[out.index] = { ...out.list[out.index], _swappedIn: true };
    return out;
  };
  function follow(steps) {
    const seen = [];
    function Probe({ entries, index }) { seen.push(useSwappedIn(entries, index)); return null; }
    let tree;
    steps.forEach(([entries, index]) => act(() => {
      const el = <Probe entries={entries} index={index} />;
      if (tree) tree.update(el); else tree = create(el);
    }));
    return seen;
  }
  const before = [slot('a'), slot('b')];

  test('a real swap before any set, and after sets were logged, both count', () => {
    const plain = swap(before, 0, 0);
    expect(follow([[before, 0], [plain.list, plain.index]])).toEqual([false, true]);
    const split = swap(before, 0, 2);
    expect(split.index).toBe(1);
    expect(follow([[before, 0], [split.list, split.index]])).toEqual([false, true]);
    // The list and the position can land in two renders.
    expect(follow([[before, 0], [split.list, 0], [split.list, 1]])).toEqual([false, false, true]);
  });

  test('moving, returning, adding, removing and first load do not', () => {
    const done = swap(before, 0, 0).list;
    expect(follow([[before, 0], [done, 0], [done, 1], [done, 0]])).toEqual([false, true, false, false]);
    expect(follow([[before, 0], [[...before, slot('c')], 2]])).toEqual([false, false]);
    expect(follow([[before, 0], [[before[1]], 0]])).toEqual([false, false]);
    expect(follow([[[], 0], [done, 0]])).toEqual([false, false]);
  });

  test('fades only when swapped, and not at all under Reduce Motion', () => {
    const wrapped = (swapped) => render(<SwapArrival swapped={swapped}><Text>x</Text></SwapArrival>)
      .root.findAll((n) => n.type === 'Animated.View').length;
    expect(wrapped(true)).toBe(1);
    expect(wrapped(false)).toBe(0);
    reduce(true);
    expect(wrapped(true)).toBe(0);
  });
});

describe('the motion rules', () => {
  test('tokens only, all under 300 ms, and no React Native Animated', () => {
    for (const name of ['TickSettle.js', 'SwapArrival.js']) {
      const src = read(name);
      expect(src).not.toMatch(/\bAnimated\b[^\n]*from 'react-native'/);
      expect(src).not.toMatch(/duration(\(|:\s*)\d/);
      expect(src).not.toMatch(/runOnJS/);
    }
    expect(read('TickSettle.js')).toContain('duration: motion.micro');
    expect(read('SwapArrival.js')).toContain('duration: motion.state');
    expect(read('SwapArrival.js')).not.toMatch(/entering=|FadeIn\./);
    expect(read('..', '..', 'AnimatedRow.js')).toContain('FadeInDown.duration(motion.state)');
    for (const t of [motion.micro, motion.state, motion.exit]) expect(t).toBeLessThan(300);
  });
});
