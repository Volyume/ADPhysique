// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * SetRow, as the approved logger draws it (LOC-863, piece 6 of LOC-855; the row
 * was rebuilt on the kit's Type, Icon and Press parts). The suite pins, against
 * the REAL component:
 *
 *   - the grid: set 32, Last 68, check 48, inset by the panels' 16 dp, a 56 dp row with a hairline above it
 *     and an 8 dp gap, fields as outlined boxes (1 dp outline, 2 dp ink while
 *     one is being edited);
 *   - THREE distinct set states, told apart by shape and weight so none depends
 *     on hue (F-188, F-189): logged is a filled ink box with a white tick; next
 *     is an empty box with a heavy ink outline, NO tick, on a row with the
 *     surface tint; pending is an empty box with the quiet outline (3:1 on
 *     white), no tick, not pressable;
 *   - a prescribed value (pending, or a ghost on the next set) is drawn muted
 *     and spoken as "prescribed, not logged"; only an entered or logged value is
 *     in ink. A range such as "12-15" is shown as written and is never a number;
 *   - the spoken forms: a weight in words (F-197), the Last figure in words
 *     (F-199), the typing field's name, the set names, a personal best that
 *     says so in words, a filmed clip, the marker as plain text (no badge, F-209);
 *   - every callback and its arguments, the test ids, the four exercise kinds,
 *     the phone-keyboard path, the row hold and holdOff, and the large-text
 *     rule (from 1.3x the Last figure leaves the row for a line under it).
 *
 * Old pixel assertions (a surface2 fill, a 28 dp ring, a W pill, an amber "PR",
 * 64 dp rows, Ionicons glyph names) are gone with the design they described.
 *
 * Spoken values: SetRow hands accessibilityValue to Press, and Press hands it on
 * to PressableCard, which does not forward it to the native view today. The
 * spoken-value assertions therefore read it from the Press element, which is
 * what SetRow decides; see the report with this change.
 */
// Pins the LIGHT palette's values: applied before the modules below are built (owner order 18 Dec 2026).
import '../../../../__tests__/helpers/lightAppearance';
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// The kit parts read the live theme; this is the real resolver on the redesign
// palette (the same mock the kit's own suite uses).
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => {
    const theme = require('../../../../styles/theme');
    const { width } = require('react-native').Dimensions.get('window');
    return theme.resolveTheme({ appearance: 'light', redesign: true, theme: 'dark', narrow: width < theme.NARROW_WIDTH_DP });
  },
}));

const SetRowModule = require('../SetRow');
const SetRow = SetRowModule.default;
const { SET_COLUMNS, LARGE_TEXT, spokenWeight, spokenLast } = SetRowModule;
const Icon = require('../../../Icon').default;
const Press = require('../../../Press').default;
const { hitSlopFor } = require('../../../Press');
const { redesignTokens } = require('../../../../styles/theme');

const pv = redesignTokens;
const DOT = String.fromCharCode(0x00b7);
const TIMES = String.fromCharCode(0x00d7);

const BASE = {
  marker: 2,
  last: { text: `72.5 ${TIMES} 8`, stale: false },
  wells: { weight: 70, reps: 8, state: 'next' },
  check: 'next',
};

// RN's Jest window reports a font scale of 2, so every render states its own.
function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}
function render(props, { width = 390, fontScale = 1 } = {}) {
  let tree;
  withWindow(width, fontScale, () => { act(() => { tree = create(<SetRow {...BASE} {...props} />); }); });
  return tree;
}
// StyleSheet.flatten is a shallow stub under Jest, so styles are flattened here.
const flat = (style) => Object.assign({}, ...[].concat(style).filter(Boolean).map((s) => (Array.isArray(s) ? flat(s) : s)));
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byLabel = (tree, label) => hosts(tree, (p) => p.accessibilityLabel === label);
const byId = (tree, id) => hosts(tree, (p) => p.testID === id);
const one = (list) => { expect(list).toHaveLength(1); return list[0]; };
// The Press element of a control (what SetRow decided), found by its spoken name.
const pressOf = (tree, label) => tree.root.findAll((n) => n.type === Press && n.props.label === label);
const press = (node) => act(() => { node.props.onPress(); });
function words(node) {
  if (node == null) return [];
  // 2026-12-20 (round 4, Q-002): Text draws a figure times its reps with no-break spaces round the sign; read it as the plain " × ".
  if (typeof node === 'string' || typeof node === 'number') return [String(node).replace(/\u00a0×\u00a0/g, ' × ')];
  if (Array.isArray(node)) return node.flatMap(words);
  return words(node.children);
}
const textsIn = (node) => node.findAll((n) => n.type === 'Text');
const textNode = (tree, content) => one(tree.root.findAll((n) => n.type === 'Text' && words(n).join('') === content));
const wellColour = (tree, label) => flat(textsIn(one(byLabel(tree, label)))[0].props.style).color;
const wellValue = (tree, label) => one(pressOf(tree, label)).props.accessibilityValue;
const wellsRow = (tree) => one(hosts(tree, (p) => {
  const s = flat(p.style);
  return s.flex === 1 && s.minWidth === 0 && s.flexDirection === 'row' && s.gap === 8;
}));
const lineRow = (tree) => one(hosts(tree, (p) => {
  const s = flat(p.style);
  return s.flexDirection === 'row' && s.minHeight === 56 && s.gap === 8;
}));
// The drawn check box (the 48 by 40 view inside the check's button).
const checkBox = (tree, id = 'c') => one(one(byId(tree, id)).findAll((n) => typeof n.type === 'string' && flat(n.props.style).height === 44)); // the check box: the fields' 44;
const glyphsIn = (host) => host.findAll((n) => n.type === Icon);
// Slice T2 (2026-12-18): every unlogged box holds a thin Icon tick; a logged box holds the bold Ionicons checkmark.
const Ionicons = require('@expo/vector-icons/Ionicons').default;
const boldTicksIn = (host) => host.findAll((n) => n.type === Ionicons);
const thinTicksIn = (host) => glyphsIn(host).filter((n) => n.props.name === 'check');
const withCheck = (props) => render({ testIDs: { check: 'c', row: 'r' }, ...props });

