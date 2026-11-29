/**
 * Data-driven 2a screens (LOC-766): Train sub-screens, workout summary, share
 * card, clip camera, injuries and limitations, workout settings, Progress
 * sub-screens, and the screens before the main app. Each entry returns the
 * props for `Screen` plus `blocks` for `Blocks`. Layout is the approved design
 * on the piece 1 kit; the strings marked (code) are copied from the file that
 * draws them today. Rows flagged S or G in `stage2-coverage.md` draw today's
 * behaviour only.
 */
import * as D from './data';
import { formatCount } from '../kit';
import { LineChart } from './ProgressScreens';

const L = D.load;
const row = (label, detail, to, extra) => ({ label, detail, to, ...extra });

const SCREENS = {
  // ── Train ────────────────────────────────────────────────────────────────
  PlanDetail: () => ({
    title: 'Plan', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Active programme' },
      { t: 'subject', text: D.PROGRAMME_LONG_A, siblings: D.PROGRAMMES, lines: 8 },
      { t: 'sub', text: `Week ${D.WEEK.n} of ${D.WEEK.of} · ${D.WEEK.perWeek} workouts per week` },
      { t: 'segbar', total: 8, done: 2, top: 10 },
      { t: 'section', title: 'Workouts' },
      { t: 'rows', rows: D.PLAN_DAYS.map((d) => row(d.name, d.detail, 'RoutineDetail')) },
      { t: 'primary', label: 'Start workout', icon: 'play', to: 'ActiveWorkout' },
      { t: 'section', title: 'Plan' },
      { t: 'rows', rows: [row('Reorder workouts'), row('Archive plan'), row('Copy to my plans')] },
    ],
  }),
  RoutineDetail: () => ({
    title: D.WORKOUT_NEXT, back: 'Plan', tab: 'Train',
    blocks: [
      { t: 'sub', text: '7 exercises · about 50 min' },
      { t: 'rows', rows: D.EXERCISES.map((e) => row(e.name, `${e.sets} sets · ${e.target} reps`, undefined, { action: 'Swap', actionIcon: null })) },
      { t: 'primary', label: 'Start workout', icon: 'play', to: 'ActiveWorkout' },
      { t: 'secondary', label: 'Edit workout', to: 'RoutineEditor' },
    ],
  }),
  RoutineSwap: () => ({
    title: D.WORKOUT_NEXT, back: 'Plan', tab: 'Train',
    sheet: { title: 'Swap Machine chest press', rows: [row('Just this session', 'Your plan stays as it is.'), row('From now on', 'Writes the change into your plan.')] },
    blocks: [
      { t: 'sub', text: '7 exercises · about 50 min' },
      { t: 'rows', rows: D.EXERCISES.map((e) => row(e.name, `${e.sets} sets · ${e.target} reps`, undefined, { action: 'Swap', actionIcon: null })) },
    ],
  }),
  RoutineEditor: () => ({
    title: 'Edit workout', back: D.WORKOUT_NEXT, tab: 'Train',
    blocks: [
      { t: 'fields', rows: [{ label: 'Name', value: D.WORKOUT_NEXT }] },
      { t: 'rows', rows: D.EXERCISES.slice(0, 5).map((e) => row(e.name, `${e.sets} sets · ${e.target} reps`, undefined, { action: 'Remove', actionIcon: null })) },
      { t: 'action', label: 'Add exercise' },
      { t: 'primary', label: 'Save workout' },
    ],
  }),
  ExerciseDetail: () => ({
    title: 'Incline dumbbell press', back: 'Back', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Best set' },
      { t: 'title', text: L(34) + ' x 8', role: 'big' },
      { t: 'sub', text: 'Estimated one-rep max 43 kg' },
      { t: 'stats', items: [{ value: '34 kg x 8', label: 'Best set' }, { value: '12', label: 'Times logged' }] },
      { t: 'section', title: 'History', link: 'Progress', to: 'ExerciseProgress' },
      { t: 'rows', rows: [row('17 Nov', '32 kg x 9, 32 kg x 8, 32 kg x 8'), row('10 Nov', '32 kg x 8, 30 kg x 10, 30 kg x 9'), row('3 Nov', '30 kg x 10, 30 kg x 9, 30 kg x 8')] },
      { t: 'primary', label: 'Add to a workout' },
    ],
  }),
  ManualBuilder: () => ({
    title: 'Create your own', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'fields', rows: [{ label: 'Plan name', value: 'Upper Lower, my own' }, { label: 'Workouts per week', value: '4' }] },
      { t: 'section', title: 'Workouts' },
      { t: 'rows', rows: [row('Upper A', '6 exercises'), row('Lower A', '5 exercises'), row('Upper B', '6 exercises'), row('Lower B', '5 exercises')] },
      { t: 'action', label: 'Add workout' },
      { t: 'primary', label: 'Save plan' },
    ],
  }),
  PlanLibrary: () => ({
    title: 'Plan library', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Collections' },
      { t: 'rows', rows: [row('Full body', '3 days a week'), row('Full Body A', 'Dumbbells only, 3 days'), row('Full Body: Bands', 'Home, 3 days'), row('Upper / Lower', '4 days a week'), row('Push / Pull / Legs', '6 days a week')], top: 4 },
      { t: 'section', title: 'Your plans' },
      { t: 'rows', rows: [row(D.PROGRAMME_LONG_A, 'Active'), row(D.PROGRAMME_LONG_B, 'Previous')], top: 4 },
    ],
    long: true,
  }),
  PlanUpdate: () => ({
    title: 'Adjust training plan', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'sub', text: 'Rebuild your plan from your goal, days, equipment and focus.' },
      { t: 'fields', rows: [{ label: 'Goal', value: 'Lean gain' }, { label: 'Days per week', value: '4' }, { label: 'Equipment', value: 'Full gym' }, { label: 'Focus muscles', value: 'Chest, shoulders' }] },
      { t: 'secondary', label: 'Preview changes' },
      { t: 'primary', label: 'Update plan' },
    ],
  }),
  PlanUpdateDry: () => ({
    title: 'Adjust training plan', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Preview, nothing changed yet' },
      { t: 'title', text: 'What would change', top: 2 },
      { t: 'rows', rows: [row('Days per week', 'Stays at 4'), row('Upper Chest & Arms', '7 exercises, 1 swapped'), row('Legs A', 'No change')] },
      { t: 'note', title: 'Shortfall', text: 'Sample note: one session cannot reach the target sets with your equipment, so it runs with fewer.' },
      { t: 'primary', label: 'Apply this plan' },
      { t: 'secondary', label: 'Not now' },
    ],
  }),
  MesocycleBuilder: () => ({
    title: 'Training blocks', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Current block' },
      { t: 'subject', text: D.PROGRAMME_LONG_A, siblings: D.PROGRAMMES, lines: 3, role: 'section' },
      { t: 'sub', text: 'Week 3 of 8' },
      { t: 'segbar', total: 8, done: 2, top: 10 },
      { t: 'section', title: 'Past blocks' },
      { t: 'rows', rows: [row('Block 2, Hypertrophy', '8 weeks · ended 20 Oct', 'BlockReflection'), row('Block 1, Foundation', '6 weeks · ended 8 Sep', 'BlockReflection')], top: 4 },
      { t: 'primary', label: 'Start next block', top: 18 },
    ],
  }),
  BlockReflection: () => ({
    title: 'Block review', back: 'Training blocks', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Block 2, Hypertrophy' },
      { t: 'stats', items: [{ value: '29 of 32', label: 'Workouts done' }, { value: '+12%', label: 'Total weight lifted' }] },
      { t: 'section', title: 'What got stronger' },
      { t: 'rows', rows: D.LIFTS.slice(0, 3).map((l) => row(l.name, l.trend)), top: 4 },
      { t: 'primary', label: 'Choose next block' },
    ],
  }),
  VolumeHeatmap: () => ({
    title: 'Volume', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'segbar', total: 4, done: 1, current: false, top: 2 },
      { t: 'detail', text: 'Weekly sets per muscle against the target range. 1 week selected.', top: 6 },
      { t: 'rows', rows: D.MUSCLES.map((m) => row(m.name, `${m.sets} sets this week`)) },
    ],
  }),
  WorkoutHistory: () => ({
    title: 'All sessions', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'November' },
      { t: 'rows', rows: [row(D.WORKOUT_LAST, 'Mon 23 Nov · 50 min · 20 sets', 'WorkoutSummary'), row('Legs A', 'Sat 21 Nov · 55 min · 18 sets'), row('Upper Chest & Arms', 'Thu 19 Nov · 52 min · 21 sets'), row('Shoulders & Arms B', 'Tue 17 Nov · 48 min · 19 sets')], top: 4 },
    ],
  }),
  WorkoutHistoryClip: () => ({
    title: 'Back Width A', back: 'All sessions', tab: 'Train',
    dialog: { title: 'Delete this clip?', text: 'The video is removed from this phone. The set stays in your log.', actions: [{ label: 'Keep clip' }, { label: 'Delete clip', primary: true }] },
    blocks: [
      { t: 'rows', rows: [row('Lat pulldown', '75 kg x 10', undefined, { action: 'Clip', actionIcon: 'camera' }), row('Seated row', '70 kg x 10')] },
    ],
  }),
  BuildWorkout: () => ({
    title: 'Build workout', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'sub', text: 'Pick a kit for a quick session, or start blank.' },
      { t: 'rows', rows: [row('Push', 'Chest, shoulders, triceps'), row('Pull', 'Back, biceps'), row('Legs', 'Quads, hamstrings, calves'), row('Blank workout', 'Log freely without changing your plan.')] },
      { t: 'primary', label: 'Start workout', icon: 'play', to: 'ActiveWorkout' },
    ],
  }),
  // ── Share card and clip camera (G, S) ────────────────────────────────────
  ShareCard: () => ({
    title: 'Share', back: 'Workout summary', tab: 'Train',
    blocks: [
      { t: 'panel', rows: [{ label: D.WORKOUT_LAST, detail: '50 min · 20 sets · 17,192 kg lifted', icon: 'train' }] },
      { t: 'detail', text: 'The card shows the workout only. It never shows your name, bodyweight, measurements or private notes.', top: 10 },
      { t: 'primary', label: 'Share card' },
      { t: 'secondary', label: 'Add a clip', icon: 'camera' },
    ],
  }),
  ShareCardProgressWithheld: () => ({
    title: 'Share', back: 'Progress photos', tab: 'Progress',
    blocks: [
      { t: 'note', title: 'Before and after', text: 'The before and after card is not shown while calm mode is on or a safety flag is open.' },
      { t: 'secondary', label: 'Share a workout card instead' },
    ],
  }),
  ClipCamera: () => ({
    title: 'Clip', back: 'Cancel', tab: null,
    blocks: [
      { t: 'body', text: 'Camera preview. Hold to record up to 30 seconds of this set.' },
      { t: 'primary', label: 'Record', icon: 'camera' },
    ],
  }),
  // ── Injuries and limitations (S, E) ──────────────────────────────────────
  HowYouTrain: () => ({
    title: 'Injuries & limitations', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'rows', rows: [row('Left shoulder', 'Temporary · until 20 Dec', 'HowYouTrainAdd'), row('Lower back', 'Part of my normal setup')], top: 4 },
      { t: 'note', title: 'Your plan', text: 'Your current plan matches your limitations.' },
      { t: 'action', label: 'Add something', to: 'HowYouTrainAdd' },
      { t: 'rows', rows: [row('Training considerations', undefined, 'TrainingConsiderations'), row('Avoided movements', '2 avoided', 'AvoidedMovements')] },
    ],
  }),
  HowYouTrainEmpty: () => ({
    title: 'Injuries & limitations', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'empty', title: 'Nothing recorded', sub: 'If something limits your training, add it and your plan and swaps will work around it.', action: 'Add something', to: 'HowYouTrainAdd' },
    ],
  }),
  HowYouTrainAdd: () => ({
    title: 'Add a limitation', back: 'Leave', tab: 'Train',
    blocks: [
      { t: 'steps', total: 3, done: 1 },
      { t: 'title', text: 'What is affecting your training?', role: 'section', top: 12 },
      { t: 'choices', options: [{ label: 'Shoulder', on: true }, { label: 'Knee' }, { label: 'Lower back' }, { label: 'Something else' }] },
      { t: 'detail', text: 'Volyume stores what you choose here to build training around your body. It counts as health information and needs your explicit agreement, which you give on the last step.' },
      { t: 'primary', label: 'Next' },
    ],
  }),
  TrainingConsiderations: () => ({
    title: 'Training considerations', back: 'Injuries & limitations', tab: 'Train',
    blocks: [
      { t: 'section', title: 'Set up what applies to you', top: 0 },
      { t: 'rows', rows: [row('Shoulder'), row('Knee'), row('Lower back'), row('Something else')] },
      { t: 'section', title: 'Worth knowing' },
      { t: 'rows', rows: [row('Training around soreness')] },
    ],
  }),
  AvoidedMovements: () => ({
    title: 'Avoided movements', back: 'Injuries & limitations', tab: 'Train',
    blocks: [
      { t: 'rows', rows: [row('Barbell overhead press', 'Until this training block ends'), row('Upright row', 'Until you allow it')], top: 4 },
    ],
  }),
  AvoidedMovementsEmpty: () => ({
    title: 'Avoided movements', back: 'Injuries & limitations', tab: 'Train',
    blocks: [{ t: 'empty', title: 'Nothing avoided', sub: 'Exercises you choose to avoid will be listed here.' }],
  }),
  SettingsWorkout: () => ({
    title: 'Workout', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'fields', rows: [{ label: 'Session length', value: '60 min' }, { label: 'Default rest timer', value: '2 min' }] },
      { t: 'switches', rows: [{ label: 'Auto-start rest timer', on: true }, { label: 'Open the rest view after a set', on: false }, { label: 'Rest finished alert', on: true }, { label: 'Rest timer sounds', on: true }] },
    ],
  }),
  // ── Workout summary (completion) ─────────────────────────────────────────
  WorkoutSummary: () => ({
    title: 'Workout complete', back: 'Today', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: D.WORKOUT_NEXT },
      { t: 'title', text: 'Nice work', role: 'subject' },
      { t: 'stats', items: [{ value: '52 min', label: 'Time' }, { value: '21', label: 'Sets' }], top: 14 },
      { t: 'stats', items: [{ value: `${formatCount(14120)} kg`, label: 'Total weight lifted' }, { value: '7', label: 'Exercises' }], top: 14 },
      { t: 'section', title: 'Personal bests' },
      { t: 'rows', rows: [row('Incline dumbbell press', 'New best: 34 kg x 8', 'ExerciseProgress')], top: 4 },
      { t: 'primary', label: 'Share workout', top: 18, to: 'ShareCard' },
      { t: 'secondary', label: 'Post to Community' },
      { t: 'action', label: 'Done', icon: null },
    ],
  }),
  // ── Progress ─────────────────────────────────────────────────────────────
  LiftProgress: () => ({
    title: 'Lifts', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Exercises where your best set improved in the last 30 days' },
      { t: 'title', text: '9 of 18', role: 'big', top: 4 },
      { t: 'section', title: 'Getting stronger' },
      { t: 'rows', rows: D.LIFTS.map((l) => row(l.name, `${l.best} · ${l.trend}`, 'ExerciseProgress')), top: 4 },
    ],
  }),
  ExerciseProgress: () => ({
    title: 'Incline dumbbell press', back: 'Lifts', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Strength level' },
      { t: 'title', text: 'Intermediate', role: 'section' },
      { t: 'stats', items: [{ value: '34 kg x 8', label: 'Best set' }, { value: '43 kg', label: 'Estimated one-rep max' }] },
      { t: 'section', title: 'Estimated one-rep max' },
      { t: 'custom', node: <LineChart /> },
      { t: 'segbar', total: 4, done: 3, current: false, top: 12 },
      { t: 'detail', text: '4 weeks · 12 weeks · 6 months · All', top: 6 },
      { t: 'section', title: 'Recent sets' },
      { t: 'rows', rows: [row('17 Nov', '32 kg x 9'), row('10 Nov', '32 kg x 8'), row('3 Nov', '30 kg x 10')], top: 4 },
    ],
  }),
  Recovery: () => ({
    title: 'Recovery', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'A description of the last few days, not advice' },
      { t: 'title', text: '4 muscles still recovering', role: 'section', top: 4 },
      { t: 'rows', rows: D.MUSCLES.map((m) => row(m.name, m.state)), top: 8 },
    ],
  }),
  Consistency: () => ({
    title: 'Consistency', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Week 3 of 8' },
      { t: 'segbar', total: 8, done: 2, top: 6 },
      { t: 'stats', items: [{ value: '1 of 4', label: 'Workouts this week', ring: [1, 4] }, { value: '3 of 4', label: 'Weeks on plan', ring: [3, 4] }], top: 16 },
      { t: 'section', title: 'Training days' },
      { t: 'rows', rows: [row('Last 4 weeks', '14 of 16 workouts'), row('Last 12 weeks', '41 of 48 workouts')], top: 4 },
    ],
  }),
  Recaps: () => ({
    title: 'Recaps', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Monthly' },
      { t: 'rows', rows: [row('October recap', '16 workouts · 2 personal bests', 'RecapStory'), row('September recap', '14 workouts · 3 personal bests')], top: 4 },
    ],
  }),
  RecapStory: () => ({
    title: 'October', back: 'Recaps', tab: 'Progress',
    blocks: [
      { t: 'steps', total: 5, done: 2 },
      { t: 'title', text: '16 workouts', role: 'big', top: 18 },
      { t: 'sub', text: 'Your most consistent month of the year.' },
      { t: 'primary', label: 'Next' },
    ],
  }),
  YearOfLifts: () => ({
    title: 'Year of lifts', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'After 365 days of training' },
      { t: 'stats', items: [{ value: '187', label: 'Workouts' }, { value: '212 t', label: 'Total weight lifted' }], top: 8 },
      { t: 'section', title: 'Top lifts' },
      { t: 'rows', rows: D.LIFTS.slice(0, 3).map((l) => row(l.name, l.best)), top: 4 },
      { t: 'primary', label: 'Share', top: 18 },
    ],
  }),
  Snapshots: () => ({
    title: 'Snapshots', back: 'Your data', tab: 'Progress',
    blocks: [
      { t: 'sub', text: 'Automatic safety copies of your data on this phone.' },
      { t: 'rows', rows: [row('Today, 06:02', '312 workouts, 41 weigh-ins'), row('Yesterday, 06:01', '311 workouts, 41 weigh-ins')], top: 8 },
    ],
  }),
  SnapshotsConfirm: () => ({
    title: 'Snapshots', back: 'Your data', tab: 'Progress',
    dialog: { title: 'Restore this snapshot?', text: 'Your data on this phone is replaced by the snapshot from yesterday, 06:01. Anything logged since is lost.', actions: [{ label: 'Keep my data' }, { label: 'Restore snapshot', primary: true }] },
    blocks: [{ t: 'rows', rows: [row('Today, 06:02', '312 workouts, 41 weigh-ins'), row('Yesterday, 06:01', '311 workouts, 41 weigh-ins')], top: 8 }],
  }),
  WeeklyStory: () => ({
    title: 'Your week', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Week 3 of 8' },
      { t: 'rows', rows: [row('Train', '1 of 4 workouts, 20 sets'), row('Eat', '3,802 kcal remaining today'), row('Weigh', '5 of 7 weigh-ins'), row('Coaching', 'Training block on track')], top: 4 },
    ],
  }),
};

