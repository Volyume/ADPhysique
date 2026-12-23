/**
 * scripts/paper-render/screenPlan.js
 *
 * The every-screen plan: one entry per screen component the app registers in
 * src/navigation/RootNavigator.js (all navigators, de-duplicated by
 * component), with its group, the route params it reads, where the tab bar
 * sits under it, and any extra states worth a render of their own.
 *
 * The list of screens comes from registry.js (RootNavigator.js read as text),
 * never from a hand-kept array here, so a newly registered screen is rendered
 * the next run (with empty params and a note) rather than silently missed.
 * The per-screen params are this file's hand-kept part: each was taken from
 * the screen's own `route.params` reads (the file and line are named beside
 * the entry when the shape is not obvious).
 *
 * Pure Node: no Jest, no React, no app imports. The seed's ids arrive in
 * `ctx`; anything that needs the app's store or database (a store override,
 * a prepare step) is passed in through `ctx.hooks` by paper-render.test.js.
 */
'use strict';

const { registeredScreens, parseStackScreens, PRE_MAIN_STACKS } = require('./registry');

const GROUP_ORDER = ['Today', 'Train', 'Nutrition', 'Coach', 'Community', 'Settings', 'Setup and sign-in', 'Other'];

// Settings and everything Settings opens: SettingsScreen.js's own
// navigate('...') targets, plus SetNewPassword (opened from
// SettingsSignInMethods). A screen here is grouped under Settings even when
// another tab's stack registers it first (SettingsWorkout is in Today's
// stack as well). PrivacyPolicy, DebugLog and Credits are reached from
// Settings, so they sit here too.
const SETTINGS_OPENS = new Set([
  'SettingsScreen', 'Snapshots', 'SetNewPassword', 'NotificationSettings', 'CoachingReminders',
  'Import', 'PrivacyPolicy', 'DebugLog', 'Credits', 'CommunityPrivacy',
]);

// The order a group is shown in where the navigator's own order is not the
// one a person meets: Settings first, then the sign-in-to-first-plan flow.
const FLOW_ORDER = [
  'SettingsScreen',
  'WelcomeScreen', 'Article9ConsentScreen', 'StartChoiceScreen', 'ProOnboardingScreen', 'ProSetupCompleteScreen',
];

// The setup wizard is one component registered twice (ProOnboarding in the
// onboarding stack, CoachingSetup in Coach's): its home is setup.
const SETUP_SCREENS = new Set(['ProOnboardingScreen']);

function isSettings(componentName) {
  return /^Settings/.test(componentName.replace(/Screen$/, '')) || SETTINGS_OPENS.has(componentName)
    || SETTINGS_OPENS.has(componentName.replace(/Screen$/, ''));
}

/**
 * The group a screen is listed under:
 *  - Settings: Settings* screens and what Settings opens (above);
 *  - Setup and sign-in: the setup wizard and screens registered only in the
 *    signed-out, consent and onboarding stacks;
 *  - otherwise the FIRST tab (in tab order) whose stack registers it;
 *  - Other: anything none of those place.
 */
function groupFor(entry) {
  if (SETUP_SCREENS.has(entry.component)) return 'Setup and sign-in';
  if (isSettings(entry.component)) return 'Settings';
  if (entry.firstTab) return entry.firstTab;
  if (entry.stacks.length && entry.stacks.every((s) => PRE_MAIN_STACKS.has(s))) return 'Setup and sign-in';
  return 'Other';
}

/**
 * Where the tab bar goes. Screens in a tab's stack show that tab's bar under
 * them on a device (it is the Tab navigator's, not the screen's); the
 * ActiveWorkout route hides the band itself (VolyumeTabBar returns null for
 * it). Setup, sign-in and consent stacks have no tab bar. Settings screens
 * sit in Coach's stack. Returns { index, nested } where `nested` is the
 * route to show as focused inside the tab, or undefined for the tab's root.
 */
function tabBarFor(entry, group, tabs) {
  if (group === 'Setup and sign-in') return null;
  let index = entry.firstTabIndex;
  let route = entry.firstTabRoute;
  if (group === 'Settings') {
    const coachIndex = tabs.findIndex((t) => t.stack === 'ProfileStack');
    const hit = entry.routes.find((r) => r.stack === 'ProfileStack');
    if (coachIndex >= 0 && hit) { index = coachIndex; route = hit.route; }
  }
  if (index === null || index === undefined || !route) return null;
  const isRoot = tabs[index].rootComponent === entry.component;
  return { index, nested: isRoot ? undefined : route };
}

function pad(i, width) { return String(i).padStart(width, '0'); }

/**
 * @param {object} ctx
 * @param {object} ctx.seed        seedPersona() result
 * @param {object} ctx.ids         { workoutId, olderWorkoutId, mesocycleId, todayKey, thisWeekMonday }
 * @param {object} ctx.summaryParams  workoutSummaryParams(seed)
 * @param {object} ctx.shareParams the share card's route params (fixtures.shareCardParams)
 * @param {string} ctx.mockChallengeId
 * @param {object} ctx.monthRecapParams the monthly recap's route params
 * @param {object} ctx.historyParams the summary params History opens a finished session with
 * @param {Record<string,{storeOverride?:object, prepare?:Function, cleanup?:Function}>} [ctx.hooks]
 */