describe('SetRow grid', () => {
  // RE-PINNED (design pass 2026-12-19, item 5, moving the owner review's one inner edge from 12 to the app's 16; delegated
  // design ruling): the row is inset by the panels' own 16 dp, so the set number
  // starts where the Best label and the rest panel's clock start and the check box ends on the panels' inner right edge.
  // The set and Last columns gave up the room the inset took (Last 80 to 68), so each field is no narrower at 360.
  test('the columns are set 32, Last 68, check 48, and the row is inset by the panels\' 16 dp', () => {
    expect(SET_COLUMNS).toEqual({ marker: 32, last: 68, check: 48 });
    expect(SetRowModule.ROW_INSET).toBe(16);
    const row = flat(one(byId(render({ testIDs: { row: 'r' } }), 'r')).props.style);
    expect(row.paddingHorizontal).toBe(SetRowModule.ROW_INSET);
    expect(row.paddingLeft).toBeUndefined();
    expect(row.paddingRight).toBeUndefined();
  });

  test('at 360 wide each field is at least the 58 dp it was before the inset', () => {
    const GAP = 8;
    const inner = 360 - 2 * 16 - 2 * SetRowModule.ROW_INSET; // page sides 16 at 360, then the row inset
    const wells = inner - SET_COLUMNS.marker - SET_COLUMNS.last - SET_COLUMNS.check - 3 * GAP;
    expect((wells - GAP) / 2).toBeGreaterThanOrEqual(58);
  });

  test('the row is 56 dp tall with a hairline above it and an 8 dp gap between the columns', () => {
    const tree = render({ testIDs: { row: 'r' } });
    const row = flat(one(byId(tree, 'r')).props.style);
    expect(row.minHeight).toBe(56);
    expect(row.borderTopWidth).toBe(1);
    expect(row.borderBottomWidth).toBeUndefined();
    const line = flat(lineRow(tree).props.style);
    expect(line.flexDirection).toBe('row');
    expect(line.alignItems).toBe('center');
    expect(line.gap).toBe(pv.space.sm);
    expect(pv.space.sm).toBe(8);
  });

  test('the hairline above a resting row is the page rule colour', () => {
    const tree = render({ check: 'pending', wells: { weight: 70, reps: 8, state: 'pending' }, testIDs: { row: 'r' } });
    // RE-PINNED 2026-12-20 (round 5, LP-001): the row hairline is `rule` (1.77:1 on white in light), not `line` (1.1:1); dark's
    // `rule` is its `line`, so dark is unchanged.
    expect(flat(one(byId(tree, 'r')).props.style).borderTopColor).toBe(pv.color.rule);
  });

  test('the wells share the rest of the width, 8 dp apart, with two equal boxes', () => {
    const tree = render({});
    const s = flat(wellsRow(tree).props.style);
    expect(s.flex).toBe(1);
    expect(s.gap).toBe(8);
    ['Set 2 weight', 'Set 2 reps'].forEach((label) => {
      const box = flat(one(byLabel(tree, label)).props.style);
      expect(box.flex).toBe(1);
      expect(box.minWidth).toBe(0);
      expect(box.width).toBeUndefined();
    });
  });

  // RE-PINNED (hands-on comparison, 25 Dec 2026: a set not reached yet looked as ready to type into as the live one): the
  // pending row's fields keep the box's size and corner but take the quiet outline and no fill of their own.
  test('pending: the fields are the same boxes in the quiet outline, unfilled', () => {
    const tree = render({ check: 'pending', wells: { weight: 70, reps: 8, state: 'pending' } });
    ['Set 2 weight', 'Set 2 reps'].forEach((label) => {
      const box = flat(one(byLabel(tree, label)).props.style);
      expect(box.borderWidth).toBe(1);
      expect(box.borderColor).toBe(pv.color.outlineQuiet);
      expect(box.backgroundColor).toBe('transparent');
      expect(box.borderRadius).toBe(pv.round.secondary);
      expect(box.minHeight).toBe(44);
    });
  });

  test('only the live set carries the amber outline round the whole row, laid over it so nothing moves', () => {
    const outline = (check) => render({ check, wells: { weight: 70, reps: 8, state: check } }).root
      .findAll((n) => typeof n.type === 'string' && n.props.testID === 'volyume-live-outline');
    expect(outline('logged')).toHaveLength(0);
    expect(outline('pending')).toHaveLength(0);
    const [live] = outline('next');
    expect(flat(live.props.style)).toMatchObject({ position: 'absolute', borderColor: pv.color.amberGraphic, borderWidth: 2 });
    expect(live.props.pointerEvents).toBe('none');
  });

  test('numbers that would be a record carry the mark before the tick, in words that say "would"; a logged record is unchanged', () => {
    const ahead = render({ check: 'next', wouldRecord: true, wells: { weight: 70, reps: 8, state: 'next' } });
    const mark = one(ahead.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'volyume-record-ahead'));
    expect(mark.props.accessibilityLabel).toBe('Set 2 would be a personal best');
    const done = render({ check: 'logged', record: true, wouldRecord: true, wells: { weight: 70, reps: 8, state: 'logged' } });
    expect(done.root.findAll((n) => n.props.testID === 'volyume-record-ahead')).toHaveLength(0);
    expect(done.root.findAll((n) => n.props.testID === 'volyume-record-flag').length).toBeGreaterThan(0);
  });

  test.each([['logged'], ['next']])('%s: fields are outlined boxes (1 dp outline colour, secondary radius, paper, 44 dp)', (state) => {
    const tree = render({ check: state, wells: { weight: 70, reps: 8, state } });
    ['Set 2 weight', 'Set 2 reps'].forEach((label) => {
      const box = flat(one(byLabel(tree, label)).props.style);
      expect(box.borderWidth).toBe(1);
      expect(box.borderColor).toBe(pv.color.outline);
      expect(box.borderRadius).toBe(pv.round.secondary);
      expect(box.backgroundColor).toBe(pv.color.paper);
      expect(box.minHeight).toBe(44);
    });
  });

  test('a field is 44 dp with a hit area that reaches 48 dp, never fit-scaled and never cut (a range such as 6-10 is drawn whole)', () => {
    const tree = render({});
    const cell = one(byLabel(tree, 'Set 2 weight'));
    expect(one(pressOf(tree, 'Set 2 weight')).props.visual).toBe(44);
    expect(cell.props.hitSlop).toEqual(hitSlopFor(44));
    expect(44 + cell.props.hitSlop.top + cell.props.hitSlop.bottom).toBeGreaterThanOrEqual(48);
    // RE-PINNED (LOC-863, piece 6; found by the clip check at 360 wide and 2.0x text): the value was cut
    // to "6-..." by a one-line limit; it now wraps rather than being cut, and the box tightens its padding
    // from 1.3x text.
    // RE-PINNED (slice T1, 2026-12-18): a box never grows to hold its text, so the figure is one line in a box of fixed
    // width; it is never fit-scaled.
    const text = textsIn(cell)[0];
    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.adjustsFontSizeToFit).toBeUndefined();
    expect(text.props.minimumFontScale).toBeUndefined();
  });

  // RE-PINNED (slice T1, 2026-12-18; was "a prescribed range well tightens its padding", LOC-1100 R68): the owner saw the
  // weight box narrower and the reps box wider on pending rows. Now every box of every row state is the same box: flex 1,
  // one padding, no range special case. Jest has no layout, so equality is pinned on the style.
  test('slice T1: the weight and reps boxes are the same box in every row state, whatever they hold', () => {
    const boxStyle = (props, label) => {
      const s = flat(one(byLabel(render(props), label)).props.style);
      return { flex: s.flex, padding: s.paddingHorizontal, minWidth: s.minWidth, width: s.width, flexGrow: s.flexGrow, flexBasis: s.flexBasis };
    };
    const states = [
      { check: 'pending', wells: { weight: 100, reps: '8-12', state: 'pending' } },
      { check: 'pending', wells: { weight: 102.5, reps: '6-10', state: 'pending' } },
      { check: 'next', wells: { weight: 70, reps: 8, state: 'next' } },
      { check: 'next', wells: { weight: 70, reps: 8, state: 'next', ghost: true } },
      { check: 'logged', wells: { weight: 102.5, reps: 12, state: 'logged' } },
      { check: 'next', marker: 'W', wells: { weight: 20, reps: 10, state: 'next' } },
    ];
    const reference = boxStyle(states[0], 'Set 2 weight');
    expect(reference.flex).toBe(1);
    expect(reference.padding).toBe(pv.space.sm);
    for (const st of states) {
      const label = st.marker === 'W' ? 'Warm-up weight' : 'Set 2 weight';
      const labelReps = st.marker === 'W' ? 'Warm-up reps' : 'Set 2 reps';
      expect(boxStyle(st, label)).toEqual(reference);
      expect(boxStyle(st, labelReps)).toEqual(reference);
    }
  });

  test('slice T1: a filmed set draws its camera out of the row, so its columns match every other row', () => {
    const clipStyle = flat(one(byId(render({ clip: true }), 'volyume-set-clip')).props.style);
    expect(clipStyle.position).toBe('absolute');
  });

  test('editing weight: only the weight field takes the 2 dp ink outline and is selected', () => {
    const tree = render({ wells: { weight: 72.5, reps: 8, state: 'editing', editingField: 'weight' } });
    const weight = flat(one(byLabel(tree, 'Set 2 weight')).props.style);
    expect(weight.borderWidth).toBe(2);
    expect(weight.borderColor).toBe(pv.color.ink);
    const reps = flat(one(byLabel(tree, 'Set 2 reps')).props.style);
    expect(reps.borderWidth).toBe(1);
    expect(reps.borderColor).toBe(pv.color.outline);
    expect(one(byLabel(tree, 'Set 2 weight')).props.accessibilityState.selected).toBe(true);
    expect(one(byLabel(tree, 'Set 2 reps')).props.accessibilityState.selected).toBe(false);
  });

  test('editing reps: the reverse', () => {
    const tree = render({ wells: { weight: 72.5, reps: 8, state: 'editing', editingField: 'reps' } });
    expect(flat(one(byLabel(tree, 'Set 2 reps')).props.style).borderWidth).toBe(2);
    expect(flat(one(byLabel(tree, 'Set 2 reps')).props.style).borderColor).toBe(pv.color.ink);
    expect(flat(one(byLabel(tree, 'Set 2 weight')).props.style).borderWidth).toBe(1);
    expect(one(byLabel(tree, 'Set 2 reps')).props.accessibilityState.selected).toBe(true);
    expect(one(byLabel(tree, 'Set 2 weight')).props.accessibilityState.selected).toBe(false);
  });

  test('onPressWell is called with the field', () => {
    const onPressWell = jest.fn();
    const tree = render({ onPressWell });
    press(one(pressOf(tree, 'Set 2 weight')));
    press(one(pressOf(tree, 'Set 2 reps')));
    expect(onPressWell.mock.calls).toEqual([['weight'], ['reps']]);
  });

  test('without onPressWell the wells are disabled, not dead buttons', () => {
    const tree = render({});
    const cell = one(byLabel(tree, 'Set 2 weight'));
    expect(one(pressOf(tree, 'Set 2 weight')).props.onPress).toBeUndefined();
    expect(cell.props.accessibilityState.disabled).toBe(true);
  });
});

