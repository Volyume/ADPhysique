/**
 * Every 2a render frame (LOC-766). One entry = one picture (rendered once per
 * width and text size). `row` is the checklist code in
 * `docs/design/stage2-2a-coverage.md`; `current` names the live screen the
 * picture is set beside; `journey` places a frame in a step sequence.
 * `make` returns the element; frames draw their own tab bar (`tab`).
 * `sampleFree` marks a frame that shows only the app's fixed copy and no sample figures: the harness
 * draws the one "Sample data" strip (outside the screen) under every other frame.
 */
import { View } from 'react-native';
import TodayScreen from './TodayScreens';
import TrainHome from './TrainHome';
import Logger from './Logger';
import GenericScreen from './GenericScreen';
import { ProgressHome, BodyMetrics, ProgressPhotos } from './ProgressScreens';
import { FrameShell as FrameShellB } from '../b/frameKit';
import { frames as coachFrames } from '../b/coach';

/** Render-only wrapper: a frame is at least one phone tall (915 less the page's own 24 px), so its tab bar sits at the foot as on a device. */
export function FrameShell({ children }) {
  return <View style={{ flex: 1, minHeight: 891 }}>{children}</View>;
}

const g = (id, tab = true) => () => <GenericScreen id={id} tab={tab} />;
const today = (props) => () => <TodayScreen tab="Today" {...props} />;

const MINI = { name: 'Incline dumbbell press', detail: 'Rest 1:32' };

