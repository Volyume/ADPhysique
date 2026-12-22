/**
 * exerciseLoops: the silent 6-second demonstration loops shown in the Guide
 * (register D246). One file per exercise and theme, `<slug>-dark.mp4` or
 * `<slug>-light.mp4`, in the public Supabase storage bucket `exercise-loops`.
 *
 * Downloaded once and played from the phone's cache. Everything here degrades
 * to "no loop": no Supabase URL, no bucket, no file, no network or a custom
 * exercise all answer null and nothing throws. Nothing about the person is
 * sent: the request is a plain public file read.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { CORPUS_BY_NAME } from './exerciseCorpus/index.js';

const BUCKET = 'exercise-loops';
// The same build-time value src/lib/supabase.js creates its client from.
const SUPABASE_URL = String(process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');

export const LOOPS_BASE_URL = /^https?:\/\//.test(SUPABASE_URL)
  ? `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}`
  : null;

export const MISS_TTL_MS = 24 * 60 * 60 * 1000;
const MISS_KEY = '@volyume_exercise_loop_misses';
const PREFETCH_KEY = '@volyume_exercise_loop_prefetch';

/** File slug for a built-in exercise name, a retired name answering with its survivor's; null otherwise. */
export function loopSlug(name) {
  let entry = name ? CORPUS_BY_NAME.get(name) : null;
  if (entry?.retiredInto) entry = CORPUS_BY_NAME.get(entry.retiredInto);
  if (!entry?.name) return null;
  return entry.name.toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || null;
}

const themeKey = (theme) => (theme === 'light' ? 'light' : 'dark');

function loopFile(exercise, theme) {
  if (!exercise || exercise.isCustom === 1 || exercise.isCustom === true || exercise.is_custom === 1) return null;
  const slug = loopSlug(exercise.name);
  return slug ? `${slug}-${themeKey(theme)}.mp4` : null;
}

export function loopUrl(exercise, theme) {
  const file = loopFile(exercise, theme);
  return file && LOOPS_BASE_URL ? `${LOOPS_BASE_URL}/${file}` : null;
}

const cacheDir = () => (FileSystem.cacheDirectory ? `${FileSystem.cacheDirectory}${BUCKET}/` : null);

function localPath(exercise, theme) {
  const dir = cacheDir();
  const file = loopFile(exercise, theme);
  return dir && file && LOOPS_BASE_URL ? `${dir}${file}` : null;
}

/** The cached file's uri, or null. */
export async function getCachedLoop(exercise, theme) {
  try {
    const path = localPath(exercise, theme);
    if (!path) return null;
    const info = await FileSystem.getInfoAsync(path);
    return info?.exists ? path : null;
  } catch (_) {
    return null;
  }
}

/** Drop a cached file that would not play, so the next open fetches it again. */
export async function discardLoop(exercise, theme) {
  try {
    const path = localPath(exercise, theme);
    if (path) await FileSystem.deleteAsync(path, { idempotent: true });
  } catch (_) { /* the next open tries again */ }
}

