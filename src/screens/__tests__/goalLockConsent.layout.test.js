/**
 * F-142 (LOC-1027, owner-approved): the Goal lock consent screen's LAYOUT. The
 * register found the radio above its label and a wall-of-text intro. The two
 * phrases the register called out are fixed (F-142, LOC-1211): no "You → Goal lock"
 * (there is no You tab) and no brand term "Precision Coaching". The two choices, the three-versus-two mechanism and the floor promise are
 * pinned word for word by goalLockConsent.lockedCopy.guard.test.js; this pins the
 * layout and that no word moved, against the REAL screen.
 */
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('../../store/useAppStore', () => {
  const state = { user: { id: 'u1' } };
  const useAppStore = (sel) => (sel ? sel(state) : state);
  useAppStore.getState = () => state;
  return { __esModule: true, default: useAppStore };
});
jest.mock('../../lib/database', () => ({
  setGoalLockAdvanced: jest.fn(async () => {}),
  getGoalLockAdvanced: jest.fn(async () => false),
  recordEngineTelemetry: jest.fn(async () => {}),
}));
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../lib/haptics', () => ({ press: jest.fn(), selection: jest.fn() }));

import fs from 'fs';
import path from 'path';
import GoalLockConsentScreen from '../GoalLockConsentScreen';
import { setGoalLockAdvanced } from '../../lib/database';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'GoalLockConsentScreen.js'), 'utf8');

function strings(node) {
  if (node == null) return [];
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(strings);
  return strings(node.children);
}

async function mount(props = {}) {
  let tree;
  await act(async () => { tree = create(<GoalLockConsentScreen navigation={{ goBack: jest.fn() }} route={{ params: {} }} {...props} />); });
  return tree;
}

const radios = (tree) => tree.root.findAll((n) => n.props?.accessibilityRole === 'radio' && typeof n.props.onPress === 'function');

describe('the layout', () => {
  test('each choice is one row with its words first and the tick (the ProGoal mark) at the end of the chosen one', async () => {
    const tree = await mount();
    const rows = radios(tree);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    // The row lays out as a row (radio first, words after), centred, never stacked.
    const flat = (style) => [].concat(style).flat(Infinity).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {});
    for (const row of rows.filter((r) => typeof r.type === 'string')) {
      const st = flat(row.props.style);
      expect(st.flexDirection).toBe('row');
      expect(st.alignItems).toBe('center');
    }
    // Re-pinned 2026-12-20: usability round one (V9-021): the radio ring is gone; the words come first and the chosen
    // row ends in the same check icon ProGoalSetupScreen draws for its approaches.
    const choice = SRC.slice(SRC.indexOf('function RadioChoice'));
    expect(choice).not.toContain('styles.radio');
    expect(choice.indexOf('styles.choiceText')).toBeGreaterThan(-1);
    expect(choice.indexOf('styles.choiceText')).toBeLessThan(choice.indexOf('<Icon name="check"'));
  });

  test('the two choices read as one radio group, and nothing is chosen until the person chooses', async () => {
    const tree = await mount();
    const rows = radios(tree).filter((r) => typeof r.type === 'string');
    expect(rows.map((r) => !!r.props.accessibilityState.selected)).toEqual([false, false]);
    expect(tree.root.findAll((n) => n.props?.accessibilityRole === 'radiogroup').length).toBeGreaterThan(0);
  });

  test('choosing the second sets the standard checks, and Continue then saves it', async () => {
    const tree = await mount({ route: { params: { editMode: true } } });
    let rows = radios(tree).filter((r) => typeof r.type === 'string');
    await act(async () => { rows[1].props.onPress(); });
    rows = radios(tree).filter((r) => typeof r.type === 'string');
    expect(rows.map((r) => !!r.props.accessibilityState.selected)).toEqual([false, true]);
    // The mark is a tick on the chosen row only, as on ProGoalSetupScreen.
    const ticks = (row) => row.findAll((n) => n.props?.name === 'check').length;
    expect(rows.map(ticks).map((n) => n > 0)).toEqual([false, true]);
    const save = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Save' && typeof n.props.onPress === 'function')[0];
    await act(async () => { await save.props.onPress(); });
    expect(setGoalLockAdvanced).toHaveBeenCalledWith('u1', false);
  });
});

describe('the words', () => {
  test('the intro is short paragraphs, not one wall of text', async () => {
    const tree = await mount();
    const paragraphs = strings(tree.toJSON()).filter((t) => t.length > 60);
    expect(paragraphs.length).toBeGreaterThanOrEqual(4);
    for (const p of paragraphs) expect(p.length).toBeLessThan(260);
  });

  test('F-142: the closing line names the real path and the brand term is gone', async () => {
    const all = strings((await mount()).toJSON()).join(' ');
    expect(all).toContain('You can change this any time from the Coach tab, under Safety checks, in Goal lock.');
    expect(all).not.toContain('You → Goal lock');
    expect(all).not.toContain('Precision Coaching');
    expect(all).toContain('Your coach can support that');
    expect(all).toContain('your coach holds the calorie target');
  });

  test('the consent meaning is untouched: both choices and the floor promise are still there', async () => {
    const all = strings((await mount()).toJSON()).join(' ');
    expect(all).toContain("I've done hard cuts safely before, or I'm working with a coach.");
    expect(all).toContain("I'm new to this and want Volyume's standard safety checks to apply.");
    expect(all).toContain('Whichever you choose, one limit never moves: Volyume will never coach you below the minimum amount of food your body needs.');
    expect(all).toContain('These checks are there for the at-risk users that calorie-tracking apps have historically harmed.');
  });
});
