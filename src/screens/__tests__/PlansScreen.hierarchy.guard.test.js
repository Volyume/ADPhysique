// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Campaign 25 (docs/plans-screen-campaign-25-2026-08-17/PLANS-SCREEN-SPEC.md
 * §2 target architecture, §3 implementation notes, §4 edge cases): the Train
 * tab's render order inverted the founder's priority -- the hero was right,
 * everything after it was not. Folders and "My plans" rendered as an
 * unbounded stack of hero-weight cards in the middle of the page, and the
 * ways to change plans (Plan library / manual build / adjust / switch) sat
 * at the very bottom, below that stack.
 *
 * This suite pins the rebuilt hierarchy at the source level (the mounted order
 * is pinned in PlansScreen.d231Train.test.js; see PlansScreen.loadErrorState.
 * guard.test.js for the same convention):
 *   - section order: hero -> block-advice card -> Recent sessions -> "Your
 *     setup" -> "Plans" (the plan library, Create your own, Past blocks) ->
 *     "Previous plans" header -> "Archived plans" header (source-position
 *     assertions, so a future edit that silently reorders them fails here).
 *     RE-POINTED (D231, app layout rework batch 2): "Plan tools" became "Your
 *     setup" and "Plans", and Recent sessions came from Progress.
 *   - previousExpanded defaults false and the section is gated on
 *     myPlans.length > 0 (renders nothing for a brand-new user -- no empty
 *     shell).
 *   - renderPlanCard is gone entirely: no hero-weight per-plan card exists
 *     outside the active hero.
 *   - the previous-row Set-active affordance exists and reaches
 *     handleSetActive; archived rows carry no inline Set-active.
 *   - the deleted-folder fallthrough still routes dangling plans to the
 *     unfiled list, now inside the Previous plans section.
 */
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'PlansScreen.js'), 'utf8');

function idx(needle, from = 0) {
  const i = source.indexOf(needle, from);
  if (i === -1) throw new Error(`Not found: ${needle}`);
  return i;
}

// RE-POINTED (LOC-864, piece 7): the Train tab is the approved open programme overview, so these source pins now
// name the new sections (the owner's brief, section 3). The rules they hold are the same: the programme first, the
// coach's decision next, a plan is never hidden, the previous-row Set active reaches handleSetActive, archived
// rows never carry it inline, and no hero-weight per-plan card exists. The mounted order is pinned in
// PlansScreen.d231Train.test.js.
describe('LOC-864: section order (programme -> block decision -> Volume -> Recent sessions -> Saved workouts -> Manage plan)', () => {
  test('the programme overview renders before the block decision, which renders before Volume', () => {
    const heroIdx = idx('<ProgrammeOptionsRow');
    const blockIdx = idx('<BlockDecisionPanel');
    const volumeIdx = idx('label="Volume"');
    expect(heroIdx).toBeLessThan(blockIdx);
    expect(blockIdx).toBeLessThan(volumeIdx);
  });

  test('Volume, Recent sessions, Saved workouts and Manage plan follow in that order', () => {
    const volumeIdx = idx('label="Volume"');
    const recentIdx = idx('title="Recent workouts"');
    const savedIdx = idx('title="Saved workouts"');
    const manageIdx = idx("title={activePlan ? 'Plan' : 'Plans'}");
    expect(volumeIdx).toBeLessThan(recentIdx);
    expect(recentIdx).toBeLessThan(savedIdx);
    expect(savedIdx).toBeLessThan(manageIdx);
  });

  test('Training blocks, the library and Create your own precede Previous plans, which precede Archived plans', () => {
    const manageIdx = idx("title={activePlan ? 'Plan' : 'Plans'}");
    const blocksIdx = idx('label="Training blocks"', manageIdx);
    const libraryIdx = idx('label="Plan library"', manageIdx);
    // The Previous/Archived rows sit in "Library and setup" with a plan (and in "Programmes" without one, earlier in
    // the source), so the order is read from the library row on.
    const previousIdx = idx('label="Previous plans"', libraryIdx);
    const archivedIdx = idx('label="Archived plans"', previousIdx);
    expect(blocksIdx).toBeLessThan(previousIdx);
    expect(libraryIdx).toBeLessThan(previousIdx);
    expect(previousIdx).toBeLessThan(archivedIdx);
  });

  test('the old plan-tools labels, the Past blocks name and the second library door are retired', () => {
    expect(source).not.toContain('<SectionLabel>Plan tools</SectionLabel>');
    expect(source).not.toContain('label="Past blocks"');
    expect(source).not.toContain('Pick from the plan library');
    expect(source).not.toContain('secondaryLabel="Browse plans"');
    // F-152: the row is named for the screen it opens.
    expect(source).toContain('label="Training blocks"');
  });
});

