/**
 * THE sample world (LOC-768 round 2, item 1). One invented person on one date;
 * every figure and date in both halves of the preview (screens2a and b/) reads
 * from this module, so no two frames can disagree. Nothing here is a real
 * person's data and no figure is a coaching verdict: the safety and engine
 * states are drawn from what the app's code does, named where they are used.
 *
 *   Person   Alex, male, 31, 180 cm (5 ft 11 in), 92.5 kg, handle @alexlifts.
 *            The programme is "Men’s Physique Off Season – Alex" (the approved
 *            Train screen's title with the persona's name), goal "Build muscle
 *            (lean gain)", 4 workouts a week.
 *   Date     Tuesday 24 November 2026 (the date on the approved screens). The
 *            week runs Monday 23 Nov to Sunday 29 Nov (UK weeks start Monday).
 *   Figures  The approved screens' own numbers are kept: 3,802 kcal with
 *            228 / 547 / 78 g (Approved-Nutrition.png), 92.5 kg (204 lb),
 *            Back Width A 17,192 kg, week 3 of 8, leg press
 *            180 kg × 20. (The approved "9 of 18" strength count is no longer
 *            kept: since round 3b it is counted from the persona's lifts.) Every other figure is plain arithmetic on those or
 *            a round test value, and is DERIVED here (rows, sums, remaining
 *            amounts, week counts, ranges), never typed into a frame.
 *
 * Exports are values screens use directly (strings already written with the
 * shared formatter in `kit/format.js`) plus the raw numbers behind them, so a
 * later task can derive a new state (a logged set, an eaten food) from the
 * same world instead of typing another figure.
 */
import {
  formatLoad, formatCount, formatSet, formatDate, formatDateRange, formatRange, formatSigned, joinSep,
} from './kit/format';

// ───────────────────────────── Person and date ─────────────────────────────

export const PERSON = Object.freeze({
  name: 'Alex',
  handle: 'alexlifts',
  sex: 'Male',
  heightCm: 180,
  heightFt: 5,
  heightIn: 11,
  heightText: '5 ft 11 in',
  born: Object.freeze({ y: 1995, m: 2, d: 14 }), // 14 March 1995 (month is zero-based)
});

const DAY_MS = 86400000;
/** The sample date: Tuesday 24 November 2026, as a UTC midnight. */
export const TODAY = new Date(Date.UTC(2026, 10, 24));
/** The date `n` days from today (negative: earlier). */
export const dayAt = (n) => new Date(TODAY.getTime() + n * DAY_MS);
/** Days from today to a date (0 today, +5 in five days). */
export const daysFrom = (d) => Math.round((d.getTime() - TODAY.getTime()) / DAY_MS);

/** Monday of the week that holds `d`. */
const mondayOf = (d) => new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY_MS);

export const AGE = (() => {
  const { y, m, d } = PERSON.born;
  let age = TODAY.getUTCFullYear() - y;
  if (TODAY.getUTCMonth() < m || (TODAY.getUTCMonth() === m && TODAY.getUTCDate() < d)) age -= 1;
  return age;
})();
/** "14 March 1995". */
export const BORN_TEXT = formatDate(new Date(Date.UTC(PERSON.born.y, PERSON.born.m, PERSON.born.d)), 'long');

/** Today's date in each style the screens use. */
export const DATE = formatDate(TODAY, 'header'); // "Tue, 24 Nov" (the approved Today header)
export const DATE_DAY = formatDate(TODAY, 'day'); // "Tue 24 Nov"
export const DATE_SHORT = formatDate(TODAY, 'short'); // "24 Nov"
export const DATE_TODAY = `Today, ${DATE_SHORT}`; // the approved Nutrition date row
export const YEAR = TODAY.getUTCFullYear();

/** "17 Nov" for the date `n` days from today. */
export const shortAt = (n) => formatDate(dayAt(n), 'short');
/** "Tue 17 Nov" for the date `n` days from today. */
export const dayTextAt = (n) => formatDate(dayAt(n), 'day');
/** "Tue 17" (the weekday and day of the month), for chart labels. */
export const dayNumAt = (n) => formatDate(dayAt(n), 'day').slice(0, 6);

// The week: Monday 23 Nov to Sunday 29 Nov. Last week: Monday 16 to Sunday 22.
const WEEK_START = mondayOf(TODAY);
const LAST_WEEK_START = new Date(WEEK_START.getTime() - 7 * DAY_MS);
export const THIS_WEEK = Object.freeze({ from: daysFrom(WEEK_START), to: daysFrom(WEEK_START) + 6 });
export const LAST_WEEK = Object.freeze({ from: daysFrom(LAST_WEEK_START), to: daysFrom(LAST_WEEK_START) + 6 });
/** A week as text: "Mon 16 Nov – Sun 22 Nov" ('day') or "16 Nov – 22 Nov" ('short'). */
export const weekText = (w, style = 'day') => formatDateRange(formatDate(dayAt(w.from), style), formatDate(dayAt(w.to), style));
export const LAST_WEEK_TEXT = weekText(LAST_WEEK);
export const THIS_WEEK_TEXT = weekText(THIS_WEEK);
/** "16 Nov – 22 Nov 2026". */
export const LAST_WEEK_SHORT_YEAR = `${weekText(LAST_WEEK, 'short')} ${YEAR}`;
/** "Week of 16 Nov 2026". */
export const LAST_WEEK_OF = `Week of ${formatDate(dayAt(LAST_WEEK.from), 'short-year')}`;
/** A week written the way the coaching screens do: "16 Nov to 22 Nov" (the app's own "to"). */
export const weekTo = (w) => `${formatDate(dayAt(w.from), 'short')} to ${formatDate(dayAt(w.to), 'short')}`;
export const LAST_WEEK_TO_YEAR = `${weekTo(LAST_WEEK)} ${YEAR}`;
/** The week before last, where the previous coaching decision sits. */
export const PRIOR_WEEK = Object.freeze({ from: LAST_WEEK.from - 7, to: LAST_WEEK.to - 7 });
export const PRIOR_WEEK_SHORT_YEAR = `${weekText(PRIOR_WEEK, 'short')} ${YEAR}`;
export const PRIOR_WEEK_OF = `Week of ${formatDate(dayAt(PRIOR_WEEK.from), 'short-year')}`;

