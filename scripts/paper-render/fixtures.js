/**
 * scripts/paper-render/fixtures.js
 *
 * The harness's hand-built screen inputs that are not seeded through the app's
 * own writers: the store state every screen mounts with and the workout
 * logger opens with, the route params the workout summary opens with (live and
 * reopened from history) and the share card's session and record. Each is a
 * function of its raw inputs, so fixtureContracts.test.js can check it against
 * the screen it feeds (LOC-980, H3). Where the app has a producer for a shape
 * (detectPR for a personal best, sessionShareData for the card's lift options)
 * the fixture calls it rather than re-typing the shape. The coaching decision
 * lives in decisionFixture.js. Needs the harness's Jest config (the app's
 * modules are ES modules).
 */
'use strict';

const { NOW_MS, DAY_MS } = require('./seedPersona');
const { detectPR, bestPRPerExercise } = require('../../src/lib/algorithms');
const { buildSessionReport, sessionSummaryParams } = require('../../src/lib/sessionReport');
const { topSetFromExerciseData, liftOptionsFromExerciseData, intensityTier, shareCardTitle, shareHighlightOptions } = require('../../src/lib/sessionShareData');

/**
 * The store state each screen mounts with. `a11y` is the run's accessibility
 * preferences (a11yParams.js); `overrides` is a screen's own storeOverride.
 */
function personaStoreState(seed, a11y, overrides = {}) {
  return {
    user: { id: seed.userId, email: 'alex@example.com', isLocal: false },
    session: { user: { id: seed.userId } },
    tier: 'pro',
    firstRunComplete: true,
    // Article 9 health-data consent, already given (mirrors gdprConsented:
    // true on the seeded DB rows). Community's own transport layer fails
    // CLOSED on this exact store field (assertCommunityGates,
    // src/lib/community/transport.js) -- unset it reads as unresolved and
    // CommunityHubScreen renders "Could not load Community" for every
    // request, seeded data or not. Not a weakening of the RootNavigator
    // gate itself (untouched, and this harness never mounts it): this is
    // the same "already onboarded" characterisation firstRunComplete above
    // already gives the persona, just for the field Community reads.
    healthConsent: true,
    units: 'kg',
    // LOC-1090: PAPER_RENDER_BODY_UNITS=lbs renders the persona as a pound user (the logger then shows pounds).
    bodyWeightUnits: process.env.PAPER_RENDER_BODY_UNITS || 'kg',
    userProfile: {
      firstName: 'Alex', sex: 'male', goal: 'lean_gain', trainingFocus: 'hypertrophy',
      units: 'kg', coachAutonomy: 'collaborative', coachTone: 'automatic',
      // The fields a real onboarding writes for the Coach tab's "Goal and
      // phase" line (YouScreen profileFocusLine): the persona's lean gain on
      // the Upper Lower 4-Day plan, not competing.
      trainingPhase: 'lean_gain', trainingGoal: 'general', daysPerWeek: 4,
      // CoachOutputScreen reads userProfile.phaseStartedAt (store field, set
      // by ProOnboardingScreen at real onboarding time) STRAIGHT from the
      // store, not from a DB row, to compute weeksInPhase for the real
      // runWeeklyCoach() engine call: `weeksInPhase >= 2` is one half of the
      // engine's own `hasEnoughData` gate (src/lib/weeklyCoach.js). Left
      // unset, weeksInPhase defaults to 1 and the engine correctly (this is
      // the real ED-safety baseline-building gate, working exactly as
      // designed) reports "Building your baseline" for every week
      // regardless of how much workout/weight history is seeded underneath
      // it. 16 days ago clears the >=2 threshold with room to spare, and
      // narratively fits "started the block/phase, now in week 2 of 6".
      phaseStartedAt: NOW_MS - 16 * DAY_MS,
    },
    // The default run: dark, neither modifier (a11yParams.js); a variant
    // run: the palette it names, the same preferences Settings writes.
    accessibility: {
      reduceMotion: true, higherContrast: a11y.higherContrast, largerText: false,
      colorBlindSafe: a11y.colorBlindSafe, theme: a11y.theme, energyUnit: 'kcal',
    },
    accessibilityLoaded: true,
    activeWorkout: null,
    workoutExercises: [],
    // LOC-1162: the personal bests the session has earned. The logger writes them into the store, so a render that logged one
    // left it for every later render (a second record was then no new record for the row's marker): each render starts with none.
    sessionPRs: [],
    currentExerciseIndex: 0,
    restTimerActive: false,
    hasUnseenCoachChange: false,
    ...overrides,
  };
}

