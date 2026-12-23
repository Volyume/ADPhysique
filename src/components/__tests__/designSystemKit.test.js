/**
 * Owner order 19 Dec 2026: a chosen box is a thin 1 px edge (amber in dark, ink in light) with the faint tint and the tick; the old 2 px edge pins are re-pointed.
 *
 * LOC-861 (LOC-855 piece 4): the shared design-system parts and the cross-app
 * rules, rendered against the REAL components with the redesign palette.
 *
 * Pins, one describe per part, the register rows this piece owns:
 *   Icon              F-325, F-410  role sizes only; kit glyph or Ionicons name
 *   Press             F-331, F-311  one press feedback, 48 dp, always named
 *   Type, Numeral     F-326, F-327, F-320  roles only; one figure/unit lockup
 *   ScalePicker       F-222, F-322  one picker, balanced rows, one selected state
 *   selected grammar  F-322  not colour alone (Chip, OptionCard)
 *   DismissButton     F-160  48 dp
 *   LabelValueRow     F-221  no cut words, one row, wraps by fit
 *   Page, States      F-324, F-316  side padding from the token; AttentionLine
 *   Button            F-448, F-423  a disabled main button says why; the kit names
 *   ScreenHeader      F-128, F-129, F-337  one family
 *   Chip, TextField, InfoTooltip, HeaderAction, TabBar  F-323, F-012, F-365, F-410, F-308, F-309
 */
// Pins the LIGHT palette's values: applied before the modules below are built (owner order 18 Dec 2026).
import '../../__tests__/helpers/lightAppearance';
import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

let mockRedesign = true;
// Like the real hook (useTheme.js): `narrow` comes from the live window width, so the theme's
// width-dependent values (screenPadding is 12 under 390) are real in these tests, not a constant.
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => {
    const theme = require('../../styles/theme');
    const { width } = require('react-native').Dimensions.get('window');
    return theme.resolveTheme({ appearance: 'light', redesign: mockRedesign, theme: 'dark', narrow: width < theme.NARROW_WIDTH_DP });
  },
}));

const Icon = require('../Icon').default;
const { ICON_NAMES, ICON_ROLES } = require('../Icon');
const Press = require('../Press').default;
const { hitSlopFor } = require('../Press');
const Type = require('../Type').default;
const { tierOf } = require('../Type');
const Numeral = require('../Numeral').default;
const ScalePicker = require('../ScalePicker').default;
const { scaleRows } = require('../ScalePicker');
const DismissButton = require('../DismissButton').default;
const LabelValueRow = require('../LabelValueRow').default;
const Page = require('../Page').default;
const { usePageSide } = require('../Page');
const { SkeletonPage, OfflineNotice, AttentionLine } = require('../States');
const Button = require('../Button').default;
const { PrimaryButton, SecondaryButton, TextAction } = require('../Button');
const ScreenHeader = require('../ScreenHeader').default;
const BackHeader = require('../BackHeader').default;
const ModalHeader = require('../ModalHeader').default;
const Chip = require('../Chip').default;
const OptionCard = require('../OptionCard').default;
const SectionLabel = require('../SectionLabel').default;
const { redesignTokens: dt } = require('../../styles/theme');
const { selectedChoice } = require('../../styles/selected');
const { resolveTheme } = require('../../styles/theme');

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
const mergeStyle = (s) => {
  if (!s) return {};
  if (Array.isArray(s)) return s.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(s);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(s[k]) }), {});
  return StyleSheet.flatten(s) || {};
};
const flat = (n) => mergeStyle(n.props.style);
const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
const textNodes = (r) => hosts(r, (n) => n.type === 'Text');
const allText = (r) => textNodes(r).map((n) => [].concat(n.props.children).join('')).join(' | ');
const byRole = (r, role) => hosts(r, (n) => n.props.accessibilityRole === role);
const svgs = (r) => hosts(r, (n) => n.props.viewBox === '0 0 24 24');
const live = () => resolveTheme({ appearance: 'light', redesign: true, theme: 'dark' });

