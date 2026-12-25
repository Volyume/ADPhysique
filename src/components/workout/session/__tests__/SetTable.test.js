// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * SetTable, the active exercise's compact table as the approved logger draws it
 * (LOC-863, piece 6 of LOC-855). The suite pins, against the REAL SetTable and
 * SetRow:
 *
 *   - the column labels: "Set", "Last" (gone from 1.3x text, where each row
 *     carries its own Last line), then one label per field, in the sentence
 *     case the design uses (never uppercase), laid on the row's own grid, and
 *     hidden from the accessibility tree because every row already speaks;
 *   - the labels per exercise kind and unit: kg or lb over Reps, Reps, Time,
 *     m or yd over Time;
 *   - "Log remaining" under the rows (F-193), now a button of the row that closes
 *     the table beside "+ Add set" (owner review on the phone, 19 Dec 2026): it replaces the old
 *     bare "ALL" column label, names how many sets it logs, has a 48 dp reach,
 *     and is drawn only when the screen gives it a handler;
 *   - the table-level callbacks and their arguments, and that they win over a
 *     row's own, with a row's own used when the table gives none;
 *   - every logged row stays visible (LOC-1016, L2): the approved frame has no
 *     fold behind "{n} earlier sets logged", at any count and at any text size,
 *     and the row being edited stays with its callbacks;
 *   - onRowLayout, and kind and units reaching every row.
 *
 * The old uppercase overline labels, the "ALL" label and the pixel assertions of
 * the previous table are gone with the design they described.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => {
    const theme = require('../../../../styles/theme');
    const { width } = require('react-native').Dimensions.get('window');
    return theme.resolveTheme({ redesign: true, theme: 'dark', narrow: width < theme.NARROW_WIDTH_DP });
  },
}));

// B5: SetTable draws the memoised row; this counts how often a row body renders (the real SetRow still renders inside,
// so every other test sees the tree it always did).
const mockRowRenders = {};
jest.mock('../SetRow', () => {
  const React = require('react');
  const actual = jest.requireActual('../SetRow');
  const Counted = (props) => {
    const id = (props.testIDs && props.testIDs.row) || 'row';
    mockRowRenders[id] = (mockRowRenders[id] || 0) + 1;
    return React.createElement(actual.default, props);
  };
  return { ...actual, MemoSetRow: React.memo(Counted) };
});

const SetRowModule = require('../SetRow');
const SetRow = SetRowModule.default;
const { SET_COLUMNS } = SetRowModule;
const SetTable = require('../SetTable').default;
const Press = require('../../../Press').default;
const { redesignTokens } = require('../../../../styles/theme');

const pv = redesignTokens;

function row(id, marker, check, extra = {}) {
  return {
    id,
    marker,
    last: { text: '72.5 x 8', stale: false },
    wells: { weight: 70, reps: 8, state: check === 'logged' ? 'logged' : check },
    check,
    ...extra,
  };
}
const THREE_LOGGED = [
  row('a', 'W', 'logged'),
  row('b', 1, 'logged'),
  row('c', 2, 'logged'),
  row('d', 3, 'next'),
  row('e', 4, 'pending'),
];

// RN's Jest window reports a font scale of 2, so every render states its own.
function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}
function render(props, { width = 390, fontScale = 1 } = {}) {
  let tree;
  withWindow(width, fontScale, () => {
    act(() => { tree = create(<SetTable rows={[]} columnsLabel={{ weight: 'kg' }} {...props} />); });
  });
  return tree;
}
// StyleSheet.flatten is a shallow stub under Jest, so styles are flattened here.
const flat = (style) => Object.assign({}, ...[].concat(style).filter(Boolean).map((s) => (Array.isArray(s) ? flat(s) : s)));
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byLabel = (tree, label) => hosts(tree, (p) => p.accessibilityLabel === label);
const byId = (tree, id) => hosts(tree, (p) => p.testID === id);
const one = (list) => { expect(list).toHaveLength(1); return list[0]; };
const pressOf = (tree, label) => tree.root.findAll((n) => n.type === Press && n.props.label === label);
// A press or an update re-renders at the same window the table was drawn at.
const press = (node, ...args) => withWindow(390, 1, () => { act(() => { node.props.onPress(...args); }); });
// Text keeps a figure with its unit by a no-break space; it reads as a space here.
function words(node) {
  if (node == null) return [];
  if (typeof node === 'string' || typeof node === 'number') return [String(node).replace(/\u00a0/g, ' ')];
  if (Array.isArray(node)) return node.flatMap(words);
  return words(node.children);
}
const rowsShown = (tree) => tree.root.findAllByType(SetRow);
const markersShown = (tree) => rowsShown(tree).map((r) => r.props.marker);
const textsIn = (node) => node.findAll((n) => n.type === 'Text');
// The column-label bar: the one view hidden from the accessibility tree.
const header = (tree) => one(hosts(tree, (p) => p.accessibilityElementsHidden === true && p.importantForAccessibility === 'no-hide-descendants'));
// The "Done" label over the tick column (slice T2, 2026-12-18) is pinned on its own below; these are the field labels.
const headerLabels = (tree) => textsIn(header(tree)).map((n) => words(n).join('')).filter((l) => l !== 'Done');
const doneLabel = (tree) => textsIn(header(tree)).filter((n) => words(n).join('') === 'Done');
// The labels over the fields, in order (everything between Last and the check).
const wellLabelsOf = (tree) => {
  const bar = header(tree);
  const wells = bar.findAll((n) => typeof n.type === 'string' && flat(n.props.style).flex === 1 && flat(n.props.style).flexDirection === 'row');
  return textsIn(one(wells)).map((n) => words(n).join(''));
};
const labelText = (tree, content) => one(textsIn(header(tree)).filter((n) => words(n).join('') === content));

