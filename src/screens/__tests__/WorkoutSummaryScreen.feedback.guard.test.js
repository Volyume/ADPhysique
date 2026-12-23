import fs from 'fs';
import path from 'path';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'WorkoutSummaryScreen.js'), 'utf8');

describe('WorkoutSummaryScreen feedback controls', () => {
  test('uses stable rating values and wrap-safe rows after workout completion', () => {
    expect(SOURCE).toContain("const values = field === 'jointDiscomfort'");
    expect(SOURCE).toContain('? [0, 1, 2, 3]');
    expect(SOURCE).toContain(': Array.from({ length: max }, (_, i) => i + 1);');
    // Re-pinned 2026-12-20: usability round one. The values are the kit's ChipRow (equal cells across the panel, radio
    // role and 48 dp from the kit), each chip speaking its number and its word, with the words for the two ends drawn
    // under the row so the scale is named before a tap. The stable values above are unchanged.
    expect(SOURCE).toMatch(/<ChipRow\s+options=\{values\.map\(\(i\) => \(\{ value: i, label: String\(i\), accessibilityLabel: labels\?\.\[i\] \? `\$\{i\}, \$\{labels\[i\]\}` : String\(i\) \}\)\)\}\s+value=\{value\}\s+onChange=\{onChange\}/);
    expect(SOURCE).toMatch(/ratingEnds: \{ flexDirection: 'row', justifyContent: 'space-between'/);
  });

  // RE-POINTED (LOC-868): the footer is the approved frame's two stacked full-width actions: "Done" the
  // solid ink primary, "Share workout" the outlined secondary (always, no video step-up). The footer
  // keeps its flat bottom token, its own hairline and no measured height (the contract
  // bottomBarInset.guard pins); the old doneBtn/shareFooterBtn style objects are gone.
  test('keeps completed-workout footer compact and stable', () => {
    expect(SOURCE).toMatch(/stickyFooter: \{\s*borderTopWidth: StyleSheet\.hairlineWidth,\s*paddingTop: spacing\.sm,/);
    expect(SOURCE).toMatch(/<View style=\{\[styles\.stickyFooter, live\.stickyFooter, \{ paddingBottom: spacing\.lg \}\]\}>/);
    expect(SOURCE).not.toMatch(/setFooterHeight/);
    expect(SOURCE).not.toContain('<TouchableOpacity');
    expect(SOURCE).toContain("title={saving ? 'Saving' : 'Done'}");
    expect(SOURCE).toMatch(/title=\{saving \? 'Saving' : 'Done'\}[\s\S]*?variant="primary"/);
    expect(SOURCE).toMatch(/title="Share workout"\s+icon="share-social-outline"\s+variant="secondary"/);
    expect(SOURCE).toMatch(/footerStack: \{ rowGap: spacing\.sm \}/);
    expect(SOURCE).not.toMatch(/doneBtn|shareFooterBtn|SHARE_FOOTER_MIN_WIDTH/);
  });

  // RE-POINTED (LOC-868): the save-template prompt is SaveWorkoutSheet, on the shared BottomSheet, with
  // one primary Save and a quiet Cancel, in the kit's type roles.
  test('save-template modal follows the same compact completion styling', () => {
    const sheet = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'summary', 'SaveWorkoutSheet.js'), 'utf8');
    expect(sheet).toContain('<Type role="sheetTitle">Save this workout to reuse</Type>');
    expect(sheet).toMatch(/title="Save"[\s\S]*?disabledReason=/);
    expect(sheet).toMatch(/title="Cancel"\s+variant="tertiary"/);
    expect(SOURCE).toMatch(/<SaveWorkoutSheet\s+visible=\{templateModalVisible\}/);
  });

  test('keeps optional post-workout ratings collapsed until the user opens them', () => {
    // old -> new (design-usability-audit-2026-07-09 lane-07 SAFE sweep, L01-B39):
    // "Session feedback" / "Rate this session" reworded to "Workout feedback" /
    // "Rate this workout" so the completed unit reads as "workout" throughout,
    // matching the "Workout complete" header on this screen.
    expect(SOURCE).toContain('const [feedbackExpanded, setFeedbackExpanded] = useState(false);');
    // CP-10 stage 3 (theming FINAL batch, 2026-07-10): sectionTitle gained a
    // live.sectionTitle override (source: useTheme.js); frozen style
    // byte-identical.
    expect(SOURCE).toContain('>Workout feedback</SectionLabel>');
    expect(SOURCE).toContain('Rate this workout');
    // lead ruling 2026-12-23: the screens say "workout".
    expect(SOURCE).toContain('placeholder="Anything notable from this workout"');
    // Re-pinned (Campaign 24 Wave A, WAVE-A-FINDINGS.md COPY_DEFECT :1744):
    // the placeholder used to hard-code 'kg' regardless of the user's chosen
    // unit; it now branches on the store's units, matching the tonnage hero
    // fix on the same screen (UNIT_DEFECT :1220-1226).
    // RE-POINTED 2026-12-20 (design round 4, X-004): the example is one short line, not three.
    expect(SOURCE).toContain("placeholder={`Anything to remember? e.g. try ${units === 'lbs' ? formatLoad(84, 'lbs') : formatLoad(85, 'kg')}, wider grip`}");
    expect(SOURCE).not.toContain('Tell your coach');
    expect(SOURCE).not.toContain('const [feedbackExpanded, setFeedbackExpanded] = useState(!readOnly);');
    expect(SOURCE).not.toContain('Add session feedback');
  });

  test('does not delay completed workout controls behind reveal animations', () => {
    const revealSource = SOURCE.slice(
      SOURCE.indexOf('function RevealSection'),
      SOURCE.indexOf('// StatBox renders'),
    );
    expect(SOURCE).toContain('function RevealSection({ children })');
    expect(SOURCE).toContain('return <View>{children}</View>;');
    expect(revealSource).not.toContain('Animated.timing');
  });

  // RE-POINTED (LOC-868): the "Why this status?" toggle and the calm recap row are a Press row and a
  // SummaryRow in the kit's neutral roles (ink and muted); neither names a primary or tinted colour.
  test('keeps optional explanation and calm recap actions neutral, not cheap amber links', () => {
    const why = SOURCE.slice(SOURCE.indexOf("label={expandedVolumeWhy ? 'Hide explanation' : 'Why this status?'}"), SOURCE.indexOf('{volumeNotes.map'));
    expect(why).toContain('<Type role="action">');
    expect(why).not.toMatch(/colors\.primary|primaryBg/);
    expect(SOURCE).toContain('leading={<Icon name="film-outline" role="row" color={chevronColor} />}');
    const recap = SOURCE.slice(SOURCE.indexOf('COMP-005 + D2: block-end recap'), SOURCE.indexOf('D2: phase-completion'));
    expect(recap).not.toMatch(/colors\.primary|primaryBg/);
  });
});
