/**
 * useAddLibraryPlan (LOC-864, piece 7; F-147, F-148). Written to FAIL against the three-button system alert the
 * library and the plan preview each carried a copy of:
 *  - the sheet names the plan, names the plan it REPLACES, lists the week and says what a start means;
 *  - "Add and start this plan" copies, confirms a mid-block switch, activates with a block, toasts and goes back;
 *  - "Save for later" only copies; a refused mid-block confirm goes back without activating;
 *  - one synchronous guard: a second tap while an add runs does nothing (the old preview copy had none);
 *  - the library screen no longer commits at all (card tap is the preview; commit lives in the preview).
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()), notificationAsync: jest.fn(() => Promise.resolve()), selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' }, NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
const mockToast = { show: jest.fn() };
jest.mock('../../components/Toast', () => ({ useToast: () => mockToast }));
jest.mock('../../components/BottomSheet', () => ({ __esModule: true, default: ({ visible, children }) => (visible ? children : null) }));
jest.mock('../../components/ExerciseConflictSheet', () => ({ __esModule: true, default: () => null }));
jest.mock('../../lib/database', () => ({
  copyPlanFromLibrary: jest.fn(async () => ({ id: 'copy-1' })),
  activatePlanWithBlock: jest.fn(async () => {}),
  getActiveBlock: jest.fn(async () => null),
  updateRoutineExerciseExercise: jest.fn(async () => {}),
  recordExerciseSwap: jest.fn(async () => {}),
}));
jest.mock('../../lib/exercise/intent', () => ({
  loadExerciseIntentState: jest.fn(async () => ({})),
  findPlanIntentConflicts: jest.fn(async () => []),
}));
jest.mock('../../lib/planSwitch', () => ({ confirmPlanSwitchMidBlock: jest.fn(async () => true) }));

const db = require('../../lib/database');
const { confirmPlanSwitchMidBlock } = require('../../lib/planSwitch');
const useAddLibraryPlan = require('../useAddLibraryPlan').default;

const PLAN = { id: 'lib-1', name: 'Upper Lower 4×/week', tags: '' };
let api;
const nav = { goBack: jest.fn() };

function Harness() {
  api = useAddLibraryPlan({ navigation: nav, userId: 'u1' });
  return api.addElement;
}
function texts(tree) {
  const out = [];
  (function walk(n) {
    if (n == null) return;
    if (typeof n === 'string') { out.push(n); return; }
    (n.children || []).forEach(walk);
  })(tree.toJSON());
  return out.join(' | ');
}
function press(tree, label) {
  const node = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  expect(node).toBeTruthy();
  return act(async () => { await node.props.onPress(); });
}
beforeEach(() => { jest.clearAllMocks(); });

async function open(context) {
  let tree;
  await act(async () => { tree = create(<Harness />); });
  await act(async () => { api.requestAdd(PLAN, context); });
  return tree;
}

test('the sheet names the plan, the plan it replaces, the week and what a start means', async () => {
  const tree = await open({ currentPlanName: 'Push Pull Legs 3×/week', workouts: [{ name: 'Upper A', detail: '6 exercises' }, { name: 'Lower A', detail: '5 exercises' }] });
  const t = texts(tree);
  expect(t).toContain('Upper Lower');
  expect(t).toContain('Adding and starting it replaces "Push Pull Legs" as your active plan. That plan stays in Previous plans.');
  expect(t).toContain('Upper A · 6 exercises');
  expect(t).toContain('Lower A · 5 exercises');
  expect(t).toMatch(/training block/i);
});

test('with no active plan it does not claim to replace anything', async () => {
  const tree = await open({ currentPlanName: null, workouts: [] });
  expect(texts(tree)).not.toContain('replaces');
});

test('Add and start: copy, mid-block confirm, activation with a block, toast, back', async () => {
  const tree = await open({});
  await press(tree, 'Add and start this plan');
  expect(db.copyPlanFromLibrary).toHaveBeenCalledWith('lib-1', 'u1');
  expect(confirmPlanSwitchMidBlock).toHaveBeenCalled();
  expect(db.activatePlanWithBlock).toHaveBeenCalledWith('u1', 'copy-1', 'Upper Lower');
  expect(mockToast.show).toHaveBeenCalledWith('"Upper Lower" is now your active plan', { variant: 'success' });
  expect(nav.goBack).toHaveBeenCalled();
});

test('a refused mid-block confirm goes back and does not activate', async () => {
  confirmPlanSwitchMidBlock.mockResolvedValueOnce(false);
  const tree = await open({});
  await press(tree, 'Add and start this plan');
  expect(db.activatePlanWithBlock).not.toHaveBeenCalled();
  expect(nav.goBack).toHaveBeenCalled();
});

test('Save for later only copies', async () => {
  const tree = await open({});
  await press(tree, 'Save for later');
  expect(db.copyPlanFromLibrary).toHaveBeenCalledTimes(1);
  expect(db.activatePlanWithBlock).not.toHaveBeenCalled();
  expect(nav.goBack).toHaveBeenCalled();
});

test('a failed copy says so calmly and activates nothing', async () => {
  db.copyPlanFromLibrary.mockRejectedValueOnce(new Error('disk'));
  const tree = await open({});
  await press(tree, 'Add and start this plan');
  expect(mockToast.show).toHaveBeenCalledWith('Could not set your active plan. Please try again.', { variant: 'error' });
  expect(db.activatePlanWithBlock).not.toHaveBeenCalled();
});

test('one synchronous guard: a second add while one runs does nothing', async () => {
  let release;
  db.copyPlanFromLibrary.mockImplementationOnce(() => new Promise((r) => { release = () => r({ id: 'copy-1' }); }));
  const tree = await open({});
  const node = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Add and start this plan' && typeof n.props.onPress === 'function')[0];
  await act(async () => { node.props.onPress(); node.props.onPress(); });
  expect(db.copyPlanFromLibrary).toHaveBeenCalledTimes(1);
  await act(async () => { release(); });
});

test('the library card no longer commits: no add buttons, no copy or activation in the screen', () => {
  const lib = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'PlanLibraryScreen.js'), 'utf8');
  expect(lib).not.toContain('copyPlanFromLibrary');
  expect(lib).not.toContain('activatePlanWithBlock');
  expect(lib).not.toContain('Add to my plans');
  expect(lib).not.toContain('title="Preview plan"');
  const detail = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'PlanDetailScreen.js'), 'utf8');
  expect(detail).toContain('useAddLibraryPlan');
  expect(detail).not.toContain('await copyPlanFromLibrary');
});
