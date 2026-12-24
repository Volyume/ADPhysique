import { buildAthleteProfileSummary } from '../athleteProfileSummary';

describe('athleteProfileSummary', () => {
  test('builds body, scan, freshness and strength summary from raw rows', () => {
    const out = buildAthleteProfileSummary({
      workouts: [
        { id: 'w1', is_completed: 1, ended_at: 1000 },
        { id: 'w2', isCompleted: true, startedAt: 3000 },
        { id: 'w3', is_completed: 0, started_at: 5000 },
      ],
      exercises: [{ id: 'bench', name: 'Barbell Bench Press', equipment: 'barbell', primaryMuscle: 'Chest' }],
      sets: [
        { workout_id: 'w1', exercise_id: 'bench', weight: 80, actual_reps: 5, created_at: 1000 },
        { workout_id: 'w2', exercise_id: 'bench', weight: 90, actual_reps: 5, created_at: 3000 },
      ],
      latestWeight: { weightKg: 80 },
      bodyComp: { bodyFatPercent: 15.4, loggedAt: 2000 },
      metrics: [{ loggedAt: 2500 }],
      scan: { leannessBandLabel: 'Lean' },
      userProfile: { sex: 'male' },
      units: 'kg',
    });

    expect(out.sessions).toBe(2);
    expect(out.weight).toBe(80);
    expect(out.bodyFat).toBe(15.4);
    expect(out.latestWorkoutAt).toBe(3000);
    expect(out.scan).toEqual({ leannessBandLabel: 'Lean' });
    expect(out.keyLifts).toHaveLength(1);
    expect(out.strength).toMatchObject({ count: 1 });
  });

  test('falls back to profile weight and suppresses standards without bodyweight', () => {
    const withProfileWeight = buildAthleteProfileSummary({
      workouts: [],
      exercises: [{ id: 'bench', name: 'Barbell Bench Press', equipment: 'barbell' }],
      sets: [{ workoutId: 'w1', exerciseId: 'bench', weight: 200, actualReps: 3, createdAt: 1000 }],
      userProfile: { bodyWeightKg: 90, sex: 'male' },
      units: 'lbs',
    });
    expect(withProfileWeight.weight).toBe(90);
    expect(withProfileWeight.keyLifts).toHaveLength(1);

    const withoutWeight = buildAthleteProfileSummary({
      workouts: [],
      exercises: [{ id: 'bench', name: 'Barbell Bench Press', equipment: 'barbell' }],
      sets: [{ workoutId: 'w1', exerciseId: 'bench', weight: 90, actualReps: 3, createdAt: 1000 }],
      userProfile: { sex: 'male' },
      units: 'kg',
    });
    expect(withoutWeight.strength).toBeNull();
    expect(withoutWeight.keyLifts).toEqual([]);
  });
});

