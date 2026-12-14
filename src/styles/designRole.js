/**
 * designRole: one of the approved design's type roles (theme.js
 * `redesignTokens.text`) as the props a Text needs: its face and size, its
 * colour, tabular figures where the role has them, and the role's own cap on
 * the phone's text size (reading 2.0x, titles 1.3x, tab and switch labels
 * 1.15x). Every restyled shared component reads its type through this, so the
 * cap and the face are written once (LOC-742 Step 2, review item 3).
 */
import { StyleSheet } from 'react-native';
import { redesignTokens } from './theme';

const tabularStyle = StyleSheet.create({ tabular: { fontVariant: ['tabular-nums'] } }).tabular;

/**
 * @param {keyof typeof redesignTokens.text} role
 * @param {string} [color]
 * @returns {{ style: object[], maxFontSizeMultiplier: number }}
 */
export function designRole(role, color) {
  const { cap, tabular, ...face } = redesignTokens.text[role] || redesignTokens.text.body;
  return {
    style: [face, color ? { color } : null, tabular ? tabularStyle : null],
    maxFontSizeMultiplier: cap,
  };
}

/** The role's own size and line height, for layout maths (never for drawing text). */
export function designRoleSize(role) {
  const { fontSize, lineHeight, cap } = redesignTokens.text[role] || redesignTokens.text.body;
  return { fontSize, lineHeight, cap };
}

/**
 * A role's face, size and line height as one flat style object, for a screen that still builds its text styles in a
 * StyleSheet. The cap and the tabular flag are dropped: they are props of Text, not style keys. Prefer `Type`.
 * @param {keyof typeof redesignTokens.text} role
 */
export function roleText(role) {
  // eslint-disable-next-line no-unused-vars
  const { cap, tabular, ...face } = redesignTokens.text[role] || redesignTokens.text.body;
  return face;
}
