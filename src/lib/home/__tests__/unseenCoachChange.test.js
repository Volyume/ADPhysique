/**
 * unseenCoachChange.test — Item 6 (D141).
 *
 * What this suite pins and why:
 *  1. No time expiry: an output far older than 7 days is still "unseen"
 *     when it is newer than the viewed marker (the whole point of the fix
 *     -- the old mirror expired this on a clock).
 *  2. Viewing clears it: once the marker's weekStart matches (or exceeds)
 *     the latest output's weekStart, the badge is gone.
 *  3. A held/incomplete decision never lights the badge, matching the
 *     existing coach-banner rule.
 *  4. The loading guard: while the marker hasn't loaded, this resolver
 *     answers false so a caller that forgets to special-case "loading"
 *     fails safe to "no badge" rather than a flash of "unread".
 */
import { resolveHasUnseenCoachChange, COACH_OUTPUT_VIEWED_KEY_FOR } from '../unseenCoachChange';

const WEEK_1 = 1_800_000_000_000; // an arbitrary Monday-anchored weekStart
const WEEK_2 = WEEK_1 + 7 * 86400000;

describe('COACH_OUTPUT_VIEWED_KEY_FOR', () => {
  test('namespaces by user id', () => {
    expect(COACH_OUTPUT_VIEWED_KEY_FOR('user-1')).toBe('@volyume_coach_output_viewed_user-1');
    expect(COACH_OUTPUT_VIEWED_KEY_FOR('user-2')).toBe('@volyume_coach_output_viewed_user-2');
    expect(COACH_OUTPUT_VIEWED_KEY_FOR(undefined)).toBe('@volyume_coach_output_viewed_anon');
    expect(COACH_OUTPUT_VIEWED_KEY_FOR(null)).toBe('@volyume_coach_output_viewed_anon');
  });
});