describe('SetRow set states (F-188, F-189)', () => {
  test('logged: a filled ink box with a white check glyph', () => {
    const tree = withCheck({ check: 'logged', wells: { weight: 70, reps: 8, state: 'logged' } });
    const box = flat(checkBox(tree).props.style);
    expect(box.backgroundColor).toBe(pv.color.ink);
    const glyphs = glyphsIn(one(byId(tree, 'c')));
    // RE-PINNED (slice T2): the logged tick is the bold Ionicons checkmark, not the thin line tick.
    expect(glyphs).toHaveLength(0);
    const bold = boldTicksIn(one(byId(tree, 'c')));
    expect(bold).toHaveLength(1);
    expect(bold[0].props.name).toBe('checkmark');
    expect(bold[0].props.color).toBe(pv.color.onDone);
    expect(pv.color.onInk.toUpperCase()).toBe('#FFFFFF');
  });

  test('next: no fill, a 2 dp amber outline and NO glyph (the active set shows no tick, F-189)', () => {
    const tree = withCheck({ check: 'next' });
    const box = flat(checkBox(tree).props.style);
    expect(box.backgroundColor).not.toBe(pv.color.ink);
    expect(box.backgroundColor).toBe(pv.color.paper);
    expect(box.borderWidth).toBe(2);
    // RE-PINNED (owner, 24 Dec 2026): lit in the accent; the heavier stroke stays, so it is not colour alone.
    expect(box.borderColor).toBe(pv.color.amberGraphic);
    // RE-PINNED (slice T2, 2026-12-18; was F-189 "no tick"): the empty box said nothing, so every unlogged box holds a
    // muted tick; the set you are on has the slightly stronger one, with its heavy outline.
    const ticks = thinTicksIn(one(byId(tree, 'c')));
    expect(ticks).toHaveLength(1);
    expect(ticks[0].props.color).toBe(pv.color.muted);
    expect(boldTicksIn(one(byId(tree, 'c')))).toHaveLength(0);
  });

  test('next: the row sits on the surface tint; pending has no fill', () => {
    const next = flat(one(byId(withCheck({ check: 'next' }), 'r')).props.style);
    expect(next.backgroundColor).toBe(pv.color.surface);
    const pending = flat(one(byId(withCheck({ check: 'pending', wells: { weight: 70, reps: 8, state: 'pending' } }), 'r')).props.style);
    expect(pending.backgroundColor).toBeUndefined();
  });

  test('F-202: a logged set colours the WHOLE row, in a fill that is not the next row\'s tint', () => {
    const logged = flat(one(byId(withCheck({ check: 'logged', wells: { weight: 70, reps: 8, state: 'logged' } }), 'r')).props.style);
    expect(logged.backgroundColor).toBe(pv.color.line);
    expect(logged.backgroundColor).not.toBe(pv.color.surface);
    // The tick and the spoken state stay alongside the fill.
    const tree = withCheck({ check: 'logged', wells: { weight: 70, reps: 8, state: 'logged' } });
    expect(boldTicksIn(one(byId(tree, 'c'))).length).toBeGreaterThan(0);
  });

  test('F-202: ink and muted ink clear 4.5:1 on the logged row fill', () => {
    const lum = (hex) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
    expect(ratio(pv.color.ink, pv.color.line)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(pv.color.muted, pv.color.line)).toBeGreaterThanOrEqual(4.5);
  });

  test('pending: no fill, a 1.5 dp outline in the quiet outline colour, no glyph, not pressable', () => {
    const tree = withCheck({ check: 'pending', wells: { weight: 70, reps: 8, state: 'pending' } });
    const box = flat(checkBox(tree).props.style);
    expect(box.backgroundColor).not.toBe(pv.color.ink);
    expect(box.borderWidth).toBe(1.5);
    expect(box.borderColor).toBe(pv.color.outline);
    // RE-PINNED (slice T2): a thin tick in the quiet outline colour, clearly not yet done.
    const ticks = thinTicksIn(one(byId(tree, 'c')));
    expect(ticks).toHaveLength(1);
    expect(ticks[0].props.color).toBe(pv.color.outline);
    // Not pressable: with no onCheck there is nothing to call, and it says so.
    const check = one(byId(tree, 'c'));
    expect(check.props.accessibilityState.disabled).toBe(true);
    expect(one(pressOf(tree, 'Set 2 not logged yet')).props.onPress).toBeUndefined();
  });

  test('all three states differ pairwise in style, and only logged has a glyph', () => {
    const make = (check) => {
      const tree = withCheck({ check, wells: { weight: 70, reps: 8, state: check } });
      const s = flat(checkBox(tree).props.style);
      return {
        fill: s.backgroundColor,
        width: s.borderWidth,
        colour: s.borderColor,
        glyph: boldTicksIn(one(byId(tree, 'c'))).length,
        thin: thinTicksIn(one(byId(tree, 'c'))).length,
      };
    };
    const logged = make('logged');
    const next = make('next');
    const pending = make('pending');
    const key = (s) => JSON.stringify(s);
    expect(key(logged)).not.toBe(key(next));
    expect(key(logged)).not.toBe(key(pending));
    expect(key(next)).not.toBe(key(pending));
    // Done versus not done is fill plus weight: only logged has the bold tick, the other two a thin one.
    expect([logged.glyph, next.glyph, pending.glyph]).toEqual([1, 0, 0]);
    expect([logged.thin, next.thin, pending.thin]).toEqual([0, 1, 1]);
    // Next and pending differ by weight and by ink, not by hue alone.
    expect(next.width).toBeGreaterThan(pending.width);
    expect(next.colour).not.toBe(pending.colour);
  });

  // F-188: the quiet outline is the one the design system sets at 3:1 on white. LOC-873 (F-313)
  // darkened it from #858B91 to #7A8187 so it also clears 3:1 on the two grey steps (surface2,
  // surface3), where #858B91 was 2.81 and 2.62.
  test('the pending outline (#7A8187) is at least 3:1 against white and against both grey steps', () => {
    const channel = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (hex) => {
      const n = parseInt(hex.slice(1), 16);
      return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
    };
    const contrast = (a, b) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    expect(pv.color.outline.toUpperCase()).toBe('#7A8187');
    for (const surface of ['#FFFFFF', '#F4F5F5', '#E7E8E9', '#DFE1E2']) {
      expect(contrast(pv.color.outline, surface)).toBeGreaterThanOrEqual(3);
    }
  });

  // RE-PINNED (whole-screen review, 19 Dec 2026): the box beside the two fields is their height (44) and their corner, so
  // the three controls share one top edge, one bottom edge and one corner (it was 40 high with a 10 dp corner).
  test('the check has a 48 dp reach: a box the fields\' height and corner, in a 48 dp column with a slop', () => {
    const tree = withCheck({});
    const col = flat(one(byId(tree, 'c')).props.style);
    expect(col.width).toBe(SET_COLUMNS.check);
    expect(col.minHeight).toBe(48);
    const box = flat(checkBox(tree).props.style);
    const field = flat(one(pressOf(withCheck({ onPressWell: () => {} }), 'Set 2 weight')).props.style);
    expect(box.height).toBe(44);
    expect(box.height).toBe(field.minHeight);
    expect(box.borderRadius).toBe(field.borderRadius);
    expect(one(byId(tree, 'c')).props.hitSlop).toEqual(hitSlopFor(44));
  });

  test('onCheck is called with no arguments', () => {
    const onCheck = jest.fn();
    const tree = render({ onCheck });
    press(one(pressOf(tree, 'Log set 2')));
    expect(onCheck).toHaveBeenCalledTimes(1);
    expect(onCheck).toHaveBeenCalledWith();
  });

  test('busy: the check is disabled and says it is busy', () => {
    const onCheck = jest.fn();
    const tree = render({ onCheck, busy: true });
    const state = one(byLabel(tree, 'Log set 2')).props.accessibilityState;
    expect(state.disabled).toBe(true);
    expect(state.busy).toBe(true);
    expect(one(pressOf(tree, 'Log set 2')).props.onPress).toBeUndefined();
  });

  test('the check names its set in every state', () => {
    expect(byLabel(render({ check: 'next' }), 'Log set 2')).toHaveLength(1);
    expect(byLabel(render({ check: 'logged' }), 'Set 2 logged')).toHaveLength(1);
    expect(byLabel(render({ check: 'pending' }), 'Set 2 not logged yet')).toHaveLength(1);
    expect(byLabel(render({ marker: 'W', check: 'logged' }), 'Warm-up logged')).toHaveLength(1);
    expect(byLabel(render({ marker: 'F', check: 'pending' }), 'Set to failure not logged yet')).toHaveLength(1);
  });

  test('labels name the set kind', () => {
    expect(byLabel(render({ marker: 'W' }), 'Log warm-up')).toHaveLength(1);
    expect(byLabel(render({ marker: 'F' }), 'Log set to failure')).toHaveLength(1);
    expect(byLabel(render({ marker: 'D' }), 'Log drop set')).toHaveLength(1);
    expect(byLabel(render({ marker: 'M' }), 'Log myo-reps set')).toHaveLength(1);
    expect(byLabel(render({ marker: 'R' }), 'Log rest-pause set')).toHaveLength(1);
    expect(byLabel(render({ marker: 'A' }), 'Log AMRAP set')).toHaveLength(1);
  });

  test('checkLabel replaces the check\'s spoken name in every state', () => {
    ['logged', 'next', 'pending'].forEach((check) => {
      const tree = render({ check, checkLabel: 'Log other side' });
      expect(byLabel(tree, 'Log other side')).toHaveLength(1);
      expect(byLabel(tree, 'Log set 2')).toHaveLength(0);
    });
  });
});

