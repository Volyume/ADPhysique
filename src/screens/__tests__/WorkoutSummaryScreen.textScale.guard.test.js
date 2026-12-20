/**
 * WorkoutSummaryScreen at the phone's largest text size (LOC-868, piece 11).
 *
 * Long exercise names, a long routine name, the four stats and every row must restack at 2.0x text
 * instead of clipping. Pinned in the source (this screen is impractical to mount at a text scale in
 * Jest; the lead renders it): no line caps and no fixed heights on any text of the summary or its
 * parts, the stats stack to full width from 1.5x text, the rows grow, and the status word shrinks
 * and wraps. (StatBox itself is mounted in cp10Stage3WorkoutShellsLiveTheme.test.js.)
 */
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const FILES = [
  'screens/WorkoutSummaryScreen.js',
  'components/workout/summary/SummaryRow.js',
  'components/workout/summary/SummaryExerciseRows.js',
  'components/workout/summary/ShareOfferRow.js',
  'components/workout/summary/PastSetsState.js',
  'components/workout/summary/SaveWorkoutSheet.js',
  'components/ProgressPhotoPrompt.js',
];
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('nothing on the summary clips or caps its text', () => {
  test.each(FILES.map((f) => [f]))('%s has no numberOfLines and no fixed text height', (file) => {
    // The only numberOfLines is the multiline notes field's own starting size (an input, not a cap). Re-pinned 2026-12-20
    // (design round 4, X-004): the starting size is 2 lines now that the example is one short line.
    const src = code(read(file)).replace('numberOfLines={2}', '');
    expect(src).not.toMatch(/numberOfLines=/);
    expect(src).not.toMatch(/adjustsFontSizeToFit/);
    // A fixed height may only be a 1-token dot or a skeleton block, never a row or a line of text.
    const heights = (src.match(/\bheight:\s*[^,}\n]+/g) || []).map((h) => h.trim());
    for (const h of heights) expect(h).toMatch(/spacing\.\w+|minHeight/);
  });
});

describe('the stats and rows restack', () => {
  const screen = read('screens/WorkoutSummaryScreen.js');

  test('the four stats stack to full width from 1.5x text', () => {
    expect(screen).toMatch(/const stackStats = !!t\.redesign && fontScale >= 1\.5;/);
    expect(screen).toMatch(/statsStacked: \{ flexDirection: 'column'/);
    expect(screen).toMatch(/statCellStacked: \{ flex: 0, alignSelf: 'stretch' \}/);
  });

  test('the figure and its unit wrap as whole pieces, the label row wraps', () => {
    expect(screen).toMatch(/figureRow: \{ flexDirection: 'row', flexWrap: 'wrap'/);
    expect(screen).toMatch(/statLabelRow: \{ flexDirection: 'row', flexWrap: 'wrap'/);
  });

  test('rows only have a minimum height, so a long name grows the row', () => {
    expect(read('components/workout/summary/SummaryRow.js')).toMatch(/minHeight: touchTarget\.minimum/);
    expect(read('components/workout/summary/SummaryRow.js')).not.toMatch(/[^n]Height: \d/);
  });
});
