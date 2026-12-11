/**
 * useStackAtLargeText: the one large-text pairing rule (LOC-978, render pass 2, K3).
 *
 * Paired or grouped controls (a row of choices, two buttons side by side, a label and its value) sit
 * together at normal text and stack, one to a line, once the phone's text is large. The approved frames
 * draw it that way (`src/preview/b/coach/common.js` ScaleRow; Nutrition's paired Log food and Scan), and
 * the render check found the same defect wherever a screen kept its own switch: pairs left side by side
 * and wrapped or cut at 2.0x, or stacked on one question and not on the next.
 *
 * There are two named switches, each the one its approved frame draws, and a screen reads them here and never
 * types a number of its own (guard: `src/hooks/__tests__/useStackAtLargeText.guard.test.js`; the layout primitive that
 * puts an action under its text is `components/TextBesideAction.js`):
 *   - `STACK_AT_FONT_SCALE` (1.3): a label and its value, the kit's RowLink, Nutrition's paired buttons. The one
 *     `LabelValueRow` reads, and `TextBesideAction` (a text block and its trailing action).
 *   - `STACK_POINT_SCALE_AT_FONT_SCALE` (1.15): a 1 to 5 point scale of compact cells. Approved `ScaleRow`
 *     (`src/preview/b/coach/common.js`) stacks at 1.15, because five cells at 360 wide are about 62 px each and
 *     "Below normal" and "Very high" wrap inside them from there.
 * `stackAtFontScale` is the same test without a hook, for a pure layout function.
 */
import { useWindowDimensions } from 'react-native';

/** The text scale at which a text block and its trailing action or value stop sharing a row (the kit's 1.3 rule). */
export const STACK_AT_FONT_SCALE = 1.3;

/** The text scale at which a 1 to 5 point scale stops being one row of compact cells (approved ScaleRow, S2). */
export const STACK_POINT_SCALE_AT_FONT_SCALE = 1.15;

/**
 * @param {number} fontScale the phone's text scale (1 is normal)
 * @param {'pair'|'pointScale'} [kind] 'pair' (default) a label and value or paired buttons; 'pointScale' a 1 to 5 scale
 * @returns {boolean} true when the controls should stack
 */
export function stackAtFontScale(fontScale, kind = 'pair') {
  const at = kind === 'pointScale' ? STACK_POINT_SCALE_AT_FONT_SCALE : STACK_AT_FONT_SCALE;
  return Number(fontScale) >= at;
}

/**
 * @param {'pair'|'pointScale'} [kind] see stackAtFontScale
 * @returns {boolean} true when the controls should stack at the phone's current text size
 */
export default function useStackAtLargeText(kind = 'pair') {
  const { fontScale } = useWindowDimensions();
  return stackAtFontScale(fontScale, kind);
}
