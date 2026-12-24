/**
 * goalLockApplies.js: does the Goal lock page's first line ("You picked a goal that involves an aggressive cut") hold
 * for this person? (ux-review item 20, founder 24 Dec 2026.) The Coach tab shows the row that opens the page only then.
 *
 * The aggressive cut is one goal: "Lose weight (fast)", key `aggressive_cut` (-22 %, nutritionEngine.js), saved on the
 * targets row and read from there by the weekly coach. A row that carries only the goal's name is read by its name,
 * as Nutrition targets does. It is NOT the old onboarding rule (coachingGoals shouldShowGoalLockOnboarding), which
 * asked every competition division, lean gain included.
 *
 * Fails toward showing: a targets read that failed cannot rule the cut out. Nothing else is read (no age, BMI, calm
 * mode or flag): the page only records an answer, and no check, floor or gate waits for it. Pure.
 */
import { nutritionPhaseLabel } from './nutritionEngine';

const AGGRESSIVE_CUT = 'aggressive_cut';

/**
 * @param {{ targets?: {goal?: ?string, phase?: ?string}|null, readFailed?: boolean, profileGoal?: ?string }} args
 * @returns {boolean}
 */
export function goalLockApplies({ targets = null, readFailed = false, profileGoal = null } = {}) {
  if (readFailed || profileGoal === AGGRESSIVE_CUT) return true;
  if (!targets) return false;
  if (targets.goal) return targets.goal === AGGRESSIVE_CUT;
  return targets.phase === nutritionPhaseLabel(AGGRESSIVE_CUT) || targets.phase === AGGRESSIVE_CUT;
}
