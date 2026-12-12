/**
 * navigateCrossTab (T3, usability directive 2026-07-03)
 *
 * The one sanctioned way to navigate from inside one tab's stack to a
 * screen in ANOTHER tab's stack. A plain navigation.navigate('Screen')
 * silently no-ops when the target lives in a different stack (the F4
 * dead-tap bug class, already bitten once in production), so every
 * cross-tab jump must go through the tab navigator:
 *
 *   navigateCrossTab(navigation, 'ProfileTab', 'NutritionTargets');
 *   navigateCrossTab(navigation, 'ProfileTab', 'ExerciseDetail', { exerciseId });
 *   navigateCrossTab(navigation, 'PlansTab'); // tab root
 *
 * `initial: false` matters: without it the tab opens on its initial route
 * and ignores the requested screen when the stack is freshly mounted.
 * A source guard (navigationTargets.guard.test.js) bans hand-rolled
 * getParent()?.navigate calls outside this file so the idiom cannot
 * fragment again.
 *
 * Stale-history reset (founder device report 2026-07-13): tab stacks are
 * retained, so a cross-tab jump used to PUSH the target screen on top of
 * whatever the destination tab last showed. Pressing back then surfaced
 * an unrelated old screen (e.g. Progress Photos under Nutrition Targets)
 * instead of anywhere the user had just been. The helper now pops the
 * destination tab's stack to its root before navigating, so back from a
 * cross-tab jump always lands on that tab's root: predictable, never a
 * ghost of an earlier visit. Same-stack pushes are untouched, so back
 * still returns to the true previous screen within a flow.
 */
import { StackActions } from '@react-navigation/native';
import { resolveTabTarget } from './shellRouting';

export function navigateCrossTab(navigation, requestedTab, requestedScreen, requestedParams) {
  // D232: with the redesign flag on, a jump to a screen the Progress tab holds
  // lands there instead of in Coach (one table, shellRouting.js, so the twenty
  // callers that name ProfileTab need no edit). With the flag off nothing changes.
  const { tab, screen, params } = resolveTabTarget({
    tab: requestedTab, screen: requestedScreen, params: requestedParams,
  });
  const parent = navigation?.getParent?.();
  if (!parent) return; // not inside a tab navigator (e.g. a modal stack); nothing to do
  if (screen) {
    // Clear the destination tab's retained history first (see header note).
    // Best-effort: an unmounted tab has no nested state and nothing to pop.
    try {
      const tabRoute = parent.getState?.()?.routes?.find((r) => r.name === tab);
      const nested = tabRoute?.state;
      if (nested?.key && Number(nested.index) > 0) {
        parent.dispatch({ ...StackActions.popToTop(), target: nested.key });
      }
    } catch (_) { /* best-effort: fall through to the plain navigate */ }
    parent.navigate?.(tab, params !== undefined
      ? { screen, params, initial: false }
      : { screen, initial: false });
  } else {
    parent.navigate?.(tab);
  }
}

/**
 * navigateInStackOrCrossTab (D231, app layout rework, batch 4)
 *
 * For a screen that is registered in more than one tab's stack and opens
 * screens of its OWN tab: CommunityPrivacy is in the Community stack and, since
 * Settings' Community row opens it in place, in the Coach stack too. A plain
 * navigate() from the Coach copy to CommunityRules, CommunityEditProfile and the
 * rest would be silently dropped (the F4 dead-tap class: those routes are not
 * registered there), so the target is opened in place when this stack registers
 * it and through the destination tab otherwise. Where the navigator's state
 * cannot be read (a test double) it is a plain navigate, the in-stack case.
 *
 *   navigateInStackOrCrossTab(navigation, 'CommunityTab', 'CommunityRules', { mustAccept: true });
 */
export function navigateInStackOrCrossTab(navigation, tab, screen, params) {
  const names = navigation?.getState?.()?.routeNames;
  if (!Array.isArray(names) || names.includes(screen)) {
    if (params === undefined) navigation.navigate(screen);
    else navigation.navigate(screen, params);
    return;
  }
  navigateCrossTab(navigation, tab, screen, params);
}

/**
 * openLiveWorkout (F-295)
 *
 * ActiveWorkout is registered in the Today stack and in Train's, so a session
 * started from Train lives in Train. The ways back to a running session (the
 * mini bar, Today's "Return to workout") must open the copy that is already
 * mounted, never push a second one beside it. Climbs from `navigation` to the
 * tab navigator, opens Train's copy when that stack holds one, and Today's
 * otherwise (the existing behaviour).
 */
export function openLiveWorkout(navigation) {
  let nav = navigation;
  for (let i = 0; i < 4 && nav; i += 1) {
    const routes = nav.getState?.()?.routes ?? [];
    if (routes.some((r) => r.name === 'HomeTab' || r.name === 'PlansTab')) {
      const inTrain = routes.some((r) => r.name === 'PlansTab'
        && Array.isArray(r.state?.routes)
        && r.state.routes.some((x) => x.name === 'ActiveWorkout'));
      nav.navigate(inTrain ? 'PlansTab' : 'HomeTab', { screen: 'ActiveWorkout', initial: false });
      return;
    }
    nav = nav.getParent?.();
  }
  // No tab navigator to read (a test double): the Today copy, as before.
  navigation?.navigate?.('HomeTab', { screen: 'ActiveWorkout', initial: false });
}
