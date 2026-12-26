/**
 * NutritionSummary (LOC-742 Step 7), the Diary's approved day panel, rendered
 * against the real component. RE-POINTED (founder ruling, 26 Dec 2026): the
 * panel has no short or opened form; with targets it is one card of two pages,
 * the same on an empty day. Pins:
 *  - page one: three rings (Eaten, Target, Remaining or Over), figure and unit
 *    inside each; page two: Calories, Protein, Carbs and Fat, each with eaten
 *    of target, what is remaining and a bar;
 *  - the two arrow controls, and no "Show less", "By meal", Fibre or split line;
 *  - the remaining figures are the one subtraction (target less eaten) in
 *    plain neutral words, and a kilojoule setting is honoured;
 *  - presentation only: nothing here reads the wellbeing, flag or engine
 *    state; the Diary decides the wider-chain withhold and passes `withheld`
 *    (F-257, D235; pinned in NutritionSummary.withheld.f257.test.js).
 */
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const NutritionSummary = require('../NutritionSummary').default;
const { macroRemainingText, kcalRemaining, fibreFigures, proteinPerKgToday, macroSplit } = require('../NutritionSummary');
const useAppStore = require('../../../store/useAppStore').default;
const { Ring } = require('../../Indicators');
const { redesignTokens } = require('../../../styles/theme');

const Marker = () => null;
const TARGETS = { targetKcal: 2600, proteinG: 180, carbsG: 300, fatG: 80, fibreG: 30, proteinGPerKg: 2 };
const LOGGED = { kcal_total: 1200, protein_g: 80, carbs_g: 120, fat_g: 30 };

function render(props, fontScale = 1) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
  let r;
  try { act(() => { r = create(<NutritionSummary targets={TARGETS} {...props} />); }); } finally { Dimensions.get = orig; }
  return r;
}
const text = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join(' | ').replace(/\u00a0/g, ' ');
const byId = (r, id) => r.root.findAll((n) => n.props.testID === id);
const cellLabels = (r) => r.root.findAll((n) => typeof n.type === 'string' && /^(Protein|Carbs|Fat), /.test(n.props.accessibilityLabel || '')).map((n) => n.props.accessibilityLabel);

// The words drawn inside one part of the card (a page, a ring figure).
const textIn = (r, id) => text({ root: r.root.find((n) => n.props.testID === id && typeof n.type === 'string') });
const words = (r, id) => textIn(r, id).split(' | ');
const heroText = (r) => [].concat(r.root.find((n) => n.props.testID === 'summary-hero' && typeof n.type === 'string').props.children).join('');
const spoken = (r) => r.root.find((n) => n.props.testID === 'summary-pages' && typeof n.type === 'string').props.accessibilityLabel;
const turn = (r, to) => act(() => { r.root.find((n) => n.props.testID === `summary-page-${to}` && typeof n.props.onPress === 'function').props.onPress(); });

beforeEach(() => { useAppStore.setState({ accessibility: { energyUnit: 'kcal' }, userProfile: null }); });

