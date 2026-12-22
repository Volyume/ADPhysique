// Tracker sync: what the person's phones share. Which install syncs (and which
// tracker it follows), and which synced rows sync itself removed. Both live in
// the account's preferences (sync/trackerPrefs.js). An on-device account has
// one phone, so it keeps them here only.
//
// Marks, by diary row id:
//   'sync'  sync removed the row (a meal that left the tracker, or "Stop and
//           remove it"), so it may come back;
//   'back'  it came back, so a later removal is the person's;
//   'gone'  the person removed this meal under an earlier key.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { ownerKey, marksKey } from '../../sync/trackerPrefs';

const INSTALL_KEY = 'volyume_tracker_install_id';
// Never carried to another phone by a backup, and kept through sign-out.
const KEY_OPTS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

// Throws while the keychain cannot be read, so no second id is ever made then.
async function installId() {
  const stored = await SecureStore.getItemAsync(INSTALL_KEY, KEY_OPTS);
  if (stored) return stored;
  const id = Crypto.randomUUID();
  await SecureStore.setItemAsync(INSTALL_KEY, id, KEY_OPTS);
  return id;
}

export function isLocalAccount() {
  try {
    // eslint-disable-next-line global-require
    return !!require('../../../store/useAppStore').default.getState()?.user?.isLocal;
  } catch (_) {
    return false;
  }
}

async function readJson(key) {
  try {
    return JSON.parse(await AsyncStorage.getItem(key)) ?? null;
  } catch (_) {
    return null;
  }
}

/** The tracker some phone is following, or null. As last pulled. */
export async function followedTracker(userId) {
  const record = await readJson(ownerKey(userId));
  return record?.device ? record.tracker ?? null : null;
}

/**
 * 'mine', 'other', 'stopped' (someone turned sync off) or 'free' (never set).
 * Only as fresh as the last pull of the record.
 */
export async function ownership(userId) {
  const record = await readJson(ownerKey(userId));
  if (!record) return { who: 'free', tracker: null };
  if (!record.device) return { who: 'stopped', tracker: null };
  const mine = record.device === await installId();
  return { who: mine ? 'mine' : 'other', tracker: record.tracker ?? null };
}

async function writeRecord(userId, record) {
  const key = ownerKey(userId);
  const value = JSON.stringify(record);
  if (isLocalAccount()) {
    await AsyncStorage.setItem(key, value);
    return true;
  }
  // eslint-disable-next-line global-require
  return require('../../sync').writeTrackerPref(userId, key, value);
}

/** This phone syncs, following `tracker`. False if it could not be recorded. */
export async function claim(userId, tracker) {
  return writeRecord(userId, { device: await installId(), tracker: tracker ?? null });
}

/** Nobody syncs. */
export async function unclaim(userId) {
  return writeRecord(userId, { device: null, tracker: null });
}

export async function readMarks(userId) {
  const marks = await readJson(marksKey(userId)) ?? {};
  return new Map(Object.entries(marks).map(([id, m]) => [id, m[1]]));
}

export async function setMarks(userId, ids, state) {
  if (ids.length === 0) return;
  const marks = await readJson(marksKey(userId)) ?? {};
  const now = Date.now();
  // Later than the mark it replaces, whatever the other phone's clock said.
  for (const id of ids) marks[id] = [Math.max(now, (marks[id]?.[0] ?? 0) + 1), state];
  await AsyncStorage.setItem(marksKey(userId), JSON.stringify(marks));
}
