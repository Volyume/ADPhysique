/**
 * CoachReviewScreen on the redesigned path (LOC-742 plan Step 8, review items
 * 30, 31 and 64): the REAL screen mounted with the redesign palette (the same
 * `resolveTheme` the app uses, with the explicit `redesign` override; the
 * flag itself stays off in production).
 *
 *   30  the screen is titled "Coaching review", the name of the button that
 *       opens it ("View coaching review"); with the flag off it keeps its
 *       old title.
 *   31  "Consistent small improvements ..." is said once, under the heading,
 *       and not under every win.
 *   64  the three stats are a row of whole cells, each sized by its own
 *       content, wrapping whole cells to the next row at large text; no
 *       divider, and the most-trained name is not cut to one line.
 * Set counts, the volume bands and every figure are the existing ones and are
 * pinned by the other CoachReviewScreen suites, which run unchanged.
 */
const fs = require('fs');
const path = require('path');

import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';


let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));

const mockNavigation = { getParent: jest.fn(), navigate: jest.fn() };

const mockNow = Date.now();

function mockBench() {
  return {
    id: 'ex-bench',
    name: 'Bench Press',
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'front_delts'],
  };
}

function mockTenBenchSets() {
  return Array.from({ length: 10 }, (_, i) => ({
    id: `set-${i}`,
    workoutId: 'w1',
    exerciseId: 'ex-bench',
    weight: 60,
    actualReps: 8,
    setType: 'straight',
    createdAt: mockNow,
  }));
}

jest.mock('../../lib/database', () => ({
  getAllWorkouts: jest.fn(() => Promise.resolve([
    { id: 'w1', isCompleted: true, startedAt: mockNow, jointDiscomfort: 0, soreness24hBefore: 0 },
  ])),
  getCompletedWorkoutSets: jest.fn(() => Promise.resolve(mockTenBenchSets())),
  getAllExercises: jest.fn(() => Promise.resolve([mockBench()])),
  // D218 bridge: the reporting read (unfiltered lookup) is built from this
  // suite's own getAllExercises fixture, so each test's fixture stays the contract.
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
  getRecentCheckins: jest.fn(() => Promise.resolve([])),
  getCurrentMesocycleWeek: jest.fn(() => Promise.resolve(null)),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
}));
jest.mock('../../navigation/navigateCrossTab', () => ({
  navigateCrossTab: jest.fn(),
}));

import CoachReviewScreen from '../CoachReviewScreen';
import useAppStore from '../../store/useAppStore';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'CoachReviewScreen.js'), 'utf8');
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });

// Every tree this file mounts is unmounted after each test. A tree left mounted re-renders on a
// later store update, after the file has ended, and the useTheme mock then `require`s into a torn-down
// Jest environment: every test passes but Jest exits 1, which fails an in-band CI job.
const mounted = [];
async function mount() {
  let tree;
  await act(async () => { tree = create(<CoachReviewScreen />); });
  mounted.push(tree);
  await flush();
  return tree;
}
afterEach(async () => {
  while (mounted.length) {
    const tree = mounted.pop();
    try { await act(async () => { tree.unmount(); }); } catch (_) { /* already unmounted */ }
  }
  await flush();
});

