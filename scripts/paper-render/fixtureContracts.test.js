/**
 * scripts/paper-render/fixtureContracts.test.js (LOC-980, H3)
 *
 * Every hand-built input the harness feeds a screen carries the fields that
 * screen reads with no default. The harness's coaching decision lacked the
 * engine's `trend` and `weekLabel`, so Coaching decision did not mount on main
 * (since LOC-866 it shows the stored record, and reads `trend.delta` and
 * `weekLabel` straight off it) and the page printed the word "undefined". A
 * fixture that drifts from its producer fails here, before a render run does.
 *
 * The required fields are read from each screen's own source (the destructure
 * that has no `=` default), not listed by hand, so a field the screen starts
 * to require fails the fixture the day it is added:
 *   - the stored coaching decision (decisionFixture.js)  -> CoachOutputScreen `} = output;`
 *     and every key the engine emits (runWeeklyCoach is the producer);
 *   - the workout summary's route params (fixtures.js)   -> WorkoutSummaryScreen `} = sessionFacts;`
 *   - the logger's store state (fixtures.js)             -> ActiveWorkoutScreen's store reads.
 *   - the summary reopened from History (fixtures.js)   -> equality with the app's own sessionSummaryParams
 *     for the same rows (plus the routine, as openSummary adds it);
 *   - the session's personal bests (fixtures.js)         -> detectPR's own record plus the logger's tags,
 *     read by personalBestRows / recordDetailText;
 *   - the share card's route params (fixtures.js)        -> ShareCardScreen reads every one with a default
 *     (shown, not assumed), so the test pins that and that the fixture names every field the card reads;
 *   - the store state each screen mounts with (fixtures.js) -> every key and type against the real store's
 *     own initial state;
 *   - the seeded sessions' stored working-set count and volume (seedPersona.js) -> the finish flow's own, not a sum;
 *   - the route params of every plan entry and variant (screenPlan.js) -> the screens' required destructures,
 *     no undefined value, and every param name still read by the screen it feeds.
 * Not covered here: which store fields each screen reads (only that the fixture's own keys are real), the
 * values inside seeded database rows, and the module mocks in mockPreamble.js.
 * Run with the harness config (scripts/paper-render/jest.config.js).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SCREENS = path.resolve(__dirname, '..', '..', 'src', 'screens');
const source = (name) => fs.readFileSync(path.join(SCREENS, `${name}.js`), 'utf8');

/** Names destructured with no `=` default in the `const { ... } = <rhs>;` block that ends at `rhs`. */
function requiredNamesBefore(src, rhs, from = 0) {
  const end = src.indexOf(`} = ${rhs};`, from);
  if (end < 0) throw new Error(`no "} = ${rhs};" block found`);
  const start = src.lastIndexOf('const {', end);
  const body = src.slice(start + 'const {'.length, end)
    .replace(/\/\/[^\n]*/g, '');
  return body.split(',').map((x) => x.trim()).filter(Boolean)
    .filter((x) => !x.includes('='))
    .map((x) => x.split(':')[0].trim());
}

