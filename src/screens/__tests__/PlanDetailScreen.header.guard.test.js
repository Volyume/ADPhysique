/**
 * Plan detail's header and stat grid (LOC-867, F-132).
 *
 * What this pins and why: the plan's name was printed three ways, in the header, as the H1 and as a stat ("Upper Lower
 * 4-Day" / "Upper Lower 4-Day" / "4 Workouts"), and the stats sat at 16, 90 and 190 dp rather than on a grid, with an
 * abbreviation ("Est. sets/week") and a tilde. The header now says "Plan" and the H1 carries the name once; the four
 * stats share one two-column grid; the sets figure is spelled out. Source guards, because the screen's own tests mock
 * most of the tree.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', 'PlanDetailScreen.js'), 'utf8');
const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('Plan detail header and stats (F-132)', () => {
  test('the header never repeats the plan name the H1 already shows', () => {
    expect(code).not.toMatch(/<BackHeader title=\{plan\?\.name/);
    expect(code.match(/<BackHeader title="Plan" \/>/g)).toHaveLength(3); // loading, failed or missing (D255), and loaded
    expect(code).toMatch(/planHeadingName\(plan\.name\)/);
  });

  test('the four stats share one wrapping two-column grid, with no flag-only variant', () => {
    expect(code).toMatch(/planStats:\s*\{[^}]*flexWrap:\s*'wrap'/);
    expect(code).toMatch(/planStat:\s*\{[^}]*flexBasis:\s*'45%'/);
    expect(code).not.toMatch(/planStatsWrap/);
  });

  test('the sets figure is spelled out, with no abbreviation and no tilde', () => {
    expect(code).not.toMatch(/Est\. sets\/week/);
    expect(code).toContain('Sets a week, estimated');
    expect(code).not.toMatch(/~\{totalWorkingSets\}/);
  });
});
