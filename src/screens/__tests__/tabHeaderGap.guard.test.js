/**
 * Tab header gap guard (founder device report 2026-09-26).
 *
 * Founder, with screenshots of Nutrition and Today: "Spacing at the top of
 * Nutrition is off there should be a space like there is in other headings
 * between it and the main content. The Nutrition and Trends button is almost
 * touching the content below."
 *
 * ScreenHeader leaves only spacing.xs under its title row; each tab root
 * supplies the rest. Today, Train and Coach do it with a spacing.lg content
 * gap. Nutrition spaces its blocks with margins instead of a gap, so its
 * first block (the day pager) carries the same spacing.lg as a top margin.
 * This suite fails if that margin is removed, if the day pager stops being
 * the first block under the header, or if the other tabs' gap changes
 * without Nutrition being revisited.
 */
const fs = require('fs');
const path = require('path');

const read = (f) => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');

describe('every tab root leaves the same gap under ScreenHeader', () => {
  // RE-POINTED (LOC-866, piece 9): YouScreen now lays out through `Page` (the page-side token, the one gap
  // under the header), so it has no `content:` style of its own to pin; the pin is that it uses Page.
  test('YouScreen.js uses Page under its ScreenHeader, which owns the gap and the side padding', () => {
    expect(read('YouScreen.js')).toMatch(/<Page scrollRef=\{scrollRef\} header=\{<ScreenHeader title="Coach" \/>\}/);
  });

  test.each(['HomeScreen.js'])(
    '%s spaces its content with spacing.lg',
    (f) => {
      expect(read(f)).toMatch(/^ {2}content: \{ padding: spacing\.lg, gap: spacing\.lg,/m);
    },
  );

  // LOC-864 (piece 7): Train takes its side padding from the page token (usePageSide: 24, or 16 at 360 and under),
  // so its content style carries no side padding of its own; the gap under the header is the same spacing.lg.
  test('PlansScreen.js spaces its content with spacing.lg and takes its sides from the page token', () => {
    const src = read('PlansScreen.js');
    expect(src).toMatch(/^ {2}content: \{ paddingTop: spacing\.lg, gap: spacing\.lg,/m);
    expect(src).toMatch(/paddingHorizontal: pageSide/);
  });

  test('Nutrition gives its first block the same spacing.lg under the header', () => {
    const src = read('DiaryScreen.js');
    // The day pager is the first thing rendered after the header (only a
    // comment sits between them). Since LOC-1017 the pager is one inline
    // function that returns the stacked layout at large text and the single
    // row otherwise, so the block that follows the header is that function.
    // RE-POINTED (LOC-865 piece 8): the header is the title alone, on one line.
    // RE-POINTED (LOC-1076): the function's two returns are the pager's views,
    // and both carry the margin.
    // A comment cannot contain its own closer, so a comment match can never run across code. The only block
    // allowed between the header and the pager is the compact setup row, pinned to its exact shape.
    const comment = String.raw`\s*\{\/\*(?:(?!\*\/\})[\s\S])*\*\/\}\s*\n`;
    const setupRow = String.raw`\s*\{!coachingSetUp \? \(\s*\n\s*<View style=\{styles\.setupRowWrap\}>\s*\n\s*<CoachingSetupCard [^\n]*\/>\s*\n\s*<\/View>\s*\n\s*\) : null\}\s*\n`;
    const afterHeader = new RegExp(
      String.raw`<ScreenHeader\s+title="Nutrition"\s*\/>\s*\n(?:${comment})*(?:${setupRow}(?:${comment})*)?\s*<View style=\{styles\.dayPagerCard\}>`,
    );
    expect(src).toMatch(afterHeader);
    // RE-POINTED (LOC-1074, N7): the day pager is one row at every text size, so the first block after the header is
    // the single dayPagerCard view (the stacked layout and its dayPagerStack are gone); it carries the margin.
    // RE-POINTED (LOC-1119): the token step is the same 16 as the legacy `spacing.lg` it replaced.
    expect(src).toMatch(/dayPagerNav/);
    // One-line styles: pin the line itself, not a slice to the next closing brace.
    expect(src).toMatch(/^ {2}dayPagerCard: \{[^\n]*marginTop: redesignTokens\.space\.lg,/m);
    // The scroll content has no gap of its own, which is why the margin is
    // needed. If a gap is ever added there, this margin must be revisited.
    expect(src).toMatch(/^ {2}scrollContent: \{ padding: redesignTokens\.space\.lg, paddingBottom:/m);
  });
});
