/**
 * Test helper for the Progress photos suites (LOC-867, piece 10).
 *
 * A photo set is no longer a list item: the newest set is the "Latest set" block in the list header and the others are
 * "Earlier sets" rows. Both carry `testID="set-<key>"`, where the key is the timeline's own day key
 * (`checkin-<year>-<month0>-<day>`, progressPhotoTimeline.js), so a suite reads one set's rendered text by the time it
 * was taken, whichever block draws it. Not a test file: Jest does not collect it.
 */
export const setKey = (ts) => {
  const d = new Date(ts);
  return `checkin-${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

function findJson(node, pred) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const c of node) { const r = findJson(c, pred); if (r) return r; }
    return null;
  }
  if (pred(node)) return node;
  return findJson(node.children, pred);
}

/** The rendered JSON of the set taken at `ts` (the Latest set block or its Earlier sets row), or null. */
export function setJson(tree, ts) {
  return findJson(tree.toJSON(), (n) => n.props?.testID === `set-${setKey(ts)}`);
}

/** The mounted test instance of that set, for finding and pressing a control inside it. */
export function setInstance(tree, ts) {
  return tree.root.findAll((n) => typeof n.type === 'string' && n.props?.testID === `set-${setKey(ts)}`)[0] || null;
}
