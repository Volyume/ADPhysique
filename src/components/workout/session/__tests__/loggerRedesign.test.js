// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * The logger's set row as the approved design draws it (LOC-863, piece 6 of
 * LOC-855; first written under LOC-742 Step 5, review items 9, 13 and 42),
 * rendered against the REAL SetRow. Layout only: the live behaviour (the tick
 * logs the set, a well opens the keypad, the rest strip, the keyboard row) is
 * pinned by the SetRow, SetTable and screen suites.
 *
 * Pins:
 *  - kg and reps are editable FIELDS: an outlined box (1 dp, the control
 *    outline), a name and value for a screen reader, and a heavier 2 dp ink
 *    outline on the one being edited (13);
 *  - a logged set is a filled ink check box with a white tick, never a green
 *    circle; the set you are on is an empty box with a heavy ink outline and no
 *    tick; a set still to come has the quiet outline: three shapes, so none
 *    depends on hue (9, F-188, F-189);
 *  - the personal best is SetRow's own flagged line (an amber dot and the words
 *    "Personal best"), not a "PR" under the number (F-422);
 *  - the Last figure: in a fixed 68 dp column of the row up to 1.3x text; from
 *    1.3x (LARGE_TEXT) it leaves the row and sits on its own "Last" line, so at
 *    360 wide and 2.0x text no column is cut (42, F-192).
 *
 * The exercise header's long-name clamping and "Show full name" (items 11 and
 * 43) moved with the header to ExerciseHeader, which has its own suite.
 */
import '../../../../__tests__/helpers/lightAppearance';
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const SetRow = require('../SetRow').default;
const { SET_COLUMNS, LARGE_TEXT } = require('../SetRow');
const Press = require('../../../Press').default;
const { redesignTokens: dt } = require('../../../../styles/theme');
const { designRole } = require('../../../../styles/designRole');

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
// A plain 390 wide phone at 1.0x text, for the tests that do not state their own window.
const renderPlain = (el) => withWindow(390, 1.0, () => render(el));
// The Jest react-native mock's StyleSheet.flatten is one level deep, and a Press nests its style.
const flat = (s) => (Array.isArray(s) ? Object.assign({}, ...s.filter(Boolean).map(flat)) : s || {});
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byLabel = (tree, label) => hosts(tree, (p) => p.accessibilityLabel === label);
const byId = (tree, id) => hosts(tree, (p) => p.testID === id);
/** The outlined box (first ancestor with a border width) around the host carrying `id`. */
function boxAround(tree, id) {
  let n = tree.root.findAll((x) => typeof x.type === 'string' && x.props.testID === id)[0];
  while (n && flat(n.props.style).borderWidth === undefined) n = n.parent;
  return n.props.style;
}
// The Press element of a control, found by its spoken name: what SetRow decided. (PressableCard
// does not forward accessibilityValue to the native view today, so the spoken value is read here.)
const pressOf = (tree, label) => tree.root.findAll((n) => n.type === Press && n.props.label === label);
const one = (list) => { expect(list).toHaveLength(1); return list[0]; };
/** The nearest host (string typed) ancestor of a node. */
function hostParent(node) {
  let n = node.parent;
  while (n && typeof n.type !== 'string') n = n.parent;
  return n;
}
function wordsOf(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(wordsOf).join('');
  return wordsOf(node.children);
}
// The house Text keeps a figure with its unit by a no-break space; read it as the plain space.
const plain = (s) => s.replace(/ /g, ' ');
const textsIn = (node) => node.findAll((n) => n.type === 'Text');

const ROW = {
  marker: 2,
  last: { text: `137.5 ${TIMES} 15`, stale: true },
  wells: { weight: 70, reps: 8, state: 'next' },
  check: 'next',
};

