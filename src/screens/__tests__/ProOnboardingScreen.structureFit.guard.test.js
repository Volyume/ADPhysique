/**
 * ProOnboardingScreen.structureFit.guard.test.js -- D222 phase 6 (R65): the
 * onboarding fit review with the structure engine's answer.
 *
 * Authority: docs/audit/plan-builder-map-2026-10-11/23-PHASE6-INTEGRATION-SPEC.md
 * R65 ("Onboarding (no preview) uses assessScheduleFit: with the switch on it
 * returns the engine's refusal or length question in the shape its fit review
 * already renders, so the person picks before the plan is saved"). Source
 * guard (the screen is too large to mount here). What this pins and why:
 *   - a refused week is said in the engine's own words in the fit card's body
 *     (fitReview.refusal.text), not in the generic "needs a choice" copy that
 *     promises the person can still start there;
 *   - a refused week offers no "Build my plan" keep button: the engine will
 *     not build it, so keeping it would only fail at the save;
 *   - the day count a refusal names is offered whether it is more or fewer
 *     sessions (planFit.alternativeCopy words both).
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'ProOnboardingScreen.js'), 'utf8');
const { alternativeCopy } = require('../../lib/planFit');

test('the refusal text replaces the fit card body', () => {
  expect(SRC).toMatch(/const refusalText = typeof fitReview\.refusal\?\.text === 'string' \? fitReview\.refusal\.text : null;/);
  expect(SRC).toMatch(/const copy = refusalText\s*\? \{ \.\.\.fitCopy\(fitReview\.state, fitReview\), body: refusalText \}/);
});

test('a refused week has no keep button', () => {
  // RE-ANCHORED (LOC-870): the keep button is the step's one shared main button
  // (StepContinue, primary) instead of a local emphatic Button; a refused week
  // still renders none of it.
  expect(SRC).toMatch(/\{refusalText \? null : \(\s*<>\s*<Text style=\{\[styles\.continueHint, live\.continueHint\]\}>\{keep\.detail\}<\/Text>\s*<StepContinue\s+title=\{`Build my plan: \$\{keep\.label\}`\}/);
});

test('more or fewer sessions are offered, each in plain words', () => {
  expect(SRC).toMatch(/\.find\(a => a\.kind === 'more_sessions' \|\| a\.kind === 'fewer_sessions'\)/);
  const fewer = alternativeCopy({ kind: 'fewer_sessions', daysPerWeek: 4, sessionLengthMinutes: 60 });
  // RE-POINTED (LOC-872, F-294): a count times a length takes the shared multiplication sign, not the letter x.
  expect(fewer.label).toBe('4\u2009\u00d7\u200960 min');
  expect(fewer.detail).not.toMatch(/—/);
  expect(fewer.detail).not.toBe(alternativeCopy({ kind: 'more_sessions', daysPerWeek: 4, sessionLengthMinutes: 60 }).detail);
});

test('D228 item 5: a refused fit review offers equipment (back to step 4) and avoided movements, never the plan builder', () => {
  expect(SRC).toMatch(/refusalNextSteps\(fitReview\.refusal, \{ avoidedCount: fitAvoidedCount \}\)\s*\.filter\(\(st\) => st\.key === 'equipment' \|\| st\.key === 'avoided'\)/);
  expect(SRC).toMatch(/if \(st\.key === 'equipment'\) \{ setFitReview\(null\); setStep\(4\); \} else \{ navigation\.navigate\('AvoidedMovements'\); \}/);
  expect(SRC).not.toMatch(/navigate\('ManualBuilder'/);
});

test('D228 item 5: the final-build failure alert carries the refusal sentence and one "Open Today" button', () => {
  expect(SRC).toMatch(/planResult\.error === 'structure_refused' && typeof planResult\.refusal\?\.text === 'string'/);
  expect(SRC).toMatch(/\$\{planResult\.refusal\.text\} Open Today to choose how to go on\.`,\s*\[\{ text: 'Open Today' \}\]/);
});

describe('Continue on step 8 runs one engine build for the fit check, not five (Android spinner report, 2026-10-18)', () => {
  // The fit check ran the structure engine five times on the JS thread before
  // any progress overlay appeared; four of those builds fed only the review's
  // length chips. Light and full passes agree on state, focus questions,
  // refusal and alternatives (checked over 60 answer sets, 2026-10-18).
  test('the first pass is the light one: one engine build, no per-length builds', () => {
    expect(SRC).toMatch(/const fit = await runFitAssessment\(\{\}, \{ withDurations: false \}\);/);
    expect(SRC).toMatch(/durationOptions: withDurations \? SESSION_LENGTH_OPTIONS\.map\(o => o\.value\) : \[\],/);
  });

  test('the full pass runs only for a person who is shown the review', () => {
    expect(SRC).toMatch(/const full = await runFitAssessment\(\);\s*\n\s*fullWatch\.done\(\);\s*\n\s*setFitReview\(full \?\? fit\);/);
  });
});
