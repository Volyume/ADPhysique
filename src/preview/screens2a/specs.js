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
import { T, RowLink, formatCount, formatSet, joinSep } from '../kit';
import * as W from '../sampleWorld';
import { LineChart } from './ProgressScreens';

const L = D.load;

/** The challenge's scoring table (lib/challenges/copy.js CORE_SCORING and COACHING_SCORING, joinScoring's note). */
const SCORING = {
  core: [{ label: 'Train to your plan', points: 40 }, { label: 'Hit your week', points: 15 }, { label: 'Get stronger', points: 15 }, { label: 'Be part of it', points: 10 }],
  coaching: [{ label: 'Weekly check-in', points: 10 }, { label: 'Food logging', points: 6 }, { label: 'Weekly weigh-in', points: 4 }],
  note: 'Coaching adds up to 20 more points. Without it you can still reach 80.',
};
function ScoringRows({ rows }) {
  return rows.map((r, i) => <RowLink key={r.label} first={i === 0} chevron={false} label={r.label} trailing={<T role="value">{r.points}</T>} accessibilityLabel={`${r.label}, ${r.points} points`} />);
}
const row = (label, detail, to, extra) => ({ label, detail, to, ...extra });

/**
 * "Why this plan, for you" lines in the shape of the real output (ProSetupCompleteScreen.js:424-437): a short
 * bullet each, in the order the screen reads them (schedule, goal, focus). Every figure is the persona's own.
 */
const WHY_THIS_PLAN = [
  `${W.WEEK.perWeek} training days a week, to match the days you chose.`,
  'A lean gain goal, so training volume builds through the block.',
  'Extra sets for chest and shoulders, the muscles you chose to focus on.',
];

