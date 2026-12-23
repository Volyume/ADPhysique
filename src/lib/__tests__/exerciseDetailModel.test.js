// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Pins src/lib/exerciseDetailModel.js (LOC-960 piece 2, D3, D4, D9, D10): the
 * progress chart's metrics, range and session mapping (so a tap on a point
 * opens the right session), the rep-count rows of the Records tab (prescribed
 * range first, "All reps" for the rest, dominated counts never listed), and the
 * focus an entry point asks for (a LAST value or the best-set strip names a
 * session and a set, never a value to write). Written to fail on the code
 * before the change: the module did not exist.
 */
import {
  buildChartModel, chartSessions, paddedScale, withEdgeLabels, repRecordRows, resolveFocus, MIN_SESSIONS_FOR_CHART,
} from '../exerciseDetailModel';
import { buildExerciseHistory } from '../exerciseHistory';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);
const ago = (d, x = 0) => NOW - d * DAY + x;
const set = (workoutId, weight, reps, createdAt, extra = {}) => ({
  workoutId, weight, actualReps: reps, createdAt, setType: 'straight', ...extra,
});

const four = [
  set('w1', 60, 8, ago(100)), set('w2', 65, 8, ago(60)), set('w3', 70, 8, ago(20)), set('w4', 72.5, 8, ago(3)),
];

describe('chart model', () => {
  test('no chart, and no metric choice, below three sessions', () => {
    const m = buildChartModel({ sets: four.slice(0, 2), now: NOW });
    expect(MIN_SESSIONS_FOR_CHART).toBe(3);
    expect(m.enough).toBe(false);
    expect(m.points).toEqual([]);
    expect(m.sessionCount).toBe(2);
  });

  // Merge of the two exercise detail screens: the old Progress-side trend's other lenses ("Total reps", "Top set
  // lifted") are kept, so the chart offers five for a lift (an assistance machine still charts reps only).
  test('three or more sessions offer exactly Est. max, Heaviest and Total lifted', () => {
    const m = buildChartModel({ sets: four, now: NOW, rangeKey: 'all' });
    expect(m.enough).toBe(true);
    expect(m.metrics.map((x) => x.label)).toEqual(['Est. max', 'Heaviest', 'Total lifted']);
    expect(m.points).toHaveLength(4);
    expect(m.points.map((p) => p.sessionKey)).toEqual(['w1', 'w2', 'w3', 'w4']);
  });

  test('each point is the app\'s own series value for that session', () => {
    const m = buildChartModel({ sets: four, now: NOW, rangeKey: 'all', metric: 'heaviest' });
    expect(m.points.map((p) => p.value)).toEqual([60, 65, 70, 72.5]);
    const v = buildChartModel({ sets: four, now: NOW, rangeKey: 'all', metric: 'volume' });
    expect(v.points.map((p) => p.value)).toEqual([480, 520, 560, 580]);
  });

  test('the date range keeps only sessions inside it, still naming their sessions', () => {
    const m = buildChartModel({ sets: four, now: NOW, rangeKey: '3m', metric: 'heaviest' });
    expect(m.points.map((p) => p.sessionKey)).toEqual(['w2', 'w3', 'w4']);
    expect(buildChartModel({ sets: four, now: NOW, rangeKey: '1y' }).points).toHaveLength(4);
  });

  test('warm-ups, failed and deleted sets never reach the chart or its session list', () => {
    const noisy = [
      ...four,
      set('w4', 200, 1, ago(3, 1000), { setType: 'warmup' }),
      set('w5', 300, 1, ago(1), { failed: 1 }),
      set('w6', 300, 1, ago(1, 5), { deletedAt: ago(0) }),
    ];
    expect(chartSessions(noisy).map((s) => s.key)).toEqual(['w1', 'w2', 'w3', 'w4']);
    expect(buildChartModel({ sets: noisy, now: NOW, rangeKey: 'all' }).points).toHaveLength(4);
  });

  test('an assistance machine charts reps only (no estimated max, no "heaviest" help)', () => {
    const m = buildChartModel({ sets: four, now: NOW, rangeKey: 'all', loadSemantics: 'assisted' });
    expect(m.metrics.map((x) => x.key)).toEqual(['reps']);
    expect(m.unit).toBe('reps');
  });

  test('timed and distance exercises are not charted', () => {
    expect(buildChartModel({ sets: four, now: NOW, exerciseType: 'duration' }).enough).toBe(false);
    expect(buildChartModel({ sets: four, now: NOW, exerciseType: 'distance' }).enough).toBe(false);
  });

  test('a metric that is not on offer falls back to the first that is', () => {
    expect(buildChartModel({ sets: four, now: NOW, metric: 'nonsense', rangeKey: 'all' }).metric).toBe('e1rm');
  });

  test('empty and malformed input is empty, never a throw', () => {
    for (const sets of [[], null, undefined, [{}], [null]]) {
      expect(buildChartModel({ sets, now: NOW }).enough).toBe(false);
    }
  });
});

