/**
 * D139 (programme creation and planning masterpass, 2026-09-03, lead-ruled
 * under D33): pins the PlansScreen half of the ruling not already covered by
 * PlansScreen.hierarchy.guard.test.js / PlansScreen.capabilityBlockedToast.guard.test.js.
 *
 * Source-level guard, same convention as the rest of the PlansScreen suite
 * (PlansScreen has no real-render harness -- see PlansScreen.loadErrorState.guard.test.js).
 *
 * Covers:
 *   1. "Start with a plan" previews before it generates (prepareStartWithPlan
 *      -> PlanPreviewSheet -> commitStartWithPlan), with a double-tap guard.
 *   3. The active-plan card's block-position line renders whenever a block
 *      exists (not only on 'continue'), state-aware, with the shared
 *      BLOCK_DEFINITION tooltip.
 *   5. One word for a workout: "Saved workouts", "Delete saved workout?".
 *   8. Funnel telemetry: block_decision by intent ('repeat' | 'adjust' |
 *      'change'), fire-and-forget.
 */
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'PlansScreen.js'), 'utf8');

describe('D139 item 1: "Start with a plan" previews before it generates', () => {
  test('imports the shared prepare/commit helper and the shared preview sheet', () => {
    expect(source).toContain("import { prepareStartWithPlan, commitStartWithPlan } from '../lib/startWithPlan';");
    expect(source).toContain("import PlanPreviewSheet from '../components/PlanPreviewSheet';");
  });

  test('the no-plan EmptyState wires onAction to the preview step, not a direct generate', () => {
    const emptyStateIdx = source.indexOf('icon="barbell-outline"');
    expect(emptyStateIdx).toBeGreaterThan(-1);
    const block = source.slice(emptyStateIdx, source.indexOf("{/* The coach's block decision"));
    // LOC-1117 Q1 (owner ruling): the one main button is "Choose programme"; the list it opens starts with the
    // plan built from the person's answers, which runs the same preview step.
    // Re-pinned 2026-12-19: the action is the screen's own primary Button, not EmptyState's outline one.
    expect(block).toContain('onPress={handleChooseProgramme}');
    expect(block).toContain('title="Choose programme"');
    const chooser = source.slice(source.indexOf('function handleChooseProgramme()'), source.indexOf('async function handleChoosePlanOption'));
    expect(chooser).toContain('onPress: handleStartWithPlanPress');
    expect(chooser.indexOf('Plan built from your answers')).toBeLessThan(chooser.indexOf("'Plan library'"));
    // LOC-864 (F-155): the library is one door, the "Plan library" row, with or without a plan; the empty state
    // no longer carries a second "Browse plans" door to it.
    expect(block).not.toContain('secondaryLabel="Browse plans"');
  });

  test('handleStartWithPlanPress guards against a double tap and previews via prepareStartWithPlan', () => {
    const start = source.indexOf('async function handleStartWithPlanPress()');
    expect(start).toBeGreaterThan(-1);
    const block = source.slice(start, source.indexOf('async function handleConfirmStartWithPlan'));
    expect(block).toContain('if (startWithPlanRef.current) return;');
    expect(block).toContain('startWithPlanRef.current = true;');
    expect(block).toContain("prepareStartWithPlan(user.id, userProfile, { mode: 'first' })");
    expect(block).toContain('setPlanPreview({ preview: prep.preview, otherPlansCount: prep.otherPlansCount });');
    expect(block).toContain('startWithPlanRef.current = false;');
  });

  test('handleConfirmStartWithPlan guards against a double commit, commits, reloads and toasts capability effects', () => {
    const start = source.indexOf('async function handleConfirmStartWithPlan()');
    expect(start).toBeGreaterThan(-1);
    const block = source.slice(start, source.indexOf('async function handleRestartPlan'));
    expect(block).toContain('if (startingPlan) return;');
    expect(block).toContain('setStartingPlan(true);');
    expect(block).toContain('commitStartWithPlan(user.id, userProfile)');
    expect(block).toContain('setPlanPreview(null);');
    expect(block).toContain('await loadData();');
    expect(block).toMatch(/if \(result\.capabilityBlockedCount > 0\) \{/);
    expect(block).toContain('capabilityBlockedNote(result.capabilityBlockedCount)');
  });

  test('the sheet is rendered with the first-plan confirm label and the busy/close wiring', () => {
    const sheetIdx = source.indexOf('<PlanPreviewSheet');
    expect(sheetIdx).toBeGreaterThan(-1);
    const block = source.slice(sheetIdx, sheetIdx + 500);
    expect(block).toContain('visible={!!planPreview}');
    expect(block).toContain('confirmLabel="Start this plan"');
    expect(block).toContain('onConfirm={handleConfirmStartWithPlan}');
    expect(block).toContain('busy={startingPlan}');
  });
});

describe('D139 item 2: "Adjust training plan" only with an active plan', () => {
  // RE-POINTED (LOC-864, piece 7): the rows are the approved Manage programme list. "Adjust training plan" renders
  // only with an active plan (with none there is nothing for it to adjust), the plan library and "Create your own"
  // are doors in both states (F-155: the library used to be a different door, "Browse plans", with no plan).
  test('Adjust training plan renders only with an active plan; the library and Create your own always', () => {
    // RE-POINTED (design audit r8 V-012): Manage programme is two panels now, "Programme" and "Library and setup".
    expect(source).toMatch(/<NavRow first label="Adjust training plan"/);
    expect(source).toMatch(/<NavRow first label="Plan library"/);
    expect(source).toMatch(/<NavRow label="Create your own"/);
    expect(source).not.toMatch(/ACTION_CARDS_PRO_SWITCH|const actionCards/);
  });
});

describe('D139 item 3: the block position always states, state-aware, with the shared definition', () => {
  test('the programme overview renders the block line whenever blockStatus exists, not only on \'continue\'', () => {
    expect(source).not.toMatch(/blockAdvice\?\.action === 'continue' && blockAdvice\.blockStatus/);
    expect(source).toContain('const progress = blockProgress(blockAdvice?.blockStatus);');
    expect(source).toContain('{progress ? <Type role="labelStrong" testID="train-block-week">');
  });

  test('the three block-position states are named plainly (trainDisplay.blockProgress)', () => {
    const lib = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'trainDisplay.js'), 'utf8');
    expect(lib).toContain("status === 'recovery'");
    expect(lib).toMatch(/Recovery week, week \$\{week\} of \$\{total\}/);
    expect(lib).toContain("status === 'completed_awaiting_decision'");
    expect(lib).toContain("'Block finished'");
    expect(lib).toMatch(/Week \$\{week\} of \$\{total\}/);
  });

  test('the tooltip carries the shared BLOCK_DEFINITION constant', () => {
    // LOC-1117: the glyph moved to the active Plan screen (see blockExplain.blockDefinition.guard.test.js).
    const planDetail = fs.readFileSync(path.join(__dirname, '..', 'PlanDetailScreen.js'), 'utf8');
    expect(planDetail).toContain('<InfoTooltip text={BLOCK_DEFINITION} size={13} />');
  });
});

describe('D139 item 5: one word for a workout', () => {
  test('the saved-workouts section and its delete confirm say "workout", not "template"', () => {
    expect(source).toContain('<SectionHeader title="Saved workouts" />');
    expect(source).toContain("'Delete saved workout?'");
    expect(source).not.toContain('Workout templates');
    expect(source).not.toContain("'Delete template?'");
  });
});

describe('D139 item 9: funnel telemetry, block decision by intent', () => {
  test('the repeat/adjust decision tracks intent, fire-and-forget', () => {
    const start = source.indexOf('async function handleRestartPlan(intent = null) {');
    const block = source.slice(start, start + 900);
    expect(block).toContain("track(user.id, 'block_decision', { intent }).catch(() => {});");
  });

  test('the "change" route (Change my training setup) tracks intent: \'change\'', () => {
    expect(source).toContain("track(user.id, 'block_decision', { intent: 'change' }).catch(() => {});");
  });
});