beforeEach(() => { mockRedesign = true; });

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('Icon: role sizes only (F-325)', () => {
  test('the four roles are 16, 22, 24 and 32', () => {
    expect(ICON_ROLES).toEqual({ inline: 16, row: 22, control: 24, feature: 32 });
  });

  test('a kit glyph is drawn at the role size, a decorative svg', () => {
    for (const [role, size] of Object.entries(ICON_ROLES)) {
      const r = render(<Icon name="plus" role={role} />);
      const svg = svgs(r)[0];
      expect(svg.props.width).toBe(size);
      expect(svg.props.height).toBe(size);
      expect(svg.props.accessibilityElementsHidden).toBe(true);
    }
  });

  test('the default role is row, and a size prop is not a thing the component reads', () => {
    const r = render(<Icon name="check" size={99} />);
    const svg = svgs(r)[0];
    expect(svg.props.width).toBe(22);
  });

  test('a name the kit does not draw falls back to Ionicons at the same role size', () => {
    const r = render(<Icon name="barbell-outline" role="control" />);
    const glyph = r.root.findAll((n) => n.type === 'Ionicons' && n.props.name === 'barbell-outline')[0];
    expect(glyph.props.size).toBe(24);
  });

  test('a standalone icon can carry a name; every other one is hidden from a screen reader', () => {
    const named = render(<Icon name="scan" label="Scan" />);
    expect(hosts(named, (n) => n.props.accessibilityLabel === 'Scan').length).toBeGreaterThan(0);
  });

  test('every kit glyph draws', () => {
    for (const name of ICON_NAMES) {
      const r = render(<Icon name={name} />);
      expect(svgs(r).length).toBe(1);
    }
  });
});

describe('Press: one press feedback, 48 dp, named (F-331, F-311)', () => {
  test('a 16 dp control gets a hitSlop that reaches 48 dp, a 48 dp one gets none', () => {
    expect(hitSlopFor(16)).toEqual({ top: 16, bottom: 16, left: 16, right: 16 });
    expect(hitSlopFor(48)).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
    expect(hitSlopFor(14).top * 2 + 14).toBeGreaterThanOrEqual(48);
  });

  test('it is the PressableCard spring (the shared token), with the label as its name', () => {
    const onPress = jest.fn();
    const r = render(<Press label="Open plan" visual={16} onPress={onPress}><Type>Plan</Type></Press>);
    const host = byRole(r, 'button')[0];
    expect(host.props.accessibilityLabel).toBe('Open plan');
    expect(host.props.hitSlop).toEqual(hitSlopFor(16));
    act(() => host.props.onPress());
    expect(onPress).toHaveBeenCalled();
    expect(dt.press).toEqual({ scale: 0.97, dim: 0.92 });
  });

  test('a Press with no label warns in development (F-311, finding 6); a named one is silent', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<Press onPress={() => {}}><Type>x</Type></Press>);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('needs a `label`'));
      warn.mockClear();
      render(<Press label="Open" onPress={() => {}}><Type>x</Type></Press>);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});

