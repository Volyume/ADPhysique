/**
 * F-433 (LOC-866, LOC-855 piece 9): What changed (GoalChangeSummaryScreen).
 *
 * The register found: the old value a label and the new value a raw lowercase enum
 * ("Build muscle (lean gain) -> maintenance"), cramped figures ("170g", "313g->285g(-28g)"),
 * the header "What changed" over a card titled "Goals updated", and a green success card.
 *
 * The REAL screen is mounted (same mocks as goalChangeSummary.edFlag.test.js) and its text
 * read. Fails on the code before this change: the old screen printed "maintenance" and
 * "313g". The ED-flag neutral register is pinned by goalChangeSummary.edFlag.test.js, which
 * runs unchanged.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'GoalChangeSummaryScreen.js'), 'utf8');

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(() => Promise.resolve(null)), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('../../lib/database', () => ({ getOpenEdPatternFlag: jest.fn(() => Promise.resolve(null)) }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: Object.assign(
    (selector) => selector({ accessibility: { reduceMotion: true }, user: { id: 'u1' }, userProfile: {} }),
    { getState: () => ({ user: { id: 'u1' } }) },
  ),
}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import GoalChangeSummaryScreen from '../GoalChangeSummaryScreen';
import { labelFor, humaniseKey, gramsText, gramsChangeWords } from '../../lib/goalChangeLabels';

function textsOf(tree) {
  return tree.root.findAll(n => n.type === 'Text')
    .map(n => (Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children))
    .filter(c => typeof c === 'string')
    .join(' | ');
}
async function render(params) {
  let tree;
  await act(async () => {
    tree = create(<GoalChangeSummaryScreen navigation={{ popToTop: jest.fn(), goBack: jest.fn() }} route={{ params }} />);
  });
  return tree;
}

const PARAMS = {
  previous: { goal: 'general', phase: 'lean_gain', approach: 'standard', kcal: 2800, protein: 170, carbs: 313, fat: 80 },
  next: { goal: 'general', phase: 'maintenance', approach: 'optimised', kcal: 2500, protein: 170, carbs: 285, fat: 75 },
  planKeptReason: 'training_on_train',
};

describe('F-433 old and new value are both labels', () => {
  test('an old stored phase "maintenance" reads as a label, never the raw id', async () => {
    const t = textsOf(await render(PARAMS));
    expect(t).toContain('Build muscle (lean gain)');
    expect(t).toMatch(/\| Maintain \|/);
    expect(t).not.toMatch(/\bmaintenance\b/);
  });

  test('protein approach shows labels on both sides', async () => {
    const t = textsOf(await render(PARAMS));
    expect(t).toContain('Standard');
    expect(t).toContain('Optimised');
    expect(t).not.toMatch(/\| (standard|optimised) \|/);
  });

  test('an unknown id falls back to plain words, not the raw key', async () => {
    const t = textsOf(await render({
      previous: { goal: 'general', phase: 'lean_gain' },
      next: { goal: 'weird_new_goal', phase: 'lean_gain' },
    }));
    expect(t).toContain('Weird new goal');
    expect(t).not.toContain('weird_new_goal');
    expect(labelFor('nope_key', {})).toBe('Nope key');
    expect(humaniseKey('a-b_c')).toBe('A b c');
  });
});

describe('F-433 figures are spaced and the direction is in words', () => {
  test('no unspaced gram figure and no arrow-and-bracket run', async () => {
    const t = textsOf(await render(PARAMS));
    expect(t).not.toMatch(/\d+g\b/);
    expect(t).not.toMatch(/->|\(-\d/);
    expect(t).toMatch(/313.g/);
    expect(t).toMatch(/285.g/);
    expect(t).toContain('(down 28');
  });

  test('helpers', () => {
    expect(gramsText(170)).toBe('170 g');
    expect(gramsText(null)).toBe('–');
    expect(gramsChangeWords(-28)).toBe('down 28 g');
    expect(gramsChangeWords(5)).toBe('up 5 g');
    expect(gramsChangeWords(0)).toBe('');
  });
});

describe('F-433 one title and no green card', () => {
  test('the header is "What changed" and the panel prints no second "Goals updated" title', async () => {
    const t = textsOf(await render(PARAMS));
    expect(t).not.toMatch(/(^| \| )Goals updated( \||$)/);
    expect(SOURCE).toContain('title="What changed"');
  });

  test('the success card tone and colour are gone', () => {
    expect(SOURCE).not.toMatch(/tone="success"/);
    expect(SOURCE).not.toMatch(/colors\.success|colors\.warning/);
    expect(SOURCE).not.toMatch(/\.\.\.type\./);
  });

  test('the summary still never names a raw id: no `?? previous.goal` style fallbacks remain', () => {
    expect(SOURCE).not.toMatch(/\?\? (previous|next)\.(goal|approach|phase)/);
  });
});