// ── Before the main app (G, S): today's order and gates, layout only ──────
const ONBOARDING = [
  ['Account', [{ label: 'First name', value: 'Sam' }, { label: 'Date of birth', value: '14 March 1991' }]],
  ['Baseline', [{ label: 'Biological sex', value: 'Choose', hint: 'Required. There is no default.' }, { label: 'Height', value: '180 cm' }, { label: 'Weight', value: '92.5 kg' }]],
  ['Body composition', [{ label: 'Body fat', value: 'Optional' }, { label: 'Lean mass', value: 'Optional' }]],
  ['Training week', [{ label: 'Days per week', value: '4' }, { label: 'Session length', value: '60 min' }]],
  ['Your gym', [{ label: 'Gym', value: 'Full gym' }, { label: 'Equipment', value: 'Barbells, dumbbells, cables, machines' }]],
  ['Injuries & limitations', [{ label: 'Anything limiting your training?', value: 'No' }]],
  ['Training focus', [{ label: 'Goal', value: 'Lean gain' }, { label: 'Focus muscles', value: 'Chest, shoulders' }]],
  ['Check-in rhythm', [{ label: 'Weekly check-in day', value: 'Sunday' }, { label: 'Reminders', value: 'On' }]],
];

ONBOARDING.forEach(([name, fields], i) => {
  SCREENS[`Onboarding${i + 1}`] = () => ({
    title: name, back: i === 0 ? false : 'Back',
    blocks: [
      { t: 'steps', total: 8, done: i + 1 },
      { t: 'fields', rows: fields, top: 14 },
      { t: 'primary', label: i === 7 ? 'Finish setup' : 'Continue', top: 18, disabled: i === 1 },
      i === 1 ? { t: 'note', title: 'Biological sex', text: 'Choose your biological sex.' } : null,
    ],
  });
});