describe('SetTable column labels', () => {
  test('slice T2: the tick column has a "Done" label, in the same muted small role, in a column as wide as the tick box', () => {
    const tree = render({});
    const done = doneLabel(tree);
    expect(done).toHaveLength(1);
    expect(flat(done[0].props.style).color).toBe(pv.color.muted);
    let up = done[0].parent; let width;
    while (up && width === undefined) { width = flat(up.props && up.props.style).width; up = up.parent; }
    expect(width).toBe(48);
  });

  test('Set, Last and one label per field (kg, Reps), in muted ink at the small detail role', () => {
    const tree = render({});
    expect(headerLabels(tree)).toEqual(['Set', 'Last', 'kg', 'Reps']);
    ['Set', 'Last', 'kg', 'Reps'].forEach((label) => {
      const s = flat(labelText(tree, label).props.style);
      expect(s.color).toBe(pv.color.muted);
      expect(s.fontSize).toBe(pv.text.detailSmall.fontSize);
      expect(s.fontFamily).toBe(pv.text.detailSmall.fontFamily);
    });
  });

  test('the labels are written in sentence case, never uppercase', () => {
    const tree = render({ columnsLabel: { weight: 'lb' } });
    textsIn(header(tree)).forEach((n) => {
      expect(flat(n.props.style).textTransform).toBeUndefined();
    });
    const shown = headerLabels(tree);
    shown.forEach((label) => expect(label).not.toBe(label.toUpperCase()));
    expect(shown).not.toContain('SET');
    expect(shown).not.toContain('LAST');
    expect(shown).not.toContain('KG');
    expect(shown).not.toContain('REPS');
  });

  test('the header is hidden from the accessibility tree', () => {
    const bar = header(render({}));
    expect(bar.props.accessibilityElementsHidden).toBe(true);
    expect(bar.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  test('there is no TARGET label, no joined "kg . Reps" label and no ALL label', () => {
    const tree = render({ onLogRemaining: () => {}, remainingCount: 3 });
    const shown = words(tree.toJSON());
    expect(shown).not.toContain('TARGET');
    expect(shown).not.toContain('Target');
    expect(shown).not.toContain('ALL');
    expect(shown).not.toContain('All');
    expect(shown.join(' ')).not.toMatch(/kg\s*[·.]\s*Reps/i);
  });

  test('the labels follow the unit, and fall back to kg over Reps without one', () => {
    expect(wellLabelsOf(render({ columnsLabel: { weight: 'lb' } }))).toEqual(['lb', 'Reps']);
    expect(wellLabelsOf(render({ columnsLabel: {} }))).toEqual(['kg', 'Reps']);
    expect(wellLabelsOf(render({ columnsLabel: undefined }))).toEqual(['kg', 'Reps']);
  });

  // RE-PINNED (design pass 2026-12-19, item 5; moves the owner review's one inner edge from 12 to 16): set 32 and Last 68, and the label row takes the rows' own
  // 16 dp inset (the panels' inner inset), so "Set" starts on the set numbers and "Done" centres on the check box.
  test('the labels sit on the row grid: the same widths and inset, an 8 dp gap, a set label 32 wide, a Last label 68 wide, a 48 dp check column', () => {
    const tree = render({});
    expect(flat(labelText(tree, 'Set').props.style).width).toBe(SET_COLUMNS.marker);
    expect(flat(labelText(tree, 'Last').props.style).width).toBe(SET_COLUMNS.last);
    expect(SET_COLUMNS).toEqual({ marker: 32, last: 68, check: 48 });
    const bar = flat(header(tree).props.style);
    expect(bar.paddingHorizontal).toBe(SetRowModule.ROW_INSET);
    expect(SetRowModule.ROW_INSET).toBe(16);
    expect(bar.flexDirection).toBe('row');
    expect(bar.gap).toBe(8);
    const check = header(tree).findAll((n) => typeof n.type === 'string' && flat(n.props.style).width === SET_COLUMNS.check);
    expect(check).toHaveLength(1);
    const wells = one(header(tree).findAll((n) => typeof n.type === 'string' && flat(n.props.style).flex === 1 && flat(n.props.style).flexDirection === 'row'));
    expect(flat(wells.props.style).gap).toBe(8);
    expect(flat(wells.props.style).minWidth).toBe(0);
    ['kg', 'Reps'].forEach((label) => {
      const s = flat(labelText(tree, label).props.style);
      expect(s.flex).toBe(1);
      expect(s.minWidth).toBe(0);
    });
  });

  // RE-PINNED (LOC-863, piece 6; found by the clip check at 360 wide and 2.0x text): the field labels
  // (kg, Reps) are no longer cut to one line, so a label is drawn whole at any text size; they never
  // fit-scale. Only the short fixed labels (Set, Last) stay one line.
  test('a label is never fit-scaled; the field labels may wrap and so are never cut', () => {
    const tree = render({});
    textsIn(header(tree)).forEach((n) => {
      expect(n.props.adjustsFontSizeToFit).toBeUndefined();
    });
    // The last two labels are the field labels (kg, Reps).
    textsIn(header(tree)).slice(-3, -1).forEach((n) => expect(n.props.numberOfLines).toBeUndefined());
  });

  test('from 1.3x text the Last label goes (each row carries its own Last line); below it, it stays', () => {
    expect(headerLabels(render({}, { fontScale: 1.29 }))).toEqual(['Set', 'Last', 'kg', 'Reps']);
    [1.3, 2.0].forEach((fontScale) => {
      expect(headerLabels(render({}, { width: 360, fontScale }))).toEqual(['Set', 'kg', 'Reps']);
    });
  });

  // With the set column at 32 (one inner edge, 19 Dec 2026), "Set" at 2.0x (39 dp) would be cut: from 1.3x the label
  // takes the rows' stacked set column (48), the room the Last column gave back.
  test('from 1.3x the "Set" label is as wide as the rows\' stacked set column, below it the normal one', () => {
    expect(flat(labelText(render({}, { fontScale: 1.29 }), 'Set').props.style).width).toBe(SET_COLUMNS.marker);
    [1.3, 2.0].forEach((fontScale) => {
      expect(flat(labelText(render({}, { width: 360, fontScale }), 'Set').props.style).width).toBe(SetRowModule.MARKER_STACKED);
    });
  });
});

// RE-PINNED (owner review on the phone, 19 Dec 2026): "Log remaining" is no longer a bare text row with a hairline; it
// is the second compact secondary button of the ONE row that closes the table, beside "+ Add set" (Hevy and Fitbod end
// the set list with Add set). Same handler, same testID, same spoken phrase, the same 48 dp reach (36 dp drawn, the rest
// from the button's own slop), drawn only when the screen gives it a handler. Its visible words may shorten to
// "Log remaining N"; the spoken label keeps the full phrase.
const Button = require('../../../Button').default;
const buttonsOf = (tree, testID) => tree.root.findAll((n) => n.type === Button && n.props.testID === testID);
const pressButton = (node) => withWindow(390, 1, () => { act(() => { node.props.onPress(); }); });

describe('SetTable log remaining sets (F-193)', () => {
  test('without onLogRemaining nothing is drawn: no button, no glyph, no word, no control', () => {
    const tree = render({ rows: [row('a', 1, 'next')], remainingCount: 3 });
    expect(byId(tree, 'volyume-btn-log-remaining')).toHaveLength(0);
    expect(words(tree.toJSON()).join(' ')).not.toMatch(/remaining/i);
    expect(tree.root.findAll((n) => n.props && n.props.name === 'checkmark')).toHaveLength(0);
  });

  test('with onLogRemaining and a count it reads "Log remaining N" and is spoken "Log the remaining N sets as shown"', () => {
    const tree = render({ onLogRemaining: () => {}, remainingCount: 3, rows: [row('a', 1, 'next')] });
    const button = one(byId(tree, 'volyume-btn-log-remaining'));
    expect(button.props.accessibilityLabel).toBe('Log the remaining 3 sets as shown');
    expect(button.props.accessibilityRole).toBe('button');
    expect(words(button).join('')).toBe('Log remaining 3');
    expect(words(tree.toJSON())).toContain('Log remaining 3');
  });

  test('with no count (or one) it reads "Log remaining sets"', () => {
    [0, 1, undefined].forEach((remainingCount) => {
      const tree = render({ onLogRemaining: () => {}, remainingCount });
      const button = one(byId(tree, 'volyume-btn-log-remaining'));
      expect(words(button).join('')).toBe('Log remaining sets');
      expect(button.props.accessibilityLabel).toBe('Log the remaining sets as shown');
    });
  });

  test('the old ALL column label is gone', () => {
    const tree = render({ onLogRemaining: () => {}, remainingCount: 4, rows: THREE_LOGGED });
    expect(words(tree.toJSON())).not.toContain('ALL');
    expect(headerLabels(tree)).not.toContain('ALL');
  });

  test('a hit area of at least 48 dp: the compact secondary button, 36 dp drawn, grown through its own slop', () => {
    const tree = render({ onLogRemaining: () => {}, remainingCount: 3 });
    const kit = one(buttonsOf(tree, 'volyume-btn-log-remaining'));
    expect(kit.props.variant).toBe('secondary');
    expect(kit.props.size).toBe('sm');
    const button = one(byId(tree, 'volyume-btn-log-remaining'));
    const drawn = flat(button.props.style).minHeight;
    expect(drawn).toBe(36);
    expect(drawn + button.props.hitSlop.top + button.props.hitSlop.bottom).toBeGreaterThanOrEqual(48);
  });

  test('pressing it calls onLogRemaining with no arguments', () => {
    const onLogRemaining = jest.fn();
    const tree = render({ onLogRemaining, remainingCount: 2 });
    pressButton(one(buttonsOf(tree, 'volyume-btn-log-remaining')));
    expect(onLogRemaining).toHaveBeenCalledTimes(1);
    expect(onLogRemaining).toHaveBeenCalledWith();
  });

  test('it sits under the rows, after the last one', () => {
    const tree = render({ onLogRemaining: () => {}, remainingCount: 2, rows: [row('a', 1, 'next'), row('b', 2, 'pending'), row('c', 3, 'pending')] });
    const shown = words(tree.toJSON());
    expect(shown.indexOf('Log remaining 2')).toBeGreaterThan(shown.lastIndexOf('3'));
  });

  test('it carries a check glyph, and no bare text row or hairline is left', () => {
    const tree = render({ onLogRemaining: () => {}, remainingCount: 2 });
    const kit = one(buttonsOf(tree, 'volyume-btn-log-remaining'));
    expect(kit.props.icon).toBe('checkmark');
    expect(pressOf(tree, 'Log the remaining 2 sets as shown')).toHaveLength(0);
    const bar = hosts(tree, (p) => flat(p.style).borderTopWidth === 1 && flat(p.style).borderTopColor === pv.color.line);
    expect(bar).toHaveLength(0);
  });
});

describe('SetTable closes with "+ Add set" (owner review on the phone, 19 Dec 2026)', () => {
  test('without onAddSet and onLogRemaining there is no closing row', () => {
    const tree = render({ rows: [row('a', 1, 'next')] });
    expect(byId(tree, 'volyume-set-table-footer')).toHaveLength(0);
    expect(byId(tree, 'volyume-btn-extra-set')).toHaveLength(0);
  });

  test('Add set is a compact secondary button with the add glyph, its testID and label, under the last row; a press calls onAddSet', () => {
    const onAddSet = jest.fn();
    const tree = render({ onAddSet, rows: [row('a', 1, 'next'), row('b', 2, 'pending')] });
    const kit = one(buttonsOf(tree, 'volyume-btn-extra-set'));
    expect(kit.props).toEqual(expect.objectContaining({ variant: 'secondary', size: 'sm', icon: 'add', title: 'Add set', accessibilityLabel: 'Add set' }));
    const shown = words(tree.toJSON());
    expect(shown.indexOf('Add set')).toBeGreaterThan(shown.lastIndexOf('2'));
    pressButton(kit);
    expect(onAddSet).toHaveBeenCalledTimes(1);
    expect(onAddSet).toHaveBeenCalledWith();
  });

  test('one row: Add set first, Log remaining second, equal halves; Add set alone takes the whole width', () => {
    const both = render({ onAddSet: () => {}, onLogRemaining: () => {}, remainingCount: 2 });
    const footer = one(byId(both, 'volyume-set-table-footer'));
    expect(flat(footer.props.style).flexDirection).toBe('row');
    const cells = footer.children.filter((c) => typeof c !== 'string');
    expect(cells).toHaveLength(2);
    cells.forEach((c) => expect(flat(c.props.style).flex).toBe(1));
    const shown = words(both.toJSON());
    expect(shown.indexOf('Add set')).toBeLessThan(shown.indexOf('Log remaining 2'));
    const alone = render({ onAddSet: () => {} });
    const lone = one(byId(alone, 'volyume-set-table-footer')).children.filter((c) => typeof c !== 'string');
    expect(lone).toHaveLength(1);
    expect(flat(lone[0].props.style).flex).toBe(1);
  });

  test('at large text the two stack, one to a line', () => {
    const tree = render({ onAddSet: () => {}, onLogRemaining: () => {}, remainingCount: 2 }, { fontScale: 2 });
    const footer = one(byId(tree, 'volyume-set-table-footer'));
    expect(flat(footer.props.style).flexDirection).toBe('column');
  });

  test('spacing comes from the tokens', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'SetTable.js'), 'utf8');
    expect(src).toMatch(/footer: \{ flexDirection: 'row', gap: pv\.space\.sm, marginTop: pv\.space\.sm \}/);
    expect(src).toContain("import useStackAtLargeText from '../../../hooks/useStackAtLargeText';");
  });
});

