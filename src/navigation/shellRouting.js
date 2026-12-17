/**
 * shellRouting: where a cross-tab jump or a notification lands in each shell
 * (LOC-742 Step 3, decision D232).
 *
 * With the redesign flag off, every screen that was once on the Progress tab
 * lives in the Coach stack (D231) and every caller names `ProfileTab`. With
 * the flag on Progress is a tab again, so the same callers must land on it.
 * Rather than edit about twenty call sites (and miss the next one), the two
 * choke points, `navigateCrossTab` and `notificationRoute`, ask this module
 * where a { tab, screen } pair belongs. One producer, one table.
 *
 * Pure; the flag is a parameter so a test reads both shells.
 */
import { REDESIGN_ENABLED } from '../lib/redesign';

/** The Progress tab's own landing screen (its stack's first route). */
export const PROGRESS_ROOT = 'Progress';

// The screens the retired Progress stack held, and that the Progress tab holds
// again. Coach keeps a duplicate registration of each (D231), so a jump that is
// not remapped still opens, only in the wrong tab.
export const PROGRESS_TAB_SCREENS = Object.freeze([
  'BodyMetrics',
  'ProgressPhotos',
  'LiftProgress',
  'Consistency',
  'Recovery',
  'ExerciseDetail',
  'YearOfLifts',
  'RecapStory',
  'VolumeHeatmap',
]);

/**
 * Resolve { tab, screen, params } for the active shell. Only a jump into the
 * Coach tab is ever remapped (flag on: to the Progress tab; the Progress landing
 * jump is also folded onto the Coach root with the flag off):
 *   - a Progress-tab screen goes to the Progress tab, same screen;
 *   - the Coach root arriving with `focusWeightTrend` (Today's weigh-in trend
 *     door) goes to the Progress root, which carries the Body row.
 * Everything else, and every jump with the flag off, comes back unchanged.
 */
export function resolveTabTarget({ tab, screen, params }, redesign = REDESIGN_ENABLED) {
  // The Progress landing from Today's "View progress" (LOC-1116): named through the Coach tab like every other
  // caller. Flag off, Progress is not a tab and its rows are drawn on the Coach root (D231), so it lands there.
  if (!redesign && tab === 'ProfileTab' && screen === PROGRESS_ROOT) return { tab, screen: 'You', params };
  if (!redesign || tab !== 'ProfileTab') return { tab, screen, params };
  if (screen === PROGRESS_ROOT) return { tab: 'ProgressTab', screen: PROGRESS_ROOT, params };
  if (screen === 'You' && params && params.focusWeightTrend) {
    return { tab: 'ProgressTab', screen: PROGRESS_ROOT, params };
  }
  if (screen && PROGRESS_TAB_SCREENS.includes(screen)) {
    return { tab: 'ProgressTab', screen, params };
  }
  return { tab, screen, params };
}
