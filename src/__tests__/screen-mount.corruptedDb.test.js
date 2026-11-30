/**
 * Screen mount harness: "Stress: screens render against corrupted DB shapes".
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
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens([
  'HomeScreen',
  'NutritionTargetsScreen',
  'YouScreen',
]);

// ─── Stress: corrupted / unusual data shapes from the DB ────────────────
//
// What happens when getWorkouts() returns one workout with missing
// fields, when an exercise has no name, when set_count is NaN, when
// the cloud restore inserted a row with target_kcal=null but
// gdpr_consented=true? These are realistic post-restore shapes.

describe('Stress: screens render against corrupted DB shapes', () => {
  test('NutritionTargets: row with null targetKcal does not crash render', async () => {
    const database = require('../lib/database');
    const orig = database.getNutritionTargets;
    database.getNutritionTargets = () => Promise.resolve({
      id: 'nt1', userId: 'u1',
      bmr: null, tdee: null, targetKcal: null,
      proteinG: null, carbsG: null, fatG: null,
      phase: null, bmrMethod: null, activityLevel: null,
      confidence: null, warnings: null, gdprConsented: true,
      createdAt: 0, updatedAt: 0,
    });
    try {
      const Screen = require('../screens/NutritionTargetsScreen').default;
      const { tree, errors } = await mountScreen(Screen);
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally {
      database.getNutritionTargets = orig;
    }
  });

  test('HomeScreen: getAllExercises returns rows with null names', async () => {
    const database = require('../lib/database');
    const orig = database.getAllExercises;
    database.getAllExercises = () => Promise.resolve([
      { id: 'e1', name: null, primaryMuscle: 'chest' },
      { id: 'e2', name: 'Squat', primaryMuscle: null },
      { id: 'e3', name: '', primaryMuscle: 'quads' },
    ]);
    try {
      const Screen = require('../screens/HomeScreen').default;
      const { tree, errors } = await mountScreen(Screen);
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally {
      database.getAllExercises = orig;
    }
  });

  test('Coach (Your progress): empty data set renders without crashing', async () => {
    const database = require('../lib/database');
    const orig = {
      getAllWorkouts: database.getAllWorkouts,
      getCompletedWorkoutSets: database.getCompletedWorkoutSets,
    };
    database.getAllWorkouts = () => Promise.resolve([]);
    database.getCompletedWorkoutSets = () => Promise.resolve([]);
    try {
      const Screen = require('../screens/YouScreen').default;
      const { tree, errors } = await mountScreen(Screen);
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally {
      Object.assign(database, orig);
    }
  });

  test('Coach (Your progress): dataset with one workout and one set', async () => {
    const database = require('../lib/database');
    const orig = {
      getAllWorkouts: database.getAllWorkouts,
      getCompletedWorkoutSets: database.getCompletedWorkoutSets,
    };
    database.getAllWorkouts = () => Promise.resolve([{
      id: 'w1', userId: 'u1', startedAt: Date.now() - 86400000,
      endedAt: Date.now() - 86400000 + 3600000, durationMinutes: 60,
      isCompleted: 1, setCount: 1, totalVolume: 600,
    }]);
    database.getCompletedWorkoutSets = () => Promise.resolve([{
      id: 's1', userId: 'u1', workoutId: 'w1', exerciseId: 'e1',
      setNumber: 1, setType: 'straight', actualReps: 10, weight: 60,
    }]);
    try {
      const Screen = require('../screens/YouScreen').default;
      const { tree, errors } = await mountScreen(Screen);
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally {
      Object.assign(database, orig);
    }
  });
});
