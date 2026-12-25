// Tracker sync: the seam to the native health-store module (TrackerIntake).
// The module is absent in jest and on builds without it, so every call here
// degrades to a safe "unavailable" value and never throws.

import { Platform } from 'react-native';

const NATIVE_MODULE_NAME = 'TrackerIntake';
const CHANGE_EVENT = 'onIntakeChanged';
const UNAVAILABLE = Object.freeze({
  available: false, reason: 'unsupported', hasAccess: null, backgroundAccess: null,
});

export function isSupportedPlatform() {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

function getNative() {
  if (!isSupportedPlatform()) return null;
  try {
    // eslint-disable-next-line global-require
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return requireOptionalNativeModule(NATIVE_MODULE_NAME) ?? null;
  } catch (_) {
    return null;
  }
}

async function call(name, args, fallback) {
  const native = getNative();
  if (!native) return fallback;
  try {
    return await native[name](...args);
  } catch (_) {
    return fallback;
  }
}

// A module that is there but failed to answer says nothing about the phone.
const UNKNOWN = Object.freeze({ ...UNAVAILABLE, reason: 'unknown' });

export async function getStatus() {
  return (await call('getStatus', [], getNative() ? UNKNOWN : UNAVAILABLE)) ?? UNAVAILABLE;
}

export async function requestAccess() {
  return (await call('requestAccess', [], false)) === true;
}

export async function openHealthSettings() {
  return (await call('openHealthSettings', [], false)) === true;
}

export async function setBackgroundEnabled(on) {
  return (await call('setBackgroundEnabled', [!!on], false)) === true;
}

// Why a read failed, as codes and class names only: never the error's words,
// which are the health store's own. `locked` is Apple Health refusing because
// the phone is locked. The words are matched for builds whose native module
// sends neither a domain nor a code.
function describeReadError(error) {
  const text = String(error?.message ?? '');
  const nativeCode = typeof error?.code === 'string' ? error.code : null;
  const apple = /\[([A-Za-z0-9_.]+):(-?\d+)\]/.exec(text);
  const thrown = /\b((?:java|javax|android|androidx|kotlin)\.[\w.]*(?:Exception|Error))\b/.exec(text);
  const errorDomain = apple?.[1] ?? thrown?.[1] ?? null;
  const errorCode = apple?.[2] ?? null;
  const locked = nativeCode === 'ERR_TRACKER_LOCKED'
    || (errorDomain === 'com.apple.healthkit' && errorCode === '6')
    || /protected health data is inaccessible/i.test(text);
  return { locked, nativeCode, errorDomain, errorCode };
}

/**
 * null when there is no native module, `{ failure }` when the store could not
 * be read; either way the caller keeps its old cursor.
 */
export async function readChanges(cursor, sinceMs) {
  const native = getNative();
  if (!native) return null;
  try {
    return await native.readChanges(cursor ?? null, sinceMs);
  } catch (e) {
    return { failure: describeReadError(e) };
  }
}

/** Calls `fn` when the store reports a change; returns the unsubscribe. */
export function addIntakeChangeListener(fn) {
  const none = () => {};
  const native = getNative();
  if (!native || typeof fn !== 'function') return none;
  try {
    const subscription = native.addListener(CHANGE_EVENT, () => fn());
    return () => {
      try { subscription?.remove?.(); } catch (_) { /* already gone */ }
    };
  } catch (_) {
    return none;
  }
}
