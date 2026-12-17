/**
 * ProgressPhotosScreen.suppressionCard.guard.test.js
 *
 * S7-1 (progress-tab audit second pass, 2026-09-25): the check-in timeline
 * card withheld its score, change and confidence cells under suppression
 * (calm mode or an open ED flag) but rendered the leanness band ("Lean",
 * "Very Lean", a body-composition judgement) and the card's bodyweight
 * caption regardless, on every dated card. Source guard, matching this
 * screen's convention (wellbeingFailClosed.guard.test): both are now gated
 * on the same `suppressed` the sibling cells use.
 */
import fs from 'fs';
import path from 'path';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'ProgressPhotosScreen.js'), 'utf8');

describe('S7-1: the timeline card withholds the leanness band and the weight under suppression', () => {
  // LOC-1217 (owner answer 11 Dec 2026, s4): there is no Leanness cell any more (the band ladder is not shown at all).
  // Under suppression no cell is drawn on either set layout; the reason line stands in for them.
  test('no Leanness cell exists, and no cell is drawn under suppression on either layout', () => {
    expect(SOURCE).not.toMatch(/leannessBandLabel/);
    expect(SOURCE).not.toMatch(/label: 'Leanness'/);
    expect(SOURCE).toMatch(/const fields = m\.scanSummary && !suppressed/);
    expect(SOURCE).toMatch(/const cells = m\.scanSummary && !suppressed \? m\.scanSummary : null;/);
  });

  test('the card weight caption is null under suppression', () => {
    expect(SOURCE).toMatch(/const weightText = \(!suppressed && !hideExactScans && Number\.isFinite\(item\.weightKg\)\)/);
    expect(SOURCE).not.toMatch(/const weightText = Number\.isFinite\(item\.weightKg\) \? formatBodyWeight/);
  });

  test('suppressed is the screen\'s calm-or-ED verdict, fail-closed', () => {
    expect(SOURCE).toMatch(/const suppressed = photoSuppressed \|\| calm;/);
  });
});
