/**
 * The shared components restyled in place (LOC-742 plan section 3, Step 2),
 * rendered with the redesign palette against the REAL components. The flag is
 * off by default and every old test runs with it off; this file turns the
 * look on through `useTheme` (the same `resolveTheme` the app uses, with the
 * explicit `redesign` override) and pins what the approved design asks of each
 * part: one charcoal fill per screen with an amber glyph, an outlined
 * secondary, text actions; a grey panel; hairline rows; a selector with a
 * visible selected state (item 49); the look-alike and 48 dp hit rules; tab
 * and switch labels capped at 1.15x (item 3); the ring's start tick; and the
 * labelled bars (items 45, 57, 58). It also pins that nothing changes with the
 * redesign off.
 */
// Pins the LIGHT palette's values: applied before the modules below are built (owner order 18 Dec 2026).
import '../../__tests__/helpers/lightAppearance';
import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions, View } from 'react-native';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});

// expo-haptics cannot load under this repo's preset-less Jest (as the other component suites do).
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ appearance: 'light', redesign: mockRedesign, theme: 'dark' }),
}));

const Button = require('../Button').default;
const Card = require('../Card').default;
const { NavRow, NavGroup } = require('../NavRow');
const ScreenHeader = require('../ScreenHeader').default;
const SectionLabel = require('../SectionLabel').default;
const SegmentedControl = require('../SegmentedControl').default;
const EmptyState = require('../EmptyState').default;
const { Skeleton } = require('../Skeleton');
const DisplayFigure = require('../DisplayFigure').default;
const Sparkline = require('../Sparkline').default;
const { Ring, SegmentBar, MacroBar, BarRows, CountBadge, StatusMark, barCellWidth, titleCardWidth } = require('../Indicators');
const { redesignTokens: dt, fontScaleCaps } = require('../../styles/theme');
const { textWidth } = require('../../lib/textWidth');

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
// PressableCard hands its style array on as an object keyed 0, 1, 2 ..., so read
// both shapes: arrays and index-keyed objects merge later-over-earlier.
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
const byLabel = (r, label) => hosts(r, (n) => n.props.accessibilityLabel === label)[0];
/** The outermost pressable host that carries the button role. */
const buttonHost = (r) => hosts(r, (n) => n.props.accessibilityRole === 'button')[0];

beforeEach(() => { mockRedesign = true; });

