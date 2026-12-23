// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * D15 (founder ruling 2026-07-09, DECISIONS-2026-07-09.md): CoachOutputScreen
 * wiring for the consecutiveExceededWeeks escalation input and the
 * "adherence-why" first-real-output line.
 *
 * This screen cannot be safely `require`'d in Jest (expo-notifications,
 * Reanimated, the live zustand store; no existing mock scaffold -- see
 * CoachOutputScreen.progressScanAssessment.test.js and
 * CoachOutputScreen.profileMerge.guard.test.js, both source-guard-only for
 * the same reason). This suite follows that same established house
 * convention: fs.readFileSync + regex against the real source.
 *
 * Pins:
 *  1. consecutiveExceededWeeks is derived with the SAME iterate-and-break
 *     style as the existing consecutivePoorRecoveryWeeks (same recentCheckins
 *     rows, most-recent-first), keyed off the check-in's own stored
 *     trainingPerformance === 'exceeded' verdict, not an invented metric.
 *  2. Both consecutiveExceededWeeks and calmMode (the wellbeing calm-mode
 *     read already computed on this screen) are threaded into the
 *     runWeeklyCoach() call.
 *  3. The adherence-why line uses the '@volyume_seen_*' once-ever convention,
 *     is gated on hasEnoughData (never shown on a baseline/insufficient-data
 *     run), and is set to render at most once (never re-armed once seen).
 *  4. The rendered line is the exact copy, contains no mention of weight,
 *     body or calories/intake (D15 ED-safety: training/logging-only framing).
 */
const fs = require('fs');
const path = require('path');

const SCREEN = fs.readFileSync(path.resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');

describe('D15: consecutiveExceededWeeks derivation + threading', () => {
  test('derived from recentCheckins with the same iterate-and-break style as consecutivePoorRecoveryWeeks', () => {
    // LOC-1205: the walk moved to lib/offTargetChain.js and is shared with the poor-recovery counter.
    expect(SCREEN).toContain('const consecutiveExceededWeeks = consecutiveExceededWeeksFor(recentCheckins);');
    const chain = fs.readFileSync(path.resolve(__dirname, '../../lib/offTargetChain.js'), 'utf8');
    const fn = chain.match(/export function consecutiveExceededWeeksFor[\s\S]*?\n\}/)[0];
    expect(fn).toMatch(/ci\.trainingPerformance === 'exceeded'/);
    const walk = chain.match(/function weekRun[\s\S]*?\n\}/)[0];
    expect(walk).toMatch(/for \(const ci of markEarlyRepeats\(rows\)\)/);
    expect(walk).toMatch(/count\+\+/);
    expect(walk).toMatch(/else break;/);
  });

  test('both consecutiveExceededWeeks and calmMode are passed into runWeeklyCoach', () => {
    // RE-PINNED (LOC-866): the one call sits inside runEngine, which both passes use.
    const callMatch = SCREEN.match(/=> runWeeklyCoach\(\{[\s\S]*?\n\s{6}\}\);/);
    expect(callMatch).toBeTruthy();
    const call = callMatch[0];
    expect(call).toMatch(/consecutiveExceededWeeks,/);
    expect(call).toMatch(/calmMode: calmNow,/);
  });
});

describe('D15: adherence-why once-ever line', () => {
  test('the seen-flag follows the @volyume_seen_* convention', () => {
    expect(SCREEN).toMatch(/const ADHERENCE_WHY_SEEN_KEY = '@volyume_seen_coach_adherence_why';/);
  });

  test('only armed inside the hasEnoughData branch, and only once (checks the seen-flag first)', () => {
    const blockMatch = SCREEN.match(
      /if \(result\.hasEnoughData\) \{[\s\S]*?\n\s{6}\}/,
    );
    expect(blockMatch).toBeTruthy();
    const block = blockMatch[0];
    expect(block).toMatch(/AsyncStorage\.getItem\(ADHERENCE_WHY_SEEN_KEY\)/);
    expect(block).toMatch(/if \(seenAdherenceWhy !== 'true'\) \{/);
    expect(block).toMatch(/setShowAdherenceWhy\(true\)/);
    expect(block).toMatch(/AsyncStorage\.setItem\(ADHERENCE_WHY_SEEN_KEY, 'true'\)/);
  });

  test('showAdherenceWhy starts false and is never set anywhere outside that one guarded branch', () => {
    expect(SCREEN).toMatch(/const \[showAdherenceWhy, setShowAdherenceWhy\] = useState\(false\);/);
    const setterSites = SCREEN.match(/setShowAdherenceWhy\(/g) || [];
    // Exactly one call site: inside the seen-flag guard above (initial state
    // declaration's default doesn't count as a "setter call").
    expect(setterSites.length).toBe(1);
  });

  test('the rendered line is gated on showAdherenceWhy and carries the exact approved copy', () => {
    const renderMatch = SCREEN.match(
      /\{showAdherenceWhy \? \([\s\S]*?\) : null\}/,
    );
    expect(renderMatch).toBeTruthy();
    const block = renderMatch[0];
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md). The founder's newer order (2026-09-26, "a sweep and a correction
    // on any language like this") supersedes the D15 approved wording:
    // "reads best" was coach shorthand. The meaning is unchanged.
    // RE-PINNED (LOC-866, F-135): the line is one string constant (ADHERENCE_WHY_TEXT) used for the
    // visible text and its spoken label, drawn as a small muted line with a bulb glyph (Type role
    // "detail"); the approved wording is unchanged and is pinned on the constant.
    expect(block).toMatch(/\{ADHERENCE_WHY_TEXT\}/);
    expect(SCREEN).toContain(
      "const ADHERENCE_WHY_TEXT = 'Your coach learns most from consistency. The more workouts you log, the better it understands how your body responds, and the more precisely it can adjust your plan.';",
    );
  });

  test('the line never mentions weight, body composition or calories/intake (training/logging-only framing)', () => {
    const renderMatch = SCREEN.match(/\{showAdherenceWhy \? \([\s\S]*?\) : null\}/);
    // RE-PINNED (LOC-866, F-135): the words live in the ADHERENCE_WHY_TEXT constant now, so the
    // block and the constant are both held to the same rule.
    const constant = SCREEN.match(/const ADHERENCE_WHY_TEXT = '([^']*)';/)[1];
    const block = `${renderMatch[0]} ${constant}`.toLowerCase();
    expect(block).not.toMatch(/\bweight\b|\bbodyweight\b|\bcalorie|\bintake\b/);
    expect(block).not.toMatch(/—/);
  });
});
