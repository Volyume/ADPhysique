/**
 * keepBuildingNotes.js: the words a block week's row keeps about "keep building" (founder order, 26 Dec 2026).
 *
 * mesocycle_weeks.notes was never written by the app, and it already goes up to the cloud and comes back down. So
 * the choice is kept there, on the block's recovery week, with no schema change: it belongs to its block, it ends
 * with it, and a second phone reads the same answer.
 *
 *   on the recovery week:  { keepBuilding: true|false, from: 7, seen: 4 }
 *     keepBuilding  the choice stands: the block keeps adding build weeks until the person takes recovery
 *     from          the last build week the plan was made with; every build week from there on is a Push week
 *     seen          how many added build weeks the person had last been asked about (the four week reminder)
 *   on a week left over after recovery was brought back:  { spareWeek: true }
 *
 * Pure, no imports.
 */
function read(notes) {
  if (typeof notes !== 'string' || !notes.startsWith('{')) return null;
  try {
    const v = JSON.parse(notes);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch (_) {
    return null;
  }
}

/** The choice kept on a week row, or null. */
export function keepBuildingOf(row) {
  const v = read(row?.notes);
  if (!v || typeof v.keepBuilding !== 'boolean') return null;
  const from = Number(v.from);
  const seen = Number(v.seen);
  return {
    on: v.keepBuilding,
    from: Number.isInteger(from) && from >= 1 ? from : null,
    seen: Number.isInteger(seen) && seen >= 0 ? seen : 0,
  };
}

export function keepBuildingNotes({ on, from, seen = 0 }) {
  return JSON.stringify({ keepBuilding: !!on, from, seen });
}

export const SPARE_WEEK_NOTES = JSON.stringify({ spareWeek: true });

/** A week the block no longer has. Its row stays, so the cloud's copy cannot come back as a real week. */
export function isSpareWeek(row) {
  return read(row?.notes)?.spareWeek === true;
}