describe('chart scale and labels', () => {
  test('pads the range so a small change does not read as a cliff', () => {
    const { min, max } = paddedScale([80, 81, 82]);
    expect(min).toBeLessThanOrEqual(65);
    expect(max).toBeGreaterThanOrEqual(98);
  });

  test('never goes below zero and copes with no values', () => {
    expect(paddedScale([0.5, 1]).min).toBe(0);
    expect(paddedScale([])).toEqual({ min: 0, max: 1 });
  });

  test('labels the first, middle and last point only', () => {
    const labelled = withEdgeLabels([1, 2, 3, 4, 5].map((v) => ({ value: v, label: `L${v}` })));
    expect(labelled.map((p) => p.label)).toEqual(['L1', '', 'L3', '', 'L5']);
  });
});

describe('rep-count rows', () => {
  const records = [
    { reps: 5, weight: 75, dominated: false },
    { reps: 6, weight: 67.5, dominated: true },
    { reps: 8, weight: 72.5, dominated: false },
    { reps: 10, weight: 65, dominated: false },
    { reps: 12, weight: 60, dominated: false },
  ];

  // LOC-1100 (owner, R31 and R32): "records for 6, 7, 9, 11 or any other achieved repetition count are equally
  // valid". Every achieved count is listed, including one a heavier set at more reps matched or beat.
  test('the prescribed range first; a count matched at more reps is still listed', () => {
    const out = repRecordRows(records, { min: 6, max: 10 }, false);
    expect(out.rows.map((r) => r.reps)).toEqual([6, 8, 10]);
    expect(out.hasMore).toBe(true);
    expect(out.rangeLabel).toBe('6\u2060–\u206010');
  });

  test('All reps adds the rest, every achieved count, none dropped', () => {
    expect(repRecordRows(records, { min: 6, max: 10 }, true).rows.map((r) => r.reps)).toEqual([5, 6, 8, 10, 12]);
  });

  test('with no prescribed range every listed row shows and there is nothing to expand', () => {
    const out = repRecordRows(records, null, false);
    expect(out.rows.map((r) => r.reps)).toEqual([5, 6, 8, 10, 12]);
    expect(out.hasMore).toBe(false);
  });

  test('a range with no rows inside it lists none and still offers All reps', () => {
    const out = repRecordRows(records, { min: 15, max: 20 }, false);
    expect(out.rows).toEqual([]);
    expect(out.hasMore).toBe(true);
  });
});

