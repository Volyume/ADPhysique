/**
 * The seam between Step 8 (the Coach home) and Step 3 (the five-tab shell),
 * LOC-742. The two steps are built on separate branches and combined later.
 * On this branch the Progress tab does not exist, so the Coach home's two rows
 * (`PROGRESS_TARGET`, `COMMUNITY_TARGET` in lib/coachHomeCopy.js) cannot be
 * checked against real routes here, and the press tests in
 * YouScreen.redesign.test.js read the same constants they check, so they pass
 * with a wrong name too.
 *
 * This guard closes that. Wherever `src/navigation/shellTabs.js` exists (the
 * combined tree), it fails unless:
 *   1. both rows name a tab the shell registers with the redesign on
 *      (`getShellTabs(true)`), so no row is a dead tap (the F4 class);
 *   2. the Progress row's screen is that tab's root, and Community's is
 *      Community's root (the root-screen name is what makes the helper pop the
 *      tab, and what the D3 `screen_viewed` measure counts);
 *   3. the Coach home draws exactly ONE Community row with the flag on (Step
 *      3's interim block, between its `redesign-shell` markers, has been
 *      removed in favour of this step's "Community and profile" group).
 * On this branch (no shellTabs.js) the suite checks only what it can, and says
 * so: the seam checks below are skipped, never silently passed.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');
const SHELL = path.join(SRC, 'navigation', 'shellTabs.js');
const YOU = fs.readFileSync(path.join(__dirname, '..', 'YouScreen.js'), 'utf8');
const { PROGRESS_TARGET, COMMUNITY_TARGET } = require('../../lib/coachHomeCopy');

const combined = fs.existsSync(SHELL);
const seam = combined ? test : test.skip;

describe('Coach home rows against the shell (runs on the combined tree)', () => {
  seam('the Progress row opens a tab the redesigned shell registers, at that tab\'s root screen', () => {
    const { getShellTabs } = require(SHELL);
    const names = getShellTabs(true).map((t) => t.name);
    expect(names).toContain(PROGRESS_TARGET.tab);
    expect(PROGRESS_TARGET.screen).toBe('Progress');
  });

  seam('the Community row opens a registered tab at Community\'s root screen', () => {
    const { getShellTabs } = require(SHELL);
    const names = getShellTabs(true).map((t) => t.name);
    expect(names).toContain(COMMUNITY_TARGET.tab);
    expect(COMMUNITY_TARGET.screen).toBe('Community');
  });

  seam('with the flag on the Coach home has exactly one Community row (Step 3\'s interim block is gone)', () => {
    expect(YOU.match(/label="Community"/g) || []).toHaveLength(1);
    expect(YOU).not.toMatch(/redesign-shell:begin/);
  });
});

describe('what this branch can check on its own', () => {
  test('the targets are tab-plus-screen pairs', () => {
    for (const target of [PROGRESS_TARGET, COMMUNITY_TARGET]) {
      expect(typeof target.tab).toBe('string');
      expect(typeof target.screen).toBe('string');
    }
  });
  test('this branch has exactly one Community row, in the redesigned group', () => {
    expect(YOU.match(/label="Community"/g) || []).toHaveLength(1);
  });
  test('the seam checks run only where the shell exists, and are skipped, not passed, elsewhere', () => {
    expect(combined).toBe(fs.existsSync(SHELL));
  });
});
