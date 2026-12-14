/**
 * WeeklyMicronutrientsCard.test.js — Ultimate-Audit item 16 (MN-1), D22 16b
 * secondary surface (Food Insights). Pins:
 *   - the coverage-floor rule gates which nutrients ever render
 *   - unknown/below-floor nutrients are OMITTED, never shown as a low number
 *   - planned-but-unconfirmed entries (is_planned=1) never count
 *   - the "awareness, not a target" intro copy, and empty/error states
 */
import { act } from 'react-test-renderer';
const { create } = require('react-test-renderer');

jest.mock('../../../lib/food/db', () => ({ getFoodEntriesForRange: jest.fn() }));
jest.mock('../../../lib/food/sources/localCache', () => ({ resolveFoodRefs: jest.fn() }));

import { getFoodEntriesForRange } from '../../../lib/food/db';
import { resolveFoodRefs } from '../../../lib/food/sources/localCache';
import WeeklyMicronutrientsCard from '../WeeklyMicronutrientsCard';
import LabelValueRow from '../../LabelValueRow';
import { StyleSheet } from 'react-native';

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function flatten(tree) {
  return JSON.stringify(tree.toJSON());
}

async function mount(props) {
  let tree;
  await act(async () => { tree = create(<WeeklyMicronutrientsCard {...props} />); });
  await flush();
  return tree;
}

