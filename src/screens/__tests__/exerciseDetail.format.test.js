/**
 * exerciseDetail.format.test.js (was ExerciseDetailScreen.format.test.js)
 *
 * LOC-868 (F-163, F-233, F-241, F-242): the pure writing rules of the Exercise
 * Detail screen (components/exercise/detailFormat.js) and the one takeaway
 * sentence the chart shows (chartWindows.e1rmTakeaway). Table tests over the
 * REAL functions.
 */
import {
  detailDate, DATE_UNAVAILABLE, lockupSet, plateauTitle, scoreWords, sentenceCase, chartYTicks, chartSeries,
} from '../../components/exercise/detailFormat';
import { e1rmTakeaway } from '../../lib/chartWindows';

describe('detailDate: one format, the year only when it is not this year', () => {
  const NOW = new Date(2026, 11, 4, 12);
  test.each([
    [new Date(2026, 8, 14, 9).getTime(), '14 Sep'],
    [new Date(2026, 0, 5, 9).getTime(), '5 Jan'],
    [new Date(2025, 8, 14, 9).getTime(), '14 Sep 2025'],
    [new Date(2026, 8, 14, 9).toISOString(), '14 Sep'],
  ])('%s reads %s', (value, expected) => {
    expect(detailDate(value, NOW)).toBe(expected);
  });
  test('a date that cannot be read says so and never throws', () => {
    expect(detailDate('not-a-real-date', NOW)).toBe(DATE_UNAVAILABLE);
    expect(detailDate(null, NOW)).toBe(DATE_UNAVAILABLE);
  });
});

describe('lockupSet: the one description of a set, with plain spaces for the lockup', () => {
  test.each([
    [{ weight: 100, reps: 5 }, {}, '100 kg × 5'],
    [{ weight: 100, reps: 5 }, { units: 'lbs' }, '220.5 lb × 5'], // F-174: 100 stored kg read in pounds
    [{ weight: 100, reps: 5 }, { repsWord: true }, '100 kg × 5 reps'],
    [{ weight: 30, reps: 10 }, { assisted: true }, '30 kg assistance × 10'],
    [{ weight: 50, reps: 12 }, { assisted: true, repsWord: true }, '50 kg assistance × 12 reps'],
    [{ weight: 0, reps: 45 }, { exerciseType: 'duration' }, '0:45'],
  ])('%j %j reads %s', (set, opts, expected) => {
    expect(lockupSet(set, opts)).toBe(expected);
  });
});

describe('plateauTitle (F-241): how long, never a verdict word', () => {
  test.each([
    [{ plateau: true, durationWeeks: 6, weeks: 6 }, 'No new best in about 6 weeks'],
    [{ plateau: true, weeks: 3 }, 'No new best in about 3 weeks'],
    [{ plateau: true, durationWeeks: 1 }, 'No new best in about 1 week'],
    // the authored plan's own stall rule carries no week count
    [{ message: 'No progress on Squat for 3 sessions.' }, 'No new best lately'],
    [null, 'No new best lately'],
  ])('%j reads %s', (plateau, expected) => {
    expect(plateauTitle(plateau)).toBe(expected);
    expect(plateauTitle(plateau)).not.toMatch(/stalled/i);
  });
});

describe('words for scores and tags (F-242)', () => {
  test('a score is "N of 5"', () => {
    expect(scoreWords(3)).toBe('3 of 5');
  });
  test.each([['compound', 'Compound'], ['Rear Delts', 'Rear delts'], ['rear_delts', 'Rear delts'], [null, '']])('%s reads %s', (v, expected) => {
    expect(sentenceCase(v)).toBe(expected);
  });
});

describe('the chart\'s axes (F-163)', () => {
  test('y rules sit at round values inside the data range', () => {
    expect(chartYTicks([82.5, 90, 100])).toEqual([90, 100]);
    expect(chartYTicks([100, 140])).toEqual([100, 120, 140]);
    expect(chartYTicks([60, 61])).toEqual([60, 60.5, 61]);
  });
  test('a flat or one-point series gets none (the chart spaces its own rules)', () => {
    expect(chartYTicks([60, 60])).toBeNull();
    expect(chartYTicks([60])).toBeNull();
    expect(chartYTicks([])).toBeNull();
  });
  test('points carry their own time, and only the first and last carry a date label', () => {
    const NOW = new Date(2026, 11, 4);
    const pts = [
      { date: new Date(2026, 8, 1).getTime(), e1rm: 80 },
      { date: new Date(2026, 9, 1).getTime(), e1rm: 85 },
      { date: new Date(2026, 10, 1).getTime(), e1rm: 90 },
    ];
    const series = chartSeries(pts, 'e1rm', NOW);
    expect(series.map((d) => d.value)).toEqual([80, 85, 90]);
    expect(series.map((d) => d.t)).toEqual(pts.map((p) => p.date));
    expect(series.map((d) => d.label)).toEqual(['1 Sep', undefined, '1 Nov']);
  });
});

describe('the chart takeaway sentence (F-242)', () => {
  const DAY = 86400000;
  const NOW = Date.now();
  const points = [{ t: NOW - 80 * DAY }, { t: NOW - 40 * DAY }, { t: NOW }];
  const dateOf = (p) => p.t;
  test('a history shorter than the window says how long it is, not "All 3 months"', () => {
    const text = e1rmTakeaway({ windowKey: '1Y', coversAll: true, points, dateOf, values: [65, 75, 82.5], unit: 'kg' });
    expect(text).toBe('Over 3 months: best 82.5 kg, up 17.5 kg.');
    expect(text).not.toMatch(/^All /);
  });
  test('a window the history fills keeps its own words', () => {
    const text = e1rmTakeaway({ windowKey: '3M', coversAll: false, points, dateOf, values: [65, 75, 82.5], unit: 'kg' });
    expect(text).toBe('3 months: best 82.5 kg, up 17.5 kg.');
  });
});