describe('CoachReviewScreen, redesigned', () => {
  beforeEach(() => {
    useAppStore.setState({ user: { id: 'u1' } });
    jest.clearAllMocks();
    mockRedesign = true;
  });

  const texts = (tree) => tree.root.findAllByType(Text).map((n) => {
    const c = n.props.children;
    return Array.isArray(c) ? c.join('') : String(c);
  });

  test('item 30: the screen carries the name of the button that opens it', async () => {
    const tree = await mount();
    expect(texts(tree)).toContain('Coaching review');
    expect(texts(tree)).not.toContain('Weekly volume review');
  });

  test('item 30: with the redesign off the old title is unchanged', async () => {
    mockRedesign = false;
    const tree = await mount();
    expect(texts(tree)).toContain('Weekly volume review');
    expect(texts(tree)).not.toContain('Coaching review');
  });

  test('item 64: the stats row wraps whole cells, each sized by its own content, with no divider', async () => {
    const tree = await mount();
    const flatStyle = (s) => require('react-native').StyleSheet.flatten(s) || {};
    const row = tree.root.findAll((n) => typeof n.type === 'string' && flatStyle(n.props.style).flexWrap === 'wrap' && flatStyle(n.props.style).flexDirection === 'row');
    expect(row.length).toBeGreaterThan(0);
    const cells = row[0].children.filter((c) => typeof c !== 'string');
    // two cells here (sessions, total sets) plus most trained: three cells, no divider element between them
    expect(cells.length).toBe(3);
    for (const cell of cells) {
      const s = flatStyle(cell.props.style);
      expect(s.flexBasis).toBe('auto');
      expect(s.flexShrink).toBe(1);
      expect(s.width).toBeUndefined();
      expect(s.height).toBeUndefined();
    }
  });

  test('item 64: the most-trained name is not cut to one line on the redesigned path', async () => {
    const tree = await mount();
    const top = tree.root.findAllByType(Text).filter((n) => String(n.props.children) === 'Chest');
    expect(top.length).toBeGreaterThan(0);
    expect(top[0].props.numberOfLines).toBeUndefined();
  });

  test('clip check (360 wide, 2.0x): a volume row puts the verdict on its own line, in whole words, with no fixed-width badge', async () => {
    const tree = await mount();
    const flatStyle = (st) => require('react-native').StyleSheet.flatten(st) || {};
    const row = tree.root.findAll((n) => typeof n.type === 'string' && /^Chest, \d+ sets?, /.test(n.props.accessibilityLabel || ''));
    expect(row.length).toBeGreaterThan(0);
    const label = row[0].props.accessibilityLabel;
    // The verdict is its own Text under the name and the count, and no element in the row has a minimum width.
    const verdict = label.split(', ').slice(2).join(', ');
    const texts = row[0].findAllByType(Text).map((n) => String(n.props.children).replace(/,/g, ''));
    expect(texts).toContain(verdict.replace(/,/g, ''));
    const widths = row[0].findAll((n) => typeof n.type === 'string').map((n) => flatStyle(n.props.style).minWidth);
    expect(widths.filter((w) => w != null && w >= 80)).toEqual([]);
  });

  test('clip check: with the redesign off a volume row keeps its badge', async () => {
    mockRedesign = false;
    const tree = await mount();
    const row = tree.root.findAll((n) => typeof n.type === 'string' && /^Chest, \d+ sets?, /.test(n.props.accessibilityLabel || ''));
    expect(row).toHaveLength(0);
    // The old row still draws its badge: a fixed-width box (minWidth 80) holding the verdict.
    const flatStyle = (st) => require('react-native').StyleSheet.flatten(st) || {};
    const badges = tree.root.findAll((n) => typeof n.type === 'string' && flatStyle(n.props.style).minWidth === 80);
    expect(badges.length).toBeGreaterThan(0);
    expect(badges[0].findAllByType(Text).length).toBeGreaterThan(0);
  });

  test('item 31: the encouragement line is one constant, drawn once under the heading on the redesigned path', () => {
    expect(SOURCE).toMatch(/const PROGRESSION_WIN_NOTE = 'Consistent small improvements are the foundation of long-term progress\.';/);
    // Used twice: once under the heading (redesigned), and per row only when the flag is off.
    expect(SOURCE).toMatch(/subtext=\{t\.redesign \? null : PROGRESSION_WIN_NOTE\}/);
    expect(SOURCE).toMatch(/t\.redesign && progressionWins\.length > 0 \? \(\s*<Text[^>]*>\{PROGRESSION_WIN_NOTE\}<\/Text>/);
  });
});
