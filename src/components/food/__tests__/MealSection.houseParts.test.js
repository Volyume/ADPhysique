/**
 * MealSection on the house parts (D230 R3, R4, R15 and R16; 4.2), food
 * level-up 2026-10-16.
 *
 * What this suite pins, and why each pin is written to fail:
 *  - R4: the meal card is the house Card; the usual, "Copy yesterday's <meal>"
 *    and suggestion lines are full-width, role "button" (each performs an
 *    action), at a 48 dp minimum height; "Add food" is the house Button.
 *  - R16: the meal name is a header.
 *  - R2: no line glyph is amber.
 *  - R15: the header reads "420 kcal" with the macros under the name, and the per-meal confirm reads "Mark as eaten", the banner's
 *    own words.
 *  - R3: the two standing lines ("Your usual foods are below..." and "A meal
 *    that fits what's left of your day...") are gone; the line's hint still
 *    says how to change the portion first.
 */
import fs from 'fs';
import path from 'path';
import { create } from 'react-test-renderer';

jest.mock('react-native-gesture-handler/Swipeable', () => {
  const React = require('react');
  return function MockSwipeable(props) {
    return React.createElement('Swipeable', props, props.children);
  };
});
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn() }));

import MealSection from '../MealSection';
import Card from '../../Card';
import SwipeActionsRow from '../../SwipeActionsRow';
import Button, { buttonDrawnHeight } from '../../Button';
import PressableCard from '../../PressableCard';
import Icon from '../../Icon';
import { colors, fontSize } from '../../../styles/theme';
import { touchTarget } from '../../../styles/layout';

const SLOT = { key: 'meal_1', label: 'Breakfast' };
const oats = {
  food_ref: 'global:oats', name: 'Porridge oats',
  kcal_100g: 379, protein_100g: 13, carbs_100g: 60, fat_100g: 8,
  last_quantity_g: 60, serving_g: null, serving_label: null,
};

function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
  return typeof style === 'object' ? style : {};
}
function instanceText(inst) {
  if (typeof inst === 'string') return inst;
  return (inst.children ?? []).map(instanceText).join('');
}

const lineOf = (tree, label) => tree.root.findAllByType(PressableCard).filter((n) => (label instanceof RegExp
  ? label.test(n.props.accessibilityLabel) : n.props.accessibilityLabel === label));

function render(props = {}) {
  return create(
    <MealSection slot={SLOT} entries={[]} onAdd={() => {}} onEdit={() => {}} onDelete={() => {}} {...props} />,
  );
}