const SCREENS = {
  // ── Train ────────────────────────────────────────────────────────────────
  PlanDetail: () => ({
    title: 'Plan', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Active programme' },
      { t: 'subject', text: D.PROGRAMME, lines: 8 },
      { t: 'sub', text: joinSep(W.WEEK_LABEL, `${D.WEEK.perWeek} workouts per week`) },
      { t: 'segbar', total: W.WEEK.of, done: W.WEEK.n - 1, top: 10 },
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
      { t: 'sub', text: joinSep(`${W.EXERCISE_COUNT} exercises`, 'about 50 min') },
      { t: 'rows', rows: D.EXERCISES.map((e) => row(e.name, `${e.sets} sets · ${e.target} reps`, undefined, { action: 'Swap', actionIcon: null })) },
      { t: 'primary', label: 'Start workout', icon: 'play', to: 'ActiveWorkout' },
      { t: 'secondary', label: 'Edit workout', to: 'RoutineEditor' },
    ],
  }),
  RoutineSwap: () => ({
    title: D.WORKOUT_NEXT, back: 'Plan', tab: 'Train',
    sheet: { title: 'Swap Machine chest press', rows: [row('Just this session', 'Your plan stays as it is.'), row('From now on', 'Writes the change into your plan.')] },
    blocks: [
      { t: 'sub', text: joinSep(`${W.EXERCISE_COUNT} exercises`, 'about 50 min') },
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
      { t: 'title', text: W.INCLINE.bestText, role: 'big' },
      { t: 'sub', text: `Estimated one-rep max ${L(W.INCLINE.oneRepMax)}` },
      { t: 'stats', items: [{ value: W.INCLINE.bestText, label: 'Best set' }, { value: String(W.INCLINE.timesLogged), label: 'Times logged' }] },
      { t: 'section', title: 'History', link: 'Progress', to: 'ExerciseProgress' },
      { t: 'rows', rows: W.INCLINE_HISTORY.map((h) => row(h.label, h.detail)) },
      { t: 'primary', label: 'Add to a workout' },
    ],
  }),
  ManualBuilder: () => ({
    title: 'Create your own', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'fields', rows: [{ label: 'Plan name', value: 'Upper Lower, my own' }, { label: 'Workouts per week', value: String(W.WEEK.perWeek) }] },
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
      { t: 'rows', rows: [row(D.PROGRAMME, 'Active'), row(D.PROGRAMME_LONG_A, 'Previous'), row(D.PROGRAMME_LONG_B, 'Previous')], top: 4 },
    ],
    long: true,
  }),
  PlanUpdate: () => ({
    title: 'Adjust training plan', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'sub', text: 'Rebuild your plan from your goal, days, equipment and focus.' },
      { t: 'fields', rows: [{ label: 'Goal', value: W.GOAL }, { label: 'Days per week', value: String(W.WEEK.perWeek) }, { label: 'Equipment', value: 'Full gym' }, { label: 'Focus muscles', value: 'Chest, shoulders' }] },
      { t: 'secondary', label: 'Preview changes' },
      { t: 'primary', label: 'Update plan' },
    ],
  }),
  PlanUpdateDry: () => ({
    title: 'Adjust training plan', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Preview, nothing changed yet' },
      { t: 'title', text: 'What would change', top: 2 },
      { t: 'rows', rows: [row('Days per week', `Stays at ${W.WEEK.perWeek}`), row(W.WORKOUT_NEXT, `${W.EXERCISE_COUNT} exercises, 1 swapped`), row('Legs A', 'No change')] },
      { t: 'note', title: 'Shortfall', text: 'One session cannot reach the target sets with your equipment, so it runs with fewer.' },
      { t: 'primary', label: 'Apply this plan' },
      { t: 'secondary', label: 'Not now' },
    ],
  }),
  MesocycleBuilder: () => ({
    title: 'Training blocks', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: 'Current block' },
      { t: 'subject', text: D.PROGRAMME, lines: 3, role: 'section' },
      { t: 'sub', text: W.WEEK_LABEL },
      { t: 'segbar', total: W.WEEK.of, done: W.WEEK.n - 1, top: 10 },
      { t: 'section', title: 'Past blocks' },
      { t: 'rows', rows: W.BLOCKS.map((b) => row(b.title, b.detail, 'BlockReflection')), top: 4 },
      { t: 'primary', label: 'Start next block', top: 18 },
    ],
  }),
  BlockReflection: () => ({
    title: 'Block review', back: 'Training blocks', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: W.BLOCKS[0].title },
      { t: 'stats', items: [{ value: `${W.BLOCKS[0].workouts[0]} of ${W.BLOCKS[0].workouts[1]}`, label: 'Workouts done' }, { value: '+12%', label: 'Total weight lifted' }] },
      { t: 'section', title: 'What got stronger' },
      { t: 'rows', rows: D.LIFTS.slice(0, 3).map((l) => row(l.name, l.trend)), top: 4 },
      { t: 'primary', label: 'Choose next block' },
    ],
  }),
  VolumeHeatmap: () => ({
    title: 'Volume', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'range', options: ['This week', '2 weeks', '4 weeks'], value: 'This week', top: 2 },
      // The window note the live screen prints for "This week" (VolumeHeatmapScreen.js:628-629).
      { t: 'detail', text: 'Sets logged since Monday', top: 0 },
      // The one legend for the figure, then the rows under their band headings with counts (item 54).
      { t: 'volumeLegend', top: 12 },
      { t: 'volumeGroups', groups: W.VOLUME_GROUPS, top: 14 },
      // The note under the list (VolumeHeatmapScreen.js:803-805).
      { t: 'detail', text: 'A muscle you picked as a focus in your plan is read against the higher range.', top: 4 },
    ],
  }),
  WorkoutHistory: () => ({
    title: 'All sessions', back: 'Train', tab: 'Train',
    blocks: [
      { t: 'eyebrow', text: W.THIS_MONTH },
      { t: 'rows', rows: W.WORKOUTS.map((w, i) => row(w.name, W.workoutDetail(w), i === 0 ? 'WorkoutSummary' : undefined)), top: 4 },
    ],
  }),
  WorkoutHistoryClip: () => ({
    title: 'Back Width A', back: 'All sessions', tab: 'Train',
    dialog: { title: 'Delete this clip?', text: 'The video is removed from this phone. The set stays in your log.', actions: [{ label: 'Keep clip' }, { label: 'Delete clip', primary: true }] },
    blocks: [
      { t: 'rows', rows: [row(W.LIFTS[2].name, W.LIFTS[2].bestText, undefined, { action: 'Clip', actionIcon: 'camera' }), row(W.LIFTS[3].name, W.LIFTS[3].bestText)] },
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
    title: 'Share', back: 'Workout summary', tab: 'Today',
    blocks: [
      { t: 'panel', rows: [{ label: W.JOURNEY.name, detail: W.JOURNEY.detail, icon: 'train' }] },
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
      { t: 'rows', rows: [row(W.LIMITATION.area, joinSep('Temporary', `until ${W.LIMITATION_UNTIL}`), 'HowYouTrainAdd'), row('Lower back', 'Part of my normal setup')], top: 4 },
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
      { t: 'fields', rows: [{ label: 'Session length', value: `${W.SESSION_MINUTES} min` }, { label: 'Default rest timer', value: '2 min' }] },
      { t: 'switches', rows: [{ label: 'Auto-start rest timer', on: true }, { label: 'Open the rest view after a set', on: false }, { label: 'Rest finished alert', on: true }, { label: 'Rest timer sounds', on: true }] },
    ],
  }),
  // ── Workout summary (completion) ─────────────────────────────────────────
  // The journey's last two steps read the workout the logger just ticked (W.JOURNEY): its time, its
  // sets, its one exercise and its load. The workout began on Today, so Today stays the tab and the
  // way back. "Done" is the one filled button; sharing and posting are quieter.
  WorkoutSummary: () => ({
    title: 'Workout complete', back: 'Today', tab: 'Today',
    blocks: [
      { t: 'eyebrow', text: W.JOURNEY.name },
      { t: 'title', text: 'Nice work', role: 'subject' },
      { t: 'stats', items: [{ value: `${W.JOURNEY.min} min`, label: 'Time' }, { value: String(W.JOURNEY.setCount), label: 'Sets' }], top: 14 },
      { t: 'stats', items: [{ value: `${formatCount(W.JOURNEY.loadKg)} kg`, label: 'Total weight lifted' }, { value: String(W.JOURNEY.exerciseCount), label: 'Exercises' }], top: 14 },
      { t: 'section', title: 'Personal bests' },
      { t: 'rows', rows: [row(W.JOURNEY.exercise, `New best: ${W.JOURNEY.best.text}`, 'ExerciseProgress')], top: 4 },
      { t: 'primary', label: 'Done', top: 18, to: 'Today' },
      { t: 'secondary', label: 'Share workout', to: 'ShareCard' },
      { t: 'action', label: 'Post to Community', icon: null },
    ],
  }),
  // ── Progress ─────────────────────────────────────────────────────────────
  LiftProgress: () => ({
    title: 'Lifts', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Exercises where your best set improved in the last 30 days' },
      { t: 'title', text: W.STRENGTH_TEXT, role: 'big', top: 4 },
      { t: 'section', title: 'Getting stronger' },
      { t: 'rows', rows: D.LIFTS_IMPROVED.map((l) => row(l.name, `${l.best} · ${l.trend}`, 'ExerciseProgress')), top: 4 },
    ],
  }),
  ExerciseProgress: () => ({
    title: 'Incline dumbbell press', back: 'Lifts', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Strength level' },
      { t: 'title', text: 'Intermediate', role: 'section' },
      { t: 'stats', items: [{ value: W.INCLINE.bestText, label: 'Best set' }, { value: L(W.INCLINE.oneRepMax), label: 'Estimated one-rep max' }] },
      { t: 'section', title: 'Estimated one-rep max' },
      { t: 'range', options: ['4 weeks', '12 weeks', '6 months', 'All'], value: '4 weeks', top: 10 },
      { t: 'custom', node: <LineChart xLabels={[`${W.INCLINE.e1rmSeries.length} sessions ago`, 'Latest']} /> },
      { t: 'section', title: 'Recent sets' },
      { t: 'rows', rows: W.INCLINE_HISTORY.map((h) => row(h.label, formatSet(h.sets[0][0], h.sets[0][1]))), top: 4 },
    ],
  }),
  Recovery: () => ({
    title: 'Recovery', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'A description of the last few days, not advice' },
      { t: 'title', text: `${W.STILL_RECOVERING} muscles still recovering`, role: 'section', top: 4 },
      { t: 'rows', rows: D.MUSCLES.map((m) => row(m.name, m.state)), top: 8 },
    ],
  }),
  Consistency: () => ({
    title: 'Consistency', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: W.WEEK_LABEL },
      { t: 'segbar', total: W.WEEK.of, done: W.WEEK.n - 1, top: 6 },
      { t: 'stats', items: [{ value: `${W.THIS_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek}`, label: 'Workouts this week', ring: [W.THIS_WEEK_TRAINING.sessions, W.WEEK.perWeek] }, { value: `${W.CONSISTENCY.weeksOnPlan[0]} of ${W.CONSISTENCY.weeksOnPlan[1]}`, label: 'Weeks on plan', ring: W.CONSISTENCY.weeksOnPlan }], top: 16 },
      { t: 'section', title: 'Training days' },
      { t: 'rows', rows: [row('Last 4 weeks', `${W.CONSISTENCY.fourWeeks[0]} of ${W.CONSISTENCY.fourWeeks[1]} workouts`), row('Last 12 weeks', `${W.CONSISTENCY.twelveWeeks[0]} of ${W.CONSISTENCY.twelveWeeks[1]} workouts`)], top: 4 },
    ],
  }),
  Recaps: () => ({
    title: 'Recaps', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: 'Monthly' },
      { t: 'rows', rows: W.RECAPS.map((r, i) => row(`${r.month} recap`, joinSep(`${r.workouts} workouts`, `${r.pbs} personal bests`), i === 0 ? 'RecapStory' : undefined)), top: 4 },
    ],
  }),
  RecapStory: () => ({
    title: W.RECAPS[0].month, back: 'Recaps', tab: 'Progress',
    blocks: [
      { t: 'steps', total: 5, done: 2 },
      { t: 'title', text: `${W.RECAPS[0].workouts} workouts`, role: 'big', top: 18 },
      { t: 'sub', text: 'Your most consistent month of the year.' },
      { t: 'primary', label: 'Next' },
    ],
  }),
  YearOfLifts: () => ({
    title: 'Year of lifts', back: 'Progress', tab: 'Progress',
    blocks: [
      { t: 'eyebrow', text: `After ${W.CONSISTENCY.daysTraining} days of training` },
      { t: 'stats', items: [{ value: String(W.YEAR_OF_LIFTS.workouts), label: 'Workouts' }, { value: `${W.YEAR_OF_LIFTS.tonnes} t`, label: 'Total weight lifted' }], top: 8 },
      { t: 'section', title: 'Top lifts' },
      { t: 'rows', rows: D.LIFTS.slice(0, 3).map((l) => row(l.name, l.best)), top: 4 },
      { t: 'primary', label: 'Share', top: 18 },
    ],
  }),
  Snapshots: () => ({
    title: 'Snapshots', back: 'Your data', tab: 'Progress',
    blocks: [
      { t: 'sub', text: 'Automatic safety copies of your data on this phone.' },
      { t: 'rows', rows: [row('Today, 06:02', `${W.SNAPSHOTS.workouts} workouts, ${W.SNAPSHOTS.weighIns} weigh-ins`), row('Yesterday, 06:01', `${W.SNAPSHOTS.workouts - 1} workouts, ${W.SNAPSHOTS.weighIns} weigh-ins`)], top: 8 },
    ],
  }),
  SnapshotsConfirm: () => ({
    title: 'Snapshots', back: 'Your data', tab: 'Progress',
    dialog: { title: 'Restore this snapshot?', text: 'Your data on this phone is replaced by the snapshot from yesterday, 06:01. Anything logged since is lost.', actions: [{ label: 'Keep my data' }, { label: 'Restore snapshot', primary: true }] },
    blocks: [{ t: 'rows', rows: [row('Today, 06:02', `${W.SNAPSHOTS.workouts} workouts, ${W.SNAPSHOTS.weighIns} weigh-ins`), row('Yesterday, 06:01', `${W.SNAPSHOTS.workouts - 1} workouts, ${W.SNAPSHOTS.weighIns} weigh-ins`)], top: 8 }],
  }),
};

