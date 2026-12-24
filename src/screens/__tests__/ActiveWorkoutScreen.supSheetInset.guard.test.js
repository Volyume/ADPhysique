// D36a (item 17 modal tails, lead-ruled under D33, 2026-07-10). The
// superset heads-up and unilateral-suggest modals share supOverlay/supSheet/
// supSheetContent styles; supSheetContent's paddingBottom was a fixed
// spacing.xxl token with no Android edge-to-edge safe-area inset, so the
// primary/secondary buttons under the tip text could sit flush against (or
// behind) the gesture nav bar. This build stays a raw Modal by ruling (an
// education moment with its own scroll behaviour, not a BottomSheet
// candidate) but widens the padding at both call sites to
// Math.max(spacing.xxl, insets.bottom + spacing.lg), the same
// Math.max(token, insets.bottom + token) contract
// bottomBarInset.guard.test.js pins for ActiveWorkout's bottom bar and
// FoodSearchScreen's plateBar. One style fix covers both modals since they
// share the style object.
import fs from 'fs';
import path from 'path';

const ACTIVE_WORKOUT = fs.readFileSync(
  path.join(__dirname, '..', 'ActiveWorkoutScreen.js'),
  'utf8',
);
// D228 item 9 (monolith first cut): the sheets' JSX moved to SessionSheets.js;
// pins on that JSX read it from there, the screen keeps every handler.
const SHEETS = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'SessionSheets.js'),
  'utf8',
);


describe('ActiveWorkoutScreen superset/unilateral sheet bottom inset (D36a)', () => {
  test('both modals widen supSheetContent with the safe-area inset', () => {
    // RE-PINNED (LOC-1120, D2): the three prompts (superset, per-side, stale) now draw through
    // one InfoSheet, so the inset-aware padding is written once, on the scale tokens.
    const occurrences = SHEETS.match(
      /contentContainerStyle=\{\[styles\.supSheetContent,\s*\{\s*paddingBottom:\s*Math\.max\(pv\.space\.xl,\s*insets\.bottom\s*\+\s*pv\.space\.lg\)\s*\}\]\}/g,
    ) ?? [];
    expect(occurrences.length).toBe(1);
    // RE-PINNED (owner, 24 Dec 2026): two prompts are left; one-sided lifts log per side from the start, with no question.
    expect(SHEETS.match(/<InfoSheet\s+insets=\{insets\}/g)?.length).toBe(2);
  });

  test('the superset heads-up modal uses the inset-aware contentContainerStyle', () => {
    const supersetWindow = SHEETS.match(/<InfoSheet\s+insets=\{insets\}[\s\S]{0,300}visible=\{!!supersetHeadsUp\}/)?.[0] ?? '';
    expect(supersetWindow).toBeTruthy();
  });

  test('the per-side question is gone, not left behind without its inset', () => {
    expect(SHEETS).not.toContain('unilateralSuggest');
    expect(ACTIVE_WORKOUT).not.toContain('unilateralSuggest');
  });

  test('these two modals stay raw Modals, not BottomSheet, by ruling', () => {
    // RE-PINNED (LOC-1120, D2): the Modal is the InfoSheet's, which the heads-up draws through.
    const infoSheet = SHEETS.match(/function InfoSheet\([\s\S]*?\n\}\n/)?.[0] ?? '';
    expect(infoSheet).toContain('<Modal');
    expect(infoSheet).not.toContain('<BottomSheet');
    expect(SHEETS).toMatch(/<InfoSheet\s+insets=\{insets\}\s+reduceMotion=\{reduceMotion\}\s+visible=\{!!supersetHeadsUp\}/);
    // The screen no longer holds either modal; it renders SessionSheets.
    expect(ACTIVE_WORKOUT).toContain('<SessionSheets');
    expect(ACTIVE_WORKOUT).not.toContain('contentContainerStyle={[styles.supSheetContent');
  });
});
