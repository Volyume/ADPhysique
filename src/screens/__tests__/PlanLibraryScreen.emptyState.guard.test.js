const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'PlanLibraryScreen.js'), 'utf8');

describe('PlanLibraryScreen shared empty states', () => {
  test('uses EmptyState for load failure and genuine no-results states', () => {
    expect(source).toMatch(/import EmptyState from '\.\.\/components\/EmptyState';/);
    expect(source).toMatch(
      /<EmptyState[\s\S]*icon="cloud-offline-outline"[\s\S]*title="Could not load plans"[\s\S]*text="Could not load the plan library\."[\s\S]*actionLabel="Try again"[\s\S]*onAction=\{handleRetry\}/,
    );
    expect(source).toMatch(
      /<EmptyState[\s\S]*icon="library-outline"[\s\S]*title="No plans found"[\s\S]*text=\{queryLower[\s\S]*Try a different search term\.[\s\S]*No plans match this filter yet\./,
    );
    expect(source).not.toMatch(/styles\.empty(?:Title|Text)?/);
  });

  test('keeps search and the collection row in one compact filter band, with no sideways chip scroller', () => {
    // CP-10 batch G: filterPanel gained its live-theme override; the
    // pinned structure (filter band wraps SearchBar then the Collection row; LOC-1117 CEO ruling a: the 14 scrolling chips became one row that opens a picker)
    // is unchanged, so the pattern accepts either spelling.
    expect(source).toMatch(/<View style=\{(?:styles\.filterPanel|\[styles\.filterPanel, live\.filterPanel\])\}>[\s\S]*<SearchBar[\s\S]*label="Collections"/);
    expect(source).not.toMatch(/<FlatList|chipsList/);
    expect(source).toMatch(/filterPanel: \{[\s\S]*backgroundColor: colors\.surface[\s\S]*borderBottomColor: colors\.borderSubtle/);
    expect(source).toMatch(/paddingTop: spacing\.xxs/);
    expect(source).toMatch(/paddingBottom: spacing\.xs/);
  });

  test('the plan list keeps empty states centred without leaving a heavy surface void', () => {
    // CP-10 batch G: listBand gained its live-theme override; the pinned
    // structure (the band wraps the FlashList) is unchanged.
    expect(source).toMatch(/<View style=\{(?:styles\.listBand|\[styles\.listBand, live\.listBand\])\}>[\s\S]*<FlashList/);
    expect(source).toMatch(/listBand: \{ flex: 1, backgroundColor: colors\.background \}/);
    expect(source).toMatch(/<View style=\{styles\.listEmptyWrap\}>[\s\S]*<EmptyState/);
    expect(source).toMatch(/listEmptyWrap: \{[\s\S]*minHeight: 340/);
    // RE-POINTED (LOC-918 rebuild, piece 7b): plans are hairline-divided rows of one panel, not a card per plan
    // with a gap between, so the gap separator is gone and each row draws its own slice of the panel.
    expect(source).not.toMatch(/planSeparator/);
    // RE-POINTED (LOC-1117, R228): the panel is gone too; plans are plain rows with a plain hairline between them.
    expect(source).toMatch(/<Divider \/>/);
    expect(source).not.toMatch(/<Divider inPanel \/>/);
    expect(source).toMatch(/listContent: \{ paddingHorizontal: spacing\.lg, paddingTop: spacing\.sm, paddingBottom: spacing\.xl \}/);
  });

  test('"Your plans" and "Library" headings carry the same section gap as Train (redesign space.xl, one step above the old spacing.lg), not a bare header', () => {
    expect(source).toMatch(/<SectionHeader title="Your plans" style=\{styles\.sectionGap\} \/>/);
    expect(source).toMatch(/<SectionHeader title="Library" style=\{styles\.sectionGap\} \/>/);
    expect(source).toMatch(/sectionGap: \{ marginTop: redesignTokens\.space\.xl \}/);
  });
});