// ───────────────────────────── Training ─────────────────────────────────────

export const UNITS = 'kg';
export const load = (kg) => formatLoad(kg, UNITS);
export const setText = (kg, reps) => formatSet(kg, reps, UNITS);

export const PROGRAMME = `Men’s Physique Off Season – ${PERSON.name}`;
export const PROGRAMME_LONG_A = 'Men’s Physique Off Season, Upper Lower Hypertrophy, High Volume Variant A';
export const PROGRAMME_LONG_B = 'Men’s Physique Off Season, Upper Lower Hypertrophy, High Volume Variant B';
export const PROGRAMMES = [PROGRAMME_LONG_A, PROGRAMME_LONG_B];

export const WORKOUT_NEXT = 'Upper Chest & Arms';
export const WORKOUT_LAST = 'Back Width A';
export const WORKOUT_LONG_A = 'Upper Body Strength A, long variant with extra volume for week three';
export const WORKOUT_LONG_B = 'Upper Body Strength B, long variant with extra volume for week three';
export const WORKOUTS_LONG = [WORKOUT_LONG_A, WORKOUT_LONG_B];
/**
 * The long look-alike frames (Today, Train) name the same two workouts wherever either appears: the
 * next workout is "...A" and the one done yesterday is "...B". Any other name is left as it is.
 */
export const longWorkoutName = (name) => (name === WORKOUT_NEXT ? WORKOUT_LONG_A : name === WORKOUT_LAST ? WORKOUT_LONG_B : name);

/** Programme week 3 of 8, four workouts a week. */
export const WEEK = Object.freeze({ n: 3, of: 8, perWeek: 4 });
export const WEEK_LABEL = `Week ${WEEK.n} of ${WEEK.of}`;

const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

/**
 * Finished workouts, newest first. `at` is days from today; `muscles` are the sets each
 * muscle got (they add up to `sets`). The two weeks' counts, sets and volume below are
 * sums over this list.
 */
export const WORKOUTS = Object.freeze([
  { name: 'Back Width A', prs: 1, at: -1, min: 50, sets: 20, loadKg: 17192, muscles: { Back: 12, 'Rear delts': 3, Biceps: 5 } },
  { name: 'Legs A', prs: 1, at: -3, min: 55, sets: 18, loadKg: 21480, muscles: { Quads: 8, Hamstrings: 5, Calves: 3, Glutes: 2 } },
  { name: 'Upper Chest & Arms', prs: 1, at: -5, min: 52, sets: 21, loadKg: 14120, muscles: { Chest: 8, 'Side delts': 4, Triceps: 6, Biceps: 3 } },
  { name: 'Shoulders & Arms B', prs: 1, at: -7, min: 48, sets: 19, loadKg: 9860, muscles: { 'Side delts': 5, 'Rear delts': 3, 'Front delts': 2, Biceps: 4, Triceps: 5 } },
]);
const within = (w) => WORKOUTS.filter((x) => x.at >= w.from && x.at <= w.to);
const addMuscles = (list) => {
  const out = {};
  list.forEach((x) => Object.entries(x.muscles).forEach(([m, n]) => { out[m] = (out[m] || 0) + n; }));
  return out;
};
const summarise = (list) => ({
  sessions: list.length,
  planned: WEEK.perWeek,
  sets: sum(list, (x) => x.sets),
  minutes: sum(list, (x) => x.min),
  loadKg: sum(list, (x) => x.loadKg),
  muscles: addMuscles(list),
});
/** This week so far (Mon 23 to today) and last week (Mon 16 to Sun 22). */
export const THIS_WEEK_TRAINING = Object.freeze(summarise(within({ from: THIS_WEEK.from, to: 0 })));
export const LAST_WEEK_TRAINING = Object.freeze(summarise(within(LAST_WEEK)));
/** Number of muscles that got sets this week. */
export const MUSCLES_TRAINED_THIS_WEEK = Object.keys(THIS_WEEK_TRAINING.muscles).length;
/** Last week's muscles, most sets first. */
export const LAST_WEEK_MUSCLES = Object.entries(LAST_WEEK_TRAINING.muscles).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
export const MOST_TRAINED_LAST_WEEK = LAST_WEEK_MUSCLES[0][0];
/** A finished workout's row detail: "Mon 23 Nov · 50 min · 20 sets", or "Yesterday · ..." when asked. */
export const workoutDetail = (w, { yesterday = false } = {}) => joinSep(yesterday && w.at === -1 ? 'Yesterday' : dayTextAt(w.at), `${w.min} min`, `${w.sets} sets`);
export const LAST_WORKOUT = WORKOUTS[0];
/** Finished workouts in last week. */
export const WORKOUTS_LAST_WEEK = Object.freeze(within(LAST_WEEK));

/**
 * Training blocks. The current block (3) began on the Monday two weeks before this week's, so it
 * is in week 3 of 8; block 2 ran 8 weeks and block 1 ran 6, back to back before it.
 */
const BLOCK3_START = THIS_WEEK.from - 14;
export const BLOCKS = Object.freeze([
  { n: 2, name: 'Hypertrophy', weeks: 8, workouts: [29, 32], endedAt: BLOCK3_START - 1 },
  { n: 1, name: 'Foundation', weeks: 6, workouts: [20, 24], endedAt: BLOCK3_START - 1 - 8 * 7 },
].map((b) => ({ ...b, title: `Block ${b.n}, ${b.name}`, detail: joinSep(`${b.weeks} weeks`, `ended ${shortAt(b.endedAt)}`) })));
export const CURRENT_BLOCK = BLOCKS[0].n + 1;
/** Completed workouts over longer spans: [done, planned]. */
export const CONSISTENCY = Object.freeze({ fourWeeks: [14, 16], twelveWeeks: [41, 48], weeksOnPlan: [3, 4], daysTraining: 365 });

/** The one injury the persona has recorded: temporary, until a date. */
export const LIMITATION = Object.freeze({ area: 'Left shoulder', untilAt: 26 });
export const LIMITATION_UNTIL = shortAt(LIMITATION.untilAt);

/** Personal bests set last week (the sum over last week's sessions). */
export const PBS_LAST_WEEK = sum(WORKOUTS_LAST_WEEK, (w) => w.prs);

