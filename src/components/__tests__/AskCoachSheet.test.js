/**
 * AskCoachSheet: "Ask your coach" (founder 25 Dec 2026). Pins what each state shows, that an answer has the coach's own
 * sentences under it, and that the sheet closes itself when nothing may be shown.
 */
import { create, act } from 'react-test-renderer';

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
const mockOpen = jest.fn();
const mockAsk = jest.fn();
jest.mock('../../lib/askCoach/client', () => ({ openAskCoach: (...a) => mockOpen(...a), askListed: (...a) => mockAsk(...a) }));
// The hook the sheet takes its floor from reads this module; the block at the end draws the hook's place.
const mockOpenText = jest.fn();
const mockPeek = jest.fn();
jest.mock('../../lib/askCoach/coachText', () => ({ openCoachText: (...a) => mockOpenText(...a), peekCoachSlot: (...a) => mockPeek(...a), SHOW_WITHIN_MS: 4000 }));

import AskCoachSheet from '../AskCoachSheet';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COACH_WORDS_KEY, askForCoachWords, readCoachWords } from '../../lib/askCoach/consent';
import CoachWordsNotice from '../CoachWordsNotice';
import BottomSheet from '../BottomSheet';
import { ASK_COACH_TITLE, FROM_COACH, LINES, REFUSED, WORDS_NOTICE } from '../../lib/askCoach/copy';
import { CHECKING } from '../../lib/askCoach/checkingLines';
import useCoachText, { CHECKING_FLOOR_MS, DECIDE_WITHIN_MS } from '../../hooks/useCoachText';
import CoachWords, { coachWordsHeight } from '../CoachWords';
import { designRoleSize } from '../../styles/designRole';
import { Dimensions, Text, View } from 'react-native';
import useAppStore from '../../store/useAppStore';

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

const CANDIDATES = [
  { label: 'Bench Press', value: 'Bench Press: your coach kept the weight.', kind: 'why', rank: 0, lift: 'Bench Press', move: 'held' },
  { label: 'This workout', value: 'This workout: all planned sets done.', kind: 'result', rank: 1 },
  { label: 'Bench Press', value: 'Bench Press: last time you did it.', kind: 'past', rank: 3, lift: 'Bench Press' },
];
const FACT = { id: 'f1', label: 'Bench Press', value: CANDIDATES[0].value };
const SUGGESTED = 'Why these weights?';
const OTHER = 'How did this workout go?';
const flush = () => act(async () => { await new Promise((r) => { setImmediate(r); }); });

async function render(props = {}) {
  const onClose = jest.fn();
  const element = (over = {}) => <AskCoachSheet visible onClose={onClose} surface="summary" userId="u1" units="kg" request={{ workoutId: 'w1' }} {...props} {...over} />;
  let tree;
  await act(async () => { tree = create(element()); });
  await flush();
  return { tree, onClose, update: (over) => act(async () => { tree.update(element(over)); }) };
}

function strings(node, out = []) {
  if (node == null) return out;
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => strings(n, out));
  else strings(node.children, out);
  return out;
}
const text = (tree) => strings(tree.toJSON()).join('\n').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/\u2011/g, '-');
const buttons = (tree, label) => tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
const spinner = (tree, label) => tree.root.findAll((n) => n.props.accessibilityLabel === label).length > 0;
async function press(tree, label) {
  expect(buttons(tree, label).length).toBeGreaterThan(0);
  await act(async () => { buttons(tree, label)[0].props.onPress(); });
  await flush();
}
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.setItem(COACH_WORDS_KEY, JSON.stringify({ answered: true, off: false }));
  mockOpen.mockResolvedValue({ candidates: CANDIDATES });
  mockAsk.mockResolvedValue({ kind: 'answer', words: 'It is held on purpose.', cited: [FACT] });
});

const noInput = (tree) => {
  expect(tree.root.findAll((n) => typeof n.props.onChangeText === 'function' || typeof n.props.onSubmitEditing === 'function')).toHaveLength(0);
  expect(buttons(tree, 'Send your question')).toHaveLength(0);
};