describe('SetTable rows and callbacks', () => {
  test('renders one SetRow per row in order', () => {
    const tree = render({ rows: [row('a', 1, 'logged'), row('b', 2, 'next'), row('c', 3, 'pending')] });
    expect(markersShown(tree)).toEqual([1, 2, 3]);
  });

  test('empty or missing rows render only the labels', () => {
    expect(markersShown(render({ rows: [] }))).toEqual([]);
    expect(markersShown(render({ rows: undefined }))).toEqual([]);
    expect(headerLabels(render({ rows: undefined }))).toEqual(['Set', 'Last', 'kg', 'Reps']);
  });

  test('table-level onCheck gets the row id; onPressWell gets the id and the field', () => {
    const onCheck = jest.fn();
    const onPressWell = jest.fn();
    const tree = render({ rows: [row('r1', 1, 'logged'), row('r2', 2, 'next')], onCheck, onPressWell });
    press(one(pressOf(tree, 'Log set 2')));
    press(one(pressOf(tree, 'Set 1 weight')));
    press(one(pressOf(tree, 'Set 2 reps')));
    expect(onCheck.mock.calls).toEqual([['r2']]);
    expect(onPressWell.mock.calls).toEqual([['r1', 'weight'], ['r2', 'reps']]);
  });

  test('the next row keeps volyume-btn-complete-set through the table', () => {
    const tree = render({ rows: [row('r1', 1, 'logged'), row('r2', 2, 'next')], onCheck: () => {} });
    expect(byId(tree, 'volyume-btn-complete-set')).toHaveLength(1);
  });

  test('row-level callbacks are used when the table gives none, and onPressLast always flows through', () => {
    const rowCheck = jest.fn();
    const rowWell = jest.fn();
    const onPressLast = jest.fn();
    const tree = render({ rows: [row('r2', 2, 'next', { onCheck: rowCheck, onPressWell: rowWell, onPressLast })] });
    press(one(pressOf(tree, 'Log set 2')));
    press(one(pressOf(tree, 'Set 2 weight')));
    press(one(pressOf(tree, "Open last workout")));
    expect(rowCheck).toHaveBeenCalledTimes(1);
    expect(rowCheck).toHaveBeenCalledWith();
    expect(rowWell).toHaveBeenCalledWith('weight');
    expect(onPressLast).toHaveBeenCalledTimes(1);
  });

  test('a table-level callback wins over the row\'s own', () => {
    const rowCheck = jest.fn();
    const rowWell = jest.fn();
    const onCheck = jest.fn();
    const onPressWell = jest.fn();
    const tree = render({ rows: [row('r2', 2, 'next', { onCheck: rowCheck, onPressWell: rowWell })], onCheck, onPressWell });
    press(one(pressOf(tree, 'Log set 2')));
    press(one(pressOf(tree, 'Set 2 reps')));
    expect(onCheck).toHaveBeenCalledWith('r2');
    expect(onPressWell).toHaveBeenCalledWith('r2', 'reps');
    expect(rowCheck).not.toHaveBeenCalled();
    expect(rowWell).not.toHaveBeenCalled();
  });

  test('onRowLayout is called with the row id and its y inside the table', () => {
    const onRowLayout = jest.fn();
    const tree = render({
      rows: [row('r1', 1, 'logged', { testIDs: { row: 'row-1' } }), row('r2', 2, 'next', { testIDs: { row: 'row-2' } })],
      onRowLayout,
    });
    act(() => { one(byId(tree, 'row-2')).props.onLayout({ nativeEvent: { layout: { x: 0, y: 120, width: 300, height: 56 } } }); });
    act(() => { one(byId(tree, 'row-1')).props.onLayout({}); });
    expect(onRowLayout.mock.calls).toEqual([['r2', 120], ['r1', 0]]);
  });

  test('without onRowLayout a row\'s own onLayout still reaches its view', () => {
    const own = jest.fn();
    const tree = render({ rows: [row('r1', 1, 'next', { onLayout: own, testIDs: { row: 'row-1' } })] });
    // B5: the table hands the row a stable proxy that calls the row's own function.
    const evt = { nativeEvent: { layout: { y: 7 } } };
    act(() => { one(byId(tree, 'row-1')).props.onLayout(evt); });
    expect(own).toHaveBeenCalledWith(evt);
  });
});

