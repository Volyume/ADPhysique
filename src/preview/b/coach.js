/**
 * Piece 2b, lane "coach" (LOC-767): the Coach tab and its screens, drawn in the
 * stage 2 kit. Frames are states of the screens in `./coach/`; every figure and
 * string is the current screen's own (see ./coach/data.js for each source).
 * Safety, engine and privacy surfaces draw today's behaviour only. Routes use
 * the production names; the Coach tab root is 'Coach'.
 */
import Home from './coach/Home';
import CheckIn from './coach/CheckIn';
import Decision from './coach/Decision';
import { CoachReview, WeeklyStory, CoachHeldHistory } from './coach/Review';
import { ProGoalSetup, GoalChangeSummary, GoalLockConsent } from './coach/Goal';
import { WellbeingCheck, Methodology, CoachingSetup } from './coach/Info';

const frame = (id, title, covers, states, source, route, Component, params, more = {}) => ({
  id, title, covers, states, source, route, Component, params, tab: 'Coach', ...more,
});

export const frames = [
  frame('coach-home-default', 'Coach home: status, View coaching review, Weekly check-in panel, a row to Progress, setup rows, safety checks, Community and profile rows', ['E1', 'A1', 'A2'], ['default'], 'YouScreen', 'Coach', Home, { state: 'default' }),
  frame('coach-home-empty', 'Coach home before coaching is set up: the Set up coaching card', ['E1'], ['empty'], 'YouScreen', 'Coach', Home, { state: 'empty' }),
  frame('coach-home-check-in-due', 'Coach home with the check-in open: "Check-in is open" in the Weekly check-in row and a dot on the Coach tab', ['E1', 'A1'], ['check-in-due', 'dot'], 'YouScreen', 'Coach', Home, { state: 'check-in-due' }, { dots: { Coach: true } }),
  frame('coach-home-decision', "Coach home with this week's decision waiting, and the injuries line (shown only when one is recorded)", ['E1'], ['decision'], 'YouScreen', 'Coach', Home, { state: 'decision' }),
  frame('coach-home-screening', 'Coach home with a positive screening score: the neutral check-in line, no weigh-in counts', ['E1'], ['screening'], 'YouScreen', 'Coach', Home, { state: 'screening' }, { flags: ['S'] }),
  frame('coach-home-calm', 'Coach home under calm mode: the neutral check-in line (YouScreen.js:287-288), no weigh-in counts, no bodyweight figure and no photos named on the Progress row', ['E1'], ['calm'], 'YouScreen', 'Coach', Home, { state: 'calm' }, { flags: ['S'] }),
  frame('coach-home-flag', 'Coach home under an open ED flag: the same neutral line as calm mode (YouScreen.js:287-288), no bodyweight figure and no photos named on the Progress row', ['E1'], ['flag'], 'YouScreen', 'Coach', Home, { state: 'flag' }, { flags: ['S'] }),
  frame('coach-check-in-form', 'Weekly check-in, quick form: filled-in week, energy, soreness, eating', ['E2'], ['form'], 'WeeklyCheckInScreen', 'WeeklyCheckIn', CheckIn, { state: 'form' }, { flags: ['S', 'E'] }),
  frame('coach-check-in-confirm', 'Weekly check-in submitted: the reminder prompt before the coaching decision opens', ['E2'], ['confirm'], 'WeeklyCheckInScreen', 'WeeklyCheckIn', CheckIn, { state: 'confirm' }, { flags: ['S', 'E'] }),
  frame('coach-check-in-confirm-calm', 'Weekly check-in submitted under calm mode: the same reminder prompt, which the code does not gate (WeeklyCheckInScreen.js:1086-1104)', ['E2'], ['confirm', 'calm'], 'WeeklyCheckInScreen', 'WeeklyCheckIn', CheckIn, { state: 'confirm', safety: 'calm' }, { flags: ['S', 'E'] }),
  frame('coach-check-in-confirm-flag', 'Weekly check-in submitted under an open ED flag: the trend weight is dropped from the Weight row (:1580); the reminder prompt is the same, as the code does not gate it', ['E2'], ['confirm', 'flag'], 'WeeklyCheckInScreen', 'WeeklyCheckIn', CheckIn, { state: 'confirm', safety: 'flag' }, { flags: ['S', 'E'] }),
  frame('coach-check-in-confirm-screening', 'Weekly check-in submitted with a positive screening score: the screen reads no screening score, so the page and the reminder prompt are as normal', ['E2'], ['confirm', 'screening'], 'WeeklyCheckInScreen', 'WeeklyCheckIn', CheckIn, { state: 'confirm', safety: 'screening' }, { flags: ['S', 'E'] }),
  frame('coach-decision', 'Coaching decision, first time: the coach note (once ever, with a bulb), the training change with Apply, nutrition line, the week, why', ['E3'], ['decision'], 'CoachOutputScreen', 'CoachOutput', Decision, {}, { flags: ['S', 'E'] }),
  frame('coach-decision-seen', 'Coaching decision after the coach note has been seen once: the same screen without the note', ['E3'], ['decision'], 'CoachOutputScreen', 'CoachOutput', Decision, { seen: true }, { flags: ['S', 'E'] }),
  frame('coach-review', 'Coaching review: sessions, volume by muscle, what went well, what stood out', ['E3'], ['review'], 'CoachReviewScreen', 'CoachReview', CoachReview, {}, { flags: ['E'] }),
  frame('coach-weekly-story', 'Your week: the weekly story in four short chapters', ['E3'], ['story'], 'WeeklyStoryScreen', 'WeeklyStory', WeeklyStory, {}, { flags: ['S', 'E'] }),
  frame('coach-held-history', 'Coaching history: every weekly decision', ['E3'], ['held'], 'CoachHeldHistoryScreen', 'CoachHeldHistory', CoachHeldHistory, {}, { flags: ['S', 'E'] }),
  frame('coach-goal-setup', 'Update goal and phase', ['E4'], ['default'], 'ProGoalSetupScreen', 'ProGoalSetup', ProGoalSetup, {}, { flags: ['S', 'E'] }),
  frame('coach-goal-change-summary', 'What changed after a goal update', ['E4'], ['default'], 'GoalChangeSummaryScreen', 'GoalChangeSummary', GoalChangeSummary, {}, { flags: ['S', 'E'] }),
  frame('coach-goal-lock-consent', 'Goal lock: the locked consent copy and the two choices', ['E5'], ['default'], 'GoalLockConsentScreen', 'GoalLockConsent', GoalLockConsent, { editMode: true }, { flags: ['S', 'G'], sampleFree: true }),
  frame('coach-wellbeing-check', 'Wellbeing check: five questions, answers kept on the phone', ['E5'], ['default'], 'WellbeingCheckScreen', 'WellbeingCheck', WellbeingCheck, {}, { flags: ['S', 'G'], sampleFree: true }),
  frame('coach-wellbeing-result', 'Wellbeing check, the prompt after a result of two or more', ['E5'], ['confirm'], 'WellbeingCheckScreen', 'WellbeingCheck', WellbeingCheck, { state: 'result' }, { flags: ['S', 'G'], sampleFree: true }),
  frame('coach-methodology', 'How Precision Coaching works', ['E6'], ['default'], 'MethodologyScreen', 'Methodology', Methodology, {}, { sampleFree: true }),
  frame('coach-setup', 'Coaching setup: the Training focus step', ['E6'], ['default'], 'ProOnboardingScreen-coaching', 'CoachingSetup', CoachingSetup, {}),
];

