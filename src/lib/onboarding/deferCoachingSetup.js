/**
 * deferCoachingSetup.js: the one way a person leaves first-run setup WITHOUT
 * setting coaching up (founder brief 2026-10-19, coaching-first onboarding with
 * a quick start; "Finish later", LOC-870 F-030).
 *
 * Two doors used to be able to do this and only one of them did: the start
 * choice's "Pick a ready-made plan" and "Build my own". This is the same four
 * writes, moved out of StartChoiceScreen so the setup wizard's "Finish later"
 * runs exactly what a quick start runs and the two can never drift:
 *
 *   1. mark the profile `coachingDeferred: true` (src/lib/coachingSetup.js reads
 *      it; nothing else ever sets it, and only finishing coaching setup clears it),
 *   2. land on Today (B25: every setup path ends there), or on the Train tab when a Train route is to open,
 *   3. optionally open one Train-tab route once (a ready-made plan, the builder),
 *   4. complete first run.
 *
 * The order is the contract (the start choice's own test pins it): the profile
 * is saved BEFORE first run completes, so a failed save leaves the person on
 * the setup screens, not in the app with coaching half-marked. A failure
 * rethrows; the caller decides what the person is told.
 *
 * It writes nothing about the wizard's answers and clears nothing: the setup
 * draft (src/lib/proOnboardingDraft.js) is left exactly as it is, so a person
 * who finishes later resumes where they stopped.
 */

/**
 * @param {{ openRoute?: string | null, landing?: string }} [opts]
 *   openRoute: a Train-tab route to open once on arrival (PlanLibrary,
 *   ManualBuilder), or null to land on the tab and open nothing.
 */
export async function deferCoachingSetup({ openRoute = null, landing = openRoute ? 'PlansTab' : 'HomeTab', profileExtra = null } = {}) {
  // Lazy require: the store imports lib modules, so a top-level import here
  // would be a cycle.
  // eslint-disable-next-line global-require
  const store = require('../../store/useAppStore').default.getState();
  const uid = store.user?.id;
  await store.saveLocalProfile(uid, { ...(store.userProfile || {}), ...(profileExtra || {}), coachingDeferred: true });
  store.setPostSetupLanding(landing);
  if (openRoute) store.setPostSetupOpen(openRoute);
  await store.completeFirstRun();
}
