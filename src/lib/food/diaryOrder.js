/**
 * diaryOrder: the order of a day's food (founder ruling 26 Dec 2026: "You should be able to reorder!! Time is irrelevant").
 *
 * It is the order the foods were added, until the person moves one. When a food was eaten plays no part. A row's place is
 * `sort_index`, stamped with the moment it is added, so a new food goes last; a row without one (an older row, or one
 * pulled from a cloud that has no such column) takes the moment it was logged. Rows synced together share that moment, so
 * among those the eaten time, then the created time, then the id decide, as such a day read before. Pure.
 */

export const orderKey = (row) => Number(row?.sort_index ?? row?.logged_at ?? row?.created_at) || 0;

const byId = (a, b) => (String(a?.id) < String(b?.id) ? -1 : Number(String(a?.id) > String(b?.id)));
const untimed = (row) => Number(row?.eaten_at == null);

/** The database's own order for a day (food/db.js getFoodEntriesForDay). A saved place is never moved by a time. */
export function compareDiaryOrder(a, b) {
  const byPlace = orderKey(a) - orderKey(b);
  if (byPlace) return byPlace;
  const loose = Number(a?.sort_index == null) - Number(b?.sort_index == null);
  if (loose || a?.sort_index != null) return loose || byId(a, b);
  return untimed(a) - untimed(b)
    || (Number(a?.eaten_at) || 0) - (Number(b?.eaten_at) || 0)
    || (Number(a?.created_at) || 0) - (Number(b?.created_at) || 0)
    || byId(a, b);
}

export const inDiaryOrder = (rows) => [...(rows ?? [])].sort(compareDiaryOrder);

/**
 * What to store for `rows` in the order the person left them: the places they already held, handed out again in the new
 * order, so foods that were not part of the move (another meal's) keep theirs. Only rows whose place changes are returned.
 */
export function orderChanges(rows) {
  let last = -Infinity;
  const places = (rows ?? []).map(orderKey).sort((a, b) => a - b).map((key) => { last = Math.max(key, last + 1); return last; });
  return (rows ?? [])
    .map((row, i) => ({ id: row.id, sortIndex: places[i], was: orderKey(row) }))
    .filter((c) => c.sortIndex !== c.was)
    .map(({ id, sortIndex }) => ({ id, sortIndex }));
}
