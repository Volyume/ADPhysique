import { buildLiftProgressRows, seriesDeltaPct } from '../liftProgress';
import { calculate1RM } from '../algorithms';

// Helper: a completed working set in the camelCase shape getCompletedWorkoutSets
// returns (rowToCamel output).
function set({ exerciseId, workoutId, weight, reps, at, setType }) {
  return {
    exerciseId,
    workoutId,
    weight,
    actualReps: reps,
    createdAt: at,
    setType: setType ?? 'straight',
  };
}

const EXERCISES = [
  { id: 'bench', name: 'Barbell Bench Press', primaryMuscle: 'chest' },
  { id: 'squat', name: 'Back Squat', primaryMuscle: 'quads' },
];

describe('buildLiftProgressRows', () => {
  test('returns one row per trained exercise, most recently trained first', () => {
    const sets = [
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 5, at: 1000 }),
      set({ exerciseId: 'squat', workoutId: 'w2', weight: 140, reps: 5, at: 2000 }),
    ];
    const rows = buildLiftProgressRows(sets, EXERCISES);
    expect(rows).toHaveLength(2);
    expect(rows[0].exerciseId).toBe('squat'); // trained at 2000, newer
    expect(rows[1].exerciseId).toBe('bench');
    expect(rows[0].name).toBe('Back Squat');
    expect(rows[0].primaryMuscle).toBe('quads');
  });

  test('groups sets by session and takes the best e1RM per session for the trend', () => {
    const sets = [
      // session 1: best e1RM from 100x5
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 90, reps: 8, at: 1000 }),
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 5, at: 1100 }),
      // session 2: heavier
      set({ exerciseId: 'bench', workoutId: 'w2', weight: 110, reps: 5, at: 2000 }),
    ];
    const rows = buildLiftProgressRows(sets, EXERCISES);
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row.sessions).toBe(2);
    expect(row.trend).toHaveLength(2);
    // trend oldest -> newest
    const s1Best = Math.round(Math.max(calculate1RM(90, 8), calculate1RM(100, 5)) * 10) / 10;
    const s2Best = Math.round(calculate1RM(110, 5) * 10) / 10;
    expect(row.trend).toEqual([s1Best, s2Best]);
    expect(row.latestWeight).toBe(110);
    expect(row.deltaPct).toBe(Math.round(((calculate1RM(110, 5) - Math.max(calculate1RM(90, 8), calculate1RM(100, 5))) / Math.max(calculate1RM(90, 8), calculate1RM(100, 5))) * 100));
  });

  test('ignores warmup sets and unlogged (zero weight or zero reps) sets', () => {
    const sets = [
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 5, at: 1000 }),
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 40, reps: 10, at: 900, setType: 'warmup' }),
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 0, reps: 5, at: 1000 }),
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 0, at: 1000 }),
    ];
    const rows = buildLiftProgressRows(sets, EXERCISES);
    expect(rows).toHaveLength(1);
    // Only the single valid working set counts.
    expect(rows[0].sessions).toBe(1);
    expect(rows[0].bestE1rm).toBe(Math.round(calculate1RM(100, 5) * 10) / 10);
  });

  test('deltaPct is null for a single-session lift', () => {
    const sets = [set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 5, at: 1000 })];
    const rows = buildLiftProgressRows(sets, EXERCISES);
    expect(rows[0].deltaPct).toBeNull();
  });

  test('falls back to a generic name when the exercise is not in the library', () => {
    const sets = [set({ exerciseId: 'ghost', workoutId: 'w1', weight: 50, reps: 5, at: 1000 })];
    const rows = buildLiftProgressRows(sets, EXERCISES);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Exercise');
    expect(rows[0].primaryMuscle).toBeNull();
  });

  test('handles snake_case set fields too', () => {
    const sets = [
      { exercise_id: 'bench', workout_id: 'w1', weight: 100, actual_reps: 5, created_at: 1000 },
    ];
    const rows = buildLiftProgressRows(sets, EXERCISES);
    expect(rows).toHaveLength(1);
    expect(rows[0].exerciseId).toBe('bench');
    expect(rows[0].sessions).toBe(1);
  });

  test('empty input returns an empty array', () => {
    expect(buildLiftProgressRows([], EXERCISES)).toEqual([]);
    expect(buildLiftProgressRows(null, null)).toEqual([]);
  });
});

