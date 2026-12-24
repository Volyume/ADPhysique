/**
 * exerciseLoops: the demonstrations shown in the Guide (register D246, D248).
 * One video file per exercise and theme, listed in `manifest.json` beside
 * them; the app asks for nothing the manifest does not list. An entry is a
 * silent 'loop' (manifest version 1 entries have no `kind` and are loops) or a
 * 'video' with a separate narration file and a cue file of step times. The
 * narration is fetched only when the person turns sound on.
 *
 * Re-rendering: an entry may carry `rev` (a positive whole number), raised when
 * that one exercise is rendered again under the same paths, and its files alone
 * are fetched again. The manifest's `version` is in every file's name, so
 * raising it fetches every file again: keep it for a change of layout only.
 * A file replaced on the branch with no `rev` is invisible to a phone that
 * already holds it: see REPLACED_WITHOUT_REV.
 *
 * Downloaded once and played from the phone's cache. Everything here degrades
 * to "no loop" (or "muted"): no manifest, no entry, a flagged entry, no network or a custom
 * exercise all answer null and nothing throws. Nothing about the person is
 * sent: the requests are plain public file reads.
 */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { CORPUS_BY_NAME } from './exerciseCorpus/index.js';

// The founder publishes the loops on the `exercise-loops` branch. Any static
// host serving the same layout (manifest.json, v1/ and v2/) can be swapped in here.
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

// Exercises whose files were replaced on the branch under the same paths without
// the manifest raising `rev` (found by comparing git blob ids across the branch
// history up to d42b4d4ed, 923 videos). Each counts as one revision on top of the
// manifest's own, so a phone holding the old file fetches the new one. A later
// replacement should raise `rev` in manifest.json instead of being added here.
export const REPLACED_WITHOUT_REV = new Set([
  'adductor-rock-back-kneeling', 'band-y-raise', 'barbell-bench-press', 'cable-front-raise',
  'cable-shoulder-press-standing', 'cheat-curl', 'dumbbell-lateral-raise', 'hanging-leg-raise',
  'hyperextension-back-extension', 'incline-board-sit-up', 'lat-pulldown-wide-grip', 'leg-press',
  'romanian-deadlift-barbell', 'rope-jump', 'sissy-squat', 'sissy-squat-machine',
  'sumo-squat-glute-focus',
]);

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
// Only a plain relative file under v1/ or v2/, of the field's own type: no scheme, query or parent step.
const validPath = (path, extension = 'mp4') => typeof path === 'string'
  && new RegExp(`^v[12]/[A-Za-z0-9_./-]+\\.${extension}$`).test(path) && !path.includes('..');

const STEPS = ['setup', 'execution', 'watch'];

/** The cue file's step times in seconds, or null when it is not one. */
function parseCues(value) {
  if (!isObject(value)) return null;
  const cues = {};
  for (const step of STEPS) {
    const span = value[step];
    if (Array.isArray(span) && Number.isFinite(span[0]) && Number.isFinite(span[1]) && span[0] >= 0 && span[1] > span[0]) {
      cues[step] = [span[0], span[1]];
    }
  }
  return Object.keys(cues).length ? cues : null;
}

/** The step spoken at `seconds` into the video ('setup' | 'execution' | 'watch'), or null. A step owns its start, not its end. */
export function stepAt(cues, seconds) {
  if (!cues || !Number.isFinite(seconds)) return null;
  return STEPS.find((step) => cues[step] && seconds >= cues[step][0] && seconds < cues[step][1]) || null;
}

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

/**
 * A listed entry with a playable file for the theme; null otherwise. A `review` note on an entry is the founder's
 * own note about the film and does not hide it (founder ruling 2026-12-24: every exercise shows its video).
 */
function listedEntry(manifest, slug, theme) {
  const entry = manifest?.exercises[slug];
  if (!isObject(entry)) return null;
  const videoPath = entry[themeKey(theme)];
  if (!validPath(videoPath)) return null;
  const video = entry.kind === 'video';
  return {
    kind: video ? 'video' : 'loop',
    videoPath,
    audioPath: video && validPath(entry.audio, 'm4a') ? entry.audio : null,
    cuesPath: video && validPath(entry.cues, 'json') ? entry.cues : null,
    seconds: Number.isFinite(entry.seconds) && entry.seconds > 0 ? entry.seconds : null,
    // The entry's own revision: raised when this one exercise is rendered again under the same paths.
    rev: (Number.isInteger(entry.rev) && entry.rev > 0 ? entry.rev : 0) + (REPLACED_WITHOUT_REV.has(slug) ? 1 : 0),
  };
}

