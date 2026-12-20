/**
 * CoachOutputCards.rows.test.js
 *
 * D206 redesign, RE-PINNED (LOC-866, LOC-855 piece 9, register row F-135): pins the Coaching decision
 * screen's row parts as the approved Decision frame draws them.
 *
 *  - A WeekRow is a LabelValueRow: the label and the value are never cut (no line clamp anywhere),
 *    a long value wraps, and the row speaks its name and value together. It has no leading glyph
 *    (the old 18 dp tile column that squeezed "Coaching trend" to "Coachin..." is gone). LOC-1018 (DC2):
 *    nor does it draw any glyph after the value (no tick, no "worth a look" mark, no (i)), and the value is
 *    plain words in one size, its unit not set smaller ("+0.12 kg a week"), as the approved frame draws it.
 *    A row's mark is still spoken, after the value.
 *  - A TextRow speaks its title and reason as one sentence.
 *  - The hairline row "How this decision was made" is a button with a spoken name and a 48 dp floor,
 *    drawn by the shared NavRow (the old LinkRow was a TouchableOpacity).
 *  - A panel title carries at most one (i), beside it.
 * Source guard: none of these parts reads the accent colour, a literal icon size, a literal type size
 * or a box edge.
 *
 * RE-PINNED because the old suite pinned the old look: leading Ionicons glyphs, success/warning mark
 * colours, a two-line value clamp and a LinkRow with a 44 dp floor.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';

jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, accessibility: { reduceMotion: true } }),
}));
jest.mock('../../InfoTooltip', () => {
  const { Text: RNText } = require('react-native');
  return ({ text }) => <RNText accessibilityRole="button" accessibilityLabel="More information">{`tip:${String(text).slice(0, 12)}`}</RNText>;
});
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn() }));

import {
  WeekRow, WeekRowsCard, TextRow, CardTitle, DecisionFooter, DecisionPanel, DecisionEyebrow, RapidLossAlert,
} from '../CoachOutputCards';

function render(el) {
  let tree;
  act(() => { tree = create(el); });
  return tree;
}
const texts = (tree) => tree.root.findAllByType(Text).map((n) => [].concat(n.props.children).join('').replace(/[  ]/g, ' '));
const glyphs = (tree) => tree.root.findAllByType(Text).filter((n) => n.props.accessibilityLabel === 'More information');
const styleOf = (n) => Object.assign({}, ...[].concat(n.props.style).flat(3).filter(Boolean));

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('WeekRow', () => {
  test('name and value, and one spoken sentence for them', () => {
    const tree = render(<WeekRow label="Sessions" value="2 of 4" first />);
    expect(texts(tree)).toEqual(expect.arrayContaining(['Sessions', '2 of 4']));
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Sessions, 2 of 4').length).toBeGreaterThan(0);
  });

  test('no leading glyph: an `icon` prop is accepted and drawn nowhere', () => {
    const tree = render(<WeekRow icon="barbell-outline" label="Sessions" value="2 of 4" first />);
    expect(texts(tree).some((t) => /icon:|barbell/.test(t))).toBe(false);
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/barbell/);
  });

  test('LOC-1018 (DC2): a mark draws no glyph, and its word is spoken after the value; a tooltip draws no (i)', () => {
    const good = render(<WeekRow label="PRs" value="7" mark="good" first />);
    expect(good.root.findAll((n) => n.props?.accessibilityLabel === 'PRs, 7, on plan').length).toBeGreaterThan(0);
    const attention = render(<WeekRow label="Sessions" value="2 of 4" mark="attention" first />);
    expect(attention.root.findAll((n) => n.props?.accessibilityLabel === 'Sessions, 2 of 4, worth a look').length).toBeGreaterThan(0);
    const none = render(<WeekRow label="Food logged" value="5 of 7 days" first />);
    expect(none.root.findAll((n) => /on plan|worth a look/.test(n.props?.accessibilityLabel || ''))).toHaveLength(0);
    // Nothing is drawn after the value: no icon element, no (i), in any of the three.
    for (const tree of [good, attention, none]) expect(JSON.stringify(tree.toJSON())).not.toMatch(/"check"|alert-circle/);
    const tip = render(<WeekRow label="Coaching trend" value="Steady" tooltip="The rate this decision was made from." first />);
    expect(glyphs(tip)).toHaveLength(0);
  });

  test('LOC-1018 (DC2): the value is one plain run, its unit not set smaller than the figure', () => {
    const tree = render(<WeekRow label="Coaching trend" value="+0.12 kg a week" first />);
    expect(texts(tree).filter((t) => /^\+0\.12\s?kg\s?a\s?week$/.test(t) || t.replace(/\s/g, ' ') === '+0.12 kg a week')).toHaveLength(1);
    // No separate unit run beside the figure.
    expect(texts(tree).filter((t) => t === 'kg' || t === '+0.12')).toHaveLength(0);
  });

  test('a long value wraps: no line clamp on any text in the row, at any text size', () => {
    const sentence = 'Your weigh-ins are kept in Body metrics, where you can read them when you want to.';
    for (const props of [{ wrap: true }, {}]) {
      const tree = render(<WeekRow icon="scale-outline" label="Body weight" value={sentence} first {...props} />);
      expect(tree.root.findAllByType(Text).filter((n) => n.props.numberOfLines != null)).toHaveLength(0);
      expect(texts(tree)).toContain(sentence);
    }
  });
});

describe('WeekRow at the largest text size (F-135: "Coachin..." and "M..." at 200%)', () => {
  test('at 2.0x the pair is one wrapping row (value under the label only when it does not fit) and both are drawn whole', () => {
    const RN = require('react-native');
    const spy = jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 3, fontScale: 2 });
    try {
      const tree = render(<WeekRow label="Coaching trend" value="+0.28 lbs a week" first />);
      const rows = tree.root.findAll((n) => n.type === 'View' && styleOf(n).flexDirection === 'row' && styleOf(n).flexWrap === 'wrap');
      expect(rows.length).toBeGreaterThan(0);
      const columns = tree.root.findAll((n) => n.type === 'View' && styleOf(n).flexDirection === 'column' && styleOf(n).alignItems === 'flex-start');
      expect(columns).toHaveLength(0);
      expect(texts(tree)).toContain('Coaching trend');
      expect(tree.root.findAllByType(Text).filter((n) => n.props.numberOfLines != null)).toHaveLength(0);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('WeekRowsCard', () => {
  test('renders nothing for no rows', () => {
    expect(render(<WeekRowsCard rows={[]} />).toJSON()).toBeNull();
  });

  test('renders one row per fact, in order', () => {
    const tree = render(<WeekRowsCard rows={[
      { key: 'sessions', icon: 'barbell-outline', label: 'Sessions', value: '2 of 4', mark: 'attention', tooltip: null },
      { key: 'prs', icon: 'flash-outline', label: 'PRs', value: '7', mark: 'good', tooltip: null },
    ]} />);
    const all = texts(tree);
    expect(all.indexOf('Sessions')).toBeLessThan(all.indexOf('PRs'));
  });

  test('LOC-1018 (DC2): no row draws a glyph after its value, whatever its mark or tooltip', () => {
    const tree = render(<WeekRowsCard rows={[
      { key: 'sessions', label: 'Sessions', value: '2 of 4', mark: 'attention', tooltip: null },
      { key: 'rate', label: 'Coaching trend', value: '+0.12 kg a week', mark: null, tooltip: 'The rate.' },
      { key: 'prs', label: 'PRs', value: '2', mark: 'good', tooltip: null },
    ]} />);
    expect(glyphs(tree)).toHaveLength(0);
    expect(tree.root.findAll((n) => n.type === 'View' && styleOf(n).width === 24)).toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/"check"|alert-circle/);
  });
});

describe('TextRow, the title and the footer row', () => {
  test('a TextRow speaks its title and reason together', () => {
    const tree = render(<TextRow icon="pause-circle-outline" title="Calories held." sub="Trend is on target." first />);
    expect(tree.root.findByProps({ accessibilityLabel: 'Calories held. Trend is on target.' })).toBeTruthy();
  });

  test('a panel title has at most one (i), beside it', () => {
    expect(glyphs(render(<CardTitle title="Training next week" tooltip="Volume gloss" />))).toHaveLength(1);
    expect(glyphs(render(<CardTitle title="Nutrition" />))).toHaveLength(0);
    const title = render(<CardTitle title="Nutrition" />).root.findByProps({ accessibilityRole: 'header' });
    expect(title).toBeTruthy();
  });

  test('"How this decision was made" is a named hairline button at least 48 dp tall, with no haptic', () => {
    const onWhy = jest.fn();
    const tree = render(<DecisionFooter onWhy={onWhy}><Text>note</Text></DecisionFooter>);
    const row = tree.root.findAll((n) => n.props?.accessibilityLabel === 'How this decision was made' && typeof n.props.onPress === 'function' && styleOf(n).minHeight != null)[0];
    act(() => { row.props.onPress(); });
    expect(onWhy).toHaveBeenCalledTimes(1);
    expect(require('../../../lib/haptics').selection).not.toHaveBeenCalled();
    expect(styleOf(row).minHeight).toBeGreaterThanOrEqual(48);
    expect(styleOf(row).borderTopWidth).toBeGreaterThan(0); // the hairline, not a box
    expect(styleOf(row).borderWidth).toBeUndefined();
  });

  test('the eyebrow is one sentence-case line, with the age note under it only when there is one', () => {
    const tree = render(<DecisionEyebrow weekLine="Week 1 · Maintenance · Mon 7 Sep – Sun 13 Sep" />);
    expect(texts(tree)).toEqual(['Week 1 · Maintenance · Mon 7 Sep – Sun 13 Sep']);
    const old = render(<DecisionEyebrow weekLine="Week 1" ageNote="This decision covers the dates above and has not been updated since." />);
    expect(texts(old)).toHaveLength(2);
  });

  test('the panel is the shared grey card with no box edge, and its footer runs full width', () => {
    const tree = render(<DecisionPanel footer={<Text>foot</Text>}><Text>body</Text></DecisionPanel>);
    const all = texts(tree);
    expect(all).toEqual(['body', 'foot']);
    const boxes = tree.root.findAll((n) => n.type === 'View' && styleOf(n).borderRadius === 12);
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) expect(styleOf(b).borderWidth).toBe(0);
  });

  test('the rapid-loss alert is ink text on the grey card: its sentences are unchanged, no alarm colour', () => {
    const tree = render(<RapidLossAlert />);
    const all = texts(tree);
    expect(all).toContain('Weight dropping quickly');
    expect(all.join(' ')).toContain('Your weight is falling more than 1.5% of your body weight per week and your energy is low.');
    expect(all.join(' ')).toContain('Eating a little more this week protects muscle while you lose.');
    const tones = tree.root.findAllByType(Text).map((n) => styleOf(n).color).filter(Boolean);
    const theme = require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' });
    for (const c of tones) expect([theme.colors.textPrimary, theme.colors.textMuted]).toContain(c);
  });
});

describe('source guard', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'CoachOutputCards.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  test('the row parts never read the accent colour, a literal icon or type size, a touchable opacity or a box edge', () => {
    expect(code).not.toMatch(/colors\.primary|\.warning|\.success|\.error/);
    expect(code).not.toMatch(/<Ionicons|TouchableOpacity|fontSize|fontWeight|textTransform|numberOfLines|borderRadius/);
    expect(code).not.toMatch(/borderWidth: [1-9]/);
  });
  test('the retired chips, ledger, why block and link row are gone', () => {
    expect(code).not.toMatch(/export function (StatChip|LedgerCard|WhyBlock|LinkRow)\b/);
  });
});

// LOC-978 (LOC-855 piece 9 corrective, render pass 2): the (i) beside "Training next week" and beside the 7-day trend
// sat on a line of its own at 2.0x text. The title row wrapped as a whole (the title took the full line, so the glyph
// wrapped under it), and a row's glyph centred between the label and the value that had dropped under it.
describe('the (i) stays beside its title and its row at 2.0x text (render pass 2)', () => {
  const RN = require('react-native');
  const at2x = () => jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 3, fontScale: 2 });

  test('CardTitle: the title and its (i) are one row that does not wrap, so the title gives way, never the glyph', () => {
    const spy = at2x();
    try {
      const tree = render(<CardTitle title="Training next week" tooltip="Volume is the number of hard sets." />);
      expect(glyphs(tree)).toHaveLength(1);
      const row = tree.root.findAll((n) => n.type === 'View' && styleOf(n).flexDirection === 'row' && styleOf(n).alignItems === 'center')[0];
      expect(row).toBeTruthy();
      expect(styleOf(row).flexWrap).toBeUndefined();
      const title = tree.root.findAllByType(Text).find((n) => n.props.accessibilityRole === 'header');
      expect(styleOf(title).flexShrink).toBe(1);
    } finally { spy.mockRestore(); }
  });

  test('source: neither the title row nor the Coach decision\'s adjustment label row wraps its glyph', () => {
    const cards = fs.readFileSync(path.join(__dirname, '..', 'CoachOutputCards.js'), 'utf8');
    const screen = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'screens', 'CoachOutputScreen.js'), 'utf8');
    expect(cards).toMatch(/titleRow: \{ flexDirection: 'row', alignItems: 'center', columnGap: S\.sm \},/);
    expect(screen).toMatch(/adjustmentLabelRow: \{ flexDirection: 'row', alignItems: 'center', columnGap: S\.sm \},/);
    expect(`${cards}${screen}`).not.toMatch(/(titleRow|adjustmentLabelRow): \{[^}]*flexWrap/);
  });
});

describe('F3-10: a row can carry a plain-word line under its name', () => {
  test('the sub line is drawn under the row, once', () => {
    const tree = render(<WeekRow label="Coaching trend" value="+0.12 kg a week" sub="Your smoothed weekly weight change." first />);
    expect(texts(tree).filter((t) => t === 'Your smoothed weekly weight change.')).toHaveLength(1);
  });
});
