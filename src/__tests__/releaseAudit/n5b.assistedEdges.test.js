/**
 * RELEASE AUDIT N-05 / N-04 follow-up (reviewer findings).
 *  - Assisted: assistance 0 with reps is the BEST outcome and is valid; null / missing assistance is unknown and ignored.
 *  - Assisted: a plateau or "swap exercise" verdict is only given when assistance has not fallen across the stalled run.
 *  - Ordinary lifts are byte-for-byte what they were: expected values below were taken from the module as it stood
 *    before the assisted work (commit e92c1e747^) and are pinned as fixed numbers.
 */
import { detectPlateau, detectProgressionConsistency } from '../../lib/algorithms';
import { buildExerciseHistory } from '../../lib/exerciseHistory';
import { selectPlateauForBanner } from '../../lib/plateauSurfacing';

const T0 = Date.UTC(2026, 10, 30, 10);
const DAY = 86400000;
// newest first; one set per session unless a session is given as an array of [weight, reps].
const sessions = (list, reps = 8) => list.map((s, i) => (Array.isArray(s) && Array.isArray(s[0]) ? s : [[s, reps]]).map(([w, r], j) => ({
  weight: w, actualReps: r, setType: 'straight', createdAt: T0 - i * 7 * DAY + j, workoutId: `w${i}`, exerciseId: 'ap',
})));
const A = { loadSemantics: 'assisted' };

describe('assisted: zero assistance is the best outcome', () => {
  test('[0, 10, 10, 10, 10] kg assistance at 8 reps (newest first) is not a plateau and gives no Home banner', () => {
    const s = sessions([0, 10, 10, 10, 10]);
    expect(detectPlateau(s, 6, 12, A).plateau).toBe(false);
    const flat = s.flat();
    expect(selectPlateauForBanner(flat, { now: T0 + DAY, loadSemanticsById: { ap: 'assisted' } })).toBeNull();
  });

  test('history: a 0 assistance set is valid and is the session best and the least-assistance record', () => {
    const rows = [[40, 8], [20, 6], [30, 9], [0, 6]].map(([w, r], i) => ({
      id: `s${i}`, weight: w, actualReps: r, setType: 'straight', createdAt: T0 + i * 1000, workoutId: 'w1', exerciseId: 'ap',
    }));
    const h = buildExerciseHistory({ sets: rows, now: T0 + DAY, loadSemantics: 'assisted' });
    expect(h.history[0].workingSetCount).toBe(4);
    expect(h.history[0].sets.find((x) => x.isBest)).toMatchObject({ weight: 0, reps: 6 });
    expect(h.records.lifetime.leastAssistance.weight).toBe(0);
  });

  test('null or missing assistance stays unknown: no stall, no progress, no crash', () => {
    const s = sessions([null, null, null, null]);
    expect(detectPlateau(s, 6, 12, A).plateau).toBe(false);
    expect(detectProgressionConsistency(s, A)).toEqual({ status: 'insufficient', gains: 0, comparisons: 0 });
    const rows = [{ id: 'x', weight: null, actualReps: 8, setType: 'straight', createdAt: T0, workoutId: 'w1' }];
    const h = buildExerciseHistory({ sets: rows, now: T0 + DAY, loadSemantics: 'assisted' });
    expect(h.history[0].workingSetCount).toBe(0);
  });
});

describe('assisted: a stall needs assistance that has NOT fallen', () => {
  test('35x12, 30x10, 25x8, 20x5 (assistance down 5 a week, reps falling) is inconclusive, never a plateau', () => {
    const s = [[20, 5], [25, 8], [30, 10], [35, 12]].map((x, i) => sessions([[x]], 0)[0].map((r) => ({ ...r, weight: x[0], actualReps: x[1], createdAt: T0 - i * 7 * DAY })));
    expect(detectPlateau(s, 6, 12, A)).toMatchObject({ plateau: false });
  });

  test('flat assistance (10 kg, 8 reps, four weeks) and rising assistance are still stalls', () => {
    expect(detectPlateau(sessions([10, 10, 10, 10]), 6, 12, A)).toMatchObject({ plateau: true, consecutiveStalls: 3, resolution: 'swap_exercise' });
    expect(detectPlateau(sessions([40, 36, 32, 28]), 6, 12, A).plateau).toBe(true);
  });

  test('less assistance every week at 8 reps is progress (the N-05 case still holds)', () => {
    const s = sessions([28, 32, 36, 40]);
    expect(detectPlateau(s, 6, 12, A).plateau).toBe(false);
    expect(detectProgressionConsistency(s, A).status).toBe('progressing');
  });
});

describe('ordinary lifts are unchanged (fixed expected values from the pre-assisted module)', () => {
  const CASES = {
    improving: { list: [100, 97.5, 95, 92.5], plateau: false, stalls: 0, resolution: null, status: 'progressing', gains: 3 },
    flat: { list: [100, 100, 100, 100], plateau: true, stalls: 3, resolution: 'swap_exercise', status: 'holding', gains: 0 },
    declining: { list: [90, 95, 100, 102.5], plateau: true, stalls: 3, resolution: 'swap_exercise', status: 'holding', gains: 0 },
    zeroLoad: { list: [0, 0, 0, 0], plateau: false, stalls: 0, resolution: null, status: 'insufficient', gains: 0 },
    tinyGain: { list: [100.05, 100, 100, 100], plateau: true, stalls: 3, resolution: 'swap_exercise', status: 'holding', gains: 0 },
  };
  test.each(Object.entries(CASES))('%s', (_name, c) => {
    for (const opts of [undefined, { loadSemantics: 'total' }, { loadSemantics: 'per_hand' }]) {
      const s = sessions(c.list);
      const p = detectPlateau(s, 6, 12, opts);
      expect(p.plateau).toBe(c.plateau);
      expect(p.consecutiveStalls).toBe(c.stalls);
      expect(p.resolution).toBe(c.resolution);
      const k = detectProgressionConsistency(s, opts);
      expect(k.status).toBe(c.status);
      expect(k.gains).toBe(c.gains);
    }
  });

  test('reps rising at the same load is progress for an ordinary lift (10, 9, 8, 7 reps newest first)', () => {
    const s = [10, 9, 8, 7].map((r, i) => [{ weight: 100, actualReps: r, setType: 'straight', createdAt: T0 - i * 7 * DAY }]);
    expect(detectPlateau(s).plateau).toBe(false);
    expect(detectProgressionConsistency(s)).toMatchObject({ status: 'progressing', gains: 3 });
  });

  test('ordinary history best set is still the heaviest, and a 0 kg set is still not a valid set', () => {
    const rows = [[40, 8], [100, 5], [100, 6], [0, 6]].map(([w, r], i) => ({
      id: `o${i}`, weight: w, actualReps: r, setType: 'straight', createdAt: T0 + i * 1000, workoutId: 'w1',
    }));
    const h = buildExerciseHistory({ sets: rows, now: T0 + DAY });
    expect(h.history[0].sets.find((x) => x.isBest)).toMatchObject({ weight: 100, reps: 6 });
    expect(h.history[0].workingSetCount).toBe(3);
  });
});