describe('the stored coaching decision (CoachOutputScreen reads it with no defaults)', () => {
  const { engineDecision } = require('./decisionFixture');
  const { NOW_MS, DAY_MS } = require('./seedPersona');
  const { runWeeklyCoach } = require('../../src/lib/weeklyCoach');
  const screen = source('CoachOutputScreen');
  const required = requiredNamesBefore(screen, 'output', screen.indexOf('// ── Main card'));
  const monday = (offsetWeeks) => new Date(2026, 8, 14 + offsetWeeks * 7).getTime();
  const records = [monday(0), monday(-1)].map((weekStart) => engineDecision({
    weekStart, decidedAtMs: weekStart + 2 * DAY_MS + 20 * 3600000, personaNowMs: NOW_MS,
  }));

  test('the screen\'s own destructure is found and names the fields this fixture once lacked', () => {
    expect(required).toEqual(expect.arrayContaining(['weekLabel', 'trend', 'adjustments', 'whyThisWeek', 'context', 'limiters']));
  });

  test.each([0, 1])('record %i carries every field the screen reads with no default', (i) => {
    const rec = records[i];
    expect(rec.hasEnoughData).toBe(true);
    for (const name of required) expect(rec).toHaveProperty([name]);
    expect(typeof rec.weekLabel).toBe('string');
    expect(rec.weekLabel).not.toMatch(/undefined|NaN/);
    expect(rec.trend).toEqual(expect.objectContaining({ ewma7: expect.any(Number), delta: expect.any(Number), deltaLabel: expect.any(String) }));
    expect(typeof rec.trend.onTarget).toBe('boolean');
  });

  test.each([0, 1])('record %i has every key the engine itself emits for the same week (the engine is the producer)', (i) => {
    const rec = records[i];
    const engineKeys = Object.keys(runWeeklyCoach({
      nowMs: rec.weekStart + 2 * DAY_MS + 20 * 3600000,
      checkin: { weekStart: rec.weekStart, energyScore: 4, sorenessScore: 2, stressScore: 2, sleepHours: 7.5, calsAdherence: 'hit', stepsAdherence: 'hit', trainingPerformance: 'hit', jointPain: false, soreMuscles: null, notes: null },
      morningWeights: require('./decisionFixture').personaMorningWeights(NOW_MS, rec.weekStart + 2 * DAY_MS + 20 * 3600000),
      sessionsCompleted: 3, sessionsPlanned: 4, prsThisWeek: 2, goalPhase: 'mild_bulk', trainingGoal: 'lean_gain', weeksInPhase: 6,
      currentCalTarget: 2650, currentStepsTarget: 8000, bodyweightKg: 82.4, units: 'kg',
    }));
    expect(engineKeys.filter((k) => !(k in rec))).toEqual([]);
    // and what the screen stores beside the engine's record
    expect(rec).toHaveProperty('weekStart');
    expect(rec).toHaveProperty('consecutiveOffTargetWeeks');
    expect(rec).toHaveProperty('lastCalAdjustmentWeekStart');
  });

  test('nothing in the record prints as the word "undefined" (a stringified copy has none)', () => {
    for (const rec of records) expect(JSON.stringify(rec)).not.toMatch(/"undefined"|"NaN"/);
  });
});

