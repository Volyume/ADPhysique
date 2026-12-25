/**
 * blockReviewSections.test.js: what the Block review says about a finished block (competitor audit D2, section 4).
 *
 * Pins: a lift's change runs first week to last WORKING week (planned and brought-forward recovery weeks are never
 * read); a lift needs three workouts, three weeks and both halves before it is judged; circuit, explosive and warm-up
 * sets never move a figure; lifts that stood still or dropped are named; only APPLIED decisions and set changes that
 * happened are listed; the calorie line is absent while figures are withheld; and a planned count is only said when
 * the plan is known.
 */
import {
  blockShape, liftChanges, strengthSection, liftChangeText, coachChanges, workoutsLine, nextBlockSection, nameList,
} from '../blockReviewSections';
import { buildExerciseLookup } from '../exercise/lookup';
import { SLOT_REASON } from '../programmeEpoch';

const NBSP = '\u00a0';
const day = (n, h = 18) => new Date(2026, 8, 7 + n, h).getTime(); // day 0 = Mon 7 Sep 2026
const MESO = { id: 'm1', startDate: '2026-09-07', endDate: '2026-10-18', plannedWeeks: 6, deloadWeek: 6, progressionAnchorWeek: 1 };
const weekRows = (early = null) => [1, 2, 3, 4, 5, 6].map((i) => ({ id: `wk${i}`, week_index: i, is_deload: i === 6 || i === early ? 1 : 0 }));
const WEEK_IDS = weekRows().map((w) => w.id);
const shape = blockShape(MESO, weekRows());

const lookup = buildExerciseLookup([
  { id: 'bench', name: 'Bench Press' }, { id: 'row', name: 'Barbell Row' }, { id: 'squat', name: 'Back Squat' },
  { id: 'curl', name: 'Hammer Curl' }, { id: 'pushup', name: 'Push-up', exerciseType: 'reps_only' },
  { id: 'plank', name: 'Plank', exerciseType: 'duration' }, { id: 'assist', name: 'Assisted Pull-up', loadSemantics: 'assisted' },
]);
// One workout a week, weeks 1 to 6 (6 is the recovery week).
const workouts = [1, 2, 3, 4, 5, 6].map((i) => ({
  id: `w${i}`, mesocycle_week_id: `wk${i}`, routine_id: 'push', started_at: day((i - 1) * 7), is_completed: 1, deleted_at: null,
}));
const set = (week, exercise_id, weight, actual_reps, over = {}) => ({ workout_id: `w${week}`, exercise_id, weight, actual_reps, set_type: 'straight', ...over });
const series = (id, loads, reps = 8) => loads.map((kg, i) => (kg == null ? null : set(i + 1, id, kg, reps))).filter(Boolean);