describe('the card, the chips and the add button are house parts', () => {
  // RE-ANCHORED (founder ruling, 26 Dec 2026: "it's just data dumped in a box"): each meal is its own Card, and every line in it
  // carries the one inset, so the left and right edges are shared.
  test('the meal is one Card, and every line in it shares one inset', () => {
    const tree = render({ entries: [{ id: 'a', _name: 'Oats', kcal: 300, protein_g: 20, carbs_g: 30, fat_g: 4, quantity_g: 80, food_ref: 'off:1', meal_slot: 'meal_1' }] });
    expect(tree.root.findAllByType(Card)).toHaveLength(1);
    expect(tree.root.findByType(Card).props.padding).toBe('none');
    const padded = tree.root.findAll((n) => typeof n.type === 'string' && flattenStyle(n.props.style).paddingHorizontal > 0);
    // The header, the food and the last line.
    expect(padded.length).toBeGreaterThanOrEqual(3);
    expect(new Set(padded.map((n) => flattenStyle(n.props.style).paddingHorizontal)).size).toBe(1);
  });

  test('every one-tap offer is a full-width line, role "button", at least the touch height', () => {
    [
      [render({ usuals: [oats], onLogUsual: () => {}, onEditUsual: () => {} }), 'Log Porridge oats, 60 grams'],
      [render({ yesterdayCopy: { label: "Yesterday's Breakfast", count: 2 }, onCopyYesterday: () => {} }), "Yesterday's Breakfast, copy 2 foods into Breakfast"],
      [render({ mealSuggestion: { id: 'm1', name: 'Greek yoghurt bowl' }, onLogMealSuggestion: () => {} }), 'Add Greek yoghurt bowl to Breakfast'],
    ].forEach(([tree, label]) => {
      const lines = lineOf(tree, label);
      expect(lines).toHaveLength(1);
      expect(lines[0].props.accessibilityRole).toBe('button');
      const glyph = lines[0].findByType(Icon);
      expect(glyph.props.color).toBeTruthy();
      expect(glyph.props.color).not.toBe(colors.primary);
      expect(flattenStyle(lines[0].props.style).minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
    });
  });

  test('the suggestion line logs the suggestion, and the usual line still holds to edit', () => {
    const onLogMealSuggestion = jest.fn();
    const suggestion = { id: 'm1', name: 'Greek yoghurt bowl' };
    const s = render({ mealSuggestion: suggestion, onLogMealSuggestion });
    lineOf(s, 'Add Greek yoghurt bowl to Breakfast')[0].props.onPress();
    expect(onLogMealSuggestion).toHaveBeenCalledWith(suggestion);
    const onEditUsual = jest.fn();
    const u = render({ usuals: [oats], onLogUsual: () => {}, onEditUsual });
    lineOf(u, 'Log Porridge oats, 60 grams')[0].props.onLongPress();
    expect(onEditUsual).toHaveBeenCalledWith(oats);
  });

  // RE-WRITTEN (LOC-865 piece 8, F-265): "Add food" is the shared quiet text action (`TextAction`, the one Button's
  // tertiary form) beside the meal name, with the plus glyph, at a 48 dp touch height; no full-width pill.
  test('"Add food" is the shared text action, plus glyph, at 48 dp', () => {
    const onAdd = jest.fn();
    const tree = render({ onAdd });
    const buttons = tree.root.findAllByType(Button);
    expect(buttons).toHaveLength(1);
    const add = buttons[0];
    expect(add.props.title).toBe('Add');
    // RE-POINTED (Nutrition panel pass): the meals share ONE panel, so the add action is the quiet ghost
    // (tertiary) button, "Add" with the plus glyph; its spoken label still names the meal.
    expect(add.props.variant).toBe('tertiary');
    expect(add.props.size).toBe('sm');
    expect(add.props.icon).toBe('add');
    expect(add.props.accessibilityLabel).toBe('Add food to Breakfast');
    expect(add.props.fullWidth).toBe(false);
    // The 48 dp touch area comes from Button's own shortfall rule now, not a drawn minHeight.
    const host = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Add food to Breakfast' && typeof n.props.onPress === 'function')[0];
    const slop = host.props.hitSlop ?? { top: 0, bottom: 0 };
    expect(buttonDrawnHeight('sm', fontSize) + slop.top + slop.bottom).toBeGreaterThanOrEqual(touchTarget.minimum);
    add.props.onPress();
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});

describe('headings and copy', () => {
  const entries = [
    { id: 'a', _name: 'Oats', kcal: 300, protein_g: 20, carbs_g: 30, fat_g: 4, quantity_g: 80, food_ref: 'off:1', meal_slot: 'meal_1' },
    { id: 'b', _name: 'Milk', kcal: 120, protein_g: 12, carbs_g: 10, fat_g: 4, quantity_g: 200, food_ref: 'off:2', meal_slot: 'meal_1' },
  ];

  test('the meal name is a header', () => {
    const tree = render();
    const headers = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header');
    expect(headers.map(instanceText)).toEqual(['Breakfast']);
  });

  // RE-ANCHORED (founder ruling, 26 Dec 2026): the energy is alone on the right in the name's own role; the macros are one line under it.
  test('the header reads "420 kcal" and "P 32 g · C 40 g · F 8 g"; withheld, neither is drawn or said', () => {
    const drawn = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /Text/.test(n.type)).map(instanceText).map((x) => x.replace(/\u00a0/g, ' '));
    const said = (tree) => tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel).join(' | ');
    const shown = render({ entries });
    expect(drawn(shown)).toEqual(expect.arrayContaining(['420 kcal', 'P 32 g · C 40 g · F 8 g']));
    expect(said(shown)).toContain('40 grams of carbs, 8 grams of fat');
    const withheld = render({ entries, figuresWithheld: true });
    expect(drawn(withheld).join(' | ')).not.toMatch(/kcal|[PCF] \d/);
    expect(said(withheld)).not.toMatch(/calorie|carbs|protein|\bfat\b/);
  });

  // Founder, 26 Dec 2026: "There is also no way to delete a meal. I want the same swipe functions we have for deleting sets".
  test('a meal with food can be deleted from its name: the swipe, and the same action for a screen reader', () => {
    const onDeleteMeal = jest.fn();
    const tree = render({ entries, onDeleteMeal });
    const row = tree.root.findAllByType(SwipeActionsRow)[0];
    expect(row.props.enabled).toBe(true);
    expect(row.props.actions.map((a) => [a.label, a.shortLabel])).toEqual([['Delete all foods in Breakfast', 'Delete']]);
    const name = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header')[0];
    expect(name.props.accessibilityActions).toEqual([{ name: 'deleteMeal', label: 'Delete all foods in Breakfast' }]);
    name.props.onAccessibilityAction({ nativeEvent: { actionName: 'deleteMeal' } });
    expect(onDeleteMeal).toHaveBeenCalledTimes(1);
    // Never on an empty meal, while selecting, or read-only.
    expect(render({ onDeleteMeal }).root.findAllByType(SwipeActionsRow)[0].props.actions).toEqual([]);
    for (const off of [{ selectionMode: true, selectedIds: new Set() }, { readOnly: true }]) {
      const t = render({ entries, onDeleteMeal, ...off });
      t.root.findAllByType(SwipeActionsRow).forEach((r) => expect(r.props.enabled).toBe(false));
      expect(t.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header')[0].props.accessibilityActions).toBeUndefined();
    }
  });

  test('a food row swipes in the shared swipe row, at least the touch height, with nothing animating around it', () => {
    const onDelete = jest.fn();
    const tree = render({ entries, onDelete });
    const row = tree.root.findAllByType(SwipeActionsRow)[1];
    row.props.actions[0].onPress();
    expect(onDelete.mock.calls[0][0].id).toBe('a');
    const oatsRow = lineOf(tree, /^Oats/);
    expect(flattenStyle(oatsRow[0].props.style).minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
    const src = fs.readFileSync(path.join(__dirname, '..', 'MealSection.js'), 'utf8');
    expect(src).not.toMatch(/AnimatedRow|LinearTransition|entering=/);
  });

  test('the per-meal confirm reads "Mark as eaten"', () => {
    const planned = entries.map((e) => ({ ...e, is_planned: 1 }));
    const tree = render({ entries: planned, onConfirmPlanned: () => {} });
    const txt = JSON.stringify(tree.toJSON());
    expect(txt).toContain('Mark as eaten');
    expect(txt).not.toContain('"Mark eaten"');
  });

  test('no standing explanation sits over the chips (R3); the hint is on the line', () => {
    const usual = render({ usuals: [oats], onLogUsual: () => {} });
    const suggestion = render({ mealSuggestion: { id: 'm1', name: 'Bowl' }, onLogMealSuggestion: () => {} });
    const both = JSON.stringify(usual.toJSON()) + JSON.stringify(suggestion.toJSON());
    expect(both).not.toContain('Your usual foods are below');
    expect(both).not.toContain("A meal that fits what's left of your day");
    expect(lineOf(usual, 'Log Porridge oats, 60 grams')[0].props.accessibilityHint).toBe('Hold to change the portion first');
  });
});
