/**
 * shellTabs: the one definition of which tabs the app has and which of them
 * the tab bar draws (LOC-742 Step 3, decision D232).
 *
 * Two shells, chosen by the one redesign flag (src/lib/redesign.js, owner
 * ruling D2):
 *   - flag off (what users have): the D231 layout, Today, Train, Nutrition,
 *     Coach, Community, all five on the bar.
 *   - flag on (D232, which supersedes D231's layout): Today, Train,
 *     Nutrition, Progress, Coach on the bar. Community stays a registered
 *     tab route so every `CommunityTab` jump, deep link and notification
 *     keeps working, but the bar does not draw it; it opens from the people
 *     icon on Today and a row on Coach.
 *
 * Pure and dependency-free so a test can read both shells without mounting
 * the navigator. RootNavigator maps these entries to its stacks by `stack`.
 */

const TAB_HOME = { name: 'HomeTab', title: 'Today', stack: 'HomeStack' };
const TAB_PLANS = { name: 'PlansTab', title: 'Train', stack: 'PlansStack' };
const TAB_DIARY = { name: 'DiaryTab', title: 'Nutrition', stack: 'DiaryStack' };
const TAB_PROGRESS = { name: 'ProgressTab', title: 'Progress', stack: 'ProgressStack' };
// The Coach tab's internal ids are historical and stay as they are (F-336):
// the tab people see is "Coach", its route is `ProfileTab`, its stack is
// `ProfileStack` and its root screen is `You` (YouScreen.js). The old names
// are the ones deep links (the linking config), notification routes
// (notificationRoute.js), navigateCrossTab and the saved-state of an upgraded
// install all use, so renaming them would break links already in people's
// messages and the tap targets of pushes already in the tray. Read
// `ProfileTab` as "the Coach tab". shellTabs.test.js pins the mapping.
const TAB_COACH = { name: 'ProfileTab', title: 'Coach', stack: 'ProfileStack' };
const TAB_COMMUNITY = { name: 'CommunityTab', title: 'Community', stack: 'CommunityStack' };

/** Every tab route the navigator registers, in registration order, for a shell. */
export function getShellTabs(redesign) {
  return redesign
    ? [
      { ...TAB_HOME, inBar: true },
      { ...TAB_PLANS, inBar: true },
      { ...TAB_DIARY, inBar: true },
      { ...TAB_PROGRESS, inBar: true },
      { ...TAB_COACH, inBar: true },
      { ...TAB_COMMUNITY, inBar: false },
    ]
    : [
      { ...TAB_HOME, inBar: true },
      { ...TAB_PLANS, inBar: true },
      { ...TAB_DIARY, inBar: true },
      { ...TAB_COACH, inBar: true },
      { ...TAB_COMMUNITY, inBar: true },
    ];
}

/** The tab names the bar draws, in order. */
export function getBarTabNames(redesign) {
  return getShellTabs(redesign).filter((t) => t.inBar).map((t) => t.name);
}

/** The tab names registered but not drawn on the bar. */
export function getHiddenTabNames(redesign) {
  return getShellTabs(redesign).filter((t) => !t.inBar).map((t) => t.name);
}
