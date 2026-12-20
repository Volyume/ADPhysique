/**
 * Text: the house text primitive (D104-1, Campaign 27 phase 2b, D220
 * addendum 31). React Native's Text with the READING font-scale cap from
 * the theme's one table applied by default, so the phone's text size is
 * honoured up to 2.0x on every piece of copy without a prop on each
 * element (React 19's JSX runtime dropped Text.defaultProps, which is why a
 * primitive carries it). A caller with a chrome or fixed-geometry need
 * passes its own maxFontSizeMultiplier from the same table; nothing else
 * changes: every prop, ref and nested-Text behaviour is React Native's.
 */
import { forwardRef } from 'react';
import { Text as RNText, PixelRatio, StyleSheet } from 'react-native';
import { fontScaleCaps, letterSpacing } from '../styles/theme';
import { stackAtFontScale } from '../hooks/useStackAtLargeText';
import { REDESIGN_ENABLED } from '../lib/redesign';
import { shapeInline, holdCheckIn, stackMetaParts } from '../lib/displayFormat';

// LOC-742 Step 2 (review items 60 and 61): while the redesign is on, copy
// drawn through this primitive keeps a figure with its unit (a no-break space)
// and gives a web address break points, once, here, so no screen types its own
// join. A plain string, or a list of plain pieces ("{n} kg" arrives as
// ['92.4', ' kg']), is read as the one string it draws; anything with an
// element in it is shaped piece by piece. Off, children pass through untouched.
const NEUTRAL_TRACKING = { letterSpacing: letterSpacing.body };
const isPlain = (c) => typeof c === 'string' || typeof c === 'number';
function shapeChildren(children, large) {
  if (!Array.isArray(children)) return shapeInline(children, large);
  return children.every(isPlain) ? shapeInline(children.join(''), large) : children.map((c) => shapeInline(c, large));
}

// `verbatim` (round 4): legal and consent wording is drawn exactly as written, with none of the display shaping below.
const Text = forwardRef(function Text({ maxFontSizeMultiplier, verbatim = false, ...props }, ref) {
  // Off: `props` pass through exactly as before (children included).
  const large = stackAtFontScale(PixelRatio.getFontScale());
  let drawn = REDESIGN_ENABLED && !verbatim && props.children != null ? { ...props, children: shapeChildren(props.children, large) } : props;
  // Round 4 (Q-001): "check-in" is drawn with a non-breaking hyphen; a screen reader still gets the plain-hyphen words.
  if (drawn !== props && drawn.accessibilityLabel == null && isPlain(props.children) && holdCheckIn(String(props.children)) !== String(props.children)) {
    drawn = { ...drawn, accessibilityLabel: String(props.children) };
  }
  // Round 2 (M-014): the kit's negative tracking is drawn for 1x text. From the large-text switch up it is dropped, so
  // words do not run together at 200% ("Sets done so far this plan week"). Normal text is untouched.
  let style = drawn.style;
  // Round 5 (LQ-006): above the large-text switch a middle-dot meta line is one fact to a line, never a dangling dot.
  // A line cap (numberOfLines) keeps the one-line form: it would otherwise hide every fact after the first.
  if (large && !verbatim && drawn.numberOfLines == null && typeof drawn.children === 'string' && drawn.children.includes(' · ')) {
    drawn = { ...drawn, children: stackMetaParts(drawn.children) };
  }
  if (style != null && large) {
    const flat = StyleSheet.flatten(style);
    if (flat && flat.letterSpacing < 0) style = [style, NEUTRAL_TRACKING];
  }
  return (
    <RNText
      ref={ref}
      maxFontSizeMultiplier={maxFontSizeMultiplier == null ? fontScaleCaps.reading : maxFontSizeMultiplier}
      {...drawn}
      style={style}
    />
  );
});

export default Text;
