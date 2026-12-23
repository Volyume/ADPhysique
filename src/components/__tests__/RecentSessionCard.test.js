// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * RecentSessionCard: THE session row, drawn the same on Train and on All
 * sessions (LOC-868, piece 11). Rendered against the REAL kit with the redesign
 * palette. Pins:
 *   F-231  title (routine, else name, else "Session"), one facts line joined with
 *          the one separator, a note icon only when the session has notes, a
 *          chevron, hairline row (no card), no per-row buttons. The options are
 *          a hold on the row and a screen-reader action, not a control beside
 *          the chevron (LOC-976 D9: the approved row is two lines and a chevron,
 *          the first row of a list has no hairline above it)
 *   F-212  a fact is printed once (no minutes or sets repeated, no repeated word)
 *          at the normal and at the largest text size
 *   F-234  a session with no sets says "No sets logged", never "0 sets"
 * and, for Train, that the prop contract (`workout`, `onPress`, `onRepeat`) is
 * unchanged: date and minutes only, a difficulty word, Repeat as a sibling.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light' }),
}));

const RecentSessionCard = require('../RecentSessionCard').default;
const Icon = require('../Icon').default;
const { touchTarget } = require('../../styles/layout');

const DAY = new Date(2026, 10, 24, 10, 0, 0).getTime(); // Tue 24 Nov 2026

function render(el) {
  let r;
  act(() => { r = create(el); });
  return r;
}
function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}
const text = (tree) => tree.root
  .findAll((n) => n.type === 'Text')
  .map((n) => [].concat(n.props.children).flat(Infinity).filter((c) => typeof c === 'string').join(''))
  .join(' | ')
  .replace(/ /g, ' ');
const flat = (s) => StyleSheet.flatten(s) || {};
const byLabel = (tree, re) => tree.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && re.test(n.props.accessibilityLabel));

const WORKOUT = {
  id: 'w1', routineName: 'Back Width A', name: 'Bench Press, Row', startedAt: DAY, durationMinutes: 50,
};
const STATS = { setCount: 22, workingSetCount: 20, tonnage: 17192 };

