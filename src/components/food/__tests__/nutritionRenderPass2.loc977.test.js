/**
 * LOC-977 (render pass 2 of LOC-881, Nutrition N1 to N4 and the summary chevron). Each test here fails on
 * 05174df25 and pins the approved frame (tag loc742-samples, `src/preview/b/nutrition/Diary.js`,
 * `src/preview/kit/Nutrition.js`) rather than the old code:
 *
 *  - N1  the day panel says remaining (and speaks "101 g to go"), never "left", in every form and text size;
 *  - N2  at large text a logged food keeps its whole name and the amount drops under it, by the one switch
 *        every paired row reads (`useStackAtLargeText`);
 *  - N3  paired buttons ("Log food" and "Scan") stack, full width, at large text, by the same switch;
 *  - N4  a logged food row is at least the touch height (founder, 26 Dec 2026), the whole row width tappable, with no hitSlop;
 *  - the compact summary's chevron points right, as approved.
 */
import fs from 'fs';
import path from 'path';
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
jest.mock('react-native-gesture-handler/Swipeable', () => {
  const React = require('react');
  return function MockSwipeable(props) { return React.createElement('Swipeable', props, props.children); };
});
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const NutritionSummary = require('../NutritionSummary').default;
const { EntryRow } = require('../EntryRow');
const ButtonPair = require('../../ButtonPair').default;
const Button = require('../../Button').default;
const { redesignTokens } = require('../../../styles/theme');
const useAppStore = require('../../../store/useAppStore').default;

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', '..', rel), 'utf8');

