/**
 * scripts/paper-render/loggerPrState.test.js (LOC-980, H2)
 *
 * The harness can render the logger's personal-best state. Until LOC-980 it could not: Toast was a mock whose
 * `show` was a fresh jest.fn() on every call, so no toast could ever be drawn, and no render step pressed Log
 * set, so the screen never earned a record. The state is a named variant of ActiveWorkoutScreen that logs the
 * next set through the screen's own button, under the app's own ToastProvider.
 *
 * Pins, each written to fail if broken:
 *   1. the plan names a logger variant that presses a step (`interactKey`) and asks for the real toast;
 *   2. the driver defines that step, and the step fails the render when the row marker or the toast is
 *      missing, so a state that was not reached is never reported as rendered;
 *   3. the Toast mock hands the real provider and the real hook to a mount that asks for it, and keeps the
 *      no-op for every other screen, so no other render changes.
 * Run with the harness config (scripts/paper-render/jest.config.js).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

describe('the logger personal-best state is a named, reachable harness state', () => {
  const { buildPlan } = require('./screenPlan');
  // The plan reads ids off the seeded persona to build route params; the variants do not depend on them.
  const anything = () => new Proxy(() => 'x', { get: (t, k) => (k === Symbol.toPrimitive ? () => 'x' : anything()) });
  const plan = buildPlan({ seed: anything(), ids: anything(), summaryParams: { detectedPRs: [] }, historyParams: {}, shareParams: {}, monthRecapParams: {}, hooks: {} }).plan;
  const logger = plan.find((p) => p.name === 'ActiveWorkoutScreen');
  const pr = logger && logger.variants.find((v) => v.suffix === 'pr');

  test('ActiveWorkoutScreen has a "pr" variant that presses Log set and asks for the real toast', () => {
    expect(logger).toBeTruthy();
    expect(pr).toBeTruthy();
    expect(pr.interactKey).toBe('logPersonalBest');
    expect(pr.realToast).toBe(true);
  });

  test('the driver defines the step the variant names and fails the render when the state was not reached', () => {
    const driver = read('paper-render.test.js');
    expect(driver).toMatch(/const VARIANT_INTERACT = \{[^}]*logPersonalBest[^}]*\}/);
    expect(driver).toMatch(/interact: VARIANT_INTERACT\[v\.interactKey\]/);
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the marker is "PB" in the Last column at normal text, so the
    // step looks for the marker's own testID, at every text size.
    expect(driver).toMatch(/for \(const want of \['"volyume-record-flag"'\]\)[\s\S]{0,200}throw new Error/);
    // A render whose step threw must be reported as FAIL, not OK.
    expect(driver).toMatch(/entry\.mounted && !entry\.error \? 'OK {2}' : 'FAIL'/);
  });
});

describe('the Toast mock', () => {
  const preamble = read('mockPreamble.js');

  test('draws the app\'s real provider only for a mount that asks for it', () => {
    expect(preamble).toMatch(/jest\.requireActual\('\.\.\/\.\.\/src\/components\/Toast'\)/);
    expect(preamble).toMatch(/global\.__PAPER_RENDER_REAL_TOAST__\s*\?\s*React\.createElement\(actual\.ToastProvider, props\)\s*:\s*props\.children/);
  });

  test('no longer answers every show() with a throwaway jest.fn()', () => {
    expect(preamble).not.toMatch(/useToast: \(\) => \(\{ show: jest\.fn\(\)/);
  });
});
