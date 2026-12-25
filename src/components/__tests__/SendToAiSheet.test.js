/**
 * SendToAiSheet: "Send to AI" (founder 25 Dec 2026). Pins what a tap does: the message is copied, then handed to the
 * named app on Android or its address opened (iPhone, or the app missing), the phone's share sheet takes over when
 * opening fails or for "Another app", body weight goes in only when it was turned on and may be offered, and nothing at
 * all leaves when the fresh safety read blocks it.
 */
import { create, act } from 'react-test-renderer';
import { Linking, Platform, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { startActivityAsync } from 'expo-intent-launcher';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../store/useAppStore', () => {
  const state = { accessibility: { reduceMotion: true }, userProfile: {} };
  const fn = (selector) => selector(state);
  fn.getState = () => state;
  return { __esModule: true, default: fn };
});
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const mockReadSafety = jest.fn();
jest.mock('../../lib/safetyState', () => ({ readSafetyState: (...a) => mockReadSafety(...a) }));
const mockLoad = jest.fn();
jest.mock('../../lib/feedbackWorkout', () => ({
  loadFeedbackWorkout: (...a) => mockLoad(...a),
  bodyWeightOffered: ({ holdReason, bodyWeightKg }) => !holdReason && bodyWeightKg > 0,
}));
jest.mock('../../lib/askForFeedback/buildFeedbackPrompt', () => ({
  buildFeedbackPrompt: ({ safety, includeBodyWeight }) => (safety?.blocked
    ? { blocked: true }
    : { blocked: false, text: includeBodyWeight ? 'Workout & weight' : 'Workout & sets' }),
}));

import SendToAiSheet from '../SendToAiSheet';
import { SEND_TO_AI_BODY_WEIGHT_KEY } from '../../lib/askForFeedback/bodyWeightPref';

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

const OK = { known: true };
const flush = () => act(async () => { await new Promise((r) => { setImmediate(r); }); });

async function render(props = {}) {
  const onClose = jest.fn();
  let tree;
  await act(async () => {
    tree = create(<SendToAiSheet visible onClose={onClose} safety={OK} holdReason={null} request={{ userId: 'u1', workoutId: 'w1' }} {...props} />);
  });
  await flush();
  return { tree, onClose };
}

const rows = (tree, label) => tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
async function press(tree, label) {
  const [row] = rows(tree, label);
  expect(row).toBeTruthy();
  await act(async () => { row.props.onPress(); });
  await flush();
}

// The link route is the iPhone's, and Android's when the app is missing; the Android tests set it back.
afterAll(() => { Platform.OS = 'android'; });

beforeEach(async () => {
  Platform.OS = 'ios';
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockReadSafety.mockResolvedValue(OK);
  mockLoad.mockResolvedValue({ input: {}, bodyWeightKg: 80, holdReason: null });
});

test('four rows, each a button, and no window with the text', async () => {
  const { tree } = await render();
  for (const label of ['Send to ChatGPT', 'Send to Gemini', 'Send to Claude', 'Send with another app']) {
    expect(rows(tree, label).length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props.accessibilityLabel === label && n.props.accessibilityRole === 'button').length).toBeGreaterThan(0);
  }
  const shown = JSON.stringify(tree.toJSON());
  expect(shown).not.toContain('Workout & sets');
  expect(shown).not.toContain('coach."');
});

