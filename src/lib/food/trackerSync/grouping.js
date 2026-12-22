// Tracker sync: stored nutrition samples to meal groups. Pure: no I/O.
//
// On iOS a sample carries one nutrient, on Android a whole meal; both become
// the same groups here. Rows are summed in sample-id order so the same data
// gives the same figures on any device.

const MEAL_WORD = /\b(breakfast|lunch|dinner|snack)s?\b/i;

/** The calendar day a sample belongs to, in the record's own offset when known. */
export function dayOf(sample, localDayOf) {
  const { startMs, offsetMin } = sample ?? {};
  if (typeof offsetMin === 'number' && Number.isFinite(offsetMin) && Number.isFinite(startMs)) {
    return new Date(startMs + offsetMin * 60000).toISOString().slice(0, 10);
  }
  return localDayOf(startMs);
}

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const labelOf = (row) => (text(row.name) || text(row.meal_type)).toLowerCase();

function sumOf(rows, column) {
  let total = null;
  for (const r of rows) {
    const v = r[column];
    if (typeof v === 'number' && Number.isFinite(v)) total = (total ?? 0) + v;
  }
  return total;
}

function mealTypeOf(rows, label) {
  const own = rows.map((r) => text(r.meal_type).toLowerCase()).find(Boolean);
  if (own) return own;
  const word = MEAL_WORD.exec(label);
  return word ? word[1].toLowerCase() : null;
}

function toGroup(rows, label) {
  const first = rows[0];
  let kcal = sumOf(rows, 'kcal');
  const proteinG = sumOf(rows, 'protein_g');
  const carbsG = sumOf(rows, 'carbs_g');
  const fatG = sumOf(rows, 'fat_g');
  const noMacros = !proteinG && !carbsG && !fatG;
  if (kcal == null || kcal <= 0) {
    if (noMacros) return null; // nothing to show
    kcal = Math.round(4 * (proteinG ?? 0) + 4 * (carbsG ?? 0) + 9 * (fatG ?? 0));
  }
  return {
    // Unique by construction: (start, label) IS the group, so no two groups of
    // a day can share a key and no suffix is needed.
    key: `${first.tracker}|${first.entry_date}|${first.start_ms}|${label}`,
    startMs: first.start_ms,
    mealType: mealTypeOf(rows, label),
    name: rows.map((r) => text(r.name)).find(Boolean) ?? null,
    kcal,
    proteinG,
    carbsG,
    fatG,
    macrosKnown: proteinG != null && carbsG != null && fatG != null,
  };
}

/** `samples` are tracker_samples rows for ONE day and ONE tracker. */
export function groupSamples(samples) {
  const byGroup = new Map();
  const ordered = [...(samples ?? [])].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  for (const row of ordered) {
    const label = labelOf(row);
    const id = `${row.start_ms}|${label}`;
    if (!byGroup.has(id)) byGroup.set(id, { label, rows: [] });
    byGroup.get(id).rows.push(row);
  }
  return [...byGroup.values()]
    .map(({ label, rows }) => toGroup(rows, label))
    .filter(Boolean)
    .sort((a, b) => a.startMs - b.startMs || a.key.localeCompare(b.key));
}

// cyrb53 (public domain string hash): 53 bits, seeded.
function cyrb53(str, seed) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

const hex13 = (n) => n.toString(16).padStart(14, '0').slice(-13);

/**
 * The diary row id for a group: the same for the same person and meal on any
 * device. Shaped as a UUID (version 8) because the cloud's food_entries.id is
 * a uuid column and food_sync_push casts it; any other shape fails the push.
 */
export function entryIdFor(userId, key) {
  const input = `${userId}|${key}`;
  const h = `${hex13(cyrb53(input, 0x1f3d))}${hex13(cyrb53(input, 0x9e37))}`; // 104 bits
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(12, 15)}-a${h.slice(15, 18)}-${h.slice(18, 26)}7472`;
}
