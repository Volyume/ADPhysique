/**
 * Sample copy and figures for the Coach lane (LOC-767). Nothing here is
 * computed: each block is the current app's own text for the seeded persona
 * "Alex" (paper-render 412 wide), copied word for word, with its source named.
 * Since LOC-768 round 2 (item 1) every figure and date is read from the one sample
 * world (`../../sampleWorld.js`); only the app's own words are typed here.
 * Safety, engine and privacy copy (floors, gates, Beat UK, consent) is drawn
 * exactly as today's code states it; no number below is new.
 */

import { formatCount, formatGrams, formatSigned, joinSep } from '../../kit/format';
import * as W from '../../sampleWorld';

// YouScreen.js (Coach home). The status block is the approved design's own copy
// (Approved-Coach.png, volyume_tabs_reviewed.html): the current Coach tab has no
// status line. "Due in 5 days" is the approved panel line.
export const STATUS = {
  eyebrow: 'Current training status',
  title: 'Training on track',
  sub: joinSep('Latest weekly review', W.LAST_REVIEW_TEXT),
  action: 'View coaching review',
};
export const CHECKIN_DEFAULT_DETAIL = W.CHECKIN.dueIn;

// YouScreen.js: card titles of buildPendingCoachCopy and the constants above it.
export const CHECKIN_OPEN_TITLE = 'Check-in is open';
export const FIRST_CHECKIN_NO_WEIGHT_TITLE = 'First check-in starts after your first morning weight';
export const THIS_WEEK_DECISION_TITLE = "This week's decision · See why";
export const ESTABLISHED_CHECKIN_TITLE = 'Answer a few questions so your coach knows how your week went.';
// The open check-in is said once, in the Weekly check-in row (CHECKIN_OPEN_TITLE); the amber banner that
// repeated it above is not drawn (LOC-768 round 2, item 28).

// YouScreen.js, "Your week" and "Past decisions" rows.
export const YOUR_WEEK_SUB = "Your training, eating, weigh-ins and your coach's decision, in one place.";

// Progress is its own tab (LOC-768 round 2, item 26), so Coach links to it and repeats none of its figures.
// The row's line names only what the Progress tab holds under each state: components/coach/CoachProgress.js
// withholds the Body figure under calm mode AND an open ED flag (pillars.js, `pillarFigure`) and hides the
// Progress photos row under both (`useVisualPillar`, fail closed), so those two words are left out there.
export const PROGRESS_LINK = {
  label: 'Progress',
  open: 'Training, body, photos and recovery',
  quiet: 'Training and recovery',
};

// YouScreen.js: setup rows and safety rows.
export const GOAL_SUB = joinSep(W.GOAL, `${W.WEEK.perWeek} days a week`);
export const TARGETS_SUB = 'Your daily calories, protein, carbs and fat, and why they are set where they are.';
export const GOAL_LOCK_SUB = 'Set the conservative limit for cutting goals.';
export const WELLBEING_SUB = 'Update the questions behind your safety checks.';
// LOC-754 suggestions S7 (the injuries line, shown only if one is recorded) and S8 (neutral profile line).
export const INJURIES_SUB = '1 limitation applied';
export const PROFILE_SUB = 'Account, settings and privacy';

// coachingSetup.js COACHING_SETUP_COPY.
export const SETUP_COPY = {
  title: 'Set up coaching',
  body: 'Set up coaching to get weekly adjustments and nutrition targets. Your current plan stays in place unless you choose otherwise.',
  action: 'Set up coaching',
  notNow: 'Not now',
};

