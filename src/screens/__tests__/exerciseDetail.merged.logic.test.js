/**
 * exerciseDetail.merged.logic.test.js: the pure helpers the old Exercise detail screen held, ported when the app's two
 * exercise detail screens became one (the three-tab screen). Ported from ExerciseDetailScreen.logic.test.js; the rules
 * are unchanged, only where they live moved:
 *
 *   splitInstructionSteps   (detailFormat.js)         a form-tip paragraph into ordered steps
 *   buildChartModel         (exerciseDetailModel.js)  the lenses the old trend drew ("Total reps", "Top set lifted")
 *   derivePRSessionDates    (exerciseDetailModel.js)  CP-5: which sessions earned a personal best, for the chart's
 *                                                     markers; replays the app's real detectPR (NOT mocked) with its
 *                                                     first-lift exclusion gate (Wave A A1)
 *   chartTakeawayLine       (exerciseDetailModel.js)  the one sentence under the chart
 */
import { splitInstructionSteps } from '../../components/exercise/detailFormat';
import { buildChartModel, derivePRSessionDates, chartTakeawayLine } from '../../lib/exerciseDetailModel';

describe('splitInstructionSteps', () => {
  test('returns [] for empty / non-string input', () => {
    expect(splitInstructionSteps('')).toEqual([]);
    expect(splitInstructionSteps('   ')).toEqual([]);
    expect(splitInstructionSteps(null)).toEqual([]);
    expect(splitInstructionSteps(undefined)).toEqual([]);
  });

  test('splits a multi-sentence form tip into ordered steps', () => {
    const tip = 'Set up with shoulder blades pinched together. Lower the bar to the lower chest. Drive the bar back up explosively.';
    expect(splitInstructionSteps(tip)).toEqual([
      'Set up with shoulder blades pinched together.',
      'Lower the bar to the lower chest.',
      'Drive the bar back up explosively.',
    ]);
  });

  test('does not split decimal / en-dash ranges mid-sentence', () => {
    const tip = 'Set the bench to 30–45° and grip the bar. Best for rep ranges 2–10.';
    expect(splitInstructionSteps(tip)).toEqual([
      'Set the bench to 30–45° and grip the bar.',
      'Best for rep ranges 2–10.',
    ]);
  });

  test('prefers explicit line breaks when present', () => {
    expect(splitInstructionSteps('Step one\nStep two\nStep three')).toEqual(['Step one', 'Step two', 'Step three']);
  });

  test('single-sentence content yields one step (caller falls back to paragraph)', () => {
    const out = splitInstructionSteps('Keep your core braced throughout.');
    expect(out).toEqual(['Keep your core braced throughout.']);
    expect(out.length).toBeLessThan(2);
  });
});

describe('the chart lenses the old trend drew (was buildDetailMetricPoints)', () => {
  const NOW = 10000;
  const set = (workoutId, weight, reps, at, over = {}) => ({
    exerciseId: 'lift', setType: 'straight', weight, actualReps: reps, createdAt: at, workoutId, ...over,
  });
  const sets = [set('w1', 100, 5, 1000), set('w2', 110, 3, 2000), set('w3', 90, 8, 3000)];
  const model = (metric, extra = {}) => buildChartModel({ sets, exerciseId: 'lift', rangeKey: 'all', metric, now: NOW, ...extra });

  // Lead ruling 2026-12-19: a lift charts exactly three lenses; "Reps" and "Top set lifted" are not offered.
  test('a lift offers exactly Est. max, Heaviest and Total lifted', () => {
    expect(model('reps').metrics.map((m) => m.key)).toEqual(['e1rm', 'heaviest', 'volume']);
    expect(model('volume').points.map((p) => p.value)).toEqual([500, 330, 720]);
  });

  test('distance and duration exercises plot nothing', () => {
    expect(model('reps', { exerciseType: 'distance' }).enough).toBe(false);
  });

  test('a point carries its stored-kilogram value for the takeaway', () => {
    expect(model('heaviest').points.map((p) => p.kgValue)).toEqual([100, 110, 90]);
  });
});

