/**
 * exerciseLoops: the silent demonstration loops shown in the Guide (register
 * D246). One file per exercise and theme, listed in `manifest.json` beside
 * them; the app asks for nothing the manifest does not list.
 *
 * Downloaded once and played from the phone's cache. Everything here degrades
 * to "no loop": no manifest, no entry, a flagged entry, no network or a custom
 * exercise all answer null and nothing throws. Nothing about the person is
 * sent: the requests are plain public file reads.
 */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { CORPUS_BY_NAME } from './exerciseCorpus/index.js';

// The founder publishes the loops on the `exercise-loops` branch. Any static
// host serving the same layout (manifest.json and v1/) can be swapped in here.
export const LOOPS_BASE_URL = 'https://raw.githubusercontent.com/Volyume/adphysique/exercise-loops';

export const MANIFEST_TTL_MS = 12 * 60 * 60 * 1000;
const MANIFEST_TIMEOUT_MS = 8000;
const PREFETCH_KEY = '@volyume_exercise_loop_prefetch';
// The exercises whose Guide has been opened, oldest first.
const GUIDE_SEEN_KEY = '@volyume_exercise_guide_seen';
const GUIDE_SEEN_MAX = 2000;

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

function exerciseSlug(exercise) {
  if (!exercise || exercise.isCustom === 1 || exercise.isCustom === true || exercise.is_custom === 1) return null;
  return loopSlug(exercise.name);
}

/** Names the exercise and theme a loop is wanted for; null when there can be none. */
export function loopKey(exercise, theme) {
  const slug = exerciseSlug(exercise);
  return slug ? `${slug}-${themeKey(theme)}` : null;
}

const cacheDir = () => (FileSystem.cacheDirectory ? `${FileSystem.cacheDirectory}exercise-loops/` : null);

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const validManifest = (value) => isObject(value) && Number.isFinite(value.version) && isObject(value.exercises);
// Only a plain relative file under v1/: no scheme, query or parent step.
const validPath = (path) => typeof path === 'string'
  && /^v1\/[A-Za-z0-9_./-]+\.mp4$/.test(path) && !path.includes('..');

let memo = null; // { fetchedAt, manifest }
let manifestJob = null;

/** The manifest held in memory or on disk, however old; null when there is none. */
async function storedManifest() {
  if (!memo) {
    try {
      const stored = JSON.parse(await FileSystem.readAsStringAsync(`${cacheDir()}manifest.json`));
      if (Number.isFinite(stored?.fetchedAt)) memo = stored;
    } catch (_) { /* none cached yet */ }
  }
  return validManifest(memo?.manifest) ? memo.manifest : null;
}

async function refreshManifest() {
  const dir = cacheDir();
  if (!dir) return null;
  let manifest = await storedManifest();
  const age = memo ? Date.now() - memo.fetchedAt : Infinity;
  if (age >= 0 && age < MANIFEST_TTL_MS) return manifest;

  let timer = null;
  try {
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), MANIFEST_TIMEOUT_MS);
    const response = await fetch(`${LOOPS_BASE_URL}/manifest.json`, { signal: controller.signal });
    if (response?.ok) {
      const next = await response.json();
      if (validManifest(next)) manifest = next;
    }
    // The host answered, so it is not asked again for 12 hours.
    memo = { fetchedAt: Date.now(), manifest };
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
    await FileSystem.writeAsStringAsync(`${dir}manifest.json`, JSON.stringify(memo));
  } catch (_) {
    // Offline or unreadable: the cached manifest stands and the next need tries again.
  } finally {
    clearTimeout(timer);
  }
  return manifest;
}

/** The manifest, fetched if 12 hours old or never held; null when there is none. Never throws. */
function loadManifest() {
  if (!manifestJob) {
    manifestJob = refreshManifest()
      .catch(() => null)
      .finally(() => { manifestJob = null; });
  }
  return manifestJob;
}

/** The theme's file path for a listed, unflagged loop; null otherwise. */
function listedPath(manifest, slug, theme) {
  const entry = manifest?.exercises[slug];
  if (!isObject(entry) || entry.review) return null;
  const path = entry[themeKey(theme)];
  return validPath(path) ? path : null;
}

/** Where a listed loop comes from and is kept; null when there is none. */
async function loopSource(exercise, theme) {
  const slug = exerciseSlug(exercise);
  const dir = cacheDir();
  if (!slug || !dir) return null;
  const manifest = await loadManifest();
  const path = listedPath(manifest, slug, theme);
  if (!path) return null;
  // The version and path are in the name, so a change of either is a new file.
  // A slug never holds "--", so the prefix matches this exercise and theme only.
  const prefix = `${slug}--${themeKey(theme)}--`;
  const name = `${prefix}${manifest.version}--${path.replace(/\//g, '_')}`;
  return { url: `${LOOPS_BASE_URL}/${path}`, file: `${dir}${name}`, dir, prefix, name };
}

async function cachedFile(source) {
  if (!source) return null;
  const info = await FileSystem.getInfoAsync(source.file);
  return info?.exists ? source.file : null;
}

