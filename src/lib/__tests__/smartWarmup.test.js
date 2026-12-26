/**
 * smartWarmup.test.js: the "Smart warm-up" steps (owner, 24 Dec 2026). Pins what the ramp leads up to, how many steps a
 * lift gets, that every step can be loaded, and that no step reaches the working weight.
 */
import { smartWarmup, warmupTarget, warmupReps, muscleAlreadyWorked, warmupStepsText, describeSmartWarmup, SMART_WARMUP_REASONS } from '../smartWarmup';
import { barKgFor } from '../warmupRamp';
import { plateCaption } from '../plateCaption';
import { KETTLEBELL_LADDER_KG } from '../livePrescription';
import { kgToLb, lbToKg } from '../gymLoad';

const BENCH = { equipment: 'Barbell', compoundIsolation: 'compound', loadSemantics: 'total' };
const DB_PRESS = { equipment: 'Dumbbell', compoundIsolation: 'compound', loadSemantics: 'per_hand' };
const LEG_PRESS = { equipment: 'Machine', compoundIsolation: 'compound', loadSemantics: 'total' };
const LATERAL = { equipment: 'Dumbbell', compoundIsolation: 'isolation', loadSemantics: 'per_hand' };
const steps = (input) => smartWarmup(input).rows.map((r) => [r.weight, r.reps]);

describe('the ramp by lift, load and reps', () => {
  test.each([
    ['bench 100 kg x 5', { exercise: BENCH, workingKg: 100, reps: 5 }, [[20, 10], [40, 8], [60, 5], [80, 3], [90, 1]]],
    ['bench 60 kg x 10', { exercise: BENCH, workingKg: 60, reps: 10 }, [[20, 10], [35, 5], [47.5, 3]]],
    ['dumbbells 30 kg x 8', { exercise: DB_PRESS, workingKg: 30, reps: 8 }, [[12.5, 8], [17.5, 5], [25, 3]]],
    ['leg press 200 kg x 12', { exercise: LEG_PRESS, workingKg: 200, reps: 12 }, [[100, 8], [150, 4]]],
    ['lateral raise 15 kg x 15', { exercise: LATERAL, workingKg: 15, reps: 15 }, [[8, 10]]],
  ])('%s', (_n, input, expected) => expect(steps(input)).toEqual(expected));

  test('225 lb bench x 5 is worked out in pounds', () => {
    const rows = smartWarmup({ exercise: BENCH, workingKg: lbToKg(225), reps: 5, barKg: barKgFor(20, 'lbs'), unit: 'lbs' }).rows;
    expect(rows.map((r) => [kgToLb(r.weight), r.reps])).toEqual([[45, 10], [90, 8], [135, 5], [180, 3], [205, 1]]);
  });

  test('a light lift gets fewer steps than a heavy one', () => {
    expect(steps({ exercise: LEG_PRESS, workingKg: 30, reps: 8 })).toEqual([[15, 8], [22.5, 4]]);
    expect(steps({ exercise: LEG_PRESS, workingKg: 10, reps: 8 })).toEqual([[5, 8]]);
  });

  test('nothing fits under an empty bar or the lightest weight', () => {
    expect(steps({ exercise: BENCH, workingKg: 20, reps: 8 })).toEqual([]);
    expect(steps({ exercise: LEG_PRESS, workingKg: 2.5, reps: 8 })).toEqual([]);
  });
});

describe('a muscle an earlier exercise has already worked', () => {
  test('a compound gets a short ramp with no empty bar, an isolation exercise gets none, each with its reason', () => {
    expect(smartWarmup({ exercise: BENCH, workingKg: 100, reps: 8, muscleWarm: true })).toEqual({ rows: [{ weight: 60, reps: 5 }], reason: SMART_WARMUP_REASONS.shorter });
    expect(steps({ exercise: BENCH, workingKg: 100, reps: 5, muscleWarm: true })).toEqual([[60, 5], [80, 2]]);
    expect(smartWarmup({ exercise: LATERAL, workingKg: 15, reps: 15, muscleWarm: true })).toEqual({ rows: [], reason: SMART_WARMUP_REASONS.alreadyWarm });
  });

  test('only a working set on the same main muscle counts, never a warm-up', () => {
    const slot = (primaryMuscle, sets = [], over = {}) => ({ exercise: { primaryMuscle }, sets, ...over });
    const done = [{ setType: 'straight' }];
    expect(muscleAlreadyWorked([slot('chest', done), slot('Chest')], 1)).toBe(true);
    expect(muscleAlreadyWorked([slot('chest', [{ setType: 'warmup' }]), slot('chest')], 1)).toBe(false);
    expect(muscleAlreadyWorked([slot('back', done), slot('chest')], 1)).toBe(false);
    expect(muscleAlreadyWorked([slot('chest', done)], 0)).toBe(false);
    expect(muscleAlreadyWorked([slot('chest', [], { swappedOutSets: [{ exercise: { primaryMuscle: 'chest' }, sets: done }] })], 0)).toBe(true);
    expect(muscleAlreadyWorked([slot(null, done), slot(null)], 1)).toBe(false);
  });
});