export const EXERCISE_COUNT = 7;
/** The next workout's exercises. `last` and `best` are [kg, reps]; `target` is the rep range. */
export const EXERCISES = Object.freeze([
  { name: 'Incline dumbbell press', sets: 3, target: formatRange(8, 10), last: [32, 9], best: [34, 8] },
  { name: 'Machine chest press', sets: 3, target: formatRange(10, 12), last: [60, 11], best: [65, 10] },
  { name: 'Cable fly', sets: 3, target: formatRange(12, 15), last: [15, 13], best: [17.5, 12] },
  { name: 'Lateral raise', sets: 4, target: formatRange(12, 15), last: [10, 14], best: [12, 12] },
  { name: 'Triceps pushdown', sets: 3, target: formatRange(10, 12), last: [35, 11], best: [40, 10] },
  { name: 'Overhead cable extension', sets: 3, target: formatRange(10, 12), last: [25, 11], best: [27.5, 10] },
  { name: 'EZ-bar curl', sets: 3, target: formatRange(8, 10), last: [30, 9], best: [32.5, 8] },
].map((e) => ({ ...e, lastText: formatSet(e.last[0], e.last[1]), bestText: formatSet(e.best[0], e.best[1]) })));

/** Incline dumbbell press history, newest first: the three upper-body sessions before today (Thursdays), each [kg, reps] per set. */
export const INCLINE_HISTORY = Object.freeze([
  { at: -5, sets: [[32, 9], [32, 8], [32, 8]] },
  { at: -12, sets: [[32, 8], [30, 10], [30, 9]] },
  { at: -19, sets: [[30, 10], [30, 9], [30, 8]] },
].map((h) => ({ ...h, label: shortAt(h.at), detail: h.sets.map(([k, r]) => formatSet(k, r)).join(', ') })));

export const PLAN_DAYS = Object.freeze([
  { name: WORKOUT_LAST, detail: 'Completed yesterday', done: true },
  { name: WORKOUT_NEXT, detail: joinSep('Next workout', `${EXERCISE_COUNT} exercises`), next: true },
  { name: 'Legs A', detail: '6 exercises' },
  { name: 'Shoulders & Arms B', detail: `${EXERCISE_COUNT} exercises` },
]);

/**
 * Recovery by muscle, worked out from the finished workouts above by a sample rule (not the
 * app's engine): trained yesterday or today is "Recovering", two days ago "Nearly recovered",
 * three days or more "Ready". `weekSets` is the sets it got this week so far.
 */