Object.assign(SCREENS, {
  Welcome: () => ({
    title: 'Volyume',
    blocks: [
      { t: 'title', text: 'Volyume', role: 'subject', top: 40 },
      { t: 'body', text: 'Completely free · No ads', tone: 'muted' },
      { t: 'body', text: 'Your progress photos and workout videos stay on this phone.', tone: 'muted' },
      { t: 'body', text: "Your coach isn't an AI chatbot. It follows fixed rules.", tone: 'muted' },
      { t: 'primary', label: 'Get started', top: 28 },
    ],
  }),
  Login: () => ({
    title: 'Sign in', back: 'Back',
    blocks: [
      { t: 'primary', label: 'Continue with Apple' },
      { t: 'secondary', label: 'Continue with Google' },
      { t: 'detail', text: 'or with email', top: 14 },
      { t: 'fields', rows: [{ label: 'Email', value: 'sam@example.com' }, { label: 'Password', value: '••••••••' }] },
      { t: 'secondary', label: 'Sign in with email' },
      { t: 'detail', text: 'There is no guest mode. Everything you log belongs to your account.', top: 14 },
    ],
  }),
  Article9Consent: () => ({
    title: 'Health and nutrition data consent',
    blocks: [
      { t: 'body', text: 'Volyume uses your health and food logs to help guide training, nutrition, and recovery. Under UK and EU data law, we need your explicit consent to use this data.' },
      { t: 'title', text: 'What Volyume looks at:', role: 'label', top: 14 },
      { t: 'bullets', items: ['Your weight and how it changes over time', 'Everything you log to your food diary', 'Your weekly check-ins, including energy, recovery, and how you feel', 'The screening questions you answer about eating habits'] },
      { t: 'title', text: 'What we never do with it:', role: 'label', top: 14 },
      { t: 'bullets', items: ['Never sell it', 'Never share it with advertisers'] },
      { t: 'switches', rows: [{ label: 'I agree to Volyume using my health and nutrition data to coach me.', on: false }], top: 16 },
      { t: 'detail', text: 'You can withdraw this consent at any time in Settings > Privacy and legal.' },
      { t: 'primary', label: 'Continue', disabled: true, top: 16 },
      { t: 'action', label: 'Read the full privacy policy', icon: null },
      { t: 'action', label: 'What if I do not agree?', icon: null },
    ],
  }),
  StartChoice: () => ({
    title: 'How would you like to start?',
    blocks: [
      { t: 'choices', options: [
        { label: 'Set up coaching (Recommended)', detail: 'A plan built from your goal, schedule and equipment, adjusted each week from your real progress.', on: true },
        { label: 'Pick a ready-made plan', detail: 'Start logging straight away. You can set up coaching any time from the Coach tab.' },
        { label: 'Build my own', detail: 'Make your own plan and start logging. You can set up coaching any time from the Coach tab.' },
      ] },
      { t: 'primary', label: 'Continue', top: 18 },
    ],
  }),
  ProSetupComplete: () => ({
    title: 'Setup complete',
    blocks: [
      { t: 'eyebrow', text: 'Targets saved' },
      { t: 'section', title: 'Why this plan, for you', top: 10 },
      { t: 'body', text: 'Sample rationale: four days a week to match the days you chose, with chest and shoulders given extra sets.', tone: 'muted' },
      { t: 'action', label: 'How Precision Coaching works', icon: null },
      { t: 'primary', label: 'Start training', icon: 'play', top: 22 },
    ],
  }),
  ChallengeJoin: () => ({
    title: 'Gym challenge', back: 'Not now',
    blocks: [
      { t: 'section', title: 'How you score', top: 0 },
      { t: 'body', text: 'Sample: the terms are read from the challenge itself.', tone: 'muted' },
      { t: 'action', label: 'Read the full terms', icon: null },
      { t: 'section', title: 'How you appear on the board' },
      { t: 'choices', options: [{ label: 'My handle', on: true }, { label: 'My name' }] },
      { t: 'switches', rows: [{ label: 'I am 18 or over', on: false }] },
      { t: 'primary', label: 'Join the challenge', disabled: true },
    ],
  }),
});

export default SCREENS;