/** Where one listed file comes from and is kept. */
function fileSource(dir, manifest, prefix, path, rev = 0) {
  // The version, the entry's own revision and the path are in the name, so a change of any is a new file.
  // An entry with no revision keeps the name it always had, so nothing already held is fetched again; a
  // revision re-fetches that one exercise only, and asks for it by a new address so no cache on the way
  // answers with the old file.
  // A slug never holds "--", so the prefix matches this exercise and file only.
  const name = `${prefix}${manifest.version}--${rev ? `r${rev}--` : ''}${path.replace(/\//g, '_')}`;
  return { url: `${LOOPS_BASE_URL}/${path}${rev ? `?rev=${rev}` : ''}`, file: `${dir}${name}`, dir, prefix, name };
}

/** The listed entry with where its files are kept; null when there is none. */
async function listing(exercise, theme) {
  const slug = exerciseSlug(exercise);
  const dir = cacheDir();
  if (!slug || !dir) return null;
  const manifest = await loadManifest();
  const entry = listedEntry(manifest, slug, theme);
  if (!entry) return null;
  return {
    ...entry,
    video: fileSource(dir, manifest, `${slug}--${themeKey(theme)}--`, entry.videoPath, entry.rev),
    cues: entry.cuesPath ? fileSource(dir, manifest, `${slug}--cues--`, entry.cuesPath, entry.rev) : null,
    audio: entry.audioPath ? fileSource(dir, manifest, `${slug}--audio--`, entry.audioPath, entry.rev) : null,
  };
}

async function cachedFile(source) {
  if (!source) return null;
  const info = await FileSystem.getInfoAsync(source.file);
  return info?.exists ? source.file : null;
}

/** The cached file's uri, or null. */
export async function getCachedLoop(exercise, theme) {
  try {
    return await cachedFile((await listing(exercise, theme))?.video);
  } catch (_) {
    return null;
  }
}

/** The step times held in a cached cue file; a file that does not read as one is dropped. */
async function readCues(source) {
  const file = await cachedFile(source);
  if (!file) return null;
  try {
    const cues = parseCues(JSON.parse(await FileSystem.readAsStringAsync(file)));
    if (cues) return cues;
  } catch (_) { /* dropped below */ }
  await FileSystem.deleteAsync(file, { idempotent: true }).catch(() => {});
  return null;
}

/**
 * What is on the phone now for this exercise and theme:
 * `{ kind, videoUri, audioPath, cuesPath, seconds, cues }`, or null when its
 * video is not cached. `audioPath` is the listed path: nothing is fetched here.
 */
export async function getDemonstration(exercise, theme) {
  try {
    const found = await listing(exercise, theme);
    const videoUri = await cachedFile(found?.video);
    if (!videoUri) return null;
    const { kind, audioPath, cuesPath, seconds } = found;
    return { kind, videoUri, audioPath, cuesPath, seconds, cues: await readCues(found.cues) };
  } catch (_) {
    return null;
  }
}

/**
 * What to do when a video that was put up fails for the nth time in a row: 'replay' the same file in a new player
 * (a phone can end a healthy player for reasons that are not the file's), then 'refetch' it once in case the file is
 * bad, then 'giveUp'. Offline a held file is never thrown away, because it could not be fetched back.
 */
export function loopFailureStep(failures, offline) {
  if (failures <= 1) return 'replay';
  return failures === 2 && !offline ? 'refetch' : 'giveUp';
}

/** Drop a cached file that would not play, so the next ask fetches it again. */
export async function discardLoop(exercise, theme) {
  try {
    const found = await listing(exercise, theme);
    if (found) await FileSystem.deleteAsync(found.video.file, { idempotent: true });
  } catch (_) { /* the next open tries again */ }
}