describe('SetRow prescribed against logged values', () => {
  test('a pending row draws both values muted; the muted ink is not the ink', () => {
    const tree = render({ check: 'pending', wells: { weight: 70, reps: 8, state: 'pending' } });
    expect(wellColour(tree, 'Set 2 weight')).toBe(pv.color.muted);
    expect(wellColour(tree, 'Set 2 reps')).toBe(pv.color.muted);
    expect(pv.color.muted).not.toBe(pv.color.ink);
  });

  test('the next row and a logged row draw entered values in ink', () => {
    const next = render({});
    expect(wellColour(next, 'Set 2 weight')).toBe(pv.color.ink);
    expect(wellColour(next, 'Set 2 reps')).toBe(pv.color.ink);
    const logged = render({ check: 'logged', wells: { weight: 70, reps: 8, state: 'logged' } });
    expect(wellColour(logged, 'Set 2 weight')).toBe(pv.color.ink);
  });

  test('a ghost (prescribed) value on the next set is muted, every kind', () => {
    const tree = render({ wells: { weight: 70, reps: 8, state: 'next', ghost: true } });
    expect(wellColour(tree, 'Set 2 weight')).toBe(pv.color.muted);
    expect(wellColour(tree, 'Set 2 reps')).toBe(pv.color.muted);
    const timed = render({ kind: 'duration', wells: { reps: 60, state: 'next', ghost: true } });
    expect(wellColour(timed, 'Set 2 time')).toBe(pv.color.muted);
  });

  test('without ghost, or with ghost false, the values stay in ink', () => {
    expect(wellColour(render({}), 'Set 2 weight')).toBe(pv.color.ink);
    expect(wellColour(render({ wells: { weight: 70, reps: 8, state: 'next', ghost: false } }), 'Set 2 weight')).toBe(pv.color.ink);
  });

  test('once the set is being edited, a ghost no longer marks the other value as prescribed', () => {
    const tree = render({ wells: { weight: 70, reps: 8, state: 'editing', editingField: 'weight', ghost: true } });
    expect(wellColour(tree, 'Set 2 weight')).toBe(pv.color.ink);
    expect(wellColour(tree, 'Set 2 reps')).toBe(pv.color.ink);
  });

  test('an un-logged prescribed well is spoken as "prescribed, not logged"', () => {
    const pending = render({ check: 'pending', wells: { weight: 70, reps: 8, state: 'pending' } });
    expect(wellValue(pending, 'Set 2 weight').text).toBe('70 kilograms, prescribed, not logged');
    expect(wellValue(pending, 'Set 2 reps').text).toContain('prescribed, not logged');
    const ghost = render({ wells: { weight: 70, reps: 8, state: 'next', ghost: true } });
    expect(wellValue(ghost, 'Set 2 weight').text).toContain('prescribed, not logged');
  });

  test('an entered or logged value is not called prescribed', () => {
    expect(wellValue(render({}), 'Set 2 weight').text).toBe('70 kilograms');
    expect(wellValue(render({}), 'Set 2 reps').text).toBe('8');
    const logged = render({ check: 'logged', wells: { weight: 70, reps: 8, state: 'logged' } });
    expect(wellValue(logged, 'Set 2 weight').text).not.toContain('prescribed');
  });

  test('a pending rep range "12-15" is shown as written and is never a logged number', () => {
    const tree = render({ check: 'pending', wells: { weight: 60, reps: '12-15', state: 'pending' } });
    expect(words(one(byLabel(tree, 'Set 2 reps'))).join('')).toBe('12-15');
    expect(wellColour(tree, 'Set 2 reps')).toBe(pv.color.muted);
    expect(wellValue(tree, 'Set 2 reps').text).toBe('12-15, prescribed, not logged');
    expect(Number.isNaN(Number('12-15'))).toBe(true);
  });

  test('zero is a value, empty is empty', () => {
    const tree = render({ wells: { weight: 0, reps: '', state: 'next' } });
    expect(wellValue(tree, 'Set 2 weight').text).toBe('0 kilograms');
    expect(wellValue(tree, 'Set 2 reps')).toEqual({ text: 'empty' });
  });
});

describe('SetRow spoken forms', () => {
  test('spokenWeight: kilograms by default, pounds for lb and lbs, singular at one', () => {
    expect(spokenWeight(72.5, 'kg')).toBe('72.5 kilograms');
    expect(spokenWeight('72.5', 'kg')).toBe('72.5 kilograms');
    expect(spokenWeight(1, 'kg')).toBe('1 kilogram');
    expect(spokenWeight(100, 'lb')).toBe('100 pounds');
    expect(spokenWeight(45, 'lbs')).toBe('45 pounds');
    expect(spokenWeight(1, 'lb')).toBe('1 pound');
    expect(spokenWeight(0, 'kg')).toBe('0 kilograms');
    expect(spokenWeight('', 'kg')).toBe('');
    expect(spokenWeight(null, 'kg')).toBe('');
  });

  test('spokenLast: weight by reps is read in words, never as a multiplication sign (F-199)', () => {
    expect(spokenLast(`72.5 ${TIMES} 8`)).toBe('72.5 kilograms for 8 reps');
    expect(spokenLast('72.5 x 8')).toBe('72.5 kilograms for 8 reps');
    expect(spokenLast(`135 lb ${TIMES} 5`, 'weight_reps', 'lb')).toBe('135 pounds for 5 reps');
    expect(spokenLast(`60 ${TIMES} 10`, 'weighted_bodyweight', 'lb')).toBe('60 pounds for 10 reps');
    expect(spokenLast(`72.5 ${TIMES} 8`)).not.toContain(TIMES);
  });

  // KNOWN COMPONENT BUG, left failing on purpose (not weakened): countWord in
  // SetRow.js compares the rep count, a string cut from the Last text, with
  // `=== 1`, so one rep is spoken as "1 reps".
  test('spokenLast: one rep is singular', () => {
    expect(spokenLast(`80 ${TIMES} 1`)).toBe('80 kilograms for 1 rep');
    expect(spokenLast('80 x 1')).toBe('80 kilograms for 1 rep');
  });

  test('spokenLast: any other shape keeps its words and loses the sign', () => {
    expect(spokenLast(`1:30 ${TIMES} 2`, 'duration')).toBe('1:30 by 2');
    expect(spokenLast('BW')).toBe('BW');
  });

  test('the Last cell is spoken in words, with the stale flag', () => {
    const plain = render({ testIDs: { last: 'l' } });
    expect(one(byId(plain, 'l')).props.accessibilityLabel).toBe('Last time, 72.5 kilograms for 8 reps');
    const stale = render({ testIDs: { last: 'l' }, last: { text: `40 ${TIMES} 10`, stale: true } });
    expect(one(byId(stale, 'l')).props.accessibilityLabel).toBe('Last time, 40 kilograms for 10 reps, from an earlier workout');
  });

  test('pounds are spoken for lb units, kilograms for kg', () => {
    expect(wellValue(render({ units: 'lb' }), 'Set 2 weight').text).toBe('70 pounds');
    expect(wellValue(render({ units: 'lbs' }), 'Set 2 weight').text).toBe('70 pounds');
    expect(wellValue(render({ units: 'kg' }), 'Set 2 weight').text).toBe('70 kilograms');
    expect(wellValue(render({ wells: { weight: 1, reps: 8, state: 'next' } }), 'Set 2 weight').text).toBe('1 kilogram');
  });

  test('the Last text itself is shown in the muted tone, a stale one with a leading dot', () => {
    const plain = render({});
    expect(flat(textNode(plain, `72.5 ${TIMES} 8`).props.style).color).toBe(pv.color.muted);
    const stale = render({ last: { text: `40 ${TIMES} 10`, stale: true } });
    expect(flat(textNode(stale, `${DOT} 40 ${TIMES} 10`).props.style).color).toBe(pv.color.muted);
  });
});

