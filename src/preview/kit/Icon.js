/**
 * Icon: the prototype's own line icons (24 grid, 1.7 stroke, round caps),
 * drawn with react-native-svg which the app already ships. Same glyphs on
 * both platforms; no new dependency. Decorative by default: the control that
 * holds an icon carries the accessible name.
 */
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import pv from './tokens';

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
  // LOC-768 round 2 (items 22, 29): a rising line for "Higher-calorie day" (not the Progress tab's bars) and the note bulb.
  trendUp: [['path', { d: 'm3 17 6-6 4 4 8-8' }], ['path', { d: 'M15 7h6v6' }]],
  bulb: [['path', { d: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z' }]],
};

export const ICON_NAMES = Object.freeze(Object.keys(SHAPES));

const PRIMITIVES = { path: Path, rect: Rect, circle: Circle };

/** @param {{ name: keyof typeof SHAPES, size?: number, color?: string }} props */
export default function Icon({ name, size = 22, color = pv.color.ink }) {
  const shapes = SHAPES[name];
  if (!shapes) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      {shapes.map(([tag, { fill, noStroke, ...rest }], i) => {
        const Shape = PRIMITIVES[tag];
        return <Shape key={`${name}-${i}`} {...rest} {...(fill ? { fill: color } : {})} {...(noStroke ? { stroke: 'none' } : {})} />;
      })}
    </Svg>
  );
}