/** The same for a narration file that would not load. */
export async function discardNarration(exercise, theme) {
  try {
    const found = await listing(exercise, theme);
    if (found?.audio) await FileSystem.deleteAsync(found.audio.file, { idempotent: true });
  } catch (_) { /* the next press tries again */ }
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

// The seen list, read from the phone once and then held in memory, so the mark is drawn with the exercise and not after it.
let guideSeen = null;
let guideSeenJob = null;
function loadGuideSeen() {
  if (guideSeen) return Promise.resolve(guideSeen);
  if (!guideSeenJob) {
    guideSeenJob = AsyncStorage.getItem(GUIDE_SEEN_KEY)
      .then((raw) => {
        const parsed = JSON.parse(raw || '[]');
        guideSeen = Array.isArray(parsed) ? parsed : [];
        return guideSeen;
      })
      .finally(() => { guideSeenJob = null; });
  }
  return guideSeenJob;
}

/** What a Guide is remembered by: the built-in exercise's file slug, or a custom exercise's own id. Never the slot it sits in. */
export function guideKeyOf(exercise) {
  return exerciseSlug(exercise) || (exercise?.id ? `id:${exercise.id}` : null);
}

let seenWrite = Promise.resolve();
// Markers on screen (the logger stays mounted under the Guide), told when one is used up.
const seenListeners = new Set();

/** Remember, for good, that this Guide was opened. One write at a time, so two opened quickly both stay recorded. */
export function markGuideOpened(guideKey) {
  if (!guideKey) return seenWrite;
  seenWrite = seenWrite.then(async () => {
    const seen = await loadGuideSeen().catch(() => []);
    if (seen.includes(guideKey)) return;
    guideSeen = [...seen, guideKey].slice(-GUIDE_SEEN_MAX);
    seenListeners.forEach((listener) => listener());
    await AsyncStorage.setItem(GUIDE_SEEN_KEY, JSON.stringify(guideSeen));
  }).catch(() => {});
  return seenWrite;
}

/** True when this Guide has never been opened. It asks nothing of the video list, which can be hours old or absent. */
export async function isGuideUnopened(guideKey) {
  if (!guideKey) return false;
  await seenWrite;
  return !(await loadGuideSeen()).includes(guideKey);
}

/**
 * True while a door to the Guide should be marked: this exercise's Guide has never been opened. Showing it records
 * that for good. Until 24 Dec 2026 the mark also needed the exercise's video in the phone's copy of the list, so a
 * video published after that copy was fetched left its exercise unmarked (owner, at the gym: "It doesn't").
 */
export function useGuideMarker(exercise, guideShowing) {
  const key = guideKeyOf(exercise);
  const [, redraw] = useState(0);

  useEffect(() => {
    let mounted = true;
    const again = () => { if (mounted) redraw((n) => n + 1); };
    seenListeners.add(again);
    if (!guideSeen) loadGuideSeen().then(again).catch(() => { /* no marker */ });
    return () => { mounted = false; seenListeners.delete(again); };
  }, []);
  useEffect(() => { if (key && guideShowing) markGuideOpened(key); }, [key, guideShowing]);

  return !guideShowing && !!key && !!guideSeen && !guideSeen.includes(key);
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

/** The cached file, downloading it first if need be; one download per file at a time. */
async function ensureFile(source) {
  if (!source) return null;
  const cached = await cachedFile(source);
  if (cached) return cached;
  if (!inFlight.has(source.file)) {
    const job = download(source).finally(() => inFlight.delete(source.file));
    inFlight.set(source.file, job);
  }
  return inFlight.get(source.file);
}

/**
 * The cached video, downloading it first if need be, with a video's cue file
 * beside it. Never the narration. Resolves null when there is none.
 */
export async function ensureLoop(exercise, theme) {
  try {
    const found = await listing(exercise, theme);
    if (!found) return null;
    const uri = await ensureFile(found.video);
    if (uri && found.cues) await ensureFile(found.cues).catch(() => null);
    return uri;
  } catch (_) {
    return null;
  }
}

/** The narration's uri, fetched on this first ask: call it only when sound is turned on. Null when it cannot be had. */
export async function ensureNarration(exercise, theme) {
  try {
    return await ensureFile((await listing(exercise, theme))?.audio);
  } catch (_) {
    return null;
  }
}

// Wi-Fi (or a cable) that the phone does not report as metered. NetInfo does not expose low data mode itself.
export async function onUnmeteredNetwork() {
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

/** Fetch videos (and cue files, never narration) one at a time on an unmetered network. False when the network or a missing manifest ruled it out. Never throws. */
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

/** The exercises in a plan's workouts, each once. */
export async function planExercises(planId) {
  // eslint-disable-next-line global-require
  const { getRoutinesForPlan, getRoutineExercisesWithDetails } = require('./database');
  const byName = new Map();
  for (const routine of await getRoutinesForPlan(planId)) {
    for (const row of await getRoutineExercisesWithDetails(routine.id)) {
      if (row.exercise?.name) byName.set(row.exercise.name, row.exercise);
    }
  }
  return [...byName.values()];
}

/** The active plan's loops for the theme in use, at most once a day per plan and theme. Never throws. */
export async function prefetchActivePlanLoops(userId) {
  if (!userId || prefetching) return;
  prefetching = true;
  try {
    /* eslint-disable global-require */
    const { getActivePlan } = require('./database');
    const useAppStore = require('../store/useAppStore').default;
    const { resolveTheme } = require('../styles/theme');
    const { prefetchPlanThumbs } = require('./exerciseThumbs');
    /* eslint-enable global-require */
    const plan = await getActivePlan(userId);
    if (!plan?.id) return;
    const theme = themeKey(resolveTheme(useAppStore.getState().accessibility || {}).resolvedTheme);
    // The list pictures first: a few kilobytes each, with their own once-a-day stamp.
    await prefetchPlanThumbs(plan.id, theme);
    const stamp = `${new Date().toDateString()}|${plan.id}|${theme}`;
    if (await AsyncStorage.getItem(PREFETCH_KEY) === stamp) return;
    const exercises = await planExercises(plan.id);
    // A refused run is not stamped, so the next foreground on Wi-Fi does it.
    if (exercises.length && await prefetchLoops(exercises, theme)) {
      await AsyncStorage.setItem(PREFETCH_KEY, stamp);
    }
  } catch (_) {
    // Prefetch is a convenience: the Guide still downloads on open.
  } finally {
    prefetching = false;
  }
}
