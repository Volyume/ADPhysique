/**
 * localCardBlocks.ratchet.guard.test.js (F-010, LOC-855 piece 17)
 *
 * The register's "card soup" row: screens define their own `...Card` style
 * blocks beside the shared `Card`. Removing the existing ones is each screen's
 * own piece (a card's geometry is a layout decision, not a clean-up), so this
 * suite pins the count so it can only go DOWN: a screen that adds a new local
 * card block fails here and must use `Card` (the borderless panel) or a hairline
 * row instead.
 *
 * The count is the number of distinct style keys whose name contains "Card",
 * defined at the top level of a StyleSheet in a file under src/screens, summed
 * per file (a key repeated in a screen's static and live style blocks counts
 * once). When a screen rebuild removes some, lower the ceiling in that commit (not enforced, so a rebuild never fails on this).
 *
 * Not covered: components under src/components (the design-system sweep
 * covers containers there) and cards built inline without a named style key.
 */
const fs = require('fs');
const path = require('path');

const SCREENS = path.resolve(__dirname, '..', 'screens');
const CEILING = 85; // measured at LOC-874 on the rebuilt screens: 85 keys in 38 screen files

function localCardKeys() {
  const out = {};
  for (const name of fs.readdirSync(SCREENS)) {
    if (!name.endsWith('.js')) continue;
    const src = fs.readFileSync(path.join(SCREENS, name), 'utf8');
    const keys = new Set([...src.matchAll(/^\s{2,4}(\w*[cC]ard\w*)\s*:\s*\{/gm)].map((m) => m[1]));
    if (keys.size) out[name] = [...keys].sort();
  }
  return out;
}

describe('F-010: local card style blocks in screens only ever go down', () => {
  const found = localCardKeys();
  const total = Object.values(found).reduce((n, ks) => n + ks.length, 0);

  test('no screen adds a local card style key beyond the ceiling', () => {
    if (total > CEILING) {
      const listing = Object.entries(found).map(([f, ks]) => `  ${f}: ${ks.join(', ')}`).join('\n');
      throw new Error(`Found ${total} local card style keys, the ceiling is ${CEILING}. Use Card (the borderless panel) or a hairline row.\n${listing}`);
    }
    expect(total).toBeLessThanOrEqual(CEILING);
  });
});
