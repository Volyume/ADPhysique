/**
 * progressHome.js - the redesigned Progress tab's view-models (LOC-742 plan
 * section 3, Step 6; spec docs/design/loc742-step6-progress-spec.md).
 *
 * What this suite pins and why:
 *  - ONE PRODUCER (review items 48 and 55, F-238): `computeStrengthLifts` is the
 *    same pass as `computeTrainingPillarSummary` (every count identical) with
 *    the exercises behind `improvedCount` listed; the headline's "N of M" is the
 *    length of that list, so the Progress tab and the Lifts screen cannot show
 *    two counts. A lift that held steady is never in the list;
 *  - the Bodyweight section's withhold follows the REAL shared derivation
 *    (`deriveWeightTrend`) for each safety state of S15: normal shows the
 *    figure, calm mode alone, an open flag and a failed read show no figure and
 *    the derivation's own line, and a positive screening score (not part of
 *    this derivation) changes nothing;
 *  - weights are written in the person's own unit with the unit kept beside the
 *    figure (S13, review item 60), never a kg figure for a lbs setting.
 */
import { computeStrengthLifts, computeTrainingPillarSummary } from '../pillars';
import {
  STRENGTH_EXPLAINER, PERSONAL_BEST_LABEL, formatGymLoad, formatBestSet, keepFigureWithUnit,
  strengthHeadline, personalBestCard, liftRow, bodyweightSection, trainingWeekFigures,
} from '../progressHome';
import { deriveWeightTrend, CALM_INSIGHT } from '../../weightTrend';
import { NBSP } from '../../format';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-06-15T12:00:00Z').getTime();

function set(daysAgo, { weight = 100, reps = 5, exerciseId = 'e1' } = {}) {
  return { createdAt: NOW - daysAgo * DAY_MS, weight, actualReps: reps, exerciseId, setType: 'straight' };
}
const EX_MAP = {
  e1: { name: 'Bench press', type: 'weight_reps' },
  e2: { name: 'Squat', type: 'weight_reps' },
  e3: { name: 'EZ-bar curl', type: 'weight_reps' },
};

// Bench and squat improve; the curl is trained on two days and holds steady.
const SETS = [
  set(20, { weight: 100, exerciseId: 'e1' }), set(2, { weight: 110, exerciseId: 'e1' }),
  set(25, { weight: 140, exerciseId: 'e2' }), set(1, { weight: 150, exerciseId: 'e2' }),
  set(22, { weight: 30, exerciseId: 'e3' }), set(3, { weight: 30, exerciseId: 'e3' }),
];

describe('computeStrengthLifts is the one pass behind the headline and the list', () => {
  const pass = computeStrengthLifts(SETS, EX_MAP, { now: NOW, windowDays: 30 });

  test('every count is the pillar summary\'s own, with the list added', () => {
    const { improvedLifts, ...counts } = pass;
    expect(counts).toEqual(computeTrainingPillarSummary(SETS, EX_MAP, { now: NOW, windowDays: 30 }));
    expect(Array.isArray(improvedLifts)).toBe(true);
  });

  test('the list holds exactly the exercises that improved, most recent first, and its length is improvedCount', () => {
    expect(pass.improvedCount).toBe(2);
    expect(pass.improvedLifts).toHaveLength(pass.improvedCount);
    expect(pass.improvedLifts.map((l) => l.exerciseName)).toEqual(['Squat', 'Bench press']);
    // The steady curl is compared (it has two days) and is NOT listed as getting stronger.
    expect(pass.comparedCount).toBe(3);
    expect(pass.improvedLifts.map((l) => l.exerciseId)).not.toContain('e3');
  });

  test('the summary function itself keeps its original shape (no list leaks into it)', () => {
    expect(Object.keys(computeTrainingPillarSummary(SETS, EX_MAP, { now: NOW })).sort()).toEqual(
      ['baselineCount', 'comparedCount', 'featuredBest', 'improvedCount', 'namedBests', 'trainedCount'],
    );
  });

  test('headline "N of M" is the list length over the compared exercises, from the same result', () => {
    const h = strengthHeadline(pass);
    expect(h.improved).toBe(pass.improvedLifts.length);
    expect(h.text).toBe('2 of 3');
    expect(h.spoken).toContain(STRENGTH_EXPLAINER);
  });

  test('nothing compared yet: no headline, never "0 of 0"', () => {
    const none = computeStrengthLifts([set(1, { weight: 100 })], EX_MAP, { now: NOW });
    expect(strengthHeadline(none)).toBeNull();
    expect(strengthHeadline(computeStrengthLifts([], EX_MAP, { now: NOW }))).toBeNull();
  });

  test('a row carries the name, the best set in the person\'s unit and the day, with no invented change figure', () => {
    const row = liftRow(pass.improvedLifts[1], 'kg');
    expect(row.name).toBe('Bench press');
    expect(row.detail).toBe(`110${NBSP}kg × 5 · New best 13 Jun`);
    expect(row.detail).not.toMatch(/Up \d|\+\d/);
  });

  test('Personal best carries its label (review item 18) and the best set with the reps in words', () => {
    const card = personalBestCard(pass, 'kg');
    expect(card.label).toBe(PERSONAL_BEST_LABEL);
    expect(card.label).toBe('Latest personal best');
    expect(card.name).toBe(pass.featuredBest.exerciseName);
    expect(card.detail.startsWith(`${formatGymLoad(pass.featuredBest.weight, 'kg')} × ${pass.featuredBest.reps} reps · `)).toBe(true);
    expect(card.detail).toMatch(/ · \d{1,2} [A-Z][a-z]{2}/);
    expect(personalBestCard({ featuredBest: { exerciseName: 'Squat', exerciseId: 'e2', weight: 150, reps: 5 } }, 'kg').detail).toBe(`150${NBSP}kg × 5 reps`);
    expect(personalBestCard({ featuredBest: null }, 'kg')).toBeNull();
  });
});