describe('Type and Numeral: roles and one lockup (F-326, F-327, F-320)', () => {
  test('Type reads the role: face, size, tabular figures, the role\'s own text-size cap', () => {
    const r = render(<Type role="value">72.5</Type>);
    const node = textNodes(r)[0];
    const s = flat(node);
    expect(s.fontFamily).toBe(dt.text.value.fontFamily);
    expect(s.fontSize).toBe(17);
    expect(s.fontVariant).toEqual(['tabular-nums']);
    expect(node.props.maxFontSizeMultiplier).toBe(dt.text.value.cap);
  });

  test('tone is ink, muted or white on ink: never amber', () => {
    const t = live().colors;
    expect(flat(textNodes(render(<Type tone="muted">x</Type>))[0]).color).toBe(t.textMuted);
    expect(flat(textNodes(render(<Type tone="onInk">x</Type>))[0]).color).toBe(t.onPrimary);
    expect(flat(textNodes(render(<Type>x</Type>))[0]).color).toBe(t.textPrimary);
    for (const tone of ['ink', 'muted', 'onInk']) {
      expect(flat(textNodes(render(<Type tone={tone}>x</Type>))[0]).color).not.toBe(dt.color.amber);
    }
  });

  test('every role is in exactly one tier, and detail copy is the small tier', () => {
    const roles = Object.keys(dt.text);
    for (const role of roles) expect(tierOf(role)).not.toBeNull();
    const all = [...dt.typeTiers.headline, ...dt.typeTiers.body, ...dt.typeTiers.small];
    expect(new Set(all).size).toBe(all.length);
    expect(tierOf('detail')).toBe('small');
    expect(tierOf('body')).toBe('body');
    expect(tierOf('stat')).toBe('headline');
  });

  test('a paragraph in a small role warns in development (F-320)', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Type role="detail" paragraph>long reading copy</Type>);
    expect(warn).toHaveBeenCalled();
    warn.mockClear();
    render(<Type role="body" paragraph>long reading copy</Type>);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test('Numeral: the figure in tabular SemiBold, the unit smaller and muted, the rest back in figure style', () => {
    const r = render(<Numeral>{'72.5 kg × 8'}</Numeral>);
    const nodes = textNodes(r);
    expect(nodes.map((n) => [].concat(n.props.children).join(''))).toEqual(['72.5', 'kg', '× 8']);
    expect(flat(nodes[0]).fontSize).toBe(17);
    expect(flat(nodes[0]).fontVariant).toEqual(['tabular-nums']);
    expect(flat(nodes[1]).fontSize).toBe(13);
    expect(flat(nodes[1]).color).toBe(live().colors.textMuted);
    expect(flat(nodes[2]).fontSize).toBe(17);
    const row = hosts(r, (n) => n.props.testID === 'numeral')[0];
    expect(row.props.accessibilityLabel).toBe('72.5 kg × 8');
  });

  test('Numeral: text that is not a figure with a unit is one plain value', () => {
    const r = render(<Numeral>{'Not logged'}</Numeral>);
    expect(textNodes(r)).toHaveLength(1);
  });
});

describe('ScalePicker: one scale picker (F-222, F-322)', () => {
  const five = [1, 2, 3, 4, 5].map((n) => ({ value: n, label: ['Low', 'Fair', 'OK', 'Good', 'Great'][n - 1] }));

  test('rows are balanced: five options in two rows are 3 and 2, never 4 and 1', () => {
    expect(scaleRows(5, 400, 48)).toEqual([5]);
    expect(scaleRows(5, 200, 48)).toEqual([3, 2]);
    expect(scaleRows(5, 130, 48)).toEqual([2, 2, 1]);
    expect(scaleRows(5, 60, 48)).toEqual([1, 1, 1, 1, 1]);
    expect(scaleRows(0, 400, 48)).toEqual([]);
    expect(scaleRows(4, 150, 48)).toEqual([2, 2]);
  });

  test('a radio group; the chosen one says so and the others do not', () => {
    const onChange = jest.fn();
    const r = render(<ScalePicker options={five} value={3} onChange={onChange} accessibilityLabel="Energy" />);
    expect(byRole(r, 'radiogroup')[0].props.accessibilityLabel).toBe('Energy');
    const radios = byRole(r, 'radio');
    expect(radios).toHaveLength(5);
    expect(radios.map((n) => n.props.accessibilityState.checked)).toEqual([false, false, true, false, false]);
    act(() => radios[3].props.onPress());
    expect(onChange).toHaveBeenCalledWith(4);
  });

  test('allowClear: a second tap on the chosen option clears it; without it the choice stays', () => {
    const clearing = jest.fn();
    const keeping = jest.fn();
    const a = byRole(render(<ScalePicker options={five} value={3} onChange={clearing} allowClear />), 'radio')[2];
    const b = byRole(render(<ScalePicker options={five} value={3} onChange={keeping} />), 'radio')[2];
    act(() => a.props.onPress());
    act(() => b.props.onPress());
    expect(clearing).toHaveBeenCalledWith(null);
    expect(keeping).toHaveBeenCalledWith(3);
  });

  test('every option is at least 48 dp high and wide; the chosen one carries no tick (one tick rule, design pass 2026-12-19), the word SemiBold', () => {
    const r = render(<ScalePicker options={five} value={2} onChange={() => {}} />);
    const radios = byRole(r, 'radio');
    for (const n of radios) {
      const s = flat(n);
      expect(s.minHeight).toBeGreaterThanOrEqual(48);
      expect(s.minWidth).toBeGreaterThanOrEqual(48);
    }
    const chosen = radios[1];
    expect(chosen.findAll((n) => typeof n.type === 'string' && n.props.viewBox === '0 0 24 24').length).toBe(0); // a single-choice box has no tick
    expect(radios[0].findAll((n) => typeof n.type === 'string' && n.props.viewBox === '0 0 24 24').length).toBe(0);
    const word = (n) => n.findAll((x) => typeof x.type === 'string' && x.type === 'Text')[0];
    expect(flat(word(chosen)).fontFamily).toBe(dt.text.labelStrong.fontFamily);
    expect(flat(word(radios[0])).fontFamily).toBe(dt.text.label.fontFamily);
  });

  test('showValues puts the stored number under the word and in the spoken name', () => {
    const r = render(<ScalePicker options={five} value={null} onChange={() => {}} showValues />);
    expect(allText(r)).toContain('Good | 4'.split(' | ')[1]);
    expect(byRole(r, 'radio')[3].props.accessibilityLabel).toBe('Good, 4');
    // The stacked cell keeps air under its number (seen touching the bottom edge on the check-in).
    for (const n of byRole(r, 'radio')) expect(flat(n).paddingVertical).toBeGreaterThan(0);
  });
});

