// F-397: the visual boot stages that gate the first frame.
//
// The saved accessibility prefs and the seven font files are independent:
// the font map is static (src/styles/fonts.js) and never reads a pref. They
// used to run one after the other, so the splash waited for the sum of the
// two. They now run together and the splash waits for the slower one.
// installTextDefaults runs only after both, because it names the loaded
// font family. A failure in either stage is reported, never thrown, so the
// UI gate in App.js still lifts with the default palette.
//
// Each stage's duration is measured and returned so the boot cost is a
// number, not a guess (register F-397: "measure first").

/**
 * @param {{
 *   bootstrapAccessibility: () => Promise<void>,
 *   loadFonts: () => Promise<void>,
 *   installTextDefaults: () => void,
 *   now?: () => number,
 * }} stages
 * @returns {Promise<{ totalMs: number, stages: Record<string, { ms: number, ok: boolean }> }>}
 */
export async function runVisualBoot({ bootstrapAccessibility, loadFonts, installTextDefaults, now = Date.now }) {
  const start = now();
  const stages = {};
  const timed = (name, fn) => {
    const t0 = now();
    return Promise.resolve()
      .then(fn)
      .then(
        () => { stages[name] = { ms: now() - t0, ok: true }; },
        () => { stages[name] = { ms: now() - t0, ok: false }; },
      );
  };
  await Promise.all([
    timed('accessibility', bootstrapAccessibility),
    timed('fonts', loadFonts),
  ]);
  await timed('textDefaults', installTextDefaults);
  return { totalMs: now() - start, stages };
}
