/**
 * weekIsDifferent: the choices behind Train's "This week is different" row.
 *
 * Every choice opens a flow that already exists; nothing is stored and no plan or coaching rule is read or
 * changed here. A choice whose flow is not available in the current state is left out, so the sheet never
 * holds a dead option, and with fewer than two left there is no row at all.
 *
 * There is no "short on time" choice here: that is one workout, on the readiness sheet and inside the running workout.
 *
 * Pure.
 */
import { PAUSE_COPY } from './coachingPause';

export const WEEK_DIFFERENT_TITLE = 'This week is different';

/**
 * @param {{ hasPlan?: boolean, coachingSetUp?: boolean, pauseSet?: boolean, workoutLive?: boolean }} state
 *   `coachingSetUp`: Coach settings shows its "Pause coaching" row (pauseRowAvailable).
 *   `pauseSet`: that switch is already on. `workoutLive`: a workout is running.
 * @returns {Array<{ key: string, label: string, sub: string, target: { tab?: string, screen: string, params?: object } }>}
 */
export function weekDifferentOptions({ hasPlan = false, coachingSetUp = false, pauseSet = false, workoutLive = false } = {}) {
  if (!hasPlan) return [];
  const options = [];
  // The quick workout starts a workout of its own, which a running one does not allow.
  if (!workoutLive) {
    options.push({
      key: 'away',
      label: 'Away from your gym',
      // Opens the builder with its own "Away from your gym?" sheet already up.
      sub: 'A quick full-body workout for limited equipment',
      target: { screen: 'BuildWorkout', params: { openTravel: true } },
    });
  }
  if (coachingSetUp && !pauseSet) {
    options.push({
      key: 'pause',
      label: 'Ill or on holiday',
      sub: `${PAUSE_COPY.rowLabel} while you keep logging`,
      // The pause row in view, and Back returns to Train.
      target: { tab: 'ProfileTab', screen: 'SettingsCoaching', params: { section: 'pause', returnToTab: 'PlansTab' } },
    });
  }
  options.push({
    key: 'hurts',
    label: 'Something hurts',
    sub: 'Add an injury or limitation, temporary or long-term',
    target: { screen: 'HowYouTrainAdd' },
  });
  return options.length >= 2 ? options : [];
}
