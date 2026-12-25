/**
 * Usability round one (2026-12-20), A6 (U-005): the readiness sheet's way through is obvious. Only presentation:
 * the three answers, what is stored and the standing opt-out are unchanged.
 *   - "Tap how you feel to start." sits above the three answers;
 *   - each answer is spoken as one that starts the workout;
 *   - Skip is now a kit tertiary Button "Start without answering" under the cards, with Skip's exact result
 *     (null intent, all-null readiness);
 *   - the opt-out is still the last row.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn(), commit: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: (sel) => sel({ user: { id: 'u1' } }) }));
jest.mock('../BottomSheet', () => ({ __esModule: true, default: ({ children }) => children }));

import SessionIntentSheet from '../SessionIntentSheet';

const NONE = { soreness24hBefore: null, sleepQuality: null, energyScore: null };

function mount() {
  const onConfirm = jest.fn();
  let tree;
  act(() => { tree = create(<SessionIntentSheet visible onClose={jest.fn()} onConfirm={onConfirm} />); });
  return { tree, onConfirm };
}
const byLabel = (tree, label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];

test('the cue, the spoken answers and the start-without-answering button', () => {
  const { tree } = mount();
  const words = tree.root.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
  expect(words).toContain('Tap how you feel to start.');
  expect(words).not.toContain('Skip');
  expect(byLabel(tree, 'Sharp. Energised and ready. Starts the workout.')).toBeTruthy();
  expect(byLabel(tree, 'Average. Normal day, feeling fine. Starts the workout.')).toBeTruthy();
  expect(byLabel(tree, 'Below par. Tired, stressed, or off. Starts the workout.')).toBeTruthy();
});

test('Start without answering is Skip: null intent and no readiness, even with chips tapped', () => {
  const { tree, onConfirm } = mount();
  act(() => { byLabel(tree, 'Add soreness, sleep and energy. Optional.').props.onPress(); }); // founder, 2026-12-23: the detail is opened, not shown
  const chip = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Sleep last night: Good' && typeof n.props.onPress === 'function')[0];
  act(() => { chip.props.onPress(); });
  act(() => { byLabel(tree, 'Start without answering').props.onPress(); });
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onConfirm).toHaveBeenCalledWith(null, NONE);
});

test('an answer still carries the readiness set above it', () => {
  const { tree, onConfirm } = mount();
  act(() => { byLabel(tree, 'Add soreness, sleep and energy. Optional.').props.onPress(); }); // founder, 2026-12-23: the detail is opened, not shown
  act(() => { tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Sleep last night: Good' && typeof n.props.onPress === 'function')[0].props.onPress(); });
  act(() => { byLabel(tree, 'Sharp. Energised and ready. Starts the workout.').props.onPress(); });
  expect(onConfirm).toHaveBeenCalledWith('sharp', { soreness24hBefore: null, sleepQuality: 4, energyScore: null });
});

test('the standing opt-out is still the last control', () => {
  const { tree } = mount();
  const labels = tree.root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string' && typeof n.props.onPress === 'function').map((n) => n.props.accessibilityLabel);
  const uniq = labels.filter((l, i) => labels.indexOf(l) === i);
  // lead ruling 2026-12-23: the screens say "workout".
  expect(uniq[uniq.length - 1]).toBe('Do not ask before each workout');
  expect(uniq.indexOf('Start without answering')).toBeLessThan(uniq.indexOf('Do not ask before each workout'));
});

// Founder, 2026-12-23: 'It seems duplicated and a waste of questions.' One question on show; the detail is opened.
test('the sheet opens with the three answers only; the readiness rows are behind one quiet line', () => {
  const { tree } = mount();
  const has = (label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label).length > 0;
  expect(has('Sharp. Energised and ready. Starts the workout.')).toBe(true);
  expect(has('Sleep last night: Good')).toBe(false);
  act(() => { byLabel(tree, 'Add soreness, sleep and energy. Optional.').props.onPress(); });
  expect(has('Sleep last night: Good')).toBe(true);
  expect(has('Add soreness, sleep and energy. Optional.')).toBe(false);
});

// "Short on time": one quiet row, opened in place, never a second question. There is no row when there is nothing shorter
// to offer, and the version chosen goes with whichever answer starts the workout.
const OPTION = { key: '40', minutes: 40, keep: [], detail: 'Keeps Bench Press 4 sets. Leaves out Curl.' };
const mountShort = (short) => {
  const onConfirm = jest.fn();
  let tree;
  act(() => { tree = create(<SessionIntentSheet visible onClose={jest.fn()} onConfirm={onConfirm} short={short} />); });
  const at = (id) => tree.root.findAll((n) => n.props?.testID === id && typeof n.props.onPress === 'function')[0];
  const tap = (id) => act(() => { at(id).props.onPress(); });
  const say = (label) => act(() => { tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0].props.onPress(); });
  return { onConfirm, at, tap, say };
};

test('nothing shorter to offer: no row', () => {
  expect(mountShort(null).at('volyume-intent-short')).toBeUndefined();
  expect(mountShort({ fullMinutes: 20, options: [] }).at('volyume-intent-short')).toBeUndefined();
});

test('the version chosen goes with the answer that starts the workout', () => {
  const s = mountShort({ fullMinutes: 60, options: [OPTION] });
  expect(s.at('volyume-short-40')).toBeUndefined();
  s.tap('volyume-intent-short');
  expect(s.at('volyume-short-40').props.accessibilityLabel).toBe('About 40 minutes. Keeps Bench Press 4 sets. Leaves out Curl.');
  s.tap('volyume-short-40');
  expect(s.onConfirm).not.toHaveBeenCalled();
  s.say('Sharp. Energised and ready. Starts the workout.');
  expect(s.onConfirm).toHaveBeenCalledWith('sharp', NONE, OPTION);
});

test('back to the full workout sends no version', () => {
  const s = mountShort({ fullMinutes: 60, options: [OPTION] });
  s.tap('volyume-intent-short');
  s.tap('volyume-short-40');
  s.tap('volyume-short-full');
  s.tap('volyume-intent-start-without');
  expect(s.onConfirm).toHaveBeenCalledWith(null, NONE);
});
