/**
 * Screen mount harness: "MealPlanScreen carries no day-type control".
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
  useAppStore,
  mountScreen,
  unmountTree,
  STATE_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['MealPlanScreen']);

// ─── MealPlanScreen: ONE DAILY TRUTH (Campaign 17A, founder law) ─────────
//
// This block used to pin the "Training today?" per-day control: it rendered
// on a cycling plan and re-varianted the day through the service. The founder
// retired day-type cycling outright ("VOLYUME HAS THE SAME BASE CALORIE AND
// MACRO TARGET EVERY DAY"), so the control, the service call behind it and
// the day-type chip are all gone. These tests pin their absence against a
// REAL mount, including on a legacy stored plan that still carries the old
// schedule/variants/cycleDeltaKcal fields - a state on real devices today.

describe('MealPlanScreen carries no day-type control', () => {
  function findByLabel(tree, label) {
    const out = [];
    function visit(node) {
      if (!node || typeof node === 'string' || typeof node === 'number') return;
      if (node.props?.accessibilityLabel === label && node.props?.onPress) out.push(node);
      const c = node.children;
      if (Array.isArray(c)) c.forEach(visit); else if (c && typeof c === 'object') visit(c);
    }
    const root = tree.toJSON();
    if (Array.isArray(root)) root.forEach(visit); else visit(root);
    return out;
  }

  function collectStrings(node, out = []) {
    if (node == null) return out;
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out; }
    if (Array.isArray(node)) { node.forEach((n) => collectStrings(n, out)); return out; }
    if (node.children) collectStrings(node.children, out);
    return out;
  }

  // A LEGACY stored plan: it still carries the retired schedule, variants and
  // cycleDeltaKcal fields, exactly as a plan generated before 17A does.
  function makeLegacyPlanRecord() {
    const mkDay = (variant) => ({
      variant,
      slots: [{ slot: 'meal_1', name: 'Meal 1', totals: { kcal: 600, protein: 50, carbs: 60, fat: 15 } }],
      totals: { kcal: 600, protein: 50, carbs: 60, fat: 15 },
      withinTolerance: true,
    });
    return {
      id: 'plan-1',
      plan: {
        kind: 'week',
        schedule: ['training', 'rest'],
        days: [mkDay('training'), mkDay('rest')],
        variants: { training: { kcal: 2600 }, rest: { kcal: 2400 } },
        cycleDeltaKcal: 200,
        prefs: { diet: 'omnivore', mealsPerDay: 4 },
        targetSnapshot: { targetKcal: 2600, kcalMin: 2340, kcalMax: 2860, proteinG: 180 },
      },
    };
  }

  test('a legacy cycling plan renders no "Training today?" control and no day-type chip', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const service = require('../lib/food/mealPlanService');
    const orig = service.loadActiveMealPlan;
    service.loadActiveMealPlan = () => Promise.resolve(makeLegacyPlanRecord());
    let tree = null;
    try {
      const Screen = require('../screens/MealPlanScreen').default;
      const { tree: t, errors } = await mountScreen(Screen);
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
      expect(findByLabel(tree, 'Training today?: Training')).toEqual([]);
      expect(findByLabel(tree, 'Training today?: Rest')).toEqual([]);
      const text = collectStrings(tree.toJSON()).join(' | ');
      expect(text).not.toMatch(/Training day|Rest day|Training today/i);
      expect(text).not.toMatch(/Training days carry more carbs/i);
    } finally {
      unmountTree(tree);
      service.loadActiveMealPlan = orig;
    }
  });

  test('the service exposes no per-day training answer for the screen to call', () => {
    const service = require('../lib/food/mealPlanService');
    expect(service.answerTrainingTodayOnActivePlan).toBeUndefined();
  });
});
