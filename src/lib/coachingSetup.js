/**
 * coachingSetup.js: whether a person has set up coaching (founder brief
 * 2026-10-19, coaching-first onboarding with a quick start).
 *
 * A quick-start person finishes first run by picking a ready-made plan or
 * building their own, with no baseline, targets or check-in rhythm. The
 * quick start marks the profile `coachingDeferred: true`; nothing else ever
 * sets it, so everyone who finished the full onboarding (every existing
 * user) is set up exactly as before, whatever their older profile holds.
 * While deferred, coaching (weekly adjustments, nutrition targets, meal plans
 * and the Nutrition tab) stays closed. Streamlined setup clears the marker
 * only once every field a nutrition target or a coach decision needs exists:
 * biological sex, age, height, body weight and a training goal, never
 * defaulted (missingCoachingFields).
 *
 * Usability round one (lane F4, 2026-12-20): a person without coaching can still use the app properly. They may type
 * their own calorie and protein target (lib/ownTargets.js; the Diary, Today's nutrition row and food search read it,
 * the engine never does), and the start choice's "Just track food and weight" stores `startChoice: 'track'` on the
 * profile beside `coachingDeferred`. Neither changes what isCoachingSetUp answers.
 *
 * Pure.
 */

const SEXES = Object.freeze(['male', 'female']);

const finite = (v) => {
  const n = Number(v);
  return v != null && v !== '' && Number.isFinite(n) ? n : null;
};

/** The required fields the profile is missing, in the order setup asks them. */
export function missingCoachingFields(profile) {
  const p = profile || {};
  const missing = [];
  if (!SEXES.includes(p.sex)) missing.push('sex');
  const age = finite(p.age);
  if (age == null || age < 13 || age > 100) missing.push('age');
  const height = finite(p.heightCm);
  if (height == null || height < 100 || height > 250) missing.push('heightCm');
  const weight = finite(p.weightKg);
  if (weight == null || weight < 25 || weight > 350) missing.push('weightKg');
  if (typeof p.trainingGoal !== 'string' || !p.trainingGoal) missing.push('trainingGoal');
  return missing;
}

/**
 * True when coaching is set up. Only a quick start defers it; a deferred
 * profile is set up again only when nothing required is missing.
 */
export function isCoachingSetUp(profile) {
  if (!profile || profile.coachingDeferred !== true) return true;
  return false;
}

/** True when streamlined setup may clear the marker: nothing required is missing. */
export function canFinishCoachingSetup(profile) {
  return missingCoachingFields(profile).length === 0;
}

/** The calm copy the set-up row and the closed pages show until setup is done. */
export const COACHING_SETUP_COPY = Object.freeze({
  title: 'Set up coaching',
  compact: "Coaching isn't set up yet.",
  // F-262: the one plain line a closed page shows. No button; the way in is the Coach screen.
  closedNote: "Coaching isn't set up yet. You can set it up from the Coach tab.",
  // The kit empty state a closed page draws when it can open setup itself (design audit r8 V-054).
  gateTitle: "Coaching isn't set up yet",
  gateText: 'Set it up and this page works from your own targets and plan.',
  // F-452: said on the first setup step when "Start with a plan" sent the
  // person here because no training goal is saved yet.
  startWithPlanReason: 'A plan is built around your training goal, and we do not have one yet. Set up coaching to add it, then start your plan.',
});

// ── Where the offer is made (F-262, ruled by ceo-fable-1 on 11 Dec 2026 under
// D33, superseding the founder's 2026-10-20 Today repeat). A person who left
// first run without setting coaching up sees the "Set up coaching" offer in
// ONE quiet place: the Coach screen's row. Today, Nutrition and the gym
// challenge do not repeat it. A page that coaching has closed (check-in,
// targets, goal setup, the coaching decision, the meal builder) cannot be
// blank, so it says in one plain line that coaching is not set up and where
// to find it, with no button. This module is the one producer of that
// decision; every surface asks it, so a new surface cannot start repeating
// the offer by accident. The Coach screen's own full card, its "Not now" and
// the seven-day return (founder, 2026-10-20) are gone with it: the offer is a
// quiet row that stays until coaching is set up, so there is nothing to
// snooze. coachingDeferred is cleared solely by ProOnboardingScreen on
// finishing setup.
export const COACHING_OFFER_SURFACE = 'coach_home';
/** F4-3b: the profile marker the "Just track food and weight" start choice writes. Read only by the plan-less Today. */
export const START_CHOICE_TRACK = 'track';
const GATE_SURFACES = Object.freeze(['checkin', 'targets', 'goal_setup', 'coach_output', 'meal_plan']);

/** What a surface does with the set-up offer: 'offer' (the one row), 'gate' (a plain line, no button) or 'none'. */
export function coachingSetupSurfaceRole(surface) {
  if (surface === COACHING_OFFER_SURFACE) return 'offer';
  if (GATE_SURFACES.includes(surface)) return 'gate';
  return 'none';
}