// RE-POINTED (founder ruling, 26 Dec 2026): the compact cells and the opened panel are now two pages of one card.
describe('the two-page card, once anything is logged', () => {
  test('all four remaining figures are numbers, each row labelled, with eaten of target and a bar', () => {
    const r = render({ rollup: LOGGED });
    expect(byId(r, 'nutrition-summary-compact').length).toBeGreaterThan(0);
    expect(byId(r, 'nutrition-summary-full')).toHaveLength(0);
    expect(heroText(r)).toBe('1,400');
    expect(words(r, 'summary-page-targets')).toEqual(expect.arrayContaining([
      'Targets', 'Remaining', '  1,200 / 2,600 kcal', '1,400 kcal', '  80 / 180 g', '100 g', '  120 / 300 g', '180 g', '  30 / 80 g', '50 g',
    ]));
    const t = textIn(r, 'summary-page-targets');
    ['Calories', 'Protein', 'Carbs', 'Fat'].forEach((name) => expect(t).toContain(name));
    const styleOf = (n) => [].concat(n.props.style).filter(Boolean).reduce((a, x) => ({ ...a, ...x }), {});
    // A bar's fill: full height, part width.
    const bars = r.root.findAll((n) => n.type === 'View' && styleOf(n).height === '100%');
    expect(bars.map((b) => styleOf(b).backgroundColor)).toEqual([
      redesignTokens.color.amberGraphic, redesignTokens.color.proteinGraphic, redesignTokens.color.carbGraphic, redesignTokens.color.fatGraphic,
    ]);
  });

  test('page one is three rings, the Eaten ring drawn in the three macro colours by their share of the energy', () => {
    const r = render({ rollup: LOGGED });
    expect(words(r, 'summary-page-energy')).toEqual([
      'Energy summary', 'Target', '1,200', 'kcal', 'Eaten', '2,600', 'kcal', 'Target', '1,400', 'kcal', 'Remaining',
    ]);
    const rings = r.root.findAllByType(Ring);
    expect(rings).toHaveLength(3);
    const total = 80 * 4 + 120 * 4 + 30 * 9;
    expect(rings[0].props.segments).toEqual([
      { color: redesignTokens.color.proteinGraphic, share: (80 * 4) / total },
      { color: redesignTokens.color.carbGraphic, share: (120 * 4) / total },
      { color: redesignTokens.color.fatGraphic, share: (30 * 9) / total },
    ]);
  });

  test('no button opens or shortens the card; the arrows turn the page and the spoken summary follows', () => {
    const r = render({ rollup: LOGGED, onTargetPress: () => {} });
    expect(r.root.findAll((n) => n.props.accessibilityHint === 'Opens the full summary')).toHaveLength(0);
    expect(text(r)).not.toMatch(/Show less|By meal|Breakdown/);
    expect(byId(r, 'summary-page-back').length).toBeGreaterThan(0);
    expect(byId(r, 'summary-page-next').length).toBeGreaterThan(0);
    expect(spoken(r)).toMatch(/Daily nutrition\. .*1,400 calories remaining\. Protein 100 g to go\. Carbs 180 g to go\. Fat 50 g to go/);
    turn(r, 'next');
    expect(spoken(r)).toContain('80 g of 180 g');
    turn(r, 'back');
    expect(spoken(r)).toContain('Protein 100 g to go');
  });

  test('at 2x text every figure is still drawn', () => {
    const r = render({ rollup: LOGGED }, 2);
    expect(byId(r, 'summary-macros-cells')).toHaveLength(0);
    expect(words(r, 'summary-page-targets')).toEqual(expect.arrayContaining(['100 g', '180 g', '50 g']));
  });
});

describe('the empty day', () => {
  // RE-POINTED (founder ruling, 26 Dec 2026): an empty day is the same two-page card: no start tick, no "Nothing logged yet".
  test('the same card, nothing eaten and the whole target remaining', () => {
    const r = render({ rollup: null });
    expect(byId(r, 'nutrition-summary-compact').length).toBeGreaterThan(0);
    expect(byId(r, 'nutrition-summary-full')).toHaveLength(0);
    expect(text(r)).not.toContain('Nothing logged yet');
    expect(r.root.findAll((n) => n.type === 'Line')).toHaveLength(0);
    expect(heroText(r)).toBe('2,600');
    expect(words(r, 'summary-page-targets')).toEqual(expect.arrayContaining(['  0 / 180 g', '180 g']));
  });
});

// Review round 1 (LOC-865 piece 8): on the empty day the hero read "2,600 kcal" with "left" alone on the line
// below. As the approved Diary draws it, the big figure is the number, and its unit travels beneath.
describe('the empty day hero: the number, then its unit and the word', () => {
  // RE-POINTED (founder ruling, 26 Dec 2026): the number, the unit and "Remaining" are three lines of the ring.
  test('the figure is the number alone, then "kcal", then "Remaining"', () => {
    const r = render({ rollup: null });
    expect(text(r)).toContain('2,600 | kcal | Remaining');
    expect(text(r)).not.toMatch(/\bleft\b/);
  });

  test('kcalRemaining still hands the compact card its joined figure and the spoken sentence', () => {
    const k = kcalRemaining(1200, 2600);
    expect(k.figure).toBe('1,400 kcal');
    expect(k.value).toBe('1,400');
    expect(k.unit).toBe('kcal');
    expect(k.word).toBe('remaining');
  });
});

