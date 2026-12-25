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

describe('F-258: the lookup disclosure', () => {
  // LOC-1024 (p10): the sentence moved to lib/food/lookupDisclosure.js so the barcode scanner says the same thing;
  // the search screen re-exports and draws it, and the scanner draws it on the viewfinder and in the manual sheet.
  const MODULE = read('lib/food/lookupDisclosure.js');
  const SCANNER = read('screens/ScanBarcodeScreen.js');

  test('the one module holds the sentence; the search screen draws it under a typed search\'s results', () => {
    expect(MODULE).toMatch(/export const LOOKUP_DISCLOSURE = '[^']*Open Food Facts in France[^']*USDA FoodData Central in the United States[^']*'/);
    expect(SCREEN).toMatch(/import \{ LOOKUP_DISCLOSURE \} from '\.\.\/lib\/food\/lookupDisclosure'/);
    expect(SCREEN).toMatch(/<Type role="detail" tone="muted">\{LOOKUP_DISCLOSURE\}<\/Type>/);
    // It sits in the list footer that only shows for a typed query with results.
    const footer = SCREEN.slice(SCREEN.indexOf('ListFooterComponent'));
    expect(footer.indexOf('LOOKUP_DISCLOSURE')).toBeGreaterThan(-1);
    expect(footer.indexOf("query.trim().length >= 2 && results.length > 0")).toBeGreaterThan(-1);
  });

  test('the barcode scanner says it too: on the viewfinder and in the manual-entry sheet', () => {
    expect(SCANNER).toMatch(/import \{ LOOKUP_DISCLOSURE \} from '\.\.\/lib\/food\/lookupDisclosure'/);
    // Re-pinned 2026-12-20: usability round one (F2-4): three places now, the camera on the first scan, the Details sheet
    // afterwards, and the manual-entry sheet; the sentence itself is unchanged.
    expect((SCANNER.match(/\{LOOKUP_DISCLOSURE\}/g) || []).length).toBe(3);
    expect(SCANNER).toMatch(/testID="scan-lookup-disclosure"/);
  });

  test('the in-app privacy policy says what the public policy table says about food lookups', () => {
    const body = read('components/PrivacyPolicyBody.js');
    expect(body).toMatch(/Open Food Facts \(a French association, servers in France\)/);
    expect(body).toMatch(/USDA FoodData Central in the United States/);
    expect(body).toMatch(/Your name and account are not sent\./);
  });

  // RE-POINTED (LOC-1095 combine): LOC-877 (F-259) moved the USDA key off the phone; the app now asks our own
  // `usda-proxy` edge function (EU, signed-in session) and only that function calls USDA. So the fact is pinned
  // where each request leaves for an outside source: the app's Open Food Facts call, and the proxy's USDA call.
  test('the fact behind it: neither outside source is sent a user id, account, token or auth header', () => {
    expect(OFF).not.toMatch(/user_?id|userId|Authorization|access_token|session/i);
    expect(OFF).toMatch(/headers: \{ 'User-Agent': USER_AGENT, Accept: 'application\/json' \}/);
    // The app never calls USDA itself: only our function, by name.
    expect(USDA).toMatch(/sb\.functions\.invoke\('usda-proxy', \{ body, region: FUNCTIONS_REGION \}\)/);
    expect(USDA).not.toMatch(/api\.nal\.usda\.gov|fdc\.nal|X-Api-Key|api_key/i);
    // The proxy's one outbound call carries the accept header and the server key, nothing about the person.
    const proxy = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'supabase/functions/usda-proxy/index.ts'), 'utf8');
    const upstream = proxy.slice(proxy.indexOf('const upstream = await fetch('));
    expect(upstream).toMatch(/^const upstream = await fetch\(url, \{\s*method: 'GET',\s*headers: \{ Accept: 'application\/json', 'X-Api-Key': usdaKey \},\s*signal: ctrl\.signal,\s*\}\)/);
    expect((proxy.match(/await fetch\(/g) || []).length).toBe(1);
  });

  test('the sentence says what is sent and what is not', () => {
    const LOOKUP_DISCLOSURE = (MODULE.match(/export const LOOKUP_DISCLOSURE = '([^']*)';/) || [])[1];
    expect(LOOKUP_DISCLOSURE).toContain('The words or barcode you search are sent.');
    expect(LOOKUP_DISCLOSURE).toContain('Your name and account are not.');
    expect(LOOKUP_DISCLOSURE).not.toMatch(/—/);
    // Open Food Facts is in France, so no wording may put it outside the EU.
    expect(LOOKUP_DISCLOSURE).not.toMatch(/outside the EU/i);
  });
});

// LOC-1024 (p10): F-260 is now a filter. Re-pinned from the wording-only note of LOC-865: the typed search hides
// foods whose NAME matches a set allergen, asks before a match is logged, and still never says a food is safe.
describe('F-260: the allergen filter', () => {
  const MATCH = read('lib/food/allergenMatch.js');

  test('the typed results are split by allergen in the list, and the note says it reads names and pack data', () => {
    expect(SCREEN).toMatch(/splitByAllergen\(tabRows, allergenTags\)/);
    // Re-pinned 2026-12-20: usability round one (F5, N-032: pack data is read too, and the note says so once).
    expect(MATCH).toContain('It reads names and pack data, which can be incomplete, so always check the label.');
    expect(MATCH).not.toContain('It reads names only');
    // The footer says the filtered note when an allergen is set and how to turn the filter on when none is.
    expect(SCREEN).toMatch(/allergenTags\.length > 0 \? ALLERGEN_SEARCH_NOTE_FILTERED : ALLERGEN_SEARCH_NOTE_PLAIN/);
    expect(MATCH).toContain('Set allergens under Dietary needs and search will hide foods whose name matches them.');
    expect(MATCH).not.toMatch(/\bsafe\b[^']*'\s*;?\s*$/m);
  });

  test('the fact behind it: only curated foods carry allergen tags, so every other food is judged on its name and brand and never called safe', () => {
    expect(MATCH).toMatch(/curated\.includes\(tag\) \|\| \(PATTERNS\[tag\]/);
    expect(MATCH).toMatch(/NAME and BRAND/);
    // The curated-only suggestion exclusion is untouched.
    expect(SCREEN).toMatch(/if \(foodRefExcluded\(ref, suggestExclusions\)\) continue;/);
  });

  test('the Custom tab is the person\'s own and is never filtered', () => {
    expect(SCREEN).toMatch(/activeTab !== 'custom' && query\.trim\(\)\.length >= 2 && allergenTags\.length > 0/);
  });
});