describe('LOC-864: Previous plans and Archived plans are rows that open their list in place', () => {
  test('previousExpanded state exists, defaults false, mirrors archivedExpanded', () => {
    expect(source).toMatch(/const \[archivedExpanded, setArchivedExpanded\] = useState\(false\);/);
    expect(source).toMatch(/const \[previousExpanded, setPreviousExpanded\] = useState\(false\);/);
  });

  test('each row is gated on its own count -- a brand-new user with no previous plans renders no empty shell', () => {
    expect(source).toContain('const hasPrevious = myPlans.length > 0;');
    expect(source).toContain('{hasPrevious ? (');
    expect(source).toContain('const hasArchived = archivedPlans.length > 0;');
    expect(source).toContain('{hasArchived ? (');
  });

  test('the row says its count, toggles previousExpanded and carries the expanded state', () => {
    const at = idx('label="Previous plans"');
    const row = source.slice(at, at + 400);
    expect(row).toContain('onPress={() => setPreviousExpanded((v) => !v)}');
    expect(row).toContain('expanded={previousExpanded}');
    // LOC-1117: R58: no explanatory sub.
    expect(row).not.toContain('sub=');
  });

  test('expanded content is gated on previousExpanded and contains both the folders map and the unfiled list', () => {
    const at = idx('{hasPrevious && previousExpanded ? (');
    const body = source.slice(at, idx('{hasArchived ? (', at));
    expect(body).toContain('folders.map((folder) => {');
    expect(body).toContain('renderPlanRows(unfiledPlans)');
    // The folders map appears before the unfiled list.
    expect(body.indexOf('folders.map((folder) => {')).toBeLessThan(body.indexOf('renderPlanRows(unfiledPlans)'));
  });

  test('the deleted-folder fallthrough still routes dangling plans to the unfiled list (edge case, unchanged logic)', () => {
    expect(source).toContain('const folderIds = new Set(folders.map(f => f.id));');
    expect(source).toMatch(/if \(plan\.folderId && folderIds\.has\(plan\.folderId\)\) \{/);
    expect(source).toMatch(/unfiledPlans\.push\(plan\);/);
  });

  test('LOC-1200 (R58): the empty-folder sentence is gone, the folder header still shows its count', () => {
    expect(source).not.toContain('No plans in here yet');
    expect(source).toMatch(/\{!collapsed && filed\.length > 0 \? renderPlanRows\(filed\) : null\}/);
  });
});

describe('LOC-864: no per-plan card outside the programme overview', () => {
  test('renderPlanCard no longer exists as a function', () => {
    expect(source).not.toMatch(/function renderPlanCard\(/);
  });

  test('no hero-weight per-plan Card exists (planCard/archivedPlanCard/activePlanCard styles gone)', () => {
    expect(source).not.toMatch(/\n\s*planCard: \{/);
    expect(source).not.toMatch(/\n\s*archivedPlanCard: \{/);
    expect(source).not.toMatch(/\n\s*activePlanCard: \{/);
    expect(source).not.toMatch(/styles\.planCard\b/);
  });

  test('the archived list renders CompactPlanRow like every other list, never a card', () => {
    const at = idx('{hasArchived && archivedExpanded ? (');
    const block = source.slice(at, at + 300);
    expect(block).toContain('renderPlanRows(archivedPlans, { archived: true, optionsFor: handleArchivedPlanOptions })');
    expect(block).not.toContain('<PressableCard');
  });
});

describe('LOC-864: Set-active affordance (previous rows keep it, archived rows never inline it)', () => {
  test('previous rows (folder-body and unfiled) get a working onSetActive from the one row builder', () => {
    const at = idx('const renderPlanRows =');
    const body = source.slice(at, at + 700);
    expect(body).toContain('onSetActive={archived ? null : () => handleSetActive(plan)}');
  });

  test('CompactPlanRow renders "Set active" only when onSetActive is supplied', () => {
    const fnStart = idx('function CompactPlanRow(');
    const fnEnd = idx('\nexport default function PlansScreen');
    const rowFn = source.slice(fnStart, fnEnd);
    expect(rowFn).toMatch(/\{onSetActive \? \(/);
    expect(rowFn).toContain('title="Set active"');
  });

  test('archived rows are built with archived: true and the archived options sheet -- activation stays in that sheet', () => {
    expect(source).toContain('renderPlanRows(archivedPlans, { archived: true, optionsFor: handleArchivedPlanOptions })');
    expect(source).toContain('function handleArchivedPlanOptions(plan)');
  });
});

describe('Campaign 25: free/pro tier logic is retired (FOUNDER DECISION: fully free, no tier split)', () => {
  // RE-ANCHORED (D139, programme creation masterpass, 2026-09-03, finding:
  // "'Adjust training plan' rendered with no plan to adjust"): the plan rows are
  // gated on having an active plan, never on tier. With no active plan only
  // "Create your own" and "Past blocks" render (the library is already offered by
  // the no-plan EmptyState's own "Browse plans"). RE-POINTED (D231, batch 2): the
  // actionCards table became NavRows in Your setup and Plans.
  test('Adjust training plan and the library row are gated on having an active plan, never on tier', () => {
    // RE-POINTED (design audit r8 V-012): Manage plan is two panels now, "Programme" and "Library and setup".
    expect(source).toMatch(/<NavRow first label="Adjust training plan"/);
    // LOC-864 (F-155): the library is a door in both states, so it is no longer gated on a plan.
    expect(source).toMatch(/<NavRow first label="Plan library"/);
    // Comments stripped: a retirement note may name the retired constant in
    // prose without that counting as it surviving in code.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toContain('ACTION_CARDS_DEFAULT');
  });

  // RETIRED (founder device order 2026-09-08: "unnecessary, looks ugly, get
  // rid"). The sentence and its isProWithPlan gate are both gone; pin the
  // removal so neither drifts back in.
  test('the "check-ins keep working" subtitle sentence is retired', () => {
    expect(source).not.toContain('Your check-ins, PRs, and coach output keep working whichever plan you choose.');
    expect(source).not.toContain('isProWithPlan');
  });

  test('FreeStarter/quiz is retired; the coach-built no-plan entry is the only one', () => {
    expect(source).not.toContain("navigation.navigate('FreeStarter')");
    // RE-ANCHORED (D139): the no-plan CTA now previews before it generates
    // (lib/startWithPlan.js), so the direct generateAndSavePlan(user.id,
    // userProfile) call is gone from this handler -- the real generation
    // (commitStartWithPlan) still ends in generateAndSavePlan, just one hop
    // away and only after the athlete confirms in PlanPreviewSheet.
    expect(source).toContain('handleStartWithPlanPress');
    expect(source).toContain("prepareStartWithPlan(user.id, userProfile, { mode: 'first' })");
    expect(source).toContain('commitStartWithPlan(user.id, userProfile)');
  });
});