describe('SetTable shows every row (LOC-1016, L2: the approved frame has no fold)', () => {
  const ROWS_SIX = [
    row('a', 'W', 'logged'), row('b', 1, 'logged'), row('c', 2, 'logged'), row('d', 3, 'logged'),
    row('e', 4, 'next'), row('f', 5, 'pending'),
  ];

  test.each([
    ['390 at normal text', 390, 1],
    ['360 at 2.0x text', 360, 2],
  ])('three or more logged rows are all drawn, with no fold line (%s)', (_name, width, fontScale) => {
    const tree = render({ rows: THREE_LOGGED }, { width, fontScale });
    expect(markersShown(tree)).toEqual(['W', 1, 2, 3, 4]);
    expect(words(tree.toJSON()).join(' ')).not.toMatch(/earlier/i);
    expect(hosts(tree, (p) => /earlier/i.test(p.accessibilityLabel || ''))).toHaveLength(0);
  });

  test('more logged rows are all drawn too, in display order', () => {
    const tree = render({ rows: ROWS_SIX });
    expect(markersShown(tree)).toEqual(['W', 1, 2, 3, 4, 5]);
    expect(words(tree.toJSON()).join(' ')).not.toMatch(/earlier/i);
  });

  test('the row being edited is drawn, and reaches its well callback through the table', () => {
    const onPressWell = jest.fn();
    const rows = [
      row('a', 'W', 'logged'),
      row('b', 1, 'logged', { wells: { weight: 70, reps: 8, state: 'editing', editingField: 'weight' } }),
      row('c', 2, 'logged'),
      row('d', 3, 'next'),
    ];
    const tree = render({ rows, onPressWell });
    expect(markersShown(tree)).toEqual(['W', 1, 2, 3]);
    rowsShown(tree)[1].props.onPressWell('reps');
    expect(onPressWell).toHaveBeenCalledWith('b', 'reps');
  });

  test('every row reports its y for the scroll to the row being typed into', () => {
    const onRowLayout = jest.fn();
    const rows = THREE_LOGGED.map((r) => ({ ...r, testIDs: { row: `row-${r.id}` } }));
    const tree = render({ rows, onRowLayout });
    rows.forEach((r, i) => {
      act(() => { one(byId(tree, `row-${r.id}`)).props.onLayout({ nativeEvent: { layout: { y: 40 * i } } }); });
    });
    expect(onRowLayout.mock.calls).toEqual(THREE_LOGGED.map((r, i) => [r.id, 40 * i]));
  });

  test('the source keeps no fold state, constant or toggle', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'SetTable.js'), 'utf8');
    expect(src).not.toMatch(/FOLD_AT|foldable|FoldLine|setExpanded|earlier sets/);
  });
});