function activeWorkoutOverride(seed) {
  const [ex0, ex1, ex2, ex3, ex4, ex5] = seed.upperExercises;
  const asExercise = (e) => ({ id: e.id, name: e.name, equipment: e.equipment || 'Barbell', primaryMuscle: e.primaryMuscle });
  const upcoming = (e, sets, notes) => ({
    exercise: asExercise(e),
    routineExercise: { id: `re-${e.id}`, recommendedSets: 3, recommendedRepsMin: 6, recommendedRepsMax: 10, ...(notes ? { notes } : {}) },
    sets,
  });
  return {
    activeWorkout: { id: 'paper-render-active', userId: seed.userId, routineId: seed.routines.upperA, startedAt: NOW_MS - 12 * 60 * 1000, isCompleted: false },
    workoutStartTime: NOW_MS - 12 * 60 * 1000,
    currentExerciseIndex: 1,
    restTimerActive: false,
    restTimerRemaining: 0,
    workoutExercises: [
      upcoming(ex0, [
        { id: 's-0-1', exerciseId: ex0.id, workoutId: 'paper-render-active', setNumber: 1, setType: 'straight', actualReps: 8, weight: 75 },
      ]),
      upcoming(ex1, [
        { id: 's-1-1', exerciseId: ex1.id, workoutId: 'paper-render-active', setNumber: 1, setType: 'warmup', actualReps: 10, weight: 40 },
        { id: 's-1-2', exerciseId: ex1.id, workoutId: 'paper-render-active', setNumber: 2, setType: 'straight', actualReps: 8, weight: 70 },
      ], 'Pull with your elbows and control the lowering.'),
      upcoming(ex2, []),
      upcoming(ex3, []),
      upcoming(ex4, []),
      upcoming(ex5, []),
    ],
  };
}

/**
 * The persona's finished Upper B session as stored set rows: the one true input
 * the live summary's figures are derived from (two bench warm-ups, then three
 * working sets of each of five lifts). Nothing derived is typed in here.
 */
function sessionSetRows(seed) {
  const { bench, row, ohp, curl, squat } = seed.exercises;
  const sets = [];
  const add = (ex, setType, weight, actualReps) => {
    const setNumber = sets.filter((x) => x.exerciseId === ex.id).length + 1;
    sets.push({ id: `paper-render-set-${ex.id}-${setNumber}`, workoutId: 'paper-render-summary', exerciseId: ex.id, setNumber, setType, weight, actualReps });
  };
  add(bench, 'warmup', 40, 10); add(bench, 'warmup', 60, 6);
  for (const [w, r] of [[75, 8], [80, 8], [82.5, 6]]) add(bench, 'straight', w, r);
  for (const [w, r] of [[70, 8], [72.5, 8], [72.5, 8]]) add(row, 'straight', w, r);
  for (const [w, r] of [[45, 8], [47.5, 8], [47.5, 8]]) add(ohp, 'straight', w, r);
  for (const [w, r] of [[20, 10], [22.5, 10], [22.5, 10]]) add(curl, 'straight', w, r);
  for (const [w, r] of [[100, 5], [105, 5], [110, 5]]) add(squat, 'straight', w, r);
  return sets;
}

/** The exercise lookup the finish flow falls back to: the logger's own exercise rows, by id. */
function loggerExerciseLookup(seed) {
  return Object.fromEntries(Object.values(seed.exercises).map((e) => [e.id, e]));
}

/**
 * The session's personal bests as the logger records them: detectPR's own record
 * for the set, tagged with the exercise, units and set the way ActiveWorkoutScreen
 * tags it, one per lift (bestPRPerExercise). The persona's last best on the bench
 * was 75 kg x 8; the session's 82.5 kg x 6 is an estimated-max record on it.
 */
