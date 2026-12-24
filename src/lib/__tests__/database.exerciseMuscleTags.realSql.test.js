/**
 * updateExerciseMetadata writes the muscle tags it is handed, and leaves them
 * alone when it is handed none (the re-derive's corrected exercises), against
 * the REAL database.js on an in-memory SQLite.
 */
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => raw.prepare(sql).run(...params),
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }) };
});
jest.mock('expo-sqlite');
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const dbm = require('../database');

test('muscle tags are rewritten only when handed over', async () => {
  await dbm.insertExerciseWithId('ex-1', { name: 'Reverse Plank', primaryMuscle: 'abs', secondaryMuscles: [] });
  const row = async () => (await dbm.getAllExercises()).find((e) => e.id === 'ex-1');

  await dbm.updateExerciseMetadata('ex-1', { equipmentCategory: 'bodyweight' });
  expect(await row()).toMatchObject({ primaryMuscle: 'abs', secondaryMuscles: [] });

  await dbm.updateExerciseMetadata('ex-1', { primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings', 'abs'] });
  expect(await row()).toMatchObject({ primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings', 'abs'] });
});
