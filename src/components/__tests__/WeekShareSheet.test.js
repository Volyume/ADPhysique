/**
 * WeekShareSheet: "Share this week" (founder 24-25 Dec 2026). Pins that one sheet offers both forms, the person sees the
 * exact text that leaves, answers start off, and the safety read made at the tap can only take things away.
 */
import { create, act } from 'react-test-renderer';
import { Share } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../store/useAppStore', () => {
  const state = { accessibility: { reduceMotion: true }, userProfile: { scoffScore: 0 } };
  const fn = (selector) => selector(state);
  fn.getState = () => state;
  return { __esModule: true, default: fn };
});
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
const mockLoad = jest.fn();
const mockWithheld = jest.fn();
jest.mock('../../lib/weekShare', () => ({
  ...jest.requireActual('../../lib/weekShare'),
  loadWeekShare: (...a) => mockLoad(...a),
  readWeekShareWithheld: (...a) => mockWithheld(...a),
}));

import WeekShareSheet from '../WeekShareSheet';

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

const WEEK_START = new Date(2026, 11, 14).getTime();
const LIFT = { name: 'Bench Press', exerciseType: 'weight_reps', loadSemantics: 'total' };
const WEEK = {
  weekStart: WEEK_START, finished: true, planned: 1, recoveryWeek: false, workingSets: 1, records: 0,
  sessions: [{ startedAt: WEEK_START, name: 'Push A', durationMinutes: 50, lifts: [{ ...LIFT, sets: [{ weight: 80, actualReps: 8 }] }] }],
  lifts: [{ ...LIFT, best: { weight: 80, reps: 8, e1rm: 100 }, before: null, moved: false, gain: 0 }],
  muscles: [{ key: 'chest', name: 'Chest', sets: 1, share: 1 }],
  training: null, checkin: { energyScore: 4, calsAdherence: 'yes' }, output: null,
};
const flush = () => act(async () => { await new Promise((r) => { setImmediate(r); }); });
async function render(props = {}) {
  const onClose = jest.fn();
  const onShareImage = jest.fn();
  let tree;
  await act(async () => {
    tree = create(<WeekShareSheet visible onClose={onClose} onShareImage={onShareImage} withheld={false} request={{ userId: 'u1', weekStart: WEEK_START }} {...props} />);
  });
  await flush();
  return { tree, onClose, onShareImage };
}
const pressable = (tree, start) => tree.root.findAll((n) => typeof n.props.onPress === 'function' && String(n.props.accessibilityLabel ?? n.props.label ?? '').startsWith(start));
async function press(tree, start) {
  const [row] = pressable(tree, start);
  expect(row).toBeTruthy();
  await act(async () => { row.props.onPress(); });
  await flush();
}
const digest = (tree) => tree.root.findAll((n) => n.props.testID === 'week-digest-text')[0].props.children;

beforeEach(() => {
  jest.clearAllMocks();
  mockLoad.mockResolvedValue(WEEK);
  mockWithheld.mockResolvedValue(false);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
});

test('the image row hands over the week\'s card', async () => {
  const { tree, onShareImage } = await render();
  await press(tree, 'Share an image');
  expect(onShareImage).toHaveBeenCalledWith(expect.objectContaining({ done: 1, sets: 1 }));
  expect(Share.share).not.toHaveBeenCalled();
});

test('the coach summary is shown first, and what is shown is what is sent', async () => {
  const { tree, onClose } = await render();
  await press(tree, 'Send to your coach');
  expect(digest(tree)).toContain('- Bench Press: 80 kg x 8');
  expect(digest(tree)).not.toContain('Energy');
  await press(tree, 'Add Energy');
  expect(digest(tree)).toContain('- Energy: Good');
  const shown = digest(tree);
  await press(tree, 'Share summary');
  expect(Share.share).toHaveBeenCalledWith({ message: shown });
  expect(onClose).toHaveBeenCalledTimes(1);
});