// WeeklyCheckInScreen.js and its render (the quick check-in).
export const CHECKIN = {
  week: W.LAST_WEEK_TEXT,
  scanTitle: 'Add a progress scan first?',
  scanBody: 'A recent scan gives this check-in extra information from your photos. It is optional and skipping it changes nothing.',
  heading: 'Quick check-in',
  sub: 'Volyume has filled in your week from what you have logged. Confirm energy and recovery, then submit.',
  summary: [
    ['Training', 'a lighter week than planned or last week'],
    ['Weight', joinSep(`${W.CHECKIN_FORM.weighDays} days logged`, `trend ${W.TREND_TEXT}`)],
  ],
  // WeeklyCheckInScreen.js:1580 (`withholdWeight`, safetyState.js withholdsWeightFigures): under an open ED flag, a
  // failed read or the unknown state the trend weight is dropped; calm mode alone keeps it.
  weightRowWithheld: ['Weight', `${W.CHECKIN_FORM.weighDays} days logged`],
  provenance: `From your logged sessions: ${W.CHECKIN_FORM.sessions} of ${W.CHECKIN_FORM.planned}, from your diary: ${W.CHECKIN_FORM.diaryDays} of 7 days logged`,
  energyLabel: 'Energy and motivation this week',
  energy: [[1, 'Low'], [2, 'Below normal'], [3, 'Normal'], [4, 'Good'], [5, 'High']],
  sorenessLabel: 'Overall muscle soreness this week',
  soreness: [[1, 'None'], [2, 'Mild'], [3, 'Moderate'], [4, 'High'], [5, 'Very high']],
  eatLabel: 'Did you mostly eat to your target this week?',
  eatHint: `Your diary has ${W.CHECKIN_FORM.diaryDays} of the last 7 days, which is too few to judge your week. Your answer is what your coach reads.`,
  eat: [['yes', 'Yes'], ['no', 'No'], ['untracked', "Didn't track"]],
  cta: "See this week's coaching",
  hintScales: 'Rate your energy and soreness to continue.',
  hintEat: 'Answer the question about your eating to continue.',
  // The permission prompt that can follow the submit (appAlert, WeeklyCheckInScreen.js).
  dialogTitle: 'Daily weight reminders',
  dialogBody: 'Logging your weight each morning makes your coaching more accurate. A 7-day trend is much more reliable than a single reading. Enable a daily nudge?',
  dialogNo: 'Not now',
  dialogYes: 'Yes please',
};

// CoachOutputScreen.js render (CoachOutputScreen).
export const DECISION = {
  tip: 'Your coach learns most from consistency. The more sessions you log, the better it understands how your body responds, and the more precisely it can adjust your plan.',
  // weeklyCoach.js:1176 `weekLabel`: "Week N · <phase label>", then the week's range (CoachOutputScreen.js:2960). The phase is the
  // persona's goal. The code draws weeklyCoach.js:433 `mild_bulk` as "Lean bulk"; the sample world gives the goal one name, the
  // live onboarding's own label (coachingGoals.js:234 `Build muscle (lean gain)`), so the decision uses it (LOC-768 round 3, item 47).
  week: joinSep(`Week ${W.WEEK.n}`, W.GOAL, W.LAST_WEEK_TEXT),
  trainingTitle: 'Training next week',
  change: 'Add 1 set to each muscle group',
  changeWhy: 'Your recovery is solid, so there is room for a small step up in volume.',
  planned: "These are next week's planned sets. Each session can still adjust them on the day.",
  summary: 'Recovery is good and your lifts are going up, so there is a bit more work in the plan this week.',
  applyNote: `A change starts from the moment you tap Apply. Your coach looks at this again at your ${W.CHECKIN.weekday} check-in.`,
  confidence: `Confidence: high. Based on ${W.WEIGH_INS_LAST_WEEK} morning weigh-ins and your check-in.`,
  why: 'How this decision was made',
  nutritionTitle: 'Nutrition',
  nutritionChange: 'Calorie target stays the same',
  nutritionWhy: 'Nothing in your week calls for a change to your calories.',
  weekRows: [
    ['Sessions', `${W.LAST_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek}`],
    ['Main lifts', 'Moving up'],
    ['PRs', String(W.PBS_LAST_WEEK)],
    ['Coaching trend', `${W.signedKg(W.TREND_PER_WEEK)} a week`],
    ['Food logged', `${W.DAYS_LOGGED_OF_7} of 7 days`],
    ['Energy', 'Good'],
    ['Soreness', 'Mild'],
    ['Sleep', '7.5 h a night'],
  ],
  nextTitle: `See you ${W.CHECKIN.weekday}.`,
  nextBody: 'Get your sessions in, and the check-in will show how they went.',
  ahead: [
    ["Plan next week's meals", "Built to next week's targets, with a shopping list.", 'MealPlan'],
    ['Create share image', 'This week, as an image to share.', 'ShareCard'],
    ['Coaching history', "Every week's decision and what stayed the same.", 'CoachHeldHistory'],
  ],
  done: 'Done',
  disclaimer: 'Volyume provides estimates and guidance, not medical advice. Consult a qualified professional before making significant changes to your diet or training.',
};

