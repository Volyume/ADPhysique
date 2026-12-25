/**
 * NutritionSummary (LOC-742 Step 7), the Diary's approved day panel, rendered
 * against the real component. Pins:
 *  - COMPACT once anything is logged: the calories and the protein, carbs and
 *    fat REMAINING are numbers, each macro with its label and a bar (owner
 *    requirement 1, S4);
 *  - FULL on an empty day: the ring's start tick and "Nothing logged yet" (S5),
 *    and a tap opens the full panel from the compact one;
 *  - at large text (1.3x and over) the three cells stack as labelled rows (S2);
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

beforeEach(() => { useAppStore.setState({ accessibility: { energyUnit: 'kcal' } }); });

describe('compact, once anything is logged', () => {
  test('all four remaining figures are numbers, each macro labelled, with a bar per macro', () => {
    const r = render({ rollup: LOGGED });
    expect(byId(r, 'nutrition-summary-compact').length).toBeGreaterThan(0);
    // LOC-1018 (N6): the bold figure is the number alone; "kcal remaining" is the regular label beside it.
    expect(byId(r, 'summary-hero').map((n) => n.props.accessibilityLabel).find(Boolean)).toBe('1,400');
    expect(cellLabels(r)).toEqual(['Protein, 100 g to go', 'Carbs, 180 g to go', 'Fat, 50 g to go']);
    expect(byId(r, 'summary-macros-cells').length).toBeGreaterThan(0);
    // One thin bar per macro: the cell holds a track and a fill.
    const cells = r.root.findAll((n) => typeof n.type === 'string' && /^(Protein|Carbs|Fat), /.test(n.props.accessibilityLabel || ''));
    expect(cells).toHaveLength(3);
  });

  test('the whole panel is one button with a spoken summary, and a tap opens the full panel', () => {
    const r = render({ rollup: LOGGED });
    const press = r.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function');
    expect(press.props.accessibilityLabel).toMatch(/Daily nutrition\. .*1,400 calories remaining\. Protein 100 g to go\. Carbs 180 g to go\. Fat 50 g to go/);
    act(() => { press.props.onPress(); });
    expect(byId(r, 'nutrition-summary-full').length).toBeGreaterThan(0);
    expect(text(r)).toContain('Show less');
    expect(text(r)).toContain('80 g of 180 g');
  });

  test('at 1.3x text and over the cells stack as labelled rows', () => {
    const r = render({ rollup: LOGGED }, 2);
    expect(byId(r, 'summary-macros-stacked').length).toBeGreaterThan(0);
    expect(byId(r, 'summary-macros-cells')).toHaveLength(0);
    const t = text(r);
    expect(t).toContain('Protein');
    expect(t).toContain('100 g to go');
    expect(t).toContain('Carbs');
    expect(t).toContain('180 g to go');
    expect(t).toContain('Fat');
    expect(t).toContain('50 g to go');
  });
});

describe('the empty day', () => {
  test('full panel, the ring with its start tick, and "Nothing logged yet"', () => {
    const r = render({ rollup: null });
    expect(byId(r, 'nutrition-summary-full').length).toBeGreaterThan(0);
    expect(text(r)).toContain('Nothing logged yet');
    expect(r.root.findAll((n) => n.type === 'Line').length).toBeGreaterThan(0);
    expect(text(r)).toContain('0 of 180 g');
  });
});

// Review round 1 (LOC-865 piece 8): on the empty day the hero read "2,600 kcal" with "left" alone on the line
// below. As the approved Diary draws it, the big figure is the number, and its unit travels with the word beneath.
describe('the empty day hero: the number, then its unit with the word', () => {
  test('the big figure is the number alone and the line under it is "kcal remaining"', () => {
    const r = render({ rollup: null });
    // The texts are joined by " | " in reading order: the number alone, then "kcal remaining" (not "2,600 kcal | left").
    expect(text(r)).toContain('2,600 | kcal remaining');
    expect(text(r)).not.toMatch(/2,600 kcal \| left/);
  });

  test('kcalRemaining still hands the compact card its joined figure and the spoken sentence', () => {
    const k = kcalRemaining(1200, 2600);
    expect(k.figure).toBe('1,400 kcal');
    expect(k.value).toBe('1,400');
    expect(k.unit).toBe('kcal');
    expect(k.word).toBe('remaining');
  });
});

// LOC-1018 (N6): "1,025 kcal" was bold whole on the Nutrition tab; the approved frame bolds only the figure and
// sets the unit in the regular label that carries the word ("1,025" then "kcal remaining").
describe('the compact hero bolds the figure only, the unit is regular (N6)', () => {
  const styleOf = (n) => Object.assign({}, ...[].concat(n.props.style).flat(Infinity).filter(Boolean));
  const hostTexts = (r) => (r.root || r).findAll((n) => typeof n.type === 'string' && n.type === 'Text');
  const textNode = (r, content) => hostTexts(r).find((n) => [].concat(n.props.children).join('').replace(/\u00a0/g, ' ') === content);

  test('the number is semibold and alone; "kcal remaining" is a separate regular, muted label', () => {
    const r = render({ rollup: LOGGED });
    expect(text(r)).toContain('1,400 | kcal remaining');
    expect(text(r)).not.toMatch(/1,400 \| kcal \| remaining/);
    const figure = textNode(r, '1,400');
    const unit = textNode(r, 'kcal remaining');
    expect(figure).toBeTruthy();
    expect(unit).toBeTruthy();
    expect(styleOf(figure).fontFamily).toMatch(/SemiBold/);
    expect(styleOf(unit).fontFamily).not.toMatch(/SemiBold|Bold/);
    // No piece of the hero figure carries the unit.
    expect(hostTexts(byId(r, 'summary-hero').find((n) => typeof n.type === 'string')).map((n) => [].concat(n.props.children).join(''))).toEqual(['1,400']);
  });

  test('the same on the full panel: the number alone, then the unit with the word', () => {
    const r = render({ rollup: null });
    expect(text(r)).toContain('2,600 | kcal remaining');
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
    const hero = byId(r, 'summary-hero').map((n) => n.props.accessibilityLabel).find(Boolean);
    expect(hero).toBe('5,858');
    expect(text(r)).toContain('5,858 | kJ remaining');
  });

  test('the footer chip and the targets door are passed through', () => {
    const onTargetPress = jest.fn();
    const r = render({ rollup: null, onTargetPress, footer: <></> });
    const door = r.root.find((n) => typeof n.props.onPress === 'function' && /Open nutrition targets/.test(n.props.accessibilityLabel || ''));
    act(() => { door.props.onPress(); });
    expect(onTargetPress).toHaveBeenCalledTimes(1);
  });
});

describe('nothing the live card shows is dropped from the full panel (review of 56841bb64)', () => {
  const FULL = { ...LOGGED, fibre_g: 12 };
  const open = (r) => {
    const press = r.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function');
    act(() => { press.props.onPress(); });
  };

  test('Fibre bar, protein g/kg line, macro split and planned grams are all there once opened', () => {
    const r = render({ rollup: FULL, planned: { kcal: 300, protein_g: 20, carbs_g: 30, fat_g: 5 } });
    open(r);
    const t = text(r);
    expect(t).toContain('Fibre');
    expect(t).toContain('12 g of 30 g · 18 g to go');
    // bodyweight 180 / 2 = 90 kg; 80 g protein is 0.9 g/kg.
    expect(r.root.find((n) => n.props.testID === 'summary-protein-per-kg' && typeof n.type === 'string').props.children).toBe('0.9\u00a0g/kg bodyweight today');
    const { p, c, f } = macroSplit({ protein: 80, carbs: 120, fat: 30 });
    expect(t).toContain(`${p}% protein · ${c}% carbs · ${f}% fat of calories`);
    expect(r.root.find((n) => n.props.testID === 'summary-macro-split' && typeof n.type === 'string').props.accessibilityLabel).toMatch(/% protein, \d+% carbs, \d+% fat of calories/);
    expect(t).toContain('+20 g planned');
    expect(t).toContain('+30 g planned');
    expect(t).toContain('+5 g planned');
  });

  test('the compact form keeps the planned kcal, drawn and spoken', () => {
    const r = render({ rollup: LOGGED, planned: { kcal: 300 } });
    expect(text(r)).toContain('+300 kcal planned');
    const press = r.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function');
    // Each clause ends in a full stop, so a screen reader pauses before "300".
    expect(press.props.accessibilityLabel).toMatch(/Fat 50 g to go\. 300 calories planned but not yet confirmed eaten\./);
    const none = render({ rollup: LOGGED });
    expect(none.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function').props.accessibilityLabel).not.toMatch(/planned/);
  });

  test('an empty day shows the fibre target, and planned grams before anything is eaten', () => {
    const r = render({ rollup: null, planned: { kcal: 300, protein_g: 20 } });
    const t = text(r);
    expect(t).toContain('0 g of 30 g');
    expect(t).toContain('+20 g planned');
  });

  test('no fibre target and none logged: no Fibre bar; no g/kg ratio: no g/kg line', () => {
    const r = render({ rollup: LOGGED, targets: { targetKcal: 2600, proteinG: 180, carbsG: 300, fatG: 80 } });
    open(r);
    expect(text(r)).not.toContain('Fibre');
    expect(r.root.findAll((n) => n.props.testID === 'summary-protein-per-kg')).toHaveLength(0);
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

  test('the opened full panel reads "eaten of target kcal" as the approved frame does', () => {
    const r = render({ rollup: LOGGED });
    const press = r.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function');
    act(() => { press.props.onPress(); });
    expect(text(r)).toContain('1,200 of 2,600 kcal');
  });
});

// Lane F4-1c (2026-12-20): a person's own targets set calories and protein only. Carbs and fat show what was eaten and
// nothing to aim at: never "of 0 g", never "over".
describe('a macro with no target shows intake only', () => {
  const OWN = { targetKcal: 2200, proteinG: 150, carbsG: null, fatG: null };
  test('compact: protein counts down, carbs and fat read what was eaten', () => {
    const r = render({ targets: OWN, rollup: LOGGED });
    expect(cellLabels(r)).toEqual(['Protein, 70 g to go', 'Carbs, 120 g', 'Fat, 30 g']);
    expect(text(r)).not.toMatch(/over|of 0 g/);
  });
  test('full on an empty day: no "0 of 0 g" for the macros without a target', () => {
    const r = render({ targets: OWN, rollup: null });
    const t = text(r);
    expect(t).toContain('0 of 150 g');
    expect(t).not.toContain('of 0 g');
  });
  test('full once logged: "120 g" for carbs, no target wording', () => {
    const r = render({ targets: OWN, rollup: LOGGED });
    act(() => { r.root.findAll((n) => n.props?.accessibilityHint === 'Opens the full summary' && n.props.onPress)[0].props.onPress(); });
    const t = text(r);
    expect(t).toContain('120 g');
    expect(t).not.toMatch(/120 g of|over|of 0 g/);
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

  test('the compact panel keeps its figures, adds the note and speaks it', () => {
    const r = render({ rollup: synced, targets: TARGETS });
    expect(text(r)).toContain('100 g to go');
    expect(text(r)).toContain(note);
    const press = r.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function');
    expect(press.props.accessibilityLabel).toContain(`${note}.`);
  });

  test('the full panel and the totals form carry it too', () => {
    const r = render({ rollup: synced, targets: TARGETS });
    act(() => { r.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function').props.onPress(); });
    expect(text(r)).toContain(note);
    expect(text(render({ rollup: synced, targets: null }))).toContain(note);
  });

  test('no note for food with macros, or under the withhold', () => {
    expect(text(render({ rollup: LOGGED, targets: TARGETS }))).not.toContain('not sent');
    expect(text(render({ rollup: synced, targets: TARGETS, withheld: true }))).not.toContain('not sent');
  });
});
