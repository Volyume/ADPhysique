/**
 * Preview kit tokens (LOC-742 stage 2, piece 1).
 *
 * The values of the founder-approved design, read from the approved prototype
 * (`volyume_tabs_reviewed.html`) and the six approved screens, with the
 * accepted improvements S2 to S15 applied. Preview code only: nothing outside
 * `src/preview/` imports this file (guarded in `__tests__/previewIsolation.guard.test.js`).
 *
 * Named `pv` on purpose: the app-wide theme guard (`themeTokens.guard.test.js`)
 * checks every read of the app theme's colour, type, spacing and radius
 * tables in `src/` against `styles/theme.js`, so this file must not reuse
 * those table names.
 *
 * Rules written into the tokens (the design system doc explains each):
 *  - amber is a marker, never text colour, never the only carrier of meaning;
 *  - the Scan outline is `outline` (S9), not the hairline;
 *  - touch targets come from `pv.hit` (S3: 48 on Android, 44 on iOS);
 *  - one typeface, Inter, weights 400, 500 and 600 only.
 */
import { Platform } from 'react-native';
import { fontFamily } from '../../styles/fontFamily';
import { fontScaleCaps } from '../../styles/theme';

const color = Object.freeze({
  ink: '#191b1e',
  muted: '#5c6269',
  line: '#e7e8e9',
  lineInPanel: '#dedfe0',
  surface: '#f4f5f5',
  paper: '#ffffff',
  amber: '#f5a623',
  // S9: the Scan outline. Same grey as the prototype's input border family,
  // darkened to clear 3:1 against white (checked in previewTokens.test.js).
  outline: '#8e949a',
  // The prototype's quiet secondary border, for decoration only.
  outlineQuiet: '#cfd1d3',
  track: '#dfe1e2',
  ringTrack: '#e7e8e9',
  amberTint: '#fff4df',
  scrim: 'rgba(25, 27, 30, 0.33)',
  onInk: '#ffffff',
});

/** Inter at the three weights the design uses. 600 headings, values, buttons; 500 labels; 400 body. */
const face = Object.freeze({
  regular: fontFamily.regular,
  medium: fontFamily.medium,
  semibold: fontFamily.semibold,
});

/** The app theme's one table of text-scale caps (D104-1): reading 2.0, chrome 1.3, numeral 1.15. */
const cap = fontScaleCaps;

const line = (size, ratio) => Math.round(size * ratio);

/**
 * Type roles. Sizes and tracking are the prototype's; line heights are the
 * prototype's ratios turned into absolute numbers (React Native needs them).
 * `cap` is the largest system text scale the role honours: reading text up to
 * 2.0 (S2), screen titles up to 1.3, and fixed-column chrome (tab labels,
 * switch segments) up to 1.15. The figure roles (big, bigCompact, stat, value,
 * valueSmall) honour 2.0 like the labels beside them: a figure capped lower
 * than its own label ends up smaller than the label at 2.0x (LOC-768 item 3).
 * The caps are the app theme's `fontScaleCaps` values.
 */
const text = Object.freeze({
  screenTitle: { fontFamily: face.semibold, fontSize: 25, lineHeight: line(25, 1.2), letterSpacing: -0.9, cap: cap.chrome },
  pageTitle: { fontFamily: face.semibold, fontSize: 24, lineHeight: line(24, 1.24), letterSpacing: -0.75, cap: cap.reading },
  subject: { fontFamily: face.semibold, fontSize: 26, lineHeight: line(26, 1.18), letterSpacing: -1.03, cap: cap.reading },
  section: { fontFamily: face.semibold, fontSize: 18, lineHeight: line(18, 1.25), letterSpacing: -0.4, cap: cap.reading },
  sheetTitle: { fontFamily: face.semibold, fontSize: 22, lineHeight: line(22, 1.25), letterSpacing: -0.5, cap: cap.reading },
  big: { fontFamily: face.semibold, fontSize: 28, lineHeight: line(28, 1.15), letterSpacing: -0.85, cap: cap.reading, tabular: true },
  bigCompact: { fontFamily: face.semibold, fontSize: 22, lineHeight: line(22, 1.2), letterSpacing: -0.6, cap: cap.reading, tabular: true },
  stat: { fontFamily: face.semibold, fontSize: 30, lineHeight: line(30, 1.15), letterSpacing: -0.9, cap: cap.reading, tabular: true },
  value: { fontFamily: face.semibold, fontSize: 17, lineHeight: line(17, 1.25), letterSpacing: -0.35, cap: cap.reading, tabular: true },
  valueSmall: { fontFamily: face.semibold, fontSize: 15, lineHeight: line(15, 1.35), letterSpacing: -0.2, cap: cap.reading, tabular: true },
  label: { fontFamily: face.medium, fontSize: 15, lineHeight: line(15, 1.35), cap: cap.reading },
  labelStrong: { fontFamily: face.semibold, fontSize: 15, lineHeight: line(15, 1.35), cap: cap.reading },
  body: { fontFamily: face.regular, fontSize: 15, lineHeight: line(15, 1.45), cap: cap.reading },
  eyebrow: { fontFamily: face.medium, fontSize: 14, lineHeight: line(14, 1.4), cap: cap.reading },
  sub: { fontFamily: face.regular, fontSize: 14, lineHeight: line(14, 1.45), cap: cap.reading },
  detail: { fontFamily: face.regular, fontSize: 13, lineHeight: line(13, 1.45), cap: cap.reading },
  detailSmall: { fontFamily: face.regular, fontSize: 12, lineHeight: line(12, 1.45), cap: cap.reading },
  action: { fontFamily: face.semibold, fontSize: 14, lineHeight: line(14, 1.3), cap: cap.reading },
  link: { fontFamily: face.medium, fontSize: 13, lineHeight: line(13, 1.3), cap: cap.reading },
  button: { fontFamily: face.semibold, fontSize: 16, lineHeight: line(16, 1.25), cap: cap.reading },
  // S1: five tabs leave room for 11, not the prototype's 10.5 / 9.
  // Chrome sized to a fixed column: capped at 1.15 so five labels never touch at 360 wide and 2x text.
  tab: { fontFamily: face.medium, fontSize: 11, lineHeight: line(11, 1.15), cap: cap.numeral },
  tabActive: { fontFamily: face.semibold, fontSize: 11, lineHeight: line(11, 1.15), cap: cap.numeral },
  // Four equal segments in one row: chrome cap, so Feed / People / Groups / You never collide.
  switchLabel: { fontFamily: face.medium, fontSize: 15, lineHeight: line(15, 1.35), cap: cap.numeral },
  switchLabelActive: { fontFamily: face.semibold, fontSize: 15, lineHeight: line(15, 1.35), cap: cap.numeral },
});

const space = Object.freeze({
  hair: 1,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  // Prototype: 24 on the approved 414 screens, 16 at 360 or less.
  pageSide: (width) => (width <= 360 ? 16 : 24),
});

const round = Object.freeze({ secondary: 8, button: 10, panel: 12, sheet: 18, pill: 999 });

/**
 * S3: the minimum hit area. Android 48 dp (Material), iOS 44 pt (HIG).
 * `hitSlop(h)` grows the hit area of a control whose visual height is `h`
 * without changing how it looks.
 */
const minHit = Platform.OS === 'android' ? 48 : 44;
const hit = Object.freeze({
  min: minHit,
  slop: (visual) => {
    const extra = Math.max(0, Math.ceil((minHit - visual) / 2));
    return { top: extra, bottom: extra, left: extra, right: extra };
  },
});

export const pv = Object.freeze({ color, face, text, space, round, hit, cap });
export default pv;
