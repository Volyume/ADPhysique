const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'ExercisePickerModal.js'), 'utf8');

describe('ExercisePickerModal accessibility labels', () => {
  test('labels icon-only header controls and create/save actions', () => {
    expect(source).toContain('accessibilityLabel="Back to exercise search"');
    // Re-pinned 2026-12-20: usability round one (R1-1): the search screen's close is now the ModalHeader's one close; the
    // create form's own header still carries its labelled close.
    expect(source.match(/accessibilityLabel="Close exercise picker"/g) || []).toHaveLength(1);
    expect(source).toContain('<ModalHeader title={pickerTitle}');
    expect(source).toContain('accessibilityLabel={buttonLabel}');
    expect(source).toContain("name={isSwapAction ? 'swap-horizontal' : 'add-circle'}");
    expect(source).toContain('accessibilityLabel={query.trim().length > 0');
  });

  test('labels exercise selection rows with the selected exercise name', () => {
    // C9: the label now also states when a row is one the user has set
    // aside, so a screen-reader user hears the status a sighted user sees.
    // CC27 (section 9.2.6): and the capability caption, when one applies,
    // for exactly the same reason.
    // Re-pinned 2026-12-20: usability round one (P-1: a multi-pick row is named by the exercise alone and states "selected").
    expect(source).toContain("accessibilityLabel={`${multi ? '' : `${isSwapAction ? 'Swap in' : 'Add'} `}${item.name}${setAside ? ', set aside' : ''}${capCaption ? `, ${capCaption}` : ''}`}");
    expect(source).toContain('accessibilityLabel={`Allow ${item.name} again`}');
    expect(source).toContain("name={isSwapAction ? 'swap-horizontal' : 'add-circle-outline'}");
  });

  test('keeps in-workout swap mode as search and select only', () => {
    expect(source).toContain('const showBrowseFilters = !isSwapAction;');
    // 2026-07-11: widened for the first-open native-race fix (TASKBOARD
    // "exercise picker first-open fix"), which additionally gates this
    // block on `modalShown` -- the showBrowseFilters half of the condition
    // is unchanged, so this still pins swap mode staying search-and-select.
    // Re-pinned 26 Dec 2026: filters open from the header glyph, which swap mode does not show.
    expect(source).toContain('modalShown && showBrowseFilters && filtersApplied ? (');
    expect(source).toMatch(/\{showBrowseFilters \? \(\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*<HeaderGlyph/);
    expect(source).toContain('Swap mode stays');
    expect(source).toContain('ListFooterComponent={!isSwapAction ? (');
    expect(source).toContain("isSwapAction ? 'No swaps found. '");
  });
});