test('open: the title and the listed questions; no line about wording, nothing to type into', async () => {
  const { tree } = await render();
  const shown = text(tree);
  for (const line of [ASK_COACH_TITLE, SUGGESTED, OTHER]) expect(shown).toContain(line);
  expect(shown).not.toMatch(/Worded|\bAI\b|language model/);
  expect(shown).not.toMatch(/Send|Type a question|Ask something else/);
  noInput(tree);
  expect(shown).not.toContain(FROM_COACH);
  expect(mockAsk).not.toHaveBeenCalled();
});

test('a question goes by its id; the answer sits above the rest, with the coach\'s own sentence under it', async () => {
  let answer;
  mockAsk.mockReturnValue(new Promise((r) => { answer = r; }));
  const { tree } = await render();
  await press(tree, SUGGESTED);
  expect(mockAsk).toHaveBeenCalledWith({ surface: 'summary', userId: 'u1', questionId: 'today_weight', units: 'kg', candidates: CANDIDATES });
  // Reduced motion (this file's store): no lines.
  expect(text(tree)).not.toContain(CHECKING.sets);
  await press(tree, OTHER);
  expect(mockAsk).toHaveBeenCalledTimes(1);
  await act(async () => { answer({ kind: 'answer', words: 'It is held on purpose.', cited: [FACT] }); });
  const lines = text(tree).split('\n');
  const at = [ASK_COACH_TITLE, SUGGESTED, 'It is held on purpose.', FROM_COACH, FACT.value, OTHER].map((l) => lines.indexOf(l));
  expect(at).not.toContain(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(buttons(tree, SUGGESTED)).toHaveLength(0);
  noInput(tree);
});

describe('the steps, with motion on', () => {
  beforeEach(() => { useAppStore.getState().accessibility.reduceMotion = false; jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] }); });
  afterEach(() => { useAppStore.getState().accessibility.reduceMotion = true; jest.useRealTimers(); });

  test('the sheet shows them for at least the floor, then the answer', async () => {
    const { tree } = await render();
    await press(tree, SUGGESTED);
    expect(text(tree)).toContain(CHECKING.sets);
    expect(text(tree)).not.toContain('It is held on purpose.');
    await act(async () => { jest.advanceTimersByTime(CHECKING_FLOOR_MS); });
    await flush();
    expect(text(tree)).toContain('It is held on purpose.');
    expect(text(tree)).not.toContain(CHECKING.sets);
  });
});

test.each([
  ['offline', { kind: 'offline' }, LINES.offline, false],
  ['the month used up', { kind: 'cap', resetsOn: '2027-01-01' }, LINES.cap, false],
  ['service down', { kind: 'unavailable', facts: [FACT] }, LINES.unavailable, true],
  ['service down with nothing to show', { kind: 'unavailable', facts: [] }, LINES.unavailableNoFacts, false],
  ['a refused topic', { kind: 'refusedTopic', topic: 'injury' }, REFUSED.injury, false],
  ['a topic the server refused', { kind: 'refusedTopic', topic: null }, LINES.offTopic, false],
  ['off topic', { kind: 'offTopic' }, LINES.offTopic, false],
  ['words that could not be shown', { kind: 'fallback', facts: [FACT] }, LINES.fallback, true],
])('%s: its line, and the coach\'s sentences only where the line says so', async (_name, result, line, withFacts) => {
  mockAsk.mockResolvedValue(result);
  const { tree } = await render();
  await press(tree, SUGGESTED);
  expect(text(tree)).toContain(line);
  expect(text(tree).includes(FROM_COACH)).toBe(withFacts);
  expect(text(tree).includes(FACT.value)).toBe(withFacts);
});

test('withheld on opening or at the question: the sheet closes and shows nothing', async () => {
  mockOpen.mockResolvedValue({ withheld: true });
  const first = await render();
  expect(first.onClose).toHaveBeenCalledTimes(1);
  expect(text(first.tree)).not.toContain(SUGGESTED);

  mockOpen.mockResolvedValue({ candidates: CANDIDATES });
  mockAsk.mockResolvedValue({ kind: 'withheld' });
  const second = await render();
  await press(second.tree, SUGGESTED);
  expect(second.onClose).toHaveBeenCalledTimes(1);
  expect(text(second.tree)).not.toContain(FROM_COACH);
});

