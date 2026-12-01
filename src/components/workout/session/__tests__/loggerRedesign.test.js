/**
 * The logger's layout under the redesign flag (LOC-742 plan section 3, Step 5;
 * review items 9, 11, 13, 42 and 43), rendered against the REAL SetRow and
 * ExerciseSection with the redesign palette. Layout only: the live behaviour
 * (the tick logs the set, a well opens the keypad, the rest strip, the keyboard
 * row) is pinned by the existing suites, which run with the flag off.
 *
 * Pins:
 *  - kg and reps are editable FIELDS: an outlined box, a name and value for a
 *    screen reader, and a heavier ink outline while one is being edited (13);
 *  - a logged set is a filled charcoal tick, not a green circle (9);
 *  - at 360 wide and 2.0x text the "Last" figure ("137.5 x 15") is one line in
 *    a fixed column, capped at the numeral scale (42);
 *  - a long exercise name wraps instead of shrinking, its full name is in the
 *    header's spoken label, and "Show full name" appears ONLY when the name is
 *    cut; a name of 24 or more characters that fits offers nothing (11, 43);
 *  - with the flag off nothing here changes.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions, Text } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

let mockRedesign = true;
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));

const SetRow = require('../SetRow').default;
const ExerciseSection = require('../ExerciseSection').default;
const { redesignTokens: dt, fontScaleCaps } = require('../../../../styles/theme');

const TIMES = String.fromCharCode(0x00d7);

function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}
function render(el) {
  let tree;
  act(() => { tree = create(el); });
  return tree;
}
const flat = (s) => StyleSheet.flatten(s) || {};
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byLabel = (tree, label) => hosts(tree, (p) => p.accessibilityLabel === label);
const byId = (tree, id) => hosts(tree, (p) => p.testID === id);
/** The outlined box (first ancestor with a border width) around the host carrying `id`. */
function boxAround(tree, id) {
  let n = tree.root.findAll((x) => typeof x.type === 'string' && x.props.testID === id)[0];
  while (n && flat(n.props.style).borderWidth === undefined) n = n.parent;
  return n.props.style;
}
const one = (list) => { expect(list).toHaveLength(1); return list[0]; };

const ROW = {
  marker: 2,
  last: { text: `137.5 ${TIMES} 15`, stale: true },
  wells: { weight: 70, reps: 8, state: 'next' },
  check: 'next',
};

beforeEach(() => { mockRedesign = true; });

describe('set row: editable fields (item 13)', () => {
  test('kg and reps are separate outlined boxes with a name and a value for a screen reader', () => {
    const tree = render(<SetRow {...ROW} onPressWell={() => {}} />);
    ['Set 2 weight', 'Set 2 reps'].forEach((label) => {
      const box = one(byLabel(tree, label));
      expect(box.props.accessibilityRole).toBe('button');
      expect(box.props.accessibilityValue.text).toBeTruthy();
      const s = flat(box.props.style);
      expect(s.borderColor).toBe(dt.color.outline);
      expect(s.borderWidth).toBe(1.5);
      expect(s.height).toBe(44);
    });
  });

  test('the well being edited takes a heavier full-ink outline; the other keeps the quiet one', () => {
    const tree = render(
      <SetRow
        {...ROW}
        wells={{ weight: 70, reps: 8, state: 'editing', editingField: 'weight' }}
        inputField={{ field: 'weight', value: '70', onChangeText: () => {}, keyboardType: 'decimal-pad', testID: 'weight-input' }}
      />,
    );
    const editing = flat(boxAround(tree, 'weight-input'));
    expect(editing.borderColor).toBe(dt.color.ink);
    expect(editing.borderWidth).toBe(2);
    const other = flat(one(byLabel(tree, 'Set 2 reps')).props.style);
    expect(other.borderColor).toBe(dt.color.outline);
    expect(other.borderWidth).toBe(1.5);
  });

  test('with the flag off the edited well keeps today\'s 1.5 amber-alpha edge', () => {
    mockRedesign = false;
    const tree = render(
      <SetRow
        {...ROW}
        wells={{ weight: 70, reps: 8, state: 'editing', editingField: 'weight' }}
        inputField={{ field: 'weight', value: '70', onChangeText: () => {}, keyboardType: 'decimal-pad', testID: 'weight-input' }}
      />,
    );
    const editing = flat(boxAround(tree, 'weight-input'));
    expect(editing.borderWidth).toBe(1.5);
    expect(editing.borderColor).not.toBe(dt.color.ink);
  });
});

