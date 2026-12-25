// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * pastSessionSummary (LOC-868, F-226, F-227): the words and rows the workout
 * summary draws for a session's records and its 4-week comparison, for the
 * fresh finish and the past session alike.
 *
 * Pins:
 *  - a record row says what the record is ("New best: 34 kg × 8"), a most-reps
 *    record never calls itself a heavier lift, an assistance record keeps its word;
 *  - the comparison line is the one pair of sentences the fresh summary always
 *    had, a negative figure uses the true minus, and a PAST session never gets
 *    the live finish's forward-looking "First time on this session" line;
 *  - the 'first' verdict stays withheld under calm mode (the screen withholds every
 *    other verdict by not drawing the line at all);
 *  - a past session's title is its name or the time of day, never "Workout complete".
 */
import {
  recordDetailText, personalBestRows, comparisonCopy, pastSessionTitle, sessionDateText,
  postAudienceLine,
} from '../pastSessionSummary';

const NBSP = ' ';
const norm = (s) => s.replace(/[   ]/g, ' ');

describe('recordDetailText', () => {
  test('a weight record reads "New best: 34 kg × 8"', () => {
    expect(norm(recordDetailText({ type: 'heaviest_weight', weight: 34, reps: 8 }, 'kg'))).toBe('New best: 34 kg × 8');
    expect(norm(recordDetailText({ type: '1rm_estimate', weight: 100, reps: 5 }, 'kg'))).toBe('New best: 100 kg × 5');
  });

  test('the person\'s unit is printed', () => {
    expect(norm(recordDetailText({ type: 'heaviest_weight', weight: 70, reps: 8 }, 'lbs'))).toBe('New best: 154.3 lb × 8'); // F-174: 70 stored kg read in pounds
  });

  test('a most-reps record says reps, not a heavier lift', () => {
    expect(norm(recordDetailText({ type: 'most_reps_at_weight', weight: 34, reps: 9 }, 'kg'))).toBe('Most reps: 34 kg × 9');
  });

  test('an assistance record keeps the word assistance', () => {
    expect(norm(recordDetailText({ type: 'least_assistance', weight: 20, reps: 6 }, 'kg'))).toContain('assistance');
  });

  test('a record with no usable set falls back to its own label, and nothing yields empty text', () => {
    expect(recordDetailText({ type: 'heaviest_weight', label: 'New heaviest weight' }, 'kg')).toBe('New heaviest weight');
    expect(recordDetailText(null)).toBe('');
  });

  test('the figure and its unit are joined by a no-break space', () => {
    expect(recordDetailText({ type: 'heaviest_weight', weight: 34, reps: 8 }, 'kg')).toContain(`34${NBSP}kg`);
  });
});

describe('personalBestRows', () => {
  test('one row per record, named, with its detail and the exercise it opens', () => {
    const rows = personalBestRows([
      { exerciseId: 'ex1', exerciseName: 'Incline dumbbell press', type: 'heaviest_weight', weight: 34, reps: 8 },
      { exerciseId: 'ex2', exerciseName: 'Cable row', type: 'most_reps_at_weight', weight: 50, reps: 12 },
    ], 'kg');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ exerciseId: 'ex1', name: 'Incline dumbbell press' });
    expect(norm(rows[0].detail)).toBe('New best: 34 kg × 8');
    expect(rows[1].exerciseId).toBe('ex2');
    expect(new Set(rows.map((r) => r.key)).size).toBe(2);
  });

  test('a record with no exercise id still draws, and cannot open one', () => {
    const [row] = personalBestRows([{ exerciseName: 'Lat pulldown', type: 'heaviest_weight', weight: 60, reps: 10 }], 'kg');
    expect(row.exerciseId).toBeNull();
    expect(row.name).toBe('Lat pulldown');
  });

  test('nothing in, nothing out', () => {
    expect(personalBestRows([])).toEqual([]);
    expect(personalBestRows(undefined)).toEqual([]);
  });
});

