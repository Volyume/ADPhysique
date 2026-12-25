// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * sessionShareData — pure builders for the post-session share card. Tests lock
 * the three rules: best lift = heaviest WORKING set, intensity thresholds, and
 * the title fallback chain.
 */
import {
  topSetFromExerciseData,
  intensityTier,
  shareSessionName,
  historyWorkoutTitle,
  liftOptionsFromExerciseData,
  defaultLiftIndex,
  shareCardTitle,
  shareHighlightOptions, compareWithPriorSessions, compareWithRoutineHistory,
} from '../sessionShareData';

describe('topSetFromExerciseData', () => {
  test('returns null with no data', () => {
    expect(topSetFromExerciseData(null)).toBeNull();
    expect(topSetFromExerciseData([])).toBeNull();
    expect(topSetFromExerciseData([{ name: 'Squat', loggedSets: [] }])).toBeNull();
  });

  test('never picks a warm-up even when it is the heaviest set', () => {
    const data = [{
      name: 'Bench',
      loggedSets: [
        { weight: 200, reps: 1, setType: 'warmup' },
        { weight: 100, reps: 8, setType: 'straight' },
      ],
    }];
    expect(topSetFromExerciseData(data)).toEqual({ weight: 100, reps: 8, exerciseName: 'Bench' });
  });

  test('picks the heaviest working set across all exercises', () => {
    const data = [
      { name: 'Row', loggedSets: [{ weight: 80, reps: 10, setType: 'straight' }] },
      { name: 'Deadlift', loggedSets: [{ weight: 180, reps: 5, setType: 'straight' }] },
    ];
    expect(topSetFromExerciseData(data)).toEqual({ weight: 180, reps: 5, exerciseName: 'Deadlift' });
  });

  test('parses string weights and tolerates missing reps', () => {
    const data = [{ name: 'Curl', loggedSets: [{ weight: '22.5', setType: 'straight' }] }];
    expect(topSetFromExerciseData(data)).toEqual({ weight: 22.5, reps: 0, exerciseName: 'Curl' });
  });

  test('EL-7: never picks a ballistic set even when it is the heaviest', () => {
    const data = [{
      name: 'Kettlebell Swing',
      loggedSets: [
        { weight: 200, reps: 1, setType: 'straight', evidenceClass: 'ballistic' },
        { weight: 20, reps: 20, setType: 'straight', evidenceClass: 'circuit_ballistic' },
        { weight: 100, reps: 8, setType: 'straight', evidenceClass: null },
      ],
    }];
    expect(topSetFromExerciseData(data)).toEqual({ weight: 100, reps: 8, exerciseName: 'Kettlebell Swing' });
  });

  test('EL-7: a plain circuit set is still a candidate', () => {
    const data = [{ name: 'Goblet Squat', loggedSets: [{ weight: 40, reps: 10, setType: 'straight', evidenceClass: 'circuit' }] }];
    expect(topSetFromExerciseData(data)).toEqual({ weight: 40, reps: 10, exerciseName: 'Goblet Squat' });
  });
});

describe('intensityTier', () => {
  test('epic on two PRs, big tonnage, or high set count', () => {
    expect(intensityTier(2, 0, 0)).toBe('epic');
    expect(intensityTier(0, 8001, 0)).toBe('epic');
    expect(intensityTier(0, 0, 25)).toBe('epic');
  });

  test('tough on one PR, moderate tonnage, or moderate set count', () => {
    expect(intensityTier(1, 0, 0)).toBe('tough');
    expect(intensityTier(0, 4001, 0)).toBe('tough');
    expect(intensityTier(0, 0, 18)).toBe('tough');
  });

  test('solid when nothing reaches a higher tier', () => {
    expect(intensityTier(0, 4000, 17)).toBe('solid');
    expect(intensityTier(0, 0, 0)).toBe('solid');
    expect(intensityTier(undefined, undefined, undefined)).toBe('solid');
  });
});

