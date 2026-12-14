/**
 * PlansScreen.styleLine.guard.test.js: pins the Train tab's "Training style"
 * line on the active plan card (founder approved 2026-10-20). Display only.
 * The label comes from planTrainingStyleLabel (unit-tested against engine and
 * authored facts in trainingArchetypes.test.js), fed by ONE read of the active
 * plan's facts, with the library style lock passed so authored and library
 * plans show nothing. D231 (batch 2): it is a plain line now; it no longer opens
 * Adjust training at the style section (the PlanUpdate focus param stays).
 * Source-level guard: the screen pulls the whole SQLite/sync graph.
 */
import fs from 'fs';
import path from 'path';

// LOC-1117: the line moved off the Train overview (the approved frame has none) to the active Plan screen.
const plans = fs.readFileSync(path.join(__dirname, '..', 'PlanDetailScreen.js'), 'utf8');
const update = fs.readFileSync(path.join(__dirname, '..', 'PlanUpdateScreen.js'), 'utf8');

describe('PlansScreen training style line', () => {
  test('label derives from the active plan facts and the style lock', () => {
    expect(plans).toMatch(/getProgrammePlanFacts\(planId\)/);
    expect(plans).toMatch(/planTrainingStyleLabel\(styleFacts, \{ styleLocked: !!styleLockFromTags\(p\?\.tags\) \}\)/);
  });
  // RE-POINTED (LOC-864, piece 7; the owner's rules above are unchanged): the line is plain muted text under the
  // week row of the open programme overview, never a tappable row (rule 3, one door per screen: Adjust training
  // plan in Manage programme is the door). It renders only when a label exists.
  test('renders only when a label exists, after the block week row, as plain text', () => {
    const i = plans.indexOf('{styleLabel ? <Type');
    expect(i).toBeGreaterThan(plans.indexOf('styles.weekRow'));
    const block = plans.slice(i, i + 260);
    expect(block).toMatch(/testID="active-plan-style"/);
    expect(block).toMatch(/Training style: \$\{styleLabel\}/);
    expect(block).not.toMatch(/accessibilityRole="button"|onPress|TouchableOpacity|chevron-forward|navigate\(/);
    expect(plans).not.toMatch(/activePlanStyleRow/);
  });
});

describe('PlanUpdateScreen focus param', () => {
  test('scrolls to the style section once, only when it is rendered', () => {
    expect(update).toMatch(/route\?\.params\?\.focus === 'style'/);
    expect(update).toMatch(/archetypeApplies\(selectedGoal\) \? \(\s*<View\s+testID="plan-update-style-section"\s+onLayout=/);
    expect(update).toMatch(/styleScrolledRef/);
    expect(update).toMatch(/scrollRef\.current\?\.scrollTo\?\.\(\{ y: Math\.max\(0, styleYRef\.current - spacing\.md\)/);
  });
  test('works with no params', () => {
    expect(update).toMatch(/export default function PlanUpdateScreen\(\{ navigation, route \}\)/);
    expect(update).toMatch(/!focusStyle \|\|/);
  });
});