// F13 (progress-tab audit 2026-09-24, register D200 "fix it all"): liftEntries
// used to be one entry per exercise NAME, so two variants of the same lift
// (e.g. the high-bar and the low-bar back squat) both matched the
// 'squat' standard and were scored + counted as two separate lifts, inflating
// strength.count and letting keyLifts show the same standard twice while
// another went missing. These pin the fix: one entry per STANDARD (keyed by
// matchStandardKey), keeping the higher-ratio variant, ordered as the
// standards are declared in STRENGTH_STANDARDS (bench, squat, deadlift, ohp,
// row). Mirrors the fix landed for LiftProgressScreen.js (commit d2b92e4e).
describe('buildAthleteProfileSummary standard-key collapsing (F13)', () => {
  test('two back squats collapse to one entry, keeping the higher-ratio variant', () => {
    const out = buildAthleteProfileSummary({
      workouts: [],
      exercises: [
        { id: 'e1', name: 'Barbell Back Squat', equipment: 'barbell' },
        { id: 'e2', name: 'Low-Bar Back Squat', equipment: 'barbell' },
      ],
      sets: [
        { workoutId: 'w1', exerciseId: 'e1', weight: 160, actualReps: 1, createdAt: 1000 },
        { workoutId: 'w2', exerciseId: 'e2', weight: 180, actualReps: 1, createdAt: 2000 },
      ],
      latestWeight: { weightKg: 80 },
      userProfile: { sex: 'male' },
      units: 'kg',
    });

    // The low-bar squat has the higher ratio (180/80 = 2.25, Advanced) than the high-bar (160/80 = 2.0,
    // Intermediate), so it is the sole survivor for the 'squat' standard.
    expect(out.strength).toMatchObject({ count: 1, overallLabel: 'Advanced' });
    expect(out.keyLifts).toHaveLength(1);
    expect(out.keyLifts[0].row.name).toBe('Low-Bar Back Squat');
    expect(out.keyLifts[0].level.label).toBe('Advanced');
  });

  test('no level for a machine squat, nor for anyone whose sex has no table', () => {
    const input = (exercise, sex) => ({
      workouts: [], exercises: [exercise],
      sets: [{ workoutId: 'w1', exerciseId: 'e', weight: 200, actualReps: 1, createdAt: 1000 }],
      latestWeight: { weightKg: 80 }, userProfile: { sex }, units: 'kg',
    });
    const hack = { id: 'e', name: 'Hack Squat Machine', equipment: 'machine' };
    const bench = { id: 'e', name: 'Barbell Bench Press', equipment: 'barbell' };
    expect(buildAthleteProfileSummary(input(hack, 'male')).strength).toBeNull();
    expect(buildAthleteProfileSummary(input(bench, null)).strength).toBeNull();
    expect(buildAthleteProfileSummary(input(bench, 'female')).strength).toMatchObject({ count: 1 });
  });

  test('an exercise matching no standard is not counted and not in keyLifts', () => {
    const out = buildAthleteProfileSummary({
      workouts: [],
      exercises: [
        { id: 'e1', name: 'Bicep Curl' },
        { id: 'e2', name: 'Conventional Deadlift', equipment: 'barbell' },
      ],
      sets: [
        { workoutId: 'w1', exerciseId: 'e1', weight: 100, actualReps: 1, createdAt: 1000 },
        { workoutId: 'w2', exerciseId: 'e2', weight: 150, actualReps: 1, createdAt: 2000 },
      ],
      latestWeight: { weightKg: 80 },
      userProfile: { sex: 'male' },
      units: 'kg',
    });

    expect(out.strength).toMatchObject({ count: 1 });
    expect(out.keyLifts).toHaveLength(1);
    expect(out.keyLifts[0].row.name).toBe('Conventional Deadlift');
    expect(out.keyLifts.some(({ row }) => row.name === 'Bicep Curl')).toBe(false);
  });

  test('five distinct standards produce five entries, one per standard, in the standards\' own order', () => {
    const out = buildAthleteProfileSummary({
      workouts: [],
      exercises: [
        { id: 'b', name: 'Barbell Bench Press', equipment: 'barbell' },
        { id: 's', name: 'Barbell Back Squat', equipment: 'barbell' },
        { id: 'd', name: 'Conventional Deadlift', equipment: 'barbell' },
        { id: 'o', name: 'Barbell Overhead Press', equipment: 'barbell' },
        { id: 'r', name: 'Barbell Row (Bent Over)', equipment: 'barbell' },
      ],
      sets: [
        { workoutId: 'w1', exerciseId: 'b', weight: 100, actualReps: 1, createdAt: 1000 },
        { workoutId: 'w2', exerciseId: 's', weight: 100, actualReps: 1, createdAt: 2000 },
        { workoutId: 'w3', exerciseId: 'd', weight: 100, actualReps: 1, createdAt: 3000 },
        { workoutId: 'w4', exerciseId: 'o', weight: 100, actualReps: 1, createdAt: 4000 },
        { workoutId: 'w5', exerciseId: 'r', weight: 100, actualReps: 1, createdAt: 5000 },
      ],
      latestWeight: { weightKg: 80 },
      userProfile: { sex: 'male' },
      units: 'kg',
    });

    expect(out.strength).toMatchObject({ count: 5 });
    expect(out.keyLifts).toHaveLength(5);
    expect(out.keyLifts.map(({ row }) => row.name)).toEqual([
      'Barbell Bench Press', 'Barbell Back Squat', 'Conventional Deadlift', 'Barbell Overhead Press', 'Barbell Row (Bent Over)',
    ]);
  });

  test('without a bodyweight, strength stays null and keyLifts stays empty, as before', () => {
    const out = buildAthleteProfileSummary({
      workouts: [],
      exercises: [{ id: 'e1', name: 'Barbell Bench Press', equipment: 'barbell' }],
      sets: [{ workoutId: 'w1', exerciseId: 'e1', weight: 100, actualReps: 1, createdAt: 1000 }],
      userProfile: { sex: 'male' },
      units: 'kg',
    });

    expect(out.strength).toBeNull();
    expect(out.keyLifts).toEqual([]);
  });
});
