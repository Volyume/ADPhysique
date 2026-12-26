/**
 * LOC-1214 (s2, F-257; reviewer finding 2): "Copy from another day" opens
 * from the Diary's Day tools and listed each earlier day's calorie total,
 * the same day figure the withheld panel sets aside. Under the wider chain it
 * lists the entry count only; the sheet fails closed when no state is passed.
 * The Diary passes its own `figuresWithheld` (source guard).
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { Text as RNText } from 'react-native';
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn() }));

import CopyFromDaySheet, { copyDayMeta } from '../CopyFromDaySheet';

const DAYS = [
  { entry_date: '2026-12-14', count: 3, kcal: 1850 },
  { entry_date: '2026-12-13', count: 1, kcal: 420 },
];

function render(extra) {
  let r;
  act(() => { r = create(<CopyFromDaySheet days={DAYS} onClose={jest.fn()} onPick={jest.fn()} {...extra} />); });
  return r;
}
const allText = (r) => r.root.findAllByType(RNText).map((n) => [].concat(n.props.children).join('')).join(' | ');

test('copyDayMeta: figures when shown, the count alone when withheld', () => {
  expect(copyDayMeta(DAYS[0], 'kcal', false)).toMatch(/^3 foods · 1,?850 kcal$/);
  expect(copyDayMeta(DAYS[0], 'kcal', true)).toBe('3 foods');
  expect(copyDayMeta(DAYS[1], 'kj', true)).toBe('1 food');
});

test('control: the sheet lists each day total when figures are shown', () => {
  expect(allText(render({ figuresWithheld: false }))).toMatch(/kcal/);
});

test('withheld: no day total, the counts stay', () => {
  const text = allText(render({ figuresWithheld: true }));
  expect(text).not.toMatch(/kcal|kJ|1,?850|420/);
  expect(text).toMatch(/3 foods/);
  expect(text).toMatch(/1 food/);
});

test('fails closed: no state passed means withheld', () => {
  expect(allText(render({}))).not.toMatch(/kcal/);
});

// RE-POINTED (founder ruling, 26 Dec 2026): the Diary has no breakdown sheet any more; the withhold now reaches the day
// card and the "Find foods that fit what is left" button.
test('the Diary passes its withhold to the copy sheet, the edit sheet and the day card, and has no breakdown', () => {
  const SRC = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'screens', 'DiaryScreen.js'), 'utf8');
  expect(SRC).toMatch(/<CopyFromDaySheet[\s\S]*?figuresWithheld=\{figuresWithheld\}[\s\S]*?\/>/);
  expect(SRC).toMatch(/<FoodDetailSheet\s+visible=\{!!editSheet\}\s+mode="edit"[\s\S]*?figuresWithheld=\{figuresWithheld\}/);
  expect(SRC).toMatch(/<NutritionSummary[\s\S]*?withheld=\{figuresWithheld\}/);
  expect(SRC).toMatch(/surfaceTargets && !figuresWithheld \? \(/);
  expect(SRC).not.toMatch(/MacroBreakdownSheet|setBreakdownVisible|onOpenBreakdown/);
});