describe('shareSessionName', () => {
  test('prefers the trimmed routine name', () => {
    expect(shareSessionName('  Back + Delts (Width)  ', ['Row', 'Pulldown'])).toBe('Back + Delts (Width)');
  });

  test('joins the first two exercises and flags extras', () => {
    expect(shareSessionName('', ['Squat', 'Leg Press', 'Lunge'])).toBe('Squat & Leg Press +more');
    expect(shareSessionName(null, ['Squat', 'Leg Press'])).toBe('Squat & Leg Press');
  });

  test('falls back to a generic label with no routine and no exercises', () => {
    expect(shareSessionName('', [])).toBe('Workout complete');
    expect(shareSessionName(undefined)).toBe('Workout complete');
  });
});

// Founder order 2026-09-26 on the share image: "I want the user to be able to
// select their Top Lift rather than it just doing one", and exercise names do
// not appear on the image "at all".
describe('liftOptionsFromExerciseData', () => {
  const DATA = [
    { name: 'Bench', loggedSets: [
      { weight: 60, reps: 10, setType: 'warmup' },
      { weight: 100, reps: 5 },
      { weight: 100, reps: 7 },
      { weight: 90, reps: 8 },
    ] },
    { name: 'Kettlebell Swing', loggedSets: [{ weight: 32, reps: 20, evidenceClass: 'ballistic' }] },
    { name: 'Pull-up', loggedSets: [{ weight: 0, reps: 12 }] },
    { name: 'Squat', loggedSets: [{ weight: '140', reps: 3 }] },
    { name: 'Bench', loggedSets: [{ weight: 102.5, reps: 2 }] },
  ];

  test('one entry per exercise, its heaviest working set, in session order', () => {
    expect(liftOptionsFromExerciseData(DATA)).toEqual([
      { weight: 102.5, reps: 2, exerciseName: 'Bench' },
      { weight: 140, reps: 3, exerciseName: 'Squat' },
    ]);
  });

  test('more reps break a tie at the same weight', () => {
    const [bench] = liftOptionsFromExerciseData([DATA[0]]);
    expect(bench).toEqual({ weight: 100, reps: 7, exerciseName: 'Bench' });
  });

  test('the heaviest entry names what topSetFromExerciseData picks', () => {
    const top = topSetFromExerciseData(DATA);
    const options = liftOptionsFromExerciseData(DATA);
    const heaviest = options.reduce((a, o) => (o.weight > a.weight ? o : a));
    expect([heaviest.exerciseName, heaviest.weight]).toEqual([top.exerciseName, top.weight]);
  });

  test('nothing to choose from is an empty list, never a throw', () => {
    expect(liftOptionsFromExerciseData(null)).toEqual([]);
    expect(liftOptionsFromExerciseData([{ name: 'Plank', loggedSets: [{ weight: 0, reps: 1 }] }])).toEqual([]);
  });
});

describe('defaultLiftIndex', () => {
  const OPTIONS = [
    { weight: 100, reps: 5, exerciseName: 'Bench' },
    { weight: 180, reps: 5, exerciseName: 'Leg Press' },
    { weight: 60, reps: 8, exerciseName: 'Row' },
  ];

  test('opens on the heaviest lift that set a new best today', () => {
    expect(defaultLiftIndex(OPTIONS, [{ exerciseName: 'Row' }, { exerciseName: 'Bench' }])).toBe(0);
  });

  test('otherwise on the heaviest lift of the session', () => {
    expect(defaultLiftIndex(OPTIONS, [])).toBe(1);
    expect(defaultLiftIndex(OPTIONS)).toBe(1);
  });

  test('no options is -1 (no top lift)', () => {
    expect(defaultLiftIndex([], [{ exerciseName: 'Bench' }])).toBe(-1);
  });
});

