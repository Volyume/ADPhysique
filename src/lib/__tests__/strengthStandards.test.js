/**
 * The strength level is shown only for the lifts the published standards cover,
 * known by the exercise's library row (name, barbell equipment, not custom),
 * never by a loose name match, and only from the table for the person's sex.
 * The library here is the real one, so a renamed or re-equipped lift fails.
 */
import {
  STRENGTH_STANDARDS,
  STRENGTH_TIERS,
  LEVEL_LABELS,
  getStrengthLevel,
  hasStandardsForSex,
  summariseStrengthStanding,
  matchStandardKey,
} from '../strengthStandards';
import { CORPUS as LIBRARY } from '../exerciseCorpus';

const lift = (name) => {
  const row = LIBRARY.find((e) => e.name === name && !e.retiredInto);
  if (!row) throw new Error(`${name} is not in the library`);
  return row;
};
const BENCH = lift('Barbell Bench Press');
const COVERED = {
  'Barbell Bench Press': 'bench',
  'Barbell Back Squat': 'squat',
  'Low-Bar Back Squat': 'squat',
  'Conventional Deadlift': 'deadlift',
  'Barbell Overhead Press': 'ohp',
  'Barbell Row (Bent Over)': 'row',
};

describe('STRENGTH_STANDARDS catalogue', () => {
  test('covers the five core barbell lifts', () => {
    expect(Object.keys(STRENGTH_STANDARDS).sort()).toEqual(
      ['bench', 'deadlift', 'ohp', 'row', 'squat'],
    );
  });

  test('each lift has five ascending thresholds for men and for women, the women\'s lower', () => {
    expect(LEVEL_LABELS).toHaveLength(5);
    for (const std of Object.values(STRENGTH_STANDARDS)) {
      for (const levels of [std.male, std.female]) {
        expect(levels).toHaveLength(5);
        for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeGreaterThan(levels[i - 1]);
      }
      std.female.forEach((ratio, i) => expect(ratio).toBeLessThan(std.male[i]));
    }
  });

  test('the published ratios (Strength Level, read 24 Dec 2026)', () => {
    const tables = Object.fromEntries(Object.entries(STRENGTH_STANDARDS).map(([k, v]) => [k, [v.male, v.female]]));
    expect(tables).toEqual({
      bench: [[0.5, 1, 1.25, 1.5, 2], [0.3, 0.5, 0.75, 1.1, 1.45]],
      squat: [[0.75, 1.25, 1.75, 2.25, 2.75], [0.5, 0.75, 1.25, 1.75, 2.25]],
      deadlift: [[1, 1.5, 2, 2.5, 3.25], [0.75, 1, 1.5, 2, 2.5]],
      ohp: [[0.35, 0.55, 0.8, 1.05, 1.35], [0.2, 0.35, 0.5, 0.7, 0.95]],
      row: [[0.5, 0.75, 1, 1.5, 1.75], [0.3, 0.45, 0.7, 0.95, 1.25]],
    });
  });
});

describe('which exercises have a level', () => {
  test('exactly the covered lifts, across the whole library', () => {
    const matched = Object.fromEntries(LIBRARY.map((e) => [e.name, matchStandardKey(e)]).filter(([, key]) => key));
    expect(matched).toEqual(COVERED);
  });

  test('the hack squat machine: 200 kg at 80 kg body weight is not "Elite", it has no level', () => {
    const hackSquats = LIBRARY.filter((e) => /hack squat/i.test(e.name) && !e.retiredInto);
    expect(hackSquats.length).toBeGreaterThan(0);
    for (const e of hackSquats) {
      expect(getStrengthLevel(e, 200, 80, 'male')).toBeNull();
      expect(getStrengthLevel(e, 200, 80, 'female')).toBeNull();
    }
  });

  test.each([
    'Smith Machine Squat', 'Smith Machine Bench Press', 'Smith Machine Overhead Press', 'Smith Machine Row',
    'Barbell Front Squat', 'Split Squat', 'Goblet Squat', 'Romanian Deadlift', 'Sumo Deadlift', 'Trap Bar Deadlift',
    'Incline Barbell Bench Press', 'Close-Grip Bench Press', 'Dumbbell Bench Press', 'Seated Barbell Overhead Press',
    'Pendlay Row', 'T-Bar Row',
  ])('%s has no level', (name) => {
    expect(getStrengthLevel(lift(name), 200, 80, 'male')).toBeNull();
  });

  test('the same name on other equipment, or on a custom exercise, has no level', () => {
    expect(matchStandardKey({ ...BENCH, equipment: 'smith_machine' })).toBeNull();
    expect(matchStandardKey({ ...BENCH, equipment: 'machine' })).toBeNull();
    expect(matchStandardKey({ ...BENCH, equipment: null })).toBeNull();
    expect(matchStandardKey({ ...BENCH, isCustom: 1 })).toBeNull();
    expect(matchStandardKey({ ...BENCH, isCustom: 0 })).toBe('bench');
  });

  test('a retired library name reads as the lift it became', () => {
    expect(matchStandardKey({ name: 'Deadlift (Conventional)', equipment: 'barbell' })).toBe('deadlift');
  });

  test('a bare name, or no exercise, has no level', () => {
    for (const none of ['Barbell Bench Press', '', null, undefined, {}]) expect(matchStandardKey(none)).toBeNull();
  });
});

