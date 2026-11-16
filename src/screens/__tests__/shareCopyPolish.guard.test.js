import fs from 'fs';
import path from 'path';

// RE-POINTED (P1-03, LOC-398): `variant="outline"` is retired into
// `variant="secondary"` (the raised surface2, a border edge, a textPrimary
// label), so every anchor below that read an outline Button now reads the same
// Button as secondary. The contract each test pins is unchanged: a contained,
// neutral control, not a loose amber text link.
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
// RE-POINTED (D231, app layout rework batch 4): AnalyticsScreen.js is retired; the
// Progress rows are components/coach/CoachProgress.js (drawn by the Coach screen).
const readProgressRows = () => fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'coach', 'CoachProgress.js'), 'utf8');

describe('share copy polish', () => {
  test('share CTAs say what happens instead of using card jargon', () => {
    const analytics = readProgressRows();
    const bodyMetrics = read('BodyMetricsScreen.js');
    const yearOfLifts = read('YearOfLiftsScreen.js');
    const subscriptionPolicy = read('SubscriptionPolicyScreen.js');
    const workoutSummary = read('WorkoutSummaryScreen.js');
    const combined = `${analytics}\n${bodyMetrics}\n${yearOfLifts}\n${subscriptionPolicy}\n${workoutSummary}`;

    expect(combined).toContain('Create share image');
    // D229 addendum 14: the summary footer's label is a pair now (with a
    // video the share can use it says so); the plain form is unchanged.
    expect(workoutSummary).toContain('accessibilityLabel="Share session"');
    expect(combined).toContain('shareable review of your training year');
    expect(combined).toContain('accessibilityLabel="Previous slide"');
    expect(combined).toContain('accessibilityLabel="Next slide"');
    expect(combined).not.toContain('accessibilityLabel="Make a card"');
    expect(combined).not.toContain('>Make a card<');
    expect(combined).not.toContain('your training year in one card');
    expect(combined).not.toContain('accessibilityLabel="Previous card"');
    expect(combined).not.toContain('accessibilityLabel="Next card"');
    expect(combined).not.toContain('Share session card');
  });

  test('Progress-row share CTAs are contained controls, not loose amber text links', () => {
    const analytics = readProgressRows();
    // R9 (D70), 2026-07-11: the hand-rolled milestoneCtaButton TouchableOpacity
    // + text pair was replaced by the shared Button primitive (variant=
    // "outline"), so the old style-pair pin no longer matches. The pin's
    // INTENT survives unchanged: every "Create share image" CTA is still a
    // contained, bordered control with neutral textPrimary ink, never a loose
    // amber text link -- Button.js's own outline variant IS that contract
    // (buildVariants: outline = { bg: c.surface, fg: c.textPrimary, border:
    // c.border }), just resolved by the primitive instead of a screen-local
    // StyleSheet pair. Re-anchored to the Button call sites; the deleted
    // milestoneCtaButton/milestoneCta StyleSheet keys must stay gone.
    // RE-ANCHORED again (founder device order 2026-08-17): the tonnage-
    // milestone Moment — the landing's last share CTA — is retired, so the
    // landing now carries ZERO "Create share image" CTAs. The contained-
    // control contract continues to apply to the relocated CTA on
    // LiftProgressScreen below.
    expect(analytics).not.toMatch(/Create share image/);
    expect(analytics).not.toMatch(/milestoneCtaButton:\s*\{/);
    expect(analytics).not.toMatch(/milestoneCta:\s*\{/);
    expect(analytics).not.toContain('trainingLoadCtaRow');

    // The relocated hero's own share CTA lives on LiftProgressScreen now,
    // same contained-control contract.
    const liftProgress = read('LiftProgressScreen.js');
    expect(liftProgress).toMatch(/<Button\s+variant="secondary"[\s\S]{0,220}?title="Create share image"/);
    expect(liftProgress).toContain('style={styles.heroCtaRow}');
  });

  // RE-POINTED (D231, app layout rework batch 2): Recent sessions and their "All
  // sessions" link moved from Progress to Train; the chrome rule is unchanged.
  test('Train recent sessions link uses contained neutral chrome', () => {
    const analytics = read('PlansScreen.js');
    // R9 (D70), 2026-07-11: seeAllButton -> shared Button primitive (variant=
    // "outline"); the icon now renders through Button's own `icon` prop
    // (tinted to the variant's ink, textPrimary), rather than a standalone
    // Ionicons at textSecondary. The pin's intent -- a contained, neutral,
    // non-amber control -- is unchanged and is guaranteed by Button.js's own
    // outline variant contract; re-anchored to the Button call site, and the
    // deleted seeAllButton/seeAll StyleSheet keys must stay gone.
    expect(analytics).toMatch(/<Button\s+variant="secondary"[\s\S]{0,220}?icon="list-outline"[\s\S]{0,220}?title="All sessions"/);
    expect(analytics).not.toMatch(/seeAllButton:\s*\{/);
    expect(analytics).not.toMatch(/seeAll:\s*\{/);
  });

  test('entry and purchase trust links use contained neutral chrome', () => {
    const welcome = read('WelcomeScreen.js');
    const upgrade = read('ProUpgradeScreen.js');
    const credits = read('CreditsScreen.js');

    // Founder spec 2026-09-04 (D145): Welcome's sign-in is a TEXT action,
    // not a pill: a full touch target, no underline, and the accent only on
    // the verb. The pin's intent (a deliberate, accessible secondary control
    // rather than an underlined link) is unchanged.
    expect(welcome).toMatch(/signInLink: \{ minHeight: touchTarget\.minimum/);
    expect(welcome).not.toContain("textDecorationLine: 'underline'");
    expect(welcome).toMatch(/signInAction: \{[^}]*color: colors\.primary/);

    expect(upgrade).toContain('title="Skip for now"');
    expect(upgrade).toContain('variant="secondary"');
    // Founder ruling 2026-08-06 (design audit addendum 2): the restore and
    // policy links became the shared <Button variant="secondary"> - which IS
    // the contained neutral chrome this test pins. Same rule, enforced
    // through the variant choice instead of byte-pinned local pill styles.
    expect(upgrade).toMatch(/variant="secondary"[\s\S]{0,300}accessibilityLabel="Restore purchases"/);
    // Re-anchored under C7: the button still uses the contained neutral
    // outline chrome, but its accessibility label now names what it
    // actually opens (a feature-downgrade explainer). "Subscription
    // terms" moved to the real Terms of use link added beside it.
    expect(upgrade).toMatch(/variant="secondary"[\s\S]{0,300}accessibilityLabel="What stays if you switch back to Free later"/);
    expect(upgrade).toMatch(/accessibilityLabel="Terms of use"/);
    expect(upgrade).not.toContain('secondaryLinkText');
    expect(upgrade).not.toContain("textDecorationLine: 'underline'");

    // CP-10 batch D, 2026-07-10: CreditsScreen is live-themed, so the three
    // trust links now carry the style-array form [styles.linkButton,
    // live.linkButton]. Same pin (three contained links), new shape.
    expect(credits.match(/style=\{\[styles\.linkButton, live\.linkButton\]\}/g)?.length).toBe(3);
    expect(credits).toMatch(/linkButton: \{[\s\S]*minHeight: touchTarget\.minimum,[\s\S]*borderColor: colors\.border,[\s\S]*backgroundColor: colors\.surface2/);
    expect(credits).toContain('link: {\n    ...type.label,\n    color: colors.textPrimary,');
    expect(credits).not.toMatch(/link: \{[\s\S]*color: colors\.primary/);

    // C3 (D71), 2026-07-11: the PaywallScreen legal-row assertions were retired
    // with the screen (orphaned duplicate upgrade surface, deleted). Their
    // intent -- legal/trust links render through contained neutral chrome, not
    // underlined text -- remains pinned for the live surfaces above (Welcome,
    // ProUpgrade, Credits). ProUpgrade's own restore/policy chrome is contained
    // (styles.restoreLink / styles.policyLink), not underlined.
  });
});
