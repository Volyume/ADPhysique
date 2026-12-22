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

/** null when the store could not be read; the caller keeps its old cursor. */
export async function readChanges(cursor, sinceMs) {
  return call('readChanges', [cursor ?? null, sinceMs], null);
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