beforeEach(() => {
  getFoodEntriesForRange.mockReset();
  resolveFoodRefs.mockReset();
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('WeeklyMicronutrientsCard', () => {
  test('no userId -> nothing loads, no crash', async () => {
    const tree = await mount({ userId: null, startDate: '2026-07-01', endDate: '2026-07-07' });
    expect(getFoodEntriesForRange).not.toHaveBeenCalled();
    expect(flatten(tree)).toContain('Vitamins and minerals');
  });

  test('no entries in the window -> the calm "log food" empty state, not a grid', async () => {
    getFoodEntriesForRange.mockResolvedValue([]);
    const tree = await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    expect(flatten(tree)).toContain('Log food across the week to see a picture build here.');
    expect(resolveFoodRefs).not.toHaveBeenCalled();
  });

  test('planned-but-unconfirmed entries (is_planned=1) never count towards the average', async () => {
    getFoodEntriesForRange.mockResolvedValue([
      { entry_date: '2026-07-01', food_ref: 'global:1', quantity_g: 100, kcal: 200, is_planned: 1 },
    ]);
    const tree = await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    expect(resolveFoodRefs).not.toHaveBeenCalled();
    expect(flatten(tree)).toContain('Log food across the week to see a picture build here.');
  });

  test('entries exist but no nutrient clears the coverage floor -> the honest "not enough" line, no fabricated averages', async () => {
    getFoodEntriesForRange.mockResolvedValue([
      { entry_date: '2026-07-01', food_ref: 'global:1', quantity_g: 100, kcal: 500, is_planned: 0 },
    ]);
    resolveFoodRefs.mockImplementation(async (_uid, refs) => new Map(refs.map((r) => [r, {}]))); // no micro data at all
    const tree = await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    expect(flatten(tree)).toContain('Not enough foods with known values yet to show an average.');
    expect(flatten(tree)).not.toContain('mg/day');
  });

  test('a nutrient covering >= 50% of the window kcal is shown; one covering less is omitted entirely', async () => {
    getFoodEntriesForRange.mockResolvedValue([
      // Day 1: 200 kcal food carries iron -> known.
      { entry_date: '2026-07-01', food_ref: 'global:1', quantity_g: 100, kcal: 200, is_planned: 0 },
      // Day 2: 200 kcal food carries NO iron, and NO vitC either -> both unknown here.
      { entry_date: '2026-07-02', food_ref: 'global:2', quantity_g: 100, kcal: 200, is_planned: 0 },
    ]);
    resolveFoodRefs.mockImplementation(async (_uid, refs) => { const lookup = (ref) => {
      if (ref === 'global:1') return { iron_100g: 5, vit_c_100g: 10 };
      return {}; // global:2 carries nothing
    }; return new Map(refs.map((r) => [r, lookup(r)])); });
    const tree = await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    const text = flatten(tree);
    // Iron known on 200 of 400 total kcal = exactly 50% = the floor -> included.
    expect(text).toContain('Iron');
    expect(text).toContain('mg/day');
    // Intro copy present once a nutrient is shown.
    expect(text).toContain('A rough picture from the foods with known values. Gaps mean unknown, not zero.');
    expect(text).toContain('Average over 2 days logged this week.');
  });

  test('F-208, F-327: the group headings are in-panel titles in sentence case, not an uppercase overline', async () => {
    getFoodEntriesForRange.mockResolvedValue([
      { entry_date: '2026-07-01', food_ref: 'global:1', quantity_g: 100, kcal: 200, is_planned: 0 },
    ]);
    resolveFoodRefs.mockImplementation(async (_uid, refs) => new Map(refs.map((r) => [r, { iron_100g: 5, vit_c_100g: 10 }])));
    const tree = await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    const text = flatten(tree);
    expect(text).toContain('Vitamins');
    expect(text).toContain('Minerals');
    // The old group label drew `textTransform: 'uppercase'`; no node on this card may now.
    expect(text).not.toContain('uppercase');
  });

  test('F-011, F-221: each nutrient is a shared LabelValueRow that stays one row at large text (wrapping by fit) and keeps its spoken label', async () => {
    getFoodEntriesForRange.mockResolvedValue([
      { entry_date: '2026-07-01', food_ref: 'global:1', quantity_g: 100, kcal: 200, is_planned: 0 },
    ]);
    resolveFoodRefs.mockImplementation(async (_uid, refs) => new Map(refs.map((r) => [r, { iron_100g: 5, vit_c_100g: 10 }])));
    const props = { userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' };
    // Ordinary text: the row sits side by side.
    const normal = await mount(props);
    const rowsNormal = normal.root.findAllByType(LabelValueRow);
    expect(rowsNormal.length).toBeGreaterThan(0);
    const iron = rowsNormal.find((r) => r.props.label === 'Iron');
    expect(iron.props.accessibilityLabel).toMatch(/^Iron, .+ mg a day on average$/);
    const rowStyle = (r) => StyleSheet.flatten(r.findByProps({ accessible: true }).props.style);
    expect(rowStyle(iron).flexDirection).toBe('row');
    // Twice the text size: RE-POINTED (LOC-1074, M3/M5/M6): still one row, wrapping by fit rather than by a text-size
    // switch, so the value goes under the label only when the two do not fit, never overflowing the panel.
    const RN = require('react-native');
    const spy = jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 3, fontScale: 2 });
    try {
      const big = await mount(props);
      const ironBig = big.root.findAllByType(LabelValueRow).find((r) => r.props.label === 'Iron');
      expect(rowStyle(ironBig)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
    } finally {
      spy.mockRestore();
    }
  });

  test('a nutrient below the coverage floor never appears, even though it has some data', async () => {
    getFoodEntriesForRange.mockResolvedValue([
      { entry_date: '2026-07-01', food_ref: 'global:1', quantity_g: 100, kcal: 100, is_planned: 0 }, // carries zinc
      { entry_date: '2026-07-02', food_ref: 'global:2', quantity_g: 100, kcal: 200, is_planned: 0 }, // no zinc
      { entry_date: '2026-07-03', food_ref: 'global:3', quantity_g: 100, kcal: 200, is_planned: 0 }, // no zinc
    ]);
    resolveFoodRefs.mockImplementation(async (_uid, refs) => { const lookup = (ref) => {
      if (ref === 'global:1') return { zinc_100g: 3 };
      return {};
    }; return new Map(refs.map((r) => [r, lookup(r)])); });
    const tree = await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    const text = flatten(tree);
    // Zinc known on 100 of 500 kcal = 20%, below the 50% floor -> omitted entirely.
    expect(text).not.toContain('Zinc');
  });

  test('R17: every entry\'s food resolves in ONE resolveFoodRefs call, never one call per entry', async () => {
    getFoodEntriesForRange.mockResolvedValue([
      { entry_date: '2026-07-01', food_ref: 'global:1', quantity_g: 100, kcal: 200, is_planned: 0 },
      { entry_date: '2026-07-01', food_ref: 'global:2', quantity_g: 100, kcal: 200, is_planned: 0 },
      { entry_date: '2026-07-02', food_ref: 'global:1', quantity_g: 100, kcal: 200, is_planned: 0 },
    ]);
    resolveFoodRefs.mockImplementation(async (_uid, refs) => new Map(refs.map((r) => [r, { iron_100g: 5 }])));
    await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    expect(resolveFoodRefs).toHaveBeenCalledTimes(1);
    expect(resolveFoodRefs.mock.calls[0][1]).toEqual(['global:1', 'global:2', 'global:1']);
  });

  test('load failure -> a calm retry-less error line, never a crash', async () => {
    getFoodEntriesForRange.mockRejectedValue(new Error('boom'));
    const tree = await mount({ userId: 'u1', startDate: '2026-07-01', endDate: '2026-07-07' });
    expect(flatten(tree)).toContain("Your vitamins and minerals did not load. Try again in a moment.");
  });
});
