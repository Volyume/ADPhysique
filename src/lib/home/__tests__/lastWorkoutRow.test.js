/**
 * Pins Today's "Last workout" row (LOC-869): the day word counted in local days,
 * the facts, and the total lifted taken from the summary's own tonnage (the
 * approved frame: "50 min · 20 sets · 17,192 kg lifted").
 */
import { lastWorkoutRow } from '../lastWorkoutRow';

const NB = ' ';
const now = new Date(2026, 8, 17, 9, 0).getTime();
const yesterday = new Date(2026, 8, 16, 18, 0).getTime();
const w = { id: 'w1', routineName: 'Back Width A', startedAt: yesterday, durationMinutes: 50, setCount: 18 };

describe('lastWorkoutRow', () => {
  test('minutes, sets and the summary total lifted, in the frame order', () => {
    const row = lastWorkoutRow(w, now, { tonnage: 17192.4, setCount: 20, units: 'kg' });
    expect(row.when).toBe('Yesterday');
    expect(row.name).toBe('Back Width A');
    expect(row.facts).toBe(`50 min · 20 sets · 17,192${NB}kg lifted`);
  });
  test('the set count is the summary\'s when it is given, the row\'s until then', () => {
    expect(lastWorkoutRow(w, now, { tonnage: 100, setCount: 20 }).facts).toContain('20 sets');
    expect(lastWorkoutRow(w, now).facts).toBe('50 min · 18 sets');
  });
  test('no tonnage, or none that rounds to a figure: nothing is guessed', () => {
    expect(lastWorkoutRow(w, now, { tonnage: 0 }).facts).not.toContain('lifted');
    expect(lastWorkoutRow(w, now, { tonnage: null }).facts).not.toContain('lifted');
    expect(lastWorkoutRow(w, now, { tonnage: 0.2 }).facts).not.toContain('lifted');
  });
  test('a pound person reads pounds', () => {
    expect(lastWorkoutRow(w, now, { tonnage: 5000, units: 'lbs' }).facts).toContain(`11,023${NB}lb lifted`); // F-174: 5,000 stored kg read in pounds
  });
});