describe('set row: the done marker (item 9)', () => {
  test('a logged set is a filled charcoal circle with a white tick', () => {
    const tree = render(<SetRow {...ROW} wells={{ weight: 70, reps: 8, state: 'logged' }} check="logged" />);
    const check = one(byLabel(tree, 'Set 2 logged'));
    const mark = check.findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor === dt.color.ink)[0];
    expect(mark).toBeTruthy();
    // It is the shared status mark (the part Train and Today use), at the check's 28 dp.
    const shared = check.findAll((n) => typeof n.type === 'string' && n.props.testID === 'status-mark-done');
    expect(shared).toHaveLength(1);
    expect(flat(shared[0].props.style).width).toBe(28);
    const tick = check.findAll((n) => n.props && n.props.name === 'checkmark')[0];
    expect(tick.props.color).toBe(dt.color.onInk);
    expect(check.findAll((n) => n.props && n.props.name === 'checkmark-circle')).toHaveLength(0);
  });

  test('with the flag off a logged set keeps the green checkmark-circle', () => {
    mockRedesign = false;
    const tree = render(<SetRow {...ROW} wells={{ weight: 70, reps: 8, state: 'logged' }} check="logged" />);
    const check = one(byLabel(tree, 'Set 2 logged'));
    expect(check.findAll((n) => n.props && n.props.name === 'checkmark-circle').length).toBeGreaterThan(0);
  });
});

describe('set row: the Last figure stays on one line (item 42)', () => {
  test.each([[360, 2.0], [360, 1.0], [412, 2.0]])('at %i wide and %fx text the figure is one line in a fixed column at the numeral scale', (width, scale) => {
    const tree = withWindow(width, scale, () => render(<SetRow {...ROW} onPressLast={() => {}} testIDs={{ last: 'last' }} />));
    const cell = one(byId(tree, 'last'));
    expect(flat(cell.props.style).width).toBe(80);
    const figure = cell.findAll((n) => n.type === Text || (typeof n.type === 'string' && n.type === 'Text'))
      .find((n) => String([].concat(n.props.children).join('')).includes('137.5'));
    expect(figure.props.numberOfLines).toBe(1);
    expect(figure.props.maxFontSizeMultiplier).toBe(fontScaleCaps.numeral);
    expect(fontScaleCaps.numeral).toBeLessThanOrEqual(1.15);
  });
});

const LONG = 'Incline Dumbbell Press (Neutral Grip, Seated, Paused)';
const FITS_28 = 'Incline Dumbbell Bench Press';
const SHORT_23 = 'Cable Lateral Raise One';

