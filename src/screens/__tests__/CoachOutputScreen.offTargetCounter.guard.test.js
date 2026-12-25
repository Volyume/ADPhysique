/**
 * Coach-wiring audit finding 1 (2026-07-13): the consecutive off-target
 * counter fed to runWeeklyCoach was derived from the PREVIOUS saved coach
 * output (lastOutput.consecutiveOffTargetWeeks + 1) but the counter was
 * never included in any saved output, so it could only ever be 0 or 1 --
 * and the standard calorie-adjustment gate (2 consecutive weeks at high
 * confidence, 3 otherwise) could never fire. The core calorie coaching
 * loop was silently dead for every user; only the rapid-loss safety
 * override could ever change calories.
 *
 * This guard pins the wiring: the counter is persisted with the fresh
 * mount save AND kept in the React state object (`persistedResult`), so
 * the apply handlers -- which re-save the whole record from state -- can
 * never wipe it back off.
 */
import fs from 'fs';
import path from 'path';

const src = fs.readFileSync(
  path.resolve(__dirname, '..', 'CoachOutputScreen.js'),
  'utf8',
);

describe('CoachOutputScreen off-target counter persistence (audit 2026-07-13)', () => {
  test('the counter passed to the engine is persisted with the saved output', () => {
    // RE-PINNED (LOC-866): the same two fields, added by one helper to the pass that is saved (pass1) and to the live
    // safety pass when that is the one shown.
    // Engine review 2026-12-24 (3.6): the engine's own count wins, since a flipped direction restarts it.
    expect(src).toMatch(/const withCarriedCounters = \(r\) => \(\{\s*\.\.\.r, consecutiveOffTargetWeeks: r\.consecutiveOffTargetWeeks \?\? consecutiveOffTargetWeeks,\s*lastCalAdjustmentWeekStart: lastCalAdjustmentWeekStartFor\(r\),\s*\}\);/);
    expect(src).toMatch(/const persistedResult = withCarriedCounters\(pass1\);/);
    expect(src).toMatch(/await saveCoachOutput\(user\.id, \{ weekStart, \.\.\.persistedResult \}\);/);
  });

  test('the React state holds the persisted object so apply-handler re-saves keep the counter', () => {
    // RE-PINNED (LOC-866): the object set into state is persistedResult (the saved pass), or the live safety pass with the
    // same counters, each carrying the stored Applied and Declined maps.
    expect(src).toMatch(/setOutput\(withStoredActions\(showLive \? withCarriedCounters\(livePass\) : persistedResult\)\);/);
    // The fresh result must never be saved or stored bare on the mount path.
    expect(src).not.toMatch(/await saveCoachOutput\(user\.id, \{ weekStart, \.\.\.result, lastCalAdjustmentWeekStart \}\);/);
  });

  test('the derivation still increments from the previous saved output', () => {
    // RE-POINTED (LOC-1205): the increment moved to offTargetChain.js (an early check-in does not advance it); the screen
    // still derives the counter from the previous saved output through that helper.
    expect(src).toMatch(/const consecutiveOffTargetWeeks = consecutiveOffTargetWeeksFor\(\{ lastOutput: chainOutput, weekStart/);
    expect(fs.readFileSync(path.resolve(__dirname, '..', '..', 'lib', 'offTargetChain.js'), 'utf8'))
      .toMatch(/lastOutput\?\.trend\?\.onTarget !== false\) return 0;\s*const prior = lastOutput\?\.consecutiveOffTargetWeeks \?\? 0;[\s\S]*prior : prior \+ 1/);
  });
});