describe('what got stronger', () => {
  const sets = [
    ...series('bench', [80, 82.5, 85, 85, 87.5, 45]), // the recovery week is not a drop
    ...series('row', [70, 70, 72.5, 70, 70, 40]), // back where it began
    ...series('squat', [120, 120, 115, 112.5, 110, 60]), // really went down
    ...series('curl', [14, 16]), // two workouts: not judged
    set(1, 'pushup', 0, 12), set(3, 'pushup', 0, 14), set(5, 'pushup', 0, 15),
    ...series('plank', [0, 0, 0, 0, 0], 60),
    ...series('assist', [40, 35, 30, 25, 20]),
    set(5, 'bench', 100, 20, { evidence_class: 'circuit' }), set(5, 'bench', 120, 5, { evidence_class: 'ballistic' }), set(1, 'bench', 100, 8, { set_type: 'warmup' }),
  ];
  const changes = liftChanges({ shape, workouts, sets, lookup });

  test('the change is first week to last working week, and the rest are named', () => {
    expect(changes.stronger.map((r) => r.name)).toEqual(['Push-up', 'Bench Press']);
    expect(changes.same).toEqual(['Barbell Row']);
    expect(changes.lower.map((r) => r.name)).toEqual(['Back Squat']);
    expect(changes.notJudged).toBe(1);
  });

  test('worked example: the rows and lines a person reads, in kilograms', () => {
    const s = strengthSection(changes, 'kg');
    expect(s.rows).toEqual([
      { name: 'Push-up', range: `12 to 15${NBSP}reps`, change: `+3${NBSP}reps` },
      { name: 'Bench Press', range: `100.5 to 110${NBSP}kg`, change: `+9.5${NBSP}kg` },
    ]);
    expect(s.lines).toEqual([
      'Did not move: Barbell Row.',
      `Ended lower than they started: Back Squat (150.8 to 138.2${NBSP}kg).`,
      '1 other lift was not trained often enough in this block to judge.',
    ]);
  });

  test('pounds are converted before they are subtracted, so the row adds up', () => {
    expect(liftChangeText({ unit: 'load', from: 100, to: 106.5 }, 'lbs')).toEqual({ range: `220.5 to 234.8${NBSP}lb`, change: `+14.3${NBSP}lb` });
  });

  test('a recovery week the coach brought forward is left out too', () => {
    const early = blockShape(MESO, weekRows(5));
    const c = liftChanges({ shape: early, workouts, sets: series('bench', [80, 80, 82.5, 85, 50, 50]), lookup });
    expect(c.stronger.map((r) => r.name)).toEqual(['Bench Press']);
  });

  test('a lift trained only in the first half is not judged, however often', () => {
    const c = liftChanges({ shape, workouts, sets: series('bench', [80, 85, 90]), lookup });
    expect(c).toMatchObject({ stronger: [], notJudged: 1 });
    expect(strengthSection(c)).toBeNull();
  });

  test('nothing up is said plainly', () => {
    const s = strengthSection(liftChanges({ shape, workouts, sets: series('row', [70, 70, 70, 70, 70]), lookup }));
    expect(s).toEqual({ rows: [], lines: ['No lift went up across this block.', 'Did not move: Barbell Row.'] });
  });

  test('an empty block has nothing to say, in every section', () => {
    const none = liftChanges({ shape, workouts: [], sets: [], lookup });
    expect(strengthSection(none)).toBeNull();
    expect(coachChanges({ shape, figuresWithheld: false })).toEqual({ rows: [], more: 0 });
    expect(workoutsLine({ shape, meso: MESO, weekIds: WEEK_IDS, routines: [{ id: 'push', createdAt: day(-1) }] })).toBeNull();
    expect(nextBlockSection()).toBeNull();
    expect(blockShape({ startDate: null }, [])).toBeNull();
  });
});

