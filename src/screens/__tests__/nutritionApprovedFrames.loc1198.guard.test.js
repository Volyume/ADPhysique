/**
 * LOC-1198 (R138, R143): the Diary and the add-food sheet match the approved frames
 * nutrition-diary-full.png and nutrition-search-default.png (tag loc742-samples).
 * Pins, as source guards:
 *  - the Diary draws no "Day tools" row (the approved frame has none); the tools sheet stays
 *    reachable from a hold on the date and from a screen-reader action, so Copy from another day
 *    and Meals are not lost (R128);
 *  - the add-food tabs are one left-aligned row that wraps, not a sideways ScrollView that
 *    hides a tab off screen at large text (the approved frame's tab row).
 */
const fs = require('fs');
const path = require('path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const DIARY = read('DiaryScreen.js');
const SEARCH = read('FoodSearchScreen.js');

describe('R138 Diary composition', () => {
  // RE-POINTED (kit pass on the tab roots): the list still has no Day tools row; the visible "Day tools" link is the J1 link under the pager.
  test('no Day tools row in the list', () => {
    expect(DIARY).not.toMatch(/<NavRow[^>]*label="Day tools"/);
    expect(DIARY).not.toMatch(/Open diary tools/);
  });
  // RE-ANCHORED (founder ruling, 26 Dec 2026: "Day tools looks pointless"): the hold and its screen-reader action open the copy list.
  test('the copy list opens from a hold on the date and a screen-reader action', () => {
    expect(DIARY).toMatch(/onLongPress=\{openCopyPicker\}/);
    expect(DIARY).toMatch(/accessibilityActions=\{\[\{ name: 'copyDay', label: 'Copy from another day' \}\]\}/);
    expect(DIARY).not.toMatch(/DayToolsSheet/);
  });
});

describe('R143 add-food tabs', () => {
  const start = SEARCH.indexOf('accessibilityRole="tablist"');
  const _strip = SEARCH.slice(start, SEARCH.indexOf('SEARCH_TABS.map', start));
  // RE-PINNED (design audit r8 V-056, lead ruling on the design law): the five tabs, "My foods" kept, do not fit one row at
  // 360, and wrapping dropped "My foods" onto a row of its own. The strip is one horizontal scroll that never wraps; at
  // 412 the tabs share the row. It is still a tablist, left-aligned, never centred.
  test('the tab strip is a horizontal ScrollView that never wraps', () => {
    expect(start).toBeGreaterThan(0);
    expect(SEARCH.slice(start - 200, start)).toMatch(/<ScrollView\s+horizontal/);
  });
  test('the row does not wrap and is left-aligned', () => {
    const block = SEARCH.slice(SEARCH.indexOf('tabBarContent: {'), SEARCH.indexOf('tabBarContent: {') + 200);
    expect(block).toMatch(/flexDirection: 'row'/);
    expect(block).not.toMatch(/flexWrap/);
    expect(block).not.toMatch(/justifyContent: 'center'/);
  });
});
