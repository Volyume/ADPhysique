/** A weight typed in pounds reads back as typed wherever a summary shows it, and a pound total is whole. */
import { roundLoad, wholeTotalKg, kg, loadTotal } from '../format';
import { lbToKg, kgToLb } from '../gymLoad';
import { buildLiftProgressRows, buildExerciseMetricSeries } from '../liftProgress';
import { buildExerciseHistory } from '../exerciseHistory';
import { pickBestLift } from '../bestLift';
import { buildChartModel } from '../exerciseDetailModel';

const NOW = 1_750_000_000_000;
const sets = (weight, reps) => reps.map((r, i) => ({
  id: `s${i}`, exerciseId: 'e', exerciseName: 'Row', workoutId: 'w', setType: 'straight', weight, reps: r, actualReps: r, setNumber: i + 1, createdAt: NOW - 1000 + i,
}));

test('every half pound survives the summary rounding, as stored and as synced or imported to two decimals', () => {
  const lost = [];
  for (let lb = 1; lb <= 1200; lb += 0.5) {
    for (const stored of [lbToKg(lb), Math.round(lb * 45.359237) / 100]) if (kgToLb(roundLoad(stored)) !== lb) lost.push(lb);
  }
  // Each of these is stored as a weight kilogram plates make too (118.5 lb is 53.75 kg), so it keeps the kilogram rounding.
  expect(lost).toEqual([118.5, 124, 355.5, 361, 592.5, 598, 829.5, 835, 835, 1072, 1077.5]);
});

test('a kilogram weight rounds as it always has, or shows exactly what was typed', () => {
  for (let w = 1.25; w <= 500; w += 1.25) expect(roundLoad(w)).toBe(Math.round(w * 10) / 10);
  const exact = [];
  for (let w = 0.25; w <= 400; w += 0.25) if (roundLoad(w) !== Math.round(w * 10) / 10) { expect(roundLoad(w)).toBe(w); exact.push(w); }
  expect(exact.length).toBeLessThanOrEqual(30);
  for (let t = 1; t <= 4000; t += 1) expect(roundLoad(t / 10)).toBeCloseTo(t / 10, 9);
});

test('90 lb reads 90 lb in best lift and lift progress, and its total is whole pounds', () => {
  const logged = sets(lbToKg(90), [6, 6]);
  const shown = (v) => kg(v, { units: 'lbs' }).replace(/\u00a0/g, ' ');
  expect(shown(pickBestLift(logged).weight)).toBe('90 lb');
  expect(shown(buildLiftProgressRows(logged, [{ id: 'e', name: 'Row' }])[0].latestWeight)).toBe('90 lb');
  expect(shown(buildExerciseMetricSeries(logged).get('e').heaviest[0])).toBe('90 lb');
  const built = buildExerciseHistory({ sets: logged, units: 'lbs', now: NOW });
  expect(shown(built.records.lifetime.bestSessionVolume.value)).toBe('1,080 lb');
  expect(shown(built.history[0].volume)).toBe('1,080 lb');
  expect(buildExerciseHistory({ sets: logged, units: 'kg', now: NOW }).history[0].volume).toBe(490);
});

test('a session total reads the same in the history, on lift progress and on the exercise chart', () => {
  for (const [lb, reps, total] of [[135, [7], 945], [90, [6, 6], 1080], [62.5, [9, 8, 8], 1563]]) {
    const logged = sets(lbToKg(lb), reps);
    const { value } = buildExerciseHistory({ sets: logged, units: 'lbs', now: NOW }).records.lifetime.bestSessionVolume;
    const [volume] = buildExerciseMetricSeries(logged, null, null, 'lbs').get('e').volume;
    expect([Math.round(kgToLb(value) * 10) / 10, Math.round(kgToLb(volume) * 10) / 10]).toEqual([total, total]);
  }
  const again = (id, days) => sets(lbToKg(135), [7]).map((s) => ({ ...s, id: `${id}${s.id}`, workoutId: id, createdAt: s.createdAt - days * 86400000 }));
  const thrice = [...again('u', 0), ...again('v', 1), ...again('x', 2)];
  expect(buildChartModel({ sets: thrice, exerciseId: 'e', metric: 'volume', units: 'lbs', now: NOW }).points.map((p) => p.value)).toEqual([945, 945, 945]);
  expect(buildExerciseMetricSeries(sets(lbToKg(135), [7])).get('e').volume).toEqual([429]); // whole kilograms, as before
});

test('a total is whole in the unit it is read in', () => {
  for (let v = 100; v < 5000; v += 37.3) {
    expect(wholeTotalKg(v, 'kg')).toBe(Math.round(v));
    expect(kg(wholeTotalKg(v, 'lbs'), { units: 'lbs' })).toBe(loadTotal(v, 'lbs'));
  }
});
