/**
 * Settings home search (F-037, LOC-870 piece 13).
 *
 * Settings is 14 rows over 13 screens; the everyday tasks sit two to four taps
 * down. The home gets a search field over a static index of rows and deeper
 * tasks. What this suite pins, written to fail against the screen before:
 *   - an empty field leaves the six sections exactly as they were (SettingsScreen
 *     .d231 pins the rows; this pins that the search adds no heading of its own);
 *   - typing "snapshot" shows the Snapshots entry as a row and pressing it opens
 *     the Snapshots screen (the register's example of a task four taps deep);
 *   - a word with no match shows one calm line, not an empty page;
 *   - while results show, the six sections are hidden (no duplicate rows);
 *   - every index entry opens a screen the Coach stack really registers, so a
 *     result can never navigate to nowhere;
 *   - the row sub lines are the approved wording (LOC-1018, S1; the exact strings
 *     are pinned in SettingsScreen.rowCopy.test.js): no em dash and no closing full
 *     stop. LOC-870's "one short sentence, no facet in two lines" rule is retired by
 *     the CEO's ruling to restore the approved copy; the search index still carries
 *     the deeper tasks.
 */
const { expandSharedScreens } = require('../../navigation/expandSharedScreens');
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));
jest.mock('../../components/SettingsPrimitives', () => {
  const React = require('react');
  const { View, Text, Pressable } = require('react-native');
  return {
    SettingsPage: ({ children }) => React.createElement(View, null, children),
    SectionHeader: ({ title }) => React.createElement(Text, { accessibilityRole: 'header' }, title),
    SettingRow: ({ label, sub, onPress, rightElement }) => React.createElement(
      Pressable,
      { accessibilityRole: 'button', accessibilityLabel: label, accessibilityHint: sub, onPress },
      React.createElement(Text, null, label),
      rightElement,
    ),
    settingsStyles: { section: {} },
    useSettingsStyles: () => ({ section: {} }),
  };
});
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));

import SettingsScreen from '../SettingsScreen';
import { SETTINGS_SEARCH_INDEX, searchSettings } from '../../lib/settingsSearchIndex';

// 12 rows plus the Android-only Home screen widget row (the jest platform is Android).
const ROWS = 13; // F-039: Notifications and Coaching reminders are one Reminders row now (was 14)

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

function mount() {
  const navigation = { navigate: jest.fn() };
  let tree;
  act(() => { tree = create(<SettingsScreen navigation={navigation} />); });
  return { tree, navigation };
}