describe('shareCardTitle', () => {
  const at = (h) => new Date(2026, 8, 26, h, 30).getTime();

  test('a named routine always wins', () => {
    expect(shareCardTitle('  Back + Delts (Width) ', at(7))).toBe('Back + Delts (Width)');
  });

  test('otherwise the time of day, never a list of exercise names', () => {
    expect(shareCardTitle('', at(7))).toBe('Morning workout');
    expect(shareCardTitle(null, at(13))).toBe('Afternoon workout');
    expect(shareCardTitle(null, at(19))).toBe('Evening workout');
    expect(shareCardTitle(null, at(23))).toBe('Night workout');
    expect(shareCardTitle(null, at(3))).toBe('Night workout');
    expect(shareCardTitle(null, new Date(2026, 8, 26, 9).toISOString())).toBe('Morning workout');
  });

  test('an unknown start time falls back to the generic label', () => {
    expect(shareCardTitle(null, null)).toBe('Workout complete');
    expect(shareCardTitle(undefined, 'not a date')).toBe('Workout complete');
  });
});

// Founder, 2026-09-26: "Are there any stats that could be included, like x%
// more volume than last time, heaviest session in x weeks and so on? They
// display elsewhere? ... We don't want to force them on but optional?", then
// "Get rid of the block 3 of week 5 thing. What benefit is there at all if
// having that in the share card", then, of the lines kept after that: "Why
// the fuck do we need 'all 4 workouts done this week' on a single workout
// share. What value does that give at all!?" The rule these pin: the image
// is one workout, and a line says something about THAT workout or it is not
// offered.
describe('shareHighlightOptions: only a fact about the workout being shared', () => {
  const texts = (facts) => shareHighlightOptions(facts).map((o) => o.text);

  test('nothing to say: nothing offered', () => {
    expect(shareHighlightOptions()).toEqual([]);
    expect(shareHighlightOptions({})).toEqual([]);
  });

  test('how this workout compares with its last 4 weeks, in everyday words, and never a negative one', () => {
    expect(texts({ comparison: { verdict: 'best', priorCount: 3 } })).toEqual(['Strongest workout in 4 weeks']);
    expect(texts({ comparison: { verdict: 'up', pct: 14, priorCount: 3 } })).toEqual(['Lifted 14% more than usual']);
    expect(texts({ comparison: { verdict: 'down', pct: -12, priorCount: 3 } })).toEqual([]);
    expect(texts({ comparison: { verdict: 'on_pace', pct: 2, priorCount: 3 } })).toEqual([]);
    expect(texts({ comparison: { verdict: 'first', priorCount: 0 } })).toEqual([]);
    // No earlier session behind the verdict: nothing to compare against.
    expect(texts({ comparison: { verdict: 'best', priorCount: 0 } })).toEqual([]);
  });

  test('never the week, the training block, a count of workouts or a first, whatever else the summary knows', () => {
    const facts = {
      comparison: { verdict: 'up', pct: 12, priorCount: 4 },
      milestone: { kind: 'sessions', threshold: 50 },
      weekProgress: { logged: 4, planned: 4 },
      mesoWeek: { weekIndex: 3, plannedWeeks: 5 },
    };
    expect(texts(facts)).toEqual(['Lifted 12% more than usual']);
    for (const milestone of [{ kind: 'sessions', threshold: 50 }, { kind: 'first_week' }, { kind: 'first_pr' }]) {
      expect(texts({ milestone })).toEqual([]);
    }
    expect(texts({ weekProgress: { logged: 4, planned: 4 } })).toEqual([]);
    const said = texts(facts).join(' ');
    expect(said).not.toMatch(/this week|block|week \d+ of \d+|workouts (logged|done)|\bfirst\b/i);
  });

  test('one comparison verdict, so at most one line, with a stable key and no app words or "you"', () => {
    for (const comparison of [
      { verdict: 'best', priorCount: 4 },
      { verdict: 'up', pct: 9, priorCount: 4 },
    ]) {
      const all = shareHighlightOptions({ comparison });
      expect(all).toHaveLength(1);
      expect(['best_4_weeks', 'more_than_usual']).toContain(all[0].key);
      expect(all[0].text).not.toMatch(/\byou(r)?\b/i);
      expect(all[0].text).not.toMatch(/\b(session|tonnage|volume|average|block|mesocycle)s?\b/i);
    }
  });

  test('source guard: the builder reads the comparison, and the unit it is written in, and nothing else', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'sessionShareData.js'), 'utf8');
    expect(src).toMatch(/export function shareHighlightOptions\(\{ comparison = null, units = 'kg' \} = \{\}\)/);
  });
});