// ── Before the main app (G, S): today's order and gates, layout only ──────
const ONBOARDING = [
  ['Account', [{ label: 'First name', value: W.PERSON.name }, { label: 'Date of birth', value: W.BORN_TEXT }]],
  ['Baseline', [{ label: 'Biological sex', value: 'Choose', hint: 'Required. There is no default.' }, { label: 'Height', value: `${W.PERSON.heightCm} cm` }, { label: 'Weight', value: L(W.TREND_KG) }]],
  ['Body composition', [{ label: 'Body fat', value: 'Optional' }, { label: 'Lean mass', value: 'Optional' }]],
  ['Training week', [{ label: 'Days per week', value: String(W.WEEK.perWeek) }, { label: 'Session length', value: `${W.SESSION_MINUTES} min` }]],
  ['Your gym', [{ label: 'Gym', value: 'Full gym' }, { label: 'Equipment', value: 'Barbells, dumbbells, cables, machines' }]],
  ['Injuries & limitations', [{ label: 'Anything limiting your training?', value: 'No' }]],
  ['Training focus', [{ label: 'Goal', value: W.GOAL }, { label: 'Focus muscles', value: 'Chest, shoulders' }]],
  ['Check-in rhythm', [{ label: 'Weekly check-in day', value: W.CHECKIN.weekday }, { label: 'Reminders', value: 'On' }]],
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
      // WelcomeScreen.js:104-109: the headline and its support line; the name is the wordmark in the header, once.
      { t: 'title', text: 'Everything you need to build your physique.', role: 'subject', top: 40 },
      { t: 'body', text: 'Training, nutrition, progress and coaching, connected in one app.', tone: 'muted' },
      { t: 'gap', h: 18 },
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
      { t: 'fields', rows: [{ label: 'Email', value: `${W.PERSON.name.toLowerCase()}@example.com` }, { label: 'Password', value: '••••••••' }] },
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
      { t: 'bullets', items: WHY_THIS_PLAN, top: 6 },
      { t: 'action', label: 'How Precision Coaching works', icon: null },
      { t: 'primary', label: 'Start training', icon: 'play', top: 22 },
    ],
  }),
  ChallengeJoin: () => ({
    title: 'Gym challenge', back: 'Not now',
    blocks: [
      { t: 'section', title: 'How you score', top: 0 },
      // ChallengeJoinScreen.js:330-343 over lib/challenges/copy.js: the core rows, the coaching rows, then the note.
      { t: 'custom', node: <ScoringRows rows={[...SCORING.core, ...SCORING.coaching.map((r) => ({ ...r, label: `${r.label} (with coaching)` }))]} /> },
      { t: 'detail', text: SCORING.note },
      { t: 'action', label: 'Read the full terms', icon: null },
      { t: 'section', title: 'How you appear on the board' },
      { t: 'choices', options: [{ label: 'My handle', on: true }, { label: 'My name' }] },
      { t: 'switches', rows: [{ label: 'I am 18 or over', on: false }] },
      { t: 'primary', label: 'Join the challenge', disabled: true },
    ],
  }),
});

export default SCREENS;
