/**
 * Owner order 19 Dec 2026: re-pointed for the decision panel's label above the panel and its buttons under it.
 *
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
 *
 * RE-PINNED (LOC-866, LOC-855 piece 9, F-136), then RE-PINNED AGAIN (LOC-978, render pass 2, R1 and R2): the redesign
 * flag is permanently on, so the "flag off" pins (old title, fixed-width badge) are removed with the dead branch
 * they pinned. LOC-866 lifted each band into a header over a run of muscles; the approved review draws ONE list in
 * which every muscle carries its own band as its second line (src/preview/b/coach/Review.js), so the volume row
 * prints its band under its name again. "What went well" is one tick throughout and no line under a row; the
 * encouragement line is said once under the heading in every case.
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
  getWeeklySessionStats: jest.fn(() => Promise.resolve({ completed: 1 })),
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
async function mount(route) {
  let tree;
  await act(async () => { tree = create(<CoachReviewScreen route={route} />); });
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

// LOC-1002: load CoachReviewScreen and the modules it requires lazily here, while Jest
// collects the file, not inside a test's budget. Measured cold in its own process:
// 2.8 s in its first test, against the 5 s default. After every mock and fixture above, so
// the screen sees the same modules a test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../CoachReviewScreen'));
// Three modules the first mount reaches two levels down, which the one-level
// preload above does not load (the same three CoachReviewScreen.week.test.js
// loads by hand). Measured: with them the first test takes 0.1 s, without
// them 2.4 to 3.2 s.
require('../../lib/exercise/lookup');
require('../../lib/effectiveLandmarks');
require('../../lib/library/authoredCoachIO');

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
    const tree = await mount({ params: { weekStart: mockNow } });
    expect(texts(tree)).toContain('Coaching review');
    expect(texts(tree)).not.toContain('Weekly volume review');
  });

  test('LOC-1118 (R186): opened from Recovery with no week and no decision, it carries that row\'s own name', async () => {
    const tree = await mount();
    expect(texts(tree)).toContain('Weekly volume review');
    expect(texts(tree)).not.toContain('Coaching review');
  });

  test('item 64: the stats row wraps whole cells, each sized by its own content, with no divider', async () => {
    const tree = await mount();
    const flatStyle = (s) => require('react-native').StyleSheet.flatten(s) || {};
    // A section heading row also wraps (SectionHeader), so the stats row is the wrapping row whose children are auto-basis cells.
    const row = tree.root.findAll((n) => typeof n.type === 'string' && flatStyle(n.props.style).flexWrap === 'wrap' && flatStyle(n.props.style).flexDirection === 'row'
      && n.children.some((c) => typeof c !== 'string' && flatStyle(c.props.style).flexBasis === 'auto'));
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

  test('R1 clip check (360 wide, 2.0x): every muscle carries its own band as its second line, in whole words, with no fixed-width badge', async () => {
    const tree = await mount();
    const flatStyle = (st) => require('react-native').StyleSheet.flatten(st) || {};
    const row = tree.root.findAll((n) => typeof n.type === 'string' && /^Chest, \d+ sets?, /.test(n.props.accessibilityLabel || ''));
    expect(row.length).toBeGreaterThan(0);
    const label = row[0].props.accessibilityLabel;
    const verdict = label.split(', ').slice(2).join(', ');
    // The row holds the name, the count and, under them, its band: the band is the muscle's second line.
    const rowTexts = row[0].findAllByType(Text).map((n) => String(n.props.children));
    expect(rowTexts).toContain(verdict);
    expect(rowTexts[rowTexts.length - 1]).toBe(verdict);
    const widths = row[0].findAll((n) => typeof n.type === 'string').map((n) => flatStyle(n.props.style).minWidth);
    expect(widths.filter((w) => w != null && w >= 80)).toEqual([]);
  });

 test('item 31: the encouragement line is one constant, drawn once under the heading', () => {
    expect(SOURCE).toMatch(/const PROGRESSION_WIN_NOTE = 'Consistent small improvements are the foundation of long-term progress\.';/);
    expect(SOURCE.match(/PROGRESSION_WIN_NOTE/g)).toHaveLength(2); // the constant and its one use
    expect(SOURCE).toMatch(/progressionWins\.length > 0 \? <Type role="sub" tone="muted">\{PROGRESSION_WIN_NOTE\}<\/Type> : null/);
  });

  test('F-136: the week is written as the weekly check-in writes it; R1: a band is never lifted into a header over a run of muscles', async () => {
    const { formatWeekRange, getCurrentWeekStart } = require('../../lib/checkinDerive');
    const tree = await mount();
    const t = texts(tree);
    expect(t).toContain(formatWeekRange(getCurrentWeekStart()));
    expect(t.some((x) => /\b\d{4}$/.test(x) && /–/.test(x))).toBe(false); // no year tacked on, as the check-in has none
    // Every muscle row holds its band, so there is no stand-alone band line between rows in the list.
    const list = tree.root.findAll((n) => typeof n.type === 'string' && /, \d+ sets?, /.test(n.props.accessibilityLabel || ''));
    expect(list.length).toBeGreaterThan(0);
    for (const row of list) {
      const band = row.props.accessibilityLabel.split(', ').slice(2).join(', ');
      expect(row.findAllByType(Text).map((n) => String(n.props.children))).toContain(band);
    }
  });

  test('R2: "What went well" is one tick throughout and carries no line under any row', async () => {
    const tree = await mount();
    const iconNames = tree.root.findAll((n) => n.props && typeof n.props.name === 'string' && ['check', 'trendUp'].includes(n.props.name)).map((n) => n.props.name);
    expect(iconNames).not.toContain('trendUp');
    expect(SOURCE).not.toMatch(/icon="trendUp"/);
    // The one producer of the list gives rows with text only, never a sub-line.
    const { wentWellRows } = require('../CoachReviewScreen');
    const rows = wentWellRows([{ label: 'Usual range for growth', names: ['Back', 'Glutes'] }], [{ exerciseName: 'Bench Press', detail: 'heavier weight this week' }]);
    expect(rows.map((r) => r.text)).toEqual(['Back and Glutes · usual range for growth', 'Bench Press · heavier weight this week']);
    for (const r of rows) expect(Object.keys(r).sort()).toEqual(['key', 'text']);
  });

  test('F-136: no comma splice in the empty "what stood out" line', async () => {
    const tree = await mount();
    for (const line of texts(tree)) expect(line).not.toMatch(/Nothing to flag[^.]*, your training/);
  });
});