const MUSCLE_ORDER = ['Chest', 'Back', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Front delts', 'Side delts', 'Rear delts', 'Biceps', 'Triceps'];
const lastSession = (muscle) => WORKOUTS.find((w) => w.muscles[muscle]);
export const MUSCLES = Object.freeze(MUSCLE_ORDER.map((name) => {
  const w = lastSession(name);
  const ago = w ? -w.at : 99;
  return {
    name,
    state: ago <= 1 ? 'Recovering' : ago === 2 ? 'Nearly recovered' : 'Ready',
    sets: THIS_WEEK_TRAINING.muscles[name] || 0,
    lastSets: w ? w.muscles[name] : 0,
  };
}).sort((a, b) => ['Recovering', 'Nearly recovered', 'Ready'].indexOf(a.state) - ['Recovering', 'Nearly recovered', 'Ready'].indexOf(b.state)));
export const RECOVERING = MUSCLES.filter((m) => m.state === 'Recovering').length;
export const NEARLY_RECOVERED = MUSCLES.filter((m) => m.state === 'Nearly recovered').length;
export const STILL_RECOVERING = RECOVERING + NEARLY_RECOVERED;
/** The muscle that recovers last: the one still recovering with the most sets in its last session. */
export const LAST_TO_RECOVER = [...MUSCLES].filter((m) => m.state === 'Recovering').sort((a, b) => b.lastSets - a.lastSets)[0].name;

/**
 * The Volume screen's range bar (item 52). Each muscle row draws the studied weekly range, the zone the plan aims at
 * inside it, and the muscle's sets as a bullet. The numbers are the live ones: `WEEKLY_BANDS` (src/lib/plan/science.js:85-92)
 * through `rangeBarFor` (src/lib/volumeJudgement.js:201-211), drawn by RangeBar.js and used at
 * VolumeHeatmapScreen.js:860-868. The aim is the normal growth range, or the focus range for a muscle the plan focuses on
 * (the persona's focus muscles are chest and shoulders).
 */
export const VOLUME_RANGE = Object.freeze({ from: 2, to: 42, normal: [10, 20], focus: [20, 30] });
export const FOCUS_MUSCLES = Object.freeze(['Chest', 'Front delts', 'Side delts', 'Rear delts']);
export const volumeBarFor = (muscle, sets) => {
  const [bandStart, bandEnd] = FOCUS_MUSCLES.includes(muscle) ? VOLUME_RANGE.focus : VOLUME_RANGE.normal;
  return { value: sets, max: Math.max(VOLUME_RANGE.to, sets), rangeStart: VOLUME_RANGE.from, rangeEnd: VOLUME_RANGE.to, bandStart, bandEnd };
};

/**
 * The words the live Volume screen uses to explain the range bar (LOC-768 round 3b, item 54). The band words are
 * `VOLUME_BAND_LABELS` (src/lib/volumeBandLabels.js:29-38) and the four tone words `VOLUME_TONE_LABELS` (:43-48); a test
 * holds both to those tables. The group of a muscle follows the live rule, `volumeBand` (src/lib/plan/bands.js:55-64)
 * through `groupFor` (src/lib/volumeJudgement.js:79-82): the same number is "Higher range for a focus" on a muscle the
 * plan picked and "Above the usual range" on one it did not. Every persona muscle is one the plan programmes, so a
 * muscle with no sets is judged "Too few to hold size" (src/lib/volumeLogged.js:223-226, `bandGroupFor`), not "No sets".
 */
export const VOLUME_BAND_WORDS = Object.freeze({
  below_maintenance: 'Too few to hold size',
  maintenance: 'Holds your size',
  between: 'Holds size, some growth',
  normal_growth: 'Usual range for growth',
  focus_range: 'Higher range for a focus',
  above_normal: 'Above the usual range',
  top_of_studied: 'Close to the upper limit',
  beyond_studied: 'More than needed',
});
export const VOLUME_TONE_WORDS = Object.freeze({ below: 'Low', building: 'Steady', growth: 'Growing', beyond: 'Very high' });
/** The groups from the lowest band up, the order the live screen reads them (VolumeHeatmapScreen.js:131-134). */
export const VOLUME_GROUP_ORDER = Object.freeze(Object.keys(VOLUME_BAND_WORDS));
/** The tone each group paints (src/lib/volumeJudgement.js:96-104). */
export const volumeToneForGroup = (group) => {
  if (group === 'below_maintenance') return 'below';
  if (group === 'maintenance' || group === 'between') return 'building';
  if (group === 'beyond_studied') return 'beyond';
  return 'growth';
};
const MAINTENANCE_TOP = 6; // WEEKLY_BANDS.maintenanceTop, src/lib/plan/science.js:87
export const volumeGroupFor = (muscle, sets) => {
  const { from, normal, focus } = VOLUME_RANGE;
  if (sets < from) return 'below_maintenance';
  if (sets <= MAINTENANCE_TOP) return 'maintenance';
  if (sets < normal[0]) return 'between';
  if (sets <= normal[1]) return 'normal_growth';
  if (sets <= focus[1]) return FOCUS_MUSCLES.includes(muscle) ? 'focus_range' : 'above_normal';
  if (sets <= VOLUME_RANGE.to) return 'top_of_studied';
  return 'beyond_studied';
};
/** The persona's muscles grouped by band with counts, in the live order; a group with no muscle is left out. */
export const VOLUME_GROUPS = Object.freeze(VOLUME_GROUP_ORDER
  .map((group) => ({ group, tone: volumeToneForGroup(group), label: VOLUME_BAND_WORDS[group], muscles: MUSCLES.filter((m) => volumeGroupFor(m.name, m.sets) === group) }))
  .filter((g) => g.muscles.length > 0));

/**
 * The persona's tracked lifts. `changeKg` is the change in the best set's weight over 30 days, and the trend line is
 * written from it, so a lift that did not improve cannot read as one that did (LOC-768 round 3, item 48).
 */
export const LIFTS = Object.freeze([
  { name: 'Leg press', best: [180, 20], changeKg: 10 },
  { name: 'Incline dumbbell press', best: [34, 8], changeKg: 2 },
  { name: 'Lat pulldown', best: [75, 10], changeKg: 5 },
  { name: 'Seated row', best: [70, 10], changeKg: 5 },
  { name: 'EZ-bar curl', best: [32.5, 8], changeKg: 0 },
].map((l) => ({
  ...l,
  bestText: formatSet(l.best[0], l.best[1]),
  trend: l.changeKg > 0 ? `Up ${l.changeKg} kg in 30 days` : 'Same as 30 days ago',
})));
/** The lifts whose best set improved in the last 30 days: the ones "Getting stronger" lists. */
export const LIFTS_IMPROVED = Object.freeze(LIFTS.filter((l) => l.changeKg > 0));
/**
 * Strength: exercises whose best set improved in the last 30 days, of those tracked (LOC-768 round 3b, item 55). Both
 * figures are counted from the persona's lifts above, so the headline on Progress and Lifts is the length of the list
 * under "Getting stronger" and can never disagree with it.
 */
export const STRENGTH = Object.freeze({ improved: LIFTS_IMPROVED.length, tracked: LIFTS.length });
export const STRENGTH_TEXT = `${STRENGTH.improved} of ${STRENGTH.tracked}`;
/** The most recent personal best, for Coach and Progress lines. */
export const RECENT_BEST = LIFTS[1];
/** Estimated one-rep max (Epley), rounded: 34 kg × 8 gives 43 kg. */
export const oneRepMax = (kg, reps) => Math.round(kg * (1 + reps / 30));
export const INCLINE = Object.freeze({
  ...LIFTS[1],
  oneRepMax: oneRepMax(...LIFTS[1].best),
  timesLogged: 12,
  /** The estimated one-rep max over the last seven sessions; the last point is today's estimate. */
  e1rmSeries: Object.freeze([38, 39, 39.5, 40.5, 41, 42, oneRepMax(...LIFTS[1].best)]),
});
/**
 * A set is a new personal best only when its estimated one-rep max (Epley, unrounded) is higher than
 * the best set's. A tie (34 kg × 8 against a best of 34 kg × 8) is not a new best.
 */
const epley = (kg, reps) => kg * (1 + reps / 30);
export const isPersonalBest = (kg, reps, best = INCLINE.best) => epley(kg, reps) > epley(best[0], best[1]);

/**
 * The workout the journey follows from Today to the share card (LOC-768 item 2): the next workout,
 * Upper Chest & Arms, started this morning, with three sets of its first exercise logged before
 * Finish. The logger ticks these sets, the finish dialog counts them, the summary and the share
 * card read the same counts and load. Set 3 beats the best set (34 kg × 8) by a rep; sets 1 and 2
 * do not. Eight minutes: three sets and two rests of about two minutes.
 */
const JOURNEY_SETS = [[32, 9], [32, 8], [34, 9]];
const JOURNEY_MIN = 8;
export const JOURNEY = Object.freeze((() => {
  const sets = JOURNEY_SETS.map(([kg, reps]) => ({ kg, reps, text: formatSet(kg, reps), personalBest: isPersonalBest(kg, reps) }));
  const best = sets.filter((s) => s.personalBest).sort((a, b) => epley(b.kg, b.reps) - epley(a.kg, a.reps))[0] || null;
  return {
    name: WORKOUT_NEXT,
    exercise: EXERCISES[0].name,
    exerciseCount: 1,
    sets,
    setCount: sets.length,
    min: JOURNEY_MIN,
    loadKg: sum(sets, (s) => s.kg * s.reps),
    best,
    /** Row detail for the share card: "8 min · 3 sets · 850 kg lifted". */
    detail: joinSep(`${JOURNEY_MIN} min`, `${sets.length} sets`, `${formatCount(sum(sets, (s) => s.kg * s.reps))} kg lifted`),
  };
})());
/** The most recent finished session of the next workout's name, for lists. */
export const SUMMARY_WORKOUT = WORKOUTS.find((w) => w.name === WORKOUT_NEXT);
/** Longer-range sample figures the Progress screens read. */
export const YEAR_OF_LIFTS = Object.freeze({ workouts: 187, tonnes: 212 });
export const SNAPSHOTS = Object.freeze({ workouts: 312, weighIns: 41 });
const MONTH_BEFORE = (n) => new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth() - n, 1));
/** Monthly recaps, newest first: the two full months before this one. */
export const RECAPS = Object.freeze([{ n: 1, workouts: 16, pbs: 2 }, { n: 2, workouts: 14, pbs: 3 }].map((r) => ({ ...r, month: formatDate(MONTH_BEFORE(r.n), 'month') })));
export const THIS_MONTH = formatDate(TODAY, 'month');