describe('getStrengthLevel', () => {
  test('returns null when any required input is missing or unusable', () => {
    expect(getStrengthLevel(null, 100, 80, 'male')).toBeNull();
    for (const bad of [0, -1, null, undefined, NaN]) {
      expect(getStrengthLevel(BENCH, bad, 80, 'male')).toBeNull();
      expect(getStrengthLevel(BENCH, 100, bad, 'male')).toBeNull();
    }
  });

  test('with no table for the person\'s sex there is no level', () => {
    for (const sex of [null, undefined, '', 'other', 'Male', 'prefer_not_to_say']) {
      expect(hasStandardsForSex(sex)).toBe(false);
      expect(getStrengthLevel(BENCH, 100, 80, sex)).toBeNull();
    }
  });

  const cases = Object.entries(COVERED).flatMap(([name, key]) => ['male', 'female'].map((sex) => [name, sex, key]));
  test.each(cases)('%s, %s: every threshold at several body weights, on it and just under it', (name, sex, key) => {
    const levels = STRENGTH_STANDARDS[key][sex];
    for (const bw of [50, 56, 63.5, 80, 100, 127.3]) {
      levels.forEach((ratio, i) => {
        const at = getStrengthLevel(lift(name), ratio * bw, bw, sex);
        expect(at.label).toBe(LEVEL_LABELS[i]);
        expect(at.nextLabel).toBe(LEVEL_LABELS[i + 1] ?? null);
        if (i < 4) expect(at.nextTarget).toBeCloseTo(levels[i + 1] * bw, 6);
        else expect(at.nextTarget).toBeNull();
        const under = getStrengthLevel(lift(name), ratio * bw - 0.1, bw, sex);
        expect(under.label).toBe(STRENGTH_TIERS[i]);
        expect(under.nextLabel).toBe(LEVEL_LABELS[i]);
      });
    }
  });

  test('below Beginner reads "Untrained", with the first milestone', () => {
    expect(getStrengthLevel(BENCH, 40, 100, 'male')).toEqual({
      label: 'Untrained', ratio: 0.4, nextTarget: 50, nextLabel: 'Beginner',
    });
  });

  test('the same lift at the same body weight reads by the person\'s own table', () => {
    expect(getStrengthLevel(BENCH, 60, 60, 'male').label).toBe('Novice');
    expect(getStrengthLevel(BENCH, 60, 60, 'female').label).toBe('Intermediate');
  });
});

