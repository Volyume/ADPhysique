/**
 * 2a sample data (LOC-766), now a thin reader of the one sample world
 * (`../sampleWorld.js`, LOC-768 item 1): no figure or date is typed here any more.
 * The strings in CODE below are the app's own words, copied from the files
 * named beside them; the one sample person, date and every figure come from
 * the world. Nothing here is a target, floor or coaching verdict: those come
 * from the app's own code when the screens are built for real.
 */
import { formatCount } from '../kit/format';
import * as W from '../sampleWorld';

export const UNITS = W.UNITS;
export const load = W.load;

export const DATE = W.DATE;

export const PROGRAMME = W.PROGRAMME;
export const PROGRAMME_LONG_A = W.PROGRAMME_LONG_A;
export const PROGRAMME_LONG_B = W.PROGRAMME_LONG_B;
export const PROGRAMMES = W.PROGRAMMES;

export const WORKOUT_NEXT = W.WORKOUT_NEXT;
export const WORKOUT_LAST = W.WORKOUT_LAST;
export const WORKOUT_LONG_A = W.WORKOUT_LONG_A;
export const WORKOUT_LONG_B = W.WORKOUT_LONG_B;
export const WORKOUTS_LONG = W.WORKOUTS_LONG;

export const WEEK = W.WEEK;

export const EXERCISES = W.EXERCISES.map((e) => ({ name: e.name, sets: e.sets, target: e.target, last: e.lastText, best: e.bestText }));

export const PLAN_DAYS = W.PLAN_DAYS;
export const MUSCLES = W.MUSCLES;
export const BODY = W.BODY;
export const LIFTS = W.LIFTS.map((l) => ({ name: l.name, best: l.bestText, trend: l.trend }));
export const LIFTS_IMPROVED = W.LIFTS_IMPROVED.map((l) => ({ name: l.name, best: l.bestText, trend: l.trend }));

/** Strings the code produces (copied, not paraphrased). Path in each comment. */
export const CODE = {
  // src/lib/home/todayLineArbiter.js
  blockFinished: 'Block finished. Choose what comes next.',
  planUpdate: 'Your plan can be updated. It needs a choice from you.',
  coachDecisionKcal: (kcal) => `Calories adjusted to ${formatCount(kcal)} kcal. See why.`,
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
  // src/screens/BodyMetricsScreen.js:925-950 (calm mode, once per session) and src/lib/wellbeing.js:19
  gentlePause: 'You asked for a calmer experience. Body measurements can be a sensitive space. Open it only if it feels right for you today.',
  helpline: "If you're struggling, Beat Eating Disorders UK: 0808 801 0677 (free, confidential).",
  // src/components/HomeChangeWorkoutSheet.js
  sheet: [
    { label: 'View workout', detail: 'Review the exercises before you start.' },
    { label: 'Blank workout', detail: 'Log freely without changing your plan.' },
    { label: 'Skip this workout', detail: 'Just this once, not the whole plan.' },
  ],
};
