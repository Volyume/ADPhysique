/**
 * Sample data for the 2a frames (LOC-766): one invented test person, in kg,
 * on Tuesday 24 November (the date on the approved screens). Figures that the
 * approved screens already show are reused unchanged (Upper Chest & Arms,
 * 7 exercises, Back Width A, 17,192 kg lifted, 3,802 kcal remaining, 9 of 18,
 * leg press 180 kg x 20, 204 lb = 92.5 kg). Every other figure is plain
 * arithmetic on those or a round test value. Nothing here is a real person's
 * data and no figure is a target, floor or coaching verdict: those come from
 * the app's own code when the screens are built for real.
 */
import { formatLoad } from '../kit';

export const UNITS = 'kg';
export const load = (kg) => formatLoad(kg, UNITS);

export const DATE = 'Tue, 24 Nov';

export const PROGRAMME = "Men’s Physique Off Season – Allan";
export const PROGRAMME_LONG_A = "Men’s Physique Off Season, Upper Lower Hypertrophy, High Volume Variant A";
export const PROGRAMME_LONG_B = "Men’s Physique Off Season, Upper Lower Hypertrophy, High Volume Variant B";
export const PROGRAMMES = [PROGRAMME_LONG_A, PROGRAMME_LONG_B];

export const WORKOUT_NEXT = 'Upper Chest & Arms';
export const WORKOUT_LAST = 'Back Width A';
export const WORKOUT_LONG_A = 'Upper Body Strength A, long variant with extra volume for week three';
export const WORKOUT_LONG_B = 'Upper Body Strength B, long variant with extra volume for week three';
export const WORKOUTS_LONG = [WORKOUT_LONG_A, WORKOUT_LONG_B];

export const WEEK = { n: 3, of: 8, perWeek: 4 };

export const EXERCISES = [
  { name: 'Incline dumbbell press', sets: 3, target: '8-10', last: '32 kg x 9', best: '34 kg x 8' },
  { name: 'Machine chest press', sets: 3, target: '10-12', last: '60 kg x 11', best: '65 kg x 10' },
  { name: 'Cable fly', sets: 3, target: '12-15', last: '15 kg x 13', best: '17.5 kg x 12' },
  { name: 'Lateral raise', sets: 4, target: '12-15', last: '10 kg x 14', best: '12 kg x 12' },
  { name: 'Triceps pushdown', sets: 3, target: '10-12', last: '35 kg x 11', best: '40 kg x 10' },
  { name: 'Overhead cable extension', sets: 3, target: '10-12', last: '25 kg x 11', best: '27.5 kg x 10' },
  { name: 'EZ-bar curl', sets: 3, target: '8-10', last: '30 kg x 9', best: '32.5 kg x 8' },
];

export const PLAN_DAYS = [
  { name: WORKOUT_LAST, detail: 'Completed yesterday', done: true },
  { name: WORKOUT_NEXT, detail: 'Next workout · 7 exercises', next: true },
  { name: 'Legs A', detail: '6 exercises' },
  { name: 'Shoulders & Arms B', detail: '7 exercises' },
];

export const MUSCLES = [
  { name: 'Chest', state: 'Recovering', sets: 6 },
  { name: 'Triceps', state: 'Recovering', sets: 6 },
  { name: 'Front delts', state: 'Recovering', sets: 4 },
  { name: 'Biceps', state: 'Recovering', sets: 3 },
  { name: 'Back', state: 'Ready', sets: 12 },
  { name: 'Quads', state: 'Ready', sets: 0 },
  { name: 'Hamstrings', state: 'Ready', sets: 0 },
  { name: 'Calves', state: 'Ready', sets: 0 },
];

export const BODY = { kg: 92.5, last: 92.4, weighIns: '5 of 7' };
export const LIFTS = [
  { name: 'Leg press', best: '180 kg x 20', trend: 'Up 10 kg in 30 days' },
  { name: 'Incline dumbbell press', best: '34 kg x 8', trend: 'Up 2 kg in 30 days' },
  { name: 'Lat pulldown', best: '75 kg x 10', trend: 'Up 5 kg in 30 days' },
  { name: 'Seated row', best: '70 kg x 10', trend: 'Up 5 kg in 30 days' },
  { name: 'EZ-bar curl', best: '32.5 kg x 8', trend: 'Same as 30 days ago' },
];

/** Strings the code produces (copied, not paraphrased). Path in each comment. */
export const CODE = {
  // src/lib/home/todayLineArbiter.js
  blockFinished: 'Block finished. Choose what comes next.',
  planUpdate: 'Your plan can be updated. It needs a choice from you.',
  coachDecisionKcal: (kcal) => `Calories adjusted to ${kcal} kcal. See why.`,
  coachDecision: "This week's coaching decision. See why.",
  checkIn: "Your weekly check-in is ready. It shapes this week's coaching decision.",
  limitationNamed: (subject) => `You thought you would be back to ${subject} by about now. Still need it?`,
  limitationGeneric: 'A change to your limitations is waiting for your decision.',
  recoveryPlanned: 'Recovery week. Training is deliberately lighter. What that means.',
  recoveryFatigue: 'Signs of building fatigue. See why.',
  reEntry: 'Welcome back. A quick question before your next session.',
  planRebuilt: 'Your plan was updated. See what changed.',
  nutritionPhase: (label) => `Your nutrition targets are set for ${label}. Update them to match.`,
  // src/lib/weightTrend.js, src/lib/bodyMetricsPolicy.js
  calmInsight: 'Your weigh-ins are kept in Body metrics, ready when you want them.',
  calmInsightNone: 'Your weigh-ins will be kept in Body metrics, ready when you want them.',
  flagLine: 'Your weigh-ins are kept here.',
  calmLine: 'Your weigh-ins are kept here, ready when you want them.',
  // src/components/HomeChangeWorkoutSheet.js
  sheet: [
    { label: 'View workout', detail: 'Review the exercises before you start.' },
    { label: 'Blank workout', detail: 'Log freely without changing your plan.' },
    { label: 'Skip this workout', detail: 'Just this once, not the whole plan.' },
  ],
};