// CoachReviewScreen.js render (the weekly review).
export const REVIEW = {
  // One name for the screen and the button that opens it (LOC-768 round 2, item 30): the approved Coach button is "View coaching review".
  title: 'Coaching review',
  date: W.LAST_WEEK_TEXT,
  stats: [[String(W.LAST_WEEK_TRAINING.sessions), 'sessions'], [String(W.LAST_WEEK_TRAINING.sets), 'total sets'], [W.MOST_TRAINED_LAST_WEEK, 'most trained']],
  statsTitle: 'Sessions this week',
  volumeTitle: 'Volume this week',
  volumeSub: 'How much training each muscle group received, and whether it falls within a helpful range for growth.',
  // Sets per muscle last week, most first (sums over the sessions in the sample world). The verdict words are the app's two used here.
  muscles: W.LAST_WEEK_MUSCLES.map(([name, sets], i) => [name, sets, i === 0 ? 'Holds size, some growth' : 'Holds your size']),
  wellTitle: 'What went well',
  wins: W.EXERCISES.filter((e) => ['Machine chest press', 'Lateral raise', 'Triceps pushdown'].includes(e.name)).map((e) => joinSep(e.name, 'heavier weight this week')),
  // CoachReviewScreen.js:488 writes this under every item; it is the same sentence each time, so it is shown once, under the heading (item 31).
  winSub: 'Consistent small improvements are the foundation of long-term progress.',
  stoodTitle: 'What stood out',
  stood: 'Nothing to flag this week, your training is looking nicely balanced.',
};

// WeeklyStoryScreen.js render.
export const STORY = {
  title: 'Your week',
  intro: `The week of ${W.LAST_WEEK_TEXT}, in one place.`,
  chapters: [
    ['Training', `You trained ${W.LAST_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek} planned sessions this week. You set ${W.PBS_LAST_WEEK} new PRs.`],
    ['Eating', `You logged food on ${W.DAYS_LOGGED_OF_7} of the last 7 days, averaging ${formatCount(W.LOGGED_AVERAGE)} kcal a day. That is not enough days to compare against your target yet.`],
    ['Weighing in', `${W.signedKg(W.TREND_WEEK_CHANGE)} this week, on target for your goal.`],
    ["This week's decision", 'From your last coaching decision: Recovery is good and your lifts are going up, so there is a bit more work in the plan this week.'],
  ],
};

// CoachHeldHistoryScreen.js render.
export const HELD = {
  title: 'Coaching history',
  intro: 'Every weekly coaching decision, what changed, what stayed the same, and why.',
  week: W.LAST_WEEK_OF,
  label: 'More work added this week',
  detail: 'Your recovery is solid, so there is room for a small step up in volume.',
  footer: '1 decision across 1 week',
};

// ProGoalSetupScreen.js render. The body weight is written in kg, the unit the
// other Coach screens use for this person (the render prints stones here).
export const GOAL = {
  title: 'Update goal and phase',
  focusLabel: 'What are you focused on right now?',
  focusSub: 'Drives your calorie and protein targets.',
  focus: W.GOAL,
  setupLabel: 'Training setup',
  setupSub: `${W.WEEK.perWeek} days a week, ${W.SESSION_MINUTES} minutes a session. Your category, training style, experience, days, equipment and recovery are set on the Train tab.`,
  adjust: 'Adjust training plan',
  proteinLabel: 'Protein target',
  proteinSub: 'How much protein your daily targets include. Optimised works for most people.',
  approaches: [
    ['standard', 'Standard', '2.0–2.7 g/kg', 'Enough for consistent training. Easy to sustain day to day.'],
    ['optimised', 'Optimised', '2.2–3.0 g/kg', 'The proven target for serious training. Best for most people.'],
    ['advanced', 'Advanced', '2.5–3.2 g/kg', 'Upper end for competitive athletes and harder cuts.'],
  ],
  suggested: 'Suggested',
  weightNote: `Targets use your last logged weight, ${W.load(W.LAST_WEIGH_IN.kg)}. Log a new weigh-in on Today.`,
  changeNote: `Changing your goals updates your plan targets immediately. Your coach adjusts at your next check-in on ${W.CHECKIN.weekday}.`,
  save: 'Review and save',
};

// The targets after a change to Maintain: carbs down 28 g and fat down 5 g (the render's own changes), kcal from 4P + 4C + 9F.
const NEXT = { c: W.TARGETS.c - 28, f: W.TARGETS.f - 5 };
const NEXT_KCAL = W.TARGETS.p * 4 + NEXT.c * 4 + NEXT.f * 9;