describe('SetTable kinds (column labels and row pass-through)', () => {
  test.each([
    ['weight_reps', { weight: 'kg' }, 'kg', ['kg', 'Reps']],
    [undefined, { weight: 'lb' }, 'lb', ['lb', 'Reps']],
    ['reps_only', { weight: 'kg' }, 'kg', ['Reps']],
    ['duration', { weight: 'kg' }, 'kg', ['Time']],
    ['distance', { weight: 'kg' }, 'kg', ['m', 'Time']],
    ['distance', { weight: 'lb' }, 'lb', ['yd', 'Time']],
  ])('kind %s with %j and units %s labels the fields %j, one label per field', (kind, columnsLabel, units, expected) => {
    const tree = render({ kind, columnsLabel, units });
    expect(wellLabelsOf(tree)).toEqual(expected);
    expect(headerLabels(tree)).toEqual(['Set', 'Last', ...expected]);
    expect(words(tree.toJSON())).not.toContain('TARGET');
    const wells = header(tree).findAll((n) => typeof n.type === 'string' && flat(n.props.style).flex === 1 && flat(n.props.style).flexDirection === 'row');
    textsIn(one(wells)).forEach((n) => {
      expect(flat(n.props.style).flex).toBe(1);
      expect(n.props.style).toBeDefined();
    });
  });

  test('units default to kg for the distance label (metres)', () => {
    expect(wellLabelsOf(render({ kind: 'distance' }))).toEqual(['m', 'Time']);
  });

  test('kind, units, inputField, onLongPressRow and checkLabel reach every SetRow', () => {
    const onChangeText = jest.fn();
    const inputField = { field: 'weight', value: '70', onChangeText, keyboardType: 'decimal-pad', testID: 'in' };
    const onLongPressRow = jest.fn();
    const rows = [row('a', 1, 'next', { kind: 'distance', units: 'lb', inputField, onLongPressRow, checkLabel: 'Start cluster' })];
    const tree = render({ rows });
    const p = rowsShown(tree)[0].props;
    expect(p.kind).toBe('distance');
    expect(p.units).toBe('lb');
    // B5: functions reach the row as stable proxies that call the row's own function; values pass through.
    expect(p.inputField).toEqual({ ...inputField, onChangeText: expect.any(Function) });
    act(() => { p.inputField.onChangeText('71'); p.onLongPressRow(); });
    expect(onChangeText).toHaveBeenCalledWith('71');
    expect(onLongPressRow).toHaveBeenCalledTimes(1);
    expect(p.checkLabel).toBe('Start cluster');
    expect(byLabel(tree, 'Start cluster')).toHaveLength(1);
  });

  test('rows take the table kind and units unless they name their own', () => {
    const tree = render({
      kind: 'duration',
      units: 'lb',
      rows: [row('a', 1, 'next'), row('b', 2, 'pending', { kind: 'reps_only', units: 'kg' })],
    });
    const [a, b] = rowsShown(tree).map((r) => r.props);
    expect(a.kind).toBe('duration');
    expect(a.units).toBe('lb');
    expect(b.kind).toBe('reps_only');
    expect(b.units).toBe('kg');
  });

  test('a kind reaches the rows\' fields: a duration table draws one time field per row', () => {
    const tree = render({ kind: 'duration', rows: [row('a', 1, 'next', { wells: { reps: 90, state: 'next' } })] });
    expect(byLabel(tree, 'Set 1 time')).toHaveLength(1);
    expect(byLabel(tree, 'Set 1 weight')).toHaveLength(0);
    expect(words(one(byLabel(tree, 'Set 1 time'))).join('')).toBe('1:30');
  });

  test('the table\'s rows lay out at large text without the Last column', () => {
    const tree = render({ rows: [row('a', 1, 'next')] }, { width: 360, fontScale: 2.0 });
    expect(headerLabels(tree)).toEqual(['Set', 'kg', 'Reps']);
    expect(words(tree.toJSON())).toContain('Last');
    expect(rowsShown(tree)).toHaveLength(1);
  });
});