describe('the workout summary route params (WorkoutSummaryScreen reads the session facts raw)', () => {
  const { workoutSummaryParams, sessionSetRows } = require('./fixtures');
  const required = requiredNamesBefore(source('WorkoutSummaryScreen'), 'sessionFacts');
  // The seeded Upper B routine's rows (seedPersona.js fills every upper lift 6 to 10); the squat is not in it.
  const seed = {
    exercises: Object.fromEntries(['bench', 'row', 'ohp', 'curl', 'squat'].map((k) => [k, { id: `ex-${k}`, name: k }])),
    routines: { upperB: 'r-upper-b' },
    routineExercises: { upperB: ['bench', 'row', 'ohp', 'curl'].map((k) => ({ exerciseId: `ex-${k}`, recommendedRepsMin: 6, recommendedRepsMax: 10 })) },
  };
  const params = workoutSummaryParams(seed);
  const rows = sessionSetRows(seed);
  const working = rows.filter((r) => r.setType !== 'warmup');

  test('the screen\'s own destructure is found', () => {
    expect(required).toEqual(expect.arrayContaining(['durationMinutes', 'exerciseCount', 'setCount', 'workingSetCount', 'tonnage']));
  });
  test('every required session fact is a number, and the workout is named', () => {
    for (const name of required) expect(typeof params[name]).toBe('number');
    expect(typeof params.workoutId).toBe('string');
    expect(Array.isArray(params.detectedPRs)).toBe(true);
  });
  test('the figures are the ones the session\'s own sets add up to (counted here from the rows, not read back from the fixture)', () => {
    expect(params.setCount).toBe(rows.length);
    expect(params.workingSetCount).toBe(working.length);
    expect(params.tonnage).toBe(working.reduce((sum, r) => sum + r.weight * r.actualReps, 0));
    expect(params.exerciseCount).toBe(new Set(rows.map((r) => r.exerciseId)).size);
    expect(params.exerciseNames).toEqual(params.exerciseData.map((e) => e.name));
    expect(params.exerciseNames.length).toBe(params.exerciseCount);
  });
  test('exerciseData holds exactly the session\'s sets, so the page\'s per-lift lists and its headline figures agree', () => {
    const logged = params.exerciseData.flatMap((e) => e.loggedSets);
    expect(logged.length).toBe(params.setCount);
    expect(logged.filter((st) => st.setType !== 'warmup').length).toBe(params.workingSetCount);
    for (const ex of params.exerciseData) {
      expect(ex.recommendedSets).toBe(ex.loggedSets.filter((st) => st.setType !== 'warmup').length);
      expect(ex.repsMin).toBeLessThanOrEqual(ex.repsMax);
    }
  });
  test('planned rep ranges are the session routine\'s own rows, and 8 to 12 for a lift that is not in the routine (as the finish flow reads them)', () => {
    const ranges = Object.fromEntries(params.exerciseData.map((e) => [e.name, [e.repsMin, e.repsMax]]));
    expect(ranges).toEqual({ bench: [6, 10], row: [6, 10], ohp: [6, 10], curl: [6, 10], squat: [8, 12] });
    expect(source('ActiveWorkoutScreen')).toMatch(/repsMin: entry\?\.routineExercise\?\.recommendedRepsMin \|\| 8,\s*repsMax: entry\?\.routineExercise\?\.recommendedRepsMax \|\| 12,/);
    expect(fs.readFileSync(path.join(__dirname, 'seedPersona.js'), 'utf8')).toMatch(/report\.routineExercises = \{ upperB: \(await database\.getRoutineExercisesWithDetails\(upperB\.id\)\)\.map\(\(r\) => r\.routineExercise\) \}/);
  });
  test('the finish flow builds these figures with buildSessionReport over the stored rows, and so does the fixture', () => {
    expect(source('ActiveWorkoutScreen')).toMatch(/const report = buildSessionReport\(allSets, exerciseLookup \?\? loggerExercises\);/);
    expect(source('ActiveWorkoutScreen')).toMatch(/exerciseData: report\.exercises\.map/);
    expect(fs.readFileSync(path.join(__dirname, 'fixtures.js'), 'utf8')).toMatch(/buildSessionReport\(sessionSetRows\(seed\), loggerExerciseLookup\(seed\)\)/);
  });
});

describe('the logger\'s store state (ActiveWorkoutScreen reads these three from the store)', () => {
  const { activeWorkoutOverride } = require('./fixtures');
  const screen = source('ActiveWorkoutScreen');
  const seed = {
    userId: 'u1',
    routines: { upperA: 'r-upper-a' },
    upperExercises: Array.from({ length: 6 }, (_, i) => ({ id: `ex${i}`, name: `Exercise ${i}`, equipment: 'Barbell', primaryMuscle: 'Chest' })),
  };
  const state = activeWorkoutOverride(seed);

  test('the screen still reads activeWorkout, workoutExercises and currentExerciseIndex from the store', () => {
    for (const k of ['activeWorkout', 'workoutExercises', 'currentExerciseIndex']) expect(screen).toMatch(new RegExp(`${k}: s\\.${k}`));
  });
  test('the session, its exercises (each with an exercise, a routine row and its sets) and the open exercise are all present', () => {
    expect(state.activeWorkout).toEqual(expect.objectContaining({ id: expect.any(String), userId: 'u1', startedAt: expect.any(Number) }));
    expect(state.workoutExercises.length).toBeGreaterThan(state.currentExerciseIndex);
    for (const we of state.workoutExercises) {
      expect(we.exercise).toEqual(expect.objectContaining({ id: expect.any(String), name: expect.any(String) }));
      expect(we.routineExercise).toEqual(expect.objectContaining({ recommendedSets: expect.any(Number) }));
      expect(Array.isArray(we.sets)).toBe(true);
      for (const st of we.sets) expect(st).toEqual(expect.objectContaining({ setNumber: expect.any(Number), setType: expect.any(String), actualReps: expect.any(Number), weight: expect.any(Number) }));
    }
  });
});


