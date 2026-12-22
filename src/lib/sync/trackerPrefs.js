// Tracker sync's two kinds of account-wide preference (user_prefs). Pure and
// import-free, so sync.js and the tracker code share one definition.
//
// OWNER: which install syncs, and which tracker it follows. The cloud row is
// the only authority: a pull always takes it, the bulk push never sends it,
// and it is written directly when ownership changes.
//
// UNION: lists two phones both add to. Merged on pull and before push, so
// neither phone's write can drop the other's.

export const ownerKey = (userId) => `@volyume_tracker_sync_owner_${userId}`;
export const importedDaysKey = (userId) => `@volyume_food_import_days_${userId}`;
export const marksKey = (userId) => `@volyume_tracker_sync_marks_${userId}`;

export const isOwnerPref = (key) => /^@volyume_tracker_sync_owner_/.test(String(key));
export const isUnionPref = (key) => /^@volyume_(food_import_days|tracker_sync_marks)_/.test(String(key));

const parse = (raw) => {
  try { return JSON.parse(raw) ?? null; } catch (_) { return null; }
};

/**
 * The union of two stored values of one union preference. The days list is a
 * set; the marks are { entryId: [time, state] }, where the later time wins.
 */
export function mergeUnionValue(a, b) {
  const [x, y] = [parse(a), parse(b)];
  if (!x) return y ? b : a ?? b;
  if (!y) return a;
  if (Array.isArray(x) || Array.isArray(y)) {
    return JSON.stringify([...new Set([...[].concat(x), ...[].concat(y)])].sort());
  }
  const out = { ...x };
  for (const [id, mark] of Object.entries(y)) {
    if (!out[id] || mark[0] > out[id][0]) out[id] = mark;
  }
  return JSON.stringify(out);
}