describe('entry point focus', () => {
  const history = buildExerciseHistory({
    now: NOW,
    sets: [
      set('new', 70, 8, ago(2)), set('new', 72.5, 8, ago(2, 1000)), set('new', 70, 7, ago(2, 2000)),
      set('old', 65, 8, ago(9)),
    ],
  }).history;

  test('a LAST value opens the latest session at the matching working set, with a reason', () => {
    const f = resolveFocus(history, { session: 'latest', workingIndex: 1 });
    expect(f.session.sessionKey).toBe('new');
    expect(f.setIndex).toBe(1);
    expect(f.caption).toBe('Matches set 2 in your workout');
  });

  test('a LAST value past the last set it had carries the final set forward', () => {
    expect(resolveFocus(history, { session: 'latest', workingIndex: 5 }).setIndex).toBe(2);
  });

  // LOC-1100 (defect 14): the caption names the set the tapped cell SHOWS, and a carried cell says it is carried.
  test('a carried LAST cell names the set it carries, not the row it sits on', () => {
    const f = resolveFocus(history, { session: 'latest', workingIndex: 5, carried: true });
    expect(f.setIndex).toBe(2);
    expect(f.caption).toBe('Set 3 of that workout, the last you did');
  });

  test('a LAST cell opens the session it names, not just the latest', () => {
    const f = resolveFocus(history, { session: 'old', workingIndex: 0 });
    expect(f.session.sessionKey).toBe('old');
    expect(f.setIndex).toBe(0);
  });

  test('a warm-up LAST cell opens its session and captions the warm-up (History lists working sets only)', () => {
    const f = resolveFocus(history, { session: 'new', workingIndex: null, warmupIndex: 1, source: 'last' });
    expect(f.session.sessionKey).toBe('new');
    expect(f.setIndex).toBeNull();
    expect(f.caption).toBe('Warm-up 2 of this workout');
  });

  test('the best-set strip captions the session\'s best set', () => {
    const f = resolveFocus(history, { session: 'latest', source: 'best' });
    expect(f.setIndex).toBe(1);
    expect(f.caption).toBe('Best set');
  });

  test('a session by workout id opens that session with no set captioned', () => {
    const f = resolveFocus(history, { session: 'old' });
    expect(f.sessionIndex).toBe(1);
    expect(f.setIndex).toBeNull();
    expect(f.caption).toBeNull();
  });

  test('an unknown session or empty history resolves to nothing', () => {
    expect(resolveFocus(history, { session: 'nope' })).toBeNull();
    expect(resolveFocus([], { session: 'latest' })).toBeNull();
    expect(resolveFocus(history, null)).toBeNull();
  });
});

describe('entry point focus: a rep record', () => {
  const history = buildExerciseHistory({
    now: NOW,
    sets: [set('w9', 72.5, 8, ago(4)), set('w9', 70, 8, ago(4, 1000)), set('w8', 65, 10, ago(11))],
  }).history;

  test('opens the workout that set the record with that set outlined and captioned', () => {
    const f = resolveFocus(history, { session: 'w9', match: { weight: 72.5, reps: 8 }, source: 'record' });
    expect(f.sessionIndex).toBe(0);
    expect(f.setIndex).toBe(0);
    expect(f.caption).toBe('Your 8-rep record');
  });

  test('a record whose set cannot be found still opens its session, with no outline', () => {
    const f = resolveFocus(history, { session: 'w8', match: { weight: 999, reps: 1 }, source: 'record' });
    expect(f.sessionIndex).toBe(1);
    expect(f.setIndex).toBeNull();
  });
});

describe('recordHighlight (LOC-970: the record line opens Records with the broken record highlighted)', () => {
  const { recordHighlight } = require('../exerciseDetailModel');

  test.each([
    ['heaviest_weight', 'heaviest'],
    ['1rm_estimate', 'bestEstimatedMax'],
    ['most_reps_at_weight', 'mostRepsAtWeight'],
    ['least_assistance', 'leastAssistance'],
  ])('%s highlights the %s card and its rep row', (type, cardKey) => {
    expect(recordHighlight({ type, weight: 82.5, reps: 6 })).toEqual({ cardKey, reps: 6, weight: 82.5 });
  });

  test('a first lift is not a record: nothing is highlighted', () => {
    expect(recordHighlight({ type: 'first_lift', weight: 60, reps: 8 })).toEqual({ cardKey: null, reps: null, weight: null });
  });

  test('no record, an unknown type and missing figures never throw and never invent a row', () => {
    expect(recordHighlight(null).cardKey).toBeNull();
    expect(recordHighlight({ type: 'mystery', weight: 1, reps: 1 }).cardKey).toBeNull();
    expect(recordHighlight({ type: '1rm_estimate', value: 100 })).toEqual({ cardKey: 'bestEstimatedMax', reps: null, weight: null });
  });
});
