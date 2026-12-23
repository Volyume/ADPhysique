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

// `icon` is the kit glyph the tab draws (components/Icon.js), the approved frames' own: the tab
// bar is the one place a tab's glyph is chosen (LOC-975, D1).
const TAB_HOME = { name: 'HomeTab', title: 'Today', stack: 'HomeStack', icon: 'today' };
const TAB_PLANS = { name: 'PlansTab', title: 'Train', stack: 'PlansStack', icon: 'train' };
const TAB_DIARY = { name: 'DiaryTab', title: 'Nutrition', stack: 'DiaryStack', icon: 'nutrition' };
const TAB_PROGRESS = { name: 'ProgressTab', title: 'Progress', stack: 'ProgressStack', icon: 'progress' };
// The Coach tab's internal ids are historical and stay as they are (F-336):
// the tab people see is "Coach", its route is `ProfileTab`, its stack is
// `ProfileStack` and its root screen is `You` (YouScreen.js). The old names
// are the ones deep links (the linking config), notification routes
// (notificationRoute.js), navigateCrossTab and the saved-state of an upgraded
// install all use, so renaming them would break links already in people's
// messages and the tap targets of pushes already in the tray. Read
// `ProfileTab` as "the Coach tab". shellTabs.test.js pins the mapping.
const TAB_COACH = { name: 'ProfileTab', title: 'Coach', stack: 'ProfileStack', icon: 'coach' };
const TAB_COMMUNITY = { name: 'CommunityTab', title: 'Community', stack: 'CommunityStack', icon: 'community' };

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

/**
 * What Back walks through on the tab bar (lead ruling 2026-12-23): Back on a
 * bar tab's first screen goes to Today, Back on Today leaves the app, and Back
 * from Community (the tab the bar does not draw) returns to the tab it was
 * opened from. The navigator keeps its 'history' back behaviour and this trims
 * that history after each change, so earlier tab visits are not retraced.
 *
 * @param {{ index: number, routes: { key: string, name: string }[], history?: { type: string, key: string }[] }} state
 * @returns {{ type: string, key: string }[]|null} the history to set, or null when it already reads right
 */
export function trimTabHistory(state) {
  const { index, routes, history = [] } = state || {};
  const current = routes?.[index];
  const home = routes?.find((r) => r.name === TAB_HOME.name);
  if (!current || !home) return null;
  const keys = [home.key];
  if (current.name === TAB_COMMUNITY.name) {
    const opener = [...history].reverse().find((h) => h.key !== current.key);
    if (opener && opener.key !== home.key) keys.push(opener.key);
  }
  if (current.key !== home.key) keys.push(current.key);
  if (keys.length === history.length && keys.every((key, i) => history[i].key === key)) return null;
  return keys.map((key) => ({ type: 'route', key }));
}

/** The kit glyph name of a tab route, or null for a name that is not a tab. */
export function getTabIcon(routeName) {
  const tab = getShellTabs(true).find((t) => t.name === routeName);
  return tab ? tab.icon : null;
}

/** The tab names the bar draws, in order. */
export function getBarTabNames(redesign) {
  return getShellTabs(redesign).filter((t) => t.inBar).map((t) => t.name);
}

/** The tab names registered but not drawn on the bar. */
export function getHiddenTabNames(redesign) {
  return getShellTabs(redesign).filter((t) => !t.inBar).map((t) => t.name);
}
