/**
 * pendingTarget - F-036 (LOC-1027): a tapped notification or an opened link is
 * never dropped because the app was not ready for it.
 *
 * Before, a notification tap retried the navigation 20 times at 150 ms and then
 * gave up silently, and a link opened before sign-in or in the middle of
 * onboarding or the consent gate was lost, so the person landed on Today with
 * no explanation. Now a target that cannot be opened yet is HELD here (one
 * slot: the latest intent wins, an older one is no longer what the person
 * meant) and the navigator replays it the moment the app is ready: signed in,
 * first run complete, the Article 9 consent granted, the navigator mounted.
 * The consent gate is not touched: nothing is replayed before it has passed.
 *
 * In memory only, on purpose. A held target is a recent intent of this session;
 * it expires after MAX_AGE_MS so an old tap never throws a person somewhere an
 * hour later. The same shape as the challenge and password-recovery holds in
 * RootNavigator (stashChallengePath, passwordRecoveryState).
 *
 * Pure apart from the one module-level slot. No navigation, no I/O.
 */

export const MAX_AGE_MS = 30 * 60 * 1000;

let held = null; // { kind: 'tap', target, at, owner? } | { kind: 'link', path, at, owner? }
let linksReady = false;
// The last person signed in on this phone in this session. A hold remembers it, so a tap held for A (A signed out,
// the app waiting at sign-in) is not replayed for B who signs in next: it was A's notification, not B's.
let lastUserId;

/** The navigator tells this who is signed in whenever that changes (null or undefined when nobody is). */
export function noteSignedInUser(id) {
  if (id) lastUserId = id;
}

/** Hold a notification tap's target ({ tab, screen, params? }) until the app is ready. */
export function holdTapTarget(target, now = Date.now()) {
  if (!target || typeof target.tab !== 'string') return false;
  held = { kind: 'tap', target, at: now, owner: lastUserId };
  return true;
}

/** Hold an opened link's path until the app is ready. */
export function holdLinkPath(path, now = Date.now()) {
  if (typeof path !== 'string' || !path) return false;
  held = { kind: 'link', path, at: now, owner: lastUserId };
  return true;
}

/**
 * Take (and clear) the held target, or null when there is none, it has gone stale, or it was held for a different
 * signed-in person than `userId` (pass nothing to skip that check). A hold made before anyone had signed in is
 * anyone's: it is the first sign-in's tap.
 */
export function takeHeld(now = Date.now(), userId) {
  const h = held;
  held = null;
  if (!h) return null;
  if (now - h.at > MAX_AGE_MS) return null;
  if (userId && h.owner && h.owner !== userId) return null;
  return h;
}

/** What is held, without taking it (tests and the readiness effect). */
export function peekHeld() {
  return held;
}

export function clearHeld() {
  held = null;
  lastUserId = undefined;
}

/** The navigator says whether the app can open a target now; links are held while it cannot. */
export function setLinksReady(ready) {
  linksReady = !!ready;
}

export function areLinksReady() {
  return linksReady;
}

/**
 * The { tab, screen, params } a React Navigation state (from getStateFromPath)
 * opens: the first tab, and the first screen inside it. Null for anything else.
 */
export function targetFromLinkState(state) {
  const tab = state?.routes?.[0];
  if (!tab || typeof tab.name !== 'string') return null;
  const inner = tab.state?.routes?.[0];
  if (!inner || typeof inner.name !== 'string') return { tab: tab.name };
  return { tab: tab.name, screen: inner.name, ...(inner.params ? { params: inner.params } : {}) };
}

/**
 * True when the navigator is already showing the target, so a replay must not push it a second time
 * (React Navigation may have opened an early link itself).
 * @param {{ tab: string, screen?: string }} target
 * @param {{ currentRouteName?: string|null, currentTabName?: string|null }} where
 */
export function isAlreadyShowing(target, where) {
  if (!target) return false;
  if (target.screen) return where?.currentRouteName === target.screen;
  return where?.currentTabName === target.tab && where?.currentRouteName === target.tab;
}
