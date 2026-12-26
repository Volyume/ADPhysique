// Tracker sync: which health-store sources count, and how their rows read.
// Pure and import-free, so the diary row can use it without pulling in I/O.

export const TRACKER_LABEL = Object.freeze({ mfp: 'MyFitnessPal', cronometer: 'Cronometer' });
export const SYNC_REF_PREFIX = 'quick:sync:';

const MEAL_NAME = Object.freeze({
  breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack',
});
const MAX_NAME_LENGTH = 60;
// The stored title of a group the tracker gave neither a name nor a meal.
const UNNAMED_GROUP = 'Meal';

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
  return MEAL_NAME[group?.mealType] ?? UNNAMED_GROUP;
}

/** A synced row's own group name, or null where the tracker sent none. */
export function syncedGroupName(entry) {
  const name = typeof entry?.note === 'string' ? entry.note.trim() : '';
  return name && name !== UNNAMED_GROUP ? name : null;
}

/** What to call one synced row away from its block: the group, else the tracker. Null for any other row. */
export function syncedRowName(entry) {
  const tracker = trackerOfRef(entry?.food_ref);
  return tracker ? syncedGroupName(entry) ?? TRACKER_LABEL[tracker] : null;
}

// A tracker's food is not the person's to reorder, so it keeps the tracker's order: meal, then time eaten (none last).
function byMealThenEaten(a, b) {
  const slot = String(a.meal_slot ?? '').localeCompare(String(b.meal_slot ?? ''));
  return slot || (a.eaten_at == null) - (b.eaten_at == null)
    || (Number(a.eaten_at) || 0) - (Number(b.eaten_at) || 0) || (Number(a.logged_at) || 0) - (Number(b.logged_at) || 0);
}

/**
 * The day's synced rows as one block per tracker, in TRACKER_LABEL's order.
 * A figure the tracker did not send is stored as 0, so a zero counts as known
 * only where the sync recorded that every macro came (`_macrosKnown`).
 */
export function trackerBlocks(entries) {
  return Object.keys(TRACKER_LABEL).map((tracker) => {
    const rows = (entries ?? []).filter((e) => !e.is_planned && trackerOfRef(e.food_ref) === tracker).sort(byMealThenEaten);
    const totalOf = (column) => {
      const known = rows.filter((e) => e._macrosKnown === true || Number(e[column]) > 0);
      return known.length ? known.reduce((sum, e) => sum + (Number(e[column]) || 0), 0) : null;
    };
    return {
      tracker,
      label: TRACKER_LABEL[tracker],
      entries: rows,
      kcal: rows.reduce((sum, e) => sum + (Number(e.kcal) || 0), 0),
      proteinG: totalOf('protein_g'),
      carbsG: totalOf('carbs_g'),
      fatG: totalOf('fat_g'),
    };
  }).filter((block) => block.entries.length > 0);
}

/** The quiet second line of a synced diary row, or null for any other row. */
export function syncRowLine(foodRef, macrosKnown) {
  const tracker = trackerOfRef(foodRef);
  if (!tracker) return null;
  const from = `From ${TRACKER_LABEL[tracker]}`;
  return macrosKnown === false ? `${from}, calories only` : from;
}