describe('Button (one charcoal fill, an outline, text actions)', () => {
  test('primary and emphatic are the one charcoal fill with white words and an amber glyph', () => {
    for (const variant of ['primary', 'emphatic']) {
      const r = render(<Button title="Start workout" icon="play" variant={variant} onPress={() => {}} />);
      expect(flat(buttonHost(r)).backgroundColor).toBe(dt.color.ink);
      const label = textNodes(r).find((n) => /Start workout/.test([].concat(n.props.children).join('')));
      expect(flat(label).color).toBe(dt.color.onInk);
      expect(flat(label).fontFamily).toMatch(/SemiBold|semibold/i);
      const glyph = r.root.findAll((n) => n.props.name === 'play')[0];
      expect(glyph.props.color).toBe(dt.color.amber);
    }
  });

  test('the outlined button has the 3:1 outline, white paper and ink words', () => {
    const r = render(<Button title="Scan" variant="secondary" onPress={() => {}} />);
    const s = flat(buttonHost(r));
    expect(s.borderColor).toBe(dt.color.outline);
    expect(s.backgroundColor).toBe(dt.color.paper);
    expect(s.borderWidth).toBe(1);
    expect(flat(textNodes(r)[0]).color).toBe(dt.color.ink);
  });

  test('a tertiary button is a text action: no fill, no outline, ink words', () => {
    const r = render(<Button title="Skip" variant="tertiary" onPress={() => {}} />);
    const s = flat(buttonHost(r));
    expect(s.backgroundColor).toBe('transparent');
    expect(s.borderWidth).toBe(0);
    expect(flat(textNodes(r)[0]).color).toBe(dt.color.ink);
  });

  test('the main button is 52 tall with the design radius, and its label wraps whole', () => {
    const r = render(<Button title="Continue" onPress={() => {}} />);
    const s = flat(buttonHost(r));
    expect(s.minHeight).toBe(52);
    expect(s.borderRadius).toBe(dt.round.button);
    const label = flat(textNodes(r)[0]);
    expect(label.flexShrink).toBe(1);
    expect(label.textAlign).toBe('center');
    expect(textNodes(r)[0].props.numberOfLines).toBeUndefined();
  });

  test('singleLine does not shrink or cut a label under the redesign, and still does with it off', () => {
    const on = render(<Button title="Finish workout" singleLine onPress={() => {}} />);
    expect(textNodes(on)[0].props.numberOfLines).toBeUndefined();
    expect(textNodes(on)[0].props.adjustsFontSizeToFit).toBeFalsy();
    mockRedesign = false;
    const off = render(<Button title="Finish workout" singleLine onPress={() => {}} />);
    expect(textNodes(off)[0].props.numberOfLines).toBe(1);
    expect(textNodes(off)[0].props.adjustsFontSizeToFit).toBe(true);
  });

  test('a compact button keeps a small look and grows its touch area to the hit minimum', () => {
    const r = render(<Button title="Edit" size="sm" variant="tertiary" onPress={() => {}} />);
    expect(buttonHost(r).props.hitSlop).toBeDefined();
    const slop = buttonHost(r).props.hitSlop;
    expect(slop.top).toBeGreaterThan(0);
  });

  test('the label honours the role cap on text size (2.0x), not the old 1.3x', () => {
    const r = render(<Button title="Save" onPress={() => {}} />);
    expect(textNodes(r)[0].props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
  });

  test('redesign off: the legacy raised surface and its label are unchanged', () => {
    mockRedesign = false;
    const r = render(<Button title="Save" onPress={() => {}} />);
    expect(flat(buttonHost(r)).backgroundColor).not.toBe(dt.color.ink);
    // LOC-1024 (F-310): the legacy button label follows the text size to the reading cap too.
    expect(textNodes(r)[0].props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
  });
});

describe('Card, NavRow, ScreenHeader, SectionLabel', () => {
  test('a Card is the grey panel: surface fill, 12 radius, no border, no shadow, no accent outline', () => {
    const r = render(<Card tone="error"><View testID="inner" /></Card>);
    const card = hosts(r, (n) => n.type === 'View' && flat(n).backgroundColor === dt.color.surface)[0];
    expect(card).toBeDefined();
    const s = flat(card);
    expect(s.borderRadius).toBe(dt.round.panel);
    // RE-PINNED 19 Dec 2026 (light audit round 2, U-003): the light panel has a 1 px neutral hairline.
    expect(s.borderWidth).toBe(1);
    expect(s.shadowOpacity).toBeUndefined();
    expect(s.elevation).toBeUndefined();
  });

  test('a NavRow is a hairline row with a muted chevron, a 52 dp floor and a readable label', () => {
    const r = render(<NavGroup><NavRow icon="settings-outline" label="Settings" sub="Units and reminders" onPress={() => {}} /></NavGroup>);
    const row = buttonHost(r);
    expect(row.props.accessibilityLabel).toBe('Settings. Units and reminders');
    expect(flat(row).minHeight).toBe(52);
    expect(flat(row).borderTopWidth).toBeGreaterThan(0);
    expect(allText(r)).toMatch(/Settings.*Units and reminders/);
    // LOC-861: the chevron is the kit's own glyph through the shared Icon (it was an Ionicons name).
    expect(r.root.findAll((n) => n.props.name === 'chevron' && typeof n.type !== 'string').length).toBe(1);
  });

  test('a NavRow trailing text action is the approved ink action role, never the muted link role (LOC-976 D4)', () => {
    const r = render(<NavGroup><NavRow label="Upper A" sub="Yesterday" onPress={() => {}} action="Repeat" onAction={() => {}} /></NavGroup>);
    const word = textNodes(r).find((n) => [].concat(n.props.children).join('') === 'Repeat');
    const t = require('../../styles/theme').resolveTheme({ appearance: 'light', redesign: true, theme: 'dark' });
    expect(flat(word).color).toBe(t.colors.textPrimary);
    expect(flat(word).color).not.toBe(t.colors.textMuted);
    expect(flat(word).fontSize).toBe(dt.text.action.fontSize);
    expect(flat(word).fontFamily).toBe(dt.text.action.fontFamily);
  });

  test('the screen header is the screen title role, capped at 2x (LOC-1024, F-310), wraps, and has no brand chip', () => {
    const r = render(<ScreenHeader title="Nutrition" date="Tue, 24 Nov" right={<View testID="entry" />} />);
    const title = textNodes(r).find((n) => [].concat(n.props.children).join('') === 'Nutrition');
    expect(title.props.accessibilityRole).toBe('header');
    expect(title.props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
    expect(flat(title).fontSize).toBe(dt.text.screenTitle.fontSize);
    expect(allText(r)).toMatch(/Tue, 24 Nov/);
    expect(hosts(r, (n) => n.props.testID === 'entry')).toHaveLength(1);
    // The compact V chip (a black disc) is not part of the approved header.
    expect(hosts(r, (n) => n.type === 'View' && flat(n).backgroundColor === '#000000')).toHaveLength(0);
  });

  test('a section label is a muted eyebrow, or the section heading; never capitals, never amber', () => {
    const eyebrow = render(<SectionLabel>Next workout</SectionLabel>);
    const e = flat(textNodes(eyebrow)[0]);
    expect(e.color).toBe(dt.color.muted);
    expect(e.textTransform).toBeUndefined();
    const head = render(<SectionLabel variant="title" heading tone="primary">This week</SectionLabel>);
    const h = textNodes(head)[0];
    expect(h.props.accessibilityRole).toBe('header');
    expect(flat(h).color).toBe(dt.color.ink);
    expect(flat(h).fontSize).toBe(dt.text.section.fontSize);
  });
});

describe('SegmentedControl: a visible selected state (item 49)', () => {
  const OPTIONS = [{ label: '4 weeks', value: 4 }, { label: '8 weeks', value: 8 }, { label: 'All', value: 0 }];

  // RE-PINNED (design pass round 3, 2026-12-19): one switch grammar. A range, metric, sort or single-choice filter is
  // the kit chip row (the default); the underline is only for a screen's top-level views (`variant="tabs"`).
  // RE-PINNED (design pass 2026-12-19, item 1): one tick rule. A single-choice (radio) chip row shows NO tick, whatever
  // its width; a multi-select (checkbox) chip keeps it.
  test('by default it is the kit chip row: equal chips, the chosen one semibold with no tick, no underline', () => {
    const r = render(<SegmentedControl options={OPTIONS} value={8} onChange={() => {}} accessibilityLabel="Range" />);
    const radios = hosts(r, (n) => n.props.accessibilityRole === 'radio');
    const ticks = (node) => node.findAll((x) => typeof x.type === 'string' && x.props.viewBox === '0 0 24 24');
    for (const n of radios) expect(ticks(n)).toHaveLength(0);
    const ChipRowMulti = require('../ChipRow').default;
    const m = render(<ChipRowMulti multi options={OPTIONS} value={[8]} onChange={() => {}} />);
    const boxes = hosts(m, (n) => n.props.accessibilityRole === 'checkbox');
    expect(boxes.map((n) => ticks(n).length)).toEqual([0, 1, 0]);
    expect(radios.map((n) => n.props.accessibilityState.checked)).toEqual([false, true, false]);
    expect(hosts(r, (n) => n.props.testID === 'segment-underline')).toHaveLength(0);
    expect(hosts(r, (n) => n.props.accessibilityRole === 'radiogroup')).toHaveLength(1);
    const ChipRow = require('../ChipRow').default;
    expect(r.root.findAllByType(ChipRow)).toHaveLength(1);
    // RE-PINNED (spacing pass, lead ruling 2026-12-23): flexGrow, not flex: a zero basis measured the row short and a list painted over the chips.
    for (const n of radios) expect(flat(n).flexGrow).toBe(1);
  });

  test('variant="tabs": only the selected segment is ink, semibold and underlined; the others are muted', () => {
    const r = render(<SegmentedControl options={OPTIONS} value={8} onChange={() => {}} accessibilityLabel="Range" variant="tabs" />);
    const radios = hosts(r, (n) => n.props.accessibilityRole === 'radio');
    expect(radios.map((n) => n.props.accessibilityState.checked)).toEqual([false, true, false]);
    const underlines = hosts(r, (n) => n.props.testID === 'segment-underline');
    expect(underlines).toHaveLength(1);
    expect(flat(underlines[0]).height).toBe(3);
    expect(flat(underlines[0]).backgroundColor).toBe(dt.color.amber);
    const labels = textNodes(r);
    expect(flat(labels[1]).color).toBe(dt.color.ink);
    expect(flat(labels[1]).fontFamily).toBe(dt.text.switchLabelActive.fontFamily);
    expect(flat(labels[0]).color).toBe(dt.color.muted);
    expect(flat(labels[0]).fontFamily).toBe(dt.text.switchLabel.fontFamily);
  });

  test('variant="tabs": every segment has the hit minimum and its label is capped at 1.3x so four never collide', () => {
    const r = render(<SegmentedControl options={OPTIONS} value={4} onChange={() => {}} variant="tabs" />);
    for (const n of hosts(r, (x) => x.props.accessibilityRole === 'radio')) {
      expect(flat(n).minHeight).toBe(dt.hit.min);
    }
    for (const n of textNodes(r)) expect(n.props.maxFontSizeMultiplier).toBe(fontScaleCaps.chrome); // re-pinned 2026-12-20 (round 4, Q-007), was numeral 1.15
  });

  // founder verdict 26 Dec 2026: the unseen guide is marked by a dot, not an outline
  test('tabs: a marked segment draws one amber dot and no outline; the others and an unmarked row draw neither', () => {
    const tabs = [{ label: 'Guide', value: 'guide' }, { label: 'History', value: 'history' }];
    const draw = (options) => render(<SegmentedControl options={options} value="history" onChange={() => {}} variant="tabs" />);
    const marked = draw([{ ...tabs[0], marked: true }, tabs[1]]);
    const plain = draw(tabs);
    const marks = hosts(marked, (n) => n.props.testID === 'segment-marker');
    expect(marks).toHaveLength(1);
    const dots = marks[0].findAll((n) => typeof n.type === 'string' && flat(n).backgroundColor === dt.color.amber);
    expect(dots).toHaveLength(1);
    expect(flat(dots[0])).toMatchObject({ width: 8, height: 8 });
    expect(flat(marks[0]).position).toBe('absolute');
    expect(hosts(plain, (n) => n.props.testID === 'segment-marker')).toHaveLength(0);
    for (const tree of [marked, plain]) {
      expect(hosts(tree, (n) => [dt.color.amber, dt.color.amberGraphic].includes(flat(n).borderColor))).toHaveLength(0);
      expect(hosts(tree, (n) => n.props.testID === 'segment-underline')).toHaveLength(1);
    }
  });

  test.each(['chips', 'tabs'])('%s: choosing a segment reports its value; it is not a progress bar', (variant) => {
    const onChange = jest.fn();
    const r = render(<SegmentedControl options={OPTIONS} value={4} onChange={onChange} variant={variant} />);
    act(() => hosts(r, (n) => n.props.accessibilityRole === 'radio')[2].props.onPress());
    expect(onChange).toHaveBeenCalledWith(0);
    expect(hosts(r, (n) => n.props.accessibilityRole === 'progressbar')).toHaveLength(0);
  });
});

describe('EmptyState and Skeleton', () => {
  // Design audit 2026-12-19 (#46): one empty-state form under the screen's own title: the 15 semibold label, one
  // muted line and one outlined action (it was a second 24 px page title and a second filled button).
  test('an empty state is a row-label headline, one plain line and one outlined action, with no icon tile or box', () => {
    const onAction = jest.fn();
    const r = render(<EmptyState icon="barbell-outline" title="No programme yet" text="Pick one and your sessions appear here." actionLabel="Choose your plan" onAction={onAction} />);
    expect(allText(r)).toMatch(/No programme yet.*Pick one.*Choose your plan/);
    expect(r.root.findAll((n) => n.props.name === 'barbell-outline')).toHaveLength(0);
    const title = textNodes(r)[0];
    expect(title.props.accessibilityRole).toBe('header');
    expect(flat(title).fontSize).toBe(dt.text.labelStrong.fontSize);
    const btn = buttonHost(r);
    expect(flat(btn).backgroundColor).not.toBe(dt.color.ink);
    expect(flat(btn).borderWidth).toBe(1);
    act(() => btn.props.onPress());
    expect(onAction).toHaveBeenCalled();
  });

  test('a skeleton block is still: full opacity, no pulse', () => {
    const r = render(<Skeleton width={120} height={14} />);
    const block = hosts(r, (n) => n.props.accessibilityRole === 'progressbar')[0];
    expect(flat(block).opacity).toBe(1);
    expect(byLabel(r, 'Loading')).toBeDefined();
  });
});

describe('Figures and indicators', () => {
  test('a display figure is a wrapping row of whole pieces that grow with the text setting (items 3, 60, 61)', () => {
    const r = withWindow(360, 2, () => render(<DisplayFigure role="stat">1,992 kcal/day</DisplayFigure>));
    const row = hosts(r, (n) => n.props.testID === 'display-figure')[0];
    expect(row.props.accessibilityLabel).toBe('1,992 kcal/day');
    expect(flat(row).flexWrap).toBe('wrap');
    const pieces = textNodes(r).map((n) => [].concat(n.props.children).join(''));
    expect(pieces).toEqual(['1,992', 'kcal/day']);
    // The figure honours the reading cap (2.0x) like the label beside it: never smaller at large text.
    for (const n of textNodes(r)) expect(n.props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
    for (const n of textNodes(r)) expect(n.props.numberOfLines).toBeUndefined();
  });

  test('text that is not a figure with a unit is drawn as one piece', () => {
    const r = render(<DisplayFigure role="big">On track</DisplayFigure>);
    expect(textNodes(r)).toHaveLength(1);
  });

  test('the ring draws a start tick, so an empty ring reads as "nothing yet", and hides from screen readers', () => {
    const empty = render(<Ring value={0} max={100} startTick />);
    expect(empty.root.findAllByType('Line')).toHaveLength(1);
    expect(empty.root.findAllByType('Circle')).toHaveLength(1); // the track only
    const part = render(<Ring value={40} max={100} startTick />);
    const circles = part.root.findAllByType('Circle');
    expect(circles).toHaveLength(2);
    // RE-PINNED 19 Dec 2026 (light audit round 2, U-005): the ring fill is the 3:1 `amberGraphic` in light.
    expect(circles[1].props.stroke).toBe(dt.color.amberGraphic);
    expect(render(<Ring value={40} max={100} />).root.findAllByType('Line')).toHaveLength(0);
  });

  test('the week bar: done segments ink, the next one amber, the rest grey', () => {
    const r = render(<SegmentBar total={8} done={2} />);
    const segs = hosts(r, (n) => n.type === 'View' && flat(n).height === 6);
    expect(segs).toHaveLength(8);
    expect(segs.map((n) => flat(n).backgroundColor)).toEqual([
      dt.color.ink, dt.color.ink, dt.color.amberGraphic, ...Array(5).fill(dt.color.ringTrack),
    ]);
  });

  test('a macro bar always carries its label and figures in words', () => {
    const r = render(<MacroBar label="Protein" figures="62 / 228 g" value={62} max={228} />);
    const host = hosts(r, (n) => n.props.accessible)[0];
    expect(host.props.accessibilityLabel).toBe('Protein, 62 / 228 g');
    // Flag on: Text keeps a figure and its unit on one line with a no-break space (U+00A0)
    // before the unit; the spoken label above stays plain.
    expect(allText(r)).toMatch(/Protein.*62 \/ 228\u00a0g/);
  });

  test('a count badge shows only when there is something new and caps at 99+', () => {
    expect(render(<CountBadge count={0} />).toJSON()).toBeNull();
    expect(allText(render(<CountBadge count={3} />))).toBe('3');
    expect(allText(render(<CountBadge count={120} />))).toBe('99+');
  });

  test('a status mark: next is amber, done is ink, to come is an empty outline', () => {
    const fill = (state) => flat(hosts(render(<StatusMark state={state} />), (n) => n.props.testID === `status-mark-${state}`)[0]).backgroundColor;
    expect(fill('next')).toBe(dt.color.amber);
    expect(fill('done')).toBe(dt.color.ink);
    expect(fill('todo')).toBe('transparent');
  });
});

describe('Sparkline', () => {
  test('the curve is the one ink by default and the personal-best mark keeps its own token', () => {
    const r = render(<Sparkline data={[10, 12, 9, 14]} width={80} height={28} />);
    expect(r.root.findAllByType('Path')[0].props.stroke).toBe(dt.color.ink);
  });
});

describe('bar rows: labels clear of the track at every text size (items 45, 57, 58)', () => {
  const ROWS = [
    { key: 'w', label: 'Wed', value: 30, valueText: '1,625' },
    { key: 't', label: 'Thu', value: 80, valueText: '2,010' },
  ];

  test('the label and value cells are as wide as the words need at the size they are drawn', () => {
    for (const fs of [1, 1.5, 2]) {
      const r = withWindow(360, fs, () => render(<BarRows rows={ROWS} max={100} />));
      const label = hosts(r, (n) => n.props.testID === 'bar-label-cell')[0];
      const need = textWidth('Wed', dt.text.detail.fontSize * Math.min(fs, dt.text.detail.cap));
      expect(flat(label).width).toBeGreaterThanOrEqual(need);
      expect(flat(label).width).toBe(barCellWidth(['Wed', 'Thu'], 'detail', fs));
    }
  });

  test('the cell grows with the text size, and the track gives way, never the words', () => {
    const w = (fs) => flat(hosts(withWindow(360, fs, () => render(<BarRows rows={ROWS} max={100} />)), (n) => n.props.testID === 'bar-label-cell')[0]).width;
    expect(w(2)).toBeGreaterThan(w(1));
    const track = hosts(withWindow(360, 2, () => render(<BarRows rows={ROWS} max={100} />)), (n) => n.props.testID === 'bar-track')[0];
    expect(flat(track).flex).toBe(1);
  });

  test('a bar fills to its share of the maximum and each row reads as words', () => {
    const r = render(<BarRows rows={ROWS} max={100} />);
    expect(byLabel(r, 'Wed, 1,625')).toBeDefined();
    const fills = hosts(r, (n) => n.type === 'View' && flat(n).height === '100%');
    expect(fills.map((n) => flat(n).width)).toEqual(['30%', '80%']);
  });

  test('a card grid column holds the widest whole title word, so no title is cut', () => {
    const narrow = titleCardWidth(['Lean bulk', 'Strength'], 'section', 1, 28);
    const huge = titleCardWidth(['Lean bulk', 'Strength'], 'section', 2, 28);
    expect(huge).toBeGreaterThan(narrow);
    expect(narrow).toBeGreaterThanOrEqual(textWidth('Strength', dt.text.section.fontSize) + 28);
  });
});