// GoalChangeSummaryScreen.js render. The render prints the raw value
// "maintenance" for the new phase; the picture uses the app's own label for it (coachingGoals.js).
export const CHANGE = {
  title: 'What changed',
  hero: 'Goals updated',
  heroBody: "Your nutrition targets have been updated to match. Here's a breakdown of what shifted and why.",
  trainingLabel: 'Training',
  phaseTitle: 'Training phase',
  phasePrev: W.GOAL,
  phaseNext: 'Maintain',
  phaseReason: 'Your nutrition targets adjust to match the new phase.',
  nutritionLabel: 'Nutrition',
  kcalTitle: 'Daily calories',
  kcalPrev: `${formatCount(W.TARGETS.kcal)} kcal`,
  kcalNext: `${formatCount(NEXT_KCAL)} kcal`,
  kcalReason: `Calories shift down by ${W.TARGETS.kcal - NEXT_KCAL} kcal/day to match your new phase.`,
  macrosTitle: 'Daily macros',
  macros: [
    ['Protein', formatGrams(W.TARGETS.p), null, null],
    ['Carbs', formatGrams(W.TARGETS.c), formatGrams(NEXT.c), `(${formatGrams(formatSigned(NEXT.c - W.TARGETS.c, 0))})`],
    ['Fat', formatGrams(W.TARGETS.f), formatGrams(NEXT.f), `(${formatGrams(formatSigned(NEXT.f - W.TARGETS.f, 0))})`],
  ],
  nextLabel: 'What happens next',
  next: [
    'Your training plan stays as it is. Your goal and phase do not change it. To change your training, use Adjust training plan on the Train tab.',
    'Nutrition targets in the Coach tab now reflect the updated numbers. Open Nutrition Targets to see the full breakdown.',
  ],
  done: 'Got it',
};

// GoalLockConsentScreen.js (locked copy, COACHING_VOICE_SYNTHESIS_LOCKED Surface 4).
export const LOCK = {
  title: 'Goal lock',
  heading: 'A note on aggressive cuts',
  body1: "You picked a goal that involves an aggressive cut. Precision Coaching can support that, with one tradeoff you should know about. Volyume has safety checks: if signs of under-eating and rapid weight loss show up together, Precision Coaching holds the calorie target so the cut doesn't get sharper.",
  body2: 'These checks are there for the at-risk users that calorie-tracking apps have historically harmed. If you know what you are doing, you can ask Volyume to wait for one more warning sign before it steps in, so a planned hard cut is not paused earlier than it needs to be.',
  confirm: 'Confirm one of these',
  advanced: "I've done hard cuts safely before, or I'm working with a coach. Wait for three warning signs instead of two before pausing my cut.",
  standard: "I'm new to this and want Volyume's standard safety checks to apply.",
  never: 'Whichever you choose, one limit never moves: Volyume will never coach you below the minimum amount of food your body needs.',
  note: 'You can change this any time from You → Goal lock.',
  save: 'Save',
};

// WellbeingCheckScreen.js (SCOFF questions and copy, unchanged).
export const WELLBEING = {
  title: 'Wellbeing check',
  intro: 'Five questions about your relationship with food and eating. Your answers are private, stored only on this device, and help shape how Volyume approaches you.',
  questions: [
    'Have you ever made yourself sick after eating because you felt uncomfortably full?',
    'Do you worry that you have lost control over how much you eat?',
    'Have you lost a significant amount of weight in the past three months?',
    'Do you think of yourself as overweight even when others say you are not?',
    'Would you say that thoughts about food take up a large part of your day?',
  ],
  save: 'Save answers',
  hint: 'Answer all five questions to save.',
  privacy: 'Your answers stay on this device. Only the overall result is saved to your account, so your coaching stays adjusted if you change phones. Neither is ever shared outside Volyume.',
  resultTitle: 'Thank you for sharing that',
  resultBody: "Some of your answers suggest it may be worth speaking to your GP or a registered dietitian alongside your training. We've noted this so Volyume focuses on performance and support rather than restriction.",
  resultAction: 'Got it',
};

