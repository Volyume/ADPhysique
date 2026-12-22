// Tracker sync: which health-store sources count, and how their rows read.
// Pure and import-free, so the diary row can use it without pulling in I/O.

export const TRACKER_LABEL = Object.freeze({ mfp: 'MyFitnessPal', cronometer: 'Cronometer' });
export const SYNC_REF_PREFIX = 'quick:sync:';

const MEAL_NAME = Object.freeze({
  breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack',
});
const MAX_NAME_LENGTH = 60;

/** 'mfp', 'cronometer' or null (every other source is ignored). */
export function trackerOf(sourceId, sourceName) {
  const hay = `${sourceId ?? ''} ${sourceName ?? ''}`.toLowerCase();
  if (hay.includes('myfitnesspal')) return 'mfp';
  if (hay.includes('cronometer')) return 'cronometer';
  return null;
}

export function syncRefFor(tracker) {
  return `${SYNC_REF_PREFIX}${tracker}`;
}

export function trackerOfRef(foodRef) {
  if (typeof foodRef !== 'string' || !foodRef.startsWith(SYNC_REF_PREFIX)) return null;
  const tracker = foodRef.slice(SYNC_REF_PREFIX.length);
  return Object.prototype.hasOwnProperty.call(TRACKER_LABEL, tracker) ? tracker : null;
}

export function isSyncRef(foodRef) {
  return trackerOfRef(foodRef) !== null;
}

/** The row's title: the tracker's own name, else the meal, else "Meal". */
export function displayNameFor(group) {
  const name = typeof group?.name === 'string' ? group.name.trim() : '';
  if (name) return name.slice(0, MAX_NAME_LENGTH).trim();
  return MEAL_NAME[group?.mealType] ?? 'Meal';
}

/** The quiet second line of a synced diary row, or null for any other row. */
export function syncRowLine(foodRef, macrosKnown) {
  const tracker = trackerOfRef(foodRef);
  if (!tracker) return null;
  const from = `From ${TRACKER_LABEL[tracker]}`;
  return macrosKnown === false ? `${from}, calories only` : from;
}
