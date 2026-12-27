/** Engine review 2026-12-24: the record tally on an assistance machine at 0 kg of help, and past a mistyped load. */
import fs from 'fs';
import path from 'path';
import { stripAutoNotes } from '../checkinDerive';

jest.mock('expo-sqlite');
const { db, getPRCountInWindow } = require('../database');

let conn;
beforeEach(async () => { conn = await db(); conn.getAllAsync.mockReset(); });
const count = async (now, prior) => {
  conn.getAllAsync.mockResolvedValueOnce(now).mockResolvedValueOnce(prior);
  return getPRCountInWindow('u1', 1000, 2000);
};
const as = (weight, reps = 8) => ({ exerciseId: 'dip', weight, reps, setType: 'straight', loadSemantics: 'assisted' });
const bar = (weight, reps = 8) => ({ exerciseId: 'bench', weight, reps, setType: 'straight', loadSemantics: 'total' });

test('no assistance at all is a record over 10 kg of help, and 0 then 10 is not', async () => {
  expect(await count([as(0)], [as(10)])).toBe(1);
  expect(await count([as(10)], [as(0)])).toBe(0);
  expect(await count([as(null)], [as(10)])).toBe(0);
});
test('both queries let a 0 through for an assistance machine only', async () => {
  await count([as(0)], [as(10)]);
  for (const [sql] of conn.getAllAsync.mock.calls) {
    expect(sql).toMatch(/ws\.weight > 0 OR \(ws\.weight = 0 AND COALESCE\(ce\.load_semantics, e\.load_semantics, 'total'\) = 'assisted'\)/);
    expect(sql).not.toMatch(/ws\.weight IS NOT NULL AND ws\.weight > 0/);
  }
});
test('one 1,000 kg set in the past does not hide a real record', async () => {
  expect(await count([bar(105)], [bar(1000), bar(90), bar(95), bar(100)])).toBe(1);
  expect(await count([bar(95)], [bar(1000), bar(90), bar(95), bar(100)])).toBe(0);
});
test('a sore tick alone is not an unusual week for the maintenance learner', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'CoachOutputScreen.js'), 'utf8');
  expect(src).toMatch(/!!stripAutoNotes\(engineCheckin\?\.notes\)/);
  expect(src).not.toMatch(/engineCheckin\?\.notes\?\.trim\(\)/);
  expect(typeof stripAutoNotes).toBe('function');
});
test('the review passes age, height and body weight to the engine and the apply preview', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'CoachOutputScreen.js'), 'utf8');
  expect(src).toMatch(/ageYears: ageFromDateOfBirth\(/);
  expect(src).toMatch(/heightCm: bodyProfile\?\.heightCm/);
  expect(src.match(/classifyCalorieApply\([^;]*userProfile\?\.weightKg \?\? null,/g)).toHaveLength(2); // then the lean-mass line (Option A, 27 Dec 2026)
});