describe('F-231: the session row', () => {
  test('the title is the routine, else the session name, else "Session"', () => {
    expect(text(render(<RecentSessionCard workout={WORKOUT} onPress={() => {}} />))).toContain('Back Width A');
    expect(text(render(<RecentSessionCard workout={{ ...WORKOUT, routineName: null }} onPress={() => {}} />))).toContain('Bench Press, Row');
    expect(text(render(<RecentSessionCard workout={{ ...WORKOUT, routineName: null, name: null }} onPress={() => {}} />))).toContain('Workout');
  });

  test('the facts line is "date · minutes · sets" (the load lifted is on the summary, LOC-1117) with the one separator, no hyphen or dash', () => {
    const tree = render(<RecentSessionCard workout={WORKOUT} stats={STATS} units="kg" onPress={() => {}} />);
    expect(text(tree)).toContain('Tue 24 Nov · 50 min · 20 sets');
    expect(text(tree)).not.toMatch(/ [-–—] /);
  });

  test('Train passes only the workout: the line stays "date · minutes" (the prop contract is unchanged)', () => {
    const tree = render(<RecentSessionCard workout={WORKOUT} onPress={() => {}} />);
    expect(text(tree)).toContain('Tue 24 Nov · 50 min');
    expect(text(tree)).not.toMatch(/sets|lifted/);
  });

  test('a note icon shows only when the session has notes', () => {
    const noteIcons = (t) => t.root.findAllByType(Icon).filter((i) => i.props.name === 'document-text-outline');
    expect(noteIcons(render(<RecentSessionCard workout={WORKOUT} onPress={() => {}} />))).toHaveLength(0);
    expect(noteIcons(render(<RecentSessionCard workout={{ ...WORKOUT, notes: '   ' }} onPress={() => {}} />))).toHaveLength(0);
    expect(noteIcons(render(<RecentSessionCard workout={{ ...WORKOUT, notes: 'Shoulder tight' }} onPress={() => {}} />))).toHaveLength(1);
  });

  test('the row is flat: a hairline above it, no card, no border, no radius', () => {
    const tree = render(<RecentSessionCard workout={WORKOUT} onPress={() => {}} />);
    const rootStyle = flat(tree.root.findAll((n) => n.type === 'View')[0].props.style);
    expect(rootStyle.borderTopWidth).toBeGreaterThan(0);
    expect(rootStyle.borderWidth).toBeUndefined();
    expect(rootStyle.borderRadius).toBeUndefined();
    expect(rootStyle.backgroundColor).toBeUndefined();
  });

  test('no button on the row: no View summary, no Repeat, no Delete', () => {
    const tree = render(<RecentSessionCard workout={WORKOUT} stats={STATS} onOptions={() => {}} onPress={() => {}} />);
    expect(text(tree)).not.toMatch(/View summary|Repeat|Delete/);
    expect(byLabel(tree, /^(Repeat|Delete)/)).toHaveLength(0);
  });

  // LOC-976 D9: the approved row is two lines and a chevron. It never carries the chevron AND a second trailing
  // control (the kit's rule, item 7), so the options are a hold on the row and the screen reader's "Options" action.
  test('D9: the options are a hold on the row and a screen-reader action, never a control beside the chevron', () => {
    const onOptions = jest.fn();
    const onPress = jest.fn();
    const tree = render(<RecentSessionCard workout={WORKOUT} stats={STATS} onOptions={onOptions} onPress={onPress} />);
    expect(byLabel(tree, /^Options for /).filter((n) => typeof n.props.onPress === 'function')).toHaveLength(0);
    const row = byLabel(tree, /^View summary for Back Width A/).find((n) => typeof n.props.onPress === 'function');
    expect(row.props.accessibilityActions).toEqual([{ name: 'options', label: 'Options for Back Width A' }]);
    act(() => { row.props.onLongPress(); });
    expect(onOptions).toHaveBeenCalledTimes(1);
    act(() => { row.props.onAccessibilityAction({ nativeEvent: { actionName: 'options' } }); });
    expect(onOptions).toHaveBeenCalledTimes(2);
    expect(onPress).not.toHaveBeenCalled();
    // Without the prop the row answers no hold.
    const bare = byLabel(render(<RecentSessionCard workout={WORKOUT} onPress={() => {}} />), /^View summary for /).find((n) => typeof n.props.onPress === 'function');
    expect(bare.props.onLongPress).toBeUndefined();
    expect(bare.props.accessibilityActions).toBeUndefined();
  });

  test('D9: a row carries a chevron and no "more" glyph, and no third line listing the exercises', () => {
    const tree = render(<RecentSessionCard workout={WORKOUT} stats={STATS} onOptions={() => {}} onPress={() => {}} exerciseNames={['Bench Press', 'Barbell Row']} />);
    const names = tree.root.findAll((n) => typeof n.type !== 'string' && n.props && n.props.name).map((n) => n.props.name);
    expect(names).toContain('chevron');
    expect(names).not.toContain('more');
    expect(text(tree)).not.toMatch(/Bench Press|Barbell Row/);
  });

  test('D9: the first row of a list draws no hairline above it, the others do', () => {
    const top = (el) => flat(render(el).root.findAll((n) => n.type === 'View')[0].props.style).borderTopWidth;
    expect(top(<RecentSessionCard workout={WORKOUT} onPress={() => {}} first />)).toBe(0);
    expect(top(<RecentSessionCard workout={WORKOUT} onPress={() => {}} />)).toBeGreaterThan(0);
  });

  test('the row names itself for a screen reader: the title, the facts and the notes', () => {
    const tree = render(<RecentSessionCard workout={{ ...WORKOUT, notes: 'x' }} stats={STATS} onPress={() => {}} />);
    const label = byLabel(tree, /^View summary for /)[0].props.accessibilityLabel.replace(/ /g, ' ');
    expect(label).toBe('View summary for Back Width A, Tue 24 Nov, 50 min, 20 sets, has notes');
  });

  test('Train keeps its labels, the difficulty word and Repeat as a sibling of the row tap', () => {
    const tree = render(<RecentSessionCard workout={{ ...WORKOUT, sessionDifficulty: 4 }} onPress={() => {}} onRepeat={() => {}} />);
    expect(byLabel(tree, /^View summary for Back Width A, difficulty Hard, 4 of 5$/).length).toBeGreaterThan(0);
    expect(text(tree)).toContain('Hard');
    expect(tree.root.findAll((n) => n.props.testID === 'session-difficulty-chip').length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props.testID === 'recent-session-newest').length).toBeGreaterThan(0);
    const row = byLabel(tree, /^View summary for /).find((n) => typeof n.props.onPress === 'function');
    expect(row.findAll((n) => n.props.accessibilityLabel === 'Repeat last workout')).toHaveLength(0);
  });
});