test('a read that failed offers one more try', async () => {
  mockOpen.mockResolvedValueOnce({ failed: true });
  const { tree } = await render();
  expect(text(tree)).toContain('This workout could not be read from your phone.');
  await press(tree, 'Try again');
  expect(text(tree)).toContain(SUGGESTED);
});

test('an answer that arrives after the sheet was closed goes nowhere, and the next opening can ask', async () => {
  let answer;
  mockAsk.mockReturnValueOnce(new Promise((r) => { answer = r; }));
  const { tree, onClose, update } = await render();
  await press(tree, SUGGESTED);
  await update({ visible: false });
  await update({ visible: true });
  await flush();
  await act(async () => { answer({ kind: 'withheld' }); });
  expect(onClose).not.toHaveBeenCalled();
  await press(tree, SUGGESTED);
  expect(text(tree)).toContain('It is held on purpose.');
});

test('facts the screen has read already: the questions are there at once, and the fresh check still closes the sheet', async () => {
  let opened;
  mockOpen.mockReturnValue(new Promise((r) => { opened = r; }));
  const { tree, onClose } = await render({ prepared: CANDIDATES });
  expect(text(tree)).toContain(SUGGESTED);
  expect(spinner(tree, 'Getting your workout')).toBe(false);
  expect(mockOpen).toHaveBeenCalledTimes(1);
  await act(async () => { opened({ withheld: true }); });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('none read yet: the spinner', async () => {
  mockOpen.mockReturnValue(new Promise(() => {}));
  const { tree } = await render();
  expect(spinner(tree, 'Getting your workout')).toBe(true);
});

test('an answer is announced when it comes, on both phones', async () => {
  const RN = require('react-native');
  const before = RN.AccessibilityInfo;
  const announce = jest.fn();
  RN.AccessibilityInfo = { ...before, announceForAccessibility: announce };
  const { tree } = await render();
  await press(tree, SUGGESTED);
  expect(announce).toHaveBeenCalledWith('It is held on purpose.');
  RN.AccessibilityInfo = before;
});

describe('before the notice is answered', () => {
  beforeEach(async () => { await AsyncStorage.removeItem(COACH_WORDS_KEY); });

  test('a question shows the notice in the sheet, sends nothing, and goes once OK is pressed', async () => {
    const RN = require('react-native');
    const before = { info: RN.AccessibilityInfo, handle: RN.findNodeHandle };
    const focus = jest.fn();
    RN.AccessibilityInfo = { ...before.info, setAccessibilityFocus: focus };
    RN.findNodeHandle = () => 7;
    const { tree, onClose } = await render();
    expect(text(tree)).not.toContain(WORDS_NOTICE.title);
    await press(tree, SUGGESTED);
    for (const line of [WORDS_NOTICE.title, WORDS_NOTICE.body]) expect(text(tree)).toContain(line);
    expect(mockAsk).not.toHaveBeenCalled();
    // It replaced what was in the sheet, so a screen reader is moved to its title.
    expect(focus).toHaveBeenCalledWith(7);
    await press(tree, WORDS_NOTICE.ok);
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(text(tree)).toContain('It is held on purpose.');
    expect(onClose).not.toHaveBeenCalled();
    expect(await readCoachWords()).toEqual({ answered: true, off: false });
    RN.AccessibilityInfo = before.info;
    RN.findNodeHandle = before.handle;
  });

  test('"Turn this off" closes the sheet with nothing sent', async () => {
    const { tree, onClose } = await render();
    await press(tree, SUGGESTED);
    await press(tree, WORDS_NOTICE.off);
    expect(mockAsk).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(await readCoachWords()).toEqual({ answered: true, off: true });
  });
});

// The root host of the same notice, for a note that is about to be sent: what each way out of it stores and answers.
describe('CoachWordsNotice', () => {
  const settled = () => act(async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => { setImmediate(r); }); }); // eslint-disable-line no-await-in-loop
  beforeEach(async () => { await AsyncStorage.removeItem(COACH_WORDS_KEY); });

  async function open() {
    let tree;
    await act(async () => { tree = create(<CoachWordsNotice />); });
    const sheet = () => tree.root.findByType(BottomSheet);
    expect(sheet().props.visible).toBe(false);
    let answer;
    await act(async () => { answer = askForCoachWords(); });
    await settled();
    expect(sheet().props.visible).toBe(true);
    return { tree, sheet, answer };
  }
  const press = async (tree, label) => {
    const [button] = tree.root.findAll((n) => n.props.title === label && typeof n.props.onPress === 'function');
    await act(async () => { button.props.onPress(); });
    await settled();
  };

  test.each([
    ['OK', WORDS_NOTICE.ok, true, { answered: true, off: false }],
    ['Turn this off', WORDS_NOTICE.off, false, { answered: true, off: true }],
  ])('%s: stored, answered and closed', async (_name, label, expected, stored) => {
    const { tree, sheet, answer } = await open();
    await press(tree, label);
    expect(await answer).toBe(expected);
    expect(await readCoachWords()).toEqual(stored);
    expect(sheet().props.visible).toBe(false);
  });

  test('closed with neither button: nothing is stored and nothing may be sent', async () => {
    const { sheet, answer } = await open();
    await act(async () => { sheet().props.onClose(); });
    await settled();
    expect(await answer).toBe(false);
    expect(await readCoachWords()).toEqual({ answered: false, off: false });
    expect(sheet().props.visible).toBe(false);
  });
});

