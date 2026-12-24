/**
 * Fixtures for "Ask for feedback". The decisions are the real engine's: each packet is built with assembleEvidencePacket
 * and the recovery targets with generateDeloadPrescription, exactly as the logger builds them.
 */
import { assembleEvidencePacket } from '../../livePrescription';
import { generateDeloadPrescription } from '../../algorithms';
import { deriveSafetyState } from '../../safetyState';

export const START = Date.UTC(2026, 11, 22, 18, 0, 0);
export const DAY = 86400000;
export const SAFE = deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0 });

export function rows(weight, reps, { at = START, min = 8, max = 10, typed = 1, id = 'ex' } = {}) {
  return reps.map((r, i) => ({
    exerciseId: id, setType: 'straight', weight: Array.isArray(weight) ? weight[i] : weight, actualReps: r, setNumber: i + 1,
    targetRepsMin: min, targetRepsMax: max, createdAt: at + (i + 1) * 120000, entryTyped: typed,
  }));
}

/** past: [[daysAgo, weight, reps, difficulty, extra]] newest first. */
export function lift(name, {
  past = [], sets, plannedSets = 3, min = 8, max = 10, senior = {}, exercise = {}, startingWeight = null, recovery = false, ...rest
}) {
  const id = name;
  const opts = { min, max, id };
  const sessions = past.map(([d, w, r, difficulty = 3, extra = {}]) => ({
    at: START - d * DAY, difficulty, sets: rows(w, r, { ...opts, at: START - d * DAY }), ...extra,
  }));
  const deloadTargets = recovery && sessions[0]
    ? generateDeloadPrescription(sessions[0].sets, true).map((t) => ({ weight: t.weight, reps: t.reps })) : null;
  const packet = assembleEvidencePacket({
    exercise: { id, exerciseType: 'weight_reps', category: 'compound', incrementKg: 2.5, units: 'kg', ...exercise },
    prescription: { repsMin: min, repsMax: max, targetSets: plannedSets, startingWeight },
    senior: {
      isDeload: recovery, deloadTargets, layoffDays: past.length ? past[0][0] : null, ...senior,
    },
    rawHistory: sessions,
    now: START,
  });
  return {
    exerciseId: id,
    name,
    exerciseType: exercise.exerciseType ?? 'weight_reps',
    loadSemantics: exercise.loadSemantics ?? 'total',
    sets: rows(sets[0], sets[1], { ...opts, typed: sets[2] ?? 1 }),
    prescription: { sets: plannedSets, repsMin: min, repsMax: max },
    packet,
    history: sessions.map((s) => ({ at: s.at, sets: s.sets })),
    ...rest,
  };
}

const session = { startedAt: START, durationMinutes: 52, difficulty: 3 };
const base = { safety: SAFE, session, units: 'kg', profile: { experience: 'intermediate' } };

export const CASES = {
  normal: () => ({
    ...base,
    plan: { week: 3, weeks: 5, weekRir: 1, recovery: null, skipped: [] },
    lifts: [
      lift('Bench press', { past: [[7, 60, [10, 10, 10]], [14, 60, [10, 9, 9]]], sets: [62.5, [9, 8, 8]] }),
      lift('Barbell row', { past: [[7, 70, [9, 9, 8]], [14, 67.5, [10, 10, 10]]], sets: [70, [10, 9, 9]] }),
    ],
    records: [{ exerciseName: 'Bench press', type: 'heaviest', weight: 62.5, reps: 9 }],
  }),
  recovery: () => ({
    ...base,
    session: { ...session, durationMinutes: 31, difficulty: 2 },
    plan: { week: 5, weeks: 5, weekRir: 4, recovery: 'planned', skipped: [] },
    lifts: [
      lift('Bench press', { past: [[7, 65, [10, 9, 9], 4], [14, 65, [9, 9, 8], 3]], sets: [65, [7, 6], 0], plannedSets: 2, recovery: true }),
      lift('Barbell row', { past: [[7, 72.5, [10, 10, 9], 4]], sets: [72.5, [7, 7], 0], plannedSets: 2, recovery: true }),
    ],
  }),
  easedReturn: () => ({
    ...base,
    plan: { week: 1, weeks: 5, weekRir: 3, recovery: null, skipped: [] },
    lifts: [
      lift('Back squat', { past: [[34, 100, [8, 8, 7], 4], [41, 100, [8, 7, 7]]], sets: [85, [8, 8, 7]], min: 6, max: 8 }),
      lift('Romanian deadlift', { past: [[34, 90, [10, 10, 9]], [41, 87.5, [10, 10, 10]]], sets: [75, [10, 10, 9]] }),
    ],
  }),
  plateau: () => ({
    ...base,
    plan: { week: 3, weeks: 5, weekRir: 1, recovery: null, skipped: [] },
    lifts: [lift('Overhead press', { past: [[7, 40, [9, 8, 8]], [14, 40, [9, 8, 8]], [21, 40, [9, 8, 8]]], sets: [40, [9, 8, 8]] })],
  }),
  newLifter: () => ({
    ...base,
    profile: { experience: 'beginner' },
    plan: { week: 1, weeks: 5, weekRir: 3, recovery: null, skipped: [] },
    lifts: [
      lift('Leg press', { sets: [60, [12, 12, 11]], min: 10, max: 12 }),
      lift('Chest press machine', { sets: [25, [12, 11, 10]], min: 10, max: 12, startingWeight: 25 }),
    ],
  }),
  blank: () => ({
    ...base,
    plan: null,
    lifts: [
      { ...lift('Pull-up', { sets: [0, [8, 7, 6]], exercise: { exerciseType: 'reps_only' } }), prescription: null, packet: null, history: [] },
      { ...lift('Dumbbell curl', { past: [[5, 12, [12, 11, 10]]], sets: [12, [12, 12, 11]], exercise: { loadSemantics: 'per_hand' } }), prescription: null, packet: null, suggestedWeight: true },
    ],
  }),
  poor: () => ({
    ...base,
    session: { ...session, difficulty: 5 },
    plan: { week: 3, weeks: 5, weekRir: 1, recovery: null, skipped: ['Cable fly'] },
    lifts: [
      lift('Bench press', { past: [[7, 62.5, [9, 9, 8]], [14, 62.5, [9, 8, 8]]], sets: [62.5, [6, 5, 4]] }),
      lift('Incline dumbbell press', { past: [[7, 24, [9, 9, 8]]], sets: [24, [7, 6, 5]], exercise: { loadSemantics: 'per_hand' } }),
      lift('Triceps pushdown', { past: [[7, 30, [12, 11, 11]]], sets: [30, [9, 7]], min: 10, max: 12 }),
    ],
  }),
};
