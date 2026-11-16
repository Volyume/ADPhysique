/**
 * AC-3 (docs/ux-world-class-audit-2026-07-09/SCORECARD.md, D14 Group A,
 * approved in full): the "Continue workout" card's subtitle and chevron used
 * `withAlpha(colors.background, 0.8)` as INK on the card's filled
 * `colors.success` background. `colors.background` is the screen background
 * token (near-white in light theme), so on a filled card it produced poor
 * contrast in light theme instead of a softened on-primary ink. Fixed to
 * `withAlpha(colors.onPrimary, 0.8)`, matching `continueTitle`'s own
 * `colors.onPrimary`.
 *
 * `continueIcon`'s `withAlpha(colors.background, alpha.soft)` is a genuine
 * background FILL (the icon-circle backing), not ink, and is deliberately
 * left untouched.
 *
 * CP-10 stage 3 (theming batch 2, 2026-07-10): HomeScreen now reads a live
 * theme (src/hooks/useTheme.js) for its colour tokens, so the frozen
 * `colors.*` singleton import was replaced with `t.colors.*` at JSX call
 * sites (the STATIC StyleSheet.create definitions below stay byte-identical
 * -- see the "still reads withAlpha(colors.background, ...)" test, which is
 * unchanged and still passes against that frozen block). The chevron's
 * inline `color` prop is one such call site, so its literal text moved from
 * `colors.onPrimary` to `t.colors.onPrimary`; the pinned RULE -- onPrimary,
 * never background, as the ink on the filled continue-card -- is unchanged.
 *
 * D1 sweep (design-consistency-audit-2026-08-06, DD36/DD37): the raw 0.8
 * alpha literal (matching no named stop) and the raw icon size 18 (off the
 * iconSize scale) were tokenised to alpha.half (the nearest named stop) and
 * iconSize.md respectively -- a sub-pixel-level visual difference at most.
 * The RULE this test pins (onPrimary ink, never background) is unchanged;
 * only the literal-vs-token assertions below were re-anchored to match.
 *
 * B-A1 (Stage-0 quick fixes, 2026-11-16, re-pointed under AC-0.2, nothing
 * loosened): the half-strength onPrimary ink this file used to pin measured
 * 2.74:1 on the dark card and 2.13:1 (sub-line) and 3.79:1 (title) on the
 * light card, under the 4.5:1 bar. The rule it pins is the same, ink is the
 * "ink on a fill" token and never `colors.background`, now stated with the
 * success fill's own token, `onSuccess` (near-black in dark, white in light),
 * at full strength. The contrast itself is pinned for every palette in
 * src/styles/__tests__/continueCardContrast.test.js.
 */
const fs = require('fs');
const path = require('path');

const HOME = fs.readFileSync(path.resolve(__dirname, '../HomeScreen.js'), 'utf8');

describe('AC-3 / B-A1: Continue-workout card ink uses colors.onSuccess, not colors.background', () => {
  test('the chevron ink is t.colors.onSuccess', () => {
    expect(HOME).toMatch(
      /<Ionicons name="chevron-forward" size=\{iconSize\.md\} color=\{t\.colors\.onSuccess\} \/>/,
    );
  });

  test('the subtitle (continueSub) ink is colors.onSuccess', () => {
    expect(HOME).toMatch(
      /continueSub: \{ \.\.\.type\.caption, color: colors\.onSuccess, marginTop: spacing\.xxs \},/,
    );
  });

  test('no ink on the card still reads withAlpha(colors.background, ...)', () => {
    // The only surviving withAlpha(colors.background, ...) use in this file
    // must be the continueIcon's genuine background FILL, never an ink/text
    // colour on the filled continueCard.
    const matches = [...HOME.matchAll(/withAlpha\(colors\.background,[^)]*\)/g)];
    expect(matches.length).toBe(1);
    const site = HOME.indexOf(matches[0][0]);
    const window = HOME.slice(Math.max(0, site - 120), site + 40);
    expect(window).toMatch(/backgroundColor: withAlpha\(colors\.background, alpha\.soft\)/);
  });

  test('continueTitle and the fixed ink sites agree on colors.onSuccess', () => {
    expect(HOME).toMatch(/continueTitle: \{ \.\.\.type\.bodyStrong, color: colors\.onSuccess \},/);
  });
});