function detectedPersonalBests(seed) {
  const { bench } = seed.exercises;
  const set = sessionSetRows(seed).filter((x) => x.exerciseId === bench.id && x.setType !== 'warmup').pop();
  const records = detectPR(set, [{ weight: 75, actualReps: 8 }], bench, 'kg');
  return bestPRPerExercise(records.map((r) => ({
    ...r, exerciseId: bench.id, exerciseName: bench.name, units: 'kg', setId: set.id, setNumber: set.setNumber,
  })));
}

/**
 * A lift's planned rep range on the summary, as the finish flow takes it from the
 * logger's entry for the lift (`routineExercise.recommendedRepsMin || 8`, `...Max || 12`):
 * the session's routine rows (seed.routineExercises.upperB, read back from the seeded
 * routine) for a lift in the routine, 8 to 12 for one that is not.
 */
function plannedReps(seed, exerciseId) {
  const row = ((seed.routineExercises || {}).upperB || []).find((re) => re.exerciseId === exerciseId);
  return { min: row?.recommendedRepsMin || 8, max: row?.recommendedRepsMax || 12 };
}

/**
 * The live summary's route params, built the way the finish flow builds them
 * (ActiveWorkoutScreen: buildSessionReport over the stored set rows, then the
 * counts, tonnage, names and exerciseData from the report). Only the session's
 * inputs are written here: the rows, the duration, the routine, the records and
 * the planned rep ranges.
 */
function workoutSummaryParams(seed) {
  const report = buildSessionReport(sessionSetRows(seed), loggerExerciseLookup(seed));
  return {
    workoutId: 'paper-render-summary', routineId: seed.routines.upperB,
    durationMinutes: 58,
    exerciseCount: report.exerciseCount,
    setCount: report.setCount,
    workingSetCount: report.workingSetCount,
    tonnage: report.tonnage,
    exerciseNames: report.allExerciseNames,
    detectedPRs: detectedPersonalBests(seed),
    exerciseData: report.exercises.map((g) => ({
      exerciseId: g.exerciseId,
      name: g.name,
      recommendedSets: g.workingSetCount || 3,
      // As the finish flow reads them: the logger entry's routine rep range, else 8 to 12.
      repsMin: plannedReps(seed, g.exerciseId).min,
      repsMax: plannedReps(seed, g.exerciseId).max,
      loggedSets: g.loggedSets,
    })).filter((e) => e.exerciseId),
  };
}

/**
 * The summary as History opens it: WorkoutHistoryScreen.openSummary's own
 * payload, sessionSummaryParams over the stored rows (`workout` a getAllWorkouts
 * row, `sets` its getWorkoutSetsForWorkout rows, `lookup` the database's exercise
 * lookup) plus the routine, which openSummary adds beside it.
 */
function historySummaryParams(workout, sets, lookup) {
  return {
    ...sessionSummaryParams(workout, sets, lookup),
    routineId: workout.routineId ?? null,
    routineName: workout.routineName ?? null,
  };
}

/**
 * ShareCardScreen's route params for the finished session: the card's session
 * data (as WorkoutSummaryScreen builds it, with sessionShareData's own helpers)
 * and the records, as the summary hands them over (`prData` the first,
 * `prList` all).
 */
function shareCardParams(summaryParams, workout) {
  const prs = summaryParams.detectedPRs;
  const startedAt = workout ? workout.startedAt : NOW_MS - 3 * DAY_MS;
  return {
    sessionData: {
      sessionName: shareCardTitle('Upper B', startedAt),
      date: startedAt,
      duration: summaryParams.durationMinutes,
      workingSets: summaryParams.workingSetCount,
      exerciseCount: summaryParams.exerciseCount,
      tonnage: summaryParams.tonnage,
      prCount: prs.length,
      topSet: topSetFromExerciseData(summaryParams.exerciseData),
      liftOptions: liftOptionsFromExerciseData(summaryParams.exerciseData),
      highlightOptions: shareHighlightOptions({ comparison: null, units: 'kg' }),
      intensityTier: intensityTier(prs.length, summaryParams.tonnage, summaryParams.workingSetCount),
      units: 'kg',
    },
    prData: prs[0] || null,
    prList: prs,
  };
}

module.exports = { personaStoreState, activeWorkoutOverride, workoutSummaryParams, detectedPersonalBests, plannedReps, sessionSetRows, loggerExerciseLookup, historySummaryParams, shareCardParams };
