// F-397: pins that the accessibility prefs and the font files load in
// parallel (the splash waits for the slower, not the sum), that text
// defaults install only after both, that a failed stage never blocks the
// boot, and that App.js boots through this runner rather than the old
// serial awaits.
import fs from 'fs';
import path from 'path';
import { runVisualBoot } from '../visualBoot';

function deferred() {
  let resolve; let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe('runVisualBoot (F-397)', () => {
  it('starts the font load before the accessibility prefs finish', async () => {
    const a11y = deferred();
    const loadFonts = jest.fn(() => Promise.resolve());
    const installTextDefaults = jest.fn();
    const run = runVisualBoot({ bootstrapAccessibility: () => a11y.promise, loadFonts, installTextDefaults });
    await Promise.resolve(); await Promise.resolve();
    expect(loadFonts).toHaveBeenCalledTimes(1);
    expect(installTextDefaults).not.toHaveBeenCalled();
    a11y.resolve();
    await run;
    expect(installTextDefaults).toHaveBeenCalledTimes(1);
  });

  it('installs text defaults only after both stages settle', async () => {
    const fonts = deferred();
    const installTextDefaults = jest.fn();
    const run = runVisualBoot({ bootstrapAccessibility: () => Promise.resolve(), loadFonts: () => fonts.promise, installTextDefaults });
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    expect(installTextDefaults).not.toHaveBeenCalled();
    fonts.resolve();
    await run;
    expect(installTextDefaults).toHaveBeenCalledTimes(1);
  });

  it('measures each stage and reports a failure without throwing', async () => {
    let t = 0;
    const now = () => t;
    const result = await runVisualBoot({
      bootstrapAccessibility: () => { t += 5; return Promise.reject(new Error('prefs')); },
      loadFonts: () => { t += 7; return Promise.resolve(); },
      installTextDefaults: () => { t += 1; },
      now,
    });
    expect(result.stages.accessibility.ok).toBe(false);
    expect(result.stages.fonts.ok).toBe(true);
    expect(result.stages.textDefaults).toEqual({ ms: 1, ok: true });
    expect(result.totalMs).toBe(13);
  });

  it('App.js boots through runVisualBoot, not serial awaits', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../../../App.js'), 'utf8');
    expect(src).toMatch(/runVisualBoot\(/);
    expect(src).not.toMatch(/await bootstrapAccessibility\(\);\s*await Font\.loadAsync/);
  });
});