describe('exercise header: long names (items 11 and 43)', () => {
  const section = (name, extra) => (
    <ExerciseSection index={1} name={name} state="active" onPressHeader={() => {}} {...extra}><Text>BODY</Text></ExerciseSection>
  );

  test('a cut name wraps, reads in full, and offers "Show full name"; the control toggles every line', () => {
    const tree = withWindow(360, 2.0, () => render(section(LONG)));
    const name = one(byId(tree, 'volyume-section-name'));
    expect(name.props.numberOfLines).toBe(4);
    expect(name.props.adjustsFontSizeToFit).toBeUndefined();
    expect(one(byLabel(tree, `Exercise 1, ${LONG}`))).toBeTruthy();
    const control = one(byId(tree, 'volyume-section-full-name'));
    expect(control.props.accessibilityElementsHidden).toBe(true);
    // The re-render after the press happens at the same window as the first render.
    withWindow(360, 2.0, () => act(() => { control.props.onPress(); }));
    expect(one(byId(tree, 'volyume-section-name')).props.numberOfLines).toBeUndefined();
    expect(JSON.stringify(tree.toJSON())).toContain('Show fewer lines');
  });

  // These cases reach the shared cut decision (ClampedName's useNameCut) on its estimate: the name fits,
  // so no control and no "Show fewer lines".
  test.each([
    [412, 1.0, 2],
    [360, 1.3, 4],
    [360, 2.0, 4],
  ])('a 28-character name that fits at %i wide and %fx text shows no control (%i lines allowed)', (width, scale, lines) => {
    const tree = withWindow(width, scale, () => render(section(FITS_28)));
    expect(byId(tree, 'volyume-section-full-name')).toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).not.toContain('Show fewer lines');
    expect(one(byId(tree, 'volyume-section-name')).props.numberOfLines).toBe(lines);
  });

  test('a short name never offers the control, even at 360 and 2.0x', () => {
    const tree = withWindow(360, 2.0, () => render(section(SHORT_23)));
    expect(byId(tree, 'volyume-section-full-name')).toHaveLength(0);
  });

  // The logger follows the layout truth, not its own estimate: the phone's laid-out line count of the
  // invisible, unclamped measuring copy decides once it is known (the same decision ClampedName makes).
  const laidOut = (tree, lineCount, width, scale) => {
    const measure = one(byId(tree, 'name-measure'));
    withWindow(width, scale, () => act(() => { measure.props.onTextLayout({ nativeEvent: { lines: Array.from({ length: lineCount }, () => ({})) } }); }));
  };

  test('the estimate says cut but the phone lays the name out in the lines it is allowed: no control', () => {
    const tree = withWindow(360, 2.0, () => render(section(LONG)));
    expect(byId(tree, 'volyume-section-full-name')).toHaveLength(1);
    laidOut(tree, 4, 360, 2.0);
    expect(byId(tree, 'volyume-section-full-name')).toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).not.toContain('Show full name');
  });

  test('the estimate says it fits but the phone needs more lines than allowed: the control appears', () => {
    const tree = withWindow(412, 1.0, () => render(section(FITS_28)));
    expect(byId(tree, 'volyume-section-full-name')).toHaveLength(0);
    laidOut(tree, 3, 412, 1.0);
    expect(byId(tree, 'volyume-section-full-name')).toHaveLength(1);
  });

  test('the logger header draws the one measuring copy of the shared decision, hidden from a screen reader', () => {
    const tree = withWindow(360, 1.0, () => render(section(LONG)));
    const measure = one(byId(tree, 'name-measure'));
    expect(measure.props.accessibilityElementsHidden).toBe(true);
    expect(measure.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(flat(measure.props.style).opacity).toBe(0);
  });

  test('the name is not scaled down to fit: no font fitting on the redesigned header', () => {
    const tree = withWindow(360, 1.0, () => render(section(LONG)));
    const name = one(byId(tree, 'volyume-section-name'));
    expect(name.props.adjustsFontSizeToFit).toBeUndefined();
    expect(name.props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
  });

  test('a finished exercise wears the filled charcoal tick, with its set count still spoken', () => {
    const tree = render(<ExerciseSection index={1} name="Barbell Row" state="done" doneSetCount={3} />);
    expect(one(byId(tree, 'status-mark-done'))).toBeTruthy();
    expect(one(byLabel(tree, '3 sets done'))).toBeTruthy();
  });

  test('with the flag off the name is the one-line, font-fitted text it is today', () => {
    mockRedesign = false;
    const tree = withWindow(360, 1.0, () => render(section(LONG)));
    expect(byId(tree, 'volyume-section-name')).toHaveLength(0);
    expect(byId(tree, 'volyume-section-full-name')).toHaveLength(0);
    const texts = tree.root.findAll((n) => typeof n.type === 'string' && n.props.adjustsFontSizeToFit);
    expect(texts.length).toBeGreaterThan(0);
  });
});
