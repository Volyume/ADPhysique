/**
 * seedRoutines.concurrent.test.js - LOC-1117.
 *
 * What this pins: two callers of seedRoutinesIfNeeded at the same time (Today
 * and the Plan library both call it on open) must seed the library ONCE. The
 * name dedupe reads the library before it writes, so two overlapping runs both
 * saw an empty library and created every plan twice (the Plan library drew
 * each plan twice). Overlapping calls now share one run.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = {};
  return {
    getItem: jest.fn(async (k) => (k in store ? store[k] : null)),
    setItem: jest.fn(async (k, v) => { store[k] = v; }),
    removeItem: jest.fn(async (k) => { delete store[k]; }),
  };
});
jest.mock('../seedExercises', () => ({ exercisesReady: jest.fn(async () => {}) }));

const mockLib = [];
jest.mock('../database', () => ({
  getAllExercises: jest.fn(async () => []),
  renameLegacyAuthoredPlans: jest.fn(async () => 0),
  getLibraryPlans: jest.fn(async () => { await new Promise((r) => setTimeout(r, 5)); return mockLib.slice(); }),
  getRoutinesForPlan: jest.fn(async () => []),
  getRoutineExercisesWithDetails: jest.fn(async () => []),
  createProgramme: jest.fn(async (uid, name) => { await new Promise((r) => setTimeout(r, 1)); const p = { id: `p${mockLib.length}`, name }; mockLib.push(p); return p; }),
  createRoutine: jest.fn(async () => ({ id: 'r' })),
  addExerciseToRoutine: jest.fn(async () => ({})),
}));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { seedRoutinesIfNeeded } = require('../seedRoutines');

test('two overlapping seed calls create each library plan once', async () => {
  await Promise.all([seedRoutinesIfNeeded('user-1'), seedRoutinesIfNeeded('user-1')]);
  const names = mockLib.map((p) => p.name);
  expect(names.length).toBeGreaterThan(0);
  expect(new Set(names).size).toBe(names.length);
});