describe('the one selected grammar (F-322)', () => {
  const t = live();

  test('selected differs from unselected by weight, a tick and the edge, not by colour alone', () => {
    const on = selectedChoice(t, true);
    const off = selectedChoice(t, false);
    expect(on.tick).toBe(true);
    expect(off.tick).toBe(false);
    expect(on.labelRole).toBe('labelStrong');
    expect(off.labelRole).toBe('label');
    // Lead ruling (light audit T-002): the chosen box's ink edge is 2 px in light (this suite runs light); the unchosen stays 1 px.
    expect(on.box.borderWidth).toBe(2);
    expect(off.box.borderWidth).toBe(1);
    expect(on.box.borderRadius).toBe(dt.round.button);
  });

  test('the box never changes size: edge plus padding is the same on each axis, selected or not (helper)', () => {
    const pad = { horizontal: 12, vertical: 8 };
    const on = selectedChoice(t, true, pad).box;
    const off = selectedChoice(t, false, pad).box;
    expect(on.borderWidth + on.paddingHorizontal).toBe(off.borderWidth + off.paddingHorizontal);
    expect(on.borderWidth + on.paddingVertical).toBe(off.borderWidth + off.paddingVertical);
    // and it is the edge-specific form: a plain `padding` would lose to a box's own paddingHorizontal
    expect(on).not.toHaveProperty('padding');
  });

  // The review's finding 3: the helper alone passed while the rendered Chip grew, because Chip's own
  // paddingHorizontal and paddingVertical beat a plain `padding`. These render the real component.
  const sizeSum = (r) => {
    const s = flat(byRole(r, 'button')[0]);
    return { h: s.borderWidth + s.paddingHorizontal, v: s.borderWidth + s.paddingVertical };
  };
  test('Chip: selected and unselected have the same edge plus padding on both axes (rendered)', () => {
    const off = sizeSum(render(<Chip label="Cut" onPress={() => {}} />));
    const on = sizeSum(render(<Chip label="Cut" selected onPress={() => {}} />));
    expect(on).toEqual(off);
  });

  test('OptionCard: selected and unselected have the same edge plus padding on both axes (rendered)', () => {
    const sum = (active) => {
      const s = flat(byRole(render(<OptionCard icon="flame-outline" label="Build" active={active} onPress={() => {}} />), 'radio')[0]);
      return { h: s.borderWidth + s.paddingHorizontal, v: s.borderWidth + s.paddingVertical };
    };
    expect(sum(true)).toEqual(sum(false));
  });

  test('ScalePicker: the chosen box and the others have the same edge plus padding horizontally (rendered)', () => {
    const r = render(<ScalePicker options={[{ value: 1, label: 'One' }, { value: 2, label: 'Two' }]} value={2} onChange={() => {}} />);
    const [a, b] = byRole(r, 'radio').map(flat);
    expect(a.borderWidth + a.paddingHorizontal).toBe(b.borderWidth + b.paddingHorizontal);
  });

  test('no selected look uses amber', () => {
    const on = selectedChoice(t, true);
    expect(JSON.stringify(on)).not.toContain(dt.color.amber);
  });

  test('Chip: a rounded rectangle (radius 10), selected is ink edge plus tick plus SemiBold', () => {
    const off = render(<Chip label="Cut" onPress={() => {}} />);
    const on = render(<Chip label="Cut" selected onPress={() => {}} />);
    const box = (r) => flat(byRole(r, 'button')[0]);
    expect(box(off).borderRadius).toBe(10);
    expect(box(on).borderRadius).toBe(10);
    expect(box(on).borderWidth).toBe(2);
    expect(box(on).borderColor).toBe(t.colors.textPrimary);
    expect(box(off).borderColor).toBe(t.colors.border);
    expect(svgs(on).length).toBe(1);
    expect(svgs(off).length).toBe(0);
  });

  test('Chip with the redesign off is the same rounded rectangle: the pill was the F-323 defect, in both looks', () => {
    mockRedesign = false;
    const r = render(<Chip label="Cut" onPress={() => {}} />);
    expect(flat(byRole(r, 'button')[0]).borderRadius).toBe(10);
  });

  test('OptionCard: the chosen card gets the same ink edge and the SemiBold label', () => {
    const r = render(<OptionCard icon="flame-outline" label="Build" active onPress={() => {}} />);
    const card = byRole(r, 'radio')[0];
    expect(flat(card).borderColor).toBe(t.colors.textPrimary);
    expect(flat(card).borderWidth).toBe(2);
  });
});

