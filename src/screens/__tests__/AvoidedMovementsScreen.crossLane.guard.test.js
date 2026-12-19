/**
 * CC33 D112 R6 (injury/disability audit W4, 2026-08-28) - closes audit
 * T1-20: the preference lane (this screen) and the capability lane
 * (Injuries and limitations) never cross-referenced each other. Adds one
 * quiet, always-visible line pointing to Injuries and limitations.
 *
 * Source-level guard (fs.readFileSync + regex): this screen has no
 * existing render harness (it reads live capability/db state on focus),
 * so this follows the repo convention used across the other capability
 * cross-reference additions in this same campaign (e.g.
 * HomeScreen.capabilityVisibility.guard.test.js, WorkoutSummaryScreen.
 * constraintEffectLine.guard.test.js).
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'AvoidedMovementsScreen.js'), 'utf8');

describe('T1-20: AvoidedMovementsScreen cross-references Injuries and limitations', () => {
  test('renders the exact cross-lane line', () => {
    // RE-WORDED (LOC-864, F-399): "live under" was jargon; the line says what to do.
    expect(SRC).toContain('For an injury, pain or a condition, use Injuries and limitations.');
  });

  test('is tappable through to the HowYouTrain route', () => {
    const site = SRC.indexOf('For an injury, pain or a condition, use Injuries and limitations.');
    expect(site).toBeGreaterThan(-1);
    const before = SRC.slice(Math.max(0, site - 400), site);
    expect(before).toMatch(/onPress=\{\(\) => \{ haptics\.selection\(\); navigation\.navigate\('HowYouTrain'\); \}\}/);
    // RE-POINTED (LOC-918, piece 7b): the row is the shared Press now, which sets the button role itself and takes its spoken name as `label`.
    expect(before).toContain('<Press');
    expect(before).toContain('label="For an injury, pain or a condition, use Injuries and limitations"');
  });

  // RE-PINNED (layout, design audit r8 V-039): the pointer is the last row of the scroll content, after the add button and
  // the list or empty state, so the screen's real action comes first. Still unconditional, so visible in every list state.
  test('renders unconditionally (after the loading/empty/list branches, inside the scroll), so it is visible regardless of list state', () => {
    const addSite = SRC.indexOf('title="Add a movement to avoid"');
    const crossLaneSite = SRC.indexOf('For an injury, pain or a condition, use Injuries and limitations.');
    const scrollEnd = SRC.indexOf('</ScrollView>');
    expect(addSite).toBeGreaterThan(-1);
    expect(crossLaneSite).toBeGreaterThan(addSite);
    expect(crossLaneSite).toBeLessThan(scrollEnd);
  });

  test('crossLaneRow/crossLaneText styles exist and use theme tokens (muted, quiet - not a banner)', () => {
    expect(SRC).toMatch(/crossLaneRow: \{[\s\S]*flexDirection: 'row'/);
    // RE-POINTED (LOC-918, piece 7b): the line is the shared Type in the detail role with the muted tone (no literal caption style or colour); the style keeps only its layout.
    expect(SRC).toMatch(/crossLaneText: \{ flex: 1 \}/);
    expect(SRC).toMatch(/<Type role="detail" tone="muted" style=\{styles\.crossLaneText\}>/);
  });
});
