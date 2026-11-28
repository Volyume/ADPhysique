/**
 * The preview's screen registry. Merges what pieces 2a and 2b register with
 * the shell's own placeholders. A tab nobody has built yet shows a plain
 * placeholder, so the five-tab shell is always clickable end to end.
 */
import { screensA } from './screensA';
import { screensB } from './screensB';
import KitGallery from './KitGallery';

export const TAB_NAMES = Object.freeze(['Today', 'Train', 'Nutrition', 'Progress', 'Coach']);

function merge(key) {
  const out = { ...screensA[key], ...screensB[key] };
  const clash = Object.keys(screensA[key]).filter((k) => k in screensB[key]);
  if (clash.length) throw new Error(`preview registry: ${key} registered by both 2a and 2b: ${clash.join(', ')}`);
  return out;
}

export const registry = {
  tabs: merge('tabs'),
  stack: { KitGallery, ...merge('stack') },
  full: merge('full'),
};