describe('the summary reopened from History (the harness opens it with the app\'s own producer)', () => {
  const { historySummaryParams } = require('./fixtures');
  const { sessionSummaryParams } = require('../../src/lib/sessionReport');
  const { calculateTonnage } = require('../../src/lib/algorithms');
  const required = requiredNamesBefore(source('WorkoutSummaryScreen'), 'sessionFacts');
  // A plank is a duration exercise: its weight and reps columns hold seconds, and the app leaves them out of tonnage.
  const lookup = {
    a: { id: 'a', name: 'Bench press', exerciseType: 'weight_reps' },
    b: { id: 'b', name: 'Row', exerciseType: 'weight_reps' },
    p: { id: 'p', name: 'Plank', exerciseType: 'duration' },
  };
  const sets = [
    { exerciseId: 'a', setType: 'warmup', weight: 40, actualReps: 10 },
    { exerciseId: 'a', setType: 'straight', weight: 80, actualReps: 8 },
    { exerciseId: 'b', setType: 'straight', weight: 70, actualReps: 8 },
    { exerciseId: 'p', setType: 'straight', weight: 20, actualReps: 60 },
  ];
  const workout = { id: 'w1', durationMinutes: 58, startedAt: 1000, endedAt: 4000, routineId: 'r1', routineName: 'Upper B' };

  test('the row is one where the app\'s tonnage is not weight x reps (so a re-typed sum would be caught)', () => {
    const plain = sets.filter((r) => r.setType !== 'warmup').reduce((sum, r) => sum + r.weight * r.actualReps, 0);
    expect(plain).toBe(2400);
    expect(sessionSummaryParams(workout, sets, lookup).tonnage).toBe(1200);
    expect(calculateTonnage(sets)).not.toBe(1200);
  });
  test('equals what WorkoutHistoryScreen.openSummary hands the screen for the same rows, field for field', () => {
    expect(historySummaryParams(workout, sets, lookup)).toEqual({
      ...sessionSummaryParams(workout, sets, lookup), routineId: 'r1', routineName: 'Upper B',
    });
    expect(historySummaryParams(workout, sets, lookup).tonnage).toBe(1200);
  });
  test('every required session fact is a number', () => {
    const params = historySummaryParams(workout, sets, lookup);
    for (const name of required) expect(Number.isFinite(params[name])).toBe(true);
  });
  test('openSummary adds the routine beside the producer, and a stored row with no duration reaches the screen as it is (the screen reads it with a fallback)', () => {
    expect(source('WorkoutHistoryScreen')).toMatch(/\.\.\.sessionSummaryParams\(item\.workout, item\.sets, item\.lookup\),\s*(\/\/[^\n]*\n\s*)*routineId: item\.workout\.routineId \?\? null,\s*routineName: item\.workout\.routineName \?\? null,/);
    expect(source('WorkoutSummaryScreen')).toMatch(/\$\{durationMinutes \|\| 0\} min/);
    expect(historySummaryParams({ id: 'w2', durationMinutes: null, startedAt: 1000, endedAt: null }, sets, lookup).durationMinutes).toBeNull();
  });
});

describe('the session\'s personal bests (detectPR\'s record, tagged the way the logger tags it)', () => {
  const { detectedPersonalBests } = require('./fixtures');
  const { detectPR } = require('../../src/lib/algorithms');
  const { personalBestRows, recordDetailText } = require('../../src/lib/pastSessionSummary');
  const exercises = Object.fromEntries(['bench', 'row', 'ohp', 'curl', 'squat'].map((k) => [k, { id: `ex-${k}`, name: k === 'bench' ? 'Bench press' : k }]));
  const bench = exercises.bench;
  const prs = detectedPersonalBests({ exercises });
  const engineKeys = Object.keys(detectPR({ weight: 82.5, actualReps: 6 }, [{ weight: 75, actualReps: 8 }], bench, 'kg')[0]);

  test('there is a record, with every key the engine emits and the logger\'s tags', () => {
    expect(prs.length).toBe(1);
    for (const k of [...engineKeys, 'exerciseId', 'exerciseName', 'units', 'setId']) expect(prs[0]).toHaveProperty([k]);
  });
  test('the summary draws it as a named, openable row with a detail line (no empty record row)', () => {
    const [row] = personalBestRows(prs, 'kg');
    expect(row.exerciseId).toBe('ex-bench');
    expect(row.name).toBe('Bench press');
    expect(row.detail).toMatch(/^New best: .*82\.5.*6/);
    expect(recordDetailText(prs[0], 'kg')).toBe(row.detail);
  });
});

