/**
 * Body metrics' trend window control (LOC-867, piece 10).
 *
 * What this pins and why: the four window chips were a hand-built row of Chips with `numberOfLines={1}`, and at 412
 * the selected chip, which carries a check, cut "3 months" to "3..." (seen in the paper render). The window control is
 * the shared SegmentedControl, a text switch whose selected segment draws no check, so no label is wider than its quarter.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'BodyMetricsScreen.js'), 'utf8');
const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

test('the trend window is the shared SegmentedControl: no hand-built Chip row, no one-line clip on a label', () => {
  expect(code).toContain("import SegmentedControl from '../components/SegmentedControl';");
  expect(code).toMatch(/<SegmentedControl[\s\S]{0,260}accessibilityLabel="Weight trend window"/);
  expect(code).not.toMatch(/<Chip\b/);
  expect(code).not.toMatch(/WindowChips/);
});