describe('set row: editable fields (item 13)', () => {
  test('kg and reps are separate outlined boxes with a name and a value for a screen reader', () => {
    const tree = renderPlain(<SetRow {...ROW} onPressWell={() => {}} />);
    ['Set 2 weight', 'Set 2 reps'].forEach((label) => {
      const box = one(byLabel(tree, label));
      expect(box.props.accessibilityRole).toBe('button');
      expect(one(pressOf(tree, label)).props.accessibilityValue.text).toBeTruthy();
      const s = flat(box.props.style);
      expect(s.borderColor).toBe(dt.color.outline);
      expect(s.borderWidth).toBe(1);
      expect(s.minHeight).toBe(44);
    });
  });

  test('the well being edited takes a heavier 2 dp ink outline; the other keeps the quiet one', () => {
    const tree = renderPlain(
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
    expect(other.borderWidth).toBe(1);
  });

  test('the field being typed into is a text input with its own spoken name, and its weight names the unit', () => {
    const tree = renderPlain(
      <SetRow
        {...ROW}
        wells={{ weight: 70, reps: 8, state: 'editing', editingField: 'weight' }}
        inputField={{ field: 'weight', value: '70', onChangeText: () => {}, keyboardType: 'decimal-pad', testID: 'weight-input' }}
      />,
    );
    const input = one(byId(tree, 'weight-input'));
    expect(input.props.accessibilityLabel).toBe('Set 2 weight, in kilograms');
    expect(input.props.keyboardType).toBe('decimal-pad');
  });
});

describe('set row: the check box, told apart by shape (item 9)', () => {
  const checkOf = (tree, label) => one(byLabel(tree, label));
  const viewsOf = (node) => node.findAll((n) => typeof n.type === 'string' && n.props.style != null);
  const tickOf = (node) => node.findAll((n) => typeof n.type === 'string' && n.props.viewBox === '0 0 24 24');

  test('a logged set is a filled ink box with a white tick, not a green circle', () => {
    const tree = renderPlain(<SetRow {...ROW} wells={{ weight: 70, reps: 8, state: 'logged' }} check="logged" />);
    const check = checkOf(tree, 'Set 2 logged');
    const box = viewsOf(check).map((n) => flat(n.props.style)).find((s) => s.backgroundColor === dt.color.ink);
    expect(box).toBeTruthy();
    // RE-PINNED (owner order 19 Dec 2026, one tick system): the done box carries the active box's 2 dp stroke, in its own
    // fill, so no state moves the tick; it is still not an outline.
    expect(box.borderWidth).toBe(2);
    expect(box.borderColor).toBe(box.backgroundColor);
    // RE-PINNED (slice T2): the logged tick is the bold Ionicons checkmark in the done colour.
    const bold = check.findAll((n) => n.props && n.props.name === 'checkmark');
    expect(bold.length).toBeGreaterThan(0);
    expect(tickOf(check)).toHaveLength(0);
    // No checkmark-circle glyph, no green anywhere on the check.
    expect(check.findAll((n) => n.props && n.props.name === 'checkmark-circle')).toHaveLength(0);
    expect(check.findAll((n) => typeof n.type === 'string' && /success|green/i.test(JSON.stringify(flat(n.props.style))))).toHaveLength(0);
  });

  test('the set you are on is an empty box with a heavy amber outline and a muted tick', () => {
    const tree = renderPlain(<SetRow {...ROW} />);
    const check = checkOf(tree, 'Log set 2');
    const styles = viewsOf(check).map((n) => flat(n.props.style));
    const box = styles.find((s) => s.borderWidth === 2);
    // RE-PINNED (owner, 24 Dec 2026): the set you are on is lit in the accent.
    expect(box.borderColor).toBe(dt.color.amberGraphic);
    expect(box.backgroundColor).toBe(dt.color.paper);
    // RE-PINNED (slice T2): every unlogged box holds a thin muted tick (this one slightly stronger).
    expect(one(tickOf(check)).props.stroke).toBe(dt.color.muted);
  });

  test('a set still to come has the quiet outline, lighter than the one you are on, and a thin quiet tick', () => {
    const tree = renderPlain(<SetRow {...ROW} wells={{ weight: 70, reps: 8, state: 'pending' }} check="pending" />);
    const check = checkOf(tree, 'Set 2 not logged yet');
    const box = viewsOf(check).map((n) => flat(n.props.style)).find((s) => s.borderWidth === 1.5);
    expect(box.borderColor).toBe(dt.color.outline);
    expect(one(tickOf(check)).props.stroke).toBe(dt.color.outline);
  });
});

describe('set row: the personal best flag', () => {
  // RE-PINNED (owner review on the phone, 19 Dec 2026): at normal text the flag is the Last column's cell, "PB" with the
  // amber dot, never a line of its own (the stacked layout keeps the full words; SetRow.test.js pins that).
  test('a record row draws an amber dot and "PB" in its Last column', () => {
    const tree = renderPlain(<SetRow {...ROW} wells={{ weight: 70, reps: 8, state: 'logged' }} check="logged" record />);
    const flag = one(byId(tree, 'volyume-record-flag'));
    expect(flag.props.accessible).toBe(true);
    expect(flag.props.accessibilityLabel).toBe('Set 2 is a personal best');
    expect(wordsOf(flag)).toBe('PB');
    const dot = flag.findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor === dt.color.amber);
    expect(dot).toHaveLength(1);
    expect(flat(dot[0].props.style).width).toBe(8);
    expect(flat(dot[0].props.style).height).toBe(8);
    // Never a "PR" under the set number any more.
    expect(textsIn(tree.root).filter((n) => n.props.children === 'PR')).toHaveLength(0);
  });

  test('a row that is not a record has no flag', () => {
    const tree = renderPlain(<SetRow {...ROW} />);
    expect(byId(tree, 'volyume-record-flag')).toHaveLength(0);
  });
});

