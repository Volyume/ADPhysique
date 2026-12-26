/**
 * Founder report 2026-10-19: in the add-exercise picker the muscle and
 * equipment chip rows each took a third of the screen, leaving two large
 * empty gaps and the list squeezed into the bottom third. Cause: a
 * ScrollView's default style grows and shrinks to fill its parent, and the
 * two horizontal filter rows sat directly in the column beside the flex:1
 * list with no style of their own (flexGrow:0 had been put on the content
 * container, where it has no effect on the ScrollView's own height).
 *
 * Pins: every horizontal ScrollView that is a direct child of the picker
 * column carries a style that neither grows nor shrinks, and the row's
 * muscle line is spoken through muscleDisplayName (it showed "Rear_Delts").
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '../ExercisePickerModal.js'), 'utf8');

describe('ExercisePickerModal filter rows keep their own height', () => {
  // RE-PINNED 26 Dec 2026 (founder: the two chip rows ran off the side of the screen; a filter menu is better than
  // filters jammed on the screen). The rows are gone, so nothing sideways-scrolling can take the list's height again:
  // every choice is on the Filters page, wrapped so all of it is in view.
  it('no sideways-scrolling filter row sits above the list', () => {
    expect(SRC).not.toMatch(/<ScrollView\s+horizontal/);
    expect(SRC).not.toContain('styles.filterScroll');
  });

  it('every muscle and equipment choice is on the Filters page, wrapped', () => {
    const page = SRC.slice(SRC.indexOf(') : showFilters ? ('), SRC.indexOf('styles.filtersFoot'));
    expect(page).toContain('<ModalHeader title="Filters"');
    expect(page.match(/<View style=\{styles\.chipRow\}/g) || []).toHaveLength(2);
    expect(page).toContain('{PICKER_MUSCLES.map(');
    expect(page).toContain('{PICKER_EQUIPMENT.map(');
    expect(SRC).toMatch(/chipRow: \{ flexDirection: 'row', flexWrap: 'wrap'/);
  });

  // RE-PINNED 24 Dec 2026: the same exercises were shown twice, as a rail of chips and as the list's first section. The
  // section stays (it has the picture, the muscle and the tick), so the rail cannot come back above the filters.
  it('recent exercises are the first section of the list, and are not shown twice', () => {
    expect(SRC).not.toContain('styles.recentSection');
    expect(SRC).toContain('buildRecentAndFrequentIds(');
  });

  it('the muscle line is a spoken name, never a raw key', () => {
    expect(SRC).toMatch(/muscleDisplayName\(String\(item\.primaryMuscle\)\.toLowerCase\(\)\)/);
    expect(SRC).not.toMatch(/>\{item\.primaryMuscle\}</);
  });
});