// MethodologyScreen.js (static trust copy, unchanged).
export const METHOD = {
  title: 'How Precision Coaching works',
  intro: 'Precision Coaching follows clear rules. Each week it reads your logged training, your morning-weight trend, your food data when you use the food diary, and your weekly check-in answers. It then decides what should change, what should stay the same, and why.',
  sections: [
    ['inputs', 'What Precision Coaching reads', 'Precision Coaching looks at your completed sessions, your morning-weight trend, your nutrition target and your food diary if you use it, and the weekly check-in. The check-in is where you add what the numbers cannot show: energy, soreness, sleep, stress, joint pain, illness, travel and anything else that affected the week. It uses all of these together; one unusual number on its own should not change the plan.'],
    ['cooldown', 'Why changes wait', 'Your calorie target normally changes at most once every two weeks, so the weight trend has time to settle. Acting faster than that would just react to normal day-to-day ups and downs. The one exception is safety: if your weight is dropping faster than it should and your energy is low, Precision Coaching can raise your calories straight away, without waiting for the two weeks.'],
    ['holds', 'Why some things stay the same', 'When your weight trend is on target, when there is not enough data yet, when recovery is low, or when a safety check applies, Precision Coaching keeps things as they are rather than changing them. Your coaching decision lists what stayed the same and exactly which of these reasons applied. A week with no changes is Precision Coaching working, not asleep.'],
    ['training', 'How your training changes', 'Volume changes by removing up to 2 sets or adding up to 3 sets per muscle each week, based on how your energy, soreness and completed sessions scored together. If recovery is low, volume stays the same or drops. If recovery is strong and you hit your sessions, it adds. The same checks run every week.'],
    ['recovery', 'Recovery weeks', "A recovery week plans fewer sets at an easier effort on purpose. When personalisation is active, each muscle's recovery sets are scaled from the work it actually completed recently, so harder-worked muscles can ease back further than fresher ones. In calmer coaching or under a safety hold, the app uses a simpler protective week instead. A longer recovery window is only ever proposed, never started for you."],
    ['safety', 'Safety floors', 'Precision Coaching will not suggest a calorie cut if your average intake over the last seven days is already at or below the energy floor for your lean mass. That floor is 30 calories per kilogram of lean mass a day, taken from sports-medicine guidance on energy availability. Below it, the body starts breaking down muscle to fuel itself. There is also a fixed minimum below which Precision Coaching never suggests cutting, whatever the maths says. These checks are there by design. They are not bugs.'],
    ['limits', 'What Precision Coaching cannot do', 'It cannot see food you have not logged. It cannot know how a set felt unless you log it or say so at your check-in. It cannot tell you what is wrong if you are injured or ill, and it cannot measure how much of you is muscle or fat. It never overrules a safety hold. Unless you have chosen Coached mode in Settings, every change it suggests waits until you accept it.'],
  ],
  credential: 'Built on published training and sports-medicine science. Every change has a reason. Every non-change has a reason too.',
};

// ProOnboardingScreen.js, coaching mode, render ProOnboardingScreen-coaching (the Training focus step).
export const SETUP = {
  step: joinSep('Step 4 of 5', 'Training focus'),
  title: 'Set your training focus',
  sub: 'Your goal sets the calorie direction, training bias and nutrition target.',
  sets: 'This step sets',
  pills: ['Goal phase', 'Muscle priorities', 'Nutrition target'],
  focusLabel: 'What are you focused on right now?',
  focusSub: 'This drives your calorie target and how your plan is built.',
  focus: W.GOAL,
  categoryLabel: 'Competing in a category? (optional)',
  categorySub: 'Only if you are chasing a competitive physique. It biases the plan towards the muscles that category is judged on.',
  category: 'Not competing',
  styleLabel: 'Your training style',
  styleSub: 'How your plan shares out its work. The muscle map shows where the extra work goes. You can change it later.',
  styles: [
    ['Balanced', 'Every muscle trained evenly. The all-round plan.'],
    ['V-taper', 'More back and shoulder work for width, with one leg day a week.'],
    ['X-frame', 'Shoulders, back and legs all at priority, for proportion top to bottom.'],
    ['Upper-body density', 'Chest and back trained two or three times a week, with one leg day.'],
    ['Powerbuilder', 'Squat, bench and deadlift-style lifts heavy at 3 to 6 reps, with size work around them.'],
    ['Minimalist', 'Each muscle at its weekly minimum, for shorter sessions.'],
  ],
  bringLabel: 'Anything to bring up?',
  bringOptional: '(optional, up to 3)',
  bringSub: 'Pick one to three muscles you want to bring up. Not sure? Leave it blank for a balanced plan.',
  muscles: ['Chest', 'Upper Chest', 'Lats / Back Width', 'Back Thickness', 'Side Delts', 'Rear Delts', 'Front Delts', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Calves', 'Core / Abs', 'Traps'],
  protein: 'Protein target',
  proteinLine: `${joinSep('Optimised', '2.2–3.0 g/kg')}. Set for you, tap to change.`,
  cont: 'Continue',
};