test.each([
  ['Send to ChatGPT', 'https://chatgpt.com/?q=Workout%20%26%20sets'],
  ['Send to Gemini', 'https://gemini.google.com/app'],
  ['Send to Claude', 'https://claude.ai/new?q=Workout%20%26%20sets'],
])('%s copies the message, opens its address and closes', async (label, url) => {
  const { tree, onClose } = await render();
  await press(tree, label);
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('Workout & sets');
  expect(Linking.openURL).toHaveBeenCalledWith(url);
  expect(Share.share).not.toHaveBeenCalled();
  expect(startActivityAsync).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test.each([
  ['Send to ChatGPT', 'com.openai.chatgpt', 'com.openai.chatgpt.MainActivity'],
  ['Send to Gemini', 'com.google.android.apps.bard', 'com.google.android.apps.bard.shellapp.BardEntryPointActivity'],
  ['Send to Claude', 'com.anthropic.claude', 'com.anthropic.claude.deeplink.DeepLinkActivity'],
])('Android, %s: copied and handed straight to the app, with no address opened', async (label, packageName, className) => {
  Platform.OS = 'android';
  const { tree, onClose } = await render();
  await press(tree, label);
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('Workout & sets');
  expect(startActivityAsync).toHaveBeenCalledWith('android.intent.action.SEND', {
    type: 'text/plain', packageName, className, extra: { 'android.intent.extra.TEXT': 'Workout & sets' },
  });
  expect(Linking.openURL).not.toHaveBeenCalled();
  expect(Share.share).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('Android with the app missing: the address is opened instead', async () => {
  Platform.OS = 'android';
  startActivityAsync.mockRejectedValueOnce(new Error('no activity'));
  const { tree, onClose } = await render();
  await press(tree, 'Send to Gemini');
  expect(Linking.openURL).toHaveBeenCalledWith('https://gemini.google.com/app');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('Android, body weight turned on: it goes in the direct hand-off', async () => {
  Platform.OS = 'android';
  await AsyncStorage.setItem(SEND_TO_AI_BODY_WEIGHT_KEY, 'true');
  const { tree } = await render();
  await press(tree, 'Send to ChatGPT');
  expect(startActivityAsync.mock.calls[0][1].extra['android.intent.extra.TEXT']).toBe('Workout & weight');
  expect(Linking.openURL).not.toHaveBeenCalled();
});

test('a copy that fails does not stop the app opening', async () => {
  Clipboard.setStringAsync.mockRejectedValueOnce(new Error('no clipboard'));
  const { tree, onClose } = await render();
  await press(tree, 'Send to Claude');
  expect(Linking.openURL).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('an address that will not open falls back to the share sheet', async () => {
  Linking.openURL.mockRejectedValueOnce(new Error('nothing opens it'));
  const { tree, onClose } = await render();
  await press(tree, 'Send to ChatGPT');
  expect(Share.share).toHaveBeenCalledWith({ message: 'Workout & sets' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('"Another app" shares the message', async () => {
  const { tree, onClose } = await render();
  await press(tree, 'Send with another app');
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('Workout & sets');
  expect(Share.share).toHaveBeenCalledWith({ message: 'Workout & sets' });
  expect(startActivityAsync).not.toHaveBeenCalled();
  expect(Linking.openURL).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('a share that fails keeps the sheet open, and it can be tried again', async () => {
  Share.share.mockRejectedValueOnce(new Error('no share'));
  const { tree, onClose } = await render();
  await press(tree, 'Send with another app');
  expect(onClose).not.toHaveBeenCalled();
  await press(tree, 'Send with another app');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('two quick taps send once', async () => {
  const { tree } = await render();
  const [row] = rows(tree, 'Send to ChatGPT');
  await act(async () => { row.props.onPress(); row.props.onPress(); });
  await flush();
  expect(Linking.openURL).toHaveBeenCalledTimes(1);
});

test('body weight turned on: it is in the message and never in the address', async () => {
  await AsyncStorage.setItem(SEND_TO_AI_BODY_WEIGHT_KEY, 'true');
  const { tree } = await render();
  await press(tree, 'Send to ChatGPT');
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('Workout & weight');
  expect(Linking.openURL).toHaveBeenCalledWith('https://chatgpt.com/');
});

test('body weight turned on but held back: left out', async () => {
  await AsyncStorage.setItem(SEND_TO_AI_BODY_WEIGHT_KEY, 'true');
  const { tree } = await render({ holdReason: 'deficit' });
  await press(tree, 'Send to ChatGPT');
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('Workout & sets');
});

test.each(['Send to ChatGPT', 'Send with another app'])('%s: blocked by the read at the tap, nothing leaves', async (label) => {
  mockReadSafety.mockResolvedValue({ blocked: true });
  Platform.OS = 'android';
  const { tree, onClose } = await render();
  await press(tree, label);
  expect(startActivityAsync).not.toHaveBeenCalled();
  expect(Clipboard.setStringAsync).not.toHaveBeenCalled();
  expect(Linking.openURL).not.toHaveBeenCalled();
  expect(Share.share).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('while the message is handed over the rows are disabled and a spinner shows, so a second tap cannot send twice', async () => {
  let release;
  Clipboard.setStringAsync.mockImplementationOnce(() => new Promise((r) => { release = r; }));
  const { tree, onClose } = await render();
  const first = rows(tree, 'Send to ChatGPT')[0];
  await act(async () => { first.props.onPress(); });
  await flush();
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Sending your workout').length).toBeGreaterThan(0);
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Send with another app' && n.props.disabled === true).length).toBeGreaterThan(0);
  await act(async () => { first.props.onPress(); });
  await act(async () => { release(true); });
  await flush();
  expect(Clipboard.setStringAsync).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
});
