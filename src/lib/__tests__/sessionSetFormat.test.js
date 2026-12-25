/**
 * Pins the one description of a logged set (LOC-868, F-233): every set kind
 * prints for what it is, set types are words, warm-ups fold into one line, and
 * a non-weight set never prints "BW ×".
 */
import { describeSet, describeExerciseSets, setTypeWord, summariseExerciseSets, groupSetRuns } from '../sessionSetFormat';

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
    [{ setType: 'straight', amrapReps: 1 }, 'To failure'],
    [{ set_type: 'straight', amrap_reps: 1, evidence_class: 'circuit' }, 'To failure, Circuit'],
    [{ setType: 'dropset', amrapReps: 1 }, 'Drop set'],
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
    // LOC-872 (F-229): chips are joined with the one separator, because a chip may itself carry
    // several reps ("80 kg × 8, 8"), so a comma between chips would read as one more rep.
    expect(line).toBe('60 kg × 8 · 50 kg × 10 (drop set) · 2 warm-up sets');
  });
});

// LOC-872 (F-229): the history line used to read "3 x 100kg/80kg x 5, 8, 8", so the
// reader could not tell which reps went with which weight. One chip per run of equal
// weight, every set still visible, weight and reps paired.
describe('groupSetRuns and the history line (F-229)', () => {
  const flat = (t) => t.replace(/\s/g, ' ');
  const top = [
    { id: '1', weight: 100, reps: 5 },
    { id: '2', weight: 80, reps: 8 },
    { id: '3', weight: 80, reps: 8 },
  ];

  test('a top set then back-offs reads "100 kg × 5 · 80 kg × 8, 8"', () => {
    expect(flat(summariseExerciseSets(top, { units: 'kg', exerciseType: 'weight_reps' }))).toBe('100 kg × 5 · 80 kg × 8, 8');
  });

  test('each chip keeps its own reps with its own weight', () => {
    const groups = groupSetRuns(describeExerciseSets(top, { units: 'kg', exerciseType: 'weight_reps' }).lines);
    expect(groups.map((g) => flat(g.text))).toEqual(['100 kg × 5', '80 kg × 8, 8']);
    expect(groups.map((g) => g.reps)).toEqual([[5], [8, 8]]);
    expect(groups.map((g) => g.load.weight)).toEqual([100, 80]);
  });

  test('every set stays visible: the reps across chips are the logged reps in order', () => {
    const sets = [
      { id: 'a', weight: 60, reps: 10 }, { id: 'b', weight: 60, reps: 9 }, { id: 'c', weight: 70, reps: 6 },
      { id: 'd', weight: 60, reps: 8 },
    ];
    const groups = groupSetRuns(describeExerciseSets(sets, { units: 'kg', exerciseType: 'weight_reps' }).lines);
    expect(groups.flatMap((g) => g.reps)).toEqual([10, 9, 6, 8]);
    // equal weights that are not next to each other are not merged: order is the session's
    expect(groups.map((g) => g.load.weight)).toEqual([60, 70, 60]);
  });

  test('the same weight under a different set type is its own chip', () => {
    const sets = [
      { id: 'a', setType: 'straight', weight: 50, reps: 10 },
      { id: 'b', setType: 'dropset', weight: 50, reps: 8 },
    ];
    const groups = groupSetRuns(describeExerciseSets(sets, { units: 'kg', exerciseType: 'weight_reps' }).lines);
    expect(groups).toHaveLength(2);
    expect(flat(summariseExerciseSets(sets, { units: 'kg', exerciseType: 'weight_reps' }))).toBe('50 kg × 10 · 50 kg × 8 (drop set)');
  });

  test('sets with no load (a plank, reps only) are never merged', () => {
    const sets = [{ id: 'a', weight: 0, reps: 45 }, { id: 'b', weight: 0, reps: 45 }];
    const groups = groupSetRuns(describeExerciseSets(sets, { units: 'kg', exerciseType: 'duration' }).lines);
    expect(groups.map((g) => g.text)).toEqual(['0:45', '0:45']);
  });

  test('pounds read the same way (the logged figures are already in the person\'s unit)', () => {
    expect(flat(summariseExerciseSets(top, { units: 'lbs', exerciseType: 'weight_reps' }))).toBe('220.5 lb × 5 · 176.4 lb × 8, 8'); // F-174: stored kilograms read in pounds
  });

  test('the line never carries a slash between weights', () => {
    expect(summariseExerciseSets(top, { units: 'kg', exerciseType: 'weight_reps' })).not.toMatch(/\//);
  });
});

describe('the warm-up fold uses the shared plural (F-424)', () => {
  test('singular and plural', () => {
    expect(describeExerciseSets([{ id: 'w', setType: 'warmup', weight: 20, reps: 10 }], {}).warmupLine).toBe('1 warm-up set');
    expect(describeExerciseSets([
      { id: 'w', setType: 'warmup', weight: 20, reps: 10 }, { id: 'x', setType: 'warmup', weight: 30, reps: 8 },
    ], {}).warmupLine).toBe('2 warm-up sets');
  });
});