function buildPlan(ctx) {
  const { tabs, screens } = registeredScreens();
  // The root of each tab: the first screen its stack registers.
  const rows = parseStackScreens();
  for (const t of tabs) {
    const first = rows.find((r) => r.stack === t.stack);
    t.rootComponent = first ? first.component : null;
  }

  // Order: tab stacks in tab order (a tab's root first), then the rest, each
  // component once; then stable-sorted by group.
  const seen = new Set();
  const ordered = [];
  const take = (component) => {
    if (seen.has(component)) return;
    const s = screens.find((x) => x.component === component);
    if (s) { seen.add(component); ordered.push(s); }
  };
  for (const t of tabs) rows.filter((r) => r.stack === t.stack).forEach((r) => take(r.component));
  rows.forEach((r) => take(r.component));

  const withGroup = ordered.map((s) => ({ ...s, group: groupFor(s) }));
  // Within a group the navigator's own order stands, except that Settings
  // opens with Settings itself and Setup and sign-in runs in the order a new
  // person meets it (a screen not named in FLOW_ORDER keeps its place).
  const flowRank = (s) => {
    const i = FLOW_ORDER.indexOf(s.component);
    return i >= 0 ? i : FLOW_ORDER.length;
  };
  withGroup.sort((a, b) => (GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group)) || (flowRank(a) - flowRank(b)));

  const width = Math.max(2, String(withGroup.length).length);
  const { seed, ids } = ctx;
  const R = seed.routines;
  const bench = seed.exercises.bench;
  const defaultSlots = { mealSlot: 'lunch', entryDate: ids.todayKey };

  // Route params per screen, from each screen's own route.params reads.
  const PARAMS = {
    // Today
    WorkoutSummaryScreen: ctx.summaryParams,
    // LOC-1091 (F-228): Edit session opens a stored session from its id.
    SessionEditScreen: { workoutId: ids.workoutId },
    ShareCardScreen: { ...ctx.shareParams, workoutId: ids.workoutId },
    ClipCameraScreen: { workoutId: ids.workoutId, exerciseId: bench.id, exerciseName: bench.name, setNumber: 2 },
    CommunityComposeScreen: { kind: 'session', workoutId: ids.workoutId },
    CommunityPostScreen: { id: 'paper-render-post' },
    // Train
    PlanDetailScreen: { planId: seed.programmeId, isLibrary: false },
    RoutineDetailScreen: { routineId: R.upperA },
    // The 'ExerciseDetail' route is an alias of the one three-tab exercise detail (WorkoutExerciseDetailScreen); this
    // renders it as the Progress-side entry does: no tab asked for, so it opens on History.
    ExerciseDetailScreen: { exerciseId: bench.id },
    // LOC-970: the full-screen exercise detail pushed over the logger (route params read at
    // WorkoutExerciseDetailScreen.js `params`), and the Manage records screen it opens.
    WorkoutExerciseDetailScreen: { exerciseId: bench.id, exerciseName: bench.name, tab: 'history' },
    ManageRecordsScreen: { exerciseId: bench.id, exerciseName: bench.name },
    // Nutrition
    MealPlanScreen: { entryDate: ids.todayKey },
    FoodSearchScreen: { ...defaultSlots },
    AddCustomFoodScreen: { ...defaultSlots },
    ScanBarcodeScreen: { ...defaultSlots },
    ScanLabelScreen: { ...defaultSlots },
    MyRecipesScreen: { ...defaultSlots },
    MyMealsScreen: { ...defaultSlots },
    RecipeBuilderScreen: { ...defaultSlots },
    // Coach
    // LOC-858: the review opens for the completed week the Coach home advertises, as the real button does.
    CoachReviewScreen: { weekStart: seed.lastWeekMonday },
    CoachOutputScreen: { weekStart: seed.lastWeekMonday },
    BlockReflectionScreen: { mesocycleId: ids.mesocycleId },
    GoalChangeSummaryScreen: {
      previous: { goal: 'lean_gain', phase: 'lean_gain', approach: 'lbm', kcal: 2650, protein: 170, carbs: 313, fat: 80 },
      next: { goal: 'lean_gain', phase: 'maintenance', approach: 'lbm', kcal: 2500, protein: 170, carbs: 285, fat: 75 },
      planRerolled: false, planKeptReason: 'training_on_train',
    },
    GoalLockConsentScreen: { editMode: true },
    MethodologyScreen: { source: 'coach' },
    // Community (the server answers nothing here: whatever the screen shows
    // for an id it cannot find is the render)
    ChallengeJoinScreen: { code: 'IRON2026', source: 'link' },
    ChallengeScreen: { id: ctx.mockChallengeId },
    CommunityProfileScreen: { handle: 'iron_mara' },
    CommunityDimensionScreen: { kind: 'gym', key: 'ironworks-leeds', label: 'Ironworks Gym, Leeds' },
    CommunityBoardScreen: { scope: 'gym', scopeKey: 'ironworks-leeds', label: 'Ironworks Gym, Leeds' },
    CommunityGroupScreen: { id: 'paper-render-group' },
    CommunityGroupMembersScreen: { id: 'paper-render-group', name: 'Leeds lifters', myRole: 'admin' },
    CommunityPeopleListScreen: { mode: 'like_me', label: 'People like you' },
    CommunityConversationScreen: { id: 'paper-render-conversation', userId: 'paper-render-user' },
    CommunityGroupChatScreen: { id: 'paper-render-group', name: 'Leeds lifters' },
  };

  // Screens that read no route params, or only optional ones that change
  // nothing a first look needs (checked against each screen's route.params
  // use). A registered screen in neither PARAMS nor here is reported in
  // report-data.json as `screensWithoutParamsEntry`: it was rendered with
  // empty params and its params were never looked at.
  const NO_PARAMS = new Set([
    'HomeScreen', 'BuildWorkoutScreen', 'ActiveWorkoutScreen', 'WorkoutHistoryScreen',
    'HowYouTrainScreen', 'HowYouTrainAddScreen', 'TrainingConsiderationsScreen', 'AvoidedMovementsScreen',
    'PlansScreen', 'PlanUpdateScreen', 'ManualBuilderScreen', 'PlanLibraryScreen', 'MesocycleBuilderScreen',
    'VolumeHeatmapScreen', 'DiaryScreen', 'FoodInsightsScreen', 'YouScreen', 'NutritionTargetsScreen',
    'NutritionEducationScreen', 'BodyMetricsScreen', 'ProgressPhotosScreen', 'LiftProgressScreen',
    'ConsistencyScreen', 'RecoveryScreen', 'YearOfLiftsScreen', 'WeeklyCheckInScreen', 'WeeklyStoryScreen',
    'CoachHeldHistoryScreen', 'ProGoalSetupScreen', 'WellbeingCheckScreen', 'CommunityHubScreen',
    'CommunityJoinScreen', 'CommunityEditProfileScreen', 'CommunitySearchScreen', 'CommunityActivityScreen',
    'CommunityGroupCreateScreen', 'CommunityRulesScreen', 'CommunityModerationScreen', 'CommunityGymAddScreen',
    'CommunityFindPeopleScreen', 'CommunityTrainingProfileScreen', 'CommunityConversationsScreen',
    'CommunityFollowersScreen', 'CommunityConnectionsScreen', 'SettingsWorkoutScreen', 'SettingsScreen',
    'CommunityPrivacyScreen', 'SettingsAccountScreen', 'SettingsSignInMethodsScreen', 'SetNewPasswordScreen',
    'SettingsProfileScreen', 'SettingsCoachingScreen', 'SettingsDisplayScreen', 'SettingsUnitsScreen',
    'SettingsDataScreen', 'SettingsDietaryScreen', 'SnapshotsScreen', 'SettingsPrivacyScreen',
    'SettingsAboutScreen', 'SettingsFaqScreen', 'NotificationSettingsScreen', 'ImportScreen',
    'PrivacyPolicyScreen', 'DebugLogScreen', 'CreditsScreen', 'ProOnboardingScreen',
    'WelcomeScreen', 'Article9ConsentScreen', 'StartChoiceScreen', 'ProSetupCompleteScreen',
  ]);

  // Extra states of a screen, rendered as `NN-ScreenName-variant`.
  const VARIANTS = {
    // LOC-970 (plan D1 to D13): each tab and entry-point focus of the exercise detail, the reset states, and an
    // exercise with no history. `prepareKey` names the render test's own step (a reset marker written through
    // the app's saveRecordsResets); the logger's published context is set in the screen's own prepare hook.
    WorkoutExerciseDetailScreen: [
      { suffix: 'guide', params: { exerciseId: bench.id, exerciseName: bench.name, tab: 'guide' }, note: 'the Guide tab' },
      { suffix: 'history-last', params: { exerciseId: bench.id, exerciseName: bench.name, tab: 'history', focus: { session: 'latest', source: 'best' } }, note: 'History opened on the last session, best set captioned (the card strip tap)' },
      { suffix: 'records', params: { exerciseId: bench.id, exerciseName: bench.name, tab: 'records' }, note: 'the Records tab' },
      { suffix: 'records-new', params: { exerciseId: bench.id, exerciseName: bench.name, tab: 'records', focus: { record: { type: 'heaviest_weight', weight: 82.5, reps: 6, value: 82.5, units: 'kg' } } }, note: 'Records opened from the record line: the record just broken is named and outlined' },
      { suffix: 'records-reset', prepareKey: 'recordsReset', params: { exerciseId: bench.id, exerciseName: bench.name, tab: 'records' }, note: 'Records after a reset: only sessions since the marker count' },
      { suffix: 'records-before-reset', prepareKey: 'recordsReset', params: { exerciseId: bench.id, exerciseName: bench.name, tab: 'records', viewBefore: true }, note: 'Records from before the reset (view-before-reset)' },
      { suffix: 'empty', params: { exerciseId: 'paper-render-no-history', exerciseName: 'Cable Crossover', tab: 'history' }, note: 'an exercise with no sessions yet' },
      { suffix: 'empty-records', params: { exerciseId: 'paper-render-no-history', exerciseName: 'Cable Crossover', tab: 'records' }, note: 'Records for an exercise with no sessions yet' },
      // LOC-1162: one journey on one exercise (Barbell Bench Press). The real logger is mounted on bench and its own control
      // is tapped (paper-render.test.js runJourney); the sheet mounts with the route params the logger sent and the context
      // it published, behind the logger's route (the back control reads "Workout"), at a phone-height viewport
      // (PAPER_RENDER_PHONE_HEIGHT, PAPER_RENDER_SCROLL=end for the scrolled view).
      ...[
        { suffix: 'journey-guide', prepareKey: 'journeyGuide', note: 'the Guide button on the logger card' },
        { suffix: 'journey-history', prepareKey: 'journeyHistory', note: 'the History button on the logger card' },
        { suffix: 'history-lastcell', prepareKey: 'journeyLastCell', note: 'the LAST value in the second set row of the logger card' },
        { suffix: 'journey-records', prepareKey: 'journeyRecords', note: 'the Records button on the logger card' },
        { suffix: 'journey-records-companion', prepareKey: 'journeyRecordsCompanion', note: 'LOC-1167: Records from the logger after a set detectPR does not celebrate (85 kg x 2): the Heaviest lift card and the 2-rep row are named and marked' },
        { suffix: 'journey-record-line', prepareKey: 'journeyRecordLine', note: 'the record line under a logged personal best (the set is logged first, so the rest timer is running)' },
      ].map((v) => ({ ...v, params: 'journey', behind: ['ActiveWorkout'], viewport: true, storeOverride: { currentExerciseIndex: 0 } })),
    ],
    ManageRecordsScreen: [
      { suffix: 'reset', prepareKey: 'recordsReset', note: 'Manage records after a reset: view earlier records and undo' },
    ],
    // LOC-980 (H2): the logger with a personal best just earned: the set is logged through the screen's own
    // Log set button (`interactKey`), the earning row shows "Personal best" and the app's own toast says
    // "New personal best: ..." (`realToast`: the real ToastProvider for this mount, see mockPreamble.js).
    ActiveWorkoutScreen: [
      // Lane V (2026-12-20): the converted logger controls.
      { suffix: 'notices', viewport: true, prepareKey: 'coachNote', interactKey: 'tempChangeNotice', storeOverride: { currentExerciseIndex: 0 }, note: 'a temporary-change notice with its Swap door and a long coach note with More' },
      { suffix: 'per-side', viewport: true, prepareKey: 'perSide', interactKey: 'startPerSideSet', storeOverride: { currentExerciseIndex: 0 }, note: 'a per-side set in progress: "Side one logged" with the outlined Cancel set' },
      { suffix: 'superset-sheet', viewport: true, prepareKey: 'supersetFresh', interactKey: 'supersetSheet', storeOverride: { currentExerciseIndex: 0 }, note: 'the superset heads-up sheet: Got it, start; Unlink outlined; Swap exercise door' },
      // LOC-1100: first use of an exercise in the session: nothing logged, no rest running, every row still to do.
      { suffix: 'first', viewport: true, storeOverride: { currentExerciseIndex: 2 }, note: 'the logger on an exercise with nothing logged yet and no rest running' },
      // LOC-1100 (PDF p02): the rest card with the countdown running, Previous and Next exercise docked under it.
      { suffix: 'rest', viewport: true, storeOverride: { restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 84 }, note: 'the logger with a rest running: the rest card (Rest timer, countdown, -15 s, +15 s, Skip) above Previous and Next exercise' },
      // LOC-1170: the last exercise (no Next exercise), rest running, at a phone-height viewport.
      { suffix: 'last', viewport: true, storeOverride: { currentExerciseIndex: 5, restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 84 }, note: 'the logger on the last exercise (no Next exercise) with a rest running' },
      // LOC-1170: the warm-up ramp queued on an exercise with nothing logged: "Skip warm-ups" joins the row under the table.
      { suffix: 'warmups', viewport: true, interactKey: 'queueWarmups', storeOverride: { currentExerciseIndex: 2 }, note: 'the logger with the warm-up ramp queued: the lined-up warm-up rows (Skip warm-ups is a More row)' },
      // LOC-1197 (R116, R250): the warm-ups that stay after a working set is logged.
      { suffix: 'warmups-after-working', viewport: true, interactKey: 'warmupsAfterWorking', storeOverride: { currentExerciseIndex: 2 }, note: 'a working set logged with the ramp outstanding: the next warm-up is the entry, the rest still lined up, Skip warm-ups under the table' },
      { suffix: 'warmups-last-logged', viewport: true, interactKey: 'warmupsLastLogged', storeOverride: { currentExerciseIndex: 2 }, note: 'the last outstanding warm-up logged: the working entry is back and Skip warm-ups is gone' },
      { suffix: 'warmups-skipped', viewport: true, interactKey: 'warmupsSkipped', storeOverride: { currentExerciseIndex: 2 }, note: 'Skip warm-ups tapped after a working set: the working entry is back' },
      { suffix: 'warmups-superset', viewport: true, interactKey: 'warmupsSuperset', storeOverride: { currentExerciseIndex: 2 }, note: 'a superset: the working set jumps to the partner, and back on the first exercise the warm-up entry and ramp are still there' },
      // LOC-1162: the same exercise the exercise detail journey is about (Barbell Bench Press), at a phone-height viewport.
      { suffix: 'bench', viewport: true, storeOverride: { currentExerciseIndex: 0 }, note: 'the logger on Barbell Bench Press (the journey exercise), first set logged' },
      { suffix: 'bench-pr', viewport: true, storeOverride: { currentExerciseIndex: 0 }, interactKey: 'typeAndLogPersonalBest', realToast: true, note: 'the logger on Barbell Bench Press the moment a personal best is logged' },
      { suffix: 'toast', viewport: true, interactKey: 'showUndoToast', realToast: true, storeOverride: { restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 84 }, note: 'the logger with the app own toast showing over a running rest: it covers neither the rest card nor Previous / Next exercise (LOC-1100 defect 15)' },
      // Slice 2, W and 4 (2026-12-18): the interaction states the owner asked to see.
      { suffix: 'two-logged', viewport: true, interactKey: 'logOneMoreSet', storeOverride: { currentExerciseIndex: 0 }, note: 'two logged sets, the next set and a set still to come, every row the same boxes with the tick column' },
      { suffix: 'exlist', viewport: true, interactKey: 'openExercisesSheet', storeOverride: { currentExerciseIndex: 1 }, note: 'the exercise list sheet from the top bar, on a middle exercise' },
      { suffix: 'more', viewport: true, interactKey: 'openMoreSheet', storeOverride: { currentExerciseIndex: 1 }, note: 'the More sheet: the warm-up, Film and Why this target rows first, then the rest grouped under This exercise, This workout and Help' },
      { suffix: 'rowsheet-pending', viewport: true, interactKey: 'pendingRowSheet', storeOverride: { currentExerciseIndex: 0 }, note: 'the row sheet of a set still to come: Add set and Remove set' },
      { suffix: 'rowsheet-next', viewport: true, interactKey: 'nextRowSheet', storeOverride: { currentExerciseIndex: 0 }, note: 'the row sheet of the next set: Set type, Add set and Remove set' },
      { suffix: 'one-exercise', viewport: true, interactKey: 'oneExerciseWorkout', storeOverride: { currentExerciseIndex: 0 }, note: 'a one-exercise workout: Exercise 1 of 1 with one full-width segment' },
      { suffix: 'warmups-isolation', viewport: true, interactKey: 'queueWarmupsIsolation', storeOverride: { currentExerciseIndex: 2 }, note: 'an isolation exercise with the ramp lined up by the one action' },
      { suffix: 'warmups-another', viewport: true, interactKey: 'warmupsAddAnother', storeOverride: { currentExerciseIndex: 2 }, note: 'Add another warm-up pressed: one more empty warm-up after the ramp' },
      { suffix: 'warmup-among', viewport: true, interactKey: 'warmupAmongRows', storeOverride: { currentExerciseIndex: 2 }, note: 'a logged warm-up among the rows, the next warm-up as the entry and the rest lined up' },
      { suffix: 'pr', viewport: true, interactKey: 'logPersonalBest', realToast: true, note: 'the logger the moment a personal best is logged: the PB marker in the Last column (the toast comes only with a saved video, so none here)' },
      // Round 3 (2026-12-20): the rest-adjust frame is retired (the controls are always on the strip, see the 'rest' frame). The
      // app's own "Something left" dialog (AppAlert on the kit Button) raised by logging the last exercise with others left.
      { suffix: 'something-left', viewport: true, interactKey: 'somethingLeft', alertHost: true, storeOverride: { currentExerciseIndex: 5 }, note: 'the "Something left" dialog: Go back, Finish anyway, Keep going' },
    ],
    WorkoutSummaryScreen: [
      { suffix: 'history', params: ctx.historyParams || { workoutId: ids.workoutId, readOnly: true },
        note: 'a finished session reopened from history (readOnly)' },
      { suffix: 'toast', params: { ...ctx.summaryParams, routineId: null }, interactKey: 'saveSummaryTemplate', realToast: true, note: 'the summary of a session with no routine, with the app own toast showing (LOC-1086): it sits above the Done footer, over nothing' },
    ],
    SessionEditScreen: [
      // Lane V (2026-12-20): one exercise set aside: the toggle with its chevron and "Allow again" outlined in its row.
      { suffix: 'pick-aside', params: { mode: 'log' }, prepareKey: 'setAside', interactKey: 'pickAside', note: 'the exercise picker with one exercise set aside: "Show what you have set aside" opened, "Allow again" outlined in the row' },
      { suffix: 'log', params: { mode: 'log' }, note: 'Log a past workout (F-172): the same screen, empty, on a day the person picks' },
      // Q-4 (usability round one, 2026-12-20): the exercise picker in add mode, nothing ticked and three ticked.
      { suffix: 'pick0', params: { mode: 'log' }, interactKey: 'pick0', note: 'the exercise picker opened to add exercises, nothing ticked: empty circles, the pinned button disabled' },
      { suffix: 'pick3', params: { mode: 'log' }, interactKey: 'pick3', note: 'the exercise picker with three ticked: filled circles with a tick, the pinned button reads Add 3 exercises' },
    ],
    YearOfLiftsScreen: [
      { suffix: 'month', route: 'RecapStory', params: ctx.monthRecapParams, note: 'the monthly recap (RecapStory route)' },
      { suffix: 'block', route: 'RecapStory', params: { variant: 'block', mesocycleId: ids.mesocycleId, blockName: 'Upper Lower 4-Day' },
        note: 'the block recap (RecapStory route)' },
    ],
    FoodSearchScreen: [
      // "Plan a bigger day": the Suggested tab on a date that carries a planned higher-calorie day sizes from that day's target.
      { suffix: 'banked-suggested', prepareKey: 'bankedDay', params: { mealSlot: 'lunch', entryDate: ids.todayKey, initialTab: 'suggested' }, note: 'meal ideas on a planned higher-calorie day' },
      // Lane V (2026-12-20): milk set as an allergen and a typed search: the matching foods are hidden behind "Show them".
      { suffix: 'allergen-hidden', prepareKey: 'allergenMilkFoods', params: { mealSlot: 'lunch' }, interactKey: 'searchMilk', note: 'a typed search with allergen-matching foods hidden: "Show them" with its chevron' },
      // LOC-1119 (R143): the amount sheet, opened the way a scan opens it (a routed food).
      { suffix: 'amount', params: { mealSlot: 'lunch', scannedFood: { food_ref: 'off:egg', name: 'Egg', source: 'off', serving_g: 50, serving_label: 'egg', kcal_100g: 140, protein_100g: 12, carbs_100g: 1, fat_100g: 10 } }, note: 'the amount sheet for one food (portion editing and meal)' },
      // LOC-1207 (F-260): milk set as an allergen; a scanned milk food opens the sheet with the allergen line.
      { suffix: 'allergen', prepareKey: 'allergenMilk', params: { mealSlot: 'lunch', scannedFood: { food_ref: 'off:milk', name: 'Semi-skimmed milk', source: 'off', serving_g: 200, serving_label: 'glass', kcal_100g: 46, protein_100g: 3.4, carbs_100g: 4.8, fat_100g: 1.7 } }, note: 'the amount sheet for a food whose name matches an allergen the person set' },
      // F5 (N-032): a scanned bar whose NAME says nothing; only the pack data lists milk and may contain nuts.
      { suffix: 'allergen-pack', prepareKey: 'allergenMilkNuts', params: { mealSlot: 'lunch', scannedFood: { food_ref: 'off:5012345678900', name: 'Chocolate bar', source: 'off', barcode_ean: '5012345678900', pack_allergens: ['milk'], pack_traces: ['nuts'], serving_g: 40, serving_label: 'bar', kcal_100g: 520, protein_100g: 6, carbs_100g: 58, fat_100g: 30 } }, note: 'the amount sheet for a scanned food whose pack data lists an allergen the person set' },
    ],
    // LOC-1217: two saved, scored check-ins (the persona has none), so the score, band, drift and reveal rows show.
    ProgressPhotosScreen: [
      { suffix: 'date-range', prepareKey: 'progressScans', interactKey: 'openDateRange', note: 'the date range sheet: Clear, Cancel, Done' },
      { suffix: 'with-scans', prepareKey: 'progressScans', note: 'two saved check-ins with readings: no score, band, drift or reveal is drawn' },
    ],
    ScanBarcodeScreen: [
      { suffix: 'permission', prepareKey: 'cameraPermission', note: 'before camera access is given' },
      // LOC-1119: the lookup state, the "Looking it up" badge drawn beside the torch.
      { suffix: 'resolving', interactKey: 'scanResolving', note: 'a barcode read and being looked up (the badge and the torch share the camera top)' },
    ],
    ScanLabelScreen: [
      { suffix: 'permission', prepareKey: 'cameraPermission', note: 'before camera access is given' },
      // LOC-1119: the barcode-miss state, the banner drawn along the camera top beside the torch.
      { suffix: 'miss', params: { mealSlot: 'lunch', prefillBarcode: '5000112637922' }, note: 'after a barcode miss: the banner and the torch share the camera top' },
    ],
    HomeScreen: [
      // LOC-1154 (Q3): "Log weight" opens the Morning weight sheet; the route's own openWeightLog signal does what the tap does.
      { suffix: 'weight-sheet', params: { openWeightLog: 1 }, note: 'the Morning weight sheet, opened from "Log weight" or "Edit"' },
      // Usability round one, lane F4 (2026-12-20): a person with no coaching set up, on the brand-new account.
      { suffix: 'planless', dayZero: true, profile: {}, note: 'no plan, coaching not set up: the hero with "Choose plan" and "Start a blank workout"' },
      { suffix: 'track', dayZero: true, profile: { startChoice: 'track' }, note: 'chose "Just track food and weight": no plan hero, nothing logged, "Add a training plan"' },
      { suffix: 'track-own', dayZero: true, profile: { startChoice: 'track' }, prepareKey: 'ownTargetsFood', note: 'track-only with their own targets, two meals and a weigh-in logged: "Your week" with Weigh-ins and Days logged' },
      // Lane V (2026-12-20): every required session of the week resolved: the "Do another session" door.
      { suffix: 'week-done', prepareKey: 'weekDone', note: 'the week complete: "Do another session" as a chevron door under the card text' },
      { suffix: 'weighin-offer', dayZero: true, profile: { startChoice: 'track' }, prepareKey: 'weighInOffer', interactKey: 'logWeightThenOffer', note: 'a weight just saved with no morning reminder: the offer to turn one on' },
    ],
    AddCustomFoodScreen: [
      { suffix: 'valid', params: { mealSlot: 'lunch', prefillName: 'Overnight oats', prefillMacros: { kcal100g: 150, protein100g: 6, carbs100g: 22, fat100g: 4 } }, note: 'a valid form: "Save and add to diary" over the full-width outlined "Save the food"' },
    ],
    WorkoutHistoryScreen: [
      { suffix: 'day', interactKey: 'historyDayPicked', note: 'calendar view with a day picked: "Show all this month"' },
      { suffix: 'search', prepareKey: 'manyWorkouts', interactKey: 'historySearch', note: 'a search over the latest 50 of 65 sessions: "Search all sessions"' },
    ],
    FoodInsightsScreen: [
      { suffix: 'no-target', prepareKey: 'noTarget', note: 'no calorie target: the plain sentence, then the "Nutrition targets" door' },
    ],
    AvoidedMovementsScreen: [
      { suffix: 'two', prepareKey: 'avoidTwo', note: 'two avoided movements: "Remove" outlined at the row end' },
    ],
    CommunityPeopleListScreen: [
      { suffix: 'filters', interactKey: 'openPeopleFilters', note: 'the people filters sheet footer: Clear all, Show results' },
    ],
    CommunityJoinScreen: [
      { suffix: 'gym', interactKey: 'chooseGym', note: 'a main gym chosen: "Change gym" outlined at the row end' },
    ],
    DiaryScreen: [
      { suffix: 'training-sheet', interactKey: 'openTrainingSheet', note: 'the "Plan this week" sheet as it opens: Training days chosen, no day ticked, the hint and a disabled button' },
      { suffix: 'training-sheet-picked', interactKey: 'pickTrainingDays', note: 'two training days ticked: the preview names both figures and the button is live' },
      { suffix: 'training-sheet-set', prepareKey: 'trainingDays', interactKey: 'openTrainingSheet', note: 'training days already set: the sheet names them with Clear, and the same days are ticked' },
      { suffix: 'training-days', prepareKey: 'trainingDays', note: 'training days set for this week: the "Training day" chip and the Plan row naming the days' },
      { suffix: 'own-targets', dayZero: true, profile: {}, prepareKey: 'ownTargetsFood', note: 'coaching not set up, own targets saved, some food logged: the summary against their own numbers' },
      { suffix: 'own-targets-sheet', dayZero: true, profile: {}, prepareKey: 'ownTargetsFood', interactKey: 'openOwnTargetsSheet', note: 'the "Your targets" sheet opened from the Nutrition targets row' },
    ],
    WelcomeScreen: [
      { suffix: 'signup-confirm', params: { sheet: 'signup' }, interactKey: 'signupConfirmation', note: 'the sign-up sheet on its confirmation page: "Open mail" and "Send again"' },
      { suffix: 'signup', params: { sheet: 'signup' }, note: 'the sign-up sheet' },
    ],
    ProOnboardingScreen: [
      { suffix: 'coaching', route: 'CoachingSetup', tabBarStack: 'ProfileStack', params: { mode: 'coaching' }, note: 'the coaching set-up (CoachingSetup route, Coach stack)' },
    ],
    // LOC-1205 (F-066): the check-in opens for an early one, with one calm note saying why (no gate page).
    WeeklyCheckInScreen: [
      { suffix: 'early-off-day', prepareKey: 'earlyOffDay', note: 'not the check-in day: the form opens with the early note' },
      { suffix: 'early-first-week', prepareKey: 'earlyFirstWeek', note: 'under five days of data: the form opens, targets stay the same' },
      { suffix: 'early-few-weights', prepareKey: 'earlyFewWeights', note: 'fewer than three morning weights: the form opens, the calorie target stays the same' },
      { suffix: 'early-day-late', prepareKey: 'earlyDayLate', note: 'the day after the check-in day: the form opens for that week' },
    ],
    // LOC-1205: the This week card and Coach history say what a check-in now does.
    YouScreen: [
      { suffix: 'early-first-week', prepareKey: 'noReviewsFirstWeek', note: 'no review yet, under five days of data: the This week card' },
      { suffix: 'early-few-weights', prepareKey: 'noReviewsFewWeights', note: 'no review yet, fewer than three morning weights: the This week card' },
      { suffix: 'no-reviews', prepareKey: 'noReviewsPlain', note: 'no review yet: the This week card' },
    ],
    CoachHeldHistoryScreen: [
      { suffix: 'no-reviews', prepareKey: 'noCoachHistory', note: 'no review yet: the empty state' },
    ],
    // LOC-1117: Training blocks once the block has run its length, and with earlier blocks listed.
    MesocycleBuilderScreen: [
      { suffix: 'block-ended', prepareKey: 'blockEnded', note: 'the block has run its length: "Block finished", View block summary and Start next block' },
      { suffix: 'past-blocks', prepareKey: 'pastBlocks', note: 'two earlier blocks listed under Past blocks' },
    ],
    CommunityHubScreen: [
      { suffix: 'feed', params: { segment: 'feed' }, prepareKey: 'hubSegment', note: 'segment Feed' },
      { suffix: 'people', params: { segment: 'people' }, prepareKey: 'hubSegment', note: 'segment People' },
      { suffix: 'groups', params: { segment: 'groups' }, prepareKey: 'hubSegment', note: 'segment Groups' },
      { suffix: 'you', params: { segment: 'you' }, prepareKey: 'hubSegment', note: 'segment You' },
    ],
  };

  // LOC-1027 (F-262): the screens that change for a person whose coaching is not set up (a quick start). The offer is
  // one quiet row on the Coach screen; Today, Nutrition and the challenge draw none; a page coaching has closed
  // says so in one plain line. Each is rendered once in that state (`prepareKey: 'coachingNotSet'`).
  for (const name of ['HomeScreen', 'YouScreen', 'DiaryScreen', 'ChallengeScreen', 'WeeklyCheckInScreen',
    'NutritionTargetsScreen', 'ProGoalSetupScreen', 'CoachOutputScreen', 'MealPlanScreen']) {
    VARIANTS[name] = [...(VARIANTS[name] || []),
      { suffix: 'not-set-up', prepareKey: 'coachingNotSet', note: 'a quick-start person: coaching is not set up (F-262)' }];
  }

  // "Plan a bigger day": the meal builder on a date that carries a planned higher-calorie day draws the day at that size.
  VARIANTS.MealPlanScreen = [...(VARIANTS.MealPlanScreen || []),
    { suffix: 'banked', prepareKey: 'bankedDay', note: 'the day plan on a planned higher-calorie day' }];

  // Calm mode: the Community pages that would draw ranking, counters or presence, as a calm viewer sees them.
  for (const name of ['CommunityBoardScreen', 'CommunityGroupScreen', 'CommunityDimensionScreen', 'CommunityProfileScreen', 'CommunityHubScreen']) {
    VARIANTS[name] = [...(VARIANTS[name] || []),
      { suffix: 'calm', prepareKey: 'calmViewer', note: 'calm mode on: no ranking, counters or presence' }];
  }

  // Lane F6 (N-027): "Pause coaching". The screens that change while coaching is paused (`prepareKey: 'coachingPaused'`).
  for (const name of ['YouScreen', 'WeeklyCheckInScreen', 'CoachOutputScreen', 'SettingsCoachingScreen', 'HomeScreen', 'PlansScreen']) {
    VARIANTS[name] = [...(VARIANTS[name] || []),
      { suffix: 'paused', prepareKey: 'coachingPaused', note: 'coaching paused: the Pause coaching switch is on (N-027)' }];
  }

  // PAPER_RENDER_COMMUNITY=filled only (communityFixtures.js): the states that need the filled data set.
  if (process.env.PAPER_RENDER_COMMUNITY === 'filled') {
    VARIANTS.CommunityProfileScreen = [...(VARIANTS.CommunityProfileScreen || []),
      { suffix: 'own', params: { handle: 'alex_lifts' }, note: "the viewer's own profile" }];
    // `q` and `mode` are the screen's own route params; the search runs after its debounce.
    VARIANTS.CommunitySearchScreen = [...(VARIANTS.CommunitySearchScreen || []),
      { suffix: 'people-results', params: { q: 'pri' }, interactKey: 'waitForSearch', note: 'a people search seeded by the q route param' },
      { suffix: 'group-results', params: { q: 'lift', mode: 'groups' }, interactKey: 'waitForSearch', note: 'a group search seeded by the q and mode route params' }];
    VARIANTS.CommunityModerationScreen = [...(VARIANTS.CommunityModerationScreen || []),
      { suffix: 'actioned', interactKey: 'moderationActioned', note: 'the actioned (audit log) reports' },
      { suffix: 'gyms', interactKey: 'moderationGyms', note: 'the gym submissions' }];
  }

  const hooks = ctx.hooks || {};
  const plan = withGroup.map((s, i) => {
    const name = s.component;
    const group = s.group;
    const base = {
      n: pad(i + 1, width),
      name,
      component: name,
      group,
      stacks: s.stacks,
      routes: s.routes,
      route: (s.firstTabRoute && group !== 'Setup and sign-in') ? s.firstTabRoute : s.routes[0].route,
      tabBar: tabBarFor(s, group, tabs),
      params: PARAMS[name] || {},
      hasParamsEntry: Object.prototype.hasOwnProperty.call(PARAMS, name) || NO_PARAMS.has(name),
      storeOverride: hooks[name] && hooks[name].storeOverride,
      prepare: hooks[name] && hooks[name].prepare,
      cleanup: hooks[name] && hooks[name].cleanup,
    };
    base.variants = (VARIANTS[name] || []).map((v) => {
      // A variant on another route keeps the tab but names its own route as
      // the one in focus; one in another tab's stack (the Coach tab's
      // CoachingSetup) names that stack.
      let tabBar = base.tabBar;
      if (v.tabBarStack) {
        const index = tabs.findIndex((t) => t.stack === v.tabBarStack);
        tabBar = index >= 0 ? { index, nested: v.route } : null;
      } else if (v.route && base.tabBar) {
        tabBar = { ...base.tabBar, nested: v.route };
      }
      return { ...v, tabBar };
    });
    return base;
  });
  return { plan, tabs, width, groupOrder: GROUP_ORDER };
}

module.exports = { buildPlan, groupFor, GROUP_ORDER, SETTINGS_OPENS };
