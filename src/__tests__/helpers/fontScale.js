/**
 * Large-text test mode (LOC-873, F-383).
 *
 * The paper-render harness takes PAPER_RENDER_FONT_SCALE for a picture, and the
 * logger tests had a private copy of this function. There was no shared way for
 * a TEST to render a component at the phone's largest text size, so large-text
 * layouts were checked only by eye. `withFontScale` runs `fn` with the window
 * reporting `fontScale` (and, optionally, a width), which is where the app reads
 * it (`useWindowDimensions().fontScale` in useTheme, `Dimensions.get('window')`),
 * and puts everything back afterwards, even when `fn` throws.
 *
 *   const tree = withFontScale(2.0, () => render(<Row />));        // Android's largest
 *   const tree = withFontScale(2.0, () => render(<Row />), { width: 360 });
 *
 * The test renderer has no layout, so this does not measure how wide a word is;
 * it sets the scale the component's own code branches on (the numeral and
 * chrome caps, the narrow bucket, the text-scaled sizes). Where a picture is
 * needed, PAPER_RENDER_FONT_SCALE=2 PAPER_RENDER_WIDTH=360 renders the screen.
 */
const { Dimensions, PixelRatio } = require('react-native');

/** Android's largest text size, the one the design is held to. */
const LARGEST_TEXT = 2.0;

/**
 * @template T
 * @param {number} fontScale 1 is the phone's default, 2 is its largest
 * @param {() => T} fn
 * @param {{ width?: number }} [opts]
 * @returns {T}
 */
function withFontScale(fontScale, fn, { width } = {}) {
  const origGet = Dimensions.get;
  const origFontScale = PixelRatio.getFontScale;
  Dimensions.get = (key) => {
    const base = origGet.call(Dimensions, key);
    return key === 'window' || key === 'screen' ? { ...base, fontScale, ...(width ? { width } : {}) } : base;
  };
  PixelRatio.getFontScale = () => fontScale;
  try {
    return fn();
  } finally {
    Dimensions.get = origGet;
    PixelRatio.getFontScale = origFontScale;
  }
}

module.exports = { withFontScale, LARGEST_TEXT };
