/**
 * pendingTarget - F-036 (LOC-1027). A notification tap or an opened link that
 * the app cannot show yet is HELD and replayed when it can; it used to be
 * retried 20 times at 150 ms and then silently dropped.
 *
 * Written to fail on the old behaviour: the old code had no hold at all, so
 * "a tap before the app is ready is still there afterwards" cannot pass
 * against it. The navigator's wiring is pinned in
 * src/navigation/__tests__/rootNavigatorPendingTarget.guard.test.js.
 */
import {
  holdTapTarget, holdLinkPath, takeHeld, peekHeld, clearHeld, noteSignedInUser, MAX_AGE_MS,
  setLinksReady, areLinksReady, targetFromLinkState, isAlreadyShowing,
} from '../pendingTarget';

beforeEach(() => { clearHeld(); setLinksReady(false); });

describe('a held tap', () => {
  test('is still there however long the app takes to be ready (no 20 x 150 ms give-up)', () => {
    const t0 = 1_000_000;
    expect(holdTapTarget({ tab: 'ProfileTab', screen: 'CoachingReminders' }, t0)).toBe(true);
    // 3 s is where the old retry loop (20 x 150 ms) stopped; onboarding takes minutes.
    expect(takeHeld(t0 + 3_000 + 4 * 60 * 1000)).toEqual({ kind: 'tap', target: { tab: 'ProfileTab', screen: 'CoachingReminders' }, at: t0 });
  });

  test('is taken once, so it replays once', () => {
    holdTapTarget({ tab: 'HomeTab' }, 1);
    expect(takeHeld(2)).not.toBeNull();
    expect(takeHeld(3)).toBeNull();
  });

  test('the latest intent wins: an earlier held tap is not what the person meant now', () => {
    holdTapTarget({ tab: 'HomeTab' }, 1);
    holdLinkPath('/progress', 2);
    holdTapTarget({ tab: 'DiaryTab', screen: 'Diary' }, 3);
    expect(takeHeld(4).target).toEqual({ tab: 'DiaryTab', screen: 'Diary' });
  });

  test('goes stale after half an hour, so an old tap never throws anyone somewhere later', () => {
    holdTapTarget({ tab: 'HomeTab' }, 0);
    expect(takeHeld(MAX_AGE_MS + 1)).toBeNull();
    holdTapTarget({ tab: 'HomeTab' }, 0);
    expect(takeHeld(MAX_AGE_MS)).not.toBeNull();
  });

  test('refuses a target with no tab, and a link that is not a path', () => {
    expect(holdTapTarget(null)).toBe(false);
    expect(holdTapTarget({ screen: 'X' })).toBe(false);
    expect(holdLinkPath('')).toBe(false);
    expect(holdLinkPath(null)).toBe(false);
    expect(peekHeld()).toBeNull();
  });
});

describe('a held link', () => {
  test('keeps its path for the replay', () => {
    holdLinkPath('/workout/start', 5);
    expect(takeHeld(6)).toEqual({ kind: 'link', path: '/workout/start', at: 5 });
  });

  test('links are held while the app is not ready, and not once it is', () => {
    expect(areLinksReady()).toBe(false);
    setLinksReady(true);
    expect(areLinksReady()).toBe(true);
    setLinksReady(0);
    expect(areLinksReady()).toBe(false);
  });
});

describe('what a link opens', () => {
  test('the first tab and the first screen inside it, with its params', () => {
    expect(targetFromLinkState({ routes: [{ name: 'CommunityTab', state: { routes: [{ name: 'CommunityProfile', params: { h: 'sam' } }] } }] }))
      .toEqual({ tab: 'CommunityTab', screen: 'CommunityProfile', params: { h: 'sam' } });
    expect(targetFromLinkState({ routes: [{ name: 'HomeTab', state: { routes: [{ name: 'BuildWorkout' }] } }] }))
      .toEqual({ tab: 'HomeTab', screen: 'BuildWorkout' });
  });

  test('a tab alone opens the tab; anything else opens nothing', () => {
    expect(targetFromLinkState({ routes: [{ name: 'PlansTab' }] })).toEqual({ tab: 'PlansTab' });
    expect(targetFromLinkState(undefined)).toBeNull();
    expect(targetFromLinkState({ routes: [] })).toBeNull();
    expect(targetFromLinkState({ routes: [{ name: 7 }] })).toBeNull();
  });
});

describe('a replay never pushes the screen the person is already on', () => {
  test('a screen target is showing when the current route is that screen', () => {
    expect(isAlreadyShowing({ tab: 'CommunityTab', screen: 'Community' }, { currentRouteName: 'Community', currentTabName: 'CommunityTab' })).toBe(true);
    expect(isAlreadyShowing({ tab: 'CommunityTab', screen: 'Community' }, { currentRouteName: 'Home', currentTabName: 'HomeTab' })).toBe(false);
  });

  test('a tab-only target is showing only on that tab\'s root', () => {
    expect(isAlreadyShowing({ tab: 'HomeTab' }, { currentRouteName: 'HomeTab', currentTabName: 'HomeTab' })).toBe(true);
    expect(isAlreadyShowing({ tab: 'HomeTab' }, { currentRouteName: 'Settings', currentTabName: 'HomeTab' })).toBe(false);
    expect(isAlreadyShowing(null, {})).toBe(false);
  });
});

describe('a hold is for the person it was held for (review of LOC-1027)', () => {
  beforeEach(() => clearHeld());

  test('a tap held after A signed out is not replayed when B signs in, but is for A', () => {
    noteSignedInUser('A');
    holdTapTarget({ tab: 'HomeTab' }, 1);
    expect(takeHeld(2, 'B')).toBeNull();
    holdTapTarget({ tab: 'HomeTab' }, 3);
    expect(takeHeld(4, 'A')).not.toBeNull();
  });

  test('a link is held for its person the same way', () => {
    noteSignedInUser('A');
    holdLinkPath('/progress', 1);
    expect(takeHeld(2, 'B')).toBeNull();
  });

  test('a hold made before anyone had signed in on this phone is the first sign-in\'s', () => {
    holdTapTarget({ tab: 'HomeTab' }, 1);
    expect(takeHeld(2, 'B')).not.toBeNull();
  });

  test('without a user id the owner is not checked (the older callers)', () => {
    noteSignedInUser('A');
    holdTapTarget({ tab: 'HomeTab' }, 1);
    expect(takeHeld(2)).not.toBeNull();
  });
});