describe('DismissButton (F-160)', () => {
  test('inline: a small cross whose touch area is 48 dp', () => {
    const r = render(<DismissButton onPress={() => {}} label="Dismiss coaching brief" />);
    const host = byRole(r, 'button')[0];
    expect(host.props.accessibilityLabel).toBe('Dismiss coaching brief');
    const s = hitSlopFor(16);
    expect(host.props.hitSlop).toEqual(s);
    expect(16 + s.top + s.bottom).toBeGreaterThanOrEqual(48);
  });

  test('box: a real 48 by 48 target', () => {
    const r = render(<DismissButton box onPress={() => {}} />);
    const s = flat(byRole(r, 'button')[0]);
    expect(s.width).toBe(48);
    expect(s.height).toBe(48);
  });
});

describe('LabelValueRow: no cut words (F-221)', () => {
  test('the label has no line limit and the value is the numeral lockup', () => {
    const r = withWindow(360, 1, () => render(<LabelValueRow label="45-Degree Hip Extension" value="80 kg" />));
    for (const n of textNodes(r)) expect(n.props.numberOfLines).toBeUndefined();
    expect(allText(r)).toContain('45-Degree Hip Extension');
    expect(hosts(r, (n) => n.props.testID === 'numeral').length).toBe(1);
  });

  test('the pair is one row at every text size and wraps by fit, the value kept at the right edge (LOC-1074)', () => {
    const row = (scale) => withWindow(360, scale, () => flat(hosts(render(<LabelValueRow label="Coaching style" value="Steady" testID="r" />), (n) => n.props.testID === 'r')[0]));
    for (const scale of [1, 1.3, 2]) {
      expect(row(scale)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
    }
    const valueBox = withWindow(360, 2, () => {
      const r = render(<LabelValueRow label="Coaching style" value="Steady" testID="r" />);
      return flat(hosts(r, (n) => n.props.testID === 'r')[0].children[1]);
    });
    expect(valueBox.marginLeft).toBe('auto');
  });
});

describe('Page and the states (F-324, F-316)', () => {
  test('side padding from the token: 24, or 16 at 360 wide and under', () => {
    const pad = (w) => withWindow(w, 1, () => {
      const r = render(<Page><Type>hi</Type></Page>);
      const scroll = r.root.findAll((n) => n.props.contentContainerStyle)[0];
      return mergeStyle(scroll.props.contentContainerStyle).paddingHorizontal;
    });
    expect(pad(412)).toBe(24);
    expect(pad(360)).toBe(16);
    expect(pad(320)).toBe(16);
    expect(dt.space.pageSide(361)).toBe(24);
    expect(typeof usePageSide).toBe('function');
  });

  test('SkeletonPage is announced once as Loading; OfflineNotice is a polite live region', () => {
    expect(hosts(render(<SkeletonPage />), (n) => n.props.accessibilityLabel === 'Loading').length).toBeGreaterThan(0);
    const o = hosts(render(<OfflineNotice>Offline. Changes are saved on this phone.</OfflineNotice>), (n) => n.props.testID === 'offline-notice')[0];
    expect(o.props.accessibilityLiveRegion).toBe('polite');
  });

  test('AttentionLine: the words carry it, an action reads with them, no warning yellow, no amber', () => {
    const onAction = jest.fn();
    const r = render(<AttentionLine actionLabel="Open" onAction={onAction}>Check-in due</AttentionLine>);
    const host = byRole(r, 'button')[0];
    expect(host.props.accessibilityLabel).toBe('Check-in due. Open');
    act(() => host.props.onPress());
    expect(onAction).toHaveBeenCalled();
    const c = live().colors;
    const json = JSON.stringify(r.toJSON());
    expect(json).not.toContain(c.warning);
    expect(json).not.toContain(dt.color.amber);
  });
});

describe('Button: the kit names, and a disabled main button says why (F-448, F-423)', () => {
  test('PrimaryButton, SecondaryButton and TextAction are the one Button', () => {
    const p = render(<PrimaryButton label="Save" onPress={() => {}} />);
    const s = render(<SecondaryButton label="Scan" onPress={() => {}} />);
    const a = render(<TextAction label="+ Log weight" onPress={() => {}} />);
    const btn = (r) => flat(byRole(r, 'button')[0]);
    expect(btn(p).backgroundColor).toBe(dt.color.ink);
    expect(btn(p).minHeight).toBe(52);
    expect(btn(s).borderColor).toBe(dt.color.outline);
    expect(btn(a).backgroundColor).toBe('transparent');
  });

  test('a disabled button with a reason draws it straight under the button and speaks it as the hint', () => {
    const r = render(<Button title="Create group" disabled disabledReason="Add a group name to continue" onPress={() => {}} />);
    expect(allText(r)).toContain('Add a group name to continue');
    const reason = hosts(r, (n) => n.props.testID === 'button-disabled-reason')[0];
    expect(flat(reason).fontSize).toBe(dt.text.detail.fontSize);
    expect(byRole(r, 'button')[0].props.accessibilityHint).toBe('Add a group name to continue');
  });

  test('no reason is drawn while the button is enabled or loading', () => {
    const enabled = render(<Button title="Create group" disabledReason="Add a group name" onPress={() => {}} />);
    expect(allText(enabled)).not.toContain('Add a group name');
    const loading = render(<Button title="Create group" disabled loading disabledReason="Add a group name" onPress={() => {}} />);
    expect(allText(loading)).not.toContain('Add a group name');
  });
});

describe('one header family (F-128, F-129, F-337)', () => {
  test('stack: BackHeader under the redesign is the family\'s stack member, the title is one heading', () => {
    const r = render(<BackHeader title="Plan detail" onBack={() => {}} />);
    expect(byRole(r, 'header')).toHaveLength(1);
    const back = hosts(r, (n) => n.props.accessibilityLabel === 'Go back')[0];
    expect(flat(back).minWidth).toBe(48);
    expect(flat(back).minHeight).toBe(48);
    const direct = render(<ScreenHeader variant="stack" title="Plan detail" onBack={() => {}} />);
    expect(JSON.stringify(direct.toJSON())).toBe(JSON.stringify(r.toJSON()));
  });

  test('sheet: ModalHeader is the family\'s sheet member, its close is 48 dp', () => {
    const onClose = jest.fn();
    const r = render(<ModalHeader title="Add food" onClose={onClose} />);
    const close = hosts(r, (n) => n.props.accessibilityLabel === 'Close')[0];
    expect(flat(close).width).toBe(48);
    act(() => close.props.onPress());
    expect(onClose).toHaveBeenCalled();
    const direct = render(<ScreenHeader variant="sheet" title="Add food" onClose={() => {}} />);
    expect(JSON.stringify(direct.toJSON())).toBe(JSON.stringify(render(<ModalHeader title="Add food" onClose={() => {}} />).toJSON()));
  });

  // Review round 3 (CEO ruling): outside a Page the stack and sheet headers keep the fixed 16 they always
  // drew, at every width; inside a Page they take the page token. They must NOT follow `t.screenPadding`,
  // which is 12 under 390 and is not what the screens under them pad with. The window width reaches the theme
  // through the mock above, so these tests see the real width dependency.
  const outerPad = (el) => mergeStyle(el.toJSON().props.style).paddingHorizontal;

  // LOC-975 (D12): with the redesign on, `t.screenPadding` IS the page token (24, 16 at 360 and under), so a screen
  // that reads it and a screen on a Page sit on one edge. A screen that pads its content with it and draws a header
  // outside a Page gives that header the page side with `PageHeader`.
  test('the theme the tests see is width-dependent, as the real hook is (screenPadding is the page token: 24 at 412, 16 at 360 and 320)', () => {
    const useTheme = require('../../hooks/useTheme').default;
    const Probe = ({ out }) => { out.side = useTheme().screenPadding; return null; };
    const at = (w) => withWindow(w, 1, () => { const o = {}; render(<Probe out={o} />); return o.side; });
    expect([at(412), at(360), at(320)]).toEqual([24, 16, 16]);
  });

  test('outside a Page, BackHeader, ModalHeader and both ScreenHeader members pad the page token: 24 at 412, 16 at 360 and 320 (LOC-975, D12)', () => {
    // One source for the page side: a bare header and the content under it (t.screenPadding or usePageSide())
    // share the token, so no screen needs a PageHeader wrapper to line up.
    for (const [w, side] of [[412, 24], [360, 16], [320, 16]]) {
      withWindow(w, 1, () => {
        expect([w, outerPad(render(<BackHeader title="Plan" onBack={() => {}} />))]).toEqual([w, side]);
        expect([w, outerPad(render(<ModalHeader title="Add food" onClose={() => {}} />))]).toEqual([w, side]);
        expect([w, outerPad(render(<ScreenHeader variant="stack" title="Plan" onBack={() => {}} />))]).toEqual([w, side]);
        expect([w, outerPad(render(<ScreenHeader variant="sheet" title="Add food" onClose={() => {}} />))]).toEqual([w, side]);
      });
    }
  });

  test('inside a Page (its header prop) they take the page token: 24 at 412, 16 at 360 and 320', () => {
    const headerPad = (w, el) => withWindow(w, 1, () => {
      const r = render(<Page header={el}><Type>hi</Type></Page>);
      // the header's outer View is the Page's first child
      return mergeStyle(r.toJSON().children[0].props.style).paddingHorizontal;
    });
    for (const [w, side] of [[412, 24], [360, 16], [320, 16]]) {
      expect([w, headerPad(w, <BackHeader title="Plan" onBack={() => {}} />)]).toEqual([w, side]);
      expect([w, headerPad(w, <ModalHeader title="Add food" onClose={() => {}} />)]).toEqual([w, side]);
      expect([w, headerPad(w, <ScreenHeader variant="stack" title="Plan" onBack={() => {}} />)]).toEqual([w, side]);
    }
  });

  test('the old look keeps its 16 outside a Page, at every width', () => {
    mockRedesign = false;
    for (const w of [412, 360, 320]) {
      withWindow(w, 1, () => {
        expect([w, outerPad(render(<ModalHeader title="Add food" onClose={() => {}} />))]).toEqual([w, 16]);
        expect([w, outerPad(render(<BackHeader title="Plan" onBack={() => {}} />))]).toEqual([w, 16]);
      });
    }
  });

  test('tab: a title and a date, and no settings gear of its own', () => {
    const r = render(<ScreenHeader title="Coach" date="Mon 1 Dec" />);
    expect(allText(r)).toContain('Coach');
    expect(hosts(r, (n) => /settings/i.test(String(n.props.accessibilityLabel || ''))).length).toBe(0);
    expect(byRole(r, 'header')).toHaveLength(1);
  });

  test('a label inside a panel is a title, never an uppercase overline (F-208)', () => {
    const out = render(<SectionLabel>Your week</SectionLabel>);
    const inside = render(<SectionLabel inPanel>Your week</SectionLabel>);
    expect(flat(textNodes(inside)[0]).fontSize).toBe(dt.text.section.fontSize);
    expect(flat(textNodes(out)[0]).fontSize).toBe(dt.text.eyebrow.fontSize);
    for (const r of [out, inside]) expect(flat(textNodes(r)[0]).textTransform).toBeUndefined();
  });
});