/** The cached file's uri, or null. */
export async function getCachedLoop(exercise, theme) {
  try {
    return await cachedFile(await loopSource(exercise, theme));
  } catch (_) {
    return null;
  }
}

/** Drop a cached file that would not play, so the next open fetches it again. */
export async function discardLoop(exercise, theme) {
  try {
    const source = await loopSource(exercise, theme);
    if (source) await FileSystem.deleteAsync(source.file, { idempotent: true });
  } catch (_) { /* the next open tries again */ }
}

/** Delete the files an earlier manifest left for this exercise and theme. */
async function deleteStale({ dir, prefix, name }) {
  try {
    for (const other of await FileSystem.readDirectoryAsync(dir)) {
      if (other !== name && other.startsWith(prefix)) {
        await FileSystem.deleteAsync(`${dir}${other}`, { idempotent: true });
      }
    }
  } catch (_) { /* a leftover file is harmless and the OS may clear the cache */ }
}

async function readGuideSeen() {
  const parsed = JSON.parse((await AsyncStorage.getItem(GUIDE_SEEN_KEY)) || '[]');
  return Array.isArray(parsed) ? parsed : [];
}

let seenWrite = Promise.resolve();
// Markers on screen (the logger stays mounted under the Guide), told when one is used up.
const seenListeners = new Set();

// One write at a time, so two exercises opened quickly both stay recorded.
function markGuideSeen(slug) {
  seenListeners.forEach((listener) => listener(slug));
  seenWrite = seenWrite.then(async () => {
    const seen = await readGuideSeen().catch(() => []);
    if (seen.includes(slug)) return;
    await AsyncStorage.setItem(GUIDE_SEEN_KEY, JSON.stringify([...seen, slug].slice(-GUIDE_SEEN_MAX)));
  }).catch(() => {});
  return seenWrite;
}

// Answers from the cached manifest at once, refreshing it behind; waits only when none is held.
async function isLoopListed(slug, theme) {
  let manifest = await storedManifest();
  if (manifest) loadManifest();
  else manifest = await loadManifest();
  return !!listedPath(manifest, slug, theme);
}

/**
 * True while a door to the Guide should be marked: this exercise has a loop and
 * its Guide has never been opened with one there. Showing the Guide then records
 * it for good; opening it before a loop exists does not.
 */
export function useNewLoopMarker(exercise, theme, guideShowing) {
  const slug = exerciseSlug(exercise);
  const key = slug ? `${slug}-${themeKey(theme)}` : null;
  const [markedKey, setMarkedKey] = useState(null);

  useEffect(() => {
    if (!slug) return undefined;
    let cancelled = false;
    const onSeen = (seen) => {
      if (seen !== slug) return;
      cancelled = true;
      setMarkedKey(null);
    };
    seenListeners.add(onSeen);
    (async () => {
      try {
        if (!await isLoopListed(slug, theme)) return;
        // Recorded even if the person has already moved on: the Guide was opened.
        if (guideShowing) { markGuideSeen(slug); return; }
        await seenWrite;
        const seen = await readGuideSeen();
        if (!cancelled && !seen.includes(slug)) setMarkedKey(key);
      } catch (_) { /* no marker */ }
    })();
    return () => { cancelled = true; seenListeners.delete(onSeen); };
  }, [slug, key, theme, guideShowing]);

  return !guideShowing && !!key && markedKey === key;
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

async function download(source) {
  const part = `${source.file}.part`;
  try {
    await FileSystem.makeDirectoryAsync(source.dir, { intermediates: true }).catch(() => {});
    const result = await FileSystem.downloadAsync(source.url, part);
    if (result?.status === 200) {
      // Only a whole file ever takes the playable name.
      await FileSystem.moveAsync({ from: part, to: source.file });
      await deleteStale(source);
      return source.file;
    }
  } catch (_) { /* offline or a failed write: the next need tries again */ }
  await FileSystem.deleteAsync(part, { idempotent: true }).catch(() => {});
  return null;
}

/** The cached loop, downloading it first if need be. Resolves null when there is none. */
export async function ensureLoop(exercise, theme) {
  try {
    const source = await loopSource(exercise, theme);
    if (!source) return null;
    const cached = await cachedFile(source);
    if (cached) return cached;
    if (!inFlight.has(source.file)) {
      const job = download(source).finally(() => inFlight.delete(source.file));
      inFlight.set(source.file, job);
    }
    return await inFlight.get(source.file);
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

/** Fetch loops one at a time on an unmetered network. False when the network or a missing manifest ruled it out. Never throws. */
export async function prefetchLoops(exercises, theme) {
  try {
    for (const exercise of exercises || []) {
      // Asked before every file: a walk out of Wi-Fi range stops the run.
      if (!await onUnmeteredNetwork() || !await loadManifest()) return false;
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
  if (!userId || prefetching) return;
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
    // A refused run is not stamped, so the next foreground on Wi-Fi does it.
    if (byName.size && await prefetchLoops([...byName.values()], theme)) {
      await AsyncStorage.setItem(PREFETCH_KEY, stamp);
    }
  } catch (_) {
    // Prefetch is a convenience: the Guide still downloads on open.
  } finally {
    prefetching = false;
  }
}
