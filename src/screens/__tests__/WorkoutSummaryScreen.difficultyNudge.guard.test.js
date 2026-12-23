/**
 * F-063 (LOC-876, owner s7): an unrated session never advances weight
 * (livePrescription.js nextSessionOpeningLoad returns HOLD_EFFORT_UNKNOWN
 * when Difficulty is missing). The summary must tell the lifter so while
 * Difficulty is unanswered, and the engine rule itself must stay unchanged.
 */
const fs = require('fs');
const path = require('path');

const screen = fs.readFileSync(path.join(__dirname, '..', 'WorkoutSummaryScreen.js'), 'utf8');
const engine = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'livePrescription.js'), 'utf8');

describe('F-063 difficulty rating nudge', () => {
  it('shows the nudge only while Difficulty is unanswered', () => {
    expect(screen).toMatch(
      /\{!realFieldsRef\.current\.has\('sessionDifficulty'\) \? \(\s*<Type[^>]*testID="summary-difficulty-nudge"/
    );
  });

  // 2026-12-20 (design round 3, X-004): the visible nudge is one short line; the full sentence is kept verbatim in the
  // info sheet (FEEDBACK_EXPLAINER_FULL), which is what this pins.
  it('says plainly that an unrated session keeps the same weight', () => {
    // lead ruling 2026-12-23: the screens say "workout".
    expect(screen).toMatch(/Rate Difficulty so your weights can go up when you reach the top of a rep range\. Without it, next workout keeps the same weight\./);
  });

  it('leaves the engine hold on missing effort untouched', () => {
    expect(engine).toMatch(/return \{ weight: top\.W, provenance: PROVENANCE\.HOLD_EFFORT_UNKNOWN/);
  });
});
