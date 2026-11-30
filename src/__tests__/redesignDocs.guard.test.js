/**
 * src/__tests__/redesignDocs.guard.test.js (LOC-805, S3-0 of the LOC-742 build)
 *
 * Pins the written record the redesign build stands on:
 *   - the two stage 2 findings traces live at different paths (LOC-765 kept `stage2-findings-trace.md`, LOC-767's piece 2b
 *     trace is `stage2-2b-findings-trace.md`); they were two different files at one path in the sample tree;
 *   - the decisions register carries D232, which supersedes D231's tab layout under the owner's LOC-742 ruling;
 *   - the year-of-lifts notification still says "Coach tab" in the code and in docs/NOTIFICATIONS_LOCKED.md (the live app
 *     has no Progress tab until the redesign flag is on), and the locked document records the owner-approved change to
 *     "Progress tab" as PENDING for S3-3. S3-3 changes the body, the doc and this pin together.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

describe('the stage 2 findings traces', () => {
  const t765 = read('docs', 'design', 'stage2-findings-trace.md');
  const t767 = read('docs', 'design', 'stage2-2b-findings-trace.md');
  test('are two different files, one per task', () => {
    expect(t765).toMatch(/^# LOC-742 stage 2, piece 5: trace of the 447 carried findings/);
    expect(t767).toMatch(/^# Stage 2 findings trace, piece 2b \(LOC-767\)/);
  });
  test('the design folder index names the rename', () => {
    expect(read('docs', 'design', 'README.md')).toContain('`stage2-2b-findings-trace.md`: LOC-767');
  });
});

describe('the decisions register', () => {
  const REGISTER = read('docs', 'ux-world-class-audit-2026-07-09', 'DECISIONS-2026-07-09.md');
  test('D232 supersedes D231 and names the five tabs', () => {
    expect(REGISTER).toMatch(/\*\*D232, the redesign's five tabs supersede D231's layout \(2026-11-30, owner, LOC-742/);
    expect(REGISTER).toContain('Five tabs: Today, Train, Nutrition, Progress, Coach.');
    expect(REGISTER).toContain('Community leaves the tab bar');
  });
  test('D232 records the owner rulings D1 to D5 and the deferred notification copy', () => {
    for (const k of ['**D1**', '**D2**', '**D3**', '**D4**', '**D5**']) expect(REGISTER).toContain(k);
    expect(REGISTER).toContain('It is NOT changed in S3-0');
  });
});

describe('the year-of-lifts notification copy waits for the tab move', () => {
  test('code and locked document agree on "Coach tab", and the document records the pending change', () => {
    const scheduler = read('src', 'lib', 'notifications', 'scheduler.js');
    expect(scheduler).toContain("body: 'What a year. Your wrap-up is ready, swipe through it on the Coach tab.'");
    const locked = read('docs', 'NOTIFICATIONS_LOCKED.md');
    expect(locked).toMatch(/swipe through it on the\s+Coach tab\./);
    expect(locked).toMatch(/PENDING, decided 2026-11-30, D232/);
    expect(locked).toMatch(/"Coach tab" above becomes "Progress tab"/);
  });
});
