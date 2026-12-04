/**
 * Pins the one description of a logged set (LOC-868, F-233): every set kind
 * prints for what it is, set types are words, warm-ups fold into one line, and
 * a non-weight set never prints "BW ×".
 */
import { describeSet, describeExerciseSets, setTypeWord, summariseExerciseSets } from '../sessionSetFormat';

describe('describeSet (F-233)', () => {
  test('a load and reps set can be drawn as the lockup and reads "60 kg × 8"', () => {
    const d = describeSet({ weight: 60, reps: 8 }, 'kg', 'weight_reps');
    expect(d.load).toEqual({ weight: 60, reps: 8 });
    expect(d.text.replace(/\s/g, ' ')).toBe('60 kg × 8');
  });

  test('a 45-second plank prints a time and never "BW ×"', () => {
    const d = describeSet({ weight: 0, reps: 45 }, 'kg', 'duration');
    expect(d.text).toBe('0:45');
    expect(d.load).toBeNull();
    expect(d.text).not.toMatch(/BW/);
  });

  test('a distance set prints distance and time, not a load', () => {
    const d = describeSet({ weight: 400, reps: 90 }, 'kg', 'distance');
    expect(d.text).toBe('400m · 1:30');
    expect(d.load).toBeNull();
  });

  test('reps-only sets print reps and carry no load', () => {
    const d = describeSet({ weight: 0, reps: 12 }, 'kg', 'reps_only');
    expect(d.text).toBe('12 reps');
    expect(d.load).toBeNull();
  });

  test('a bodyweight set with weight_reps type and no load is text, not a lockup', () => {
    const d = describeSet({ weight: 0, reps: 10 }, 'kg', 'weight_reps');
    expect(d.load).toBeNull();
  });

  test('actualReps, actual_reps and reps are all read', () => {
    expect(describeSet({ weight: 50, actualReps: 5 }, 'kg', 'weight_reps').load.reps).toBe(5);
    expect(describeSet({ weight: 50, actual_reps: 6 }, 'kg', 'weight_reps').load.reps).toBe(6);
  });
});

describe('setTypeWord', () => {
  test.each([
    [{ setType: 'warmup' }, 'Warm-up'],
    [{ set_type: 'dropset' }, 'Drop set'],
    [{ setType: 'myo_reps' }, 'Myo-reps'],
    [{ setType: 'rest_pause' }, 'Rest-pause'],
    [{ setType: 'straight' }, ''],
    [{}, ''],
    [{ evidenceClass: 'circuit' }, 'Circuit'],
    [{ evidence_class: 'circuit_ballistic' }, 'Circuit, ballistic'],
    [{ setType: 'dropset', evidenceClass: 'ballistic' }, 'Drop set, Ballistic'],
  ])('%j reads %j', (set, word) => {
    expect(setTypeWord(set)).toBe(word);
  });
});

describe('describeExerciseSets', () => {
  const sets = [
    { id: 'a', setType: 'warmup', weight: 20, reps: 10 },
    { id: 'b', setType: 'warmup', weight: 40, reps: 5 },
    { id: 'c', setType: 'straight', weight: 60, reps: 8 },
    { id: 'd', setType: 'dropset', weight: 50, reps: 10 },
  ];

  test('warm-ups fold into one line and are never dropped', () => {
    const r = describeExerciseSets(sets, { units: 'kg', exerciseType: 'weight_reps' });
    expect(r.warmupLine).toBe('2 warm-up sets');
    expect(r.warmupCount).toBe(2);
    expect(r.workingCount).toBe(2);
    expect(r.lines.map((l) => l.key)).toEqual(['c', 'd']);
  });

  test('a single warm-up reads singular, and warm-up-only is not empty', () => {
    const r = describeExerciseSets([{ id: 'w', setType: 'warmup', weight: 20, reps: 10 }], { units: 'kg' });
    expect(r.warmupLine).toBe('1 warm-up set');
    expect(r.lines).toEqual([]);
    expect(r.isEmpty).toBe(false);
  });

  test('a session with no sets is empty (the "No sets logged" line)', () => {
    expect(describeExerciseSets([], {}).isEmpty).toBe(true);
    expect(describeExerciseSets(undefined, {}).isEmpty).toBe(true);
  });

  test('set types are labelled on the working lines', () => {
    const r = describeExerciseSets(sets, { units: 'kg', exerciseType: 'weight_reps' });
    expect(r.lines[0].typeWord).toBe('');
    expect(r.lines[1].typeWord).toBe('Drop set');
  });

  test('summariseExerciseSets writes one text line with the warm-up fold', () => {
    const line = summariseExerciseSets(sets, { units: 'kg', exerciseType: 'weight_reps' }).replace(/\s/g, ' ');
    expect(line).toBe('60 kg × 8, 50 kg × 10 (drop set), 2 warm-up sets');
  });
});