/** @type {Array<{id:string,row:string,title:string,current:string|null,make:()=>any,journey?:[string,number]}>} */
export const FRAMES = [
  // ── Shell and global (A) ────────────────────────────────────────────────
  { id: 'mini-bar', row: 'A3', title: 'Active-session mini bar above the tab bar', current: 'HomeScreen', make: () => <TrainHome tab="Train" mini={MINI} /> },
  { id: 'whats-new', row: 'A6', title: "What's new sheet over Today", current: 'HomeScreen', make: today({ sheet: 'whatsnew' }) },
  { id: 'community-entry', row: 'A2', title: 'Community people icon with badge on Today', current: 'HomeScreen', make: today({}) },
  // ── Today (B01 to B08) ──────────────────────────────────────────────────
  { id: 'today-default', row: 'B01', title: 'Today: default', current: 'HomeScreen', journey: ['workout', 1], make: today({}) },
  { id: 'today-empty', row: 'B01', title: 'Today: no programme', current: 'HomeScreen', make: today({ state: 'empty' }) },
  { id: 'today-loading', row: 'B01', title: 'Today: loading', current: 'HomeScreen', make: today({ state: 'loading' }) },
  { id: 'today-offline', row: 'B01', title: 'Today: offline', current: 'HomeScreen', make: today({ state: 'offline' }) },
  { id: 'today-long-names', row: 'B01', title: 'Today: long look-alike workout name', current: 'HomeScreen', make: today({ state: 'long' }) },
  { id: 'today-failed-save', row: 'B01', title: 'Today: failed save toast', current: 'HomeScreen', make: today({ toast: 'Could not save. We will try again.' }) },
  ...['block_complete', 'plan_update', 'coach_decision', 'check_in', 'limitation', 'limitation_generic', 'recovery_planned', 'recovery_fatigue', 're_entry', 'plan_rebuilt', 'nutrition_phase'].map((line) => (
    { id: `needs-you-${line.replace(/_/g, '-')}`, row: 'B02', title: `Needs you line: ${line.replace(/_/g, ' ')}`, current: 'HomeScreen', make: today({ line }) }
  )),
  { id: 'next-week-complete', row: 'B03', title: 'Next workout: Week complete', current: 'HomeScreen', make: today({ next: 'weekComplete' }) },
  { id: 'next-block-complete', row: 'B03', title: 'Next workout: Block complete', current: 'HomeScreen', make: today({ next: 'blockComplete', line: 'block_complete' }) },
  { id: 'next-re-entry', row: 'B03', title: 'Next workout: re-entry prompt', current: 'HomeScreen', make: today({ next: 'reEntry', line: 're_entry' }) },
  { id: 'next-in-progress', row: 'B03', title: 'Next workout: workout in progress', current: 'HomeScreen', make: today({ next: 'inProgress', mini: MINI }) },
  { id: 'options-sheet', row: 'B04', title: 'Workout options sheet', current: 'HomeChangeWorkoutSheet', make: today({ sheet: 'options' }) },
  { id: 'weighin-normal', row: 'B05', title: 'Weigh-in sheet: normal', current: 'HomeScreen', make: today({ sheet: 'weighin' }) },
  { id: 'weighin-calm', row: 'B05', title: 'Weigh-in: calm mode (no prompt, no count; last weight kept)', current: 'HomeScreen', make: today({ safety: 'calm', sheet: 'weighin' }) },
  { id: 'weighin-flag', row: 'B05', title: 'Weigh-in: open ED flag (last weight withheld)', current: 'HomeScreen', make: today({ safety: 'flag', sheet: 'weighin' }) },
  { id: 'today-calm', row: 'B05', title: 'Today: calm mode (neutral weekly pane)', current: 'HomeScreen', make: today({ safety: 'calm' }) },
  { id: 'today-flag', row: 'B05', title: 'Today: open ED flag (neutral weekly pane)', current: 'HomeScreen', make: today({ safety: 'flag' }) },
  { id: 'today-scoff', row: 'B05', title: 'Today: positive screening score (neutral weekly pane)', current: 'HomeScreen', make: today({ safety: 'scoff' }) },
  { id: 'plan-rebuild-note', row: 'B06', title: 'Plan rebuild note sheet', current: 'HomeScreen', make: today({ line: 'plan_rebuilt', sheet: 'rebuild' }) },
  { id: 'plan-rebuild-choice', row: 'B06', title: 'Plan rebuild choice (Your plan can be updated)', current: 'HomeScreen', make: today({ line: 'plan_update' }) },
  { id: 'offer-plateau', row: 'B07', title: 'Plateau note', current: 'HomeScreen', make: today({ extra: 'plateau' }) },
  { id: 'offer-friends', row: 'B07', title: 'Friends trained today', current: 'HomeScreen', make: today({ extra: 'friends' }) },
  { id: 'offer-coaching', row: 'B07', title: 'Offer: Set up coaching', current: 'HomeScreen', make: today({ extra: 'offerCoaching' }) },
  { id: 'offer-injuries', row: 'B07', title: 'Offer: injuries question', current: 'HomeScreen', make: today({ extra: 'offerInjuries' }) },
  { id: 'offer-see-who', row: 'B07', title: 'Offer: See who is training', current: 'HomeScreen', make: today({ extra: 'offerWho' }) },
  { id: 'community-unseen', row: 'B08', title: 'Community unseen badge (3)', current: 'HomeScreen', make: today({ unread: 3 }) },
  // ── Train (B09 to B16) ──────────────────────────────────────────────────
  { id: 'train-default', row: 'B09', title: 'Train home: default', current: 'PlansScreen', make: () => <TrainHome tab="Train" /> },
  { id: 'train-empty', row: 'B09', title: 'Train home: no programme', current: 'PlansScreen', make: () => <TrainHome tab="Train" state="empty" /> },
  { id: 'train-long-names', row: 'B09', title: 'Train home: long look-alike programme name', current: 'PlansScreen', make: () => <TrainHome tab="Train" state="long" /> },
  { id: 'plan-detail', row: 'B10', title: 'Plan detail (full programme name)', current: 'PlanDetailScreen', make: g('PlanDetail') },
  { id: 'routine-detail', row: 'B10', title: 'Routine detail', current: 'RoutineDetailScreen', make: g('RoutineDetail') },
  { id: 'routine-swap', row: 'B10', title: 'Swap scope dialog', current: 'RoutineDetailScreen', make: g('RoutineSwap') },
  { id: 'routine-editor', row: 'B10', title: 'Routine editor', current: 'RoutineDetailScreen', make: g('RoutineEditor') },
  { id: 'exercise-detail', row: 'B10', title: 'Exercise detail', current: 'ExerciseDetailScreen', make: g('ExerciseDetail') },
  { id: 'manual-builder', row: 'B11', title: 'Manual builder', current: 'ManualBuilderScreen', make: g('ManualBuilder') },
  { id: 'plan-library', row: 'B11', title: 'Plan library (look-alike plan names)', current: 'PlanLibraryScreen', make: g('PlanLibrary') },
  { id: 'plan-update', row: 'B11', title: 'Plan update', current: 'PlanUpdateScreen', make: g('PlanUpdate') },
  { id: 'plan-update-dry', row: 'B11', title: 'Plan update: dry run', current: 'PlanUpdateScreen', make: g('PlanUpdateDry') },
  { id: 'mesocycle', row: 'B11', title: 'Mesocycle builder (training blocks)', current: 'MesocycleBuilderScreen', make: g('MesocycleBuilder') },
  { id: 'block-reflection', row: 'B11', title: 'Block reflection', current: 'BlockReflectionScreen', make: g('BlockReflection') },
  { id: 'volume-heatmap', row: 'B12', title: 'Volume heatmap', current: 'VolumeHeatmapScreen', make: g('VolumeHeatmap') },
  { id: 'workout-history', row: 'B12', title: 'Workout history', current: 'WorkoutHistoryScreen', make: g('WorkoutHistory') },
  { id: 'workout-history-clip', row: 'B12', title: 'Workout history: delete a clip', current: 'WorkoutHistoryScreen', make: g('WorkoutHistoryClip') },
  { id: 'workout-summary', row: 'B12', title: 'Workout summary (completion)', current: 'WorkoutSummaryScreen', journey: ['workout', 6], make: g('WorkoutSummary') },
  { id: 'build-workout', row: 'B12', title: 'Build workout', current: 'BuildWorkoutScreen', make: g('BuildWorkout') },
  { id: 'logger-mid', row: 'B13', title: 'Logger: mid-session, record line, notes', current: 'ActiveWorkoutScreen', journey: ['workout', 2], make: () => <Logger step="mid" /> },
  { id: 'logger-keyboard', row: 'B13', title: 'Logger: keyboard bar', current: 'ActiveWorkoutScreen', make: () => <Logger step="keyboard" /> },
  { id: 'logger-rest', row: 'B13', title: 'Logger: rest timer', current: 'ActiveWorkoutScreen', journey: ['workout', 3], make: () => <Logger step="rest" /> },
  { id: 'logger-pr', row: 'B13', title: 'Logger: personal best moment', current: 'ActiveWorkoutScreen', journey: ['workout', 4], make: () => <Logger step="pr" /> },
  { id: 'logger-history', row: 'B13', title: 'Logger: per-exercise history', current: 'ActiveWorkoutScreen', make: () => <Logger step="history" /> },
  { id: 'logger-clip', row: 'B13', title: 'Logger: clip per set', current: 'ActiveWorkoutScreen', make: () => <Logger step="clip" /> },
  { id: 'logger-skip', row: 'B13', title: 'Logger: skip or end early', current: 'ActiveWorkoutScreen', make: () => <Logger step="skip" /> },
  { id: 'logger-finish', row: 'B13', title: 'Logger: finish dialog', current: 'ActiveWorkoutScreen', journey: ['workout', 5], make: () => <Logger step="finish" /> },
  { id: 'logger-nothing', row: 'B13', title: 'Logger: finish with nothing logged', current: 'ActiveWorkoutScreen', make: () => <Logger step="nothing" /> },
  { id: 'share-card', row: 'B14', title: 'Share card (no name, bodyweight or private notes)', current: 'ShareCardScreen', journey: ['workout', 7], make: g('ShareCard') },
  { id: 'share-card-withheld', row: 'B14', title: 'Progress card withheld under calm or flag', current: 'ShareCardScreen', make: g('ShareCardProgressWithheld') },
  { id: 'clip-camera', row: 'B14', title: 'Clip camera', current: 'ClipCameraScreen', make: g('ClipCamera') },
  { id: 'injuries-list', row: 'B15', title: 'Injuries and limitations: list', current: 'HowYouTrainScreen', make: g('HowYouTrain') },
  { id: 'injuries-empty', row: 'B15', title: 'Injuries and limitations: empty', current: 'HowYouTrainScreen', make: g('HowYouTrainEmpty') },
  { id: 'injuries-add', row: 'B15', title: 'Injuries and limitations: add wizard', current: 'HowYouTrainAddScreen', make: g('HowYouTrainAdd') },
  { id: 'training-considerations', row: 'B15', title: 'Training considerations', current: 'TrainingConsiderationsScreen', make: g('TrainingConsiderations') },
  { id: 'avoided-movements', row: 'B15', title: 'Avoided movements', current: 'AvoidedMovementsScreen', make: g('AvoidedMovements') },
  { id: 'avoided-movements-empty', row: 'B15', title: 'Avoided movements: empty', current: 'AvoidedMovementsScreen', make: g('AvoidedMovementsEmpty') },
  { id: 'settings-workout', row: 'B16', title: 'Workout settings', current: 'SettingsWorkoutScreen', make: g('SettingsWorkout') },
  // ── Progress (C) ────────────────────────────────────────────────────────
  { id: 'progress-default', row: 'C01', title: 'Progress home: default', current: 'YouScreen', journey: ['progress', 1], make: () => <ProgressHome tab="Progress" /> },
  { id: 'progress-loading', row: 'C01', title: 'Progress home: loading', current: 'YouScreen', make: () => <ProgressHome tab="Progress" state="loading" /> },
  { id: 'progress-calm', row: 'C01', title: 'Progress home: calm mode (bodyweight withheld, no photos row)', current: 'YouScreen', make: () => <ProgressHome tab="Progress" safety="calm" /> },
  { id: 'progress-flag', row: 'C01', title: 'Progress home: open ED flag or failed read', current: 'YouScreen', make: () => <ProgressHome tab="Progress" safety="flag" /> },
  { id: 'lifts', row: 'C02', title: 'Lifts', current: 'LiftProgressScreen', journey: ['progress', 2], make: g('LiftProgress') },
  { id: 'exercise-progress', row: 'C02', title: 'Exercise progress detail', current: 'ExerciseDetailScreen', journey: ['progress', 3], make: g('ExerciseProgress') },
  { id: 'body-metrics', row: 'C03', title: 'Body metrics: normal', current: 'BodyMetricsScreen', journey: ['progress', 4], make: () => <BodyMetrics tab="Progress" /> },
  { id: 'body-metrics-calm', row: 'C03', title: 'Body metrics: calm mode', current: 'BodyMetricsScreen', make: () => <BodyMetrics tab="Progress" safety="calm" /> },
  { id: 'body-metrics-calm-pause', row: 'C03', title: 'Body metrics: calm mode, "A gentle pause" before it opens (once per session)', current: 'BodyMetricsScreen', make: () => <BodyMetrics tab="Progress" safety="calm" pause /> },
  { id: 'body-metrics-flag', row: 'C03', title: 'Body metrics: open ED flag', current: 'BodyMetricsScreen', make: () => <BodyMetrics tab="Progress" safety="flag" /> },
  { id: 'photos', row: 'C04', title: 'Progress photos: normal', current: 'ProgressPhotosScreen', journey: ['progress', 5], make: () => <ProgressPhotos tab="Progress" /> },
  { id: 'photos-hidden', row: 'C04', title: 'Progress photos: hidden (calm, flag or failed read)', current: 'ProgressPhotosScreen', make: () => <ProgressPhotos tab="Progress" hidden /> },
  { id: 'recovery', row: 'C05', title: 'Recovery', current: 'RecoveryScreen', make: g('Recovery') },
  { id: 'consistency', row: 'C06', title: 'Consistency', current: 'ConsistencyScreen', make: g('Consistency') },
  { id: 'recaps', row: 'C06', title: 'Recaps', current: 'RecapStoryScreen', make: g('Recaps') },
  { id: 'recap-story', row: 'C06', title: 'Recap story', current: 'RecapStoryScreen', make: g('RecapStory') },
  { id: 'year-of-lifts', row: 'C06', title: 'Year of lifts', current: 'YearOfLiftsScreen', make: g('YearOfLifts') },
  { id: 'snapshots', row: 'C06', title: 'Snapshots', current: 'SnapshotsScreen', make: g('Snapshots') },
  { id: 'snapshots-confirm', row: 'C06', title: 'Snapshots: restore confirm (two taps)', current: 'SnapshotsScreen', make: g('SnapshotsConfirm') },
  // The weekly story is one screen: the 2b Coach lane draws it from the app's own copy, and this frame shows that same picture under the Progress row.
  { id: 'weekly-story', row: 'C06', title: 'Weekly story', current: 'WeeklyStoryScreen', make: () => <FrameShellB frame={coachFrames.find((f) => f.id === 'coach-weekly-story')} /> },
  // ── Before the main app (G) ─────────────────────────────────────────────
  { id: 'welcome', row: 'G01', title: 'Welcome', current: 'WelcomeScreen', sampleFree: true, make: g('Welcome', false) },
  { id: 'login', row: 'G01', title: 'Login: Apple, Google, email, no guest', current: 'LoginScreen', sampleFree: true, make: g('Login', false) },
  { id: 'article9', row: 'G02', title: 'Article 9 consent (blocks until ticked)', current: 'Article9ConsentScreen', sampleFree: true, make: g('Article9Consent', false) },
  { id: 'start-choice', row: 'G03', title: 'Start choice', current: 'StartChoiceScreen', sampleFree: true, make: g('StartChoice', false) },
  ...Array.from({ length: 8 }, (_, i) => ({ id: `onboarding-${i + 1}`, row: 'G03', title: `Onboarding step ${i + 1} of 8${i === 1 ? ' (sex gate: Continue blocked)' : ''}`, current: 'ProOnboardingScreen', make: g(`Onboarding${i + 1}`, false) })),
  { id: 'setup-complete', row: 'G03', title: 'Setup complete', current: 'ProSetupCompleteScreen', make: g('ProSetupComplete', false) },
  { id: 'challenge-join', row: 'G03', title: 'Challenge join in setup', current: 'ChallengeJoinScreen', make: g('ChallengeJoin', false) },
];

/** Frames whose subject is a sheet or dialog: rendered as one clipped phone screen, so the sheet sits at the foot of what the person sees. */
export const PHONE_FRAMES = new Set([
  'options-sheet', 'whats-new', 'weighin-normal', 'weighin-calm', 'weighin-flag', 'plan-rebuild-note', 'routine-swap',
  'workout-history-clip', 'logger-history', 'logger-skip', 'logger-finish', 'logger-nothing', 'snapshots-confirm',
]);

export default FRAMES;