describe('set row: the Last figure by text size (item 42)', () => {
  const IDS = { marker: 'marker', last: 'last', weight: 'weight', reps: 'reps', check: 'check' };
  const draw = (width, scale) => withWindow(width, scale, () => render(
    <SetRow {...ROW} onPressLast={() => {}} onPressWell={() => {}} testIDs={IDS} />,
  ));
  const lastFigure = (tree) => one(byId(tree, 'last')).findAll((n) => n.type === 'Text')
    .find((n) => plain([].concat(n.props.children).join('')).includes('137.5'));

  test.each([[360, 1.0], [412, 1.0], [360, 1.29]])('at %i wide and %fx text the figure is in the fixed Last column of the row', (width, scale) => {
    const tree = draw(width, scale);
    const cell = one(byId(tree, 'last'));
    expect(flat(cell.props.style).width).toBe(SET_COLUMNS.last);
    expect(SET_COLUMNS.last).toBe(68);
    // Same line as the set number, the fields and the check.
    expect(hostParent(cell)).toBe(hostParent(one(byId(tree, 'marker'))));
    expect(hostParent(cell)).toBe(hostParent(one(byId(tree, 'check'))));
    // No separate "Last" caption on the row: the table's column label says it.
    expect(textsIn(tree.root).filter((n) => n.props.children === 'Last')).toHaveLength(0);
    const figure = lastFigure(tree);
    // The detail role's own cap on the phone's text size.
    expect(figure.props.maxFontSizeMultiplier).toBe(designRole('detail').maxFontSizeMultiplier);
  });

  test.each([[360, 2.0], [412, 2.0], [360, LARGE_TEXT]])('at %i wide and %fx text the figure leaves the row and sits on its own "Last" line', (width, scale) => {
    const tree = draw(width, scale);
    const cell = one(byId(tree, 'last'));
    // Not in the row's line, and not in a fixed 68 dp column that would cut it.
    const line = hostParent(one(byId(tree, 'marker')));
    expect(hostParent(cell)).not.toBe(line);
    expect(line.findAll((n) => n.props && n.props.testID === 'last')).toHaveLength(0);
    expect(flat(cell.props.style).width).toBeUndefined();
    // The caption "Last" sits beside it on the same line, under the set number.
    const lastLine = hostParent(cell);
    expect(textsIn(lastLine).filter((n) => n.props.children === 'Last')).toHaveLength(1);
    // The row's own controls stay in the line: both fields and the check.
    expect(line.findAll((n) => n.props && n.props.testID === 'weight')).not.toHaveLength(0);
    expect(line.findAll((n) => n.props && n.props.testID === 'reps')).not.toHaveLength(0);
    expect(line.findAll((n) => n.props && n.props.testID === 'check')).not.toHaveLength(0);
    // The figure may wrap onto as many lines as it needs rather than be cut.
    // RE-PINNED 2026-12-20 (round 5, Q-006): at large text `Type` lifts the line cap on a detail role (it was 2), so no
    // figure is ever ended with an ellipsis; the rule that it is not cut is the same.
    expect(lastFigure(tree).props.numberOfLines).toBeUndefined();
    expect(plain(wordsOf(cell))).toContain(`137.5 ${TIMES} 15`);
  });

  test('stacked or not, the Last cell is the "Open last session" button and speaks the figure in words', () => {
    [[360, 1.0], [360, 2.0]].forEach(([width, scale]) => {
      const tree = draw(width, scale);
      const cell = one(byId(tree, 'last'));
      expect(cell.props.accessibilityLabel).toBe("Open last workout");
      expect(one(pressOf(tree, "Open last workout")).props.accessibilityValue.text)
        .toBe('137.5 kilograms for 15 reps, from an earlier workout');
    });
  });

  test('a row with no Last figure draws no Last line when stacked', () => {
    const tree = withWindow(360, 2.0, () => render(<SetRow {...ROW} last={null} testIDs={IDS} />));
    expect(byId(tree, 'last')).toHaveLength(0);
    expect(textsIn(tree.root).filter((n) => n.props.children === 'Last')).toHaveLength(0);
  });
});