describe('comparisonCopy', () => {
  const up = { verdict: 'up', pct: 12, position: 2, total: 5, priorCount: 4 };
  const down = { verdict: 'down', pct: -15, position: 5, total: 5, priorCount: 4 };

  test('up: signed percentage against the 4-week average', () => {
    const c = comparisonCopy(up);
    expect(c.headline).toBe('+12% vs your 4-week average');
    // Re-pinned 2026-12-20: usability round one (B6): the rank is by weight lifted over the last 4 weeks, said in plain words.
    expect(c.sub).toBe('2nd most weight lifted of your 5 workouts of this workout in the last 4 weeks.');
  });

  test('down: a true minus, and the calm sentence about sessions varying', () => {
    const c = comparisonCopy(down);
    expect(c.headline).toBe('−15% vs your 4-week average');
    expect(c.headline).not.toContain('-15');
    expect(c.sub).toMatch(/Workouts vary with recovery/);
  });

  test('best and on-pace keep their sentences', () => {
    expect(comparisonCopy({ verdict: 'best', priorCount: 3, total: 4 }).headline).toBe('Strongest workout in 4 weeks');
    expect(comparisonCopy({ verdict: 'on_pace', priorCount: 1 }).headline).toBe('On pace with your last workout');
    expect(comparisonCopy({ verdict: 'on_pace', priorCount: 3 }).headline).toBe('On pace with your last 3 workouts');
  });

  test('the live finish with no earlier session says what was saved, unless calm withholds it', () => {
    const first = { verdict: 'first', priorCount: 0 };
    expect(comparisonCopy(first).headline).toBe('First time on this workout');
    expect(comparisonCopy(first, { calmSuppressed: true })).toBeNull();
  });

  test('a past session never gets the forward-looking first-time line', () => {
    expect(comparisonCopy({ verdict: 'first', priorCount: 0 }, { past: true })).toBeNull();
  });

  test('nothing to compare yields no line', () => {
    expect(comparisonCopy(null)).toBeNull();
    expect(comparisonCopy({ verdict: 'up', pct: 20, priorCount: 0 })).toBeNull();
  });

  test('no line repeats a word', () => {
    for (const c of [up, down, { verdict: 'best', priorCount: 3, total: 4 }, { verdict: 'on_pace', priorCount: 2 }]) {
      const copy = comparisonCopy(c);
      expect(`${copy.headline} ${copy.sub}`).not.toMatch(/\b(\w+)\s+\1\b/i);
    }
  });
});

describe('pastSessionTitle and sessionDateText (F-227)', () => {
  test('the session\'s own name is the title', () => {
    expect(pastSessionTitle('Back Width A', 1_700_000_000_000)).toBe('Back Width A');
  });

  test('with no name it is the time of day, never "Workout complete"', () => {
    const morning = new Date(2026, 11, 3, 8, 30).getTime();
    expect(pastSessionTitle(null, morning)).toBe('Morning workout');
    expect(pastSessionTitle('', null)).toBe('Workout');
    expect(pastSessionTitle(undefined, undefined)).not.toBe('Workout complete');
  });

  test('the date is the day the workout was trained, in the app\'s one format', () => {
    const ended = new Date(2026, 11, 3, 18, 0).getTime();
    expect(sessionDateText({ startedAt: new Date(2026, 11, 2, 23, 0).getTime(), endedAt: ended })).toBe('3 Dec 2026');
    expect(sessionDateText({ startedAt: new Date(2026, 0, 9, 7, 0).getTime() })).toBe('9 Jan 2026');
  });
});

describe('postAudienceLine: who a post of the finished workout would reach', () => {
  test('only an adult whose profile says everyone is told everyone', () => {
    expect(postAudienceLine({ audience: 'everyone' })).toMatch(/everyone on Community/);
    for (const audience of ['followers', 'groups', null, undefined]) {
      expect(postAudienceLine({ audience })).toMatch(/people who follow you/);
    }
    expect(postAudienceLine({ audience: 'everyone', isMinor: true })).toMatch(/people who follow you/);
  });
});
