/**
 * LOC-865 piece 8 (review round 1): F-258 and F-260, wording only.
 *
 * F-258: a live food search or barcode lookup sends the typed words or the barcode to Open Food Facts and, when that
 * misses, USDA FoodData Central. Open Food Facts is a French association with its servers in France (inside the EU);
 * only USDA FoodData Central is in the United States. The search screen says so under its results, and says only what
 * is true (it must never call Open Food Facts "outside the EU"): the two source files send the query and a fixed
 * app name, never a user id, account or token. This suite pins the sentence AND the fact behind it, so the sentence cannot outlive the fact.
 *
 * F-260: the typed search lists every food it finds; the allergens set under Dietary needs steer suggestions, the
 * personal shortcuts and the meal plans (foodRefExcluded). The note says that, and does not claim a filter.
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');
const SCREEN = read('screens/FoodSearchScreen.js');
const OFF = read('lib/food/sources/liveOff.js');
const USDA = read('lib/food/sources/usda.js');
// The screen pulls in native modules, so the sentences are read from its source, not imported.
const constant = (name) => (SCREEN.match(new RegExp(`export const ${name} = '([^']*)';`)) || [])[1];

describe('F-258: the lookup disclosure', () => {
  test('the screen exports it and draws it under a typed search\'s results', () => {
    expect(SCREEN).toMatch(/export const LOOKUP_DISCLOSURE = '[^']*Open Food Facts in France[^']*USDA FoodData Central in the United States[^']*'/);
    expect(SCREEN).toMatch(/<Type role="detail" tone="muted">\{LOOKUP_DISCLOSURE\}<\/Type>/);
    // It sits in the list footer that only shows for a typed query with results.
    const footer = SCREEN.slice(SCREEN.indexOf('ListFooterComponent'));
    expect(footer.indexOf('LOOKUP_DISCLOSURE')).toBeGreaterThan(-1);
    expect(footer.indexOf("query.trim().length >= 2 && results.length > 0")).toBeGreaterThan(-1);
  });

  test('the fact behind it: neither source sends a user id, account, token or auth header', () => {
    for (const src of [OFF, USDA]) {
      expect(src).not.toMatch(/user_?id|userId|Authorization|access_token|session/i);
    }
    expect(OFF).toMatch(/headers: \{ 'User-Agent': USER_AGENT, Accept: 'application\/json' \}/);
    expect(USDA).toMatch(/headers: \{ Accept: 'application\/json', \.\.\.\(extraHeaders \|\| \{\}\) \}/);
  });

  test('the sentence says what is sent and what is not', () => {
    const LOOKUP_DISCLOSURE = constant('LOOKUP_DISCLOSURE');
    expect(LOOKUP_DISCLOSURE).toContain('The words or barcode you search are sent.');
    expect(LOOKUP_DISCLOSURE).toContain('Your name and account are not.');
    expect(LOOKUP_DISCLOSURE).not.toMatch(/—/);
    // Open Food Facts is in France, so no wording may put it outside the EU.
    expect(LOOKUP_DISCLOSURE).not.toMatch(/outside the EU/i);
  });
});

describe('F-260: the allergen note', () => {
  test('it is drawn under a typed search\'s results and claims no filter', () => {
    expect(SCREEN).toMatch(/<Type role="detail" tone="muted">\{ALLERGEN_SEARCH_NOTE\}<\/Type>/);
    const ALLERGEN_SEARCH_NOTE = constant('ALLERGEN_SEARCH_NOTE');
    expect(ALLERGEN_SEARCH_NOTE).toContain('Search shows every food it finds.');
    expect(ALLERGEN_SEARCH_NOTE).toContain('Dietary needs');
    expect(ALLERGEN_SEARCH_NOTE).toContain('always check the label');
    expect(ALLERGEN_SEARCH_NOTE).not.toMatch(/filters? (your|the) search|hides?|removes?/i);
  });

  test('the fact behind it: the exclusions steer suggestions and the personal pool, not the typed waterfall', () => {
    expect(SCREEN).toMatch(/if \(foodRefExcluded\(ref, suggestExclusions\)\) continue;/);
    // The typed results come from the waterfall; no exclusion is applied to `results` itself.
    expect(SCREEN).not.toMatch(/results\.filter\([^)]*foodRefExcluded/);
  });
});
