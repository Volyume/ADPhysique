/**
 * Screen mount harness: "Pro screens mount without error".
 *
 * One group of the former single src/__tests__/screen-mount.test.js, split
 * out (LOC-397, roadmap P0-2) so each group runs in its own Jest module
 * registry and in parallel, and a failure in one group cannot empty the
 * screens of the next. The shared mocks, store reset and mount helpers are
 * src/__tests__/screenMountHarness.js; its header says what this harness
 * catches and what it does not. The screens this group mounts are loaded
 * below at module scope, outside the per-test budget
 * (src/__tests__/mountGuards.js says why). The tests are moved verbatim.
 */
const {
  mountScreen,
  unmountTree,
  bashTappables,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['NutritionTargetsScreen', 'SettingsDisplayScreen', 'ProGoalSetupScreen']);

describe('Pro screens mount without error', () => {
  test('NutritionTargetsScreen mounts on a fresh account', async () => {
    const Screen = require('../screens/NutritionTargetsScreen').default;
    const { tree, errors } = await mountScreen(Screen);
    try {
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally {
      unmountTree(tree);
    }
  });

  test('NutritionTargetsScreen, every tappable fires without throwing', async () => {
    const Screen = require('../screens/NutritionTargetsScreen').default;
    const { tree } = await mountScreen(Screen);
    try {
      const { count, failures } = await bashTappables(tree);
      expect(count).toBeGreaterThan(0);
      expect(failures).toEqual([]);
    } finally {
      unmountTree(tree);
    }
  });

  test('NutritionTargetsScreen mounts with previously-saved targets in the DB', async () => {
    // Simulate getNutritionTargets returning a partial row (the typical
    // shape after cloud restore: many derived fields are absent). We
    // monkey-patch the loaded module rather than jest.doMock+resetModules
    // because resetModules invalidates the React instance held by
    // react-test-renderer and breaks hooks.
    const database = require('../lib/database');
    const origGet = database.getNutritionTargets;
    const origGetBody = database.getUserBodyProfile;
    database.getNutritionTargets = () => Promise.resolve({
      id: 'nt1',
      userId: '901aeb17-b8f5-43b7-b0e7-b5375aaa68c4',
      bmr: 1700, tdee: 2600, targetKcal: 2900,
      proteinG: 200, carbsG: 350, fatG: 80,
      phase: 'lean gain', bmrMethod: 'mifflin', activityLevel: 'moderate',
      confidence: 'medium', warnings: [], gdprConsented: true,
      // Notably absent: proteinGPerKg, proteinGPerKgLbm, proteinBasis,
      // proteinApproach, goal, kcalMin, kcalMax, maintenanceKcal,
      // targetRateKgPerWeek. This is what really lands in the DB.
      createdAt: Date.now(), updatedAt: Date.now(),
    });
    database.getUserBodyProfile = () => Promise.resolve({
      sex: 'male', heightCm: 178, dateOfBirth: '1990-01-01',
    });
    let tree;
    try {
      const Screen = require('../screens/NutritionTargetsScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(tree).not.toBeNull();
      expect(result.errors).toEqual([]);
    } finally {
      unmountTree(tree);
      database.getNutritionTargets = origGet;
      database.getUserBodyProfile = origGetBody;
    }
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
describe('Hide numbers: the one switch, under Settings, Display', () => {
  const { act } = require('./screenMountHarness').TestRenderer;
  const useAppStore = require('../store/useAppStore').default;
  const { HIDE_NUMBERS_COPY } = require('../lib/hideNumbers');
  const theSwitch = (tree) => tree.root.findAll((n) => n.props?.accessibilityLabel === HIDE_NUMBERS_COPY.label && typeof n.props.onValueChange === 'function')[0];

  test('the goal form says it uses your last logged weight with no figure, at launch too, and can still be saved', async () => {
    const { figuresIn, drawnStrings } = require('./helpers/hiddenNumbers');
    const before = useAppStore.getState();
    const draw = async (state) => {
      useAppStore.setState({ user: before.user ?? { id: 'u1' }, bodyWeightUnits: 'kg', ...state });
      const { tree } = await mountScreen(require('../screens/ProGoalSetupScreen').default);
      const said = drawnStrings(tree).filter((s) => /last logged weight/.test(s)).join(' ');
      const figures = figuresIn(tree);
      unmountTree(tree);
      return { said, figures };
    };
    try {
      expect((await draw({ userProfile: { ...before.userProfile, weightKg: 80 } })).said).toContain('80 kg');
      const on = await draw({ userProfile: { ...before.userProfile, weightKg: 80, hideNumbers: true } });
      expect(on.said).toContain('last logged weight. Log a new weigh-in');
      expect(on.figures).toEqual([]);
      expect((await draw({ userProfile: null, numbersHiddenLastKnown: true })).figures).toEqual([]);
    } finally {
      useAppStore.setState({ user: before.user, userProfile: before.userProfile, bodyWeightUnits: before.bodyWeightUnits, numbersHiddenLastKnown: false });
    }
  });

  test('off by default; turning it on and off saves the profile with its time and nothing else', async () => {
    const saveLocalProfile = jest.fn(async (_id, profile) => { useAppStore.setState({ userProfile: profile }); });
    const before = useAppStore.getState();
    const profile = { ...before.userProfile, weightKg: 80 };
    useAppStore.setState({ user: before.user ?? { id: 'u1' }, userProfile: profile, saveLocalProfile });
    let tree;
    try {
      ({ tree } = await mountScreen(require('../screens/SettingsDisplayScreen').default));
      expect(theSwitch(tree).props.value).toBe(false);
      await act(async () => { await theSwitch(tree).props.onValueChange(true); });
      expect(saveLocalProfile.mock.calls[0][1]).toEqual({ ...profile, hideNumbers: true, hideNumbersAt: expect.any(Number) });
      expect(theSwitch(tree).props.value).toBe(true);
      await act(async () => { await theSwitch(tree).props.onValueChange(false); });
      expect(saveLocalProfile.mock.calls[1][1]).toEqual({ ...profile, hideNumbersAt: expect.any(Number) });
      expect(theSwitch(tree).props.value).toBe(false);
    } finally {
      unmountTree(tree);
      useAppStore.setState({ user: before.user, userProfile: before.userProfile, saveLocalProfile: before.saveLocalProfile });
    }
  });
});