// Founder, 2026-09-27: "I'm also not seeing the option of the comparison to
// last session, ie heavier than last session". How this workout compares
// with the last time the same workout was done: offered only when it is
// more, with the amount, alongside the 4-week line.
describe('the comparison with the last session', () => {
  const texts = (facts) => shareHighlightOptions(facts).map((o) => o.text);

  test('more than last time: the amount, in the athlete\'s unit, kept on one line', () => {
    expect(texts({ comparison: { verdict: 'on_pace', pct: 3, priorCount: 3, moreThanLast: 1240 } }))
      .toEqual(['Lifted 1,240\u00A0kg more than last workout']);
    expect(texts({ comparison: { verdict: 'on_pace', pct: 3, priorCount: 3, moreThanLast: 800 }, units: 'lbs' }))
      .toEqual(['Lifted 1,763.7\u00A0lb more than last workout']); // F-174: 800 stored kg read in pounds
  });

  test('it sits after the 4-week line, each with its own key', () => {
    const all = shareHighlightOptions({ comparison: { verdict: 'best', priorCount: 3, moreThanLast: 500 } });
    expect(all.map((o) => o.key)).toEqual(['best_4_weeks', 'more_than_last']);
  });

  test('never offered when it is the same or less, or with nothing before it', () => {
    for (const moreThanLast of [0, -300, 0.4, null, undefined, NaN]) {
      expect(texts({ comparison: { verdict: 'on_pace', pct: 0, priorCount: 3, moreThanLast } })).toEqual([]);
    }
    expect(texts({ comparison: { verdict: 'first', priorCount: 0, moreThanLast: 900 } })).toEqual([]);
  });
});

// Seen on a phone, 24 Dec 2026: a workout last done 32 days ago finished with "First time on this workout".
describe('compareWithRoutineHistory: a first time is only a workout never done before', () => {
  const DAY = 86400000;
  const NOW = 1_800_000_000_000;
  const since = NOW - 28 * DAY;
  test('never done: first', () => {
    expect(compareWithRoutineHistory([], 5000, { sinceMs: since })).toEqual({ verdict: 'first', priorCount: 0 });
  });
  test('done before, but not in the four weeks: nothing is claimed', () => {
    expect(compareWithRoutineHistory([{ startedAt: NOW - 32 * DAY, tonnage: 4800 }], 5000, { sinceMs: since })).toBeNull();
  });
  test('done in the four weeks: compared with those only', () => {
    const rows = [{ startedAt: NOW - 7 * DAY, tonnage: 4000 }, { startedAt: NOW - 60 * DAY, tonnage: 9000 }];
    expect(compareWithRoutineHistory(rows, 5000, { sinceMs: since })).toEqual(compareWithPriorSessions([rows[0]], 5000));
    expect(compareWithRoutineHistory(rows, 5000, { sinceMs: since }).verdict).toBe('best');
  });
  test('a past workout is never compared with the ones since, nor called a first because of them', () => {
    const then = NOW - 40 * DAY;
    const later = [{ startedAt: NOW - 7 * DAY, tonnage: 4000 }];
    expect(compareWithRoutineHistory(later, 5000, { sinceMs: then - 28 * DAY, beforeMs: then })).toEqual({ verdict: 'first', priorCount: 0 });
    const both = [...later, { startedAt: then - 7 * DAY, tonnage: 4500 }];
    expect(compareWithRoutineHistory(both, 5000, { sinceMs: then - 28 * DAY, beforeMs: then }).priorCount).toBe(1);
  });
});

