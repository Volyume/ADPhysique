/**
 * Screen mount harness: Adjust training plan after LOC-1206 (reviewer round, 17 Dec 2026).
 *
 * What this pins, against a REAL mount of PlanUpdateScreen (the shared mocks and store reset are
 * src/__tests__/screenMountHarness.js):
 *  - F-061: a kettlebell-only profile is stored as equipment 'home_gym' with the tick
 *    'kettlebells'. The screen seeds its answer from the saved ticks, and (ruling of 17 Dec) a
 *    kettlebell-only or band-only tick rebuilds from the ticks like any other: the library kit plan
 *    is a separate extra button, never the only route.
 *  - F-141: a person whose coaching is not set up (quick start) gets no Goal picker, only the
 *    closed note, and the producer refuses them (goalPhaseSave.test.js).
 *  - F-141: a goal-only change saves without a plan rebuild or preview.
 * Each of these fails on the code before this round.
 */
const mockSaveGoalPhase = jest.fn();
const mockPreviewGoalPhase = jest.fn();
jest.mock('../lib/goalPhaseSave', () => ({
  ...jest.requireActual('../lib/goalPhaseSave'),
  saveGoalPhase: (...a) => mockSaveGoalPhase(...a),
  previewGoalPhase: (...a) => mockPreviewGoalPhase(...a),
  currentProteinApproach: async () => 'optimised',
}));

const {
  useAppStore, TestRenderer, mountScreen, unmountTree, STATE_VARIANTS, preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['PlanUpdateScreen']);

function strings(node, out = []) {
  if (node == null) return out;
  if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out; }
  if (Array.isArray(node)) { node.forEach((n) => strings(n, out)); return out; }
  if (node.children) strings(node.children, out);
  return out;
}
const textOf = (tree) => strings(tree.toJSON()).join(' | ');

const PROFILE = {
  firstName: 'Test', sex: 'male', age: 30, heightCm: 180, weightKg: 85, experience: 'intermediate',
  daysPerWeek: 4, sessionLengthMinutes: 60, trainingGoal: null, trainingPhase: 'lean_gain',
  equipment: 'full_gym', equipmentItems: ['barbell', 'dumbbells', 'cables', 'machines'],
};

async function mountWith(profile) {
  useAppStore.setState({ ...STATE_VARIANTS[0].state, userProfile: profile });
  const Screen = require('../screens/PlanUpdateScreen').default;
  return mountScreen(Screen);
}

describe('PlanUpdateScreen: kettlebell-only and band-only ticks rebuild from what is ticked (F-061, ruled 17 Dec)', () => {
  const pressByLabel = (tree, label) => tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];

  test('kettlebells stored as home_gym: the rebuild review is the main action, the library plan a separate extra', async () => {
    const { tree } = await mountWith({ ...PROFILE, equipment: 'home_gym', equipmentItems: ['kettlebells'] });
    try {
      const text = textOf(tree);
      expect(text).toMatch(/Review my plan changes/);
      expect(text).toMatch(/Add the kettlebell plan instead/);
      expect(text).toMatch(/rebuilt from the kit you ticked/);
    } finally { unmountTree(tree); }
  });

  test('bands stored as bodyweight: the same, with the band plan as the extra', async () => {
    const { tree } = await mountWith({ ...PROFILE, equipment: 'bodyweight', equipmentItems: ['bands'] });
    try {
      const text = textOf(tree);
      expect(text).toMatch(/Review my plan changes/);
      expect(text).toMatch(/Add the band plan instead/);
    } finally { unmountTree(tree); }
  });

  test('pressing Review with only kettlebells ticked reaches the planner with the ticks, and never installs a library plan', async () => {
    const planAutoGen = require('../lib/planAutoGen');
    const startWithPlan = require('../lib/startWithPlan');
    const dry = jest.spyOn(planAutoGen, 'generatePlanDryRun').mockResolvedValue({
      ok: false, refusal: { reason: 'kit_too_small', detail: 'a week of training cannot be built from kettlebells alone' },
    });
    const install = jest.spyOn(startWithPlan, 'installLibraryPlanForKit').mockResolvedValue({ ok: true, planName: 'x' });
    const { tree } = await mountWith({ ...PROFILE, equipment: 'home_gym', equipmentItems: ['kettlebells'] });
    try {
      await TestRenderer.act(async () => { await pressByLabel(tree, 'Review my plan changes').props.onPress(); });
      expect(dry).toHaveBeenCalledTimes(1);
      expect(dry.mock.calls[0][1].equipmentItems).toEqual(['kettlebells']);
      expect(install).not.toHaveBeenCalled();
    } finally { unmountTree(tree); dry.mockRestore(); install.mockRestore(); }
  });

  test('the library kit plan is still one tap away, through its own button', async () => {
    const startWithPlan = require('../lib/startWithPlan');
    const install = jest.spyOn(startWithPlan, 'installLibraryPlanForKit').mockResolvedValue({ ok: false, error: 'cancelled' });
    const { tree } = await mountWith({ ...PROFILE, equipment: 'home_gym', equipmentItems: ['kettlebells'] });
    try {
      await TestRenderer.act(async () => { await pressByLabel(tree, 'Add the kettlebell plan instead').props.onPress(); });
      expect(install).toHaveBeenCalledTimes(1);
      expect(install.mock.calls[0][1].kit).toBe('kettlebell');
    } finally { unmountTree(tree); install.mockRestore(); }
  });

  test('a full-gym profile has no library extra', async () => {
    const { tree } = await mountWith(PROFILE);
    try {
      const text = textOf(tree);
      expect(text).toMatch(/Review my plan changes/);
      expect(text).not.toMatch(/plan instead/);
    } finally { unmountTree(tree); }
  });
});

