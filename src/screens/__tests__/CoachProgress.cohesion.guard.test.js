/**
 * Source guard for the Progress-tab cohesion sweep (R2, 2026-07-11), scoring
 * the Progress rows against docs/remediation-2026-07-11/FOOD-DESIGN-STANDARD.md.
 *
 * D231 (app layout rework, batch 4) RE-POINTING: the rows moved from
 * AnalyticsScreen.js (retired) to components/coach/CoachProgress.js, so the
 * census reads that file. The monthly recap banner is gone (its invitation is
 * the Recaps row's sub line), so the recapCard radius exception it pinned is
 * retired with it.
 *
 * The bulk of this screen's cohesion (CTAs -> shared Button, cards ->
 * radius.lg, blocking alert -> toast) already landed under R9 (D70). This
 * guard PINS the settled census so it cannot regress, plus the small R2
 * residuals it added:
 *   1. Every data-numeral style carries tabular figures (re-anchored under
 *      D214 lane 3: the strip's sentence of numbers and the session meta line;
 *      the difficulty chip now prints a word).
 *   2. The doors are the shared NavRow inside one NavGroup (re-anchored under
 *      D214 lane 3: no hand-rolled NavTile, so no raw fontSize+fontWeight pair
 *      and no screen-local card radius to census).
 *   3. Card-class surfaces sit at radius.lg; recapCard stays radius.md as the
 *      RECORDED R9 (D70) ephemeral-banner exception (not a new invention).
 *   4. No raw <Modal> is hand-rolled on this screen.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'coach', 'CoachProgress.js'), 'utf8');
// RE-POINTED (D231, app layout rework batch 2): the volume strip and the session
// card (with its difficulty chip) moved out of this screen to components/
// VolumeStrip.js and components/RecentSessionCard.js, which Train draws. The
// style rules they carry are unchanged and pinned there.
const STRIP = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'VolumeStrip.js'), 'utf8');
const SESSION_CARD = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'RecentSessionCard.js'), 'utf8');

describe('CoachProgress cohesion census (R2)', () => {
  test('data numerals carry tabular figures', () => {
    // RE-ANCHORED under D214 lane 3: the old volSummaryCount numeral and the
    // "8/10" difficulty readout are gone (the chip prints the person's word,
    // PR-1). The strip's line is a sentence of numbers and wears the tabular
    // role; the session meta line keeps its own.
    expect(STRIP).toMatch(/stripLine:\s*\{\s*\.\.\.type\.num\('bodySm'\)/);
    expect(STRIP).toMatch(/stripLine:\s*\{\s*\.\.\.t\.type\.num\('bodySm'\)/);
    // LOC-868 (piece 11): the session row's facts line is the kit's `detail` role
    // with tabular figures (the row is the shared hairline row, no local style block).
    expect(SESSION_CARD).toMatch(/<Type role="detail" tone="muted" style=\{styles\.tabular\}>/);
    expect(SESSION_CARD).toContain("tabular: { fontVariant: ['tabular-nums'] }");
    // Campaign 23 (§27: "Lifetime totals panel | REHOME to Recaps/YearOfLifts
    // family"): the 3-cell lifetimeValue panel this used to pin left
    // AnalyticsScreen entirely -- it is not a like-for-like style move, the
    // rehomed figure now renders as a YearOfLiftsScreen story 'stat' card
    // (a different component, its own numeral style), so there is nothing
    // left on this screen to pin.
  });

  // RE-ANCHORED under D214 lane 3 (plan 7.1 item 6, PR-17): the NavTile tiles
  // (a hand-rolled card with the bright border) are replaced by the shared
  // NavRow inside one NavGroup, which owns its own label role and card radius.
  test('the doors are the shared NavRow inside one NavGroup; no hand-rolled tile, label pair or tile card remains', () => {
    expect(SRC).toMatch(/import \{ NavRow, NavGroup \} from '\.\.\/NavRow';/);
    expect(SRC).not.toMatch(/NavTile|navTile/);
    expect(SRC).not.toMatch(/fontWeight: fontWeight\.semibold[^}]*navTile/);
  });

  // RE-WRITTEN (LOC-868, piece 11, F-231, F-323): the pill is retired (buttons and
  // chips are rounded rectangles, never pills); the row prints the person's own
  // word as quiet muted text, still with no warning or error tone.
  test('the difficulty word is quiet text printing the person\'s own word, no pill and no warning tone (PR-1)', () => {
    expect(SESSION_CARD).toContain('testID="session-difficulty-chip"');
    expect(SESSION_CARD).toMatch(/<Type role="detail" tone="muted" testID="session-difficulty-chip">\{diffWord\}<\/Type>/);
    expect(SESSION_CARD).not.toMatch(/diffChip|diffText|radius\.full|borderRadius/);
    // No warning or error tone (the old thresholds, 6 and 8, never fire on a 1 to 5 rating).
    expect(SESSION_CARD).not.toMatch(/buildDiffChip|errorBg|warningBg/);
    // And the Progress screen no longer carries the chip at all.
    expect(SRC).not.toMatch(/diffChip|diffText/);
  });

  // RE-POINTED (D231, batch 4): the recap banner and its radius.md
  // ephemeral-banner exception (R9/D70) are retired; the invitation is text on
  // the Recaps row, so the component carries no banner surface of its own.
  test('the recap invitation is a row line: no banner style, no radius exception', () => {
    expect(SRC).not.toMatch(/recapCard\s*:/);
    expect(SRC).not.toMatch(/borderRadius: radius\.md/);
  });

  test('no hand-rolled raw <Modal> on the screen', () => {
    expect(SRC).not.toMatch(/<Modal[\s/>]/);
  });
});