describe('summariseStrengthStanding', () => {
  test('returns null with no usable entries', () => {
    expect(summariseStrengthStanding(null)).toBeNull();
    expect(summariseStrengthStanding([])).toBeNull();
    expect(
      summariseStrengthStanding([{ lift: 'X', oneRm: 100, level: { label: 'Mystery' } }]),
    ).toBeNull();
  });

  test('overall tier is the rounded-down average across lifts', () => {
    const out = summariseStrengthStanding([
      { lift: 'Bench Press', oneRm: 100, level: { label: 'Intermediate', nextTarget: 125, nextLabel: 'Advanced' } },
      { lift: 'Squat', oneRm: 160, level: { label: 'Advanced', nextTarget: 200, nextLabel: 'Elite' } },
    ]);
    // tiers Intermediate (3) and Advanced (4) → mean 3.5 → floor 3 → Intermediate
    expect(out.overallLabel).toBe('Intermediate');
    expect(out.count).toBe(2);
  });

  test('nearest is the smallest positive gap to the next tier', () => {
    const out = summariseStrengthStanding([
      { lift: 'Bench Press', oneRm: 118, level: { label: 'Intermediate', nextTarget: 125, nextLabel: 'Advanced' } },
      { lift: 'Squat', oneRm: 160, level: { label: 'Advanced', nextTarget: 200, nextLabel: 'Elite' } },
    ]);
    expect(out.nearest).toEqual({ lift: 'Bench Press', toLabel: 'Advanced', delta: 7 });
  });

  test('rounds the gap to one decimal', () => {
    const out = summariseStrengthStanding([
      { lift: 'OHP', oneRm: 58.33, level: { label: 'Novice', nextTarget: 60, nextLabel: 'Intermediate' } },
    ]);
    expect(out.nearest.delta).toBe(1.7);
  });

  test('nearest is null when every tracked lift is at Elite', () => {
    const out = summariseStrengthStanding([
      { lift: 'Bench Press', oneRm: 200, level: { label: 'Elite', nextTarget: null, nextLabel: null } },
      { lift: 'Deadlift', oneRm: 300, level: { label: 'Elite', nextTarget: null, nextLabel: null } },
    ]);
    expect(out.overallLabel).toBe('Elite');
    expect(out.nearest).toBeNull();
  });

  test('skips unknown-label entries when averaging', () => {
    const out = summariseStrengthStanding([
      { lift: 'Bench Press', oneRm: 100, level: { label: 'Intermediate', nextTarget: 125, nextLabel: 'Advanced' } },
      { lift: 'Junk', oneRm: 50, level: { label: 'Nope' } },
    ]);
    expect(out.count).toBe(1);
    expect(out.overallLabel).toBe('Intermediate');
  });
});

// getStrengthLevel is a pure ratio, so 1RM and bodyweight must be in the SAME
// unit. PRWallScreen used to pass an lbs-derived 1RM against a kg bodyweight,
// inflating the ratio ~2.2x so every lbs user read as Elite. These guard the
// contract the screen fix now honours. (A2-043.)
describe('getStrengthLevel, unit consistency (A2-043 regression)', () => {
  const LB_PER_KG = 1 / 0.453592;

  test('same physical lift gives the same level in kg or lbs', () => {
    const kg  = getStrengthLevel(BENCH, 100, 80, 'male');            // ratio 1.25
    const lbs = getStrengthLevel(BENCH, 100 * LB_PER_KG, 80 * LB_PER_KG, 'male');
    expect(kg.label).toBe('Intermediate');
    expect(lbs.label).toBe(kg.label);
    expect(lbs.ratio).toBeCloseTo(kg.ratio, 5);
  });

  test('mismatched units (lbs 1RM vs kg bodyweight) inflate the ratio ~2.2x', () => {
    const correct    = getStrengthLevel(BENCH, 100 * LB_PER_KG, 80 * LB_PER_KG, 'male').ratio;
    const mismatched = getStrengthLevel(BENCH, 100 * LB_PER_KG, 80, 'male').ratio;
    expect(mismatched / correct).toBeCloseTo(LB_PER_KG, 2);
  });
});

describe('nextLevelLoadKg: the set of five that reaches the next level', () => {
  const { nextLevelLoadKg } = require('../strengthStandards');
  const { calculate1RM } = require('../algorithms');
  const { kgByReps, KG_PER_LB } = require('../format');
  const BENCH_ROW = lift('Barbell Bench Press');
  const level = getStrengthLevel(BENCH_ROW, 101, 80, 'male'); // next: Advanced at 120 kg

  test('kilograms: the first 2.5 kg step that reaches it, and the step below does not', () => {
    const load = nextLevelLoadKg(level, { units: 'kg' });
    expect(load % 2.5).toBe(0);
    expect(calculate1RM(load, 5)).toBeGreaterThanOrEqual(level.nextTarget);
    expect(calculate1RM(load - 2.5, 5)).toBeLessThan(level.nextTarget);
    expect(getStrengthLevel(BENCH_ROW, calculate1RM(load, 5), 80, 'male').label).toBe(level.nextLabel);
  });

  test('pounds: a 5 lb step, printed in pounds', () => {
    const load = nextLevelLoadKg(level, { units: 'lbs' });
    const lb = load / KG_PER_LB;
    expect(lb / 5).toBeCloseTo(Math.round(lb / 5), 6);
    expect(calculate1RM(load, 5)).toBeGreaterThanOrEqual(level.nextTarget - 1e-9);
    expect(kgByReps(load, 5, { units: 'lbs' })).toMatch(/^\d+[05]\s*lb\s*\u00d7\s*5$/);
  });

  test('nothing at the top level or without a level', () => {
    expect(nextLevelLoadKg(getStrengthLevel(BENCH_ROW, 200, 80, 'male'))).toBeNull();
    expect(nextLevelLoadKg(null)).toBeNull();
  });
});