function searchField(tree) {
  return tree.root.find((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Search settings' && typeof n.props.onChangeText === 'function');
}

function type(tree, text) {
  act(() => { searchField(tree).props.onChangeText(text); });
}

function rowLabels(tree) {
  return tree.root
    .findAll((n) => n.props?.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && n.props.accessibilityLabel !== 'Clear search')
    .map((n) => n.props.accessibilityLabel)
    .filter((label, i, all) => all.indexOf(label) === i);
}

function headings(tree) {
  return tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header').map((n) => n.props.children);
}

function textOf(tree) {
  return JSON.stringify(tree.toJSON());
}

beforeEach(() => { jest.clearAllMocks(); });

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('the search field on the Settings home', () => {
  test('an empty field leaves the six sections and their rows exactly as they were', () => {
    const { tree } = mount();
    expect(headings(tree)).toEqual([
      'Training', 'Nutrition', 'Reminders', 'Display and accessibility', 'Privacy and data', 'Account and help',
    ]);
    expect(rowLabels(tree)).toHaveLength(ROWS);
    // Blank space is not a query either.
    type(tree, '   ');
    expect(headings(tree)).toHaveLength(6);
  });

  test('typing "snapshot" shows the Snapshots entry, and pressing it opens Snapshots', () => {
    const { tree, navigation } = mount();
    type(tree, 'snapshot');
    expect(rowLabels(tree)).toContain('Restore an earlier copy of your data');
    const row = tree.root.find((n) => n.props?.accessibilityLabel === 'Restore an earlier copy of your data' && typeof n.props.onPress === 'function');
    act(() => { row.props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledTimes(1);
    expect(navigation.navigate.mock.calls[0][0]).toBe('Snapshots');
  });

  test('results replace the six sections instead of repeating their rows', () => {
    const { tree } = mount();
    type(tree, 'rest timer');
    expect(headings(tree)).not.toContain('Training');
    expect(rowLabels(tree)).toContain('Rest timer');
    expect(rowLabels(tree)).not.toContain('Coaching reminders');
  });

  test('a word with no match shows one calm line and no rows', () => {
    const { tree } = mount();
    type(tree, 'zzqx');
    expect(rowLabels(tree)).toHaveLength(0);
    expect(textOf(tree)).toContain('Nothing in Settings matches that. Try a shorter or simpler word.');
    expect(textOf(tree)).not.toMatch(/—/);
  });

  test('clearing the field brings the six sections back', () => {
    const { tree } = mount();
    type(tree, 'units');
    type(tree, '');
    expect(headings(tree)).toHaveLength(6);
    expect(rowLabels(tree)).toHaveLength(ROWS);
  });
});

// Founder ruling 26 Dec 2026: Appearance is the first row of Settings, with Light / Dark on it.
describe('the Appearance row', () => {
  const chips = (tree) => tree.root
    .findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'radio')
    .map((n) => n.props.accessibilityLabel);
  const firstRow = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'button' && n.props.accessibilityLabel !== 'Clear search')[0];

  test('it is the first row, before the first heading, and carries both choices', () => {
    const { tree } = mount();
    expect(firstRow(tree).props.accessibilityLabel).toBe('Appearance');
    expect(chips(tree)).toEqual(['Light appearance', 'Dark appearance']);
    const src = read('screens/SettingsScreen.js');
    expect(src.indexOf('<AppearanceRow />')).toBeLessThan(src.indexOf('<SectionHeader title="Training"'));
  });

  test.each(['dark', 'light', 'dark mode', 'appearance', 'theme'])('searching "%s" shows the row with its switch first', (query) => {
    const { tree } = mount();
    type(tree, query);
    expect(firstRow(tree).props.accessibilityLabel).toBe('Appearance');
    expect(chips(tree)).toEqual(['Light appearance', 'Dark appearance']);
  });
});

describe('searchSettings, the index behind the field', () => {
  const first = (q) => searchSettings(q)[0]?.route;

  test.each([
    ['snapshot', 'Snapshots'],
    ['snapshots', 'Snapshots'],
    ['back up', 'SettingsData'],
    ['restore', 'SettingsData'],
    ['export workout', 'SettingsData'],
    ['change units', 'SettingsUnits'],
    ['reminders', 'NotificationSettings'],
    ['sign out', 'SettingsAccount'],
    ['delete account', 'SettingsAccount'],
    ['withdraw consent', 'SettingsPrivacy'],
    ['rest timer', 'SettingsWorkout'],
    ['allergies', 'SettingsDietary'],
    ['text size', 'SettingsDisplay'],
    ['calmer coaching', 'SettingsCoaching'],
    ['science', 'SettingsCoaching'],
  ])('"%s" finds a row that opens %s', (query, route) => {
    expect(first(query)).toBe(route);
  });

  test('a label match ranks above a keyword-only match', () => {
    const labels = searchSettings('sync').map((e) => e.label);
    expect(labels.indexOf('Cloud sync')).toBeGreaterThanOrEqual(0);
    expect(labels.indexOf('Cloud sync')).toBeLessThan(labels.indexOf('Your data'));
  });

  test('an empty or punctuation-only query finds nothing', () => {
    expect(searchSettings('')).toEqual([]);
    expect(searchSettings('  ... ')).toEqual([]);
    expect(searchSettings(undefined)).toEqual([]);
  });

  test('ids are unique and no label or search word carries an em dash', () => {
    const ids = SETTINGS_SEARCH_INDEX.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of SETTINGS_SEARCH_INDEX) expect(`${e.label} ${e.words} ${e.where}`).not.toMatch(/—/);
  });

  test('every entry opens a screen the Coach stack registers, so a result never goes nowhere', () => {
    const nav = expandSharedScreens(read('navigation/RootNavigator.js'));
    const start = nav.indexOf('function ProfileStack(');
    const stack = nav.slice(start, nav.indexOf('\nfunction ', start + 1));
    for (const e of SETTINGS_SEARCH_INDEX.filter((x) => !x.tab)) {
      expect(stack).toMatch(new RegExp(`<Stack\\.Screen name="${e.route}"`));
    }
  });

  // F3-6 (N-029, 2026-12-20): the everyday words find their page, and each result goes somewhere real.
  test.each([
    ['calorie target', 'NutritionTargets'],
    ['protein target', 'NutritionTargets'],
    ['macros', 'NutritionTargets'],
    // RE-ANCHORED (founder ruling, 26 Dec 2026: Day tools and its Meals sheet are gone): the count's one control is on Nutrition targets,
    // and there is no rename control to find.
    ['meals per day', 'NutritionTargets'],
    ['dark mode', 'SettingsDisplay'],
    ['light mode', 'SettingsDisplay'],
    ['theme', 'SettingsDisplay'],
    ['appearance', 'SettingsDisplay'],
    ['water target', 'Diary'],
    ['text size', 'SettingsDisplay'],
  ])('F3-6: "%s" finds %s', (query, route) => {
    expect(first(query)).toBe(route);
  });

  test('"Diary meals per day" is offered only while the diary is grouped by meal', () => {
    const ids = (grouped) => searchSettings('meals per day', { grouped }).map((e) => e.id);
    expect(ids(false)).not.toContain('meals-per-day');
    expect(ids(false)[0]).toBe('group-diary-by-meal');
    expect(ids(true)[0]).toBe('meals-per-day');
  });

  test('F3-6: pressing a result opens its page (Settings pages through the stack, the Diary through its tab)', () => {
    const { navigateCrossTab } = require('../../navigation/navigateCrossTab');
    for (const [query, label, route] of [
      ['calorie target', 'Nutrition targets', 'NutritionTargets'],
      // Grouping is off here, so the count is not on the page: the switch that brings it is offered instead (founder ruling 26 Dec 2026).
      ['meals per day', 'Group diary by meal', 'NutritionTargets'],
    ]) {
      const { tree, navigation } = mount();
      type(tree, query);
      const row = tree.root.find((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function');
      act(() => { row.props.onPress(); });
      expect(navigation.navigate.mock.calls[0][0]).toBe(route);
    }
    // Founder ruling 26 Dec 2026: "dark mode" no longer sends anyone to Display, the result is the switch itself.
    const found = mount();
    type(found.tree, 'dark mode');
    expect(found.tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Dark appearance')).toHaveLength(1);
    for (const [query, label] of [['water target', 'Water target']]) {
      const { tree, navigation } = mount();
      type(tree, query);
      const row = tree.root.find((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function');
      act(() => { row.props.onPress(); });
      expect(navigateCrossTab).toHaveBeenLastCalledWith(navigation, 'DiaryTab');
    }
  });

  // RE-ANCHORED (founder ruling, 26 Dec 2026): the Meals sheet is gone; the entry points to the control that is left.
  test('F3-6: each screen really holds the control its entry points to, and the Diary is a tab', () => {
    const diary = read('screens/DiaryScreen.js');
    expect(read('screens/NutritionTargetsScreen.js')).toMatch(/accessibilityLabel="Diary meals per day"/);
    expect(diary).toMatch(/onEditTarget=\{changeWaterTarget\}/);
    expect(read('navigation/shellTabs.js')).toMatch(/name: 'DiaryTab'/);
  });
});

describe('the row sub lines (the approved wording, LOC-1018 S1)', () => {
  const src = read('screens/SettingsScreen.js').replace(/\/\*[\s\S]*?\*\//g, '');
  // The fixed sub lines, plus the two strings the Display row picks between.
  const subs = [
    ...src.matchAll(/\bsub="([^"]+)"/g),
    ...(src.match(/const displaySub = [\s\S]*?;/)?.[0] ?? '').matchAll(/'([^']+)'/g),
  ].map((m) => m[1]);

  test('every fixed sub line is plain: no em dash, no closing full stop (D13)', () => {
    expect(subs.length).toBeGreaterThanOrEqual(11);
    for (const s of subs) {
      expect(s).not.toMatch(/—/);
      expect(s).not.toMatch(/[.]$/);
    }
  });
});