describe('work without an ordinary load', () => {
  test('an assistance machine warms up with MORE help, never less', () => {
    const ex = { equipment: 'Machine', compoundIsolation: 'compound', loadSemantics: 'assisted' };
    expect(steps({ exercise: ex, workingKg: 30, reps: 8 })).toEqual([[40, 6]]);
  });
  test('weighted bodyweight work starts with bodyweight alone, then half the added weight', () => {
    const ex = { equipment: 'Bodyweight', compoundIsolation: 'compound', loadSemantics: 'added_bodyweight' };
    expect(steps({ exercise: ex, workingKg: 20, reps: 6 })).toEqual([[0, 5], [10, 3]]);
    expect(steps({ exercise: ex, workingKg: 5, reps: 6 })).toEqual([[0, 5]]);
  });
  test('bodyweight and reps-only work: one easy set at half the reps', () => {
    expect(steps({ exercise: { equipment: 'Bodyweight' }, workingKg: 0, reps: 10 })).toEqual([[0, 5]]);
    expect(steps({ kind: 'reps_only', reps: 12 })).toEqual([['', 6]]);
  });
  test('timed and distance work, and a missing weight, have no ramp', () => {
    expect(steps({ kind: 'duration', workingKg: 60, reps: 60 })).toEqual([]);
    expect(steps({ kind: 'distance', workingKg: 400, reps: 90 })).toEqual([]);
    for (const w of [null, '', 0, -5, NaN, Infinity]) expect(steps({ exercise: BENCH, workingKg: w, reps: 5 })).toEqual([]);
  });
});

describe('every step can be loaded and stays under the working weight', () => {
  const sweep = [];
  for (let w = 1; w <= 260; w += 1.25) for (const reps of [3, 8, 15, null]) for (const muscleWarm of [false, true]) sweep.push({ workingKg: w, reps, muscleWarm });

  test.each([['kg', 20], ['kg', 15], ['kg', 17.5], ['lbs', 20]])('barbell in %s with a %s kg bar: ascending, plate pairs only', (unit, rawBar) => {
    const barKg = barKgFor(rawBar, unit);
    const shown = (kg) => (unit === 'lbs' ? kgToLb(kg) : kg);
    for (const input of sweep) {
      let prev = 0;
      for (const r of smartWarmup({ ...input, exercise: BENCH, barKg, unit }).rows) {
        expect(r.weight).toBeGreaterThan(prev);
        expect(r.weight).toBeLessThan(input.workingKg);
        if (r.weight !== barKg) expect(plateCaption(shown(r.weight), shown(barKg), unit)).not.toBeNull();
        prev = r.weight;
      }
    }
  });

  test('kettlebells are real bells; dumbbells stay on the rack the working weight is on', () => {
    const bell = { equipment: 'Kettlebell', compoundIsolation: 'compound', loadSemantics: 'total' };
    for (const w of KETTLEBELL_LADDER_KG) for (const [kg] of steps({ exercise: bell, workingKg: w, reps: 8 })) expect(KETTLEBELL_LADDER_KG).toContain(kg);
    expect(steps({ exercise: DB_PRESS, workingKg: 32, reps: 8 })).toEqual([[12, 8], [20, 5], [26, 3]]);
    for (const input of sweep) for (const [kg] of steps({ ...input, exercise: DB_PRESS })) {
      expect(kg).toBeLessThan(input.workingKg);
      expect(kg < 10 ? kg % 1 : Math.min(kg % 2.5, kg % 2)).toBe(0);
    }
  });

  test('the same input always gives the same ramp', () => {
    expect(smartWarmup({ exercise: BENCH, workingKg: 87.5, reps: 6 })).toEqual(smartWarmup({ exercise: BENCH, workingKg: 87.5, reps: 6 }));
  });
});

