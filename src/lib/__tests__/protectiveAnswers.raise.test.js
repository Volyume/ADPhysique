/**
 * A pregnancy or postnatal answer given while a cut is already saved: the target goes up to maintenance at once, through
 * the same path as under 18 and a low BMI (deficitHold.raise.test.js), and is never lowered (founder ruling, 24 Dec 2026).
 */
const mockStore = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k) => Promise.resolve(mockStore[k] ?? null)),
  setItem: jest.fn((k, v) => { mockStore[k] = v; return Promise.resolve(); }),
  removeItem: jest.fn((k) => { delete mockStore[k]; return Promise.resolve(); }),
}));
const mockDb = {};
jest.mock('../database', () => ({
  getOpenEdPatternFlag: jest.fn(() => Promise.resolve(null)),
  getNutritionTargets: jest.fn(() => Promise.resolve(mockDb.targets)),
  saveNutritionTargets: jest.fn((uid, t) => { mockDb.saved.push(t); mockDb.targets = { ...t }; return Promise.resolve('id'); }),
  getUserBodyProfile: jest.fn(() => Promise.resolve(mockDb.body)),
  getLatestBodyComposition: jest.fn(() => Promise.resolve(null)),
  getMorningWeights: jest.fn(() => Promise.resolve([{ weightKg: 70, loggedAt: Date.now() }])),
  getEffectiveMaintenanceMemo: jest.fn(() => Promise.resolve(null)),
  saveEffectiveMaintenanceMemo: jest.fn(),
}));
jest.mock('../food/db', () => ({ getRecentIntakeSummary: jest.fn(() => Promise.resolve({ avgKcal: null, daysLogged: 0, days: [] })) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { calculateNutritionTargets } = require('../nutritionEngine');
const { ageFromDateOfBirth } = require('../ageFromDateOfBirth');
const { enforceDeficitHold } = require('../energyChoiceEnforce');
const useAppStore = require('../../store/useAppStore').default;

const dateOfBirth = `${new Date().getFullYear() - 30}-01-01`;
const at = (goal) => calculateNutritionTargets({
  sex: 'female', heightCm: 168, weightKg: 70, activityLevel: 'moderate', ageYears: ageFromDateOfBirth(dateOfBirth, Date.now()), goal,
});
const given = (pregnancyAnswer, goal) => {
  const row = at(goal);
  Object.assign(mockDb, { saved: [], body: { sex: 'female', dateOfBirth, heightCm: 168 }, targets: { ...row, gdprConsented: 1, tdee: row.tdee } });
  useAppStore.setState({ user: { id: 'u1' }, userProfile: { daysPerWeek: 3, pregnancyAnswer } });
};

test.each(['pregnant', 'postnatal'])('%s: a saved cut goes up to maintenance', async (answer) => {
  given(answer, 'mild_cut');
  const { maintenanceKcal } = at('mild_cut');
  expect(mockDb.targets.targetKcal).toBeLessThan(maintenanceKcal);
  expect(await enforceDeficitHold('u1')).toBe('raised');
  expect(mockDb.targets.targetKcal).toBeGreaterThanOrEqual(maintenanceKcal - 5);
});

test('a surplus is left alone, and so is a cut with no answer', async () => {
  given('pregnant', 'lean_gain');
  await enforceDeficitHold('u1');
  expect(mockDb.saved).toHaveLength(0);
  given(null, 'mild_cut');
  expect(await enforceDeficitHold('u1')).toBe('not_held');
  expect(mockDb.saved).toHaveLength(0);
});
