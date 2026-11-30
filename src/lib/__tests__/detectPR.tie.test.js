/**
 * LOC-742 Step 5, review item 15: "personal best only on a strictly greater set
 * (a tie is not a record)". The sample showed "New personal best: 34 kg x 8" for a
 * set that only matched the best set already on the screen. The live engine never
 * did that; this pins it so no restyle of the logger can start to. The engine is
 * not touched by this step.
 */
import { detectPR } from '../algorithms';

const EX = { id: 'incline-db-press' };
const HISTORY = [
  { weight: 30, actualReps: 10 },
  { weight: 32, actualReps: 9 },
  { weight: 34, actualReps: 8 },
];

describe('a tie is not a personal record', () => {
  test('repeating the best set (34 kg x 8) returns no record of any kind', () => {
    expect(detectPR({ weight: 34, actualReps: 8 }, HISTORY, EX, 'kg')).toEqual([]);
  });

  test('a set that does not beat the best set returns no record', () => {
    expect(detectPR({ weight: 32, actualReps: 8 }, HISTORY, EX, 'kg')).toEqual([]);
  });

  test('a strictly heavier set is a record', () => {
    const prs = detectPR({ weight: 36, actualReps: 8 }, HISTORY, EX, 'kg');
    expect(prs.map((p) => p.type)).toEqual(expect.arrayContaining(['1rm_estimate', 'heaviest_weight']));
  });

  test('more reps at the best weight is a record', () => {
    const prs = detectPR({ weight: 34, actualReps: 9 }, HISTORY, EX, 'kg');
    expect(prs.length).toBeGreaterThan(0);
  });
});