// LOC-1018 (N6): the approved frame bolds only the figure and sets the unit in a regular label.
describe('the hero bolds the figure only, the unit is regular (N6)', () => {
  const styleOf = (n) => Object.assign({}, ...[].concat(n.props.style).flat(Infinity).filter(Boolean));
  const inPage = (r) => r.root.find((n) => n.props.testID === 'summary-page-energy' && typeof n.type === 'string')
    .findAll((n) => n.type === 'Text');

  // RE-POINTED (founder ruling, 26 Dec 2026): the hero is the figure inside the Remaining ring.
  test('the number is bold and alone; the unit is a separate regular, muted label', () => {
    const r = render({ rollup: LOGGED });
    const figure = inPage(r).find((n) => n.props.testID === 'summary-hero');
    expect([].concat(figure.props.children).join('')).toBe('1,400');
    const unit = inPage(r).filter((n) => [].concat(n.props.children).join('') === 'kcal')[2];
    expect(styleOf(figure).fontFamily).toMatch(/SemiBold/);
    expect(styleOf(unit).fontFamily).not.toMatch(/SemiBold|Bold/);
  });
});

describe('the figures', () => {
  test('macroRemainingText: left, exactly on target, and over', () => {
    expect(macroRemainingText(80, 180)).toBe('100 g to go');
    expect(macroRemainingText(180, 180)).toBe('0 g to go');
    expect(macroRemainingText(190, 180)).toBe('10 g over');
    expect(macroRemainingText(0, 1500)).toBe('1,500 g to go');
  });

  test('kcalRemaining: the amount left, or the amount over, in the same plain words', () => {
    expect(kcalRemaining(1200, 2600)).toMatchObject({ over: false, figure: '1,400 kcal', word: 'remaining' });
    expect(kcalRemaining(2700, 2600)).toMatchObject({ over: true, figure: '100 kcal', word: 'over' });
  });

  test('a kilojoule setting is honoured', () => {
    useAppStore.setState({ accessibility: { energyUnit: 'kj' } });
    const r = render({ rollup: LOGGED });
    // RE-POINTED (founder ruling, 26 Dec 2026): the figure sits in the Remaining ring, and the row reads "Energy".
    expect(heroText(r)).toBe('5,858');
    expect(text(r)).toContain('5,858 | kJ | Remaining');
    expect(textIn(r, 'summary-page-targets')).toContain('Energy');
    expect(textIn(r, 'summary-page-targets')).not.toContain('Calories');
  });

  // RE-POINTED (founder ruling, 26 Dec 2026): the card with targets draws no "Nutrition targets" button (the Diary has its
  // own row); the footer is still passed through, and the hidden-numbers form keeps the door.
  test('the footer chip is passed through; only the hidden-numbers form draws the targets door', () => {
    const onTargetPress = jest.fn();
    const r = render({ rollup: null, onTargetPress, footer: <Marker /> });
    expect(r.root.findAllByType(Marker)).toHaveLength(1);
    expect(r.root.findAll((n) => n.props.title === 'Nutrition targets')).toHaveLength(0);
    useAppStore.setState({ userProfile: { hideNumbers: true } });
    const hidden = render({ rollup: null, onTargetPress });
    const door = hidden.root.findAll((n) => n.props.title === 'Nutrition targets' && typeof n.props.onPress === 'function')[0];
    act(() => { door.props.onPress(); });
    expect(onTargetPress).toHaveBeenCalledTimes(1);
  });
});

