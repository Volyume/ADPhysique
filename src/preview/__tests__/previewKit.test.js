/**
 * Behaviour of the shared kit (LOC-742 stage 2 piece 1): the five-tab bar,
 * the Community entry and its badge (S14), the empty ring's start state (S5),
 * the compact Nutrition summary that keeps remaining kcal, protein, carbs and
 * fat as numbers (S4 and owner requirement 1), long and look-alike names (S10
 * and owner requirement 2), weights in the person's unit (S13), and the
 * shell's five tabs. Rendered with react-test-renderer, like the app's own
 * component tests.
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import { create, act } from 'react-test-renderer';
import { plain } from './plainText';
import { PrimaryButton, SecondaryButton, TabBar, CommunityEntry, NutritionSummary, MealRow, ClampedName, distinguisher, MacroBar, CountBadge, SegmentedSwitch, ScreenHeader, SkeletonPage, OfflineNotice, formatLoad, formatCount, Ring } from '../kit';

function render(el) {
  let r;
  act(() => { r = create(el); });
  return r;
}
const texts = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => plain([].concat(n.props.children).join('')));
const allText = (r) => texts(r).join(' | ');
const byRole = (r, role) => r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === role);

const MACROS = [
  { key: 'p', label: 'Protein', figures: '62 / 228 g', remaining: '166 g left', value: 62, max: 228 },
  { key: 'c', label: 'Carbs', figures: '171 / 547 g', remaining: '376 g left', value: 171, max: 547 },
  { key: 'f', label: 'Fat', figures: '28 / 78 g', remaining: '50 g left', value: 28, max: 78 },
];
const SUMMARY = { ringValue: 1184, ringMax: 3802, hero: '2,618', heroLabel: 'kcal remaining', sub: '1,184 kcal logged', macros: MACROS };

describe('tab bar', () => {
  test('draws exactly Today, Train, Nutrition, Progress, Coach with the active one selected', () => {
    const r = render(<TabBar active="Nutrition" onSelect={() => {}} />);
    const tabs = byRole(r, 'tab');
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(['Today', 'Train', 'Nutrition', 'Progress', 'Coach']);
    expect(tabs.filter((t) => t.props.accessibilityState.selected).map((t) => t.props.accessibilityLabel)).toEqual(['Nutrition']);
    expect(allText(r)).not.toMatch(/Community/);
  });
  test('selecting a tab reports its key; a tab with something new says so', () => {
    const onSelect = jest.fn();
    const r = render(<TabBar active="Today" onSelect={onSelect} dots={{ Coach: true }} />);
    const coach = byRole(r, 'tab').find((t) => t.props.accessibilityLabel.startsWith('Coach'));
    expect(coach.props.accessibilityLabel).toBe('Coach, something new');
    act(() => coach.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('Coach');
  });
});

describe('Community entry (S14)', () => {
  test('no badge and a plain name at zero; a count and "N new" in the name when there is something new', () => {
    const none = render(<CommunityEntry unread={0} onPress={() => {}} />);
    expect(byRole(none, 'button')[0].props.accessibilityLabel).toBe('Community');
    expect(allText(none)).toBe('');
    const some = render(<CommunityEntry unread={3} onPress={() => {}} />);
    expect(byRole(some, 'button')[0].props.accessibilityLabel).toBe('Community, 3 new');
    expect(allText(some)).toBe('3');
  });
  test('the badge caps at 99+ and renders nothing at zero', () => {
    expect(allText(render(<CountBadge count={120} />))).toBe('99+');
    expect(render(<CountBadge count={0} />).toJSON()).toBeNull();
  });
});

describe('Nutrition summary', () => {
  test('S4 and requirement 1: once food is logged it is compact and still shows kcal, protein, carbs and fat remaining as numbers', () => {
    const r = render(<NutritionSummary loggedAnything {...SUMMARY} />);
    const t = allText(r);
    expect(r.root.findAll((n) => n.props.testID === 'nutrition-summary-compact').length).toBeGreaterThan(0);
    for (const s of ['2,618', 'kcal remaining', 'Protein', '166 g left', 'Carbs', '376 g left', 'Fat', '50 g left']) expect(t).toContain(s);
  });
  test('compact summary is a button that names every figure for a screen reader', () => {
    const r = render(<NutritionSummary loggedAnything {...SUMMARY} />);
    const btn = byRole(r, 'button')[0];
    expect(btn.props.accessibilityLabel).toBe('Daily nutrition. 2,618 kcal remaining. Protein 166 g left. Carbs 376 g left. Fat 50 g left');
  });
  test('tapping the compact summary opens the full panel', () => {
    const r = render(<NutritionSummary loggedAnything {...SUMMARY} />);
    act(() => byRole(r, 'button')[0].props.onPress());
    expect(r.root.findAll((n) => n.props.testID === 'nutrition-summary-full').length).toBeGreaterThan(0);
    expect(allText(r)).toContain('62 / 228 g');
  });
  test('S5: an empty day is the full panel with "Nothing logged yet"', () => {
    const r = render(<NutritionSummary loggedAnything={false} {...SUMMARY} ringValue={0} hero="3,802" sub="0 kcal logged" emptyNote="Nothing logged yet" macros={MACROS.map((m) => ({ ...m, value: 0 }))} />);
    expect(r.root.findAll((n) => n.props.testID === 'nutrition-summary-full').length).toBeGreaterThan(0);
    expect(allText(r)).toContain('Nothing logged yet');
    expect(allText(r)).not.toContain('0 kcal logged');
  });
  test('every bar has a label (S4: unlabelled bars cannot be read)', () => {
    const r = render(<MacroBar label="Protein" figures="0 / 228 g" value={0} max={228} />);
    expect(r.root.findByProps({ accessible: true }).props.accessibilityLabel).toBe('Protein, 0 / 228 g');
  });
  test('the empty ring draws a start tick; a part-full ring does not need one', () => {
    const tick = render(<Ring value={0} max={10} startTick />);
    expect(tick.root.findAll((n) => n.type === 'Line').length).toBe(1);
    const part = render(<Ring value={3} max={10} />);
    expect(part.root.findAll((n) => n.type === 'Line').length).toBe(0);
  });
  test('a meal row shows each food and an action named for its meal', () => {
    const r = render(<MealRow title="Meal 1" detail="440 kcal" actionLabel="Add food" items={[{ name: 'Porridge oats', detail: '320 kcal' }]} />);
    expect(allText(r)).toContain('Porridge oats');
    expect(byRole(r, 'button')[0].props.accessibilityLabel).toBe('Add food, Meal 1');
  });
});

describe('long and look-alike names (S10, requirement 2)', () => {
  const A = 'Upper Body Strength A, long variant with extra volume for week three';
  const B = 'Upper Body Strength B, long variant with extra volume for week three';
  test('the clamped title stops at two lines and carries its full name for screen readers', () => {
    const r = render(<ClampedName name={A} siblings={[A, B]} />);
    const title = r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')[0];
    expect(title.props.numberOfLines).toBe(2);
    expect(title.props.accessibilityLabel).toBe(A);
  });
  test('look-alike names show what tells them apart, outside the clamped lines', () => {
    expect(distinguisher(A, [A, B])).toBe('A');
    expect(distinguisher(B, [A, B])).toBe('B');
    expect(allText(render(<ClampedName name={B} siblings={[A, B]} />))).toContain('Variant: B');
  });
  test('the long form of a short name pair is a look-alike; the short form, fully visible, is not', () => {
    const short = 'Upper Body Strength A';
    const long = 'Upper Body Strength B, long variant';
    expect(distinguisher(long, [short, long])).toBe('B, long variant');
    expect(distinguisher(short, [short, long])).toBeNull();
  });
  test('names from the app library that only share a first word get no variant line', () => {
    const pairs = [
      ['Upper Chest & Arms', 'Upper Back & Shoulders'],
      ['Full body', 'Full Body A'],
      ['Full Body: Bands', 'Full Body A'],
      ['Full Body: Bands', 'Full Body'],
    ];
    for (const [a, b] of pairs) {
      expect(distinguisher(a, [a, b])).toBeNull();
      expect(distinguisher(b, [a, b])).toBeNull();
      expect(allText(render(<ClampedName name={a} siblings={[a, b]} />))).not.toMatch(/Variant/);
    }
  });
  test('a long name with a long shared start but one differing word still gets the line', () => {
    const a = 'Men\'s Physique Off Season Hypertrophy Block 1';
    const b = 'Men\'s Physique Off Season Hypertrophy Block 2';
    expect(distinguisher(a, [a, b])).toBe('1');
  });
  test('an expandable name shows every line when tapped', () => {
    const r = render(<ClampedName name={A} expandable />);
    const title = () => r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')[0];
    expect(title().props.numberOfLines).toBe(2);
    act(() => byRole(r, 'button')[0].props.onPress());
    expect(title().props.numberOfLines).toBeUndefined();
  });
});

describe('buttons, switch, header and states', () => {
  test('buttons name themselves and report presses', () => {
    const onPress = jest.fn();
    const r = render(<><PrimaryButton label="Log food" icon="plus" onPress={onPress} /><SecondaryButton label="Scan" icon="scan" /></>);
    const [p, s] = byRole(r, 'button');
    expect(p.props.accessibilityLabel).toBe('Log food');
    expect(s.props.accessibilityLabel).toBe('Scan');
    act(() => p.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  test('the Community switch marks the selected segment and names a segment with something new', () => {
    const r = render(<SegmentedSwitch options={['Feed', 'People', 'Groups', 'You']} value="Groups" onChange={() => {}} dots={{ You: true }} />);
    const tabs = byRole(r, 'tab');
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(['Feed', 'People', 'Groups', 'You, something new']);
    expect(tabs.filter((t) => t.props.accessibilityState.selected).length).toBe(1);
  });
  test('the header title is a heading', () => {
    const r = render(<ScreenHeader title="Nutrition" />);
    expect(byRole(r, 'header').length).toBe(1);
  });
  test('loading is announced once as "Loading"; the offline line is a polite live region', () => {
    expect(render(<SkeletonPage />).root.findAll((n) => n.props.accessibilityLabel === 'Loading').length).toBeGreaterThan(0);
    const o = render(<OfflineNotice>Offline. Changes are saved on this phone.</OfflineNotice>);
    expect(o.root.findAll((n) => n.props.accessibilityLiveRegion === 'polite').length).toBeGreaterThan(0);
  });
});

describe('S2 rows at large text', () => {
  const { Dimensions } = require('react-native');
  const withScale = (fontScale, fn) => {
    const orig = Dimensions.get;
    Dimensions.get = (k) => ({ ...orig(k), fontScale });
    try { return fn(); } finally { Dimensions.get = orig; }
  };
  test('the trailing action sits beside the label normally and under it at 1.3x and over', () => {
    const { RowLink, TextAction } = require('../kit');
    const row = () => render(<RowLink label="Morning weight" detail="Not logged today" trailing={<TextAction label="Log weight" />} />);
    const place = (r) => {
      const copy = r.root.findAll((n) => n.props && n.props.style && [].concat(n.props.style).flat(3).some((st) => st && st.flex === 1 && st.minWidth === 0))[0];
      return copy ? copy.findAll((n) => n.props && n.props.accessibilityLabel === 'Log weight').length > 0 : null;
    };
    expect(withScale(1, () => place(row()))).toBe(false);
    expect(withScale(2, () => place(row()))).toBe(true);
  });
  test('a meal row keeps the whole food name at 1.3x and over: no two-line cut, the figures drop under it', () => {
    const { MealRow } = require('../kit');
    const row = () => render(<MealRow title="Meal 2" detail="551 kcal" actionLabel="Add food" items={[{ name: 'Chicken breast fillet (cooked)', detail: '160 g · 264 kcal' }]} />);
    const nameProps = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && [].concat(n.props.children).join('') === 'Chicken breast fillet (cooked)')[0].props;
    expect(withScale(1, () => nameProps(row()).numberOfLines)).toBe(2);
    expect(withScale(2, () => nameProps(row()).numberOfLines)).toBeUndefined();
  });
});

describe('S13 weights follow the unit setting', () => {
  test('a load shows in kg or lb, never mixed', () => {
    expect(formatLoad(82.5, 'kg')).toBe('82.5 kg');
    expect(formatLoad(82.5, 'lbs')).toBe('182 lb');
    expect(formatLoad(null)).toBe('');
    expect(formatCount(17192)).toBe('17,192');
  });
});