describe('the share card\'s route params (ShareCardScreen reads every one with a default)', () => {
  const { shareCardParams, workoutSummaryParams } = require('./fixtures');
  const screen = source('ShareCardScreen');
  const seed = {
    exercises: Object.fromEntries(['bench', 'row', 'ohp', 'curl', 'squat'].map((k) => [k, { id: `ex-${k}`, name: k }])),
    routines: { upperB: 'r-upper-b' },
    routineExercises: { upperB: [] },
  };
  const params = shareCardParams(workoutSummaryParams(seed), { startedAt: 1700000000000 });

  test('the screen has no required route param: the destructure defaults every name and the block itself defaults to {}', () => {
    expect(requiredNamesBefore(screen, 'route.params || {}')).toEqual([]);
  });
  test('the session branch reads each session field with a fallback, and the fixture names every one of them', () => {
    const branch = screen.slice(screen.indexOf('if (isSession) {'), screen.indexOf("const p = prs[Math.min(selectedPrIndex"));
    const read = [...new Set([...branch.matchAll(/\bs\.(\w+)/g)].map((m) => m[1]))];
    expect(read.length).toBeGreaterThan(5);
    for (const k of read) {
      // `date` goes through formatLongDate, which answers '' for a missing date.
      if (k === 'date') expect(branch).toMatch(/formatLongDate\(s\.date\)/);
      else expect(branch).toMatch(new RegExp(`s\\.${k}\\s*(\\|\\||\\?\\?)`));
      if (k !== 'planName') expect(params.sessionData).toHaveProperty([k]);
    }
  });
  test('the record card reads the engine\'s record fields, and prData / prList carry them', () => {
    const branch = screen.slice(screen.indexOf("const p = prs[Math.min(selectedPrIndex"), screen.indexOf('// eslint-disable-next-line react-hooks/exhaustive-deps', screen.indexOf("const p = prs[Math.min(selectedPrIndex")));
    for (const k of ['exerciseName', 'weight', 'reps', 'units']) {
      // weight is read `p.weight ? loadIn(p.weight, units) : ''` (F-174: the card draws pounds for a pound reader).
      // units is the reader's own gym unit (the card converts the stored kg to it), not the record's.
      if (k === 'units') expect(branch).toMatch(/\bunits,/);
      else expect(branch).toMatch(new RegExp(`p\\.${k}\\s*(\\|\\||\\?)`));
      expect(params.prData).toHaveProperty([k]);
    }
    expect(params.prList).toEqual([params.prData]);
  });
});

describe('the store state each screen mounts with (every key is one the real store has)', () => {
  const { personaStoreState } = require('./fixtures');
  const { readA11yParams } = require('./a11yParams');
  const real = require('../../src/store/useAppStore').default.getState();
  const state = personaStoreState({ userId: 'u1' }, readA11yParams().prefs, {});

  test('every top-level key exists in the real store\'s initial state, with the same kind of value', () => {
    const missing = Object.keys(state).filter((k) => !(k in real));
    expect(missing).toEqual([]);
    for (const k of Object.keys(state)) {
      if (real[k] === null || real[k] === undefined || state[k] === null) continue;
      expect([k, typeof state[k]]).toEqual([k, typeof real[k]]);
    }
  });
  test('every accessibility preference it sets is one the store keeps', () => {
    if (!real.accessibility) return;
    expect(Object.keys(state.accessibility).filter((k) => !(k in real.accessibility))).toEqual([]);
  });
});

