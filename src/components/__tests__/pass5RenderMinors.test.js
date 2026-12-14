/**
 * LOC-1083 (LOC-855 round 2f): the pass 5 render minors X1, X2, X3 and M7 (M1 is pinned in Toast.slot.test.js).
 * Each case is written to fail on dd306f4b3.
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
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light' }),
}));

import { exerciseMetaLine } from '../../lib/exerciseDisplay';
import GuideBody from '../workout/exerciseDetail/GuideBody';
import { SetCell } from '../workout/exerciseDetail/parts';
import SearchBar from '../SearchBar';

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