describe('what the ramp leads up to', () => {
  const lastSets = [{ setType: 'warmup', weight: 120 }, { setType: 'straight', weight: 90 }, { weight: 95 }];
  test('the entry, then the suggestion, then the heaviest working set last time', () => {
    expect(warmupTarget({ entryKg: '100', suggestedKg: 97.5, lastSets })).toEqual({ kg: 100, source: 'entry' });
    expect(warmupTarget({ entryKg: '', suggestedKg: 97.5, lastSets })).toEqual({ kg: 97.5, source: 'suggested' });
    expect(warmupTarget({ entryKg: 0, suggestedKg: null, lastSets })).toEqual({ kg: 95, source: 'last' });
    expect(warmupTarget({ lastSets, assisted: true })).toEqual({ kg: 90, source: 'last' });
    expect(warmupTarget({ lastSets: [] })).toBeNull();
  });
  test('reps: the middle of the range, or the typed reps outside it', () => {
    expect(warmupReps(11, { min: 8, max: 12 })).toBe(10);
    expect(warmupReps(3, { min: 8, max: 12 })).toBe(3);
    expect(warmupReps(5, null)).toBe(5);
    expect(warmupReps('', null)).toBeNull();
  });
});

// showLoad joins a figure to its unit with a no-break space (house style); compared here as a plain space.
const plain = (text) => (typeof text === 'string' ? text.replace(/\u00a0/g, ' ') : text);

describe('the quiet line', () => {
  test('names the weight it leads up to and the steps, in the gym unit', () => {
    expect(plain(describeSmartWarmup({ weights: [20, 40, 60, ''], targetKg: 100 }))).toBe('Ramp to 100 kg: 20, 40, 60 kg.');
    expect(plain(describeSmartWarmup({ weights: [lbToKg(45), lbToKg(135)], targetKg: lbToKg(225), unit: 'lbs' }))).toBe('Ramp to 225 lb: 45, 135 lb.');
    expect(plain(describeSmartWarmup({ weights: [20], targetKg: 40, fromLast: true }))).toBe('Ramp to 40 kg, your top set last workout: 20 kg.');
    expect(plain(describeSmartWarmup({ weights: [40], targetKg: 30, assisted: true }))).toBe('More help first: 40 kg, then 30 kg.');
    expect(plain(describeSmartWarmup({ weights: [0, 10], targetKg: 20 }))).toBe('Ramp to 20 kg: bodyweight, 10 kg.');
    expect(describeSmartWarmup({ weights: [''], targetKg: 100 })).toBeNull();
    expect(plain(describeSmartWarmup({ weights: [0], targetKg: null }))).toBe('One easy set at about half your reps.');
    expect(plain(describeSmartWarmup({ weights: ['0'], targetKg: '' }))).toBe('One easy set at about half your reps.');
    expect(warmupStepsText([0])).toBe('bodyweight');
  });
});

describe('warmupShareText: each row beside the weight it leads up to', () => {
  const { warmupShareText: share } = require('../smartWarmup');
  // showLoad binds the figure to its unit with a non-breaking space.
  const warmupShareText = (input) => share(input)?.replace(/\s/g, ' ') ?? null;
  test('the share of the weight actually on the row', () => {
    expect(warmupShareText({ weightKg: 30, targetKg: 60 })).toBe('50% of 60 kg');
    expect(warmupShareText({ weightKg: '22.5', targetKg: 60 })).toBe('38% of 60 kg');
  });
  test('nothing where a share says nothing', () => {
    expect(warmupShareText({ weightKg: '', targetKg: 60 })).toBeNull();
    expect(warmupShareText({ weightKg: 0, targetKg: 60 })).toBeNull();
    expect(warmupShareText({ weightKg: 30, targetKg: null })).toBeNull();
    expect(warmupShareText({ weightKg: 60, targetKg: 60 })).toBeNull();
    expect(warmupShareText({ weightKg: 50, targetKg: 40, assisted: true })).toBeNull();
  });
});

test('an assistance machine\'s one easier step is a 2.5 kg one, whatever the working help', () => {
  const step = (workingKg) => smartWarmup({ workingKg, reps: 8, exercise: { equipment: 'Machine', loadSemantics: 'assisted' } }).rows[0].weight;
  expect([40, 40.823, 42].map(step)).toEqual([50, 50, 52.5]);
});
