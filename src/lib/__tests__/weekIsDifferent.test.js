import { weekDifferentOptions, WEEK_DIFFERENT_TITLE } from '../weekIsDifferent';
import { PAUSE_COPY } from '../coachingPause';

const keys = (state) => weekDifferentOptions(state).map((o) => o.key);
const BOOLS = [false, true];

describe('weekDifferentOptions', () => {
  test('every state: the choices offered', () => {
    for (const hasPlan of BOOLS) {
      for (const coachingSetUp of BOOLS) {
        for (const pauseSet of BOOLS) {
          for (const workoutLive of BOOLS) {
            const state = { hasPlan, coachingSetUp, pauseSet, workoutLive };
            const want = [
              !workoutLive && 'away',
              coachingSetUp && !pauseSet && 'pause',
              'hurts',
            ].filter(Boolean);
            expect({ state, got: keys(state) }).toEqual({ state, got: hasPlan && want.length >= 2 ? want : [] });
          }
        }
      }
    }
  });

  test('no plan, or nothing passed, gives no row', () => {
    expect(weekDifferentOptions()).toEqual([]);
    expect(weekDifferentOptions({ coachingSetUp: true })).toEqual([]);
  });

  test('mid-workout without coaching leaves one choice, so no row', () => {
    expect(keys({ hasPlan: true, workoutLive: true })).toEqual([]);
  });

  test('each choice opens its existing screen, in the words that screen uses', () => {
    const [away, pause, hurts] = weekDifferentOptions({ hasPlan: true, coachingSetUp: true });
    expect(away.target).toEqual({ screen: 'BuildWorkout', params: { openTravel: true } });
    // It lands on the sheet itself, so the line describes the workout and never tells the person what to tap next.
    expect(away.sub).not.toMatch(/choose|tap/i);
    // The row it opens is labelled "Away from your gym?" and its sheet builds a quick full-body workout.
    expect(away.label).toBe('Away from your gym');
    expect(away.sub).toBe('A quick full-body workout for limited equipment');
    expect(pause.target).toEqual({ tab: 'ProfileTab', screen: 'SettingsCoaching', params: { section: 'pause', returnToTab: 'PlansTab' } });
    expect(pause.sub).toContain(PAUSE_COPY.rowLabel);
    expect(hurts.target).toEqual({ screen: 'HowYouTrainAdd' });
    expect(hurts.sub).toContain('Add an injury or limitation');
  });

  test('plain copy: no em dash and no exclamation mark', () => {
    const words = [WEEK_DIFFERENT_TITLE, ...weekDifferentOptions({ hasPlan: true, coachingSetUp: true }).flatMap((o) => [o.label, o.sub])];
    for (const line of words) expect(line).not.toMatch(/[—!]/);
  });
});