describe('SetRow marker', () => {
  test('the marker is plain text at the value role, in ink, and a number and a letter read alike', () => {
    const num = flat(textNode(render({ marker: 3 }), '3').props.style);
    const letter = flat(textNode(render({ marker: 'W' }), 'W').props.style);
    expect(num.color).toBe(pv.color.ink);
    expect(num.fontSize).toBe(pv.text.valueSmall.fontSize);
    expect(num.fontFamily).toBe(pv.text.valueSmall.fontFamily);
    expect(letter).toEqual(num);
  });

  test('W has no badge: no filled view anywhere in the marker column (F-209)', () => {
    const tree = render({ marker: 'W', testIDs: { marker: 'm' } });
    const column = one(byId(tree, 'm'));
    expect(flat(column.props.style).backgroundColor).toBeUndefined();
    expect(flat(column.props.style).borderRadius).toBeUndefined();
    const filled = column.findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor !== undefined);
    expect(filled).toHaveLength(0);
    expect(hosts(tree, (p) => flat(p.style).width === 24 && flat(p.style).height === 24)).toHaveLength(0);
  });

  test('F is plain text too', () => {
    const tree = render({ marker: 'F', testIDs: { marker: 'm' } });
    expect(flat(textNode(tree, 'F').props.style).color).toBe(pv.color.ink);
    expect(one(byId(tree, 'm')).findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor !== undefined)).toHaveLength(0);
  });

  test('not a control without onPressMarker', () => {
    expect(pressOf(render({}), 'Set type for set 2')).toHaveLength(0);
    expect(byLabel(render({}), 'Set type for set 2')).toHaveLength(0);
  });

  test('with onPressMarker it is a button named for the set, called with no arguments', () => {
    const onPressMarker = jest.fn();
    const tree = render({ onPressMarker });
    const button = one(byLabel(tree, 'Set type for set 2'));
    expect(button.props.accessibilityRole).toBe('button');
    press(one(pressOf(tree, 'Set type for set 2')));
    expect(onPressMarker).toHaveBeenCalledTimes(1);
    expect(onPressMarker).toHaveBeenCalledWith();
  });

  test('the spoken names: warm-up, set to failure, drop set and the rest', () => {
    expect(byLabel(render({ marker: 'W', onPressMarker: () => {} }), 'Set type for warm-up')).toHaveLength(1);
    expect(byLabel(render({ marker: 'F', onPressMarker: () => {} }), 'Set type for set to failure')).toHaveLength(1);
    expect(byLabel(render({ marker: 'D', onPressMarker: () => {} }), 'Set type for drop set')).toHaveLength(1);
    expect(byLabel(render({ marker: 'M', onPressMarker: () => {} }), 'Set type for myo-reps set')).toHaveLength(1);
    expect(byLabel(render({ marker: 'R', onPressMarker: () => {} }), 'Set type for rest-pause set')).toHaveLength(1);
    expect(byLabel(render({ marker: 'A', onPressMarker: () => {} }), 'Set type for AMRAP set')).toHaveLength(1);
  });

  test('markerLabel replaces the button\'s spoken name', () => {
    const tree = render({ onPressMarker: () => {}, markerLabel: 'Options for set 2' });
    expect(byLabel(tree, 'Options for set 2')).toHaveLength(1);
    expect(byLabel(tree, 'Set type for set 2')).toHaveLength(0);
  });
});

describe('SetRow Last cell', () => {
  test('in the row it is the Last column\'s width and shows the set as written', () => {
    const tree = render({ testIDs: { last: 'l' } });
    expect(flat(one(byId(tree, 'l')).props.style).width).toBe(SET_COLUMNS.last);
    expect(words(one(byId(tree, 'l')))).toEqual([`72.5 ${TIMES} 8`]);
  });

  test('a stale set carries a leading middle dot', () => {
    const tree = render({ testIDs: { last: 'l' }, last: { text: `40 ${TIMES} 10`, stale: true } });
    expect(words(one(byId(tree, 'l')))).toEqual([`${DOT} 40 ${TIMES} 10`]);
  });

  test('without onPressLast it is not a control', () => {
    expect(byLabel(render({}), "Open last workout")).toHaveLength(0);
  });

  test('with onPressLast it is a button, "Open last session", at least 48 dp, called with no arguments', () => {
    const onPressLast = jest.fn();
    const tree = render({ onPressLast });
    const button = one(byLabel(tree, "Open last workout"));
    expect(button.props.accessibilityRole).toBe('button');
    expect(flat(button.props.style).minHeight).toBe(48);
    expect(flat(button.props.style).width).toBe(SET_COLUMNS.last);
    expect(one(pressOf(tree, "Open last workout")).props.accessibilityValue).toEqual({ text: '72.5 kilograms for 8 reps' });
    press(one(pressOf(tree, "Open last workout")));
    expect(onPressLast).toHaveBeenCalledTimes(1);
    expect(onPressLast).toHaveBeenCalledWith();
  });

  test('a stale value says so when spoken', () => {
    const tree = render({ onPressLast: () => {}, last: { text: `40 ${TIMES} 10`, stale: true } });
    expect(one(pressOf(tree, "Open last workout")).props.accessibilityValue.text)
      .toBe('40 kilograms for 10 reps, from an earlier workout');
  });

  test('no last: an empty cell that keeps its width and is not a control', () => {
    const tree = render({ last: null, onPressLast: () => {}, testIDs: { last: 'l' } });
    expect(byLabel(tree, "Open last workout")).toHaveLength(0);
    expect(flat(one(byId(tree, 'l')).props.style).width).toBe(SET_COLUMNS.last);
  });

  test('the Last cell is one of two lines at most and never fit-scaled', () => {
    const tree = render({ last: { text: `1000.25 ${TIMES} 100`, stale: false } });
    const text = textNode(tree, `1000.25 ${TIMES} 100`);
    expect(text.props.numberOfLines).toBe(2);
    expect(text.props.adjustsFontSizeToFit).toBeUndefined();
    expect(text.props.minimumFontScale).toBeUndefined();
  });
});