describe('F-212: a fact is printed once', () => {
  const REPEATED_WORD = /\b(\w+)\s+\1\b/i;

  function rowText(tree) {
    return text(tree).replace(/ \| /g, ' ');
  }

  test.each([[390, 1], [360, 2]])('no repeated word and no repeated fact at width %i and text scale %f', (width, scale) => {
    const tree = withWindow(width, scale, () => render(
      <RecentSessionCard
        workout={{ ...WORKOUT, notes: 'felt strong' }}
        stats={STATS}
        onOptions={() => {}}
        onPress={() => {}}
      />,
    ));
    const t = rowText(tree);
    expect(t).not.toMatch(REPEATED_WORD);
    expect((t.match(/\bmin\b/g) || [])).toHaveLength(1);
    expect((t.match(/\bsets?\b/g) || [])).toHaveLength(1);
    expect((t.match(/lifted/g) || [])).toHaveLength(0);
  });
});

describe('F-234: a session with no sets says so', () => {
  test('"No sets logged", never "0 sets" or "0 kg lifted"', () => {
    const tree = render(<RecentSessionCard workout={WORKOUT} stats={{ setCount: 0, workingSetCount: 0, tonnage: 0 }} onPress={() => {}} />);
    expect(text(tree)).toContain('50 min · No sets logged');
    expect(text(tree)).not.toMatch(/\b0 sets?\b|0 kg/);
  });

  test('warm-ups only says that', () => {
    const tree = render(<RecentSessionCard workout={WORKOUT} stats={{ setCount: 3, workingSetCount: 0, tonnage: 0 }} onPress={() => {}} />);
    expect(text(tree)).toContain('Warm-ups only');
  });
});

describe('robustness at the largest text size', () => {
  test('a long name clamps to two lines on purpose, the row has no fixed height on text, and the line wraps whole', () => {
    const long = 'Upper Body Strength A with a deliberately long variant name that cannot fit';
    const tree = withWindow(360, 2, () => render(
      <RecentSessionCard
        workout={{ ...WORKOUT, routineName: long }}
        stats={STATS}
        onPress={() => {}}
      />,
    ));
    const titleNode = tree.root.findAll((n) => n.type === 'Text' && [].concat(n.props.children).join('').includes('Upper Body Strength A'))[0];
    expect(titleNode.props.numberOfLines).toBe(2);
    const texts = tree.root.findAll((n) => n.type === 'Text');
    for (const n of texts) {
      const s = flat(n.props.style);
      expect(s.height).toBeUndefined();
      expect(s.maxHeight).toBeUndefined();
    }
    // The facts line is not clamped: it wraps whole.
    const facts = texts.find((n) => /50\u00a0min/.test([].concat(n.props.children).join('')));
    expect(facts.props.numberOfLines).toBeUndefined();
    // Its row can only grow: a minimum, never a fixed height.
    const main = byLabel(tree, /^View summary for /).find((n) => typeof n.props.onPress === 'function');
    expect(flat(main.props.style).height).toBeUndefined();
    expect(flat(main.props.style).minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
  });
});

describe('source guards', () => {
  const SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'RecentSessionCard.js'), 'utf8');

  test('no local button style, no pill, no literal type or icon size, the figures are tabular', () => {
    expect(SRC).not.toMatch(/TouchableOpacity|radius\.full|borderRadius|fontSize|fontWeight|textTransform/);
    expect(SRC).toContain("fontVariant: ['tabular-nums']");
    expect(SRC).toContain("import { sessionFactParts } from '../lib/historyGroups';");
  });
});