// B1 (progress-tab audit 2026-09-24): LiftProgressScreen's row badge used to
// always report the e1RM series's first-to-latest change beside whichever
// headline the metric switcher actually showed. seriesDeltaPct is the pure
// helper that lets the badge compute that change from the SAME series the
// on-screen lens is drawing (buildExerciseMetricSeries's heaviest/reps/
// volume arrays), mirroring buildLiftProgressRows's own deltaPct formula
// above exactly.
describe('seriesDeltaPct', () => {
  test('percent change from the first to the last point', () => {
    expect(seriesDeltaPct([60, 97, 73])).toBe(22); // (73-60)/60*100 = 21.67 -> 22
    expect(seriesDeltaPct([8, 3, 11])).toBe(38); // (11-8)/8*100 = 37.5 -> 38
    expect(seriesDeltaPct([480, 291, 803])).toBe(67); // (803-480)/480*100 = 67.29 -> 67
  });

  test('a fall reports a negative percentage', () => {
    expect(seriesDeltaPct([100, 90, 80])).toBe(-20);
  });

  test('no change reports 0, not null', () => {
    expect(seriesDeltaPct([50, 60, 50])).toBe(0);
  });

  test('null for fewer than two points', () => {
    expect(seriesDeltaPct([])).toBeNull();
    expect(seriesDeltaPct([42])).toBeNull();
    expect(seriesDeltaPct(null)).toBeNull();
    expect(seriesDeltaPct(undefined)).toBeNull();
  });

  test('null rather than Infinity/NaN when the first point is zero', () => {
    expect(seriesDeltaPct([0, 50])).toBeNull();
  });

  test('null when a point is non-finite', () => {
    expect(seriesDeltaPct([NaN, 50])).toBeNull();
    expect(seriesDeltaPct([50, Infinity])).toBeNull();
  });
});

// LOC-868 (F-230): "what did I lift last time" needs the reps of the latest
// session's top set, not only its weight. The row carried `latestWeight` with no
// reps, so the Lifts screen could only say "Last time: 60 kg".
describe('buildLiftProgressRows: the latest session\'s top set carries its reps (F-230)', () => {
  test('latestReps is the reps of the heaviest working set of the most recent session', () => {
    const sets = [
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 5, at: 1000 }),
      // latest session: three working sets, the heaviest is 80 x 6
      set({ exerciseId: 'bench', workoutId: 'w2', weight: 70, reps: 10, at: 2000 }),
      set({ exerciseId: 'bench', workoutId: 'w2', weight: 80, reps: 6, at: 2100 }),
      set({ exerciseId: 'bench', workoutId: 'w2', weight: 75, reps: 8, at: 2200 }),
    ];
    const [row] = buildLiftProgressRows(sets, EXERCISES);
    expect(row.latestWeight).toBe(80);
    expect(row.latestReps).toBe(6);
  });

  test('two sets at the top weight read the one with more reps', () => {
    const sets = [
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 60, reps: 5, at: 1000 }),
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 60, reps: 8, at: 1100 }),
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 60, reps: 7, at: 1200 }),
    ];
    const [row] = buildLiftProgressRows(sets, EXERCISES);
    expect(row.latestWeight).toBe(60);
    expect(row.latestReps).toBe(8);
  });

  test('a warm-up never sets the last-time line', () => {
    const sets = [
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 3, at: 1000 }),
      set({ exerciseId: 'bench', workoutId: 'w1', weight: 120, reps: 1, at: 1100, setType: 'warmup' }),
    ];
    const [row] = buildLiftProgressRows(sets, EXERCISES);
    expect(row.latestWeight).toBe(100);
    expect(row.latestReps).toBe(3);
  });
});