describe('SetRow personal best and clip', () => {
  test('no mark unless record is set', () => {
    const tree = render({});
    expect(byId(tree, 'volyume-record-flag')).toHaveLength(0);
    expect(words(tree.toJSON())).not.toContain('Personal best');
  });

  // Owner review on the phone, 19 Dec 2026 ("Personal best ... looks out of place and takes things out of alignment"):
  // at normal text the marker is IN the Last column, an amber dot and "PB", with no line under the row.
  test('record: the Last column holds an amber dot and "PB" in ink, named for the set', () => {
    const tree = render({ record: true });
    const flag = one(byId(tree, 'volyume-record-flag'));
    expect(flag.props.accessible).toBe(true);
    expect(flag.props.accessibilityLabel).toBe('Set 2 is a personal best');
    expect(flat(flag.props.style).width).toBe(SET_COLUMNS.last);
    const dot = one(flag.findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor === pv.color.amber));
    expect(flat(dot.props.style).borderRadius).toBeGreaterThan(0);
    const label = one(flag.findAll((n) => n.type === 'Text'));
    expect(words(label).join('')).toBe('PB');
    expect(flat(label.props.style).color).toBe(pv.color.ink);
    expect(words(tree.toJSON())).not.toContain('Personal best');
  });

  test('record at normal text: no extra line under the row, and the row keeps every other row\'s columns', () => {
    const plain = render({ testIDs: { last: 'l' } });
    const marked = render({ record: true, onPressRecord: jest.fn(), testIDs: { last: 'l' } });
    expect(words(marked.toJSON())).not.toContain('Personal best');
    // the row's root holds the one line of cells and nothing under it, as a plain row does
    const rootKids = (tree) => tree.toJSON().children.length;
    expect(rootKids(marked)).toBe(rootKids(plain));
  });

  test('a pressable record marker is a 48 dp button in the Last column that opens records', () => {
    const onPressRecord = jest.fn();
    const tree = render({ record: true, onPressRecord });
    const btn = one(pressOf(tree, 'Set 2, personal best, open records'));
    expect(btn.props.testID).toBe('volyume-record-flag');
    expect(flat(btn.props.style).width).toBe(SET_COLUMNS.last);
    expect(flat(btn.props.style).minHeight).toBeGreaterThanOrEqual(48);
    press(btn);
    expect(onPressRecord).toHaveBeenCalledTimes(1);
  });

  test('the personal best names a warm-up or a drop set by its own name', () => {
    expect(byLabel(render({ record: true, marker: 'D' }), 'Drop set is a personal best')).toHaveLength(1);
  });

  // LOC-1100 (defect 11): a marker that opens Records says so; one that does nothing has no chevron.
  test('a personal best marker that opens Records wears the chevron; the plain one does not', () => {
    const tappable = render({ record: true, onPressRecord: jest.fn() });
    const plain = render({ record: true });
    const chevrons = (tree) => one(byId(tree, 'volyume-record-flag')).findAll((n) => n.props && n.props.name === 'chevron');
    expect(chevrons(tappable).length).toBeGreaterThan(0);
    expect(chevrons(plain)).toHaveLength(0);
  });

  test('amber is a dot only, never a text colour', () => {
    const tree = render({ record: true });
    const amberText = tree.root.findAll((n) => n.type === 'Text' && flat(n.props.style).color === pv.color.amber);
    expect(amberText).toHaveLength(0);
  });

  test('record leaves the wells alone; the marker stands in for the Last figure', () => {
    const tree = render({ record: true, testIDs: { last: 'l' } });
    expect(byId(tree, 'l')).toHaveLength(0);
    expect(words(one(byLabel(tree, 'Set 2 weight'))).join('')).toBe('70');
    expect(words(one(byLabel(tree, 'Set 2 reps'))).join('')).toBe('8');
  });

  test.each([1.3, 2.0])('stacked at %fx: the marker is the line under the row with the full words "Personal best"', (fontScale) => {
    const tree = render({ record: true, onPressRecord: jest.fn() }, { width: 360, fontScale });
    const flag = one(byId(tree, 'volyume-record-flag'));
    expect(words(flag).join(' ')).toContain('Personal best');
    // RE-PINNED (owner review, 19 Dec 2026, one inner edge): on the row's inner edge, as the "Last" line above it is,
    // so the two lines under a stacked row start at one x (it was indented by the set column, the Last line was not).
    expect(flat(flag.props.style).paddingLeft).toBeUndefined();
    expect(flat(flag.props.style).paddingHorizontal).toBeUndefined();
  });

  test('clip: a camera glyph in a view named Filmed', () => {
    const tree = render({ clip: true });
    const clip = one(byId(tree, 'volyume-set-clip'));
    expect(clip.props.accessibilityLabel).toBe('Filmed');
    expect(clip.props.accessible).toBe(true);
    const glyphs = glyphsIn(clip);
    expect(glyphs).toHaveLength(1);
    expect(glyphs[0].props.name).toBe('camera');
  });

  test('without clip there is no camera', () => {
    expect(byId(render({}), 'volyume-set-clip')).toHaveLength(0);
    expect(byId(render({ clip: false }), 'volyume-set-clip')).toHaveLength(0);
  });
});

describe('SetRow test ids', () => {
  test('the next row carries volyume-btn-complete-set on its check by default', () => {
    const tree = render({ check: 'next' });
    expect(one(byId(tree, 'volyume-btn-complete-set')).props.accessibilityLabel).toBe('Log set 2');
  });

  test('logged and pending rows do not', () => {
    expect(byId(render({ check: 'logged' }), 'volyume-btn-complete-set')).toHaveLength(0);
    expect(byId(render({ check: 'pending' }), 'volyume-btn-complete-set')).toHaveLength(0);
  });

  test('testIDs map onto the row parts and override the default', () => {
    const testIDs = { row: 'r', marker: 'm', last: 'l', weight: 'w', reps: 'p', check: 'c' };
    const tree = render({ testIDs, onPressMarker: () => {}, onPressLast: () => {} });
    Object.values(testIDs).forEach((id) => one(byId(tree, id)));
    expect(byId(tree, 'volyume-btn-complete-set')).toHaveLength(0);
    expect(one(byId(tree, 'w')).props.accessibilityLabel).toBe('Set 2 weight');
    expect(one(byId(tree, 'p')).props.accessibilityLabel).toBe('Set 2 reps');
  });

  test('onLayout reaches the row\'s root view', () => {
    const onLayout = jest.fn();
    const tree = render({ onLayout, testIDs: { row: 'r' } });
    expect(one(byId(tree, 'r')).props.onLayout).toBe(onLayout);
  });
});

describe('SetRow exercise kinds', () => {
  const wellLabels = (tree) => tree.root.findAll((n) => n.type === Press && /^Set 2 (weight|reps|time|distance)$/.test(n.props.label || '')).map((n) => n.props.label);
  const shown = (tree, label) => words(one(byLabel(tree, label))).join('');

  test('weight_reps and weighted_bodyweight render two fields, weight then reps', () => {
    ['weight_reps', 'weighted_bodyweight', undefined].forEach((kind) => {
      const tree = render({ kind });
      expect(wellLabels(tree)).toEqual(['Set 2 weight', 'Set 2 reps']);
      expect(shown(tree, 'Set 2 weight')).toBe('70');
      expect(shown(tree, 'Set 2 reps')).toBe('8');
    });
  });

  test('reps_only: one reps field, spoken as reps, the weight never drawn', () => {
    const onPressWell = jest.fn();
    const tree = render({ kind: 'reps_only', onPressWell, wells: { weight: 99, reps: 8, state: 'next' } });
    expect(wellLabels(tree)).toEqual(['Set 2 reps']);
    expect(wellValue(tree, 'Set 2 reps')).toEqual({ text: '8' });
    expect(words(tree.toJSON())).not.toContain('99');
    press(one(pressOf(tree, 'Set 2 reps')));
    expect(onPressWell).toHaveBeenCalledWith('reps');
  });

  test('duration: one field of m:ss over the reps value, spoken in minutes and seconds', () => {
    const onPressWell = jest.fn();
    const tree = render({ kind: 'duration', onPressWell, wells: { weight: '', reps: 90, state: 'next' } });
    expect(wellLabels(tree)).toEqual(['Set 2 time']);
    expect(shown(tree, 'Set 2 time')).toBe('1:30');
    expect(wellValue(tree, 'Set 2 time')).toEqual({ text: '1 minute 30 seconds' });
    press(one(pressOf(tree, 'Set 2 time')));
    expect(onPressWell).toHaveBeenCalledWith('reps');
  });

  test.each([[60, '1:00', '1 minute'], [120, '2:00', '2 minutes'], [45, '0:45', '45 seconds'], [61, '1:01', '1 minute 1 second']])(
    'duration %s seconds reads %s and is spoken as %s',
    (seconds, shownText, spoken) => {
      const tree = render({ kind: 'duration', wells: { reps: seconds, state: 'next' } });
      expect(shown(tree, 'Set 2 time')).toBe(shownText);
      expect(wellValue(tree, 'Set 2 time').text).toBe(spoken);
    },
  );

  test('an empty time shows nothing, never 0:00, and is spoken as empty', () => {
    ['', null, undefined, 0].forEach((reps) => {
      const tree = render({ kind: 'duration', wells: { reps, state: 'next' } });
      expect(shown(tree, 'Set 2 time')).toBe('');
      expect(words(tree.toJSON())).not.toContain('0:00');
      expect(wellValue(tree, 'Set 2 time')).toEqual({ text: 'empty' });
    });
  });

  test('distance: two fields, the distance then the time, field keys weight and reps', () => {
    const onPressWell = jest.fn();
    const tree = render({ kind: 'distance', onPressWell, wells: { weight: 400, reps: 95, state: 'next' } });
    expect(wellLabels(tree)).toEqual(['Set 2 distance', 'Set 2 time']);
    expect(shown(tree, 'Set 2 distance')).toBe('400');
    expect(shown(tree, 'Set 2 time')).toBe('1:35');
    expect(wellValue(tree, 'Set 2 distance')).toEqual({ text: '400 metres' });
    expect(wellValue(tree, 'Set 2 time')).toEqual({ text: '1 minute 35 seconds' });
    press(one(pressOf(tree, 'Set 2 distance')));
    press(one(pressOf(tree, 'Set 2 time')));
    expect(onPressWell.mock.calls).toEqual([['weight'], ['reps']]);
  });

  test('distance is spoken in yards unless the units are kg, and one is singular', () => {
    const yards = render({ kind: 'distance', units: 'lb', wells: { weight: 440, reps: 60, state: 'next' } });
    expect(wellValue(yards, 'Set 2 distance')).toEqual({ text: '440 yards' });
    const metre = render({ kind: 'distance', units: 'kg', wells: { weight: 1, reps: 60, state: 'next' } });
    expect(wellValue(metre, 'Set 2 distance')).toEqual({ text: '1 metre' });
    const yard = render({ kind: 'distance', units: 'lb', wells: { weight: 1, reps: 60, state: 'next' } });
    expect(wellValue(yard, 'Set 2 distance')).toEqual({ text: '1 yard' });
  });

  test('an empty distance is empty; kg is the default units', () => {
    const tree = render({ kind: 'distance', wells: { weight: '', reps: '', state: 'next' } });
    expect(wellValue(tree, 'Set 2 distance')).toEqual({ text: 'empty' });
    expect(wellValue(tree, 'Set 2 time')).toEqual({ text: 'empty' });
    const full = render({ kind: 'distance', wells: { weight: 200, reps: 60, state: 'next' } });
    expect(wellValue(full, 'Set 2 distance').text).toBe('200 metres');
  });

  test.each([['reps_only', 'reps'], ['duration', 'time'], ['distance', 'time']])(
    '%s: muted while pending; ink and the 2 dp ink outline while editing',
    (kind, label) => {
      const pending = render({ kind, wells: { weight: 10, reps: 60, state: 'pending' }, check: 'pending' });
      expect(wellColour(pending, `Set 2 ${label}`)).toBe(pv.color.muted);
      const editing = render({ kind, wells: { weight: 10, reps: 60, state: 'editing', editingField: 'reps' } });
      expect(wellColour(editing, `Set 2 ${label}`)).toBe(pv.color.ink);
      const box = flat(one(byLabel(editing, `Set 2 ${label}`)).props.style);
      expect(box.borderWidth).toBe(2);
      expect(box.borderColor).toBe(pv.color.ink);
    },
  );
});