// The place held for one of the coach's own texts (founder 25 Dec 2026: never shift or delay a screen): whether it exists
// is decided before the content is first drawn, the screen around it is laid out the same whether the text arrives, fails
// or runs late, and nothing is put into a screen that drew without it.
describe('the place held for the coach\'s own text', () => {
  const ENGINE = 'Bench Press: your coach kept the weight.';
  const WORDS = 'Your coach is holding the Bench Press while your reps build.';
  const STEPS = [CHECKING.sets, CHECKING.next];
  const SLOT = { words: null, headline: ENGINE };
  const ABOUT = { kind: 'note', userId: 'u1', id: 'w1' };

  const later = async (ms) => { await act(async () => { jest.advanceTimersByTime(ms); }); await flush(); };

  beforeEach(() => {
    useAppStore.getState().accessibility.reduceMotion = false;
    mockPeek.mockReturnValue(null);
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  });
  afterEach(() => { useAppStore.getState().accessibility.reduceMotion = true; jest.useRealTimers(); });

  function Screen({ waits = true, enabled = true, keptOnly = false, holdMs = null }) {
    const out = useCoachText(enabled, ABOUT, { waits, keptOnly, holdMs });
    if (out.pending) return <Text>loading</Text>;
    return (
      <View>
        <Text>above</Text>
        {keptOnly ? <CoachWords words={out.words} lines={3} /> : <CoachWords {...out} lines={5} />}
        <Text>below</Text>
      </View>
    );
  }
  const open = async (props) => {
    let tree;
    await act(async () => { tree = create(<Screen {...props} />); });
    await flush();
    return tree;
  };

  /** The drawn tree with what is laid over the place taken out: all that takes part in layout. */
  function layoutOf(node) {
    if (node == null || typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(layoutOf);
    const { children, props, type } = node;
    return { type, style: props.style, children: props.testID === 'coach-words-place' ? 'laid over' : layoutOf(children) };
  }
  function inPlace(tree) {
    const out = [];
    const walk = (n) => { if (typeof n === 'string') out.push(n); else n.children?.forEach(walk); };
    tree.root.findAll((n) => n.props.testID === 'coach-words-place' && typeof n.type === 'string').forEach(walk);
    return out.join('|');
  }

  /** A fresh request that lines up and is then left to the test. */
  function fresh() {
    const call = {};
    mockOpenText.mockImplementation(({ onChecking }) => {
      const result = new Promise((r) => { call.done = r; });
      Promise.resolve().then(() => onChecking(STEPS));
      return { slot: Promise.resolve(SLOT), result };
    });
    return call;
  }

  test('the screen is laid out the same while waiting, with the words, after a failure and past the time', async () => {
    const shots = [];
    const places = [];
    const shot = (tree) => { shots.push(JSON.stringify(layoutOf(tree.toJSON()))); places.push(inPlace(tree)); };

    let call = fresh();
    let tree = await open();
    shot(tree);
    await act(async () => { call.done({ words: WORDS, stored: false }); });
    await later(CHECKING_FLOOR_MS);
    shot(tree);

    call = fresh();
    tree = await open();
    await act(async () => { call.done(null); });
    await later(CHECKING_FLOOR_MS);
    shot(tree);

    call = fresh();
    tree = await open();
    await later(4000);
    shot(tree);
    // Later words are kept for the next opening, not swapped in.
    await act(async () => { call.done({ words: WORDS, stored: false }); });
    await later(5000);
    shot(tree);

    expect(places).toEqual([CHECKING.sets, WORDS, ENGINE, ENGINE, ENGINE]);
    // Re-pinned 25 Dec 2026: the full height is held only while waiting. A short sentence left a large gap, so once the
    // outcome is known the place takes the height of what is shown (CoachWords.height.test.js).
    const held = `"height":${coachWordsHeight(5, Dimensions.get('window').fontScale)}`;
    expect(shots[0]).toContain(held);
    expect(new Set(shots.slice(2)).size).toBe(1);
    expect(shots[2]).not.toContain(held);
  });

  // The workout summary (emulator, 25 Dec 2026: about 230 px of blank for eleven seconds).
  test('held no longer than the limit while this phone is still being read, then the sentence, then the late words', async () => {
    let decide;
    let done;
    mockPeek.mockReturnValue({ words: null, headline: null });
    mockOpenText.mockReturnValue({ slot: new Promise((r) => { decide = r; }), result: new Promise((r) => { done = r; }) });
    const tree = await open({ waits: false, holdMs: 2500 });
    const held = `"height":${coachWordsHeight(5, Dimensions.get('window').fontScale)}`;
    const drawn = () => JSON.stringify(layoutOf(tree.toJSON()));
    expect(drawn()).toContain(held);
    await later(2500);
    expect(drawn()).not.toContain(held);
    expect(inPlace(tree)).toBe('');
    await act(async () => { decide({ words: null, headline: ENGINE }); });
    await flush();
    expect(inPlace(tree)).toBe(ENGINE);
    expect(drawn()).not.toContain(held);
    await later(9000);
    await act(async () => { done({ words: WORDS, stored: false }); });
    await flush();
    // Counted out of sight: the sentence stays and the place does not open up again.
    expect(inPlace(tree)).toBe(`${ENGINE}|${WORDS}`);
    expect(drawn()).not.toContain(held);
    await act(async () => {
      tree.root.find((n) => typeof n.type === 'string' && n.props.onTextLayout).props.onTextLayout({ nativeEvent: { lines: [{}, {}] } });
    });
    expect(inPlace(tree)).toBe(WORDS);
    expect(drawn()).not.toContain(held);
  });

  test('the workout summary holds its place no longer than that', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'screens', 'WorkoutSummaryScreen.js'), 'utf8');
    expect(src).toContain('holdMs: HOLD_AT_MOST_MS,');
    expect(require('../../hooks/useCoachText').HOLD_AT_MOST_MS).toBe(2500);
  });

  test('five lines of the screen\'s body text, scaled with the text and no further than the text itself is', () => {
    const { lineHeight, cap } = designRoleSize('body');
    expect(coachWordsHeight(5, 1)).toBe(lineHeight * 5);
    expect(coachWordsHeight(3, 1)).toBe(lineHeight * 3);
    expect(coachWordsHeight(5, cap + 1)).toBe(coachWordsHeight(5, cap));
  });

  test('words that need a sixth line are never shown: the engine\'s sentence, itself held to five, in the same place', async () => {
    mockOpenText.mockReturnValue({ slot: Promise.resolve({ words: WORDS, headline: ENGINE }), result: Promise.resolve({ words: WORDS, stored: true }) });
    const tree = await open();
    const before = JSON.stringify(layoutOf(tree.toJSON()));
    const drawn = () => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onTextLayout === 'function')[0];
    const unseen = () => [drawn().props.style].flat(Infinity).some((s) => s?.opacity === 0);
    expect(unseen()).toBe(true);
    await act(async () => { drawn().props.onTextLayout({ nativeEvent: { lines: new Array(5).fill({}) } }); });
    expect(unseen()).toBe(false);
    expect(inPlace(tree)).toBe(WORDS);
    await act(async () => { drawn().props.onTextLayout({ nativeEvent: { lines: new Array(6).fill({}) } }); });
    expect(inPlace(tree)).toBe(ENGINE);
    expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props.numberOfLines === 5).length).toBeGreaterThan(0);
    expect(JSON.stringify(layoutOf(tree.toJSON()))).toBe(before);
  });

  test('reduced motion: no lines, the place held while waiting, then the words or the engine\'s sentence', async () => {
    useAppStore.getState().accessibility.reduceMotion = true;
    const call = fresh();
    const tree = await open();
    const empty = JSON.stringify(layoutOf(tree.toJSON()));
    expect(inPlace(tree)).toBe('');
    await act(async () => { call.done(null); });
    await flush();
    expect(inPlace(tree)).toBe(ENGINE);
    // Re-pinned 25 Dec 2026: the held height goes at once when the outcome is known (it was kept, leaving a gap).
    const held = `"height":${coachWordsHeight(5, Dimensions.get('window').fontScale)}`;
    expect(empty).toContain(held);
    expect(JSON.stringify(layoutOf(tree.toJSON()))).not.toContain(held);
  });

  test('a screen with a loading state keeps it until the place is decided, and never longer than the limit', async () => {
    let decide;
    mockOpenText.mockReturnValue({ slot: new Promise((r) => { decide = r; }), result: new Promise(() => {}) });
    const tree = await open();
    expect(tree.toJSON().children).toEqual(['loading']);
    await act(async () => { decide({ words: WORDS, headline: ENGINE }); });
    await flush();
    expect(inPlace(tree)).toBe(WORDS);

    mockOpenText.mockReturnValue({ slot: new Promise(() => {}), result: new Promise(() => {}) });
    const stuck = await open();
    await later(DECIDE_WITHIN_MS);
    expect(JSON.stringify(stuck.toJSON())).not.toMatch(/loading|coach-words-place/);
  });

  test('a screen with none, and nothing read before: no place, and the words are not put in when they come', async () => {
    mockOpenText.mockReturnValue({ slot: Promise.resolve({ words: WORDS, headline: ENGINE }), result: Promise.resolve({ words: WORDS, stored: true }) });
    const tree = await open({ waits: false });
    await later(5000);
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/coach-words-place|holding/);
    expect(mockOpenText).toHaveBeenCalled();
  });

  test('a screen with none, read before: the place is in the first draw, filled once this visit\'s read passes it', async () => {
    mockPeek.mockReturnValue({ words: WORDS, headline: ENGINE });
    let decide;
    mockOpenText.mockReturnValue({ slot: new Promise((r) => { decide = r; }), result: new Promise(() => {}) });
    const tree = await open({ waits: false });
    const first = JSON.stringify(layoutOf(tree.toJSON()));
    expect(first).toContain('"height"');
    expect(inPlace(tree)).toBe('');
    await act(async () => { decide({ words: WORDS, headline: ENGINE }); });
    await flush();
    expect(inPlace(tree)).toBe(WORDS);
    expect(JSON.stringify(layoutOf(tree.toJSON()))).toBe(first);
  });

  test('nothing left to ask (offline, or asked before): no new place, and a remembered one holds the engine\'s sentence', async () => {
    mockOpenText.mockReturnValue({ slot: Promise.resolve({ words: null, headline: ENGINE, spent: true }), result: Promise.resolve(null) });
    expect(JSON.stringify((await open()).toJSON())).not.toContain('coach-words-place');
    mockPeek.mockReturnValue({ words: WORDS, headline: ENGINE });
    expect(inPlace(await open({ waits: false }))).toBe(ENGINE);
  });

  test('a single line shows kept words only, and never puts a fresh one in', async () => {
    mockOpenText.mockReturnValue({ slot: Promise.resolve({ words: null, headline: ENGINE }), result: Promise.resolve({ words: WORDS, stored: false }) });
    const none = await open({ keptOnly: true });
    await later(5000);
    expect(JSON.stringify(none.toJSON())).not.toMatch(/coach-words-place|holding/);

    mockOpenText.mockReturnValue({ slot: Promise.resolve({ words: WORDS, headline: ENGINE }), result: Promise.resolve({ words: WORDS, stored: true }) });
    expect(JSON.stringify((await open({ keptOnly: true })).toJSON())).toContain(WORDS);
  });

  test('not enabled: nothing is read and there is no place', async () => {
    const tree = await open({ enabled: false });
    expect(mockOpenText).not.toHaveBeenCalled();
    expect(JSON.stringify(tree.toJSON())).not.toContain('coach-words-place');
  });
});

