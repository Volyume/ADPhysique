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
    expect(DIARY).toMatch(/\{loaded \? \(\s*<NutritionSummary/);
    expect(DIARY).toMatch(/targets=\{coachingSetUp \? effectiveTargets : null\}/);
  });
  test('the Log food and Scan row waits for the load too', () => {
    expect(DIARY).toMatch(/\{loaded && !selectionMode \? \(\s*\/\/ LOC-742 Step 7 \(S9\)/);
  });
});

describe('one side margin', () => {
  test('the skeleton and the load error carry no inner paddingHorizontal', () => {
    const a = DIARY.indexOf('{!loaded ? (');
    const b = DIARY.indexOf('title="This day did not load"');
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(DIARY.slice(a, b + 200)).not.toMatch(/paddingHorizontal/);
  });
});

describe('date pager and Day tools', () => {
  test('the pager holds no tools glyph; Day tools is a labelled row after Nutrition targets', () => {
    expect(DIARY).not.toMatch(/dayTools\b/);
    expect(DIARY).toMatch(/<NavRow label="Day tools"[^>]*accessibilityLabel="Open diary tools" onPress=\{openDiaryActions\}/);
    expect(DIARY.indexOf('label="Day tools"')).toBeGreaterThan(DIARY.indexOf('label="Nutrition targets"'));
  });
  test('Trends, the first row of the list, draws no rule above it', () => {
    expect(DIARY).toMatch(/label="Trends"\s+accessibilityLabel="Open nutrition trends and export"\s+first/);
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