const REASON = 'Your plan is exactly where you left it.';
const REVIEWED = { ...WEEK, output: { hasEnoughData: true, volumeSignal: 0, adjustments: { training: { note: REASON } } } };

test('no food answer is offered, and with nothing withheld the coach\'s reason is there', async () => {
  mockLoad.mockResolvedValue(REVIEWED);
  const { tree } = await render();
  await press(tree, 'Send to your coach');
  expect(pressable(tree, 'Add Calories')).toHaveLength(0);
  expect(pressable(tree, 'Add Energy').length).toBeGreaterThan(0);
  expect(digest(tree)).toContain(REASON);
});

test.each([['the screen', { withheld: true }, false], ['the read on opening', {}, true]])('withheld by %s: no reason in what is shown', async (_by, props, read) => {
  mockLoad.mockResolvedValue(REVIEWED);
  mockWithheld.mockResolvedValue(read);
  const { tree } = await render(props);
  await press(tree, 'Send to your coach');
  expect(digest(tree)).not.toContain(REASON);
});

test('withheld by the read at the tap: the reason shown does not leave', async () => {
  mockLoad.mockResolvedValue(REVIEWED);
  const { tree } = await render();
  await press(tree, 'Send to your coach');
  mockWithheld.mockResolvedValue(true);
  await press(tree, 'Share summary');
  expect(Share.share.mock.calls[0][0].message).not.toContain(REASON);
});

test('an empty week has no image to share, and still has a summary', async () => {
  mockLoad.mockResolvedValue({ ...WEEK, sessions: [], lifts: [], muscles: [], workingSets: 0 });
  const { tree, onShareImage } = await render();
  expect(JSON.stringify(tree.toJSON())).toContain('There are no workouts to show for this week.');
  expect(tree.root.findAll((n) => n.props.label === 'Share an image')[0].props.disabled).toBe(true);
  expect(onShareImage).not.toHaveBeenCalled();
  await press(tree, 'Send to your coach');
  expect(digest(tree)).toContain('No workouts logged this week (1 planned).');
});

test('a week that cannot be read says so and tries again', async () => {
  mockLoad.mockRejectedValueOnce(new Error('x'));
  const { tree } = await render();
  expect(JSON.stringify(tree.toJSON())).toContain('This week could not be read from your phone.');
  await press(tree, 'Try again');
  expect(pressable(tree, 'Share an image').length).toBeGreaterThan(0);
});

test('a share sheet that fails leaves the sheet open and says so', async () => {
  Share.share.mockRejectedValueOnce(new Error('x'));
  const { tree, onClose } = await render();
  await press(tree, 'Send to your coach');
  await press(tree, 'Share summary');
  expect(onClose).not.toHaveBeenCalled();
  expect(JSON.stringify(tree.toJSON())).toContain('The share sheet could not be opened. Try again.');
});

test('a closed sheet reads nothing, and the review drawing again does not read the week twice', async () => {
  const props = { onClose: jest.fn(), onShareImage: jest.fn(), withheld: false };
  const at = (visible) => <WeekShareSheet visible={visible} {...props} request={{ userId: 'u1', weekStart: WEEK_START, output: {} }} />;
  let tree;
  await act(async () => { tree = create(at(false)); });
  expect(mockLoad).not.toHaveBeenCalled();
  await act(async () => { tree.update(at(true)); });
  await flush();
  await act(async () => { tree.update(at(true)); });
  await flush();
  expect(mockLoad).toHaveBeenCalledTimes(1);
});

test('the recap has a row only on a great week, and it opens the recap', async () => {
  const { tree } = await render();
  expect(tree.root.findAll((n) => n.props.label === 'Share your textbook week')).toHaveLength(0);
  const onShareRecap = jest.fn();
  const great = await render({ onShareRecap });
  await press(great.tree, 'Share your textbook week');
  expect(onShareRecap).toHaveBeenCalledTimes(1);
  expect(great.onShareImage).not.toHaveBeenCalled();
});