// RE-POINTED (founder ruling, 26 Dec 2026): Fibre, the protein g/kg line and the percentage split left the card with the
// opened panel; planned food is one kcal line on page two, and each macro's planned grams are still spoken.
describe('what the card keeps and what it no longer draws', () => {
  const FULL = { ...LOGGED, fibre_g: 12 };

  test('no Fibre, no g/kg line, no percentage split', () => {
    const r = render({ rollup: FULL });
    expect(text(r)).not.toMatch(/Fibre|g\/kg|% protein|of calories/);
    expect(byId(r, 'summary-protein-per-kg')).toHaveLength(0);
    expect(byId(r, 'summary-macro-split')).toHaveLength(0);
  });

  test('planned kcal is drawn and spoken, and planned grams are spoken with each macro', () => {
    const r = render({ rollup: LOGGED, planned: { kcal: 300, protein_g: 20, carbs_g: 30, fat_g: 5 } });
    expect(textIn(r, 'summary-page-targets')).toContain('+300 kcal planned');
    // Each clause ends in a full stop, so a screen reader pauses before "300".
    expect(spoken(r)).toMatch(/Fat 50 g to go\. 300 calories planned but not yet confirmed eaten\./);
    turn(r, 'next');
    expect(spoken(r).replace(/\u00a0/g, ' ')).toMatch(/\+20 g planned.*\+30 g planned.*\+5 g planned/);
    expect(spoken(render({ rollup: LOGGED }))).not.toMatch(/planned/);
  });

  test('fibreFigures: "to go" while under, never "over", and a bar-less figure with no target', () => {
    expect(fibreFigures(12, 30).figures).toBe('12 g of 30 g · 18 g to go');
    expect(fibreFigures(35, 30).figures).toBe('35 g of 30 g');
    expect(fibreFigures(35, 30).figures).not.toMatch(/over/);
    expect(fibreFigures(8, null)).toEqual({ figures: '8 g', value: 8, max: 0 });
    expect(fibreFigures(0, null)).toBeNull();
    expect(fibreFigures(undefined, 25).figures).toBe('0 g of 25 g · 25 g to go');
  });

  test('proteinPerKgToday and macroSplit follow MacroRings', () => {
    expect(proteinPerKgToday(80, 180, 2)).toBe(0.9);
    expect(proteinPerKgToday(80, 180, undefined)).toBeNull();
    expect(macroSplit({ protein: 0, carbs: 0, fat: 0 })).toBeNull();
    expect(macroSplit({ protein: 25, carbs: 25, fat: 0 })).toEqual({ p: 50, c: 50, f: 0 });
  });
});

describe('LOC-1119 (D2, D8): the totals form with no target, and the approved sub line', () => {
  test('no targets: the ring has nothing to fill, the figure is what was eaten, the macros are plain totals, nothing "to go"', () => {
    const r = render({ rollup: LOGGED, targets: null });
    expect(byId(r, 'nutrition-summary-totals').length).toBeGreaterThan(0);
    expect(byId(r, 'nutrition-summary-compact')).toHaveLength(0);
    expect(byId(r, 'summary-hero').map((n) => n.props.accessibilityLabel).find(Boolean)).toBe('1,200');
    const t = text(r);
    expect(t).toContain('kcal eaten');
    expect(t).toContain('Protein');
    expect(t).toContain('80 g');
    expect(t).not.toMatch(/to go|remaining|over/);
    expect(cellLabels(r)).toEqual(['Protein, 80 g', 'Carbs, 120 g', 'Fat, 30 g']);
  });

  test('no targets and nothing logged: the start tick and "nothing logged yet", zero totals', () => {
    const r = render({ rollup: null, targets: null });
    expect(byId(r, 'nutrition-summary-totals').length).toBeGreaterThan(0);
    expect(text(r)).toContain('nothing logged yet');
    expect(cellLabels(r)).toEqual(['Protein, 0 g', 'Carbs, 0 g', 'Fat, 0 g']);
  });

  // RE-POINTED (founder ruling, 26 Dec 2026): eaten of target is the Calories row of page two, with no press needed.
  test('the Calories row reads eaten / target kcal', () => {
    const r = render({ rollup: LOGGED });
    expect(textIn(r, 'summary-page-targets')).toContain('1,200 / 2,600 kcal');
    turn(r, 'next');
    expect(spoken(r)).toContain('1,200 of 2,600 kcal');
  });
});

