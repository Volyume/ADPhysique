/**
 * useGlyphScale: the multiplier a small control glyph (a dismiss cross, a stepper plus or minus, a checkbox tick)
 * takes so it grows with the words beside it (round 4, Q-004 and Q-005, 2026-12-20). 1 at normal text, the phone's
 * text scale above it, capped at 1.5 so the control stays inside its row. The hit area is separate and stays at the
 * 44 to 48 dp minimum (a bigger glyph never shrinks it).
 */
import { useWindowDimensions } from 'react-native';

export const GLYPH_SCALE_CAP = 1.5;

/** @param {number} fontScale the phone's text scale @returns {number} */
export function glyphScaleFor(fontScale) {
  const f = Number(fontScale);
  return Number.isFinite(f) ? Math.min(Math.max(f, 1), GLYPH_SCALE_CAP) : 1;
}

/** @returns {number} 1 .. 1.5 */
export default function useGlyphScale() {
  const { fontScale } = useWindowDimensions();
  return glyphScaleFor(fontScale);
}