/** The gym challenge the persona is in: it began 50 days ago (Mon 5 Oct) and ends in 5 days (Sun 29 Nov). */
export const CHALLENGE = Object.freeze({ startAt: -50, endAt: 5, daysLeft: 5, range: `${shortAt(-50)} to ${shortAt(5)}` });

/** Community: who the person follows, and what shows on the Today badge. */
export const SOCIAL = Object.freeze({ following: 2, followers: 1, trainedToday: 2, unread: 3 });

// ───────────────────────────── Body ─────────────────────────────────────────

/** Morning weigh-ins: days from today and kg. Today's is not logged yet. */
export const WEIGH_INS = Object.freeze([
  { at: -1, kg: 92.4 }, { at: -2, kg: 92.6 }, { at: -3, kg: 92.5 }, { at: -6, kg: 92.2 }, { at: -8, kg: 92.1 },
]);
/** The trend (smoothed) on each of the last seven days, oldest first, ending today (kg). */
export const TREND_SERIES = Object.freeze([92.3, 92.3, 92.4, 92.4, 92.4, 92.5, 92.5]);
const r1 = (n) => Math.round(n * 10) / 10;
export const TREND_KG = TREND_SERIES[TREND_SERIES.length - 1];
const TREND_WEEK_AGO = TREND_SERIES[0];
const TREND_TWO_WEEKS_AGO = 92.1;
export const TREND_WEEK_CHANGE = r1(TREND_KG - TREND_WEEK_AGO); // +0.2
export const TREND_FORTNIGHT_CHANGE = r1(TREND_KG - TREND_TWO_WEEKS_AGO); // +0.4
/** Average change per week over the last two weeks. */
export const TREND_PER_WEEK = r1(TREND_FORTNIGHT_CHANGE / 2); // +0.2
export const LAST_WEIGH_IN = WEIGH_INS[0];
export const WEIGH_INS_FORTNIGHT = WEIGH_INS.filter((w) => w.at >= -13).length;
/** The count needed in a fortnight before the trend is assessed (the app's rule). */
export const WEIGH_INS_NEEDED = 7;
export const BODY = Object.freeze({
  kg: TREND_KG,
  last: LAST_WEIGH_IN.kg,
  weighIns: `${WEIGH_INS_FORTNIGHT} of ${WEIGH_INS_NEEDED}`,
});
export const TREND_TEXT = load(TREND_KG);
/** "+0.2 kg", or "−0.4 kg" with a true minus. */
export const signedKg = (n) => `${formatSigned(n, 1)} kg`;
/** Weigh-ins logged this week so far, and the days in it so far. */
export const WEIGH_INS_THIS_WEEK = Object.freeze({ logged: WEIGH_INS.filter((w) => w.at >= THIS_WEEK.from && w.at <= 0).length, of: 0 - THIS_WEEK.from + 1 });
/** Weigh-in days logged last week, of 7. */
export const WEIGH_INS_LAST_WEEK = WEIGH_INS.filter((w) => w.at >= LAST_WEEK.from && w.at <= LAST_WEEK.to).length;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/**
 * Weigh-ins grouped by week, newest week first, as the live History does (BodyMetricsScreen.js:1477-1530,
 * `weekGroupHeader` in lib/bodyMetricsDisplay.js:473): only days with a weigh-in are listed, so a day
 * without one has no row. `open` is the week still running.
 */
export const WEIGH_IN_WEEKS = Object.freeze((() => {
  const byWeek = new Map();
  WEIGH_INS.forEach((w) => {
    const start = daysFrom(mondayOf(dayAt(w.at)));
    byWeek.set(start, [...(byWeek.get(start) || []), w]);
  });
  return [...byWeek.entries()].sort((a, b) => b[0] - a[0]).map(([start, entries]) => ({
    start,
    open: start === THIS_WEEK.from,
    count: entries.length,
    averageKg: r1(sum(entries, (e) => e.kg) / entries.length),
    entries,
  }));
})());
/** "Week of 16 Nov · average 92.4 kg · 4 weigh-ins"; under calm mode or an open flag the average is withheld and the count stays. */
export const weekGroupHeader = (g, { withhold = false } = {}) => {
  const head = `Week of ${shortAt(g.start)}`;
  if (withhold) return joinSep(head, plural(g.count, 'weigh-in', 'weigh-ins'));
  return joinSep(head, `average${g.open ? ' so far' : ''} ${load(g.averageKg)}`, plural(g.count, 'weigh-in', 'weigh-ins'));
};
/** A History row: "Mon 23 Nov · 92.4 kg" (the live `historyRowTitle`). */
export const weighInRowTitle = (w) => joinSep(dayTextAt(w.at), load(w.kg));
export const MEASUREMENTS = Object.freeze([
  { name: 'Waist', cm: 84 }, { name: 'Chest', cm: 108 }, { name: 'Upper arm', cm: 39 },
].map((m) => ({ ...m, at: -7, detail: joinSep(`${m.cm} cm`, shortAt(-7)) })));
export const PHOTO_SETS = Object.freeze([{ at: -7, count: 3 }, { at: -21, count: 3 }, { at: -35, count: 3 }].map((p) => ({ ...p, label: shortAt(p.at), detail: `${p.count} photos` })));

// ───────────────────────────── Nutrition ────────────────────────────────────