async function readMisses() {
  try {
    const parsed = JSON.parse((await AsyncStorage.getItem(MISS_KEY)) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

async function recordMiss(file) {
  try {
    const misses = await readMisses();
    misses[file] = Date.now();
    await AsyncStorage.setItem(MISS_KEY, JSON.stringify(misses));
  } catch (_) { /* worst case the file is asked for again */ }
}

/** True when the server said there is no such loop within the last 24 hours. */
export async function isKnownMiss(exercise, theme) {
  const file = loopFile(exercise, theme);
  if (!file) return false;
  const at = (await readMisses())[file];
  return typeof at === 'number' && Date.now() - at < MISS_TTL_MS;
}

export async function isOffline() {
  try {
    // eslint-disable-next-line global-require
    const NetInfo = require('@react-native-community/netinfo').default;
    return (await NetInfo.fetch())?.isConnected === false;
  } catch (_) {
    return false;
  }
}

const inFlight = new Map();

async function download(url, path, file) {
  const part = `${path}.part`;
  try {
    await FileSystem.makeDirectoryAsync(cacheDir(), { intermediates: true }).catch(() => {});
    const result = await FileSystem.downloadAsync(url, part);
    if (result?.status === 200) {
      // Only a whole file ever takes the playable name.
      await FileSystem.moveAsync({ from: part, to: path });
      return path;
    }
    // Supabase storage answers a missing public object (or bucket) with 400 or 404.
    if (result?.status === 404 || result?.status === 400) await recordMiss(file);
  } catch (_) { /* offline or a failed write: nothing is remembered */ }
  await FileSystem.deleteAsync(part, { idempotent: true }).catch(() => {});
  return null;
}

/** The cached loop, downloading it first if need be. Resolves null when there is none. */
export async function ensureLoop(exercise, theme) {
  try {
    const cached = await getCachedLoop(exercise, theme);
    if (cached) return cached;
    const path = localPath(exercise, theme);
    if (!path || await isKnownMiss(exercise, theme)) return null;
    if (!inFlight.has(path)) {
      const job = download(loopUrl(exercise, theme), path, loopFile(exercise, theme))
        .finally(() => inFlight.delete(path));
      inFlight.set(path, job);
    }
    return await inFlight.get(path);
  } catch (_) {
    return null;
  }
}

// Wi-Fi (or a cable) that the phone does not report as metered. NetInfo does not expose low data mode itself.
async function onUnmeteredNetwork() {
  try {
    // eslint-disable-next-line global-require
    const NetInfo = require('@react-native-community/netinfo').default;
    const state = await NetInfo.fetch();
    return state?.isConnected === true
      && (state.type === 'wifi' || state.type === 'ethernet')
      && state.details?.isConnectionExpensive !== true;
  } catch (_) {
    return false;
  }
}

/** Fetch loops one at a time on an unmetered network. False when the network ruled it out. Never throws. */
export async function prefetchLoops(exercises, theme) {
  try {
    for (const exercise of exercises || []) {
      // Asked before every file: a walk out of Wi-Fi range stops the run.
      if (!await onUnmeteredNetwork()) return false;
      await ensureLoop(exercise, theme);
    }
    return true;
  } catch (_) {
    return false;
  }
}

let prefetching = false;

/** The active plan's loops for the theme in use, at most once a day per plan and theme. Never throws. */
export async function prefetchActivePlanLoops(userId) {
  if (!LOOPS_BASE_URL || !userId || prefetching) return;
  prefetching = true;
  try {
    /* eslint-disable global-require */
    const { getActivePlan, getRoutinesForPlan, getRoutineExercisesWithDetails } = require('./database');
    const useAppStore = require('../store/useAppStore').default;
    const { resolveTheme } = require('../styles/theme');
    /* eslint-enable global-require */
    const plan = await getActivePlan(userId);
    if (!plan?.id) return;
    const theme = themeKey(resolveTheme(useAppStore.getState().accessibility || {}).resolvedTheme);
    const stamp = `${new Date().toDateString()}|${plan.id}|${theme}`;
    if (await AsyncStorage.getItem(PREFETCH_KEY) === stamp) return;
    const byName = new Map();
    for (const routine of await getRoutinesForPlan(plan.id)) {
      for (const row of await getRoutineExercisesWithDetails(routine.id)) {
        if (row.exercise?.name) byName.set(row.exercise.name, row.exercise);
      }
    }
    // A run the network refused is not stamped, so the next foreground on Wi-Fi does it.
    if (byName.size && await prefetchLoops([...byName.values()], theme)) {
      await AsyncStorage.setItem(PREFETCH_KEY, stamp);
    }
  } catch (_) {
    // Prefetch is a convenience: the Guide still downloads on open.
  } finally {
    prefetching = false;
  }
}