describe('SetTable source guard', () => {
  const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'SetTable.js'), 'utf8');

  test('no hex or rgb literal: colours come from the tokens', () => {
    expect(SRC).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(SRC).not.toMatch(/rgba?\(/);
  });

  test('no fontSize or fontWeight literal: type comes from the roles', () => {
    expect(SRC).not.toMatch(/fontSize\s*:/);
    expect(SRC).not.toMatch(/fontWeight\s*:/);
  });

  test('no uppercase transform and no ALL label', () => {
    expect(SRC).not.toMatch(/textTransform/);
    expect(SRC).not.toMatch(/>\s*ALL\s*</);
  });

  test('no em dash', () => {
    expect(SRC).not.toContain(String.fromCharCode(0x2014));
  });

  test('no estimated max, plate readout, RPE or RIR', () => {
    expect(SRC).not.toMatch(/\b(e1rm|1rm|est\.? ?max|plate|rpe|rir)\b/i);
  });
});

// B5 (best-practice audit): typing in one logger well must not re-render every set row. The screen hands SetTable fresh
// closures and objects on every render; SetTable gives each row stable proxies and a memoised shell, so only the row whose
// values changed renders again, and a handler passed later is still the one that runs (no stale closure).
describe('SetTable render count (B5)', () => {
  // A fresh set of rows on every call, as the screen builds them on each render.
  function makeRows({ typed = '', onCheck = () => {} }) {
    return ['a', 'b', 'c'].map((id, i) => ({
      id,
      marker: i + 1,
      last: { text: '70 x 8', stale: false },
      wells: { weight: 70, reps: 8, state: i === 2 ? 'next' : 'logged' },
      check: i === 2 ? 'next' : 'logged',
      inputField: i === 2 ? { field: 'weight', value: typed, onChangeText: () => {} } : null,
      onPressWell: () => {},
      onCheck: i === 2 ? onCheck : () => {},
      swipe: { enabled: true, onAdd: () => {}, onDelete: () => {}, deleteLabel: 'Delete set' },
      testIDs: { row: `rc-${id}` },
    }));
  }

  test('typing into one row re-renders that row only', () => {
    Object.keys(mockRowRenders).forEach((k) => delete mockRowRenders[k]);
    const tree = render({ rows: makeRows({ typed: '' }) });
    expect(mockRowRenders).toEqual({ 'rc-a': 1, 'rc-b': 1, 'rc-c': 1 });
    withWindow(390, 1, () => {
      act(() => { tree.update(<SetTable rows={makeRows({ typed: '7' })} columnsLabel={{ weight: 'kg' }} />); });
      act(() => { tree.update(<SetTable rows={makeRows({ typed: '72' })} columnsLabel={{ weight: 'kg' }} />); });
    });
    expect(mockRowRenders['rc-a']).toBe(1);
    expect(mockRowRenders['rc-b']).toBe(1);
    expect(mockRowRenders['rc-c']).toBe(3);
  });

  test('a row that did not re-render still calls the latest handler, never a stale one', () => {
    const first = jest.fn();
    const second = jest.fn();
    const tree = render({ rows: makeRows({ onCheck: first }) });
    withWindow(390, 1, () => {
      act(() => { tree.update(<SetTable rows={makeRows({ onCheck: second })} columnsLabel={{ weight: 'kg' }} />); });
    });
    const rowC = rowsShown(tree).find((r) => r.props.testIDs.row === 'rc-c');
    act(() => { rowC.props.onCheck(); });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

// Tick speed, 24 Dec 2026: the next set reads as live the moment the one before it is ticked, so it has to be live. The
// screen is still saving then; the tap is kept and handed on when that save has ended.
describe('SetTable keeps a tap made while the set before it is saving', () => {
  const wells = (weight, reps, state) => ({ weight, reps, state });
  // The table over a stand-in screen: a tick saves until `land` (or `fail`) is called.
  function logger({ after = { weight: '80', reps: 8 }, refuseCheck } = {}) {
    const calls = [];
    let settle;
    let logged = 0;
    const onCheck = () => { calls.push(`log ${logged + 1}`); return new Promise((ok, no) => { settle = { ok, no }; }); };
    const rows = () => [
      ...Array.from({ length: logged }, (_, i) => row(`set-${i + 1}`, i + 1, 'logged', { wells: wells('80', 8, 'logged') })),
      row('next', logged + 1, 'next', {
        tickAhead: true, onCheck, onPressWell: (field) => calls.push(`open ${field} of ${logged + 1}`),
        wells: logged ? wells(after.weight, after.reps, 'next') : wells('80', 8, 'next'),
      }),
      ...Array.from({ length: 2 - logged }, (_, i) => row(`pending-${logged + 2 + i}`, logged + 2 + i, 'pending', { onCheck: undefined, wells: wells(80, '8-12', 'pending') })),
    ];
    const element = () => <SetTable rows={rows()} refuseCheck={refuseCheck} columnsLabel={{ weight: 'kg' }} />;
    const tree = render({ rows: rows(), refuseCheck });
    const settled = (fn) => withWindow(390, 1, () => act(async () => { fn(); }));
    return {
      calls,
      shown: (i) => rowsShown(tree)[i].props,
      tick: (i, touch) => settled(() => { const p = rowsShown(tree)[i].props; if (!p.refuseCheck?.(touch)) p.onCheck(); }),
      tapWell: (i, field) => settled(() => { rowsShown(tree)[i].props.onPressWell(field); }),
      land: () => settled(() => { logged += 1; tree.update(element()); settle.ok(); }),
      fail: () => settled(() => { settle.no(new Error('disk')); }),
    };
  }

  test('the next row takes a tick at once and it logs, once, when the first set is stored', async () => {
    const l = logger();
    await l.tick(0);
    expect(l.shown(0).check).toBe('logged');
    expect(l.shown(1).check).toBe('next');
    await l.tick(1);
    await l.tick(1);
    expect(l.calls).toEqual(['log 1']);
    await l.land();
    expect(l.calls).toEqual(['log 1', 'log 2']);
    await l.land();
    expect(l.calls).toEqual(['log 1', 'log 2']);
  });

  test('both ticks show as logged on the press itself, and both rows then log, once each', async () => {
    const l = logger();
    // Synchronous act, and the first save never settles: what shows here shows without waiting for it.
    withWindow(390, 1, () => { act(() => { l.shown(0).onCheck(); }); });
    expect(l.shown(0).check).toBe('logged');
    withWindow(390, 1, () => { act(() => { l.shown(1).refuseCheck?.(null); l.shown(1).onCheck(); }); });
    expect(l.shown(1).check).toBe('logged');
    await act(async () => {});
    expect(l.calls).toEqual(['log 1']);
    await l.land();
    expect(l.calls).toEqual(['log 1', 'log 2']);
    expect(l.shown(1).check).toBe('logged');
    await l.land();
    expect(l.calls).toEqual(['log 1', 'log 2']);
    expect([l.shown(0).check, l.shown(1).check]).toEqual(['logged', 'logged']);
  });

  test('a bounce of the same touch is never drawn as a second tick', async () => {
    const l = logger({ refuseCheck: () => false });
    await l.tick(0, { at: 1000, y: 200 });
    await l.tick(1, { at: 1150, y: 204 });
    expect(l.shown(1).check).toBe('next');
    await l.land();
    expect(l.calls).toEqual(['log 1']);
  });

  test('a box tap after a kept tick takes the drawn tick back and only opens the box', async () => {
    const l = logger();
    await l.tick(0);
    await l.tick(1);
    await l.tapWell(1, 'reps');
    expect(l.shown(1).check).toBe('next');
    await l.land();
    expect(l.calls).toEqual(['log 1', 'open reps of 2']);
  });

  test('a tap on one of its boxes opens that box on the same set', async () => {
    const l = logger();
    await l.tick(0);
    await l.tapWell(1, 'reps');
    expect(l.calls).toEqual(['log 1']);
    await l.land();
    expect(l.calls).toEqual(['log 1', 'open reps of 2']);
  });

  test('numbers the save changed are never logged by a tap on the old ones', async () => {
    const l = logger({ after: { weight: '77.5', reps: 8 } });
    await l.tick(0);
    await l.tick(1);
    await l.land();
    expect(l.calls).toEqual(['log 1']);
    expect(l.shown(1).check).toBe('next');
  });

  test('a failed save drops the kept tap', async () => {
    const l = logger();
    await l.tick(0);
    await l.tick(1);
    expect(l.shown(1).check).toBe('logged');
    await l.fail();
    expect(l.calls).toEqual(['log 1']);
    expect(l.shown(0).check).toBe('next');
    expect(l.shown(1).check).toBe('pending');
  });

  test('the repeat-touch guard still judges a kept tap, by its own touch', async () => {
    const refuseCheck = jest.fn(() => false);
    const l = logger({ refuseCheck });
    await l.tick(0, 'first');
    refuseCheck.mockReturnValue(true);
    await l.tick(1, 'second');
    await l.land();
    expect(refuseCheck).toHaveBeenLastCalledWith('second');
    expect(l.calls).toEqual(['log 1']);
  });

  test('saysTheSame: equal figures, or a rep count inside the drawn range', () => {
    const { saysTheSame } = require('../SetTable');
    expect(saysTheSame({ weight: 80, reps: '8\u201312' }, { weight: '80', reps: 12 })).toBe(true);
    expect(saysTheSame({ weight: '', reps: 10 }, { weight: '', reps: '10' })).toBe(true);
    expect(saysTheSame({ weight: 80, reps: '8-12' }, { weight: '80', reps: 13 })).toBe(false);
    expect(saysTheSame({ weight: 80, reps: '8-12' }, { weight: '80', reps: '' })).toBe(false);
    expect(saysTheSame({ weight: '', reps: 8 }, { weight: '0', reps: 8 })).toBe(false);
  });
});