const KCAL_PER_G = { p: 4, c: 4, f: 9 };
/** Daily targets (Approved-Nutrition.png): 3,802 kcal = 228 × 4 + 547 × 4 + 78 × 9. */
export const TARGETS = Object.freeze({ kcal: 3802, p: 228, c: 547, f: 78 });
export const MACRO_LABELS = Object.freeze({ p: 'Protein', c: 'Carbs', f: 'Fat' });
export const WATER_TARGET_L = '3.0';
const pct = (g, key) => Math.round(((g * KCAL_PER_G[key]) / TARGETS.kcal) * 100);
export const MACRO_SHARE = Object.freeze({ p: pct(TARGETS.p, 'p'), c: pct(TARGETS.c, 'c'), f: pct(TARGETS.f, 'f') });
/** Targets are worked out from the last logged weight. Protein per kilo of that, "2.47". */
export const PROTEIN_PER_KG = (TARGETS.p / LAST_WEIGH_IN.kg).toFixed(2);
/** The estimated range the target sits in (±10%), and its slider ends rounded to 100. */
export const KCAL_RANGE = Object.freeze({ low: Math.round(TARGETS.kcal * 0.9), high: Math.round(TARGETS.kcal * 1.1) });
export const KCAL_SLIDER = Object.freeze({ low: Math.round(KCAL_RANGE.low / 100) * 100, high: Math.round(KCAL_RANGE.high / 100) * 100 });
/** Protein per meal across four meals a day. */
export const PROTEIN_PER_MEAL = Math.round(TARGETS.p / 4);

/** The foods logged on a full day (grams and kcal each); meals and the day's totals are sums over these. */
export const LOGGED_MEALS = Object.freeze([
  { title: 'Meal 1', includes: 'Breakfast', protein: 25, items: [['Porridge oats', 70, 265], ['Whole eggs (medium/large)', 120, 157], ['Banana', 100, 89]] },
  { title: 'Meal 2', includes: 'Lunch', protein: 58, items: [['Chicken breast fillet (cooked)', 160, 264], ['White rice (cooked)', 180, 234], ['Mixed veg', 150, 53]] },
  { title: 'Meal 3', includes: 'Dinner', protein: 44, items: [['Salmon fillet (cooked)', 150, 312], ['Sweet potato (baked)', 180, 207], ['Broccoli', 130, 44]] },
].map((m) => {
  const kcal = sum(m.items, (i) => i[2]);
  return {
    ...m,
    kcal,
    detail: joinSep(`Includes ${m.includes}`, `${kcal} kcal`, `${m.protein} g protein`),
    rows: m.items.map(([name, g, k]) => ({ name, detail: joinSep(`${g} g`, `${k} kcal`) })),
  };
}));
/** Protein, carbs and fat in each portion of the Meal 2 foods, in grams. */
const PORTION_MACROS = { 'Chicken breast fillet (cooked)': [50, 0, 6], 'White rice (cooked)': [5, 50, 1], 'Mixed veg': [4, 9, 1] };
/** The foods logged at Meal 2, offered again as Recent foods (all are curated staples, source Volyume). */
export const RECENT_FOODS = Object.freeze(LOGGED_MEALS[1].items.map(([name, g, k]) => ({
  name,
  meta: joinSep(`${g} g`, `${k} kcal`, 'Volyume'),
  macros: joinSep(...['P', 'C', 'F'].map((l, i) => `${PORTION_MACROS[name][i]} ${l}`)),
})));
/** The day's totals after those three meals (carbs and fat are the persona's logged grams). */
export const LOGGED_DAY = Object.freeze({
  kcal: sum(LOGGED_MEALS, (m) => m.kcal),
  p: sum(LOGGED_MEALS, (m) => m.protein),
  c: 186,
  f: 43,
});

/**
 * The Nutrition summary for a day on which `eaten` ({kcal, p, c, f}) was logged: what
 * remains is the target less what was eaten, never typed.
 */
export function dayFigures(eaten = { kcal: 0, p: 0, c: 0, f: 0 }) {
  const remaining = TARGETS.kcal - eaten.kcal;
  const macros = ['p', 'c', 'f'].map((key) => ({
    key,
    label: MACRO_LABELS[key],
    figures: `${eaten[key]} of ${TARGETS[key]} g`,
    remaining: `${TARGETS[key] - eaten[key]} g to go`,
    value: eaten[key],
    max: TARGETS[key],
  }));
  return {
    remainingKcal: remaining,
    hero: formatCount(remaining),
    heroLabel: 'kcal remaining',
    sub: `${formatCount(eaten.kcal)} of ${formatCount(TARGETS.kcal)} kcal`,
    emptyNote: eaten.kcal === 0 ? 'Nothing logged yet' : undefined,
    ringValue: eaten.kcal,
    ringMax: TARGETS.kcal,
    macros,
  };
}
/**
 * Today's log before its first entry (LOC-796 ruling): nothing eaten yet, so the whole of today's target remains. The same day with
 * all three meals in is `DAY_FULL`, read from the food log below; 1,625 eaten + 2,177 remaining = this 3,802.
 */
export const DAY_EMPTY = Object.freeze(dayFigures());

/**
 * THE persona's food log (LOC-768 round 3b, item 56): one dated list, and every food figure in every frame is read
 * from it: the diary (today's entry), Trends (the seven days ending today), the weekly story and the check-in (the
 * review week, 16 to 22 Nov) and the meal-reminder offer. A day is on the list only if food was logged on it. Today is
 * Tue 24 Nov, the day the diary shows with its three meals (1,625 kcal); one earlier day, Fri 20 Nov, was logged
 * too, so a day in the review week and a day in the trailing week are both there. The earlier day's kcal is its
 * macros' (4 kcal a gram of protein and carbs, 9 of fat), so it is never typed.
 */
const macroKcal = (d) => d.p * KCAL_PER_G.p + d.c * KCAL_PER_G.c + d.f * KCAL_PER_G.f;
export const FOOD_LOG = Object.freeze([
  { at: -4, p: 160, c: 290, f: 62 },
  { at: 0, ...LOGGED_DAY },
].map((d) => Object.freeze({ ...d, kcal: d.kcal ?? macroKcal(d) })));
/** The seven days ending today, the window Trends and the meal-reminder offer read (today included). */
export const TRAILING_WEEK = Object.freeze({ from: -6, to: 0 });
export const foodDaysIn = (win) => FOOD_LOG.filter((d) => d.at >= win.from && d.at <= win.to);
/**
 * The same figures the live Trends and Weekly story read over a window: days logged, the mean of each, and the days a
 * target was hit. A hit is within the live tolerance of the target (src/lib/food/adherence.js:12-17, `ADHERENCE_TOLERANCE`:
 * kcal and protein 10%, carbs and fat 15%).
 */
