/**
 * The logger journey and the personal-best indicator (LOC-742 Step 5; review items
 * 15 and the journey test of plan Step 5), rendered with the redesign palette over
 * the REAL SetTable and SetRow, the real record engine (detectPR) and the real session
 * report. Presentation only: nothing here changes how a set is logged.
 *
 *  - PR indicator (15): of two logged sets, the one that only matches the best set
 *    shows NO record flag; the strictly heavier one shows it. The flag is SetRow's
 *    own line under the row (testID volyume-record-flag: an amber dot and the words
 *    "Personal best", LOC-863), not a "PR" under the set number. The `record` prop is
 *    derived exactly as ActiveWorkoutScreen derives it (a detected PR carries the set's
 *    id), which a source guard pins.
 *  - Journey: sets ticked in the table, the finish dialog's count line and the
 *    summary's figures all come from the same logged sets, so they cannot disagree:
 *    the ticked rows equal the dialog's set count, and the summary params carry the
 *    same counts and the tonnage of exactly what was logged.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const SetTable = require('../SetTable').default;
const { detectPR } = require('../../../../lib/algorithms');
const { buildSessionReport, sessionSummaryParams } = require('../../../../lib/sessionReport');
const { buildExerciseLookup } = require('../../../../lib/exercise/lookup');

const EX = { id: 'incline', name: 'Incline Dumbbell Press', primaryMuscle: 'chest', exerciseType: 'weight_reps', loadSemantics: 'total' };
const LOOKUP = buildExerciseLookup([EX]);
// What the person has done on this lift before today (the best set is 34 kg x 8).
const HISTORY = [
  { weight: 30, actualReps: 10 },
  { weight: 32, actualReps: 9 },
  { weight: 34, actualReps: 8 },
];

/** The two sets ticked today, in order: the first matches the best set, the second beats it. */
const TICKED = [
  { id: 's1', workoutId: 'w1', exerciseId: 'incline', weight: 34, actualReps: 8, setType: 'straight' },
  { id: 's2', workoutId: 'w1', exerciseId: 'incline', weight: 36, actualReps: 8, setType: 'straight' },
];

/** The screen's own order of work: each logged set is compared with the history plus the sets already logged today. */
function detectAsLogged() {
  const detected = [];
  TICKED.forEach((set, i) => {
    const prs = detectPR(set, [...HISTORY, ...TICKED.slice(0, i)], EX, 'kg');
    prs.forEach((pr) => detected.push({ ...pr, setId: set.id }));
  });
  return detected;
}

function rowsFor(detected) {
  return TICKED.map((s, i) => ({
    id: s.id,
    marker: i + 1,
    last: null,
    wells: { weight: s.weight, reps: s.actualReps, state: 'logged' },
    check: 'logged',
    // The exact derivation of ActiveWorkoutScreen.js (logged rows).
    record: detected.some((pr) => pr.setId === s.id),
    testIDs: { row: `row-${s.id}` },
  }));
}

function render(rows) {
  let tree;
  act(() => { tree = create(<SetTable rows={rows} columnsLabel={{ weight: 'kg' }} />); });
  return tree;
}
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const recordMarks = (node) => node.findAll((n) => typeof n.type === 'string' && n.props.testID === 'volyume-record-flag');
const wordsOf = (node) => (node == null ? '' : typeof node === 'string' ? node : [].concat(node.children || []).map(wordsOf).join(''));

describe('the personal-best indicator (item 15)', () => {
  test('a set that only matches the best set shows no record mark; a strictly heavier one shows it', () => {
    const detected = detectAsLogged();
    expect(detected.map((p) => p.setId)).not.toContain('s1');
    expect(detected.map((p) => p.setId)).toContain('s2');
    const tree = render(rowsFor(detected));
    const tie = hosts(tree, (p) => p.testID === 'row-s1')[0];
    const better = hosts(tree, (p) => p.testID === 'row-s2')[0];
    expect(recordMarks(tie)).toHaveLength(0);
    const flags = recordMarks(better);
    expect(flags).toHaveLength(1);
    // The words carry it (greyscale safe): "Personal best", with its own spoken label.
    expect(wordsOf(flags[0])).toBe('Personal best');
    expect(flags[0].props.accessibilityLabel).toBe('Set 2 is a personal best');
    // The retired mark: no "PR" text under the set number on either row.
    expect(tree.root.findAll((n) => n.type === 'Text' && n.props.children === 'PR')).toHaveLength(0);
  });

  test('the logger derives a row\'s record flag from the detected PR that carries the set\'s id', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', '..', '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');
    expect(src).toMatch(/record: detectedPRs\.some\(\(pr\) => pr\.setId === s\.id\),/);
  });
});

describe('journey: ticked sets, the finish dialog and the summary agree', () => {
  test('two ticked rows, a dialog that says two sets, a summary of exactly what was logged', () => {
    const tree = render(rowsFor(detectAsLogged()));
    const ticked = hosts(tree, (p) => /^Set \d+ logged$/.test(p.accessibilityLabel || '') && p.accessibilityRole === 'button');
    expect(ticked).toHaveLength(TICKED.length);

    const report = buildSessionReport(TICKED, LOOKUP);
    expect(report.setCount).toBe(ticked.length);
    expect(report.exerciseCount).toBe(1);

    // The dialog's sentence is built by this template in ActiveWorkoutScreen.js (pinned below).
    // RE-POINTED (release audit N-03): the prompt counts working sets, as the summary does (here 2 either way).
    const setWord = report.workingSetCount === 1 ? 'set' : 'sets';
    const exerciseWord = report.exerciseCount === 1 ? 'exercise' : 'exercises';
    expect(`You have logged ${report.workingSetCount} ${setWord} across ${report.exerciseCount} ${exerciseWord}.`).toBe('You have logged 2 sets across 1 exercise.');

    const summary = sessionSummaryParams({ id: 'w1' }, TICKED, LOOKUP);
    expect(summary.setCount).toBe(report.setCount);
    expect(summary.exerciseCount).toBe(report.exerciseCount);
    expect(summary.workingSetCount).toBe(2);
    expect(summary.tonnage).toBe(34 * 8 + 36 * 8);
    expect(summary.exerciseNames).toEqual(['Incline Dumbbell Press']);
  });

  test('the finish dialog counts the logged sets with the template the journey uses', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', '..', '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');
    expect(src).toMatch(/const confirmReport = buildSessionReport\(confirmSets, confirmLookup\);/);
    expect(src).toMatch(/`You have logged \$\{confirmReport\.workingSetCount\} \$\{setWord\} across \$\{confirmReport\.exerciseCount\} \$\{exerciseWord\}\.`/);
  });
});