// Lane F4-1c (2026-12-20): a person's own targets set calories and protein only. Carbs and fat show what was eaten and
// nothing to aim at: never "of 0 g", never "over".
describe('a macro with no target shows intake only', () => {
  const OWN = { targetKcal: 2200, proteinG: 150, carbsG: null, fatG: null };
  // RE-POINTED (founder ruling, 26 Dec 2026): page two rows; a macro with no target has no "/ target", figure or bar.
  test('protein counts down, carbs and fat read what was eaten', () => {
    const r = render({ targets: OWN, rollup: LOGGED });
    const w = words(r, 'summary-page-targets');
    expect(w).toEqual(expect.arrayContaining(['  80 / 150 g', '70 g', '  120 g', '  30 g']));
    expect(text(r)).not.toMatch(/g over|of 0 g|\/ 0 g/);
    expect(spoken(r)).toContain('Protein 70 g to go. Carbs 120 g. Fat 30 g.');
  });
  test('on an empty day: no "0 / 0 g" for the macros without a target', () => {
    const r = render({ targets: OWN, rollup: null });
    const t = text(r);
    expect(t).toContain('0 / 150 g');
    expect(t).not.toMatch(/of 0 g|\/ 0 g/);
  });
});

// D252 (2026-12-23): the day's own name is the reason today's figure differs
// from yesterday's, so the form the Diary actually draws once food is logged
// (the compact one) must show and speak it, not only the opened panel.
describe('the day\'s name on the compact form', () => {
  const LOGGED = { kcal: 900, protein_g: 60, carbs_g: 100, fat_g: 30, fibre_g: 8 };
  it('draws and speaks "Training day" above the figure', () => {
    const r = render({ rollup: LOGGED, dayTypeLabel: 'Training day' });
    expect(byId(r, 'nutrition-summary-compact').length).toBeGreaterThan(0);
    expect(text(r)).toContain('Training day');
    const speak = r.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && /Daily nutrition/.test(n.props.accessibilityLabel))[0].props.accessibilityLabel;
    expect(speak.startsWith('Training day. Daily nutrition.')).toBe(true);
    act(() => r.unmount());
  });
  it('draws nothing extra on an ordinary day', () => {
    const r = render({ rollup: LOGGED, dayTypeLabel: null });
    expect(byId(r, 'summary-day-type')).toHaveLength(0);
    const speak = r.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && /Daily nutrition/.test(n.props.accessibilityLabel))[0].props.accessibilityLabel;
    expect(speak.startsWith('Daily nutrition.')).toBe(true);
    act(() => r.unmount());
  });
});

// Founder ruling 2026-12-25: calories-only tracker food has unknown macros, not none.
describe('calories-only tracker food', () => {
  const note = 'Plus food from Cronometer with no macros';
  const synced = { ...LOGGED, calories_only_ref: 'quick:sync:cronometer' };

  test('nothing but calories: no 0 g and no "left" for a macro, one note', () => {
    const only = { kcal_total: 900, protein_g: 0, carbs_g: 0, fat_g: 0, fibre_g: 0, calories_only_ref: 'quick:sync:cronometer' };
    for (const targets of [TARGETS, null]) {
      const shown = text(render({ rollup: only, targets }));
      expect(shown).toContain('Protein, carbs and fat not sent by Cronometer');
      expect(shown).toContain('Not sent');
      expect(shown).not.toMatch(/\b0\s?g\b|180\s?g|to go/);
    }
  });

  // RE-POINTED (founder ruling, 26 Dec 2026): one card, so the note is under its two pages and in both spoken summaries.
  test('the card keeps its figures, adds the note and speaks it', () => {
    const r = render({ rollup: synced, targets: TARGETS });
    expect(words(r, 'summary-page-targets')).toContain('100 g');
    expect(text(r)).toContain(note);
    expect(spoken(r)).toContain(`${note}.`);
    turn(r, 'next');
    expect(spoken(r)).toContain(`${note}.`);
  });

  test('the totals form carries it too', () => {
    expect(text(render({ rollup: synced, targets: null }))).toContain(note);
  });

  test('no note for food with macros, or under the withhold', () => {
    expect(text(render({ rollup: LOGGED, targets: TARGETS }))).not.toContain('not sent');
    expect(text(render({ rollup: synced, targets: TARGETS, withheld: true }))).not.toContain('not sent');
  });
});