describe('compareWithPriorSessions: the summary\'s verdict and the last session', () => {
  test('nothing before it: a first', () => {
    expect(compareWithPriorSessions([], 5000)).toEqual({ verdict: 'first', priorCount: 0 });
    expect(compareWithPriorSessions([{ tonnage: 0 }], 5000)).toEqual({ verdict: 'first', priorCount: 0 });
  });

  test('the verdicts, as the summary has always worked them out', () => {
    expect(compareWithPriorSessions([{ tonnage: 4000 }, { tonnage: 4500 }], 5000)).toMatchObject({ verdict: 'best', position: 1, total: 3, priorCount: 2, avgTonnage: 4250 });
    expect(compareWithPriorSessions([{ tonnage: 6000 }, { tonnage: 3000 }, { tonnage: 3000 }], 4500)).toMatchObject({ verdict: 'up', pct: 13 });
    expect(compareWithPriorSessions([{ tonnage: 6000 }, { tonnage: 6000 }], 5000)).toMatchObject({ verdict: 'down', pct: -17 });
    expect(compareWithPriorSessions([{ tonnage: 5200 }, { tonnage: 4900 }], 5000)).toMatchObject({ verdict: 'on_pace' });
  });

  test('the last session is the newest before it that has a total', () => {
    expect(compareWithPriorSessions([{ tonnage: 0 }, { tonnage: 4200 }, { tonnage: 3000 }], 5000).moreThanLast).toBe(800);
    expect(compareWithPriorSessions([{ tonnage: 5600 }, { tonnage: 3000 }], 5000).moreThanLast).toBe(-600);
  });
});

// D218 (founder order 2026-10-03, audit F-10): the summary's exercise list now
// carries each set's exercise type, so a distance or duration set (metres or
// seconds in the weight column) is never the share image's lift.
describe('D218: a distance or duration set is never a lift', () => {
  const { topSetFromExerciseData: top, liftOptionsFromExerciseData: options } = require('../sessionShareData');
  const data = [
    { name: 'Heel Walk', loggedSets: [{ weight: 400, reps: 90, setType: 'straight', exerciseType: 'distance' }] },
    { name: 'Plank', loggedSets: [{ weight: 20, reps: 60, setType: 'straight', exerciseType: 'duration' }] },
    { name: 'Bench Press', loggedSets: [{ weight: 100, reps: 5, setType: 'straight', exerciseType: 'weight_reps' }] },
  ];

  test('the top set is the heaviest loaded set', () => {
    expect(top(data)).toEqual({ weight: 100, reps: 5, exerciseName: 'Bench Press' });
  });

  test('the lift options leave the distance and duration exercises out', () => {
    expect(options(data).map((o) => o.exerciseName)).toEqual(['Bench Press']);
  });
});

describe('historyWorkoutTitle: a blank workout names itself from what was done and when', () => {
  // Thursday 24 December 2026, local time.
  const at = (hour) => new Date(2026, 11, 24, hour, 15).getTime();
  const names = ['Bench Press', 'Squat'];

  test('the fill-in the app stored is replaced by the day, the time of day and the exercises', () => {
    expect(historyWorkoutTitle({ name: 'Bench Press & Squat' }, { exerciseNames: names, atMs: at(12) }))
      .toBe('Thursday lunchtime: Bench Press and Squat');
    expect(historyWorkoutTitle({ name: 'Squat & Bench Press +more' }, { exerciseNames: [...names, 'Row'], atMs: at(15) }))
      .toBe('Thursday afternoon: Bench Press, Squat and 1 more');
    expect(historyWorkoutTitle({ name: null }, { exerciseNames: ['A', 'B', 'C', 'D'], atMs: at(18) }))
      .toBe('Thursday evening: A, B and 2 more');
    expect(historyWorkoutTitle({ name: 'Workout' }, { exerciseNames: [], atMs: at(8) }))
      .toBe('Thursday morning workout');
  });

  test('a routine name or a name the person gave always wins', () => {
    expect(historyWorkoutTitle({ routineName: 'Push', name: 'x' }, { exerciseNames: names, atMs: at(12) })).toBe('Push');
    expect(historyWorkoutTitle({ name: 'Gym with Sam' }, { exerciseNames: names, atMs: at(12) })).toBe('Gym with Sam');
  });

  test('with no time it keeps what there is', () => {
    expect(historyWorkoutTitle({ name: null }, {})).toBe('Workout');
  });
});
