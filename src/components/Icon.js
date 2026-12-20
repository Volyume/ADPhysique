/**
 * Icon: the one icon component (LOC-861 piece 4, F-325, F-410).
 *
 * An icon is drawn at one of four ROLE sizes (`redesignTokens.iconRole`:
 * inline 16, row 22, control 24, feature 32) and never at a literal size, so
 * the 421 hand-sized icons the register counted have one place to go. Names
 * that the approved kit draws (`today`, `train`, `plus`, `chevron`, `close`,
 * `check`, `scan`, ...) are the kit's own 24-grid line glyphs, drawn with
 * react-native-svg: the same shape on both phones. Any other name is an
 * Ionicons name and is drawn at the same role size, so a screen moves onto
 * this component without losing a glyph the approved kit has no twin for.
 *
 * Decorative by default: the control that holds an icon carries the
 * accessible name (the kit's rule). Pass `label` only for an icon that stands
 * alone.
 */
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';

const SHAPES = {
  today: [['rect', { x: 4, y: 5, width: 16, height: 16, rx: 2 }], ['path', { d: 'M8 3v4m8-4v4M4 10h16m-12 4h3v3H8z' }]],
  train: [['path', { d: 'M8 12h8M2 10v4m20-4v4' }], ['rect', { x: 4, y: 6, width: 4, height: 12, rx: 1.5 }], ['rect', { x: 16, y: 6, width: 4, height: 12, rx: 1.5 }]],
  nutrition: [['path', { d: 'M12 7c-2-3-8-2-8 4 0 5 3 9 6 9 1 0 1-1 2-1s1 1 2 1c3 0 6-4 6-9 0-6-6-7-8-4Zm0 0c0-3 2-5 5-5' }]],
  progress: [['rect', { x: 4, y: 13, width: 4, height: 8, rx: 1 }], ['rect', { x: 10, y: 8, width: 4, height: 13, rx: 1 }], ['rect', { x: 16, y: 3, width: 4, height: 18, rx: 1 }]],
  community: [['circle', { cx: 9, cy: 8, r: 3 }], ['path', { d: 'M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2' }]],
  coach: [['path', { d: 'M2 12h4l3-8 4 16 3-10 2 4h4' }]],
  weight: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 4 }], ['path', { d: 'M7 8a7 7 0 0 1 10 0l-2 4H9zM12 9l2-2' }]],
  plus: [['path', { d: 'M12 5v14M5 12h14' }]],
  chevron: [['path', { d: 'm9 6 6 6-6 6' }]],
  more: [['circle', { cx: 5, cy: 12, r: 1.2, fill: true }], ['circle', { cx: 12, cy: 12, r: 1.2, fill: true }], ['circle', { cx: 19, cy: 12, r: 1.2, fill: true }]],
  play: [['path', { d: 'M8 5.5 19 12 8 18.5z', fill: true, noStroke: true }]],
  close: [['path', { d: 'm6 6 12 12M18 6 6 18' }]],
  check: [['path', { d: 'm5 12 4 4L19 6' }]],
  scan: [['path', { d: 'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M7 8v8m4-8v8m3-8v8m3-8v8' }]],
  camera: [['rect', { x: 3, y: 6, width: 18, height: 15, rx: 2 }], ['path', { d: 'm8 6 2-3h4l2 3' }], ['circle', { cx: 12, cy: 13, r: 3 }]],
  search: [['circle', { cx: 10.5, cy: 10.5, r: 6.5 }], ['path', { d: 'm16 16 5 5' }]],
  settings: [['path', { d: 'M4 7h16M4 12h16M4 17h16' }], ['path', { d: 'M9 5v4m6 1v4m-5 1v4' }]],
  leaf: [['path', { d: 'M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 19c2-4 5-7 9-9' }]],
  calendar: [['rect', { x: 4, y: 5, width: 16, height: 16, rx: 2 }], ['path', { d: 'M8 3v4m8-4v4M4 10h16m-12 4h3v3H8z' }]],
  trendUp: [['path', { d: 'm3 17 6-6 4 4 8-8' }], ['path', { d: 'M15 7h6v6' }]],
  bulb: [['path', { d: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z' }]],
  alert: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 7.5v5.5M12 16.5v.01' }]],
  pause: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M10 9v6m4-6v6' }]],
  clock: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 7v5l3 2' }]],
  moon: [['path', { d: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z' }]],
  // LOC-1118 (R233, R287): the Coach screens' meanings the kit had no glyph for, in the kit's 24-grid line style.
  circle: [['circle', { cx: 12, cy: 12, r: 8 }]],
  minus: [['path', { d: 'M5 12h14' }]],
  arrowUp: [['path', { d: 'M12 19V5m-6 6 6-6 6 6' }]],
  arrowDown: [['path', { d: 'M12 5v14m-6-6 6 6 6-6' }]],
  // 19 Dec 2026: the list control on the logger's segment bar (jump, reorder or add an exercise).
  list: [['path', { d: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01' }]],
  cloudOff: [['path', { d: 'M7 18a4 4 0 0 1-.6-7.9A6 6 0 0 1 18 9.5 4 4 0 0 1 17.5 18H7Z' }], ['path', { d: 'M4 4l16 16' }]],
};

/** The glyphs the approved kit draws itself. */
export const ICON_NAMES = Object.freeze(Object.keys(SHAPES));
export { ICON_MEANING } from '../lib/iconMeaning';
/** The role names and their sizes (a copy of the token, for call sites and tests). */
export const ICON_ROLES = redesignTokens.iconRole;

/**
 * The `scale` a glyph that sits beside text takes so it grows with the words (LOC-1017, N7): 1 at normal text and
 * below, the phone's text scale above it, capped at the kit's 2.0x.
 * @param {number} fontScale the phone's text scale
 * @returns {number}
 */
export function textIconScale(fontScale) {
  const f = Number(fontScale);
  return Number.isFinite(f) ? Math.min(Math.max(f, 1), 2) : 1;
}

const PRIMITIVES = { path: Path, rect: Rect, circle: Circle };

/**
 * `scale` multiplies the role size (default 1) for a glyph that sits beside text and must grow with it
 * (`textIconScale(fontScale)`); no caller that omits it changes.
 * `tight` (round 7, Q-005, LQ6-007): draw the glyph's ink across the whole box (a 14-unit window on the 24 grid) instead of the
 * kit's padded 24 grid, so a dismiss cross at large text is 28 to 32 px of ink, not 16 inside a 32 box. Only the `close` cross
 * has a tight window; any other name ignores it. A caller passes it only at large text, so normal text is exactly as before.
 * @param {{ name: string, role?: 'inline'|'row'|'control'|'feature', color?: string, label?: string, scale?: number, tight?: boolean }} props
 */
export default function Icon({ name, role = 'row', color, label, scale = 1, tight = false }) {
  const t = useTheme();
  const size = Math.round((ICON_ROLES[role] || ICON_ROLES.row) * (scale > 0 ? scale : 1));
  const ink = color || t.colors.textPrimary;
  const a11y = label
    ? { accessible: true, accessibilityLabel: label, accessibilityRole: 'image' }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no' };
  const shapes = SHAPES[name];
  if (!shapes) {
    return <Ionicons name={name} size={size} color={ink} {...a11y} />;
  }
  return (
    <Svg width={size} height={size} viewBox={tight && name === 'close' ? '5 5 14 14' : '0 0 24 24'} fill="none" stroke={ink} strokeWidth={tight && name === 'close' ? 1.0 : 1.7} strokeLinecap="round" strokeLinejoin="round" {...a11y}>
      {shapes.map(([tag, { fill, noStroke, ...rest }], i) => {
        const Shape = PRIMITIVES[tag];
        return <Shape key={`${name}-${i}`} {...rest} {...(fill ? { fill: ink } : {})} {...(noStroke ? { stroke: 'none' } : {})} />;
      })}
    </Svg>
  );
}