describe('what your coach changed, and why', () => {
  const history = [
    { // applied: calories and training
      weekStart: day(7, 0), volumeSignal: 1,
      adjustments: { calories: { change: -150, note: 'Your weight trend was slower than planned.' }, training: { signal: 'push', note: 'Your recovery is good, so there is room for more sets.' } },
      appliedAdjustments: { calories: { appliedAt: day(8) }, training: { appliedAt: day(8), musclesChanged: 9 } },
    },
    { weekStart: day(14, 0), volumeSignal: 1, adjustments: { calories: { change: 100, note: 'Never applied.' }, training: { signal: 'push', note: 'Never applied.' } } },
    { weekStart: day(21, 0), adjustments: {}, deloadSuggested: true, deloadNote: 'Fewer sets next week, with the same exercises and the same weights.', appliedAdjustments: { deload: { appliedAt: day(22) } } },
    { weekStart: day(28, 0), volumeSignal: -1, adjustments: { training: { signal: 'reduce', note: 'Moved nothing.' } }, appliedAdjustments: { training: { appliedAt: day(29), musclesChanged: 0 } } },
    { weekStart: day(-70, 0), adjustments: { calories: { change: -200, note: 'Another block.' } }, appliedAdjustments: { calories: { appliedAt: day(-69) } } },
  ];
  const event = (over) => ({ mesocycleWeekId: 'wk3', muscle: 'chest', exerciseId: 'bench', delta: -1, reasonCode: 'session_drop_residual_soreness', reasonText: 'Chest is still sore from Friday. 1 set fewer today.', createdAt: day(15), ...over });
  const events = [
    event({}),
    event({ createdAt: day(15, 19) }), // the same workout worked out again
    event({ muscle: 'calves', exerciseId: 'calf', createdAt: day(18) }), // opened that day, never finished
    event({ mesocycleWeekId: 'wk4', createdAt: day(23), reasonText: 'Chest is still sore from Monday. 1 set fewer today.' }),
    event({ muscle: 'back', exerciseId: 'row', delta: 1, reasonCode: 'session_add_under_stimulus', createdAt: day(16) }),
    event({ muscle: 'back', exerciseId: 'row', delta: 0, reasonCode: 'session_adjustment_reverted', createdAt: day(16, 19) }), // put back
    event({ muscle: 'quads', delta: 1, reasonCode: 'add_set', decision: 'add_set' }), // a signal: the plan did not change
    event({ delta: 0, reasonCode: 'session_hold_safety' }),
    event({ mesocycleWeekId: 'another-block' }),
  ];
  const trained = [15, 16, 17, 23].map((n) => ({ id: `t${n}`, started_at: day(n, 17) }));
  const call = (over) => coachChanges({ shape, weekIds: WEEK_IDS, history, events, workouts: trained, figuresWithheld: false, ...over });

  test('worked example: applied decisions and real set changes, oldest first', () => {
    expect(call().rows.map((r) => [r.label, r.detail])).toEqual([
      [expect.stringMatching(/^Calorie target -150.kcal$/), 'Your weight trend was slower than planned.'],
      ['1 more set for each muscle that can take it', 'Your recovery is good, so there is room for more sets.'],
      ['Recovery week set for next week', 'Fewer sets next week, with the same exercises and the same weights.'],
      ['Chest -1 set, in 2 workouts', 'Chest is still sore from Monday. 1 set fewer today.'],
    ]);
  });

  test('withheld: no calorie line and no reason that speaks of food or body weight; training lines stay', () => {
    const spoken = history.map((w, i) => (i === 0 ? { ...w, adjustments: { ...w.adjustments, training: { signal: 'push', note: 'Your weight trend is steady.' } } } : w));
    const rows = call({ history: spoken, figuresWithheld: true }).rows;
    expect(JSON.stringify(rows)).not.toMatch(/calori|weight trend|kcal/i);
    expect(rows.map((r) => r.label)).toContain('1 more set for each muscle that can take it');
    expect(rows.find((r) => r.label.startsWith('1 more set')).detail).toBeNull();
  });

  test('a step that was held back is not listed, and a receipt from an earlier check-in keeps its own number', () => {
    const at = { appliedAt: day(8) };
    const past = (over) => call({ events: [], history: [{ weekStart: day(7, 0), ...over }] }).rows.map((r) => [r.label, r.detail]);
    const training = { signal: 'push', note: 'Your recovery is solid, and your training carries on as planned this week.' };
    expect(past({ volumeSignal: 0, adjustments: { training }, appliedAdjustments: { training: { ...at } } })).toEqual([]);
    expect(past({ volumeSignal: 0, adjustments: { training }, appliedAdjustments: { training: { ...at, volumeDelta: 2, musclesChanged: 4 } } }))
      .toEqual([['2 more sets for each muscle that can take them', "You applied this earlier that week. Your coach's decision changed after that."]]);
  });

  test('fails closed when nobody says whether figures are withheld', () => {
    expect(JSON.stringify(coachChanges({ shape, weekIds: WEEK_IDS, history, events }))).not.toMatch(/Calorie target/);
  });

  test('five lines at most, the weekly decisions first, and the rest counted', () => {
    const muscles = ['biceps', 'triceps', 'quads', 'calves'];
    const r = call({ events: muscles.map((muscle, i) => event({ muscle, exerciseId: muscle, createdAt: day(15 + (i % 3)) })) });
    expect(r.rows).toHaveLength(5);
    expect(r.more).toBe(2);
    expect(r.rows.map((x) => x.label)).toContain('Recovery week set for next week');
  });
});