describe('the route params of every plan entry and variant (screenPlan.js)', () => {
  const { buildPlan } = require('./screenPlan');
  const { workoutSummaryParams, shareCardParams, historySummaryParams } = require('./fixtures');
  const ex = (k) => ({ id: `ex-${k}`, name: k, equipment: 'Barbell', primaryMuscle: 'Chest' });
  const seed = {
    userId: 'u1', programmeId: 'prog1', lastWeekMonday: 1700000000000,
    routines: { upperA: 'r-upper-a', upperB: 'r-upper-b' },
    exercises: Object.fromEntries(['bench', 'row', 'ohp', 'curl', 'squat'].map((k) => [k, ex(k)])),
    upperExercises: ['a', 'b', 'c', 'd', 'e', 'f'].map(ex),
    routineExercises: { upperB: [] },
  };
  const ids = { workoutId: 'w1', olderWorkoutId: 'w0', mesocycleId: 'm1', todayKey: '2026-09-17', thisWeekMonday: 1700000000000 };
  const summaryParams = workoutSummaryParams(seed);
  const workout = { id: 'w1', durationMinutes: 58, startedAt: 1700000000000, endedAt: 1700003600000, routineId: 'r-upper-b', routineName: 'Upper B' };
  const plan = buildPlan({
    seed, ids, summaryParams,
    historyParams: historySummaryParams(workout, [{ exerciseId: 'ex-bench', setType: 'straight', weight: 80, actualReps: 8 }], { 'ex-bench': ex('bench') }),
    shareParams: shareCardParams(summaryParams, workout),
    monthRecapParams: { startMs: 1, endMs: 2, monthLabel: 'September' },
    mockChallengeId: 'c1', hooks: {},
  }).plan;
  const cases = plan.flatMap((p) => [
    { label: p.name, component: p.name, params: p.params },
    ...p.variants.filter((v) => v.params).map((v) => ({ label: `${p.name}-${v.suffix}`, component: p.name, params: v.params, prepareKey: v.prepareKey })),
  ]);

  const SCREEN_REQUIRED = new Map();
  const requiredFor = (component) => {
    if (!SCREEN_REQUIRED.has(component)) {
      const src = source(component);
      const names = new Set();
      for (const m of src.matchAll(/const\s*\{([^}]*)\}\s*=\s*(?:route\??\.params|params)\b[^;]*;/g)) {
        m[1].replace(/\/\/[^\n]*/g, '').split(',').map((x) => x.trim()).filter(Boolean)
          .filter((x) => !x.includes('=')).forEach((x) => names.add(x.split(':')[0].trim()));
      }
      SCREEN_REQUIRED.set(component, { src, names: [...names] });
    }
    return SCREEN_REQUIRED.get(component);
  };

  test('the plan has entries to check', () => {
    expect(cases.length).toBeGreaterThan(60);
  });
  test('the screens\' required (no default) params are found, so the next test is not vacuous', () => {
    expect(requiredFor('PlanDetailScreen').names).toEqual(['planId']);
    expect(requiredFor('RoutineDetailScreen').names).toEqual(['routineId']);
    expect(requiredFor('YearOfLiftsScreen').names).toEqual(expect.arrayContaining(['startMs', 'endMs', 'mesocycleId']));
  });
  test.each(cases.map((c) => [c.label, c]))('%s: every param value is defined and the named screen reads each param it is given', (_label, c) => {
    const { src } = requiredFor(c.component);
    // LOC-1162: a journey variant's params are the ones the real logger sent when its control was tapped (read at
    // render time, paper-render.test.js runJourney); the render fails loudly if the tap opens nothing.
    if (c.params === 'journey') { expect(c.prepareKey).toMatch(/^journey/); return; }
    for (const [k, v] of Object.entries(c.params || {})) {
      expect([k, v === undefined]).toEqual([k, false]);
      if (typeof v === 'string') expect([k, v]).not.toEqual([k, expect.stringMatching(/undefined|NaN/)]);
      expect([k, new RegExp(`\\b${k}\\b`).test(src)]).toEqual([k, true]);
    }
  });
  test('a screen with a required route param is given it, on the entry that opens it by its own route', () => {
    for (const c of cases.filter((x) => !x.label.includes('-'))) {
      const { names } = requiredFor(c.component);
      // YearOfLiftsScreen's required names are the recap variants'; its bare entry is the yearly recap, which
      // reads them with `route.params ?? {}` and is opened without any (its variants are checked below).
      if (c.component === 'YearOfLiftsScreen') continue;
      // ManualBuilderScreen destructures planId with no default but treats a missing one as the create mode
      // (`isEditMode = !!planId`), which is the state the harness draws; a plan id would draw the edit mode.
      if (c.component === 'ManualBuilderScreen') { expect(source('ManualBuilderScreen')).toMatch(/isEditMode = !!planId/); continue; }
      for (const n of names) expect([c.label, n, (c.params || {})[n] != null]).toEqual([c.label, n, true]);
    }
    for (const c of cases.filter((x) => x.label.startsWith('YearOfLiftsScreen-'))) {
      const month = c.params.variant !== 'block';
      for (const n of month ? ['startMs', 'endMs', 'monthLabel'] : ['mesocycleId', 'blockName']) expect([c.label, n, c.params[n] != null]).toEqual([c.label, n, true]);
    }
  });
});