// RE-PINNED 2026-12-20 (design round 5, V5-005): Goal is a value row opening a ChoiceSheet (title Goal, onSelect), not a Dropdown (onChange).
describe('PlanUpdateScreen and the coaching set-up gate (F-141)', () => {
  test('a quick-start person sees the closed note, not a Goal picker', async () => {
    const { tree } = await mountWith({ ...PROFILE, coachingDeferred: true });
    try {
      expect(textOf(tree)).toMatch(/Coaching isn't set up yet\. You can set it up from the Coach tab\./);
      expect(tree.root.findAll((n) => n.props?.label === 'Goal' && typeof n.props.onPress === 'function')).toHaveLength(0);
    } finally { unmountTree(tree); }
  });

  test('a set-up person sees the Goal picker', async () => {
    const { tree } = await mountWith(PROFILE);
    try {
      expect(tree.root.findAll((n) => n.props?.title === 'Goal' && typeof n.props.onSelect === 'function').length).toBeGreaterThan(0);
    } finally { unmountTree(tree); }
  });
});

describe('PlanUpdateScreen goal-only change (F-141)', () => {
  // RE-PINNED 2026-12-24 (trust fault): this button opens a review and saves nothing; the review saves.
  test('changing only the goal opens the review without a plan rebuild, and saves nothing yet', async () => {
    mockSaveGoalPhase.mockReset();
    mockPreviewGoalPhase.mockReset();
    mockPreviewGoalPhase.mockResolvedValue({
      heldReason: null,
      updatedProfile: { ...PROFILE, trainingPhase: 'cut', proteinApproach: 'optimised' },
      previousProfile: { goal: null, phase: 'lean_gain', approach: 'optimised' },
      previousTargets: { targetKcal: 2800 },
      nextTargets: { targetKcal: 2200 },
    });
    const planAutoGen = require('../lib/planAutoGen');
    const dry = jest.spyOn(planAutoGen, 'generatePlanDryRun');
    const { tree } = await mountWith(PROFILE);
    try {
      const goal = tree.root.findAll((n) => n.props?.title === 'Goal' && typeof n.props.onSelect === 'function')[0];
      await TestRenderer.act(async () => { goal.props.onSelect('cut'); });
      const text = textOf(tree);
      expect(text).toMatch(/Review my goal change/);
      expect(text).not.toMatch(/Review my plan changes/);
      expect(text).toMatch(/Your plan stays as it is/);
      const press = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Review my goal change' && typeof n.props.onPress === 'function')[0];
      await TestRenderer.act(async () => { await press.props.onPress(); });
      expect(mockPreviewGoalPhase).toHaveBeenCalledTimes(1);
      expect(mockPreviewGoalPhase.mock.calls[0][0].selectedPhase).toBe('cut');
      expect(mockSaveGoalPhase).not.toHaveBeenCalled();
      expect(dry).not.toHaveBeenCalled();
    } finally { unmountTree(tree); dry.mockRestore(); }
  });

  test('days and goal together keep the rebuild button', async () => {
    const { tree } = await mountWith(PROFILE);
    try {
      const goal = tree.root.findAll((n) => n.props?.title === 'Goal' && typeof n.props.onSelect === 'function')[0];
      const days = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Training days per week' && typeof n.props.onChange === 'function')[0];
      await TestRenderer.act(async () => { goal.props.onSelect('cut'); days.props.onChange(5); });
      const text = textOf(tree);
      expect(text).toMatch(/Review my plan changes/);
      expect(text).not.toMatch(/Review my goal change/);
    } finally { unmountTree(tree); }
  });
});