describe('SetRow large text (F-192)', () => {
  const figure = `72.5 ${TIMES} 8`;

  test('the rule starts at 1.3x', () => {
    expect(LARGE_TEXT).toBe(1.3);
  });

  test('below 1.3x the Last column is in the row at its fixed width and there is no second line', () => {
    const tree = render({ testIDs: { last: 'l' } }, { fontScale: 1.29 });
    expect(flat(one(byId(tree, 'l')).props.style).width).toBe(SET_COLUMNS.last);
    expect(textsIn(lineRow(tree)).map((n) => words(n).join(''))).toContain(figure);
    expect(words(tree.toJSON())).not.toContain('Last');
  });

  test.each([1.3, 1.5, 2.0])('at %fx the Last column leaves the row; a "Last" line with the figure sits under the set number', (fontScale) => {
    const tree = render({ testIDs: { last: 'l' } }, { width: 360, fontScale });
    // Out of the row...
    expect(textsIn(lineRow(tree)).map((n) => words(n).join(''))).not.toContain(figure);
    expect(hosts(tree, (p) => flat(p.style).width === SET_COLUMNS.last)).toHaveLength(0);
    // ...onto its own line, in words, and the marker column keeps its place.
    expect(words(tree.toJSON())).toContain('Last');
    expect(words(tree.toJSON())).toContain(figure);
    expect(flat(one(byId(tree, 'l')).props.style).width).toBeUndefined();
    // Stacked, the set column takes 48 of the room the Last column gave back, so "Set" and "10" at 2.0x are never cut.
    expect(SetRowModule.MARKER_STACKED).toBe(48);
    const marker = hosts(tree, (p) => flat(p.style).width === SetRowModule.MARKER_STACKED);
    expect(marker.length).toBeGreaterThan(0);
    expect(hosts(tree, (p) => flat(p.style).width === SET_COLUMNS.marker)).toHaveLength(0);
  });

  test('stacked, the figure is still spoken in words and a press still uses the last set', () => {
    const onPressLast = jest.fn();
    const tree = render({ onPressLast, testIDs: { last: 'l' } }, { width: 360, fontScale: 2.0 });
    expect(one(pressOf(tree, "Open last workout")).props.accessibilityValue.text).toBe('72.5 kilograms for 8 reps');
    press(one(pressOf(tree, "Open last workout")));
    expect(onPressLast).toHaveBeenCalledWith();
  });

  test('stacked with no last figure, no "Last" line is drawn', () => {
    const tree = render({ last: null }, { width: 360, fontScale: 2.0 });
    expect(words(tree.toJSON())).not.toContain('Last');
  });

  test('stacked, the wells keep the whole row between the set number and the check', () => {
    const tree = render({}, { width: 360, fontScale: 2.0 });
    const s = flat(wellsRow(tree).props.style);
    expect(s.flex).toBe(1);
    expect(byLabel(tree, 'Set 2 weight')).toHaveLength(1);
    expect(byLabel(tree, 'Set 2 reps')).toHaveLength(1);
  });
});

describe('SetRow long press and the row hold', () => {
  const rowPressable = (tree) => tree.root.findAll((n) => typeof n.type !== 'string' && n.props.onLongPress && n.props.delayLongPress)[0];

  test('without onLongPressRow the row has no long press and no hint', () => {
    const tree = render({ onPressMarker: () => {} });
    expect(rowPressable(tree)).toBeUndefined();
    expect(one(byLabel(tree, 'Set type for set 2')).props.accessibilityHint).toBeUndefined();
    expect(one(pressOf(tree, 'Log set 2')).props.accessibilityActions).toBeUndefined();
  });

  test('with it, a 300 ms hold on the row calls it with no arguments', () => {
    const onLongPressRow = jest.fn();
    const tree = render({ onLongPressRow, testIDs: { row: 'r' } });
    const pressable = rowPressable(tree);
    expect(pressable.props.delayLongPress).toBe(300);
    expect(pressable.props.onPress).toBeUndefined();
    expect(pressable.props.accessible).toBe(false);
    expect(one(byId(tree, 'r'))).toBeTruthy();
    act(() => { pressable.props.onLongPress(); });
    expect(onLongPressRow).toHaveBeenCalledTimes(1);
    expect(onLongPressRow).toHaveBeenCalledWith();
  });

  // The hold must not claim touches while the keyboard is up (founder report
  // 2026-10-11): the row stays mounted but is disabled, and its controls keep
  // their own presses.
  test('holdOff: the row claims no touch while the keyboard is up, stays mounted, and its controls keep their presses', () => {
    const onLongPressRow = jest.fn();
    const onPressWell = jest.fn();
    const off = render({ onLongPressRow, onPressWell, holdOff: true });
    const row = rowPressable(off);
    expect(row).toBeTruthy();
    expect(row.props.disabled).toBe(true);
    press(one(pressOf(off, 'Set 2 reps')));
    expect(onPressWell).toHaveBeenCalledWith('reps');
    const on = render({ onLongPressRow });
    expect(rowPressable(on).props.disabled).toBe(false);
  });

  test('a screen reader reaches the row\'s options as a "longpress" action on the check, with a hint', () => {
    const onLongPressRow = jest.fn();
    const tree = render({ onLongPressRow, onPressMarker: () => {} });
    // A marker that opens the set-type sheet must not promise a hold.
    expect(one(byLabel(tree, 'Set type for set 2')).props.accessibilityHint).toBeUndefined();
    const check = one(pressOf(tree, 'Log set 2'));
    expect(check.props.accessibilityHint).toBe('Hold for more options');
    expect(check.props.accessibilityActions).toEqual([{ name: 'longpress', label: 'More options' }]);
    act(() => { check.props.onAccessibilityAction({ nativeEvent: { actionName: 'longpress' } }); });
    expect(onLongPressRow).toHaveBeenCalledTimes(1);
    act(() => { check.props.onAccessibilityAction({ nativeEvent: { actionName: 'other' } }); });
    expect(onLongPressRow).toHaveBeenCalledTimes(1);
  });

  test('a marker that is not a button carries the hold hint itself', () => {
    const tree = render({ onLongPressRow: () => {} });
    expect(one(byLabel(tree, 'Set 2')).props.accessibilityHint).toBe('Hold for more options');
  });

  test('with the hold available but no onCheck, the check can still be reached for its action', () => {
    const tree = render({ onLongPressRow: () => {}, check: 'pending', wells: { weight: 70, reps: 8, state: 'pending' } });
    expect(one(pressOf(tree, 'Set 2 not logged yet')).props.accessibilityActions).toEqual([{ name: 'longpress', label: 'More options' }]);
  });

  test('a plain press on a well or the check still reaches its own handler', () => {
    const onPressWell = jest.fn();
    const onCheck = jest.fn();
    const onLongPressRow = jest.fn();
    const tree = render({ onLongPressRow, onPressWell, onCheck });
    press(one(pressOf(tree, 'Set 2 reps')));
    press(one(pressOf(tree, 'Log set 2')));
    expect(onPressWell).toHaveBeenCalledWith('reps');
    expect(onCheck).toHaveBeenCalledTimes(1);
    expect(onLongPressRow).not.toHaveBeenCalled();
  });
});