// The height of that place (25 Dec 2026): held at its full lines only while waiting; once the outcome is known it slides
// to what is shown, snaps under reduced motion, and one that never waited is natural from the first frame. The shared
// reanimated mock drops animated styles, so the slide is read from the timing it starts.
describe('the height of the coach\'s place', () => {
  const ENGINE = 'Bench Press: your coach kept the weight.';
  const WORDS = 'Your coach is holding the Bench Press while your reps build.';
  const full = () => coachWordsHeight(6, Dimensions.get('window').fontScale);
  const WAITING = { exists: true, waiting: true, lines: 6 };
  const SETTLED = { exists: true, engine: ENGINE, lines: 6 };
  let timing;

  beforeEach(() => {
    useAppStore.getState().accessibility.reduceMotion = false;
    timing = jest.spyOn(require('react-native-reanimated'), 'withTiming');
  });
  afterEach(() => { timing.mockRestore(); useAppStore.getState().accessibility.reduceMotion = true; });

  const heldAt = (tree) => Object.assign({}, ...[tree.root.find((n) => n.props.testID === 'coach-words-place' && typeof n.type === 'string').props.style].flat(Infinity).filter(Boolean)).height;
  const layout = async (tree, height) => act(async () => {
    tree.root.find((n) => typeof n.type === 'string' && n.props.onLayout).props.onLayout({ nativeEvent: { layout: { height } } });
  });
  const draw = async (props) => {
    let tree;
    await act(async () => { tree = create(<CoachWords {...props} />); });
    const update = (next) => act(async () => { tree.update(<CoachWords {...next} />); });
    return { tree, update };
  };

  test('waiting holds the whole place, whatever is in it', async () => {
    const { tree } = await draw(WAITING);
    await layout(tree, 0);
    expect(heldAt(tree)).toBe(full());
    expect(timing).not.toHaveBeenCalled();
  });

  test('a short sentence once settled: the hold goes and it slides to its own height', async () => {
    const { tree, update } = await draw({ ...WAITING, checking: { lines: ['One', 'Two'] } });
    await layout(tree, 40);
    await update(SETTLED);
    await layout(tree, 24);
    expect(heldAt(tree)).toBeUndefined();
    expect(timing).toHaveBeenLastCalledWith(24, expect.objectContaining({ duration: 200 }));
  });

  test('arrived words keep the place until their lines are counted, then it moves once', async () => {
    const { tree, update } = await draw(WAITING);
    await update({ exists: true, words: WORDS, lines: 6 });
    await layout(tree, 48);
    expect(heldAt(tree)).toBe(full());
    expect(timing).not.toHaveBeenCalled();
    await act(async () => {
      tree.root.find((n) => typeof n.type === 'string' && n.props.onTextLayout).props.onTextLayout({ nativeEvent: { lines: [{}, {}] } });
    });
    expect(heldAt(tree)).toBeUndefined();
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenLastCalledWith(48, expect.anything());
  });

  test.each([['the engine\'s sentence', SETTLED], ['kept words', { words: WORDS, lines: 3 }]])('never waited, %s: natural from the first frame', async (_name, props) => {
    const { tree } = await draw(props);
    await layout(tree, 24);
    expect(heldAt(tree)).toBeUndefined();
    expect(timing).not.toHaveBeenCalled();
  });

  test('reduced motion: waiting holds, then it snaps to natural with no animation', async () => {
    useAppStore.getState().accessibility.reduceMotion = true;
    const { tree, update } = await draw(WAITING);
    expect(heldAt(tree)).toBe(full());
    await update(SETTLED);
    await layout(tree, 24);
    expect(heldAt(tree)).toBeUndefined();
    expect(timing).not.toHaveBeenCalled();
  });
});