describe('workouts done against planned', () => {
  const routines = [{ id: 'push', createdAt: day(-1) }, { id: 'pull', createdAt: day(-1) }];
  const pull = [1, 2, 3, 4].map((i) => ({ ...workouts[i - 1], id: `p${i}`, routine_id: 'pull' }));
  const resolutions = [
    { mesocycleWeekId: 'wk5', routineId: 'pull', resolution: 'skipped_by_user', updatedAt: 1 },
    { mesocycleWeekId: 'wk2', routineId: 'pull', resolution: 'ended_early', workoutId: 'p2', updatedAt: 1 },
    { mesocycleWeekId: 'another-block', routineId: 'pull', resolution: 'skipped_by_user', updatedAt: 1 },
  ];
  const base = { shape, meso: MESO, weekIds: WEEK_IDS, workouts: [...workouts, ...pull], resolutions, routines };

  test('worked example', () => {
    expect(workoutsLine(base)).toBe('You did 10 of the 12 workouts planned in this block. You skipped 1. You ended 1 early.');
  });

  test('a workout done twice in a week is extra, not planned', () => {
    expect(workoutsLine({ ...base, workouts: [...base.workouts, { ...pull[0], id: 'p1b' }] }))
      .toBe('You did 10 of the 12 workouts planned in this block, and 1 more. You skipped 1. You ended 1 early.');
  });

  test.each([
    ['the block is not on the current plan', { routines: null }],
    ['the block is from before week progress was recorded', { meso: { ...MESO, progressionAnchorWeek: null } }],
    ['a workout is not in the plan', { workouts: [...workouts, { ...pull[0], routine_id: 'old' }] }],
    ['a workout was added to the plan part way', { routines: [...routines, { id: 'legs', createdAt: day(20) }] }],
  ])('no planned figure when %s', (_why, over) => {
    expect(workoutsLine({ ...base, ...over })).toBe('You skipped 1 workout in this block and ended 1 early.');
  });

  test('nothing recorded and no plan known says nothing', () => {
    expect(workoutsLine({ ...base, routines: null, resolutions: [] })).toBeNull();
  });
});

describe('your next block', () => {
  test('the verdict, each exercise with its reason, and the set targets, in the words Train uses', () => {
    const s = nextBlockSection({
      programmeReview: { copy: { title: 'One change recommended', body: 'Most of your programme stays.' }, changes: [{ exerciseName: 'Back Squat', reason: SLOT_REASON.PLATEAU }] },
      preview: { meaningful: true, changes: [{ label: 'Chest', detail: 'starts at 11 sets instead of 10' }], held: 0, heldUnjudged: 0, heldManual: 0 },
    });
    expect(s).toEqual({
      title: 'One change recommended',
      lines: ['Most of your programme stays.', 'Back Squat: Your numbers on this have stopped moving.', 'Chest: starts at 11 sets instead of 10.'],
    });
  });

  test('nothing to change never says the set targets change', () => {
    const s = nextBlockSection({
      programmeReview: { copy: { title: 'Your exercises stay the same', body: 'Your set targets still change based on what this block showed.' }, changes: [] },
      preview: { meaningful: false, changes: [], heldUnjudged: 0, heldManual: 0 },
    });
    expect(s.lines).toEqual(['Your current set targets still fit how this block went, so there are no meaningful training changes to apply.']);
  });
});

test('names read as a sentence', () => {
  expect([nameList([]), nameList(['A']), nameList(['A', 'B']), nameList(['A', 'B', 'C'])]).toEqual(['', 'A', 'A and B', 'A, B and C']);
});
