/**
 * useStackAtLargeText: the one large-text pairing rule (LOC-978, render pass 2, K3).
 *
 * Paired or grouped controls (a row of choices, two buttons side by side, a label and its value) sit
 * together at normal text and stack, one to a line, once the phone's text is large. The approved frames
 * draw it that way (`src/preview/b/coach/common.js` ScaleRow; Nutrition's paired Log food and Scan), and
 * the render check found the same defect wherever a screen kept its own switch: pairs left side by side
 * and wrapped or cut at 2.0x, or stacked on one question and not on the next.
 *
 * The switch is the one `LabelValueRow` and the kit's RowLink already use (`STACK_AT_FONT_SCALE`, 1.3), so
 * a screen reads it here and never types a number of its own. `stackAtFontScale` is the same test without
 * a hook, for a pure layout function.
 */
import { useWindowDimensions } from 'react-native';
import { STACK_AT_FONT_SCALE } from '../components/LabelValueRow';

export { STACK_AT_FONT_SCALE };

/**
 * @param {number} fontScale the phone's text scale (1 is normal)
 * @returns {boolean} true when paired controls should stack
 */
export function stackAtFontScale(fontScale) {
  return Number(fontScale) >= STACK_AT_FONT_SCALE;
}

/** @returns {boolean} true when paired controls should stack at the phone's current text size */
export default function useStackAtLargeText() {
  const { fontScale } = useWindowDimensions();
  return stackAtFontScale(fontScale);
}
