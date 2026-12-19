/**
 * LOC-1200 (LOC-855 R58): "Remove unnecessary explanatory text where the action is already self-explanatory."
 * Pins the four removed Train/Plans lines so they do not return. Kept on purpose: only live data (counts, the Injuries summary) and the Volume sub, whose label alone does not say what is measured.
 */
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'PlansScreen.js'), 'utf8');

describe('PlansScreen R58 removed copy', () => {
  test.each([
    'Build a plan or pick one from the library.',
    'Schedule, equipment and focus',
    'This block and past blocks',
    'No plans in here yet',
    'Ready-made plans to start',
    'Build a plan from scratch',
    'Plans you have used before',
    'Plans you have put away',
  ])('%s is gone', (copy) => {
    expect(source).not.toContain(copy);
  });

  test('the rows and the empty-state title and action remain', () => {
    expect(source).toContain('label="Adjust training plan"');
    expect(source).toContain('label="Training blocks"');
    expect(source).toContain('title="Choose your programme"');
    // Re-pinned 2026-12-19: the action is the screen's own primary Button, not EmptyState's outline one.
    expect(source).toContain('title="Choose programme"');
  });
});
