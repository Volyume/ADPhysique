/**
 * LOC-1083 (LOC-855 round 2f): the pass 5 render minors X1, X2, X3 and M7 (M1 is pinned in Toast.slot.test.js).
 * Each case is written to fail on dd306f4b3.
 *
 * D248 (last block): the demonstration's sound control. Muted on mount, the narration asked for only on a press,
 * and the audio mode given back when sound ends.
 *
 *   X1  the logger's subtitle reads "Back · Barbell · 3 × 6–10 reps", the muscle and equipment from the ONE producer
 *       the exercise detail's header also uses (lib/exerciseDisplay exerciseMetaLine), not a second formatter;
 *   X2  Guide's prescription is a plain line, not a panel with a check glyph;
 *   X3  a History set tile writes "75 kg" through the one weight producer at the one figure size, with no small unit;
 *   M7  the shared SearchBar field is one line, left-aligned (the harness drew a long placeholder as 3 centred lines).
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');

const mockMode = jest.fn(async () => {});
const mockSound = {
  setStatusAsync: jest.fn(async () => {}),
  getStatusAsync: jest.fn(async () => ({ isLoaded: true, positionMillis: 0, durationMillis: 26000 })),
  unloadAsync: jest.fn(async () => {}),
};
const mockCreate = jest.fn(async () => ({ sound: mockSound }));
const mockVideoSeek = jest.fn(async () => {});

jest.mock('expo-av', () => {
  const React = require('react');
  return {
    Video: React.forwardRef((props, ref) => {
      React.useImperativeHandle(ref, () => ({ setStatusAsync: mockVideoSeek }));
      return React.createElement('Video', props);
    }),
    ResizeMode: { COVER: 'cover' },
    Audio: { setAudioModeAsync: (m) => mockMode(m), Sound: { createAsync: (...a) => mockCreate(...a) } },
    InterruptionModeIOS: { MixWithOthers: 0, DuckOthers: 2 },
    InterruptionModeAndroid: { DuckOthers: 2 },
  };
});
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../../lib/exerciseLoops', () => ({
  ...jest.requireActual('../../lib/exerciseLoops'),
  getDemonstration: jest.fn(async () => ({
    kind: 'video', videoUri: '/c/a.mp4', audioPath: 'v2/a.m4a', cuesPath: 'v2/a.json', seconds: 26.6,
    cues: { setup: [0, 4.83], execution: [4.83, 15.03] },
  })),
  ensureNarration: jest.fn(async () => '/c/a.m4a'),
  ensureLoop: jest.fn(async () => null),
  isOffline: jest.fn(async () => false),
  discardLoop: jest.fn(async () => {}),
}));

jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light' }),
}));

import { exerciseMetaLine } from '../../lib/exerciseDisplay';
import GuideBody from '../workout/exerciseDetail/GuideBody';
import { SetCell } from '../workout/exerciseDetail/parts';
import SearchBar from '../SearchBar';
import ExerciseLoop from '../exercise/ExerciseLoop';
import { discardLoop, ensureLoop, ensureNarration, getDemonstration } from '../../lib/exerciseLoops';
import useAppStore from '../../store/useAppStore';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', '..', rel), 'utf8');
const textOf = (n) => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(textOf).join('') : textOf(n.children));
const mount = (el) => { let t; act(() => { t = create(el); }); return t; };

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('X1: the muscle and equipment line has one producer', () => {
  test('"Back · Barbell", the parts left out when unknown', () => {
    expect(exerciseMetaLine({ primaryMuscle: 'back', equipmentCategory: 'barbell' })).toBe('Back · Barbell');
    expect(exerciseMetaLine({ primaryMuscle: 'back' })).toBe('Back');
    expect(exerciseMetaLine({ equipmentCategory: 'barbell' })).toBe('Barbell');
    expect(exerciseMetaLine({})).toBeNull();
    expect(exerciseMetaLine(null)).toBeNull();
  });

  test('the detail screen and the logger both read it; neither builds the line by hand', () => {
    const detail = read('screens/WorkoutExerciseDetailScreen.js');
    const logger = read('screens/ActiveWorkoutScreen.js');
    expect(detail).toMatch(/exerciseMetaLine\(exercise\)/);
    expect(logger).toMatch(/exerciseMetaLine\(exercise\)/);
    expect(detail).not.toMatch(/MUSCLE_DISPLAY_NAMES|equipmentDisplayLabel/);
    expect(logger).not.toMatch(/MUSCLE_DISPLAY_NAMES|equipmentDisplayLabel/);
  });

  test('the logger subtitle is sets × range with an en dash, after the muscle and equipment', () => {
    const logger = read('screens/ActiveWorkoutScreen.js');
    // RE-POINTED (LOC-1115): "sets × range" is written by formatSetsByReps (lib/displayFormat.js), the one producer
    // format.numerals.test.js allows to hold a hand-built "× ${".
    expect(logger).toMatch(/`\$\{formatSetsByReps\(targetSets, prescribedReps\)\} reps`/);
    expect(read('lib/displayFormat.js')).toMatch(/`\$\{sets\} × \$\{reps\}`/);
    expect(logger).toMatch(/formatRange\(prescribedBand\.min, prescribedBand\.max\)/);
  });
});

describe('X2: the Guide prescription is plain text', () => {
  test('"3 sets · 6–10 reps" with no panel and no check glyph', () => {
    const tree = mount(<GuideBody exercise={{ id: 'x', name: 'Bench' }} routineExercise={{ recommendedSets: 3, recommendedRepsMin: 6, recommendedRepsMax: 10 }} />);
    expect(textOf(tree.toJSON()).replace(/\u00A0/g, ' ').replace(/\u2060/g, '')).toContain('3 sets · 6–10 reps');
    const line = tree.root.find((n) => n.props.testID === 'volyume-guide-prescription');
    expect(typeof line.type).not.toBe('undefined');
    expect(tree.root.findAll((n) => n.props && n.props.name === 'check')).toHaveLength(0);
    expect(tree.root.findAll((n) => typeof n.type === 'string' && (n.type === 'Ionicons' || n.props.viewBox))).toHaveLength(0);
  });
});

describe('X3: a History set tile writes its weight at one size', () => {
  test('"75 kg" is drawn by the one figure producer, no unit set small beside it', () => {
    const tree = mount(<SetCell set={{ weight: 75, reps: 8, rir: 3 }} number={1} units="kg" testID="c" />);
    const text = textOf(tree.toJSON()).replace(/ /g, ' ');
    expect(text).toContain('75');
    expect(text).toContain('kg');
    // Every piece of the weight (figure and unit) carries the same font size.
    // The weight and its unit are one run of text at one size, inside the one figure component.
    const figure = tree.root.find((n) => n.props.testID === 'display-figure');
    expect(figure.props.accessibilityLabel.replace(/\u00A0/g, ' ')).toBe('75 kg');
    const runs = figure.findAll((n) => n.type === 'Text');
    expect(runs.length).toBeGreaterThan(0);
    expect(new Set(runs.map((n) => StyleSheet.flatten(n.props.style).fontSize)).size).toBe(1);
  });

  test('the cell has no separate small-unit Type any more', () => {
    expect(read('components/workout/exerciseDetail/parts.js')).not.toMatch(/\{` \$\{units\}`\}/);
  });
});

describe('M7: the SearchBar field is one line, left-aligned', () => {
  test('a long placeholder keeps one line and the left edge', () => {
    const tree = mount(<SearchBar value="" onChangeText={() => {}} placeholder="Search by exercise or workout name" />);
    const input = tree.root.find((n) => typeof n.type === 'string' && n.props.placeholder === 'Search by exercise or workout name');
    expect(input.props.multiline).toBe(false);
    expect(input.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(input.props.style).textAlign).toBe('left');
  });

  test('the paper-render harness draws a single-line input as one clipped line (never a wrapping block)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../../scripts/paper-render/treeToHtml.js'), 'utf8');
    expect(src).toMatch(/node\.props\.multiline \? \{\} : \{ 'white-space': 'nowrap'/);
  });
});

const { CORPUS_BY_NAME } = require('../../lib/exerciseCorpus/index.js');

const EXERCISE = { name: [...CORPUS_BY_NAME.keys()][0] };
const flush = () => act(async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); });
const control = (tree, label) => tree.root.findAll((n) => n.props.accessibilityLabel === label && n.props.onPress)[0];

describe('D248: narration on the demonstration above the Guide text', () => {
  beforeEach(() => jest.clearAllMocks());

  test('stays off and out of the audio session until pressed; unmounting restores the mode', async () => {
    const onStep = jest.fn();
    let tree;
    await act(async () => { tree = create(<ExerciseLoop exercise={EXERCISE} onStep={onStep} />); });
    await flush();
    const player = tree.root.findByType('Video');
    await act(async () => { player.props.onPlaybackStatusUpdate({ isLoaded: true, positionMillis: 5000 }); });
    expect(onStep).toHaveBeenLastCalledWith('execution');
    expect(player.props.isMuted).toBe(true);
    expect(ensureNarration).not.toHaveBeenCalled();
    expect(mockMode).not.toHaveBeenCalled();

    await act(async () => { control(tree, 'Turn narration on').props.onPress(); });
    await flush();
    expect(ensureNarration).toHaveBeenCalledTimes(1);
    expect(mockMode).toHaveBeenLastCalledWith(expect.objectContaining({ interruptionModeIOS: 2 }));
    expect(mockVideoSeek).toHaveBeenCalledWith({ positionMillis: 0 });
    expect(mockSound.setStatusAsync).toHaveBeenLastCalledWith({ positionMillis: 0, shouldPlay: true });
    expect(control(tree, 'Turn narration off')).toBeTruthy();

    await act(async () => { tree.unmount(); });
    await flush();
    expect(mockSound.unloadAsync).toHaveBeenCalled();
    expect(mockMode).toHaveBeenLastCalledWith(expect.objectContaining({ interruptionModeIOS: 0 }));
    expect(onStep).toHaveBeenLastCalledWith(null);
  });

  // Founder 2026-12-24: the video starts as soon as the Guide opens, muted.
  test('starts muted with no press, and is asked again once loaded', async () => {
    let tree;
    await act(async () => { tree = create(<ExerciseLoop exercise={EXERCISE} />); });
    await flush();
    const player = tree.root.findByType('Video');
    expect(player.props.shouldPlay).toBe(true);
    await act(async () => { player.props.onLoad(); });
    expect(mockVideoSeek).toHaveBeenLastCalledWith({ shouldPlay: true, isMuted: true, isLooping: true });
    expect(mockMode).not.toHaveBeenCalled();
  });

  // Founder 2026-12-24 ("It should start as soon as I go into guide"), superseding D248 for this video: the phone's
  // system Reduce Motion no longer holds it; the app's own setting still does.
  test.each([
    ['the system setting alone', { reduceMotion: true, reduceMotionUserPref: false }, true],
    ['the in-app setting', { reduceMotion: true, reduceMotionUserPref: true }, false],
  ])('Reduce Motion, %s', async (_name, accessibility, plays) => {
    const before = useAppStore.getState().accessibility;
    useAppStore.setState({ accessibility: { ...before, ...accessibility } });
    try {
      let tree;
      await act(async () => { tree = create(<ExerciseLoop exercise={EXERCISE} />); });
      await flush();
      expect(tree.root.findByType('Video').props.shouldPlay).toBe(plays);
      expect(!!control(tree, 'Play demonstration')).toBe(!plays);
    } finally {
      useAppStore.setState({ accessibility: before });
    }
  });

  test('a placeholder holds the space while the video downloads', async () => {
    let done;
    getDemonstration.mockResolvedValueOnce(null);
    ensureLoop.mockImplementationOnce(() => new Promise((resolve) => { done = resolve; }));
    let tree;
    await act(async () => { tree = create(<ExerciseLoop exercise={EXERCISE} />); });
    await flush();
    const loading = () => tree.root.findAll((n) => n.props.testID === 'volyume-exercise-loop-loading');
    expect(loading().length).toBeGreaterThan(0);
    await act(async () => { done('/c/a.mp4'); });
    await flush();
    expect(loading()).toHaveLength(0);
    expect(tree.root.findByType('Video').props.shouldPlay).toBe(true);
  });

  const openGuide = async () => {
    let tree;
    await act(async () => { tree = create(<ExerciseLoop exercise={EXERCISE} />); });
    await flush();
    return { tree, video: () => tree.root.findAllByType('Video')[0] };
  };
  const press = async (tree, label) => {
    await act(async () => { control(tree, label).props.onPress(); });
    await flush();
  };

  // Owner 2026-12-24 (iPhone): "when you press to enable sound the video disappears".
  test('turning sound on and off keeps the same player, with nothing new sent to it', async () => {
    const { tree, video } = await openGuide();
    const before = video();
    const { props } = before;
    await press(tree, 'Turn narration on');
    await press(tree, 'Turn narration off');
    expect(video()).toBe(before);
    expect(video().props).toBe(props);
  });

  test('a player that fails as sound starts is put back, muted; the old one is then ignored', async () => {
    ensureLoop.mockResolvedValue('/c/a.mp4');
    const { tree, video } = await openGuide();
    await press(tree, 'Turn narration on');
    const old = video().props;
    await act(async () => { old.onError('AVPlayerItem failed'); old.onError('again'); });
    await flush();
    const fresh = video();
    expect(fresh.props.onError).not.toBe(old.onError);
    expect(fresh.props).toMatchObject({ shouldPlay: true, isMuted: true });
    expect(control(tree, 'Turn narration on')).toBeTruthy();
    expect(mockMode).toHaveBeenLastCalledWith(expect.objectContaining({ interruptionModeIOS: 0 }));
    await act(async () => { old.onError('late'); });
    await flush();
    expect(video()).toBe(fresh);
    // The file had been playing, so it is kept.
    expect(discardLoop).not.toHaveBeenCalled();
  });

  test('a video that keeps failing ends in a line to try again, which brings it back', async () => {
    ensureLoop.mockResolvedValue('/c/a.mp4');
    const { tree, video } = await openGuide();
    for (let i = 0; i < 3; i += 1) {
      const { onError } = video().props;
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { onError('bad file'); });
      // eslint-disable-next-line no-await-in-loop
      await flush();
    }
    expect(discardLoop).toHaveBeenCalledTimes(1);
    expect(video()).toBeUndefined();
    await press(tree, 'The video could not load. Tap to try again.');
    expect(video().props.shouldPlay).toBe(true);
  });

  test('a seek the player refuses does not cost the sound', async () => {
    const { tree, video } = await openGuide();
    mockVideoSeek.mockRejectedValueOnce(new Error('Seeking interrupted.'));
    await press(tree, 'Turn narration on');
    expect(control(tree, 'Turn narration off')).toBeTruthy();
    expect(video()).toBeTruthy();
  });

  test('a narration that will not load leaves the card muted', async () => {
    ensureNarration.mockResolvedValueOnce(null);
    let tree;
    await act(async () => { tree = create(<ExerciseLoop exercise={EXERCISE} />); });
    await flush();
    await act(async () => { control(tree, 'Turn narration on').props.onPress(); });
    await flush();
    expect(control(tree, 'Turn narration on')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockMode).not.toHaveBeenCalled();
  });
});