describe('derivePRSessionDates (CP-5 PR markers)', () => {
  const EX = { id: 'lift', exerciseType: 'weight_reps' };
  const s = (w, reps, at, workoutId, over = {}) => ({ exerciseId: 'lift', weight: w, actualReps: reps, createdAt: at, workoutId, ...over });

  test('the very first-ever session is never marked (mirrors the A1 first-lift exclusion)', () => {
    expect(derivePRSessionDates([s(100, 5, 1000, 'w1')], EX).has(1000)).toBe(false);
  });

  test('a genuine beat over real history marks that session', () => {
    const dates = derivePRSessionDates([s(100, 5, 1000, 'w1'), s(110, 5, 2000, 'w2')], EX);
    expect(dates.has(1000)).toBe(false);
    expect(dates.has(2000)).toBe(true);
  });

  test('order of the input does not matter (newest first, as the database returns it)', () => {
    const dates = derivePRSessionDates([s(110, 5, 2000, 'w2'), s(100, 5, 1000, 'w1')], EX);
    expect(dates.has(2000)).toBe(true);
  });

  test('a session that does not beat any prior best is not marked', () => {
    const dates = derivePRSessionDates([s(100, 5, 1000, 'w1'), s(110, 5, 2000, 'w2'), s(105, 5, 3000, 'w3')], EX);
    expect(dates.has(3000)).toBe(false);
  });

  test('a same-session improvement over the exercise\'s first-ever set still counts', () => {
    const dates = derivePRSessionDates([s(80, 5, 1000, 'w1'), s(90, 5, 1001, 'w1')], EX);
    // The session's reported date is the max createdAt among its sets (the `at` a chart point carries).
    expect(dates.has(1001)).toBe(true);
  });

  test('warm-up sets are excluded', () => {
    const dates = derivePRSessionDates([s(100, 5, 1000, 'w1'), s(999, 5, 2000, 'w2', { setType: 'warmup' }), s(95, 5, 2000, 'w2')], EX);
    expect(dates.has(2000)).toBe(false);
  });

  test('distance/duration exercises never produce a marker', () => {
    const run = (w, at, id) => ({ exerciseId: 'run', weight: w, actualReps: 1500, createdAt: at, workoutId: id });
    expect(derivePRSessionDates([run(5000, 1000, 'w1'), run(6000, 2000, 'w2')], { id: 'run', exerciseType: 'distance' }).size).toBe(0);
  });

  test('returns an empty set for an exercise with no logged sets', () => {
    expect(derivePRSessionDates([], EX).size).toBe(0);
  });
});

describe('chartTakeawayLine', () => {
  const NOW = Date.UTC(2026, 11, 1);
  const DAY = 86400000;
  const sets = [
    { exerciseId: 'x', weight: 100, actualReps: 5, createdAt: NOW - 60 * DAY, workoutId: 'a' },
    { exerciseId: 'x', weight: 105, actualReps: 5, createdAt: NOW - 31 * DAY, workoutId: 'b' },
    { exerciseId: 'x', weight: 110, actualReps: 5, createdAt: NOW - 5 * DAY, workoutId: 'c' },
  ];
  const chart = (over = {}) => buildChartModel({ sets, exerciseId: 'x', rangeKey: 'all', metric: 'heaviest', now: NOW, ...over });

  test('says the best and the change for a load lens', () => {
    expect(chartTakeawayLine(chart())).toMatch(/: best 110\skg, up 10\skg\.$/);
  });
  test('says nothing for a total or a rep count, or for an assistance machine', () => {
    expect(chartTakeawayLine(chart({ metric: 'volume' }))).toBe('');
    expect(chartTakeawayLine(chart(), { loadSemantics: 'assisted' })).toBe('');
  });
  test('says nothing with fewer than two points', () => {
    expect(chartTakeawayLine(chart({ rangeKey: '1m' }))).toBe('');
  });
});