const TOLERANCE = Object.freeze({ kcal: 0.10, p: 0.10, c: 0.15, f: 0.15 });
export const foodSummary = (win) => {
  const days = foodDaysIn(win);
  const mean = (key) => (days.length ? Math.round(sum(days, (d) => d[key]) / days.length) : 0);
  const hits = (key) => days.filter((d) => Math.abs(d[key] - TARGETS[key]) <= TARGETS[key] * TOLERANCE[key]).length;
  return {
    days: days.length,
    avgKcal: mean('kcal'),
    avgP: mean('p'),
    avgC: mean('c'),
    avgF: mean('f'),
    kcalDays: hits('kcal'),
    proteinDays: hits('p'),
    carbDays: hits('c'),
    fatDays: hits('f'),
  };
};
/** The day shown in the diary is the log's entry for today. */
export const TODAY_FOOD = FOOD_LOG.find((d) => d.at === 0);
export const DAY_FULL = Object.freeze(dayFigures(TODAY_FOOD));
/**
 * Today's Nutrition line: the target less what the log has for today, "2,177 kcal remaining" (LOC-793 review: Today and the
 * Nutrition tab read the one log, like Trends and the diary). The first-food journey's two frames, `nutrition-diary-empty` and
 * `nutrition-diary-added`, are today's log at two earlier points in the day, not another day (CEO ruling, LOC-796): before its
 * first entry (`DAY_EMPTY`, 0 eaten), and after it (`DAY_AFTER_FIRST_FOOD`, the Meal 2 chicken, which is one of the three
 * logged meals' foods). Both are prefixes of the day `DAY_FULL` completes.
 */
export const REMAINING_TEXT = `${DAY_FULL.hero} kcal remaining`;
/** Trends: the seven days ending today, oldest first, with 0 on a day that was not logged. */
export const KCAL_WEEK = Object.freeze(Array.from({ length: 7 }, (_, i) => {
  const at = TRAILING_WEEK.from + i;
  const logged = FOOD_LOG.find((d) => d.at === at);
  return { at, day: formatDate(dayAt(at), 'day').slice(0, 3), kcal: logged ? logged.kcal : 0, logged: !!logged };
}));
export const TRAILING_FOOD = Object.freeze(foodSummary(TRAILING_WEEK));
/** Days logged before today inside the trailing week: what the meal-reminder offer counts for an empty day. */
export const FOOD_DAYS_BEFORE_TODAY = foodDaysIn({ from: TRAILING_WEEK.from, to: -1 }).length;
/** The review week, Mon 16 to Sun 22 Nov: what the weekly story and the check-in read. */
export const REVIEW_FOOD = Object.freeze(foodSummary(LAST_WEEK));
export const DAYS_LOGGED_OF_7 = REVIEW_FOOD.days;
export const LOGGED_AVERAGE = REVIEW_FOOD.avgKcal;

/**
 * The day's meal plan: the original four-meal plan scaled to the persona's targets. Foods
 * scale with their main macro (carbs by the carb factor, protein by the protein factor, fat
 * by the fat factor), each meal's macros scale by the same three factors, and kcal is
 * 4P + 4C + 9F, so the day totals come to the targets.
 */
const SCALE = { p: TARGETS.p / 170, c: TARGETS.c / 315, f: TARGETS.f / 80 };
const planGrams = (g, key) => {
  const v = g * SCALE[key];
  return key === 'f' ? Math.round(v) : Math.round(v / 5) * 5;
};
const PLAN_SOURCE = [
  { title: 'Meal 1', name: 'Overnight oats', macros: { p: 45, c: 52, f: 19 },
    foods: [[60, 'c', 'Porridge oats'], [50, 'p', 'Total 0% Greek yoghurt'], [30, 'p', 'Whey protein'], [55, 'c', 'Skimmed milk'], [25, 'f', 'Peanut butter']],
    season: [['Cinnamon.', 'Natural sweetness, no sugar.'], ['Vanilla extract.', 'Rounds out the flavour.'], ['Cocoa powder.', 'A chocolate version.'], ['Lemon zest.', 'A fresh, bright twist.']] },
  { title: 'Meal 2', name: 'Baked salmon, rice & broccoli', macros: { p: 43, c: 118, f: 17 },
    foods: [[120, 'p', 'Salmon fillet (cooked)', 'cooked'], [390, 'c', 'White rice (cooked)', 'cooked'], [120, 'c', 'Broccoli']],
    season: [['Dill & lemon.', 'The pairing salmon was born for.'], ['Garlic & black pepper.', 'Savoury depth on the fish.'], ['Chilli flakes.', 'A little heat against the rich salmon.'], ['A splash of soy sauce.', 'Glazes the rice and broccoli.']] },
  { title: 'Meal 3', name: 'Turkey mince stir-fry', macros: { p: 32, c: 71, f: 27 },
    foods: [[105, 'p', 'Turkey breast mince (cooked)', 'listed'], [220, 'c', 'White rice (cooked)', 'cooked'], [120, 'c', 'Stir-fry veg'], [20, 'f', 'Olive oil']],
    season: [['A splash of soy sauce.', 'The savoury base of any stir-fry.'], ['Fresh ginger & garlic.', 'The aromatic heart of the wok.'], ['Chilli flakes.', 'Heat to taste.'], ['Spring onion.', 'Fresh, sharp finish off the heat.'], ['Lime.', 'A squeeze brightens everything.']] },
  { title: 'Meal 4', name: 'Chicken & tomato pasta', macros: { p: 51, c: 75, f: 18 },
    foods: [[115, 'p', 'Chicken breast fillet (cooked)', 'cooked'], [80, 'c', 'Pasta (dry)', 'raw'], [125, 'c', 'Tomato sauce'], [100, 'c', 'Broccoli'], [10, 'f', 'Olive oil']],
    season: [['Garlic & basil.', 'The heart of a tomato pasta.'], ['Dried oregano.', 'A quiet Italian aroma.'], ['Chilli flakes.', 'For an arrabbiata-style kick.'], ['Black pepper.', 'Sharpens the sauce.']] },
];
// Scale each meal's macros, then put the rounding remainder on the last meal so the day equals the targets.
const planMacros = PLAN_SOURCE.map((m) => ({ p: Math.round(m.macros.p * SCALE.p), c: Math.round(m.macros.c * SCALE.c), f: Math.round(m.macros.f * SCALE.f) }));
['p', 'c', 'f'].forEach((k) => { planMacros[planMacros.length - 1][k] += TARGETS[k] - sum(planMacros, (m) => m[k]); });
export const MEAL_PLAN = Object.freeze(PLAN_SOURCE.map((m, i) => {
  const mm = planMacros[i];
  const kcal = mm.p * KCAL_PER_G.p + mm.c * KCAL_PER_G.c + mm.f * KCAL_PER_G.f;
  return {
    title: m.title,
    name: m.name,
    kcal,
    kcalText: `${formatCount(kcal)} kcal`,
    foods: m.foods.map(([g, key, name, weighed]) => [`${planGrams(g, key)} g ${name}`, weighed]),
    macros: joinSep(`P ${mm.p} g`, `C ${mm.c} g`, `F ${mm.f} g`),
    season: m.season,
  };
}));
export const MEAL_PLAN_TOTAL = Object.freeze({
  kcal: sum(MEAL_PLAN, (m) => m.kcal),
  p: sum(planMacros, (m) => m.p),
  c: sum(planMacros, (m) => m.c),
  f: sum(planMacros, (m) => m.f),
});
/** "3,802 kcal · P 228 g · C 547 g · F 78 g". */
export const MEAL_PLAN_TOTAL_TEXT = joinSep(`${formatCount(MEAL_PLAN_TOTAL.kcal)} kcal`, `P ${MEAL_PLAN_TOTAL.p} g`, `C ${MEAL_PLAN_TOTAL.c} g`, `F ${MEAL_PLAN_TOTAL.f} g`);

