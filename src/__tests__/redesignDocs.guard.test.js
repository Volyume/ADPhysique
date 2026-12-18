/**
 * src/__tests__/redesignDocs.guard.test.js (LOC-805, S3-0 of the LOC-742 build)
 *
 * Pins the written record the redesign build stands on:
 *   - the two stage 2 findings traces live at different paths (LOC-765 kept `stage2-findings-trace.md`, LOC-767's piece 2b
 *     trace is `stage2-2b-findings-trace.md`); they were two different files at one path in the sample tree;
 *   - the decisions register carries D232, which supersedes D231's tab layout under the owner's LOC-742 ruling;
 *   - the year-of-lifts notification copy: "Coach tab" as shipped (flag off) and "Progress tab" with the redesign flag on,
 *     from one module the scheduler uses, with docs/NOTIFICATIONS_LOCKED.md recording both wordings and the route as
 *     APPLIED. (LOC-805 pinned the shipped wording and recorded the change as pending; LOC-808, S3-3, applied it and
 *     changed the body, the doc and this pin together.)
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
    expect(REGISTER).toContain('It is NOT changed in S3-0'); // the register's record of that day stays as written
  });
});

describe('the palettes: Graphite dark by default, light selectable (owner order 18 Dec 2026, supersedes D1)', () => {
  const REGISTER = read('docs', 'ux-world-class-audit-2026-07-09', 'DECISIONS-2026-07-09.md');
  const SYSTEM = read('docs', 'design', 'stage2-design-system.md');
  test('the register records the order and that it supersedes D1', () => {
    expect(REGISTER).toContain('## Owner order 2026-12-18: Graphite dark is the default, light is selectable (supersedes D1)');
    expect(REGISTER).toContain('`accessibility.appearance`');
  });
  test('the design system doc says two palettes, dark default, light selectable, and names the dark values', () => {
    expect(SYSTEM).toContain('## Colours (two palettes: Graphite dark by default, light selectable)');
    expect(SYSTEM).toContain('Owner order 18 Dec 2026 supersedes D1');
    for (const hex of ['#1b1b19', '#262623', '#30302c']) expect(SYSTEM).toContain(hex);
    expect(SYSTEM).not.toContain('## Colours (light only, as approved)');
  });
});

describe('the year-of-lifts notification copy follows the tab move (applied in S3-3, LOC-808)', () => {
  const { yearOfLiftsBody } = require('../lib/notifications/yearOfLiftsCopy');
  const { routeForNotificationType } = require('../lib/notifications/notificationRoute');
  const SHIPPED = 'What a year. Your wrap-up is ready, swipe through it on the Coach tab.';
  const REDESIGN = 'What a year. Your wrap-up is ready, swipe through it on the Progress tab.';

  test('the shipped wording is unchanged, and the redesign wording names the Progress tab (the default follows the flag, on in 4.0.0)', () => {
    expect(yearOfLiftsBody(false)).toBe(SHIPPED);
    expect(yearOfLiftsBody(true)).toBe(REDESIGN);
    expect(yearOfLiftsBody()).toBe(REDESIGN); // the flag is on in 4.0.0: the default is the Progress wording
  });

  test('the scheduler takes the body from that one module, with no second copy of the words', () => {
    const scheduler = read('src', 'lib', 'notifications', 'scheduler.js');
    expect(scheduler).toMatch(/identifier: 'volyume_year_of_lifts_unlock',[\s\S]*?body: yearOfLiftsBody\(\),/);
    expect(scheduler).not.toContain('swipe through it on the');
  });

  test('the words and the route agree in both shells', () => {
    expect(routeForNotificationType('year_of_lifts_unlock', {}, false).tab).toBe('ProfileTab');
    expect(routeForNotificationType('year_of_lifts_unlock', {}, true).tab).toBe('ProgressTab');
  });

  test('the locked document shows the shipped body and records the change as applied, with both wordings and the route', () => {
    const locked = read('docs', 'NOTIFICATIONS_LOCKED.md');
    expect(locked).toMatch(/swipe through it on the\s+Coach tab\./);
    expect(locked).toMatch(/APPLIED 2026-11-30, D232/);
    expect(locked).not.toMatch(/PENDING, decided 2026-11-30, D232/);
    expect(locked).toMatch(/swipe through it\s+on the Progress tab\./);
    expect(locked).toContain('src/lib/notifications/yearOfLiftsCopy.js');
    expect(locked).toMatch(/opens Year of lifts in the Progress tab/);
    expect(locked).toMatch(/opens Year of lifts in the Coach tab/);
  });
});