describe('weights are written in the person\'s own unit, kept with the figure (S13, review item 60)', () => {
  test('a gym load is stored kilograms: a lbs setting converts it and prints lb (F-174)', () => {
    expect(formatGymLoad(102.058, 'lbs')).toBe(`225${NBSP}lb`);
    expect(formatGymLoad(102.5, 'kg')).toBe(`102.5${NBSP}kg`);
    expect(formatGymLoad(null, 'kg')).toBe('');
    expect(formatBestSet({ weight: 80, reps: 8 }, 'lbs')).toBe(`176.4${NBSP}lb × 8`);
  });

  test.each([
    ['Mon 23 Nov · 92.4 kg', `Mon 23 Nov · 92.4${NBSP}kg`],
    ['Mon 23 Nov · 14 st 9 lb', `Mon 23 Nov · 14${NBSP}st 9${NBSP}lb`],
    ['Average 203.7 lbs', `Average 203.7${NBSP}lbs`],
    ['Weighed 5 mornings', 'Weighed 5 mornings'],
  ])('a history line keeps its figure and unit together: %s', (input, expected) => {
    expect(keepFigureWithUnit(input)).toBe(expected);
  });
});

describe('Bodyweight follows the shared derivation in every safety state (S15)', () => {
  // A trend of ten smoothed weigh-ins, enough for a figure (state >= 2).
  const ewmaData = Array.from({ length: 10 }, (_, i) => ({ ewma: 82 - i * 0.05, date: `2026-06-0${(i % 9) + 1}` }));
  const base = { ewmaData, weeklyChange: -0.2, adaptiveBurn: null, intakeDaysLogged: 5, nowMs: NOW, lastWeighInMs: NOW };

  test('normal: the current trend figure, in the body-weight unit', () => {
    const s = bodyweightSection(deriveWeightTrend(base), 'kg');
    expect(s.withheld).toBe(false);
    expect(s.figure).toMatch(/kg$/);
    expect(s.caption).toBe('Current trend');
  });

  const lineFor = (ratePerWeek, deltaKg, unit) => bodyweightSection({
    ...deriveWeightTrend(base), showRate: true, twoWeek: { enough: true, ratePerWeek, deltaKg, spanDays: 14, count: 10 },
  }, unit).line;

  test('a steady two-week reading says "Holding steady" with no signed figure, in every body-weight unit', () => {
    for (const unit of ['kg', 'st', 'lbs']) {
      const line = lineFor(-0.0319, -0.06, unit);
      expect(line).toBe('Holding steady over the last 2 weeks');
      expect(line).not.toMatch(/[+-]\d/);
    }
  });

  test('an up and a down reading keep the rounded, signed rate (R156)', () => {
    expect(lineFor(0.4, 0.8, 'kg')).toBe('about +0.4 kg a week over the last 2 weeks');
    expect(lineFor(-0.4, -0.8, 'kg')).toBe('about -0.4 kg a week over the last 2 weeks');
    for (const unit of ['st', 'lbs']) {
      expect(lineFor(0.4, 0.8, unit)).toBe('about +0.9 lb a week over the last 2 weeks');
      expect(lineFor(-0.4, -0.8, unit)).toBe('about -0.9 lb a week over the last 2 weeks');
    }
  });

  test('calm mode alone: no figure, the derivation\'s own calm line', () => {
    const s = bodyweightSection(deriveWeightTrend({ ...base, calm: true }), 'kg');
    expect(s.withheld).toBe(true);
    expect(s.figure).toBeNull();
    expect(s.line).toBe(CALM_INSIGHT);
  });

  test('an open ED flag: no figure', () => {
    const s = bodyweightSection(deriveWeightTrend({ ...base, edFlagOpen: true }), 'kg');
    expect(s.withheld).toBe(true);
    expect(s.figure).toBeNull();
  });

  test('a failed read counts as an open flag (the hook maps it to the truthy sentinel): no figure', () => {
    const s = bodyweightSection(deriveWeightTrend({ ...base, edFlagOpen: !!'read_failed' }), 'kg');
    expect(s.figure).toBeNull();
  });

  test('a positive screening score is not part of this derivation: the section is as in the normal state', () => {
    // Screening adds only to Today and Coach (S15); it is never an input to the weight-trend derivation.
    expect(Object.keys(deriveWeightTrend(base))).not.toContain('scoffPositive');
    expect(bodyweightSection(deriveWeightTrend(base), 'kg').figure).not.toBeNull();
  });

  test('LAPSED trend (no weigh-in in 14 days, calm off, no flag): no figure, but NOT a safety withhold', () => {
    // pillarFigure is false here too ("no figure to show"), so it cannot be what says "withheld".
    const lapsed = deriveWeightTrend({ ewmaData: [], lastWeighInMs: NOW - 21 * DAY_MS, nowMs: NOW });
    expect(lapsed.lapsed).toBe(true);
    expect(lapsed.pillarFigure).toBe(false);
    const s = bodyweightSection(lapsed, 'kg');
    expect(s.figure).toBeNull();
    expect(s.withheld).toBe(false);
    expect(s.line).toMatch(/No weigh-in in the last 14 days/);
  });

  test('a lapsed trend under an open flag IS withheld (the derivation marks the flag)', () => {
    const lapsedFlag = deriveWeightTrend({ ewmaData: [], lastWeighInMs: NOW - 21 * DAY_MS, nowMs: NOW, edFlagOpen: true });
    expect(bodyweightSection(lapsedFlag, 'kg').withheld).toBe(true);
  });

  test('no weigh-ins: the honest empty line and no figure', () => {
    const s = bodyweightSection(deriveWeightTrend({ ewmaData: [], lastWeighInMs: null, nowMs: NOW }), 'kg');
    expect(s.figure).toBeNull();
    expect(s.withheld).toBe(false);
  });
});

describe('Training this week', () => {
  test('with a plan: "2 of 4" and a ring; the sets and the muscles from the strip', () => {
    const f = trainingWeekFigures({ value: '2 of 4', label: 'Workouts done', ring: [2, 4] }, { loggedSets: 1624, musclesWorked: 9 });
    expect(f.workouts).toEqual({ value: '2 of 4', label: 'Workouts done', ring: [2, 4] });
    // RE-PINNED 2026-12-19 (design round 2, R2): the label was shortened so it fits one or two lines at 360.
    expect(f.sets).toEqual({ value: '1,624', label: 'Sets, 9 muscles' });
  });

  test('without a plan: the plain count and no ring; one muscle is singular', () => {
    const f = trainingWeekFigures({ value: '1', label: 'Workouts this week', ring: null }, { loggedSets: 6, musclesWorked: 1 });
    expect(f.workouts).toEqual({ value: '1', label: 'Workouts this week', ring: null });
    expect(f.sets.label).toBe('Sets, 1 muscle');
  });
});
