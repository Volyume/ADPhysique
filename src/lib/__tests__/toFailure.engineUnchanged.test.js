/**
 * The "to failure" mark changes nothing the engine decides (founder ruling, 24 Dec 2026: the mark only).
 *
 * The REAL engine is run twice on the same workouts, once with the mark stored exactly as the app stores it (every
 * working set marked, in the history and today) and once without, and every answer must be identical: the next set, its
 * reason, the volume, the totals, the records, the lift charts and the learned recovery. The rows are also shown to be
 * marked, so the comparison is never of two unmarked sessions, and an AMRAP set is shown to differ, so the comparison
 * can fail. A source guard then keeps the engine from ever reading the mark.
 */
import fs from 'fs';
import path from 'path';
import { assembleEvidencePacket, explainPrescription, resolveSetPrescription } from '../livePrescription';
import { calculateWeeklyVolume, detectPR, detectSetRecords, summariseWorkoutSets } from '../algorithms';
import { buildLiftProgressRows, buildExerciseMetricSeries } from '../liftProgress';
import { sessionLifts } from '../recovery/personalRecovery';
import { buildExerciseHistory } from '../exerciseHistory';
import { countProgressSets, setNumberForKind } from '../workoutHelpers';
import { isToFailure, toFailureFields } from '../toFailure';

const NOW = 1_700_000_000_000;
const DAY = 86_400_000;
const EX = { id: 'ex1', name: 'Barbell Bench Press', exerciseType: 'weight_reps', category: 'compound', compoundIsolation: 'compound', equipment: 'Barbell', primaryMuscle: 'chest', secondaryMuscles: ['triceps'], units: 'kg' };

const row = (id, workoutId, pos, weight, reps, at, setType = 'straight') => ({
  id, workoutId, exerciseId: 'ex1', setNumber: pos, setType, weight, actualReps: reps, targetRepsMin: 8, targetRepsMax: 12,
  failed: 0, isAmrap: 0, rir: null, evidenceClass: null, createdAt: at + pos * 1000,
});
const session = (n, reps, weight = 80) => ({
  at: NOW - n * 7 * DAY,
  difficulty: 2,
  sets: reps.map((r, i) => row(`w${n}-${i}`, `w${n}`, i + 1, weight, r, NOW - n * 7 * DAY)),
});
const mark = (sets) => sets.map((s) => ({ ...s, ...toFailureFields(true) }));
const markHistory = (history) => history.map((h) => ({ ...h, sets: mark(h.sets) }));

const SCENARIOS = {
  'in the middle of the range': { history: [session(1, [10, 9, 8]), session(2, [10, 9, 8])], today: [] },
  'the range topped, so the weight goes up': { history: [session(1, [12, 12, 12]), session(2, [12, 12, 12])], today: [] },
  'below the range twice': { history: [session(1, [6, 5, 5]), session(2, [6, 5, 5])], today: [] },
  'a stronger first set today': { history: [session(1, [10, 9, 8]), session(2, [10, 9, 8])], today: [row('t1', 'w0', 1, 80, 15, NOW)] },
  'a weaker first set today': { history: [session(1, [10, 9, 8]), session(2, [10, 9, 8])], today: [row('t1', 'w0', 1, 80, 5, NOW)] },
};

function everyAnswer({ history, today }, retype = (sets) => sets) {
  const rawHistory = history.map((h) => ({ ...h, sets: retype(h.sets) }));
  const rawToday = retype(today);
  const packet = assembleEvidencePacket({
    exercise: EX, prescription: { repsMin: 8, repsMax: 12 }, senior: {}, rawHistory, rawToday, overrideLoad: null, overrideReps: null, now: NOW,
  });
  const all = [...rawHistory.flatMap((h) => h.sets), ...rawToday];
  const newest = rawHistory[0].sets;
  const older = rawHistory.slice(1).flatMap((h) => h.sets);
  const best = { ...newest[0], weight: 90, id: 'best', workoutId: 'w-best', createdAt: NOW };
  return {
    prescriptions: [1, 2, 3, 4].map((pos) => resolveSetPrescription(packet, { index: pos, setType: 'straight', evidenceClass: null })),
    why: explainPrescription(packet),
    volume: calculateWeeklyVolume(all, { ex1: EX }),
    totals: summariseWorkoutSets(all),
    records: detectSetRecords(best, older, EX, 'kg'),
    recordAgainst: detectSetRecords({ ...row('u', 'w-u', 1, 90, 8, NOW) }, newest, EX, 'kg'),
    pr: detectPR(best, older, EX, 'kg'),
    progress: buildLiftProgressRows(all, { ex1: EX }),
    series: buildExerciseMetricSeries(all),
    recovery: sessionLifts({ sets: newest }, { ex1: EX }),
    number: [countProgressSets(all), setNumberForKind(all, false)],
  };
}
// Rows handed back whole (a chart's own source row) still hold the mark; what is compared is every decision and figure.
const withoutMark = (value) => JSON.parse(JSON.stringify(value, (k, v) => (k === 'amrapReps' ? undefined : v)));

describe.each(Object.entries(SCENARIOS))('%s', (_name, scenario) => {
  test('every answer is the same with and without the mark', () => {
    const marked = { history: markHistory(scenario.history), today: mark(scenario.today) };
    expect([...marked.history.flatMap((h) => h.sets), ...marked.today].every(isToFailure)).toBe(true);
    expect(withoutMark(everyAnswer(marked))).toEqual(withoutMark(everyAnswer(scenario)));
  });
});

test('the comparison can fail: the same sets as AMRAP, which is how an import used to store them, are read differently', () => {
  const scenario = SCENARIOS['in the middle of the range'];
  const asAmrap = everyAnswer(scenario, (sets) => sets.map((s) => ({ ...s, setType: 'amrap' })));
  expect(withoutMark(asAmrap)).not.toEqual(withoutMark(everyAnswer(scenario)));
});

test('a marked set is still a record, in history as well (a set that was not completed is not)', () => {
  const sets = [...session(2, [8]).sets, ...mark([row('top', 'w1', 1, 100, 5, NOW - DAY)])];
  const shown = buildExerciseHistory({ sets, now: NOW });
  expect(JSON.stringify(shown)).toContain('"toFailure":true');
  const plain = buildExerciseHistory({ sets: sets.map((s) => ({ ...s, amrapReps: null })), now: NOW });
  expect(JSON.parse(JSON.stringify(shown, (k, v) => (k === 'toFailure' ? undefined : v)))).toEqual(JSON.parse(JSON.stringify(plain)));
});

test('no engine module reads the mark or its column', () => {
  const lib = path.join(__dirname, '..');
  const engine = [
    'livePrescription.js', 'algorithms.js', 'planEngine.js', 'nutritionEngine.js', 'weeklyCoach.js', 'coachApply.js', 'coachingGoals.js',
    'mesocycle.js', 'planAutoGen.js', 'poolGenerator.js', 'liftProgress.js', 'blockMetrics.js', 'blockLedgerGather.js', 'blockAdvisor.js',
    'volumeLogged.js', 'restSuggest.js', 'workoutHelpers.js', 'recoveryState.js',
    ...['structure', 'plan', 'recovery'].flatMap((dir) => fs.readdirSync(path.join(lib, dir)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`)),
  ];
  engine.forEach((file) => {
    const src = fs.readFileSync(path.join(lib, file), 'utf8');
    expect(`${file}: ${/toFailure|amrapReps|amrap_reps/.test(src)}`).toBe(`${file}: false`);
  });
});
