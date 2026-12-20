/**
 * F5-5 (N-032): pack allergen tags survive an app restart.
 *
 * The barcode -> allergen keys map in allergenMatch.js is written to AsyncStorage under one key and read
 * back on the first use after launch. It holds product facts only (barcode, FSA-14 keys of the allergens
 * and traces the pack lists): no user id, no allergen settings, no diary data, so it is not a personal
 * record and is not cleared on sign-out (the device wipe's AsyncStorage.clear() still removes it).
 * Rules: merge-only (a later fetch never removes a stored tag), at most 2,000 barcodes with the oldest
 * written dropped first, writes debounced to one per burst, and every storage call is best effort: a
 * failed or corrupt read is an empty map, never an error, and name matching is unaffected.
 *
 * Paths that must not mistake "not loaded yet" for "no pack data": the async confirm paths in
 * allergenGuard.js await `ensurePackTagsLoaded()`; the synchronous row and sheet paths re-render through
 * `usePackTagsVersion()` when the load completes.
 */
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  subscribePackTags, getPackTagsVersion, mergePersistedPack, exportPackEntries,
} from './allergenMatch';

export const PACK_TAGS_KEY = '@volyume_pack_allergen_tags_v1';
const WRITE_DEBOUNCE_MS = 1500;

let loadPromise = null;
let loaded = false;
let timer = null;

/** Read the stored map once (lazily, shared by every caller). Never rejects. */
export function ensurePackTagsLoaded() {
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const raw = await AsyncStorage.getItem(PACK_TAGS_KEY);
        if (raw) mergePersistedPack(JSON.parse(raw));
      } catch (_e) { /* best effort: a failed or corrupt read is an empty map; names still match */ }
      loaded = true;
    })();
  }
  return loadPromise;
}

async function flush() {
  timer = null;
  await ensurePackTagsLoaded(); // never overwrite the stored map before it has been read
  try {
    await AsyncStorage.setItem(PACK_TAGS_KEY, JSON.stringify(exportPackEntries()));
  } catch (_e) { /* best effort: a failed write only means this session's tags are not kept */ }
}

subscribePackTags((kind) => {
  if (kind !== 'write') return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { flush().catch(() => {}); }, WRITE_DEBOUNCE_MS); // one write per burst
});

// Start reading as soon as anything imports this module (the guard, the sheet and the search screen all do).
ensurePackTagsLoaded();

/** True once the stored map has been merged in. */
export function packTagsLoaded() { return loaded; }

/** Test hook: write now, skipping the debounce. */
export function _flushPackTagsNow() { if (timer) clearTimeout(timer); return flush(); }

/** Re-renders the caller when pack data changes or finishes loading, so a row or sheet re-checks. */
export function usePackTagsVersion() {
  return useSyncExternalStore(subscribePackTags, getPackTagsVersion, getPackTagsVersion);
}
