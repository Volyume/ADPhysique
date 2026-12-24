/**
 * exerciseThumbs: the small still of an exercise shown in lists (ExerciseThumb).
 * The stills sit beside the videos on the `exercise-loops` branch, cut from them by
 * .github/workflows/exercise-thumbnails.yml, named by the same key (loopKey). `thumbs.json` lists them:
 * each value is a short hash of the file and goes in its address, so a replaced still is a new picture to the phone.
 *
 * Answers are given at once from the index in memory, so a list row never waits and a reused row never shows the last
 * exercise. No index, no entry, offline or a custom exercise all answer null and the row keeps its placeholder.
 * expo-image downloads and keeps the pictures (the phone may clear that cache). Requests are plain public file reads.
 */
import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Image } from 'expo-image';
import { LOOPS_BASE_URL, loopKey, onUnmeteredNetwork, planExercises } from './exerciseLoops';

export const THUMBS_TTL_MS = 12 * 60 * 60 * 1000;
// After a miss (offline, or no stills published yet) the next need asks again, but not on every row.
export const THUMBS_RETRY_MS = 60 * 1000;
const TIMEOUT_MS = 8000;
const PREFETCH_KEY = '@volyume_exercise_thumb_prefetch';

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const validIndex = (value) => isObject(value) && value.version === 1 && isObject(value.thumbs);
const indexFile = () => (FileSystem.cacheDirectory ? `${FileSystem.cacheDirectory}exercise-thumbs.json` : null);

let index = null;
let fetchedAt = 0;
let triedAt = 0;
let storedRead = false;
let job = null;
const listeners = new Set();

function setIndex(next, at) {
  index = next;
  fetchedAt = at;
  listeners.forEach((listener) => listener());
}

async function readStored() {
  storedRead = true;
  try {
    const stored = JSON.parse(await FileSystem.readAsStringAsync(indexFile()));
    if (Number.isFinite(stored?.fetchedAt) && validIndex(stored.index)) setIndex(stored.index, stored.fetchedAt);
  } catch (_) { /* none kept yet */ }
}

async function refresh() {
  if (!indexFile()) return;
  if (!storedRead) await readStored();
  const age = Date.now() - fetchedAt;
  if (index && age >= 0 && age < THUMBS_TTL_MS) return;
  if (Math.abs(Date.now() - triedAt) < THUMBS_RETRY_MS) return;
  triedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${LOOPS_BASE_URL}/thumbs.json`, { signal: controller.signal });
    const next = response?.ok ? await response.json() : null;
    if (!validIndex(next)) return;
    setIndex(next, Date.now());
    await FileSystem.writeAsStringAsync(indexFile(), JSON.stringify({ fetchedAt, index: next }));
  } catch (_) {
    // Offline or unreadable: the index already held stands.
  } finally {
    clearTimeout(timer);
  }
}

/** Read or refresh the index; one at a time. Never throws. */
export function loadThumbIndex() {
  if (!job) job = refresh().catch(() => {}).finally(() => { job = null; });
  return job;
}

/** The still's address for this exercise and theme, or null when the index lists none. */
export function thumbUrl(exercise, theme, from = index) {
  const key = from ? loopKey(exercise, theme) : null;
  if (!key) return null;
  const side = theme === 'light' ? 'light' : 'dark';
  const slug = key.slice(0, -(side.length + 1));
  const hash = Object.prototype.hasOwnProperty.call(from.thumbs, slug) ? from.thumbs[slug]?.[side] : null;
  return typeof hash === 'string' && /^[0-9a-f]{4,64}$/.test(hash) ? `${LOOPS_BASE_URL}/thumbs/${key}.webp?v=${hash}` : null;
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const current = () => index;

/** The still's address, re-read when the index arrives. */
export function useThumbUrl(exercise, theme) {
  const held = useSyncExternalStore(subscribe, current, current);
  useEffect(() => {
    // Started and not waited for, so not under Jest (as the plan prefetch in database.js): tests call loadThumbIndex.
    if (typeof process !== 'undefined' && process.env?.JEST_WORKER_ID) return;
    loadThumbIndex();
  }, []);
  return thumbUrl(exercise, theme, held);
}

/** Fetch the plan's stills for the theme in use on Wi-Fi, at most once a day per plan and theme. Never throws. */
export async function prefetchPlanThumbs(planId, theme) {
  try {
    const stamp = `${new Date().toDateString()}|${planId}|${theme}`;
    if (await AsyncStorage.getItem(PREFETCH_KEY) === stamp || !await onUnmeteredNetwork()) return;
    await loadThumbIndex();
    const urls = (await planExercises(planId)).map((exercise) => thumbUrl(exercise, theme)).filter(Boolean);
    // Nothing listed or a failed download is not stamped, so the next foreground tries again.
    if (urls.length && await Image.prefetch(urls, 'disk')) await AsyncStorage.setItem(PREFETCH_KEY, stamp);
  } catch (_) { /* a convenience: a row still fetches its own picture */ }
}