// ───────────────────────────── Coaching ─────────────────────────────────────

/** The one goal label: the live onboarding's own (coachingGoals.js:234, TRAINING_PHASES `lean_gain`, offered at ProOnboardingScreen.js:3268). */
export const GOAL = 'Build muscle (lean gain)';
export const SESSION_MINUTES = 60;
/** The weekly check-in falls in five days' time (the approved "In 5 days"), which is a Sunday. */
const CHECKIN_AT = 5;
export const CHECKIN = Object.freeze({
  at: CHECKIN_AT,
  inDays: `In ${CHECKIN_AT} days`,
  dueIn: `Due in ${CHECKIN_AT} days`,
  weekday: formatDate(dayAt(CHECKIN_AT), 'weekday'), // "Sunday"
  weekdayShort: formatDate(dayAt(CHECKIN_AT), 'day').slice(0, 3), // "Sun"
  time: '6 PM',
  dayText: formatDate(dayAt(CHECKIN_AT), 'longDay'), // "Sunday 29 Nov"
});
/** The last coaching review ran at the week-before-last's close. */
export const LAST_REVIEW_AT = PRIOR_WEEK.to + 1;
export const LAST_REVIEW_TEXT = shortAt(LAST_REVIEW_AT); // "16 Nov"
/** What last week's check-in form reads back: sessions, weigh-in days, diary days. */
export const CHECKIN_FORM = Object.freeze({
  sessions: LAST_WEEK_TRAINING.sessions,
  planned: WEEK.perWeek,
  weighDays: WEIGH_INS_LAST_WEEK,
  diaryDays: DAYS_LOGGED_OF_7,
});

// ───────────── LOC-768 round 2, task C: derived exports for the 2b journeys ─────────────
// Added for the food-logging journey and the sign-out confirmation. Both are sums or reads over
// figures defined above; nothing here is typed afresh.

/**
 * The first food the logging journey adds on an empty day: the Meal 2 chicken (the first food of
 * that meal in `LOGGED_MEALS`), with the protein, carbs and fat of its portion. The Nutrition
 * summary after the add is `dayFigures(FIRST_FOOD)`, so the diary follows from what was added.
 */
const FIRST_FOOD_ITEM = LOGGED_MEALS[1].items[0];
export const FIRST_FOOD = Object.freeze({
  meal: LOGGED_MEALS[1].title,
  name: FIRST_FOOD_ITEM[0],
  grams: FIRST_FOOD_ITEM[1],
  kcal: FIRST_FOOD_ITEM[2],
  p: PORTION_MACROS[FIRST_FOOD_ITEM[0]][0],
  c: PORTION_MACROS[FIRST_FOOD_ITEM[0]][1],
  f: PORTION_MACROS[FIRST_FOOD_ITEM[0]][2],
});
/** The Meal 2 row after that add: its title, row detail and the one food in it. */
export const FIRST_MEAL = Object.freeze({
  title: FIRST_FOOD.meal,
  includes: LOGGED_MEALS[1].includes,
  kcal: FIRST_FOOD.kcal,
  detail: joinSep(`Includes ${LOGGED_MEALS[1].includes}`, `${FIRST_FOOD.kcal} kcal`, `${FIRST_FOOD.p} g protein`),
  rows: Object.freeze([{ name: FIRST_FOOD.name, detail: joinSep(`${FIRST_FOOD.grams} g`, `${FIRST_FOOD.kcal} kcal`) }]),
});
/** The Nutrition summary on that day: the target less the first food. */
export const DAY_AFTER_FIRST_FOOD = Object.freeze(dayFigures(FIRST_FOOD));

/**
 * What the persona holds only on this phone, for the sign-out and delete confirmations: the
 * progress photos in `PHOTO_SETS` (no scans, workout videos or profile pictures are in the world).
 * The shape is the app's own (`countDeviceOnlyMedia`, b85940495).
 */
export const DEVICE_ONLY_MEDIA = Object.freeze({
  photos: sum(PHOTO_SETS, (p) => p.count), scans: 0, videos: 0, avatars: 0, unknown: false,
});
