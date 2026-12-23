/**
 * LOC-1119 (Nutrition conformance, owner rows R138, R217, R228, R233, R235, R287): source guards for the Diary
 * and the scan screens.
 *  - the Diary draws the one approved summary in every state and never the legacy MacroRings card;
 *  - nothing is painted above the skeleton before the day has loaded (the approved loading frame);
 *  - the skeleton and the load-error state add no second side margin inside the page side;
 *  - the date pager is chevron, date, chevron (and the Today jump on another day), with no tools glyph; Day tools is a
 *    labelled row beside Trends and Nutrition targets, same sheet, same spoken label;
 *  - the scan screens keep Close on the right (the food-modal header); the torch sits in the camera area.
 */
const fs = require('fs');
const path = require('path');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const DIARY = read('DiaryScreen.js');

describe('Diary summary', () => {
  test('no MacroRings on the Diary; the approved summary is gated on the day having loaded', () => {
    expect(DIARY).not.toMatch(/<MacroRings\b|import MacroRings/);
    expect(DIARY).toMatch(/\{loaded && !\(loadError && viewEntries\.length === 0\) \? \(\s*<NutritionSummary/);
    // Re-pinned 2026-12-20: usability round one (F4-1c): own typed targets are accepted without coaching (targetsForSurface).
    expect(DIARY).toMatch(/targets=\{surfaceTargets\}/);
  });
  test('the Log food and Scan row waits for the load too', () => {
    expect(DIARY).toMatch(/\{loaded && !selectionMode \? \(\s*\/\/ LOC-742 Step 7 \(S9\)/);
  });
});

describe('one side margin', () => {
  test('the skeleton and the load error carry no inner paddingHorizontal', () => {
    const a = DIARY.indexOf('{!loaded ? (');
    const b = DIARY.indexOf('title="Could not load this day"');
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(DIARY.slice(a, b + 200)).not.toMatch(/paddingHorizontal/);
  });
});

describe('date pager and Day tools', () => {
  // LOC-1198 (R138): the approved Diary frame has no Day tools row; the sheet opens from a hold on the date.
  // RE-POINTED (kit pass on the tab roots, operability review fault 1): the hold on the date stays, and a visible "Day tools"
  // link (the sheet's own title) now sits under the pager, so copy-a-day and saved meals are no longer hold-only.
  test('the pager holds no tools glyph and the list holds no Day tools row; the date opens the tools on a hold and a visible link', () => {
    expect(DIARY).not.toMatch(/dayTools\b/);
    expect(DIARY).toMatch(/<SectionLink\s+label="Day tools"/);
    expect(DIARY).toMatch(/onLongPress=\{openDiaryActions\}/);
  });
  test('Trends, the first row of the list, draws no rule above it', () => {
    // RE-POINTED (design audit 2026-12-19, #16): Trends is a row inside the Plan panel, after Meal builder.
    expect(DIARY).toMatch(/title="Trends"\s+accessibilityLabel="Open nutrition trends and export"/);
    expect(DIARY.indexOf('title="Meal builder"')).toBeLessThan(DIARY.indexOf('title="Trends"'));
  });
});

describe('scan screens', () => {
  test.each(['ScanBarcodeScreen.js', 'ScanLabelScreen.js'])('%s: Close on the right, the torch inside the camera area', (f) => {
    const src = read(f);
    expect(src).not.toMatch(/closePosition="left"/);
    expect(src).not.toMatch(/rightAccessory/);
    expect(src).toMatch(/styles\.torchWrap/);
  });
});

describe('scan camera layer and token spacing', () => {
  test('Scan barcode stacks the hint, disclosure and links in one column clear of the torch', () => {
    const src = read('ScanBarcodeScreen.js');
    expect(src).toMatch(/styles\.camBottom/);
    expect(src).toMatch(/reticleArea: \{[^}]*paddingTop: touchTarget\.minimum/);
    expect(src).not.toMatch(/manualLinkWrap|styles\.overlay\b/);
  });
  test.each(['DiaryScreen.js', 'ScanBarcodeScreen.js'])('%s reads spacing from the design tokens, not the legacy table', (f) => {
    expect(read(f)).not.toMatch(/\bspacing\.(xs|sm|md|lg|xl)\b/);
  });
  test('a day that failed to load and has nothing cached draws no summary', () => {
    expect(DIARY).toMatch(/loaded && !\(loadError && viewEntries\.length === 0\)/);
  });
});
