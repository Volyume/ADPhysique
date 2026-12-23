// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
import fs from 'fs';
import path from 'path';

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
    // RE-POINTED (LOC-868): the summary's footer action reads "Share workout" (the approved frame),
    // with the same spoken label; it always opens the normal share screen.
    expect(workoutSummary).toContain('accessibilityLabel="Share workout"');
    expect(combined).toContain('shareable review of your training year');
    expect(combined).toContain('accessibilityLabel="Previous slide"');
    expect(combined).toContain('accessibilityLabel="Next slide"');
    expect(combined).not.toContain('accessibilityLabel="Make a card"');
    expect(combined).not.toContain('>Make a card<');
    expect(combined).not.toContain('your training year in one card');
    expect(combined).not.toContain('accessibilityLabel="Previous card"');
    expect(combined).not.toContain('accessibilityLabel="Next card"');
    expect(combined).not.toContain('Share workout card');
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
    // RE-PINNED 19 Dec 2026 (design round 2, W-025/R1): an action belonging to a panel is its last row as a NavRow, so the
    // hero's share door is a NavRow inside the card, not a small outline Button in its corner. Still a contained, neutral,
    // non-amber control with the same words and spoken label; the old corner-button StyleSheet key must stay gone.
    expect(liftProgress).toMatch(/<NavRow\s+inPanel[^>]*label="Create share image"[^>]*accessibilityLabel="Create share image"/);
    expect(liftProgress).not.toContain('heroCtaRow');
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
    // RE-POINTED (LOC-864, piece 7): the approved Train draws "All sessions" as the subordinate text link at the
    // end of the Recent sessions head (SectionHeader), not an outlined button; it stays neutral and non-amber.
    expect(analytics).toMatch(/<SectionHeader\s+title="Recent workouts"\s+linkLabel="All workouts"/);
    // RE-POINTED (18 Dec 2026): the link's drawn face moved into SectionLinkFace inside SectionHeader.js, so Today's
    // "Change" and Train's "Manage" are drawn by the same code; the muted, non-amber words are pinned there, and
    // SectionHeader must still draw its own link through it.
    const sectionHeader = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'SectionHeader.js'), 'utf8');
    expect(sectionHeader).toMatch(/<Type role="link" tone="muted">\{label\}<\/Type>/);
    expect(sectionHeader).toMatch(/<SectionLink\b[^>]*label=\{linkLabel\}/);;
    expect(analytics).not.toMatch(/seeAllButton:\s*\{/);
    expect(analytics).not.toMatch(/seeAll:\s*\{/);
  });

  test('entry and purchase trust links use contained neutral chrome', () => {
    const welcome = read('WelcomeScreen.js');
    const upgrade = read('ProUpgradeScreen.js');
    const credits = read('CreditsScreen.js');

    // Founder spec 2026-09-04 (D145): Welcome's sign-in is a TEXT action, not a
    // pill. F-024 (LOC-870): it is now the shared tertiary Button (a 48 dp
    // target of its own, no TouchableOpacity, no local link style, no
    // underline). The pin's intent (a deliberate, accessible secondary control
    // rather than an underlined link) is unchanged.
    expect(welcome).toMatch(/<Button\s+variant="tertiary"[\s\S]{0,200}Already have an account\? Sign in/);
    expect(welcome).not.toMatch(/signInLink|TouchableOpacity/);
    expect(welcome).not.toContain("textDecorationLine: 'underline'");

    expect(upgrade).toContain('title="Skip for now"');
    expect(upgrade).toContain('variant="outline"');
    // Founder ruling 2026-08-06 (design audit addendum 2): the restore and
    // policy links became the shared <Button variant="outline"> - which IS
    // the contained neutral chrome this test pins. Same rule, enforced
    // through the variant choice instead of byte-pinned local pill styles.
    expect(upgrade).toMatch(/variant="outline"[\s\S]{0,300}accessibilityLabel="Restore purchases"/);
    // Re-anchored under C7: the button still uses the contained neutral
    // outline chrome, but its accessibility label now names what it
    // actually opens (a feature-downgrade explainer). "Subscription
    // terms" moved to the real Terms of use link added beside it.
    expect(upgrade).toMatch(/variant="outline"[\s\S]{0,300}accessibilityLabel="What stays if you switch back to Free later"/);
    expect(upgrade).toMatch(/accessibilityLabel="Terms of use"/);
    expect(upgrade).not.toContain('secondaryLinkText');
    expect(upgrade).not.toContain("textDecorationLine: 'underline'");

    // RE-PINNED 19 Dec 2026 (design round 2, R1): the three source links on Credits are each the last row of their card as a
    // NavRow (neutral, a 48 dp row of its own), no longer outlined TouchableOpacity buttons inside it. Same rule: three
    // contained, neutral, non-amber, non-underlined links, each with its spoken label.
    // Re-pinned 2026-12-20 (design round 4, Z-024): a fourth NavRow, the support mail row, closes its own panel.
    expect(credits.match(/<NavRow inPanel label=/g)?.length).toBe(4);
    expect(credits).toContain('accessibilityLabel="Open Food Facts website"');
    expect(credits).toContain('accessibilityLabel="CoFID dataset on gov.uk"');
    expect(credits).toContain('accessibilityLabel="USDA FoodData Central website"');
    expect(credits).not.toContain('TouchableOpacity');
    expect(credits).not.toMatch(/link: \{[\s\S]*color: colors\.primary/);
    expect(credits).not.toContain("textDecorationLine: 'underline'");

    // C3 (D71), 2026-07-11: the PaywallScreen legal-row assertions were retired
    // with the screen (orphaned duplicate upgrade surface, deleted). Their
    // intent -- legal/trust links render through contained neutral chrome, not
    // underlined text -- remains pinned for the live surfaces above (Welcome,
    // ProUpgrade, Credits). ProUpgrade's own restore/policy chrome is contained
    // (styles.restoreLink / styles.policyLink), not underlined.
  });
});