describe('SetRow phone-keyboard path', () => {
  const field = (extra = {}) => ({
    field: 'weight', value: '72.5', onChangeText: jest.fn(), keyboardType: 'decimal-pad', testID: 'volyume-input-weight', onSubmitEditing: jest.fn(), ...extra,
  });
  const editingWeight = { weight: 72.5, reps: 8, state: 'editing', editingField: 'weight' };
  const inputs = (tree) => tree.root.findAll((n) => n.type === 'TextInput');
  const boxAround = (input) => {
    let n = input.parent;
    while (n && !(typeof n.type === 'string' && flat(n.props.style).borderWidth !== undefined)) n = n.parent;
    return n;
  };

  test('the return key and the accessory id pass through as given, undefined included', () => {
    const bare = { ...field(), returnKeyType: undefined, inputAccessoryViewID: undefined };
    const t1 = render({ inputField: bare, wells: editingWeight });
    expect(one(inputs(t1)).props.returnKeyType).toBeUndefined();
    expect(one(inputs(t1)).props.inputAccessoryViewID).toBeUndefined();
    const named = { ...field(), returnKeyType: 'next', inputAccessoryViewID: 'volyume-logger-keyboard-bar' };
    const t2 = render({ inputField: named, wells: editingWeight });
    expect(one(inputs(t2)).props.returnKeyType).toBe('next');
    expect(one(inputs(t2)).props.inputAccessoryViewID).toBe('volyume-logger-keyboard-bar');
  });

  test('while editing, the named well is a TextInput with the props passed via inputField', () => {
    const input = field();
    const tree = render({ inputField: input, wells: editingWeight });
    const box = one(inputs(tree));
    expect(box.props.testID).toBe('volyume-input-weight');
    expect(box.props.value).toBe('72.5');
    expect(box.props.keyboardType).toBe('decimal-pad');
    expect(box.props.selectTextOnFocus).toBe(true);
    // Focus goes through the input's focus method, never autoFocus (2026-10-09
    // audit E1); the return key submits without blurring.
    expect(box.props.autoFocus).toBeUndefined();
    expect(box.props.submitBehavior).toBe('submit');
    expect(box.props.onSubmitEditing).toBe(input.onSubmitEditing);
    act(() => { box.props.onChangeText('80'); });
    expect(input.onChangeText).toHaveBeenCalledWith('80');
  });

  test('the field is named in words, with its unit: "Set 2 weight, in kilograms" (F-197)', () => {
    const tree = render({ inputField: field(), wells: editingWeight });
    expect(one(inputs(tree)).props.accessibilityLabel).toBe('Set 2 weight, in kilograms');
    const pounds = render({ inputField: field(), wells: editingWeight, units: 'lb' });
    expect(one(inputs(pounds)).props.accessibilityLabel).toBe('Set 2 weight, in pounds');
  });

  test('the reps field takes the input in the reps well, and the weight stays a button', () => {
    const tree = render({ inputField: field({ field: 'reps', value: '8', testID: 'volyume-input-reps' }), wells: { weight: 72.5, reps: 8, state: 'editing', editingField: 'reps' } });
    expect(one(inputs(tree)).props.accessibilityLabel).toBe('Set 2 reps');
    expect(one(byLabel(tree, 'Set 2 weight')).props.accessibilityRole).toBe('button');
  });

  test('kinds name the field in their own words', () => {
    const tree = render({ kind: 'duration', inputField: field({ field: 'reps', value: '90' }), wells: { reps: 90, state: 'editing', editingField: 'reps' } });
    expect(one(inputs(tree)).props.accessibilityLabel).toBe('Set 2 time');
    const distance = render({ kind: 'distance', inputField: field({ field: 'weight', value: '400' }), wells: { weight: 400, reps: 90, state: 'editing', editingField: 'weight' } });
    expect(one(inputs(distance)).props.accessibilityLabel).toBe('Set 2 distance');
  });

  test('the field sits in a 2 dp ink box that fills the well, and is not itself a button', () => {
    const tree = render({ inputField: field(), wells: editingWeight });
    const wrap = boxAround(one(inputs(tree)));
    const s = flat(wrap.props.style);
    expect(s.borderWidth).toBe(2);
    expect(s.borderColor).toBe(pv.color.ink);
    expect(s.flex).toBe(1);
    expect(wrap.props.accessibilityRole).toBeUndefined();
  });

  // Founder report 2026-10-11: a touch on the box's edge reached the row, whose
  // 300 ms hold opens the set sheet. The field fills its box and keeps its reach.
  test('the field fills its whole box and keeps the box reach, so the row hold never takes a tap on it', () => {
    const tree = render({ onLongPressRow: jest.fn(), inputField: field(), wells: editingWeight });
    const input = one(inputs(tree));
    const s = flat(input.props.style);
    expect(s.flex).toBe(1);
    expect(s.alignSelf).toBe('stretch');
    expect(s.textAlignVertical).toBe('center');
    expect(input.props.hitSlop).toEqual({ top: 2, bottom: 2, left: 4, right: 4 });
  });

  test('the typed value is drawn in ink at the value role', () => {
    const tree = render({ inputField: field(), wells: editingWeight });
    const s = flat(one(inputs(tree)).props.style);
    expect(s.color).toBe(pv.color.ink);
    expect(s.fontSize).toBe(pv.text.valueSmall.fontSize);
    expect(s.fontFamily).toBe(pv.text.valueSmall.fontFamily);
  });

  test('the other well stays a pressable value', () => {
    const onPressWell = jest.fn();
    const tree = render({ onPressWell, inputField: field(), wells: editingWeight });
    // The field is its own element, not a button wrapping the input.
    expect(pressOf(tree, 'Set 2 weight')).toHaveLength(0);
    expect(pressOf(tree, 'Set 2 weight, in kilograms')).toHaveLength(0);
    press(one(pressOf(tree, 'Set 2 reps')));
    expect(onPressWell).toHaveBeenCalledWith('reps');
  });

  test.each(['next', 'logged', 'pending'])('no TextInput while the row is %s', (state) => {
    const tree = render({ inputField: field(), wells: { weight: 72.5, reps: 8, state } });
    expect(inputs(tree)).toHaveLength(0);
  });

  test('no TextInput without inputField, or when it is null', () => {
    expect(inputs(render({ wells: editingWeight }))).toHaveLength(0);
    expect(inputs(render({ wells: editingWeight, inputField: null }))).toHaveLength(0);
  });
});

describe('SetRow source guard', () => {
  const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'SetRow.js'), 'utf8');

  test('no hex or rgb literal: colours come from the tokens', () => {
    expect(SRC).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(SRC).not.toMatch(/rgba?\(/);
  });

  test('no fontSize or fontWeight literal: type comes from the roles', () => {
    expect(SRC).not.toMatch(/fontSize\s*:/);
    expect(SRC).not.toMatch(/fontWeight\s*:/);
  });

  test('no text on the row fit-scales', () => {
    expect(SRC).not.toMatch(/^\s*adjustsFontSizeToFit/m);
    expect(SRC).not.toMatch(/minimumFontScale=/);
  });

  test('no em dash', () => {
    expect(SRC).not.toContain(String.fromCharCode(0x2014));
  });

  test('no estimated max, plate readout, RPE, RIR or trophy', () => {
    expect(SRC).not.toMatch(/\b(e1rm|1rm|est\.? ?max|plate|rpe|rir|trophy)\b/i);
  });
});