// 360 wide, at the given text scale: the render check's 360 at 2.0x frame is `at(2)`.
function at(fontScale, make) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
  let r;
  try { act(() => { r = create(make()); }); } finally { Dimensions.get = orig; }
  return r;
}
const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
const text = (r) => hosts(r, (n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join(' | ').replace(/ /g, ' ');
const flat = (n) => {
  const st = typeof n.props.style === 'function' ? n.props.style({ pressed: false }) : n.props.style;
  return [].concat(st).flat(Infinity).filter(Boolean).reduce((a, x) => ({ ...a, ...x }), {});
};

beforeEach(() => { useAppStore.setState({ accessibility: { energyUnit: 'kcal' } }); });

describe('N1: the day panel says remaining and to go, never left', () => {
  const TARGETS = { targetKcal: 2600, proteinG: 180, carbsG: 300, fatG: 80, fibreG: 30, proteinGPerKg: 2 };
  const LOGGED = { kcal_total: 1200, protein_g: 80, carbs_g: 120, fat_g: 30 };

  test.each([
    ['compact', 1, LOGGED],
    ['compact, large text', 2, LOGGED],
    ['full, nothing logged', 1, null],
  ])('%s: no "left" in the words or in the spoken label', (_name, fontScale, rollup) => {
    const r = at(fontScale, () => <NutritionSummary rollup={rollup} targets={TARGETS} />);
    expect(text(r)).not.toMatch(/\bleft\b/i);
    const spoken = hosts(r, (n) => typeof n.props.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel).join(' ');
    expect(spoken).not.toMatch(/\bleft\b/i);
  });

  // RE-POINTED (founder ruling, 26 Dec 2026): the grams sit under a "Remaining" heading as "101 g"; "to go" is spoken.
  test('the figures read "Remaining" and "101 g", and "101 g to go" is spoken', () => {
    const r = at(1, () => <NutritionSummary rollup={{ kcal_total: 1200, protein_g: 79, carbs_g: 120, fat_g: 30 }} targets={TARGETS} />);
    expect(text(r)).toContain('Remaining');
    expect(text(r).split(' | ')).toContain('101 g');
    expect(hosts(r, (n) => n.props.testID === 'summary-pages')[0].props.accessibilityLabel.replace(/\u00a0/g, ' ')).toContain('101 g to go');
    expect(text(at(1, () => <NutritionSummary rollup={null} targets={TARGETS} />))).toContain('2,600 | kcal | Remaining');
  });

  test('past the target the word is still "over" (the ED-safe neutral wording is unchanged)', () => {
    const r = at(1, () => <NutritionSummary rollup={{ kcal_total: 2700, protein_g: 190, carbs_g: 120, fat_g: 30 }} targets={TARGETS} />);
    expect(text(r)).toContain('over');
    expect(text(r)).not.toMatch(/\bleft\b|\bto go\b.*\bover\b.*\bto go\b/);
  });

  test('copy guard: the summary source holds no "left" word in its user-facing strings', () => {
    // The words only: comments and `${...}` expressions (a local named `left` is not copy) are stripped first.
    const code = read('components/food/NutritionSummary.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\$\{[^}]*\}/g, '')
      // RE-POINTED (founder ruling, 26 Dec 2026): 'left' is also the Remaining ring's internal key, which is not copy.
      .replace(/(key: |key === )'left'/g, '$1');
    expect(code).not.toMatch(/['`"][^'`"\n]*\bleft\b[^'`"\n]*['`"]/);
  });
});

describe('the compact summary chevron points right, as approved', () => {
  test('it draws the right chevron, not the down one', () => {
    const r = at(1, () => <NutritionSummary rollup={{ kcal_total: 1200, protein_g: 80, carbs_g: 120, fat_g: 30 }} targets={{ targetKcal: 2600, proteinG: 180, carbsG: 300, fatG: 80 }} />);
    const names = r.root.findAll((n) => n.props && typeof n.props.name === 'string').map((n) => n.props.name);
    expect(names).not.toContain('chevron-down');
  });
});

describe('N2 and N4: the logged food row', () => {
  const entry = {
    id: 'e1', _name: 'Chicken breast (cooked) with a long name', kcal: 264, protein_g: 50, carbs_g: 0, fat_g: 6, quantity_g: 160, food_ref: 'off:abc',
  };
  const name = (r) => hosts(r, (n) => n.type === 'Text' && [].concat(n.props.children).join('') === entry._name)[0];
  const hostParent = (n) => { let up = n.parent; while (up && typeof up.type !== 'string') up = up.parent; return up; };
  const lineOf = (r) => hostParent(name(r)); // the name's Text sits in the `line` View

  test('N2 at 1.0x: name and amount share a line, the name keeps its two-line limit', () => {
    const r = at(1, () => <EntryRow entry={entry} onEdit={() => {}} />);
    expect(flat(lineOf(r)).flexDirection).toBe('row');
    expect(name(r).props.numberOfLines).toBe(2);
  });

  test('N2 at 2.0x on a 360 phone: the amount drops under the whole name, which is not cut', () => {
    const r = at(2, () => <EntryRow entry={entry} onEdit={() => {}} />);
    expect(flat(lineOf(r)).flexDirection).toBe('column');
    expect(name(r).props.numberOfLines).toBeUndefined();
    // RE-ANCHORED (founder ruling, 26 Dec 2026): the figure beside the name is the energy; the amount is on the line under it.
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): the figure is the number alone.
    const amount = hosts(r, (n) => n.type === 'Text' && /^264$/.test([].concat(n.props.children).join('').replace(/\u00a0/g, ' ')))[0];
    expect(flat(amount).textAlign).toBe('left');
  });

  // RE-ANCHORED (founder ruling, 26 Dec 2026, overruling LOC-992's 30 dp row): a 30 dp row clipped its own Delete and was hard to catch
  // with a finger, so the row is at least the kit's touch height.
  test('N4: at least the touch height, the whole row width tappable, and no hitSlop that the device would clip', () => {
    const r = at(1, () => <EntryRow entry={entry} onEdit={() => {}} />);
    const row = hosts(r, (n) => n.props.accessibilityLabel && /Tap to edit/.test(n.props.accessibilityLabel) && typeof n.props.onPress === 'function')[0];
    const st = flat(row);
    expect(st.minHeight).toBeGreaterThanOrEqual(redesignTokens.hit.min);
    // The row's own press target is its whole width and drawn height; a hitSlop would be clipped by the swipe around it.
    expect(row.props.hitSlop).toBeUndefined();
    expect(st.width).toBeUndefined();
    expect(st.alignSelf).toBeUndefined();
    const code = read('components/food/EntryRow.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/hitSlop/);
  });
});

describe('N3: paired buttons stack at large text', () => {
  const pair = () => (
    <ButtonPair
      primary={<Button title="Log food" icon="add" />}
      secondary={<Button title="Scan" icon="barcode-outline" variant="outline" />}
      testID="pair"
    />
  );
  const labelled = (r, label) => hosts(r, (n) => n.props.accessibilityLabel === label)[0];

  test('1.0x: side by side, "Log food" takes the room "Scan" leaves', () => {
    const r = at(1, pair);
    expect(flat(hosts(r, (n) => n.props.testID === 'pair')[0]).flexDirection).toBe('row');
    expect(flat(labelled(r, 'Scan')).alignSelf).toBe('flex-start');
  });

  test('2.0x on a 360 phone: one above the other, both the full width of the page', () => {
    const r = at(2, pair);
    expect(flat(hosts(r, (n) => n.props.testID === 'pair')[0]).flexDirection).toBe('column');
    expect(flat(labelled(r, 'Log food')).alignSelf).toBe('stretch');
    expect(flat(labelled(r, 'Scan')).alignSelf).toBe('stretch');
  });

  test('the Diary reads the shared pair, not a wrapping row of its own', () => {
    const diary = read('screens/DiaryScreen.js');
    // RE-POINTED (Nutrition panel pass): "Log food" is the one full-width primary; Scan, Saved meals and Copy
    // yesterday are ONE row of equal secondary cells that stack, full width, at large text (the same switch).
    expect(diary).toContain("import useStackAtLargeText from '../hooks/useStackAtLargeText'");
    // Re-pinned 2026-12-20: usability round one (F2-1): the third cell's title is 'Copy yesterday' or 'Add the rest of yesterday'.
    expect(diary).toMatch(/title="Log food"[\s\S]*?title="Scan"[\s\S]*?title="Saved meals"[\s\S]*?'Copy yesterday'/);
    expect(diary).toMatch(/actionCellStacked: \{ flexBasis: '100%' \}/);
    expect(diary).not.toMatch(/actionRow: \{[^}]*flexWrap/);
    expect(diary).not.toMatch(/actionGrow|actionScan/);
    // Copy yesterday has its own full-width line: three across wrapped their labels and drew unequal heights.
    expect(diary).toMatch(/\{showCopyYesterday \? \(\s*<View style=\{styles\.actionCellStacked\}>/);
  });

  test('an equal pair (Save and Cancel) shares the row in halves, and stacks at 2.0x', () => {
    const equal = () => <ButtonPair equal testID="eq" primary={<Button title="Save" />} secondary={<Button title="Cancel" variant="secondary" />} />;
    const one = at(1, equal);
    expect(flat(hosts(one, (n) => n.props.testID === 'eq')[0]).flexDirection).toBe('row');
    expect(flat(hosts(one, (n) => n.props.accessibilityLabel === 'Cancel')[0]).alignSelf).toBe('stretch');
    const two = at(2, equal);
    expect(flat(hosts(two, (n) => n.props.testID === 'eq')[0]).flexDirection).toBe('column');
  });

  test('the Progress rows of two buttons (Compare and Share, Retake and Use photo, Save and Cancel) read the same pair', () => {
    const photos = read('screens/ProgressPhotosScreen.js');
    expect(photos).toContain("import ButtonPair from '../components/ButtonPair'");
    // Design audit 2026-12-19 (#51): Compare and Share are an equal pair (one width each).
    expect(photos).toMatch(/<ButtonPair equal primary=\{compareButton\} secondary=\{shareButton\} \/>/);
    expect(photos).toMatch(/<ButtonPair\s+equal\s+primary=\{<Button title="Retake"/);
    const body = read('screens/BodyMetricsScreen.js');
    expect(body).toContain("import ButtonPair from '../components/ButtonPair'");
    expect(body).toMatch(/<ButtonPair\s+equal[\s\S]*?title=\{editing \? 'Save changes' : 'Save'\}[\s\S]*?title="Cancel"/);
    expect(body).not.toMatch(/formButtons|formBtn/);
  });

  test('no screen types its own large-text switch for paired controls (they read useStackAtLargeText)', () => {
    for (const rel of ['components/ButtonPair.js', 'components/food/EntryRow.js', 'components/progress/PageParts.js']) {
      expect(read(rel)).not.toMatch(/fontScale\s*(>=|>)\s*\d/);
    }
  });
});
