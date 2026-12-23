/**
 * CO-3 (cohesion audit 2026-07-09,
 * docs/ux-world-class-audit-2026-07-09/cohesion-01-flow-language.md):
 * workout completion never gestured onward to Progress or Coach. Source
 * guards, in the repo's own convention for this screen
 * (WorkoutSummaryScreen.feedback.guard.test.js), because the screen's real
 * data loads (SQLite, wellbeing reads, mesocycle week) make a full render
 * harness fragile; these pin the exact condition expressions, copy and
 * navigation targets against the real source so any regression here fails
 * loudly rather than silently reintroducing the dead-end.
 */
const fs = require('fs');
const path = require('path');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'WorkoutSummaryScreen.js'), 'utf8');

// RE-PINNED (layout, design audit r8 V-017): when the "Your block" panel is drawn it carries the progress link as its last
// row, so the onward rows draw that link only without the block panel (`showProgressLink && !blockShown`). Same links, same gates.
describe('CO-3: onward links render only under a genuinely relevant state', () => {
  test('the Progress link fires on a PR or a strong 4-week volume verdict, never in read-only', () => {
    expect(SOURCE).toContain("const firstPrWithExercise = detectedPRs.find(pr => pr?.exerciseId) || null;");
    expect(SOURCE).toMatch(
      /const showProgressLink = !readOnly\s*&&\s*\(!!firstPrWithExercise \|\| comparison\?\.verdict === 'best' \|\| comparison\?\.verdict === 'up'\);/
    );
  });

  test('the Coach link reuses the SAME unseen-coach-change signal as the tab badge, never a generic upsell', () => {
    // Reuses T2's hasUnseenCoachChange (useAppStore), the exact flag that
    // drives the Coach-tab icon badge -- not a new independent condition.
    expect(SOURCE).toContain('hasUnseenCoachChange: s.hasUnseenCoachChange,');
    // D237 addendum: the tab badge also stands down while coaching is paused, so the link does too.
    expect(SOURCE).toContain('const showCoachLink = !readOnly && hasUnseenCoachChange && !coachingPaused;');
  });

  test('both links are gated out entirely on the read-only history view', () => {
    expect(SOURCE).toMatch(/const showProgressLink = !readOnly/);
    expect(SOURCE).toMatch(/const showCoachLink = !readOnly && hasUnseenCoachChange && !coachingPaused;/);
  });

  // Volyume is fully free (founder decision 2026-09-03): the old Pro-only
  // re-check on this link is gone.
  test('the Coach link carries no tier gate any more', () => {
    const site = SOURCE.indexOf('const showCoachLink =');
    expect(site).toBeGreaterThan(-1);
    expect(SOURCE.slice(site, site + 120)).not.toMatch(/tier/);
  });
});

describe('CO-3: onward links use the quiet CO-2 link register, not a banner', () => {
  // RE-POINTED (LOC-868): the links are hairline SummaryRows (the kit's row), not pills; neutral by
  // construction (no tint prop exists on the row).
  // Re-pinned 2026-12-20: usability round one (B7): the photo prompt moved below the sets and the week's volume, so this block's end anchor is
  // now the "Your sets" section that follows it. The block's own content is unchanged.
  test('renders as hairline rows (SummaryRow), not pills', () => {
    const block = SOURCE.slice(SOURCE.indexOf('{((showProgressLink && !blockShown) || showCoachLink) && ('), SOURCE.indexOf('<RevealSection delay={1220}>'));
    expect(block.match(/<SummaryRow/g)).toHaveLength(3); // progress, coach, and the constraint line's own link
    expect(SOURCE).not.toMatch(/onwardLink/);
  });

  test('the onward-link rows are never amber/primary tinted', () => {
    const row = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'summary', 'SummaryRow.js'), 'utf8');
    expect(row).not.toContain('colors.primary');
    expect(row).not.toContain('primaryBg');
  });

  test('both link rows are conditionally rendered, only inside the showProgressLink/showCoachLink checks', () => {
    expect(SOURCE).toContain('{((showProgressLink && !blockShown) || showCoachLink) && (');
    expect(SOURCE).toContain('{showProgressLink && !blockShown && (');
    expect(SOURCE).toContain('{showCoachLink && (');
  });
});

describe('CO-3: training-only copy, no weight/body/intake references', () => {
  test('Progress link copy names the lift, never a number of kg or a body metric', () => {
    // RE-PINNED 2026-12-19 (design round 2, W-005): the lift's name moved to the row's detail line so it cannot wrap an
    // orphan word at 360; the words stay training-only.
    expect(SOURCE).toContain("const progressLinkLabel = 'See your progress';");
    expect(SOURCE).toContain("? (firstPrWithExercise.exerciseName || firstPrWithExercise.exercise || 'that lift')");
  });

  test('Coach link copy is the calm, generic "this week\'s review" line', () => {
    expect(SOURCE).toContain('See this week&apos;s coaching decision');
    expect(SOURCE).toContain('accessibilityLabel="See this week\'s coaching decision"');
  });

  test('neither link string mentions weight, calories, kg or intake', () => {
    const block = SOURCE.slice(
      SOURCE.indexOf('{((showProgressLink && !blockShown) || showCoachLink) && ('),
      SOURCE.indexOf('<RevealSection delay={1220}>'),
    );
    expect(block.toLowerCase()).not.toMatch(/kg\b|calorie|weight|intake|bodyweight/);
  });
});

describe('CO-3: navigation targets are pinned to the correct destinations', () => {
  // D231 (batch 4): the Progress tab is gone; ExerciseDetail and LiftProgress are in the Coach stack (ProfileTab).
  test('a PR routes to that exercise\'s own trend (ExerciseDetail), matching the existing PR deep-link pattern', () => {
    expect(SOURCE).toContain('function handleSeeProgress() {');
    const site = SOURCE.indexOf('function handleSeeProgress() {');
    const body = SOURCE.slice(site, site + 400);
    expect(body).toContain("if (firstPrWithExercise) {");
    // D255 lane A: both open so Back returns to the summary (in place where this stack holds the screen).
    expect(body).toContain('openExerciseFromSummary(firstPrWithExercise.exerciseId);');
    expect(body).toContain("openFromSummary('LiftProgress');");
    expect(SOURCE).toContain("navigation.navigate('WorkoutExerciseDetail', { exerciseId });");
    expect(SOURCE).toContain("navigateCrossTab(navigation, 'ProfileTab', screen, { ...params, returnToTab: currentTabName(navigation) });");
  });

  test('the Progress link calls handleSeeProgress, not a hand-rolled navigate', () => {
    expect(SOURCE).toContain('onPress={handleSeeProgress}');
  });

  test('the Coach link opens CoachOutput, the withProGuard-wrapped route, with the way back to this tab', () => {
    expect(SOURCE).toContain("onPress={() => openFromSummary('CoachOutput')}");
  });

  test('neither new link uses a raw getParent().navigate (navigateCrossTab.guard.test.js convention)', () => {
    const block = SOURCE.slice(
      SOURCE.indexOf('{((showProgressLink && !blockShown) || showCoachLink) && ('),
      SOURCE.indexOf('<RevealSection delay={1220}>'),
    );
    expect(block).not.toMatch(/getParent\(\)\??\.navigate\(/);
  });
});