describe('the seeded sessions store what the finish flow stores (seedPersona.js)', () => {
  const seedSrc = fs.readFileSync(path.join(__dirname, 'seedPersona.js'), 'utf8');
  const { storedTotalsFromReport } = require('./seedPersona');
  const { buildSessionReport } = require('../../src/lib/sessionReport');

  test('no session sums its own set count or volume: both come from buildSessionReport over the stored rows', () => {
    expect(seedSrc).not.toMatch(/totalVolume \+=|setCount \+= 1/);
    expect(seedSrc.match(/\.\.\.\(await storedSessionTotals\(database, workout\.id\)\)/g)).toHaveLength(2);
    expect(seedSrc).toMatch(/buildSessionReport\(await database\.getWorkoutSetsForWorkout\(workoutId\), await database\.getExerciseLookup\(\)\)/);
  });
  test('the finish flow stores the working-set count and the report\'s tonnage (workoutUpdate)', () => {
    expect(source('ActiveWorkoutScreen')).toMatch(/const workoutUpdate = \{[^}]*setCount: workingSetCount,\s*totalVolume: tonnage,/);
  });
  test('a session with a warm-up stores the working count, not the all-sets count', () => {
    const report = buildSessionReport([
      { exerciseId: 'a', setType: 'warmup', weight: 40, actualReps: 10 },
      { exerciseId: 'a', setType: 'straight', weight: 80, actualReps: 8 },
      { exerciseId: 'a', setType: 'straight', weight: 80, actualReps: 8 },
    ], { a: { id: 'a', name: 'Bench press' } });
    expect(report.setCount).toBe(3);
    expect(report.workingSetCount).toBe(2);
    expect(storedTotalsFromReport(report)).toEqual({ setCount: 2, totalVolume: 1280 });
  });
});

// LOC-1018 (DC3): the once-ever coach note on Coaching decision is said on a person's first real weekly
// output only. The persona is in week 6, so the seeded client state carries the screen's own seen flag;
// otherwise every render drew the first-run note, a state the approved "seen" Decision frame lacks.
describe('the persona has already seen the once-ever coach note on Coaching decision', () => {
  test('seedClientState writes the very key the screen reads, as "true"', async () => {
    const screen = source('CoachOutputScreen');
    const key = (screen.match(/const ADHERENCE_WHY_SEEN_KEY = '([^']+)';/) || [])[1];
    expect(key).toBe('@volyume_seen_coach_adherence_why');
    const { seedClientState } = require('./seedPersona');
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    await AsyncStorage.removeItem(key);
    await seedClientState('persona-user');
    await expect(AsyncStorage.getItem(key)).resolves.toBe('true');
  });
});