describe('resolveHasUnseenCoachChange', () => {
  test('never seen: unread, no time expiry even for a very old output', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: { weekStart: WEEK_1 },
      latestDecisionComplete: true,
      viewedWeekStart: null,
      markerLoaded: true,
    })).toBe(true);
  });

  test('viewed marker equals the latest output week: read, no badge', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: { weekStart: WEEK_1 },
      latestDecisionComplete: true,
      viewedWeekStart: WEEK_1,
      markerLoaded: true,
    })).toBe(false);
  });

  test('viewed marker is a later week than the latest output: read, no badge', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: { weekStart: WEEK_1 },
      latestDecisionComplete: true,
      viewedWeekStart: WEEK_2,
      markerLoaded: true,
    })).toBe(false);
  });

  test('a NEW output lands after the last viewed week: unread again', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: { weekStart: WEEK_2 },
      latestDecisionComplete: true,
      viewedWeekStart: WEEK_1,
      markerLoaded: true,
    })).toBe(true);
  });

  test('incomplete/held decision never lights the badge, regardless of marker', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: { weekStart: WEEK_1 },
      latestDecisionComplete: false,
      viewedWeekStart: null,
      markerLoaded: true,
    })).toBe(false);
  });

  test('no output at all: no badge', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: null,
      latestDecisionComplete: false,
      viewedWeekStart: null,
      markerLoaded: true,
    })).toBe(false);
  });

  test('marker not yet loaded: resolver answers false (caller must hold the previous value, not treat this as the real answer)', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: { weekStart: WEEK_1 },
      latestDecisionComplete: true,
      viewedWeekStart: null,
      markerLoaded: false,
    })).toBe(false);
  });

  test('latest output missing a usable weekStart: no badge rather than a crash', () => {
    expect(resolveHasUnseenCoachChange({
      latestOutput: { weekStart: undefined },
      latestDecisionComplete: true,
      viewedWeekStart: null,
      markerLoaded: true,
    })).toBe(false);
  });

  // F-071 (owner answer 11 Dec 2026, LOC-1218): viewing a decision no longer clears the badge while a change
  // in it still waits for its Apply; applying or turning it down does.
  test('F-071: a viewed decision with a change still waiting keeps the badge lit until applied or turned down', () => {
    const { decisionChangeState } = require('../../coachOutput/applyAll');
    const output = { weekStart: WEEK_1, volumeSignal: 0, adjustments: { calories: { change: -150 } } };
    const badge = (o) => resolveHasUnseenCoachChange({
      latestOutput: o,
      latestDecisionComplete: true,
      viewedWeekStart: WEEK_1,
      markerLoaded: true,
      pendingApply: decisionChangeState(o, { liveWeekStartMs: WEEK_1, offered: ['calories'] }).pending.length > 0,
      safetyClear: true,
    });
    expect(badge(output)).toBe(true);
    expect(badge({ ...output, appliedAdjustments: { calories: {} } })).toBe(false);
    expect(badge({ ...output, declinedAdjustments: { calories: {} } })).toBe(false);
    // The waiting change never lights the badge for a held or incomplete decision, or before the marker loads.
    expect(resolveHasUnseenCoachChange({ latestOutput: output, latestDecisionComplete: false, viewedWeekStart: WEEK_1, markerLoaded: true, pendingApply: true })).toBe(false);
    expect(resolveHasUnseenCoachChange({ latestOutput: output, latestDecisionComplete: true, viewedWeekStart: WEEK_1, markerLoaded: false, pendingApply: true })).toBe(false);
  });

  // LOC-1218 review: the badge stayed lit under calm mode or an open ED flag for a change the screen
  // itself will not name, and for a change the screen draws no Apply for (a floor hold).
  test('F-071: a waiting change lights the badge only when the safety state is known to be clear', () => {
    const lit = (over) => resolveHasUnseenCoachChange({
      latestOutput: { weekStart: WEEK_1 }, latestDecisionComplete: true, viewedWeekStart: WEEK_1, markerLoaded: true,
      pendingApply: true, ...over,
    });
    expect(lit({ safetyClear: true })).toBe(true);
    expect(lit({ safetyClear: false })).toBe(false);
    expect(lit({})).toBe(false); // unknown safety state fails closed
  });
  test('F-071: a floor-held calorie change (no Apply offered) does not keep the badge lit', () => {
    const { decisionChangeState } = require('../../coachOutput/applyAll');
    const output = { weekStart: WEEK_1, volumeSignal: 0, adjustments: { calories: { change: -150 } } };
    expect(decisionChangeState(output, { liveWeekStartMs: WEEK_1, offered: [] }).pending).toEqual([]);
    expect(decisionChangeState(output, { liveWeekStartMs: WEEK_1 }).pending).toEqual([]);
  });
  test('the offer record is read only for its own decision', () => {
    const { readOfferedApplyKeys } = require('../unseenCoachChange');
    expect(readOfferedApplyKeys(JSON.stringify({ weekStart: WEEK_1, keys: ['calories'] }), WEEK_1)).toEqual(['calories']);
    expect(readOfferedApplyKeys(JSON.stringify({ weekStart: WEEK_1 - 1, keys: ['calories'] }), WEEK_1)).toBeNull();
    expect(readOfferedApplyKeys('{bad', WEEK_1)).toBeNull();
    expect(readOfferedApplyKeys(null, WEEK_1)).toBeNull();
  });
  test('F-071: Today passes the waiting state of the latest decision to the badge', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../../screens/HomeScreen.js'), 'utf8');
    expect(src).toMatch(/pendingApply: decisionChangeState\(latestCoachOutput, \{/);
    expect(src).toMatch(/offered: readOfferedApplyKeys\(coachOfferedRaw, latestCoachOutput\?\.weekStart\)/);
    expect(src).toMatch(/safetyClear: !!firstReviewFacts && firstReviewFacts\.edFlagOpen === false/);
  });
});