export const routes = {
  tabs: { Coach: Home },
  stack: {
    CoachOutput: Decision, CoachReview, WeeklyCheckIn: CheckIn, WeeklyStory, CoachHeldHistory, ProGoalSetup,
    GoalChangeSummary, GoalLockConsent, WellbeingCheck, Methodology, CoachingSetup,
  },
  full: {},
};

export const journeys = [
  {
    id: 'weekly-check-in',
    title: 'Weekly check-in',
    steps: [
      { frame: 'coach-home-check-in-due', caption: 'The check-in is open: the Weekly check-in row says so, and there is a dot on the tab. Open the check-in.', tap: { label: 'Weekly check-in, Check-in is open' } },
      { frame: 'coach-check-in-form', caption: "The week is filled in from what you logged. Choose energy, soreness and how you ate, then see this week's coaching.", tap: { label: "See this week's coaching", local: true } },
      { frame: 'coach-check-in-confirm', caption: 'The check-in is saved. The app may ask once about a daily weight reminder, then opens the decision.', tap: { label: 'Not now' } },
      { frame: 'coach-decision', caption: 'The coaching decision for that week: what changes next week, what stays the same, and why. The coach note shows once, as a small line. Apply starts the change.' },
    ],
  },
  {
    id: 'coaching-review',
    title: 'Coaching review',
    steps: [
      { frame: 'coach-home-default', caption: 'Coach shows the training status. View coaching review opens the weekly review.', tap: { label: 'View coaching review' } },
      { frame: 'coach-review', caption: "The coaching review: sessions, volume by muscle, what went well and what stood out. Open this week's decision.", tap: { label: "This week's decision, See why" } },
      { frame: 'coach-decision-seen', caption: 'The decision, with the reasons (the coach note has been seen already, so it is not shown again). Coaching history lists every week.', tap: { label: "Coaching history, Every week's decision and what stayed the same." } },
      { frame: 'coach-held-history', caption: 'Coaching history: every weekly decision and what changed.' },
    ],
  },
];
