/**
 * Share card — single source of truth (Skia).
 *
 * One pure, imperative Skia draw routine used for BOTH the on-screen preview
 * AND the exported PNG, so what you see is exactly what you share. Previously
 * the preview (React Native views) and the export (a hand-coded HTML canvas in
 * a hidden WebView) were two independent renderers that drifted apart — that is
 * the bug this replaces.
 *
 * It is written against the react-native-skia JsiSk* API, which is identical on
 * device and under CanvasKit in Node — so the verification harness
 * (scripts/render-share-card.cjs) renders the exact same code path and the PNGs
 * it produces are what ship.
 *
 * Everything is laid out in a 1080-wide design space and scaled by `s = W/1080`,
 * so a single layout serves the preview (small) and the export (1080) at any
 * size. Text is MEASURED with the active font, so centring and wrapping are
 * correct whatever typeface is loaded.
 *
 * THE 2026-09-26 RESTYLE (founder order, verbatim: "I also think it looks too
 * AI generated at the moment. Use styles from the rest of the app and none of
 * the pill nonsense and so on. Put thought into how to display it better.")
 * The card now speaks the app's own visual language instead of a poster
 * template's: the app's typefaces (Inter for text, Inter Display for titles
 * and numbers, loaded by the screen; the system face is only a fallback), the
 * app's near-black ground with no glow, gradient orb, lit frame or bloom (the
 * theme.js materials policy allows one glow in the whole app, and it is not
 * here), section labels in the app's uppercase SectionLabel style, hairline
 * rules between sections the way the app's cards divide their rows, and ONE
 * amber object per card: the hero number. No pills, no icons, no trophy. The
 * exercise-name line is gone from the session card (founder: "I don't want
 * exercise names list to be an option or show at all"), and the top lift is
 * the lift the athlete chose on the share screen, drawn as a plain row. Over a
 * photo, the title sits at the top and the numbers at the bottom so the middle
 * of the photo stays clear, and the photo is framed where the athlete moved
 * and zoomed it (`photoCrop`), never only a centre crop.
 *
 * PHOTO LOOKS AND THEME (founder order 2026-09-27: "a tint or filter to the
 * images ... Almost like Instagram filters", "different share themes (light
 * and dark)"). params.photoLook/photoLookStrength pick one of photoLooks.js's
 * looks, applied to the athlete's photo alone via its lookPaint helper, with
 * a matching vignette drawn inside the outline and a scrim that answers to
 * the FILTERED photo, not the untouched one. params.theme picks 'dark' (the
 * default, unchanged) or 'light', which swaps the text palette, the ground,
 * the outline colour and the wordmark asset -- never the photo look's own
 * colours, and never the sticker, which has its own style.
 *
 * THE BACKDROP AND THE FIT (register D229 addendum 6, founder: "the share
 * is actually not full screen on most mobiles ... Can we, like, extend it
 * ... not wider, taller", "We don't want to encourage too much blank
 * space", "elegant perhaps"):
 *
 *  - THE QUIET GROUND. A card with no photo gets a quiet vertical gradient
 *    of the theme's own ground (two of its own tones, no colour cast)
 *    instead of one flat fill.
 *  - THE PICTURE ONLY INSIDE THE OUTLINE (founder decision 2026-10-16,
 *    option A, which withdrew the backdrop bleed of addendum 6: "where the
 *    back is visible beyond the outline ... It looks a bit silly. I think we
 *    only displayed from within the outline on photos?"). With a photo or a
 *    clip, the picture is drawn only inside the outline's rounded shape;
 *    outside it the card draws exactly what a card with no picture draws
 *    there, the theme's ground and its quiet gradient, opaque, on the dark
 *    and the light theme alike. Inside the outline: the photo in its look,
 *    the vignette, the scrim.
 *  - OMIT_PHOTO (the live photo preview, and the video overlay) draws no
 *    photo, and is opaque outside the outline (the same ground and
 *    gradient) and clear inside it except for the vignette, the scrim and
 *    the text, so the photo or clip laid full frame under it can only be
 *    seen inside the outline, exactly as on the saved image. The overlay is
 *    drawn with a frame of the clip (or the photo) as `bgPhoto`, so the
 *    layout is the photo layout and the scrim is sampled from real pixels.
 *  - FULL SCREEN (aspect 'full'): height is width x params.fullAspect (the
 *    phone's own height over width, held to FULL_ASPECT_MIN..MAX), and the
 *    outline's band clears the phone's own status bar and home indicator
 *    (params.safeTopRatio / safeBottomRatio) instead of the Story chrome
 *    ratios, so the card may use more height.
 *
 * The module has one internal import, from the sibling photoLooks module
 * (the looks' colour matrices and vignette maths); otherwise it stays free of
 * imports so it keeps running unmodified under Jest. The manual eval-based
 * render harness (scripts/render-share-card.cjs) loads photoLooks.js the same
 * way it loads this file and supplies its exports in place of the import.
 */
import { workoutMinutes } from '../format';
import { plural } from '../displayFormat';
import { clampStrength, lookVignette, lookPaint, lookMatrix } from './photoLooks';

// react-native-skia PaintStyle / TileMode are plain numeric enums; hardcoded
// here so the module needs no RN-only imports (keeps it Node-runnable).
const FILL = 0;
const STROKE = 1;
const CLAMP = 0;

// The share card's own palette. DESIGN_SYSTEM.md whitelists this offline canvas
// to hold its own values (it is not a screen/component bound by the no-hardcoded-
// hex rule); every value tracks src/styles/theme.js's Graphite dark: the page
// (paper), the surface ladder, amber for the one key object, and the warm ink
// and its muted tone for everything else. Until 2026-12-24 these still held
// the near-black and pure white the app wore before Graphite, so a shared card
// no longer looked like the app it came from.
export const DARK_PALETTE = {
  bg0: '#1B1B19', bg1: '#21211E', bg2: '#262623',
  surface: '#262623', surface2: '#3A3A35',
  // `border` tracks the control outline (#8A867B), over 3:1 WCAG 1.4.11.
  border: '#8A867B', divider: 'rgba(255,255,255,0.06)',
  // The hairline between a card's sections, the card-scale twin of theme.js
  // `borderSubtle`: white at a low alpha rather than a flat grey, so the same
  // rule reads on the dark ground and over a scrimmed photo.
  rule: 'rgba(255,255,255,0.16)',
  accent: '#F5A623',
  // The ink, and the one muted tone Graphite uses for both quieter roles.
  text: '#EAE6DD', textSecondary: '#ADA89C', textMuted: '#ADA89C',
};

// The light share theme (founder, 2026-09-27: "different share themes (light
// and dark)"), mapped from src/styles/theme.js lightColors: the warm
// near-white background, near-black text, the light theme's own secondary
// text token, dark ink at a low alpha for dividers/rules (DARK's white-at-
// low-alpha twin) and the light chart amber for the one amber TEXT role (the
// hero numeral, its unit, "NEW PR"), which clears 4.8:1 on this ground. The
// outline's amber is a separate, theme-only choice (see outlineColour) and is
// deliberately NOT this value.
export const LIGHT_PALETTE = {
  bg0: '#FAFAF7', bg1: '#F6F6F1', bg2: '#EFEFEA',
  surface: '#FFFFFF', surface2: '#E7E7E1',
  border: '#8F8F8B', divider: 'rgba(0,0,0,0.08)',
  rule: 'rgba(0,0,0,0.14)',
  accent: '#B45309',
  text: '#1A1A18', textSecondary: '#555553', textMuted: '#5C5C5A',
};

// The active TEXT palette, chosen per render at the top of drawShareCard:
// light theme with no photo draws LIGHT_PALETTE; every other combination
// (dark theme, or any theme over a photo, where the text stays light on the
// dark scrim) draws DARK_PALETTE. drawSticker sets its own (params.stickerStyle)
// and puts this back: the card's theme never reaches it.
let PALETTE = DARK_PALETTE;

// The card's ground, shown wherever a zoomed-out photo leaves the canvas
// uncovered. Exported so the screen's positioning view paints the same
// colour behind the photo it moves. A fixed, module-init-time value (never
// the mutable PALETTE above) -- always the dark ground; the light theme's
// own ground is groundColour() below, for this file's own drawing.
export const CARD_GROUND = DARK_PALETTE.bg0;

// The ground and the outline follow the THEME alone, never the text palette
// above: a light card keeps its light ground and its bright amber outline
// even where a photo pushes the text to the dark palette.
function groundColour() {
  return THEME === 'light' ? LIGHT_PALETTE.bg0 : DARK_PALETTE.bg0;
}

// The quiet ground of a card with no photo (D229 addendum 6, level-up 1): a
// vertical gradient of two of the theme's OWN ground tones, lighter at the
// top, so the flat fill no longer reads as an empty screen. Two levels of
// the theme's own ladder and no other hue, so it carries no colour cast, and
// every text role keeps its contrast promise against both stops (pinned in
// shareCardLevelUps.test.js): on dark, bg2 to bg0; on light, bg0 to bg1
// (bg2 would take the light hero amber under 4.5:1).
function groundGradientStops() {
  return THEME === 'light'
    ? [LIGHT_PALETTE.bg0, LIGHT_PALETTE.bg1]
    : [DARK_PALETTE.bg2, DARK_PALETTE.bg0];
}
// theme.js lightColors.primaryFill: the bright brand amber the app uses as a
// fill on light. Coincides with DARK_PALETTE.accent's value today, but is
// pinned here as its own constant rather than derived from it, since the two
// are chosen for different reasons (today's dark accent vs. the light fill).
const LIGHT_OUTLINE = '#F5A623';
function outlineColour() {
  return THEME === 'light' ? LIGHT_OUTLINE : DARK_PALETTE.accent;
}

// Central number+unit join (P-15, ux-copy-polish audit 2026-07-12 / format.js).
// This file is deliberately import-free (see header), so `format.js`'s single
// source of truth is mirrored here rather than imported: a non-breaking space
// between a number and its unit so the pair never wraps mid-token.
const NBSP = '\u00A0';
// The word a person reads for a stored unit (LOC-872, F-424): the stored 'lbs'
// is written "lb", singular and plural, as format.js unitLabel() does.
function unitWord(unit) {
  return unit === 'lbs' ? 'lb' : unit;
}
function withUnit(value, unit) {
  return `${value}${NBSP}${unitWord(unit)}`;
}

// The brand lockup is a fixed fraction of the canvas width on every format, so
// the logo is identical across square, portrait and story (audit R3). D109-1
// shrank it as part of dropping the loud stacked lockup for one quiet trailing
// line (footer mark + sticker mark both derive from a ratio, per spec pillar 6).
// 0.26 since 2026-09-26 (founder: "the logo etc at the bottom a bit bigger too
// it's very difficult to see what it is"); it was 0.16.
const MARK_WIDTH_RATIO = 0.26;
const STICKER_MARK_WIDTH_RATIO = 0.2;
// Story 9:16 platform-chrome safe zones (ELITE-SHARE-SPEC pillar 3): nothing
// meaningful renders in the top 14% (platform header/controls) or the bottom
// 20% (reply bar / actions).
const STORY_TOP_SAFE_RATIO = 0.14;
const STORY_SAFE_BOTTOM_RATIO = 0.20;

// Full screen (D229 addendum 6, level-up 2): the phone's own aspect, height
// over width, from the screen's window, held between Story's 16:9 and 2.3
// (the tallest phones in use), and its own safe insets as fractions of that
// height, each held to a quarter at most. A missing or unreadable aspect
// falls back to Story's.
export const FULL_ASPECT_MIN = 16 / 9;
export const FULL_ASPECT_MAX = 2.3;
export function clampFullAspect(fullAspect) {
  const n = Number(fullAspect);
  if (!Number.isFinite(n)) return FULL_ASPECT_MIN;
  return Math.min(FULL_ASPECT_MAX, Math.max(FULL_ASPECT_MIN, n));
}
function clampSafeRatio(r) {
  const n = Number(r);
  return Number.isFinite(n) ? Math.min(0.25, Math.max(0, n)) : 0;
}

// How far the athlete can zoom into their photo on top of the cover fit. The
// screen's positioning view clamps to the same value.
export const MAX_PHOTO_ZOOM = 4;

// Optional user photo (SkImage) used as the card background, the athlete's
// framing of it, and whether this render leaves the photo itself out (the
// screen's positioning view draws the photo underneath and lays this render
// over it). Set per-render at the top of drawShareCard; single-threaded, so
// module-level handles are safe.
let BG = null;
let BG_CROP = null;
let OMIT_PHOTO = false;

// Full screen's own safe band ({ top, bottom } fractions of H), or null on
// every other format. Set per render, like BG above, because the layout
// (frameBand) reads it.
let SAFE_BAND = null;

// A tone handed in by the caller instead of sampled from BG (D229 addendum
// 4: a video's scrim is set from the brightest of several sampled frames,
// lifted to the bright tier, by shareVideo/clipTone.js). Null samples BG
// as always. Set per render, like BG above.
let TONE_OVERRIDE = null;

// The chosen photo look and its strength (photoLooks.js), and the share
// theme ('dark' or 'light') with the dark-lettered wordmark for a light
// card. Set per render, the same way, at the top of drawShareCard.
let PHOTO_LOOK = 'none';
let PHOTO_LOOK_STRENGTH = clampStrength(undefined);
let THEME = 'dark';
let WORDMARK_DARK = null;

function hasPhoto() {
  return !!(BG && BG.width && BG.height && BG.width() && BG.height());
}

// A colour at an alpha, as an rgba() string Skia.Color parses on both runtimes.
function rgba(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// Mix an {r,g,b} triple toward black by `amount` (0..1) and return a hex string,
// used to deepen a photo's sampled tone into a scrim colour (pillar 1).
function darkenRgb(r, g, b, amount) {
  const dr = Math.round(r * (1 - amount));
  const dg = Math.round(g * (1 - amount));
  const db = Math.round(b * (1 - amount));
  return `#${[dr, dg, db].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

// ── primitives ──────────────────────────────────────────────────────────────

function measure(font, str) {
  if (!str) return 0;
  const ids = font.getGlyphIDs(str);
  const widths = font.getGlyphWidths(ids);
  let total = 0;
  for (let i = 0; i < widths.length; i += 1) total += widths[i];
  return total;
}

function paintFor(Skia, colorStr, style, strokeWidth) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(colorStr));
  if (style === STROKE) { p.setStyle(STROKE); p.setStrokeWidth(strokeWidth || 1); }
  return p;
}

// Draw text with left | center | right alignment (Skia has no textAlign).
function text(canvas, Skia, str, x, y, font, colorStr, align) {
  if (str == null || str === '') return;
  let dx = x;
  if (align === 'center') dx = x - measure(font, str) / 2;
  else if (align === 'right') dx = x - measure(font, str);
  canvas.drawText(String(str), dx, y, paintFor(Skia, colorStr, FILL), font);
}

// Baseline for the label that sits under a hero numeral. Digits with descenders
// (commas in "1,240,000") struck straight through labels placed at a flat
// offset -- rendered and confirmed on the session and milestone cards. The
// formula lives here so every layout shares one rule (audit R4/H3).
function heroLabelBaseline(heroBaseline, heroFont, isSquare, s) {
  return heroBaseline
    + Math.round(heroFont.getSize() * 0.24)
    + Math.round((isSquare ? 16 : 22) * s);
}

function fillRect(canvas, Skia, x, y, w, h, colorStr) {
  canvas.drawRect(Skia.XYWHRect(x, y, w, h), paintFor(Skia, colorStr, FILL));
}

function fillRRect(canvas, Skia, x, y, w, h, r, colorStr) {
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), paintFor(Skia, colorStr, FILL));
}

function strokeRRect(canvas, Skia, x, y, w, h, r, colorStr, lw) {
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), paintFor(Skia, colorStr, STROKE, lw));
}

// Greedy word wrap to a max pixel width, using the active font.
function wrapText(font, str, maxW) {
  const words = String(str || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const trial = line ? `${line} ${w}` : w;
    if (measure(font, trial) <= maxW || !line) line = trial;
    else { lines.push(line); line = w; }
  });
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

// Trim `line` (character by character, from the end) until `line + '…'` fits
// `maxW`, so the ellipsis itself never overflows the box it is meant to signal
// truncation inside.
function withEllipsis(font, line, maxW) {
  const ELLIPSIS = '…';
  let trimmed = String(line || '');
  if (measure(font, trimmed + ELLIPSIS) <= maxW) return trimmed + ELLIPSIS;
  while (trimmed.length > 0 && measure(font, `${trimmed}${ELLIPSIS}`) > maxW) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return trimmed ? `${trimmed}${ELLIPSIS}` : ELLIPSIS;
}

// wrapText + a hard line cap, but with the tail marked rather than silently
// dropped (share-card audit M2): the last kept line gets an ellipsis appended
// (trimmed to still fit `maxW`) whenever the wrap needed more lines.
function wrapTextCapped(font, str, maxW, maxLines) {
  const lines = wrapText(font, str, maxW);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = withEllipsis(font, kept[maxLines - 1], maxW);
  return kept;
}

// A no-op canvas for a dry-run "measure" pass (share-card audit R6/H5): every
// canvas method the layouts below call becomes a no-op via a Proxy, so a
// layout function can run TWICE with the EXACT same code -- once to discover
// the height it needs, once for real -- and the two can never drift apart.
function makeNoopCanvas() {
  return new Proxy({}, { get: () => () => undefined });
}

// ── fonts ─────────────────────────────────────────────────────────────────
// typefaces = { regular, medium, semibold, bold, display, displayHeavy }: the
// app's Inter faces (src/styles/fontFamily.js), loaded by the screen. Only
// { regular, bold } are required; each missing face falls back to the
// nearest one supplied, so the system-font fallback and the test harness
// (which pass two faces) still draw every role.

function makeFonts(Skia, typefaces, s) {
  const tf = typefaces || {};
  const faceFor = (weight) => {
    switch (weight) {
      case 'regular': return tf.regular || tf.bold;
      case 'medium': return tf.medium || tf.regular || tf.bold;
      case 'semibold': return tf.semibold || tf.bold || tf.regular;
      case 'display': return tf.display || tf.bold || tf.regular;
      case 'displayHeavy': return tf.displayHeavy || tf.display || tf.bold || tf.regular;
      default: return tf.bold || tf.regular;
    }
  };
  const cache = {};
  return function font(size, weight) {
    const px = Math.max(1, Math.round(size * s));
    const key = `${weight || 'bold'}-${px}`;
    if (!cache[key]) cache[key] = Skia.Font(faceFor(weight), px);
    return cache[key];
  };
}

// Shrink a font until `str` fits `maxW`. `minPx` floors the shrink (default 24,
// suited to the big hero numbers; pass a lower floor for small labels).
function fitFont(font, str, maxW, startPx, makeAt, minPx = 24) {
  let px = startPx;
  let f = makeAt(px);
  while (measure(f, str) > maxW && px > minPx) { px -= 6; f = makeAt(px); }
  return f;
}

// ── the photo ───────────────────────────────────────────────────────────────

/**
 * How far a photo can zoom on a W x H canvas, relative to the cover fit
 * (zoom 1). Zooming out stops where the whole photo fits inside the canvas
 * (the contain fit), so a landscape photo on a story can be shown in full;
 * zooming in stops at MAX_PHOTO_ZOOM.
 *
 * @returns {{min:number, max:number}}
 */
export function photoZoomRange(iw, ih, W, H) {
  const cover = Math.max(W / iw, H / ih);
  const contain = Math.min(W / iw, H / ih);
  return { min: Math.min(1, contain / cover), max: MAX_PHOTO_ZOOM };
}

// One axis of the placement: a photo larger than the canvas on this axis
// may not leave a gap at either edge; a smaller one may not leave the canvas.
function placeAxis(pos, size, frame) {
  return size >= frame
    ? Math.min(0, Math.max(frame - size, pos))
    : Math.max(0, Math.min(frame - size, pos));
}

/**
 * Where a photo lands on a W x H canvas after the athlete's own framing.
 * Founder, 2026-09-26: "it just sticks it one size in the middle it might
 * not show my biceps if I can move it up down left or right it will show
 * better", and then: "Both should be adjustable in position and size".
 * `crop` is { zoom, cx, cy }: `zoom` relative to the cover fit (1 covers the
 * canvas exactly; below 1, down to the contain fit, the whole photo can sit
 * inside it on the card's ground), and (cx, cy) the point of the photo, as
 * fractions of its width and height, that sits at the centre of the canvas.
 * The rectangle is clamped so a photo that covers leaves no gap and a photo
 * that sits inside never leaves the canvas. Storing a point of the PHOTO
 * rather than a pixel offset keeps the framing when the athlete switches
 * between story, square and 4:5. With no crop this is the centre crop every
 * card has always used. Pure, and exported so the screen's positioning view
 * uses the same arithmetic as the renderer.
 *
 * @returns {{x:number, y:number, w:number, h:number}}
 */
export function photoCoverRect(iw, ih, W, H, crop) {
  const range = photoZoomRange(iw, ih, W, H);
  const zoom = crop && Number.isFinite(crop.zoom) ? Math.min(range.max, Math.max(range.min, crop.zoom)) : 1;
  const cx = crop && Number.isFinite(crop.cx) ? crop.cx : 0.5;
  const cy = crop && Number.isFinite(crop.cy) ? crop.cy : 0.5;
  const scale = Math.max(W / iw, H / ih) * zoom;
  const w = iw * scale;
  const h = ih * scale;
  return { x: placeAxis(W / 2 - cx * w, w, W), y: placeAxis(H / 2 - cy * h, h, H), w, h };
}

/**
 * The inverse of photoCoverRect: the framing a placed photo rectangle stands
 * for. The positioning view tracks the photo in its own on-screen pixels and
 * turns the result into this resolution-free form as the athlete lets go.
 *
 * @returns {{zoom:number, cx:number, cy:number}}
 */
export function photoCropFromRect(iw, ih, W, H, rect) {
  const base = Math.max(W / iw, H / ih);
  const range = photoZoomRange(iw, ih, W, H);
  const zoom = Math.min(range.max, Math.max(range.min, rect.w / (iw * base)));
  return { zoom, cx: (W / 2 - rect.x) / rect.w, cy: (H / 2 - rect.y) / rect.h };
}

// Draw an image on W x H, framed by `crop` (see photoCoverRect). Where a
// zoomed-out photo leaves the canvas uncovered, the caller's ground shows.
// Exported so the clip tone sampler (D229 addendum 4) reads a video frame the way the photo path does.
export function drawImageCover(canvas, Skia, img, W, H, crop, paint = null) {
  const iw = img.width(); const ih = img.height();
  if (!iw || !ih) return;
  const r = photoCoverRect(iw, ih, W, H, crop);
  // `paint` carries the chosen photo look's colour filter (photoLooks.js
  // lookPaint); every other caller (the tone sampler) leaves it null and
  // gets the same plain, antialiased paint as before.
  let p = paint;
  if (!p) { p = Skia.Paint(); p.setAntiAlias(true); }
  canvas.drawImageRect(img, Skia.XYWHRect(0, 0, iw, ih), Skia.XYWHRect(r.x, r.y, r.w, r.h), p);
}

// Downscale the VISIBLE part of the photo (the card's own aspect and the
// athlete's framing) into a tiny offscreen surface and average its pixels --
// the MacroFactor technique (ELITE-SHARE-SPEC pillar 1) -- so the scrim is
// built from the photo's own tone instead of a flat black wash. The top band
// (where the title sits) and the bottom band (where the numbers sit) are
// judged separately: a bright-sky-top / dark-floor photo must scrim its top
// as a bright photo even though its average is dark (lead render review,
// light-photo card). Surface.MakeOffscreen + SkImage.readPixels are plain
// Skia API on both the device and the CanvasKit harness. Returns null if the
// photo can't be sampled so the caller falls back safely.
// Exported so the clip tone sampler (D229 addendum 4) reads a video frame the way the photo path does.
export function sampleAverageTone(Skia, img, W, H, crop) {
  try {
    const NW = 12;
    const NH = Math.max(6, Math.round(NW * (H / W)));
    const surf = Skia.Surface.MakeOffscreen(NW, NH);
    if (!surf) return null;
    // The ground first, as on the card, so a zoomed-out photo is sampled
    // with the same ground colour around it rather than with transparent
    // pixels.
    fillRect(surf.getCanvas(), Skia, 0, 0, NW, NH, PALETTE.bg0);
    drawImageCover(surf.getCanvas(), Skia, img, NW, NH, crop);
    surf.flush();
    const snap = surf.makeImageSnapshot();
    if (!snap) return null;
    // AlphaType.Unpremul = 3, ColorType.RGBA_8888 = 4 (numeric, matching the
    // FILL/STROKE/CLAMP convention above -- keeps the module RN-import-free).
    const px = snap.readPixels(0, 0, { width: NW, height: NH, alphaType: 3, colorType: 4 });
    if (!px || !px.length) return null;
    let rT = 0; let gT = 0; let bT = 0; let wT = 0;
    let topLumT = 0; let topN = 0;
    const topBand = Math.max(1, Math.round(NH * 0.4));
    for (let y = 0; y < NH; y += 1) {
      const rowWeight = 0.4 + 0.6 * (y / (NH - 1));
      for (let x = 0; x < NW; x += 1) {
        const i = (y * NW + x) * 4;
        rT += px[i] * rowWeight; gT += px[i + 1] * rowWeight; bT += px[i + 2] * rowWeight;
        wT += rowWeight;
        if (y < topBand) {
          topLumT += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
          topN += 1;
        }
      }
    }
    if (!wT) return null;
    const r = rT / wT; const g = gT / wT; const b = bT / wT;
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b; // 0..255
    return { r, g, b, luminance, topLuminance: topN ? topLumT / topN : luminance };
  } catch (_e) {
    return null; // never let a sampling failure break the export
  }
}

// Colour-matrix maths, mirrored from photoLooks.js's own convention: the
// look's matrix is affine on unpremultiplied 0..1 RGBA with alpha untouched
// (its last row is always [0,0,0,1,0]), so it commutes with averaging -- the
// average of the FILTERED pixels is, up to the 0..1 clamp, the matrix applied
// to the average of the source pixels. Applied here to the sampled tone
// (sampleAverageTone itself is never touched) so the scrim answers to what
// the look actually draws: a look that brightens the photo (Gold, Pump,
// Stage) must not get a scrim sized for a darker photo. None, or strength 0,
// returns `tone` UNCHANGED (the same reference), so the no-look path stays
// byte-identical to before.
export function applyLookToTone(tone, look, strength) {
  const m = lookMatrix(look, strength);
  if (!m || !tone) return tone;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const r0 = tone.r / 255; const g0 = tone.g / 255; const b0 = tone.b / 255;
  const r = clamp01(m[0] * r0 + m[1] * g0 + m[2] * b0 + m[3] + m[4]);
  const g = clamp01(m[5] * r0 + m[6] * g0 + m[7] * b0 + m[8] + m[9]);
  const b = clamp01(m[10] * r0 + m[11] * g0 + m[12] * b0 + m[13] + m[14]);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) * 255;
  // No separate top-band colour is sampled, only its luminance: scaled by
  // the same before/after ratio as the whole-photo average, so a brightening
  // look still lifts the top band's judged brightness and a darkening one
  // still lowers it.
  const ratio = tone.luminance > 0 ? luminance / tone.luminance : 1;
  const topLuminance = tone.topLuminance != null ? clamp01((tone.topLuminance * ratio) / 255) * 255 : tone.topLuminance;
  return { r: r * 255, g: g * 255, b: b * 255, luminance, topLuminance };
}

/**
 * The scrim tone for a VIDEO after the look has been applied to it (D229
 * addendum 4, rule 3: a clip never gets the lighter photo tier, whatever the
 * sampled tone). `applyLookToTone` recomputes the luminance from the frame's
 * own colours, which would drop a dark video back to the photo tier, so the
 * judged luminance (and the top band's) is held at no less than the handed-in
 * tone's: a look may brighten the judged tone, never lower it below the tier
 * it arrived at. With no handed-in tone (a photo) the tone is returned as is.
 * Pure; pinned by drawShareCard.videoTier.test.js.
 */
export function holdVideoTier(tone, override) {
  if (!override || !tone || tone === override) return tone;
  const topOf = (t) => (Number.isFinite(t.topLuminance) ? t.topLuminance : t.luminance);
  return {
    ...tone,
    luminance: Math.max(tone.luminance, override.luminance),
    topLuminance: Math.max(topOf(tone), topOf(override)),
  };
}

// A UI-safe minimum: above this sampled luminance, a tone-tinted scrim alone
// does not give white text a reliable contrast floor, so the scrim deepens
// toward black instead of just tinting (ELITE-SHARE-SPEC pillar 1).
const SCRIM_LEGIBILITY_LUMINANCE_FLOOR = 130;

// The scrim is drawn from where the text actually is (`bands`, measured by
// composeCard): dark behind the title at the top, fading out just below it,
// clear through the middle of the photo, then darkening again a little above
// the numbers and holding to the bottom edge. Legible by construction: the
// top stop answers to the TOP band's own luminance and both deepen once the
// photo is bright. With no bands (a caller outside composeCard) the title is
// taken to end at 30% and the numbers to start at 50%.
function drawPhotoScrim(canvas, Skia, W, H, tone, bands) {
  const t = tone || { r: 10, g: 10, b: 10, luminance: 8 };
  const bright = t.luminance > SCRIM_LEGIBILITY_LUMINANCE_FLOOR;
  const brightTop = (t.topLuminance != null ? t.topLuminance : t.luminance) > SCRIM_LEGIBILITY_LUMINANCE_FLOOR;
  const deepHex = darkenRgb(t.r, t.g, t.b, (bright || brightTop) ? 0.86 : 0.65);
  // Deep enough for the small print, not only the title: over a white wall
  // the date still clears 4.5:1 (worked out from these tones, 2026-12-24).
  const topAlpha = brightTop ? 0.88 : 0.66;
  const maxAlpha = bright ? 0.9 : 0.8;
  const frac = (v, d) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v / H)) : d);
  const headEnd = frac(bands && bands.headBottom, 0.3);
  const bodyStart = Math.max(headEnd, frac(bands && bands.bodyTop, 0.5));
  const topClear = Math.min(1, headEnd + 0.1);
  // At full strength by the first line of the numbers, so none of them sits
  // in the fade.
  const bottomFrom = Math.min(1, Math.max(topClear, bodyStart - 0.18));
  const bottomFull = Math.min(1, Math.max(bottomFrom, bodyStart - 0.01));
  const shader = Skia.Shader.MakeLinearGradient(
    { x: W / 2, y: 0 }, { x: W / 2, y: H },
    [
      Skia.Color(rgba(deepHex, topAlpha)),
      Skia.Color(rgba(deepHex, topAlpha)),
      Skia.Color(rgba(deepHex, 0)),
      Skia.Color(rgba(deepHex, 0)),
      Skia.Color(rgba(deepHex, maxAlpha)),
      Skia.Color(rgba(deepHex, maxAlpha)),
    ],
    [0, headEnd, topClear, bottomFrom, bottomFull, 1], CLAMP,
  );
  const p = Skia.Paint(); p.setShader(shader);
  canvas.drawRect(Skia.XYWHRect(0, 0, W, H), p);
}

// The chosen look's vignette (photoLooks.js lookVignette): a radial gradient
// centred on the outline rectangle, fully transparent over the middle and
// reaching black at alpha = the vignette value by the rectangle's corners.
// Drawn inside drawBackground's OWN outline clip (already active when this
// is called), the same shader pattern drawPhotoScrim uses above: colour
// stops over the full W x H rect, left to the active clip to keep it inside
// the outline. No frame (a legacy caller with no outline) skips it.
function drawVignette(canvas, Skia, W, H, frame, look, strength) {
  if (!frame) return;
  const v = lookVignette(look, strength);
  if (v <= 0) return;
  const cx = frame.x + frame.w / 2;
  const cy = frame.y + frame.h / 2;
  const radius = Math.sqrt((frame.w / 2) ** 2 + (frame.h / 2) ** 2);
  if (!(radius > 0)) return;
  const shader = Skia.Shader.MakeRadialGradient(
    { x: cx, y: cy }, radius,
    [Skia.Color('rgba(0,0,0,0)'), Skia.Color('rgba(0,0,0,0)'), Skia.Color(rgba('#000000', v))],
    [0, 0.5, 1], CLAMP,
  );
  const p = Skia.Paint(); p.setShader(shader);
  canvas.drawRect(Skia.XYWHRect(0, 0, W, H), p);
}

// The ground when there is no photo: the app's own background. The per-type
// gradients, corner glows, rings and ticks of the previous design are gone
// with the restyle (theme.js materials policy: no glow, gradient orb or
// bloom outside the one sanctioned surface). Since D229 addendum 6 the flat
// fill carries one quiet vertical gradient between two of the theme's own
// ground tones (groundGradientStops): no hue, no orb, no glow. The flat fill
// is drawn first and stays the floor if the gradient cannot be made.
function drawCraftedBackground(canvas, Skia, W, H) {
  fillRect(canvas, Skia, 0, 0, W, H, groundColour());
  try {
    if (!Skia.Shader || typeof Skia.Shader.MakeLinearGradient !== 'function') return;
    const [top, bottom] = groundGradientStops();
    const shader = Skia.Shader.MakeLinearGradient(
      { x: W / 2, y: 0 }, { x: W / 2, y: H },
      [Skia.Color(top), Skia.Color(bottom)],
      [0, 1], CLAMP,
    );
    const p = Skia.Paint(); p.setShader(shader);
    canvas.drawRect(Skia.XYWHRect(0, 0, W, H), p);
  } catch (_e) { /* the flat ground stands */ }
}

// Skia ClipOp, as numbers like FILL and STROKE above. On device JsiSkCanvas
// takes the numeric ClipOp directly; the CanvasKit/Node path maps it through
// PathOp, whose Difference (0) and Intersect (1) share the same values, so
// these are correct on both runtimes.
const CLIP_DIFFERENCE = 0;
const CLIP_INTERSECT = 1;

// `frame`: the outline's rectangle (layoutCard, bandFrame). With a photo, the
// photo and its scrim are drawn only inside the outline's rounded shape
// (founder, 2026-09-27: "fix it so that the image only goes within the
// outline", and again on 2026-10-16, option A, which withdrew the backdrop
// bleed). Outside it the card draws exactly what a card with no picture
// draws there: the theme's ground and its quiet gradient
// (drawCraftedBackground over the whole canvas, under the outline-shaped
// hole), opaque. The same holds with OMIT_PHOTO, so the photo the
// positioning view moves underneath, or the clip the video engine lays
// full frame underneath, can only be seen inside the outline. The picture
// itself is still covered against the whole canvas (photoCoverRect) and
// simply masked, so the framing contract is unchanged.
function drawBackground(canvas, Skia, W, H, bands, frame = null, s = 1) {
  if (hasPhoto()) {
    // The athlete's photo, framed where they put it, under a tone-sampled
    // scrim drawn from the measured text bands. A failure in either half
    // falls back to the plain ground rather than leaving the card groundless
    // (2026-08-18 law: nothing decorative may block a render).
    try {
      const r = Math.round(FRAME_RADIUS * s);
      const clip = frame ? Skia.RRectXY(Skia.XYWHRect(frame.x, frame.y, frame.w, frame.h), r, r) : null;
      if (clip) {
        // Outside the outline: the no-picture card's own ground, with the
        // gradient laid over the whole canvas exactly as that card lays it,
        // so every pixel out there is the no-picture card's pixel.
        canvas.save();
        canvas.clipRRect(clip, CLIP_DIFFERENCE, true);
        drawCraftedBackground(canvas, Skia, W, H);
        canvas.restore();
        canvas.save();
        canvas.clipRRect(clip, CLIP_INTERSECT, true);
      }
      try {
        if (!OMIT_PHOTO) {
          // The ground under the photo: seen only where a zoomed-out photo
          // leaves the canvas uncovered.
          // Under the photo, inside the outline: the text palette's own
          // ground (always the dark one with a photo), so a zoomed-out photo
          // never leaves a light gap under light text on the light theme.
          fillRect(canvas, Skia, 0, 0, W, H, PALETTE.bg0);
          drawImageCover(canvas, Skia, BG, W, H, BG_CROP, lookPaint(Skia, PHOTO_LOOK, PHOTO_LOOK_STRENGTH));
        }
        // The look's vignette, drawn over the photo whether it is drawn
        // here or (OMIT_PHOTO) shown underneath by the screen's own
        // positioning view: either way this render owns the darkening at
        // the outline's corners, so it must still be drawn.
        drawVignette(canvas, Skia, W, H, frame, PHOTO_LOOK, PHOTO_LOOK_STRENGTH);
        // The scrim answers to what the look actually draws, not the
        // untouched photo (a look that brightens must not get a scrim sized
        // for a darker photo): the sampled tone is carried through the SAME
        // colour matrix before the scrim uses it.
        let tone = TONE_OVERRIDE
          ? applyLookToTone(TONE_OVERRIDE, PHOTO_LOOK, PHOTO_LOOK_STRENGTH)
          : applyLookToTone(sampleAverageTone(Skia, BG, W, H, BG_CROP), PHOTO_LOOK, PHOTO_LOOK_STRENGTH);
        // A handed-in tone is a VIDEO's, already lifted to the bright tier
        // (D229 addendum 4, rule 3): the tier is held through the look.
        tone = holdVideoTier(tone, TONE_OVERRIDE);
        drawPhotoScrim(canvas, Skia, W, H, tone, bands);
      } finally {
        if (clip) canvas.restore();
      }
      return;
    } catch (_e) { /* fall through to the plain ground */ }
  }
  drawCraftedBackground(canvas, Skia, W, H);
}

// Letter-spaced text. Skia's font API has no tracking, and the uppercase
// section labels depend on it: without tracking a short uppercase label reads
// as a cramped word. Drawn per character so measurement stays honest.
function textTracked(canvas, Skia, str, x, y, font, colorStr, align, tracking) {
  const chars = String(str).split('');
  const advances = chars.map((c) => measure(font, c));
  const total = advances.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  chars.forEach((c, i) => {
    text(canvas, Skia, c, cx, y, font, colorStr, 'left');
    cx += advances[i] + tracking;
  });
  return total;
}

function trackedWidth(str, font, tracking) {
  const chars = String(str).split('');
  return chars.reduce((a, c) => a + measure(font, c), 0) + tracking * Math.max(0, chars.length - 1);
}


// Footer block height, ONE definition. D109-1 drops the tagline band
// everywhere and replaces the stacked wordmark/tagline+underline/url lockup
// with a single quiet trailing line (mark + volyume.app side by side), so the
// footer needs far less vertical room than the old three-tier lockup did.
const FOOTER_H_SQUARE = 128;
const FOOTER_H_TALL = 150;
function footerHeight(isSquare, s) {
  return Math.round((isSquare ? FOOTER_H_SQUARE : FOOTER_H_TALL) * s);
}

// D109-1: "Footer replaced by a small trailing mark: compact wordmark +
// volyume.app in one quiet line. The tagline band is dropped ... small
// trailing mark is the elite norm; the loud lockup is the anti-pattern."
// Keeps the MARK_WIDTH_RATIO proportionality law and the story safe-bottom
// law (brandLockup.guard R3/H2) -- only the lockup's own shape changes, from
// three stacked tiers to one centred line.
// ONE lockup, ONE relative size, on every format (share-card audit R3) --
// deriving the width as a fraction of canvas width keeps the brand identical
// everywhere regardless of the asset's pixel dimensions.
function markSize(W, isSquare, s, wordmark) {
  const markW = W * MARK_WIDTH_RATIO;
  const hasMark = !!(wordmark && wordmark.width && wordmark.height && wordmark.width() && wordmark.height());
  const markH = hasMark
    ? Math.round(markW / (wordmark.width() / wordmark.height()))
    : Math.round((isSquare ? 30 : 36) * s);
  return { markW, markH, hasMark };
}

// From the footer's hairline to the bottom of the mark.
function footerBlockHeight(W, isSquare, s, wordmark) {
  return Math.round(footerHeight(isSquare, s) / 2 + markSize(W, isSquare, s, wordmark).markH / 2);
}

// ── the outline round the content ───────────────────────────────────────────
//
// Founder, 2026-09-26: "there's no border or outline so no obvious ending on
// a share. Need the amber outline we have in other areas of the app", then,
// of an outline on the image's own edge: "that outline isn't the outline of
// the content it looks too high". So the outline goes round the content
// itself, from the top line to the logo, the way the app outlines a card:
// rounded, in the app's amber, with the same space outside it as inside it
// (the app's screen margin and card padding are both 16). The footer follows
// the content rather than sitting on its own lower down, so the outlined
// panel holds no empty band.
const FRAME_RADIUS = 44; // the app's card corner (radius.lg, 16) at card scale
const FRAME_STROKE = 6;

function frameInset(pad) {
  return Math.round(pad / 2);
}

// Where the outlined panel may sit. On a story, between the platform-chrome
// safe zones: the top 14%, and the bottom 20%, where the reply bar and
// actions cover the image (audit H2 lifted the footer clear of that zone;
// D108 set it at 20%), so the outline and the logo are never under them. On
// square and portrait, inside the image's edge by the same margin as the
// sides. On Full screen (SAFE_BAND set), between the phone's own status bar
// and home indicator instead of a story's chrome, so the card may use more
// of the height (D229 addendum 6, level-up 2).
function frameBand(W, H, isSquare, pad) {
  const edge = frameInset(pad);
  if (SAFE_BAND) {
    return {
      top: Math.max(edge, Math.round(H * SAFE_BAND.top)),
      bottom: H - Math.max(edge, Math.round(H * SAFE_BAND.bottom)),
    };
  }
  const storyLift = isSquare ? 0 : Math.round(H * STORY_SAFE_BOTTOM_RATIO);
  const top = isSquare ? edge : Math.max(edge, Math.round(H * STORY_TOP_SAFE_RATIO));
  return { top, bottom: H - Math.max(edge, storyLift) };
}

// The whole band as the panel, for the cards that fill it (before/after and
// the floor card).
function bandFrame(W, H, isSquare, pad) {
  const band = frameBand(W, H, isSquare, pad);
  const x = pad - frameInset(pad);
  return { x, y: band.top, w: W - x * 2, h: band.bottom - band.top };
}

function drawOutline(canvas, Skia, frame, s) {
  const lw = Math.max(2, Math.round(FRAME_STROKE * s));
  strokeRRect(canvas, Skia, frame.x, frame.y, frame.w, frame.h, Math.round(FRAME_RADIUS * s), outlineColour(), lw);
}

// `fy` is the footer's hairline: the card's layout places it (composeCard,
// or the band's foot on the cards that fill the band).
function drawFooter(canvas, Skia, W, H, pad, isSquare, s, font, wordmark, fy) {
  // A light card with no photo draws the dark-lettered mark (readable on the
  // light ground); every other combination keeps the ordinary light-on-dark
  // mark exactly as before.
  const mark = (PALETTE === LIGHT_PALETTE && WORDMARK_DARK) ? WORDMARK_DARK : wordmark;
  const footerH = footerHeight(isSquare, s);
  fillRect(canvas, Skia, pad, fy, W - pad * 2, Math.max(1, Math.round(1 * s)), PALETTE.divider);
  const { markW, markH, hasMark } = markSize(W, isSquare, s, mark);
  // No fake wordmark. This used to draw the plain system-font word "Volyume"
  // when the asset was missing, which shipped an off-brand card that LOOKED
  // deliberate -- the reported "some don't have the logo". The screen refuses
  // to export until the mark has loaded (ShareCardScreen `cardReady`), so in
  // the app this branch is unreachable; it exists only so the Node render
  // harness and layout tests, which pass no wordmark, still lay out and do
  // not throw. Space is reserved either way so the footer geometry never
  // shifts.
  // The mark on the content's left edge and the address on its right, the
  // same two edges every other row keeps (the date line, the top lift), so
  // the whole card reads as one aligned column (founder 2026-09-26: "The
  // alignments look a bit off too"; the centred footer was the one line off
  // those edges). Without a mark the address still sits on the right.
  const urlFont = font(isSquare ? 28 : 32, 'regular');
  const urlStr = 'volyume.app';
  const lineY = fy + footerH / 2;
  if (hasMark) {
    const p = Skia.Paint(); p.setAntiAlias(true);
    canvas.drawImageRect(
      mark,
      Skia.XYWHRect(0, 0, mark.width(), mark.height()),
      Skia.XYWHRect(pad, lineY - markH / 2, markW, markH),
      p,
    );
  }
  text(canvas, Skia, urlStr, W - pad, lineY + urlFont.getSize() * 0.34, urlFont, PALETTE.textSecondary, 'right');
}

// ── the card's building blocks (2026-09-26 restyle) ─────────────────────────
//
// Each block draws from a top edge `y` and returns the y it ends at, so the
// same code measures (on the no-op canvas) and draws. All sizes are design px
// in the 1080-wide space.

// The app's section-label style (SectionLabel / type.overline) at card scale:
// uppercase, semibold, letter-spaced.
function overlineTracking(size, s) {
  return Math.max(1, Math.round(size * 0.1 * s));
}

// Fit an uppercase label into `maxW`: shrink to a floor, then trim with an
// ellipsis, so a long plan name never runs into the date beside it.
function fitOverline(font, str, maxW, size, s) {
  const label = String(str || '').toUpperCase();
  let sz = size;
  let f = font(sz, 'semibold');
  let tr = overlineTracking(sz, s);
  while (trackedWidth(label, f, tr) > maxW && sz > 15) {
    sz -= 1; f = font(sz, 'semibold'); tr = overlineTracking(sz, s);
  }
  let out = label;
  if (trackedWidth(out, f, tr) > maxW) {
    while (out.length > 1 && trackedWidth(`${out}…`, f, tr) > maxW) out = out.slice(0, -1).trimEnd();
    out = `${out}…`;
  }
  return { label: out, font: f, tracking: tr };
}

// The label row at the top of a card: what the card is on the left (the plan
// name, "Personal record", a milestone's own label) and the date on the
// right. Either may be absent; a lone date takes the left.
function drawOverlineRow(cv, Skia, x, w, y, left, right, size, s, font) {
  const l = String(left || '').trim();
  const r = String(right || '').trim();
  if (!l && !r) return y;
  const baseline = y + Math.round(size * 0.8 * s);
  if (l && r) {
    const rf = fitOverline(font, r, w * 0.5, size, s);
    const rw = trackedWidth(rf.label, rf.font, rf.tracking);
    textTracked(cv, Skia, rf.label, x + w, baseline, rf.font, PALETTE.textMuted, 'right', rf.tracking);
    const lf = fitOverline(font, l, w - rw - Math.round(28 * s), size, s);
    textTracked(cv, Skia, lf.label, x, baseline, lf.font, PALETTE.textSecondary, 'left', lf.tracking);
  } else {
    const only = fitOverline(font, l || r, w, size, s);
    textTracked(cv, Skia, only.label, x, baseline, only.font, l ? PALETTE.textSecondary : PALETTE.textMuted, 'left', only.tracking);
  }
  return y + Math.round(size * 1.2 * s);
}

// The card's title in the app's display face. Capped at `maxLines` with the
// tail marked (audit M2).
function drawTitle(cv, Skia, x, w, y, str, size, maxLines, s, font) {
  const f = font(size, 'display');
  const lines = wrapTextCapped(f, str, w, maxLines);
  const lineH = Math.round(size * 1.08 * s);
  // A clear step under the label row, so the two never read as one block.
  let baseline = y + Math.round(size * 1.12 * s);
  lines.forEach((l, i) => {
    text(cv, Skia, l, x, baseline, f, PALETTE.text, 'left');
    if (i < lines.length - 1) baseline += lineH;
  });
  return baseline + Math.round(size * 0.28 * s);
}

// A number with a smaller unit after it on the same baseline ("12,450 kg",
// "52 min"), the way the app sets a numeral and its unit. `parts` after the
// unit (the PR card's "× 5") draw at their own ratio of `size`. A run marked
// `glued` carries its own leading separator (a no-break space, a thin space),
// so no extra gap is drawn before it.
function valueRunsWidth(font, runs, size, weight) {
  let w = 0;
  runs.forEach((r, i) => {
    if (!r.t) return;
    const f = font(Math.max(10, Math.round(size * r.ratio)), weight);
    if (i > 0 && !r.glued) w += measure(f, ' ');
    w += measure(f, r.t);
  });
  return w;
}

function drawValueRuns(cv, Skia, x, baseline, runs, size, weight, colorStr, font, align) {
  const total = valueRunsWidth(font, runs, size, weight);
  let cx = align === 'right' ? x - total : x;
  runs.forEach((r, i) => {
    if (!r.t) return;
    const f = font(Math.max(10, Math.round(size * r.ratio)), weight);
    if (i > 0 && !r.glued) cx += measure(f, ' ');
    text(cv, Skia, r.t, cx, baseline, f, colorStr, 'left');
    cx += measure(f, r.t);
  });
  return total;
}

// The hero: the card's one amber object, left-aligned, with its caption
// under it in the app's secondary text. It shrinks to fit the width.
function drawHero(cv, Skia, x, w, y, runs, caption, size, capSize, isSquare, s, font) {
  let sz = size;
  while (valueRunsWidth(font, runs, sz, 'displayHeavy') > w && sz > 48) sz -= 4;
  const heroFont = font(sz, 'displayHeavy');
  const baseline = y + Math.round(sz * 0.74 * s);
  drawValueRuns(cv, Skia, x, baseline, runs, sz, 'displayHeavy', PALETTE.accent, font);
  if (!caption) return baseline + Math.round(sz * 0.24 * s);
  const capFont = fitFont(null, caption, w, capSize, (px) => font(px, 'medium'), 14);
  const capBaseline = heroLabelBaseline(baseline, heroFont, isSquare, s) + Math.round(capSize * 0.5 * s);
  text(cv, Skia, caption, x, capBaseline, capFont, PALETTE.textSecondary, 'left');
  return capBaseline + Math.round(capSize * 0.3 * s);
}

// A hairline between sections, the way the app's cards divide their rows.
function drawRule(cv, Skia, x, w, y, s) {
  const t = Math.max(1, Math.round(1.5 * s));
  fillRect(cv, Skia, x, y, w, t, PALETTE.rule);
  return y + t;
}

// Up to four numbers in equal columns, each a value (with its unit) over a
// plain caption. No boxes, no icons: the columns and the hairlines around
// the row are the structure. A caption marked `wrap` takes a second line
// rather than shrinking out of step with its neighbours.
function drawStatRow(cv, Skia, x, w, y, stats, valSize, capSize, s, font) {
  const shown = (stats || []).filter((st) => st && st.value !== '' && st.value != null).slice(0, 4);
  if (!shown.length) return y;
  const colW = w / shown.length;
  const valBaseline = y + Math.round(valSize * 0.74 * s);
  const capBaseline = valBaseline + Math.round(valSize * 0.22 * s) + Math.round(capSize * 1.15 * s);
  let lastBaseline = capBaseline;
  shown.forEach((st, i) => {
    const cx = x + i * colW;
    const maxW = colW - Math.round(20 * s);
    const runs = [{ t: String(st.value), ratio: 1 }, { t: st.unit || '', ratio: 0.46 }];
    let sz = valSize;
    while (valueRunsWidth(font, runs, sz, 'display') > maxW && sz > 20) sz -= 2;
    drawValueRuns(cv, Skia, cx, valBaseline, runs, sz, 'display', PALETTE.text, font);
    if (st.wrap) {
      const f = font(capSize, 'regular');
      const label = String(st.label || '');
      // Two even lines, never one word left alone on the second.
      wrapTextCapped(f, label, measure(f, label) > maxW ? Math.min(maxW, measure(f, label) * 0.62) : maxW, 2).forEach((line, k) => {
        const b = capBaseline + Math.round(capSize * 1.2 * s) * k;
        text(cv, Skia, line, cx, b, f, PALETTE.textSecondary, 'left');
        lastBaseline = Math.max(lastBaseline, b);
      });
      return;
    }
    const capFont = fitFont(null, String(st.label || ''), maxW, capSize, (px) => font(px, 'regular'), 12);
    text(cv, Skia, String(st.label || ''), cx, capBaseline, capFont, PALETTE.textSecondary, 'left');
  });
  return lastBaseline + Math.round(capSize * 0.3 * s);
}

// One lift as a row, the way the app lists a set: the section label (and an
// optional amber marker on the right, e.g. "NEW PR"), then the exercise on
// the left and the set on the right. A name too long to sit beside the set
// takes its own line (two at most) with the set under it, so the name the
// athlete chose is never cut to fit.
// With `oneLine` (a list of records, whose rows must keep one height) a name
// still too long is ended with an ellipsis instead.
function drawLiftRow(cv, Skia, x, w, y, label, marker, name, value, ovSize, nameSize, valSize, s, font, oneLine = false) {
  let by = y;
  if (label) {
    const baseline = by + Math.round(ovSize * 0.8 * s);
    const f = font(ovSize, 'semibold');
    const tr = overlineTracking(ovSize, s);
    textTracked(cv, Skia, label, x, baseline, f, PALETTE.textSecondary, 'left', tr);
    if (marker) textTracked(cv, Skia, marker, x + w, baseline, f, PALETTE.accent, 'right', tr);
    by += Math.round(ovSize * 1.2 * s) + Math.round(ovSize * 0.45 * s);
  }
  const valFont = font(valSize, 'display');
  const nameFont = font(nameSize, 'semibold');
  const nameMax = w - measure(valFont, value) - Math.round(32 * s);
  // A longer name steps down, to four fifths of its size at most, to stay on
  // one line beside its weight (founder, 2026-09-27: "longer exercises don't
  // fit in"); only a name that still does not fit wraps.
  const minNamePx = Math.round(nameSize * 0.8);
  let lineFont = nameFont;
  for (let px = nameSize - 1; measure(lineFont, name) > nameMax && px >= minNamePx; px -= 1) {
    lineFont = font(px, 'semibold');
  }
  const line = oneLine && measure(lineFont, name) > nameMax ? withEllipsis(lineFont, name, nameMax) : name;
  if (measure(lineFont, line) <= nameMax) {
    const baseline = by + Math.round(valSize * 0.76 * s);
    text(cv, Skia, line, x, baseline, lineFont, PALETTE.text, 'left');
    text(cv, Skia, value, x + w, baseline, valFont, PALETTE.text, 'right');
    return baseline + Math.round(valSize * 0.26 * s);
  }
  const lines = wrapTextCapped(nameFont, name, w, 2);
  let baseline = by + Math.round(nameSize * 0.8 * s);
  lines.forEach((l, i) => {
    text(cv, Skia, l, x, baseline, nameFont, PALETTE.text, 'left');
    if (i < lines.length - 1) baseline += Math.round(nameSize * 1.2 * s);
  });
  baseline += Math.round(valSize * 1.12 * s);
  text(cv, Skia, value, x, baseline, valFont, PALETTE.text, 'left');
  return baseline + Math.round(valSize * 0.26 * s);
}

// A short paragraph in the app's secondary text (a milestone's caption, the
// weekly coach line).
function drawParagraph(cv, Skia, x, w, y, str, size, maxLines, s, font) {
  if (!str) return y;
  const f = font(size, 'regular');
  const lines = wrapTextCapped(f, String(str), w, maxLines);
  const lineH = Math.round(size * 1.4 * s);
  let baseline = y + Math.round(size * 0.9 * s);
  lines.forEach((l, i) => {
    text(cv, Skia, l, x, baseline, f, PALETTE.textSecondary, 'left');
    if (i < lines.length - 1) baseline += lineH;
  });
  return baseline + Math.round(size * 0.35 * s);
}

// Characters the loaded face has no glyph for (emoji, most symbols) are left
// out rather than drawn as empty boxes: a caption the athlete typed must
// never print tofu onto their image.
function drawableText(font, str) {
  return Array.from(String(str || '')).filter((ch) => {
    if (/\s/.test(ch)) return true;
    const ids = font.getGlyphIDs(ch);
    return !!(ids && ids.length && ids[0] !== 0);
  }).join('').replace(/\s+/g, ' ').trim();
}

// The athlete's optional quote or caption, under the title (founder,
// 2026-09-26: "Is there an elegant way to do bodybuilding short quotes that
// people can insert"). A quote with a named source is set in curly quotes
// with the name under it as a section label; the athlete's own words, or a
// line with no source, stand as a plain caption. Two lines at most, in the
// app's medium weight: the title stays the loudest thing in the head.
function drawQuote(cv, Skia, x, w, y, quote, size, ovSize, s, font) {
  if (!quote || !quote.text) return y;
  const f = font(size, 'medium');
  const body = drawableText(f, quote.text);
  if (!body) return y;
  const by = quote.by ? drawableText(font(ovSize, 'semibold'), quote.by) : '';
  const str = by ? `\u201C${body}\u201D` : body;
  const lines = wrapTextCapped(f, str, w, 2);
  const lineH = Math.round(size * 1.3 * s);
  let baseline = y + Math.round(size * 1.4 * s);
  lines.forEach((l, i) => {
    text(cv, Skia, l, x, baseline, f, PALETTE.text, 'left');
    if (i < lines.length - 1) baseline += lineH;
  });
  let end = baseline + Math.round(size * 0.3 * s);
  if (by) {
    const lf = fitOverline(font, by, w, ovSize, s);
    const lb = end + Math.round(ovSize * 1.5 * s);
    textTracked(cv, Skia, lf.label, x, lb, lf.font, PALETTE.textMuted, 'left', lf.tracking);
    end = lb + Math.round(ovSize * 0.3 * s);
  }
  return end;
}

// Optional highlights under the hero (founder, 2026-09-26: "Are there any
// stats that could be included, like x% more volume than last time,
// heaviest session in x weeks ... We don't want to force them on but
// optional"). Each is a line the app has already shown the athlete, handed
// over as text by the share screen only when the athlete switched it on;
// set in white under the hero's caption, the way the workout summary puts
// its comparison line under its hero. Two at most.
// A highlight never repeats the label of the number right above it: under a
// "Total lifted" hero, "Total lifted up 12% on the 4-week average" reads
// "Up 12% on the 4-week average"; under any other hero the line keeps the
// words that say what went up.
export function highlightUnderHero(line, heroLabel) {
  const prefix = heroLabel ? `${heroLabel} ` : '';
  if (!prefix || typeof line !== 'string' || !line.startsWith(prefix)) return line;
  const rest = line.slice(prefix.length);
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : line;
}

function drawHighlights(cv, Skia, x, w, y, lines, size, s, font) {
  const shown = (lines || []).filter((l) => typeof l === 'string' && l.trim()).slice(0, 2);
  if (!shown.length) return y;
  let baseline = y + Math.round(size * 0.95 * s);
  shown.forEach((l, i) => {
    const f = fitFont(null, l, w, size, (px) => font(px, 'semibold'), 14);
    text(cv, Skia, l, x, baseline, f, PALETTE.text, 'left');
    if (i < shown.length - 1) baseline += Math.round(size * 1.4 * s);
  });
  return baseline + Math.round(size * 0.3 * s);
}

// Type sizes per format. Over a photo the photo is the subject, so the text
// steps down and packs tighter, and more of the photo shows between the title
// at the top and the numbers at the bottom.
// The workout name and the hero number were stepped down on 2026-09-26
// (founder: "the weight lifted is too large aka as is the workout name. Make
// them a bit more fitting and elegant in size"): the name about a fifth, the
// hero about three tenths, so the hero is still the one amber number. The
// top lifts were stepped down about a sixth on 2026-09-27 (founder: "can we
// make the top lifts smaller text longer exercises don't fit in").
function cardSizes(fmt, photo) {
  const base = fmt === 'square'
    ? { overline: 22, title: 50, quote: 28, hero: 108, heroCap: 30, statVal: 52, statCap: 25, liftName: 29, liftVal: 32, gap: 30, headGap: 40 }
    : fmt === 'portrait'
      ? { overline: 24, title: 58, quote: 32, hero: 138, heroCap: 32, statVal: 60, statCap: 27, liftName: 32, liftVal: 36, gap: 38, headGap: 60 }
      : { overline: 26, title: 64, quote: 34, hero: 160, heroCap: 34, statVal: 64, statCap: 28, liftName: 34, liftVal: 39, gap: 44, headGap: 76 };
  if (!photo) {
    // A tall card with no photo has height to spare (founder: "We don't want
    // to encourage too much blank space"): the small print and the air
    // between sections take some of it, and layoutCard opens the sections out
    // over the rest. The title and the lifts keep the sizes the founder set.
    // The main number is larger here, where it has a whole screen to stand
    // on, and still well under the 230 he called too large (2026-09-26).
    // sweep-allow off-token-spacing: pixels on the 1080-wide exported canvas, not screen spacing
    return fmt === 'story'
      ? { ...base, overline: 29, hero: 200, heroCap: 40, statVal: 80, statCap: 33, gap: 52, headGap: 80 }
      : base;
  }
  return {
    ...base,
    title: Math.round(base.title * 0.86),
    hero: Math.round(base.hero * 0.6),
    statVal: Math.round(base.statVal * 0.85),
    liftName: Math.round(base.liftName * 0.9),
    liftVal: Math.round(base.liftVal * 0.9),
    gap: Math.round(base.gap * 0.62),
  };
}

// ── format + safe-zone layout ────────────────────────────────────────────

function bodyFormat(p) {
  if (p.aspect === 'portrait') return 'portrait';
  // Full screen is at least a story's height, so it takes the story's sizes.
  if (p.aspect === 'story' || p.aspect === 'full') return 'story';
  if (p.aspect === 'square') return 'square';
  return p.isSquare ? 'square' : 'story'; // legacy callers with no aspect param
}

/**
 * Lay a card out from its head (the label row and the title) and its body
 * (the numbers), with the footer under them and the outline round all three.
 *
 * Without a photo the head, body and footer sit together as one outlined
 * panel, centred and inside the band (frameBand), so no format ends on an empty band
 * above the footer (the dead zone the share-card audit measured on the
 * square). On a tall format that panel is the height between the parts of the
 * screen Instagram and Snapchat cover: the title at its top, the mark at its
 * foot, and the numbers opened out (`air`) and centred between them. With a photo the head stays at the top of the panel and the body
 * and footer at the bottom, so the middle of the photo stays clear for what
 * the athlete framed there; the scrim is then drawn from where the text
 * actually is. The hero numeral is the one flexible element: when the
 * content is tall it steps down until everything fits, and only then does
 * the title drop to one line. `fitsFull` says whether it fitted without the
 * title losing a line, which is what a further top lift must keep.
 */
const TALL_AIR_MAX = 2.2; // how far a tall card's sections open out
function layoutCard(W, H, s, p, drawHead, drawBody, wordmark) {
  const fmt = bodyFormat(p);
  const photo = hasPhoto();
  const pad = Math.round(W * 0.074);
  const inset = frameInset(pad);
  const tall = fmt === 'story' && !photo;
  const safe = frameBand(W, H, p.isSquare, pad);
  const band = tall ? {
    top: Math.max(safe.top, Math.round(H * STORY_TOP_SAFE_RATIO)),
    bottom: Math.min(safe.bottom, H - Math.round(H * STORY_SAFE_BOTTOM_RATIO)),
  } : safe;
  const z = cardSizes(fmt, photo);
  const gap = Math.round(z.headGap * s);
  // The footer's hairline sits one section gap under the body, like the
  // body's own hairlines.
  const footGap = Math.round(z.gap * s);
  const footBlock = footerBlockHeight(W, p.isSquare, s, wordmark);
  const available = band.bottom - band.top - inset * 2 - footGap - footBlock;
  // Over a photo, keep at least this much of it clear between head and body.
  const clear = photo ? Math.round(H * (fmt === 'story' ? 0.16 : 0.1)) : gap;
  const noop = makeNoopCanvas();
  let compact = false;
  let headH = drawHead(noop, 0, compact);
  let scale = 1;
  let bodyH = drawBody(noop, 0, scale);
  while (headH + clear + bodyH > available && scale > 0.62) {
    scale = Math.round((scale - 0.06) * 100) / 100;
    bodyH = drawBody(noop, 0, scale);
  }
  const fitsFull = headH + clear + bodyH <= available;
  if (!fitsFull) {
    compact = true;
    headH = drawHead(noop, 0, compact);
  }
  let air = 1;
  while (tall && fitsFull && air < TALL_AIR_MAX) {
    const next = Math.round((air + 0.1) * 10) / 10;
    const h = drawBody(noop, 0, scale, next);
    if (headH + gap + h > available) break;
    air = next;
    bodyH = h;
  }
  let top;
  let bodyY;
  let footerY;
  if (tall) {
    top = band.top;
    footerY = band.bottom - inset - footBlock;
    const from = top + inset + headH;
    // The numbers sit in the middle of what is left, never closer to the
    // title than its own gap.
    bodyY = Math.max(from + gap, from + Math.round((footerY - from - bodyH) / 2));
  } else if (photo) {
    top = band.top;
    footerY = band.bottom - inset - footBlock;
    bodyY = Math.max(top + inset + headH + gap, footerY - footGap - bodyH);
  } else {
    // Centred on the image itself, so the saved image looks balanced, and
    // kept inside the band.
    const panelH = inset * 2 + headH + gap + bodyH + footGap + footBlock;
    top = Math.max(band.top, Math.min(Math.round((H - panelH) / 2), band.bottom - panelH));
    bodyY = top + inset + headH + gap;
    footerY = bodyY + bodyH + footGap;
  }
  const x = pad - inset;
  return {
    pad,
    headY: top + inset,
    headH,
    bodyY,
    scale,
    air,
    compact,
    fitsFull,
    footerY,
    frame: { x, y: top, w: W - x * 2, h: footerY + footBlock + inset - top },
  };
}

// Draws the laid-out card and returns where its outline goes.
function composeCard(canvas, Skia, W, H, s, p, drawHead, drawBody, font, wordmark) {
  const L = layoutCard(W, H, s, p, drawHead, drawBody, wordmark);
  drawBackground(canvas, Skia, W, H, { headBottom: L.headY + L.headH, bodyTop: L.bodyY }, L.frame, s);
  drawHead(canvas, L.headY, L.compact);
  drawBody(canvas, L.bodyY, L.scale, L.air);
  drawFooter(canvas, Skia, W, H, L.pad, p.isSquare, s, font, wordmark, L.footerY);
  return L.frame;
}

// ── card layouts ─────────────────────────────────────────────────────────────

// Shared with the session sticker: ONE hero stat, chosen the same way on both
// the full card and the compact sticker so the two never disagree. Founder
// ruling 2026-08-23: prCount is the workout summary's detectedPRs length,
// which is bestPRPerExercise's output - one entry per LIFT, not one per
// record - so the label says what it counts. "Total lifted" is the workout
// summary's own label for the same number.
//
// `mainNumber` is the person's own choice on the share screen ('total',
// 'bests' or 'sets'): a lone "1" is a real fact but says nothing at the size
// a friend first sees it, so the screen opens on the total lifted and the new
// bests move to the row beneath. A choice this workout has no number for, or
// a caller that sends none, falls through the order the card has always used.
function sessionHeroInfo(p, unit) {
  const bests = p.prCount > 0 ? {
    kind: 'bests',
    value: String(p.prCount),
    unit: '',
    label: p.prCount === 1 ? 'Lift with a new best' : 'Lifts with a new best',
  } : null;
  const total = p.showVolume && (p.tonnage || 0) > 0 ? {
    kind: 'total', value: Math.round(p.tonnage).toLocaleString('en-GB'), unit: unitWord(unit), label: 'Total lifted',
  } : null;
  const sets = { kind: 'sets', value: String(p.workingSets || 0), unit: '', label: 'Working sets' };
  if (p.mainNumber === 'total' && total) return total;
  if (p.mainNumber === 'sets' && p.workingSets > 0) return sets;
  return bests || total || sets;
}

// The row of numbers under (or beside) the hero, never repeating it. Below
// one minute it says "Under 1 min", as the summary does (workoutMinutes in
// format.js), never "0 min"; with no recorded length the column is omitted.
function sessionStats(p, unit, heroKind) {
  const stats = [];
  if (heroKind !== 'sets') stats.push({ label: 'Sets', value: String(p.workingSets || 0) });
  const time = workoutMinutes(p.duration);
  if (time) stats.push({ label: 'Time', value: time.slice(0, -4), unit: 'min' });
  if (heroKind !== 'total' && p.showVolume && (p.tonnage || 0) > 0) {
    stats.push({ label: 'Total lifted', value: Math.round(p.tonnage).toLocaleString('en-GB'), unit: unitWord(unit) });
  }
  if (heroKind !== 'bests' && p.prCount > 0) {
    stats.push({ label: p.prCount === 1 ? 'Lift with a new best' : 'Lifts with a new best', value: String(p.prCount), wrap: true });
  }
  if (stats.length < 3 && p.exerciseCount > 0) stats.push({ label: 'Exercises', value: String(p.exerciseCount) });
  return stats.slice(0, 3);
}

// A lifted weight as the app writes it: "1,002.5 kg". The one weight producer
// of this file, which stays import-free, so it mirrors kg() in format.js: the
// figure grouped en-GB to two decimals, the unit after a no-break space. Every
// weight a card prints goes through it (the PR caption, the stickers, the set
// below); a test pins it to kg() and refuses a withUnit call anywhere else.
export function weightString(weight, unit) {
  const n = Number(weight);
  const fig = weight !== '' && weight != null && Number.isFinite(n)
    ? n.toLocaleString('en-GB', { maximumFractionDigits: 2 })
    : String(weight);
  return withUnit(fig, unit);
}

// The set as the app writes it: "90 kg × 8", or the weight alone when no reps
// were logged. Mirrors kgByReps() in format.js: weightString, then the ×
// between thin spaces (U+2009). A test pins the two together.
const TIMES = '\u2009\u00D7\u2009';
export function setString(weight, reps, unit) {
  const w = weightString(weight, unit);
  return reps ? `${w}${TIMES}${reps}` : w;
}

// The PR card's hero as drawn runs: the weight large, the unit small, the
// reps after the ×. Each separator belongs to the run after it (glued), so the
// runs joined end to end are exactly setString(weight, reps, unit), the string
// the app writes everywhere else; a test pins that. With the weight toggled
// off, the reps alone.
export function prHeroRuns(weight, reps, unit, showWeight) {
  if (!showWeight) return [{ t: String(reps || '-'), ratio: 1 }, { t: 'reps', ratio: 0.3 }];
  return setRuns(weightString(weight || '-', unit), reps);
}

// A weight weightString has already written, and its reps, as those runs.
function setRuns(written, reps) {
  const nb = written.indexOf(NBSP);
  const runs = [{ t: written.slice(0, nb), ratio: 1 }, { t: written.slice(nb), ratio: 0.3, glued: true }];
  if (reps) runs.push({ t: `${TIMES}${reps}`, ratio: 0.56, glued: true });
  return runs;
}

// The session card's parts: its head, and its body for any list of lifts.
function sessionParts(Skia, W, p, s, font) {
  const pad = Math.round(W * 0.074);
  const cw = W - pad * 2;
  const z = cardSizes(bodyFormat(p), hasPhoto());
  // The payload carries figures already converted for the reader, with their
  // unit label (kg|lb); never assumed (share-card audit R8/M5).
  const unit = p.units || 'kg';
  const hero = sessionHeroInfo(p, unit);

  const stats = sessionStats(p, unit, hero.kind);

  // The lifts the athlete chose on the share screen, in the screen's order
  // (none when they chose none). There is no exercise-name line any more:
  // founder order 2026-09-26, "I don't want exercise names list to be an
  // option or show at all as it does not fit in the share and looks stupid."
  const chosen = sessionLifts(p);

  const drawHead = (cv, y, compact) => {
    const by = drawOverlineRow(cv, Skia, pad, cw, y, p.showPlanName ? p.planName : '', p.showDate ? p.date : '', z.overline, s, font);
    const ty = drawTitle(cv, Skia, pad, cw, by, p.sessionName || 'Workout complete', z.title, compact ? 1 : 2, s, font);
    return drawQuote(cv, Skia, pad, cw, ty, p.quote, z.quote, z.overline, s, font);
  };
  // One label over the lifts: "TOP LIFT" for one, "TOP LIFTS" for more
  // (founder, 2026-09-26: "Top Lift if only one selected Top Lifts if they
  // select more than one").
  const bodyWith = (lifts) => (cv, y, scale, air = 1) => {
    const gap = Math.round(z.gap * air * s);
    let by = drawHero(cv, Skia, pad, cw, y, [{ t: hero.value, ratio: 1 }, { t: hero.unit, ratio: 0.3 }], hero.label, Math.round(z.hero * scale), z.heroCap, p.isSquare, s, font);
    if (p.highlights && p.highlights.length) by = drawHighlights(cv, Skia, pad, cw, by + Math.round(gap * 0.5), p.highlights.map((l) => highlightUnderHero(l, hero.label)), z.heroCap, s, font);
    by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
    by = drawStatRow(cv, Skia, pad, cw, by, stats, z.statVal, z.statCap, s, font);
    if (lifts.length) by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
    lifts.forEach((lift, i) => {
      const label = i > 0 ? '' : lifts.length > 1 ? 'TOP LIFTS' : 'TOP LIFT';
      by = drawLiftRow(cv, Skia, pad, cw, i > 0 ? by + Math.round(gap * 0.6) : by, label, '', lift.exerciseName || 'Lift', setString(lift.weight, lift.reps, unit), z.overline, z.liftName, z.liftVal, s, font);
    });
    return by;
  };
  return { chosen, drawHead, bodyWith };
}

// `liftCount`: how many of the chosen lifts to draw (sessionLiftCount).
function drawSession(canvas, Skia, W, H, p, s, font, wordmark, liftCount) {
  const { chosen, drawHead, bodyWith } = sessionParts(Skia, W, p, s, font);
  return composeCard(canvas, Skia, W, H, s, p, drawHead, bodyWith(chosen.slice(0, liftCount)), font, wordmark);
}

// How many of the chosen lifts the card has room for, decided at the 1080
// design width, so the preview and the saved image, drawn at different
// widths, always show the same lifts.
function sessionLiftCount(Skia, typefaces, wordmark, p) {
  const W = 1080;
  const H = cardHeight(W, p.isSquare, p.aspect, p.fullAspect);
  const font = makeFonts(Skia, typefaces, 1);
  const { chosen, drawHead, bodyWith } = sessionParts(Skia, W, p, 1, font);
  return liftsThatFit(W, H, 1, p, drawHead, bodyWith, chosen, wordmark);
}

// The session card's lifts: the list the share screen hands over, or, from a
// caller that still sends one set, that set alone.
function sessionLifts(p) {
  const list = Array.isArray(p.topLifts) ? p.topLifts : p.topSet ? [p.topSet] : [];
  return list.filter((l) => l && Number(l.weight) > 0);
}

// How many of the chosen lifts, in order, the card has room for (founder,
// 2026-09-26: "they can select more than one if they'd fit"). The first is
// always drawn, as the single top lift always was; each further one only
// while the whole card still fits without the title losing a line.
function liftsThatFit(W, H, s, p, drawHead, bodyWith, lifts, wordmark) {
  let n = Math.min(1, lifts.length);
  while (n < lifts.length && layoutCard(W, H, s, p, drawHead, bodyWith(lifts.slice(0, n + 1)), wordmark).fitsFull) n += 1;
  return n;
}

// ── the muscles trained ─────────────────────────────────────────────────────

// The app's own front and back figure (BodyDiagramHeatmap's paths, handed in
// as `p.figure` so this file stays import-free), the trained muscles in the
// card's one amber: full strength for the most trained, quieter for the rest.
// Drawn from (x, y) at `h` tall. `bare` (a sticker with nothing behind it)
// draws the body in the lettering's own tone, so it shows on any photo the
// words show on; so does a card over a photo.
const FIGURE_GAP = 22; // between the two views, in figure units
const FIGURE_SIDE = 24; // the empty margin each side of a view, trimmed off
function figureWidth(figure, h) {
  if (!figure || !(figure.height > 0)) return 0;
  return Math.round((((figure.width - FIGURE_SIDE * 2) * 2 + FIGURE_GAP) * h) / figure.height);
}
function drawFigure(cv, Skia, x, y, h, figure, muscles, bare = false) {
  if (!figure || !(figure.height > 0) || !Skia.Path || typeof Skia.Path.MakeFromSVGString !== 'function') return;
  const k = h / figure.height;
  const share = {};
  (muscles || []).forEach((m) => { share[m.key] = Math.min(1, Math.max(0, Number(m.share) || 0)); });
  const accent = PALETTE.accent === LIGHT_PALETTE.accent ? LIGHT_OUTLINE : PALETTE.accent;
  const body = paintFor(Skia, bare ? rgba(PALETTE.text, 0.3) : PALETTE.surface2, FILL);
  const quiet = paintFor(Skia, bare ? rgba(PALETTE.text, 0.26) : PALETTE.rule, FILL);
  [figure.front, figure.back].forEach((view, i) => {
    cv.save();
    try {
      cv.translate(x + (i * (figure.width - FIGURE_SIDE * 2 + FIGURE_GAP) - FIGURE_SIDE) * k, y);
      cv.scale(k, k);
      view.silhouette.forEach((d) => {
        const path = Skia.Path.MakeFromSVGString(d);
        if (path) cv.drawPath(path, body);
      });
      view.muscles.forEach(([key, d]) => {
        const path = Skia.Path.MakeFromSVGString(d);
        if (!path) return;
        cv.drawPath(path, share[key] > 0 ? paintFor(Skia, rgba(accent, 0.38 + 0.62 * share[key]), FILL) : quiet);
      });
    } finally { cv.restore(); }
  });
}

// The muscles as rows, most trained first: the name on the left, its sets on
// the right and, with `bars`, a thin line under both for its share of the
// most trained. The rows open out to fill `h`, growing by a third at most, and
// a list too short to fill it sits in the middle of it. Never more than
// LIST_ROWS_MAX; the rest are counted in a last quiet line.
const LIST_ROWS_MAX = 6;
function drawMuscleRows(cv, Skia, x, w, y, h, muscles, size, s, font, { bars = false, heading = '', headingSize = 0 } = {}) {
  const headH = heading ? Math.round(headingSize * 1.9 * s) : 0;
  const least = Math.round(size * (bars ? 1.6 : 1.4) * s);
  const slots = Math.max(1, Math.floor((h - headH) / least));
  const all = muscles.length;
  let n = Math.min(LIST_ROWS_MAX, all, slots);
  if (n < all && n > 1 && n + 1 > slots) n -= 1; // room for the count
  const lines = n + (n < all ? 1 : 0);
  const rowH = Math.min(Math.round((h - headH) / lines), Math.round(size * (bars ? 2.7 : 1.72) * s));
  const px = Math.max(size, Math.min(Math.round(size * 1.3), Math.round((rowH / s) * 0.5)));
  const used = headH + rowH * lines;
  let top = y + (bars ? Math.max(0, Math.round((h - used) / 2)) : 0);
  if (heading) {
    const f = fitOverline(font, heading, w, headingSize, s);
    textTracked(cv, Skia, f.label, x, top + Math.round(headingSize * 0.8 * s), f.font, PALETTE.textSecondary, 'left', f.tracking);
    top += headH;
  }
  const accent = PALETTE.accent === LIGHT_PALETTE.accent ? LIGHT_OUTLINE : PALETTE.accent;
  const barH = Math.max(1, Math.round(5 * s));
  muscles.slice(0, n).forEach((m, i) => {
    const baseline = top + rowH * i + Math.round(rowH * (bars ? 0.5 : 0.66));
    const vf = font(px, 'display');
    const v = String(m.sets);
    text(cv, Skia, v, x + w, baseline, vf, PALETTE.text, 'right');
    const nameMax = w - measure(vf, v) - Math.round(14 * s);
    const nf = fitFont(null, m.name, nameMax, px, (q) => font(q, 'medium'), 20);
    text(cv, Skia, wrapTextCapped(nf, m.name, nameMax, 1)[0], x, baseline, nf, PALETTE.text, 'left');
    if (bars) {
      const by = baseline + Math.round(px * 0.42 * s);
      const share = Math.min(1, Math.max(0.04, Number(m.share) || 0));
      fillRRect(cv, Skia, x, by, w, barH, barH / 2, PALETTE.rule);
      fillRRect(cv, Skia, x, by, Math.max(barH, Math.round(w * share)), barH, barH / 2, rgba(accent, 0.38 + 0.62 * share));
    }
  });
  if (n < all) {
    text(cv, Skia, `and ${all - n} more`, x, top + rowH * n + Math.round(rowH * (bars ? 0.5 : 0.66)), font(Math.round(size * 0.9), 'regular'), PALETTE.textSecondary, 'left');
  }
}

function drawMuscles(canvas, Skia, W, H, p, s, font, wordmark) {
  const fmt = bodyFormat(p);
  const photo = hasPhoto();
  const pad = Math.round(W * 0.074);
  const cw = W - pad * 2;
  const z = cardSizes(fmt, photo);
  const unit = p.units || 'kg';
  const muscles = (p.muscles || []).filter((m) => m && m.sets > 0);
  const stats = sessionStats(p, unit, null);
  const { drawHead } = sessionParts(Skia, W, p, s, font);
  const baseH = (fmt === 'square' ? 440 : fmt === 'portrait' ? 600 : 740) * (photo ? 0.58 : 1);
  const drawBody = (cv, y, scale, air = 1) => {
    const gap = Math.round(z.gap * air * s);
    const figH = Math.round(baseH * scale * s);
    const figW = figureWidth(p.figure, figH);
    drawFigure(cv, Skia, pad, y, figH, p.figure, muscles, photo);
    const colGap = Math.round(44 * s);
    const rx = pad + figW + colGap;
    const rw = cw - figW - colGap;
    drawMuscleRows(cv, Skia, rx, rw, y, figH, muscles, photo ? z.liftName - 4 : z.liftName, s, font, {
      bars: true, heading: 'Sets by muscle', headingSize: z.overline,
    });
    let by = y + figH;
    if (stats.length) {
      by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
      by = drawStatRow(cv, Skia, pad, cw, by, stats, z.statVal, z.statCap, s, font);
    }
    return by;
  };
  return composeCard(canvas, Skia, W, H, s, p, drawHead, drawBody, font, wordmark);
}

// ── every new best of the session ─────────────────────────────────────────────

function recordsParts(Skia, W, p, s, font) {
  const pad = Math.round(W * 0.074);
  const cw = W - pad * 2;
  const z = cardSizes(bodyFormat(p), hasPhoto());
  const unit = p.units || 'kg';
  const records = (p.records || []).filter((r) => r && r.exerciseName);
  const n = records.length;
  const { drawHead } = sessionParts(Skia, W, p, s, font);
  const bodyWith = (shown) => (cv, y, scale, air = 1) => {
    const gap = Math.round(z.gap * air * s);
    let by = drawHero(cv, Skia, pad, cw, y, [{ t: String(n), ratio: 1 }], n === 1 ? 'Lift with a new best' : 'Lifts with a new best', Math.round(z.hero * scale), z.heroCap, p.isSquare, s, font);
    by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
    records.slice(0, shown).forEach((r, i) => {
      const value = p.showPRWeight === false ? `${r.reps || '-'} reps` : setString(r.weight, r.reps, unit);
      by = drawLiftRow(cv, Skia, pad, cw, i > 0 ? by + Math.round(gap * 0.6) : by, '', '', r.exerciseName, value, z.overline, z.liftName, z.liftVal, s, font, true);
    });
    if (shown < n) by = drawParagraph(cv, Skia, pad, cw, by + Math.round(gap * 0.5), `and ${n - shown} more`, z.heroCap - 4, 1, s, font);
    return by;
  };
  return { records, drawHead, bodyWith };
}

// How many of the records the card has room for, decided at the 1080 design
// width like the top lifts, so the preview and the saved image always agree.
function recordCount(Skia, typefaces, wordmark, p) {
  const W = 1080;
  const H = cardHeight(W, p.isSquare, p.aspect, p.fullAspect);
  const { records, drawHead, bodyWith } = recordsParts(Skia, W, p, 1, makeFonts(Skia, typefaces, 1));
  let n = Math.min(LIST_ROWS_MAX, records.length);
  while (n > 1 && !layoutCard(W, H, 1, p, drawHead, bodyWith(n), wordmark).fitsFull) n -= 1;
  return n;
}

function drawRecords(canvas, Skia, W, H, p, s, font, wordmark, shown) {
  const { drawHead, bodyWith } = recordsParts(Skia, W, p, s, font);
  return composeCard(canvas, Skia, W, H, s, p, drawHead, bodyWith(shown), font, wordmark);
}

function drawPR(canvas, Skia, W, H, p, s, font, wordmark) {
  const pad = Math.round(W * 0.074);
  const cw = W - pad * 2;
  const z = cardSizes(bodyFormat(p), hasPhoto());
  const unit = p.units || 'kg';
  // The record as the lifting vernacular writes it: the weight large with a
  // small unit, then the reps. With the weight toggled off, the reps alone.
  const runs = prHeroRuns(p.weight, p.reps, unit, p.showPRWeight);
  const caption = p.showPrevBest && p.previousBest ? `Previous best: ${weightString(p.previousBest, unit)}` : '';

  const drawHead = (cv, y, compact) => {
    const by = drawOverlineRow(cv, Skia, pad, cw, y, 'Personal record', p.showDate ? p.date : '', z.overline, s, font);
    const ty = drawTitle(cv, Skia, pad, cw, by, p.exerciseName || 'Exercise', z.title, compact ? 1 : 2, s, font);
    return drawQuote(cv, Skia, pad, cw, ty, p.quote, z.quote, z.overline, s, font);
  };
  // The record is the whole card's reason to exist, so its numeral starts a
  // step above the other heroes.
  const drawBody = (cv, y, scale) => drawHero(cv, Skia, pad, cw, y, runs, caption, Math.round(z.hero * 1.12 * scale), z.heroCap, p.isSquare, s, font);
  return composeCard(canvas, Skia, W, H, s, p, drawHead, drawBody, font, wordmark);
}

function drawMilestone(canvas, Skia, W, H, p, s, font, wordmark) {
  const pad = Math.round(W * 0.074);
  const cw = W - pad * 2;
  const z = cardSizes(bodyFormat(p), hasPhoto());
  const heroValue = String(p.heroValue != null ? p.heroValue : '');
  const stats = (p.stats || []).slice(0, 3).map((st) => ({ label: String(st.label || ''), value: String(st.value != null ? st.value : '') }));

  const drawHead = (cv, y, compact) => {
    const by = drawOverlineRow(cv, Skia, pad, cw, y, p.eyebrow || '', p.showDate ? p.date : '', z.overline, s, font);
    const ty = drawTitle(cv, Skia, pad, cw, by, p.title || '', z.title, compact ? 1 : 2, s, font);
    return drawQuote(cv, Skia, pad, cw, ty, p.quote, z.quote, z.overline, s, font);
  };
  const drawBody = (cv, y, scale) => {
    const gap = Math.round(z.gap * s);
    let by = y;
    // An empty hero skips its band entirely rather than reserving a void
    // (audit H4).
    if (heroValue) {
      by = drawHero(cv, Skia, pad, cw, by, [{ t: heroValue, ratio: 1 }], p.heroUnit ? String(p.heroUnit) : '', Math.round(z.hero * scale), z.heroCap, p.isSquare, s, font);
    }
    if (p.caption) {
      if (heroValue) by += Math.round(gap * 0.6);
      by = drawParagraph(cv, Skia, pad, cw, by, p.caption, z.heroCap - 2, 2, s, font);
    }
    if (stats.length) {
      by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
      by = drawStatRow(cv, Skia, pad, cw, by, stats, z.statVal, z.statCap, s, font);
    }
    return by;
  };
  return composeCard(canvas, Skia, W, H, s, p, drawHead, drawBody, font, wordmark);
}

// Weekly Precision Coaching recap. Leads with the user's real goal achievement
// as the amber hero, then the best lift, the real stat wins and a coach line
// that names the numbers. ED-safety lives in the param builder (greatWeek.js):
// under calm mode / an ED flag the progress hero, the lift hero and all weight
// language are already stripped before they reach here, and the card only
// ever renders for a verified-safe, on-target week. DATA LAWS UNCHANGED by the
// 2026-09-26 restyle: only the drawing changed.
function drawWeeklyRecap(canvas, Skia, W, H, p, s, font, wordmark) {
  const pad = Math.round(W * 0.074);
  const cw = W - pad * 2;
  const z = cardSizes(bodyFormat(p), hasPhoto());
  const stats = (p.stats || []).slice(0, 4).map((st) => ({ label: String(st.label || ''), value: String(st.value != null ? st.value : '') }));
  const heroCaption = p.hero ? [p.hero.heading, p.hero.context].filter(Boolean).join(' · ') : '';
  const capitalised = heroCaption ? heroCaption.charAt(0).toUpperCase() + heroCaption.slice(1) : '';

  const drawHead = (cv, y) => {
    const by = drawOverlineRow(cv, Skia, pad, cw, y, p.weekLabel || '', p.showDate ? p.dateFormatted : '', z.overline, s, font);
    const ty = drawTitle(cv, Skia, pad, cw, by, p.tierLabel || 'Great Week', z.title, 1, s, font);
    return drawQuote(cv, Skia, pad, cw, ty, p.quote, z.quote, z.overline, s, font);
  };
  const drawBody = (cv, y, scale) => {
    const gap = Math.round(z.gap * s);
    let by = y;
    let drewAny = false;
    if (p.hero && p.hero.value) {
      by = drawHero(cv, Skia, pad, cw, by, [{ t: String(p.hero.value), ratio: 1 }], capitalised, Math.round(z.hero * 0.86 * scale), z.heroCap, p.isSquare, s, font);
      drewAny = true;
    }
    // Best-lift feature: the standout set, a competence win, never a ranking.
    if (p.bestLift && p.bestLift.weight) {
      const bl = p.bestLift;
      if (drewAny) by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
      by = drawLiftRow(cv, Skia, pad, cw, by, 'BEST LIFT', bl.isNewBest ? 'NEW PR' : '', bl.exerciseName || 'Best lift', setString(bl.weight, bl.reps, bl.units || 'kg'), z.overline, z.liftName, z.liftVal, s, font);
      drewAny = true;
    }
    if (stats.length) {
      if (drewAny) by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
      by = drawStatRow(cv, Skia, pad, cw, by, stats, z.statVal, z.statCap, s, font);
      drewAny = true;
    }
    // Coach line: names the real numbers, as a caption under the numbers.
    if (p.coachLine) {
      if (drewAny) by += gap;
      by = drawParagraph(cv, Skia, pad, cw, by, p.coachLine, z.heroCap - 4, 3, s, font);
    }
    return by;
  };
  return composeCard(canvas, Skia, W, H, s, p, drawHead, drawBody, font, wordmark);
}

// ── the week ──────────────────────────────────────────────────────────────────

// The weekly share (founder 24-25 Dec 2026): the workouts done as the hero, the sets, the lifts that moved (or the
// week's top lifts) and the muscles trained. Its facts come from weekShare.js weekCardData, which is given no body
// weight, food or check-in input, so there is none here to draw. With no photo the app's figure, its trained muscles lit,
// stands beside the hero; the most trained muscles are named in one line under the lifts.
const WEEK_LINE_MUSCLES = 4;
function weekStats(p) {
  const stats = [{ label: p.sets === 1 ? 'Working set' : 'Working sets', value: String(p.sets || 0) }];
  if (p.muscleCount > 0) stats.push({ label: p.muscleCount === 1 ? 'Muscle trained' : 'Muscles trained', value: String(p.muscleCount) });
  if (p.newBests > 0) stats.push({ label: p.newBests === 1 ? 'Lift that moved' : 'Lifts that moved', value: String(p.newBests), wrap: true });
  return stats;
}

function weekParts(Skia, W, p, s, font) {
  const pad = Math.round(W * 0.074);
  const cw = W - pad * 2;
  const z = cardSizes(bodyFormat(p), hasPhoto());
  const muscles = (p.muscles || []).filter((m) => m && m.sets > 0);
  const drawHead = (cv, y, compact) => {
    const by = drawOverlineRow(cv, Skia, pad, cw, y, p.showDate ? p.range : '', '', z.overline, s, font);
    const ty = drawTitle(cv, Skia, pad, cw, by, p.title || 'My week', z.title, compact ? 1 : 2, s, font);
    return drawQuote(cv, Skia, pad, cw, ty, p.quote, z.quote, z.overline, s, font);
  };
  const figure = hasPhoto() || !muscles.length ? null : p.figure;
  // The week has one section more than a workout, so a tall card starts closer set and opens out with what is left.
  const tight = bodyFormat(p) === 'story' && !hasPhoto() ? 0.62 : 1;
  const bodyWith = (lifts) => (cv, y, scale, air = 1) => {
    const gap = Math.round(z.gap * tight * air * s);
    const figH = Math.round(z.hero * 1.5 * scale * s);
    const figW = figure ? figureWidth(figure, figH) : 0;
    if (figure) drawFigure(cv, Skia, pad + cw - figW, y, figH, figure, muscles);
    let by = drawHero(cv, Skia, pad, cw - figW, y, [{ t: String(p.done || 0), ratio: 1 }], p.doneLabel || 'Workouts done', Math.round(z.hero * scale), z.heroCap, p.isSquare, s, font);
    if (figure) by = Math.max(by, y + figH);
    by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
    by = drawStatRow(cv, Skia, pad, cw, by, weekStats(p), z.statVal, z.statCap, s, font);
    if (lifts.length) by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
    const many = lifts.length > 1;
    const label = p.newBests > 0 ? (p.newBests > 1 ? 'LIFTS THAT MOVED' : 'LIFT THAT MOVED') : many ? 'TOP LIFTS' : 'TOP LIFT';
    lifts.forEach((lift, i) => {
      by = drawLiftRow(cv, Skia, pad, cw, i > 0 ? by + Math.round(gap * 0.6) : by, i > 0 ? '' : label, '', lift.exerciseName || 'Lift', setString(lift.weight, lift.reps, p.units || 'kg'), z.overline, z.liftName, z.liftVal, s, font);
    });
    if (!muscles.length) return by;
    by = drawRule(cv, Skia, pad, cw, by + gap, s) + gap;
    return drawParagraph(cv, Skia, pad, cw, by, `Most sets: ${muscles.slice(0, WEEK_LINE_MUSCLES).map((m) => `${m.name} ${m.sets}`).join(', ')}`, z.heroCap - 2, 2, s, font);
  };
  return { drawHead, bodyWith, lifts: sessionLifts(p) };
}

// As many of the lifts as the format has room for, decided at the 1080 design width as sessionLiftCount is, so the
// preview and the saved image agree.
function weekLiftCount(Skia, typefaces, wordmark, p) {
  const W = 1080;
  const H = cardHeight(W, p.isSquare, p.aspect, p.fullAspect);
  const { drawHead, bodyWith, lifts } = weekParts(Skia, W, p, 1, makeFonts(Skia, typefaces, 1));
  return liftsThatFit(W, H, 1, p, drawHead, bodyWith, lifts, wordmark);
}

function drawWeek(canvas, Skia, W, H, p, s, font, wordmark, liftCount) {
  const { drawHead, bodyWith, lifts } = weekParts(Skia, W, p, s, font);
  return composeCard(canvas, Skia, W, H, s, p, drawHead, bodyWith(lifts.slice(0, liftCount)), font, wordmark);
}

// ── before/after progress card (progress-photos §3.8; S1/S2) ──────────────────
//
// The cells clip with CLIP_INTERSECT (defined with drawBackground above).

// Draw an SkImage COVER-cropped (object-fit: cover) into a rounded cell rect,
// clipped so the crop never bleeds past the cell corners. Like drawImageCover
// but targeting an arbitrary x/y/w/h with a corner radius. A missing or
// undecodable image leaves a neutral surface fill (no black hole, never throws);
// the sheet still validates BOTH images up-front and calm-aborts (S2 guard 1).
function drawPhotoCell(canvas, Skia, img, x, y, w, h, r) {
  fillRRect(canvas, Skia, x, y, w, h, r, PALETTE.surface);
  if (!(img && img.width && img.width() && img.height && img.height())) return;
  const iw = img.width(); const ih = img.height();
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale; const dh = ih * scale;
  const dx = x + (w - dw) / 2; const dy = y + (h - dh) / 2;
  canvas.save();
  canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), CLIP_INTERSECT, true);
  const p = Skia.Paint(); p.setAntiAlias(true);
  // Two source photos of any aspect resolve to the SAME dst cell here, so the
  // pair is always identical cells regardless of source dimensions (S2 guard 2).
  canvas.drawImageRect(img, Skia.XYWHRect(0, 0, iw, ih), Skia.XYWHRect(dx, dy, dw, dh), p);
  canvas.restore();
}

// The per-photo caption plate: a bottom scrim bar carrying "date · weight",
// sitting ON its own photo cell so which weight belongs to which shot is never
// ambiguous. Weight is optional — suppressed/toggled-off callers pass '' and
// only the date shows. Clipped to the cell so the plate shares its rounded
// bottom corners rather than overhanging them. Campaign 30 strengthened the
// scrim (0.62 -> 0.7); the 2026-09-26 restyle drops its amber top edge (one
// amber object per card, and on this card that is nothing).
function drawCellCaption(canvas, Skia, x, y, w, h, r, cell, s, font) {
  const line = [cell && cell.date, cell && cell.scanRange, cell && cell.weight].filter(Boolean).join('  ·  ');
  if (!line) return;
  const plateH = Math.round(Math.min(Math.max(h * 0.16, 64 * s), h * 0.24));
  const py = y + h - plateH;
  canvas.save();
  canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), CLIP_INTERSECT, true);
  fillRect(canvas, Skia, x, py, w, plateH, rgba(PALETTE.bg0, 0.7));
  canvas.restore();
  const f = fitFont(null, line, w - Math.round(36 * s), 22, (px) => font(px, 'medium'), 12);
  text(canvas, Skia, line, x + w / 2, py + plateH * 0.62, f, PALETTE.text, 'center');
}

// The centred elapsed time: the quiet headline that belongs to the PAIR, not
// either photo, set as a section label (the 2026-09-26 restyle retired the
// amber pill it used to sit in). Time stated neutrally, never
// "transformation", never an arrow.
function drawElapsedLabel(canvas, Skia, W, y, label, s, font) {
  if (!label) return y;
  const size = 24;
  const f = font(size, 'semibold');
  const tr = overlineTracking(size, s);
  textTracked(canvas, Skia, String(label).toUpperCase(), W / 2, y + Math.round(size * 0.8 * s), f, PALETTE.textSecondary, 'center', tr);
  return y + Math.round(size * 1.2 * s) + Math.round(28 * s);
}

// Before/after progress card — TWO dated progress photos composited into ONE
// image: older-left / newer-right as identical cover-cropped cells (square /
// portrait), or older-top / newer-bottom stacked (story), each with its own
// date·weight caption plate, a centred elapsed-time label and the shared
// wordmark footer.
//
// WEIGHT-ON-CARD is a FOUNDER-APPROVED override of the locked "share cards never
// include name/bodyweight/measurements/private notes" rule (progress-photos
// DECISIONS #2, 2026-07-03). It is bounded, not a general loosening:
//   - the whole card is WITHHELD under calm mode OR an open ED-pattern flag —
//     BeforeAfterShareSheet gates on usePhotoSuppression, fail-closed, BEFORE
//     compose/encode/share, so a suppressed user never reaches this renderer;
//   - weight is a user toggle (default on); dropping it leaves photos+dates+
//     elapsed only;
//   - name, measurements and private notes stay banned — bodyweight only, here
//     only. The integrator records the decision and updates the locked-rule note
//     + the screen's privacy line.
function drawBeforeAfter(canvas, Skia, W, H, p, s, font, wordmark, photos) {
  const pad = Math.round(W * 0.074);
  drawBackground(canvas, Skia, W, H, null, bandFrame(W, H, p.isSquare, pad), s);

  const before = p.before || {};
  const after = p.after || {};
  const beforeImg = photos && photos.before;
  const afterImg = photos && photos.after;
  const r = Math.round(16 * s);
  const gap = Math.round(14 * s);

  // This card fills the outlined band (frameBand): on a story, clear of the
  // platform-chrome safe zones. The cells end above the footer, whose place
  // they take from the same band: the footer once lifted clear of the story
  // chrome while the cells did not, so the wordmark and URL painted straight
  // over the lower photo and its caption (share-card audit R10/M7).
  const frame = bandFrame(W, H, p.isSquare, pad);
  const inset = frameInset(pad);
  let y = frame.y + inset;
  y = drawElapsedLabel(canvas, Skia, W, y, p.elapsedLabel, s, font);
  y += Math.round(8 * s);

  const footerY = frame.y + frame.h - inset - footerBlockHeight(W, p.isSquare, s, wordmark);
  const cellsTop = y;
  const cellsBottom = footerY - Math.round(24 * s);
  const cellsH = Math.max(1, cellsBottom - cellsTop);

  if (p.aspect === 'story' || p.aspect === 'full') {
    // Stacked: older on top, newer below (two portraits each get a landscape-ish
    // cell in the tall 9:16 frame — side-by-side would slice each to a sliver).
    const cellW = W - pad * 2;
    const cellH = Math.floor((cellsH - gap) / 2);
    drawPhotoCell(canvas, Skia, beforeImg, pad, cellsTop, cellW, cellH, r);
    drawCellCaption(canvas, Skia, pad, cellsTop, cellW, cellH, r, before, s, font);
    const y2 = cellsTop + cellH + gap;
    drawPhotoCell(canvas, Skia, afterImg, pad, y2, cellW, cellH, r);
    drawCellCaption(canvas, Skia, pad, y2, cellW, cellH, r, after, s, font);
  } else {
    // Side-by-side: older-left / newer-right, identical cells, hairline gutter.
    const cellW = Math.floor((W - pad * 2 - gap) / 2);
    const cellH = cellsH;
    drawPhotoCell(canvas, Skia, beforeImg, pad, cellsTop, cellW, cellH, r);
    drawCellCaption(canvas, Skia, pad, cellsTop, cellW, cellH, r, before, s, font);
    const x2 = pad + cellW + gap;
    drawPhotoCell(canvas, Skia, afterImg, x2, cellsTop, cellW, cellH, r);
    drawCellCaption(canvas, Skia, x2, cellsTop, cellW, cellH, r, after, s, font);
  }

  drawFooter(canvas, Skia, W, H, pad, p.isSquare, s, font, wordmark, footerY);
  return frame;
}


/**
 * The card pixel height for a given width + format.
 *
 * The back-compatible two-arg form (isSquare boolean) drives every existing
 * card type unchanged. The optional third `aspect` is used by every card type
 * that wants the ('square'|'portrait'|'story') preset: 'square' 1:1, 'portrait'
 * 4:5 (the IG-feed ratio, "Feed" on the screen) and 'story' 9:16. 'full'
 * (D229 addendum 6, level-up 2) is the phone's own aspect: width times the
 * fourth argument, `fullAspect` (the window's height over its width),
 * clamped to FULL_ASPECT_MIN..FULL_ASPECT_MAX. When `aspect` is omitted the
 * legacy isSquare behaviour is preserved exactly.
 */
export function cardHeight(width, isSquare, aspect, fullAspect) {
  if (aspect === 'square') return width;
  if (aspect === 'portrait') return Math.round((width * 5) / 4);
  if (aspect === 'story') return Math.round((width * 16) / 9);
  if (aspect === 'full') return Math.round(width * clampFullAspect(fullAspect));
  return isSquare ? width : Math.round((width * 16) / 9);
}

// A tall format: story or full screen (everything else lays out square-like).
function isTallAspect(aspect) {
  return aspect === 'story' || aspect === 'full';
}

// Full screen's own safe band, from the params (null on every other
// format). The layout reads it through SAFE_BAND, set per render.
function safeBandFor(params) {
  return params.aspect === 'full'
    ? { top: clampSafeRatio(params.safeTopRatio), bottom: clampSafeRatio(params.safeBottomRatio) }
    : null;
}

/**
 * Draw the whole card onto an SkCanvas. ONE renderer for preview + export.
 * @param canvas    SkCanvas (from an offscreen Surface or an on-screen Canvas)
 * @param deps.Skia the react-native-skia Skia API (or JsiSkApi(CanvasKit) in Node)
 * @param deps.width pixel width (export 1080, preview smaller)
 * @param deps.params buildParams() output (cardType, isSquare, toggles, data,
 *   plus the optional photoLook/photoLookStrength and theme)
 * @param deps.typefaces { regular, bold } SkTypeface, plus optionally
 *   { medium, semibold, display, displayHeavy } (the app's Inter faces)
 * @param deps.wordmark SkImage logo, or null
 * @param deps.wordmarkDark SkImage dark-lettered logo for a light card with
 *   no photo, or null (falls back to deps.wordmark)
 * @param deps.bgPhoto SkImage for the card background, or null
 * @param deps.photoCrop the athlete's framing of bgPhoto ({ zoom, cx, cy },
 *   see photoCoverRect), or null for the centre crop
 * @param deps.omitPhoto true to draw everything EXCEPT the photo itself (the
 *   scrim and the text over a transparent inside, and the theme's ground
 *   and gradient, opaque, outside the outline): the screen's positioning
 *   view, and the video overlay, lay this over the photo or clip, which can
 *   then only be seen inside the outline
 * @param deps.photos { before, after } SkImages for the beforeAfter card, or null
 * @param deps.toneOverride a tone ({ r, g, b, luminance, topLuminance }) to
 *   draw the scrim from instead of sampling bgPhoto: a video's brightest
 *   sampled frame (shareVideo/clipTone.js, D229 addendum 4)
 *
 * params (beyond the card's data): aspect 'story' | 'full' | 'portrait' |
 * 'square', with fullAspect and safeTopRatio/safeBottomRatio for 'full'.
 */
export function drawShareCard(canvas, {
  Skia, width, params, typefaces, wordmark, wordmarkDark = null, bgPhoto = null, photoCrop = null, omitPhoto = false, photos = null,
  toneOverride = null,
}) {
  BG = bgPhoto || null; // optional photo background (all card types)
  BG_CROP = photoCrop || null;
  OMIT_PHOTO = !!omitPhoto;
  SAFE_BAND = safeBandFor(params);
  TONE_OVERRIDE = toneOverride || null;
  // The photo look and its strength (photoLooks.js): 'none'/undefined draws
  // exactly as before.
  PHOTO_LOOK = params.photoLook || 'none';
  PHOTO_LOOK_STRENGTH = clampStrength(params.photoLookStrength);
  // The share theme and its dark-lettered wordmark. The text palette depends
  // on BG (just set above) via hasPhoto(), so it is chosen once hasPhoto()
  // is known: light theme with NO photo draws LIGHT_PALETTE; every other
  // combination draws DARK_PALETTE (over a photo the text stays light on
  // the dark scrim).
  THEME = params.theme === 'light' ? 'light' : 'dark';
  WORDMARK_DARK = wordmarkDark || null;
  PALETTE = (THEME === 'light' && !hasPhoto()) ? LIGHT_PALETTE : DARK_PALETTE;
  // Over a photo the quiet lines take the ink at a high alpha: the muted tone
  // was chosen for the app's own dark ground, not for a scrimmed picture.
  if (hasPhoto()) PALETTE = { ...PALETTE, textSecondary: rgba(PALETTE.text, 0.86), textMuted: rgba(PALETTE.text, 0.86) };
  // Every card type drives its own aspect presets ('square' | 'portrait' |
  // 'story' | 'full') via params.aspect (ELITE-SHARE-SPEC pillar 3/#4);
  // callers that pass no aspect keep the legacy isSquare boolean untouched.
  // Full screen lays out as a tall card, like a story.
  const aspect = params.aspect || null;
  const isSquare = aspect ? !isTallAspect(aspect) : !!params.isSquare;
  const W = width;
  const H = cardHeight(width, isSquare, aspect, params.fullAspect);
  const s = W / 1080;
  const font = makeFonts(Skia, typefaces, s);
  const p = { ...params, isSquare, aspect };
  // A CARD ALWAYS COMES OUT (founder device failure 2026-08-18: "this still
  // does not render"). If any composition throws on a Skia build the harness
  // cannot reproduce, the canvas still carries a legible dark card with the
  // moment's own headline rather than the caller getting null and the whole
  // screen dead-ending on "Couldn't build the preview". The failure is
  // reported through onDrawError so the screen still LOGS the cause.
  let frame = null;
  try {
    if (params.cardType === 'pr') frame = drawPR(canvas, Skia, W, H, p, s, font, wordmark);
    else if (params.cardType === 'milestone') frame = drawMilestone(canvas, Skia, W, H, p, s, font, wordmark);
    else if (params.cardType === 'weekly') frame = drawWeeklyRecap(canvas, Skia, W, H, p, s, font, wordmark);
    else if (params.cardType === 'week') frame = drawWeek(canvas, Skia, W, H, p, s, font, wordmark, weekLiftCount(Skia, typefaces, wordmark, p));
    else if (params.cardType === 'muscles') frame = drawMuscles(canvas, Skia, W, H, p, s, font, wordmark);
    else if (params.cardType === 'records') frame = drawRecords(canvas, Skia, W, H, p, s, font, wordmark, recordCount(Skia, typefaces, wordmark, p));
    else if (params.cardType === 'beforeAfter') frame = drawBeforeAfter(canvas, Skia, W, H, p, s, font, wordmark, photos);
    else frame = drawSession(canvas, Skia, W, H, p, s, font, wordmark, sessionLiftCount(Skia, typefaces, wordmark, p));
  } catch (e) {
    frame = null;
    drawMinimalFallbackCard(canvas, Skia, W, H, p, s, font, wordmark);
    if (typeof params.onDrawError === 'function') {
      try { params.onDrawError(e); } catch (_) { /* reporting is best-effort */ }
    }
  }
  // Drawn last, so it sits over a photo too, on every card type and the
  // floor card alike.
  try {
    drawOutline(canvas, Skia, frame || bandFrame(W, H, isSquare, Math.round(W * 0.074)), s);
  } catch (_e) { /* the outline is best-effort; the card is already drawn */ }
  return { width: W, height: H };
}

/**
 * How many of `lifts`, in order, the session card has room for, with
 * everything else in `params` (format, photo, quote, highlights) as it will
 * be drawn. The share screen offers only lifts that fit; the card draws
 * exactly this many.
 */
export function sessionLiftsThatFit({
  Skia, params, typefaces, wordmark = null, bgPhoto = null, lifts = [],
}) {
  const saved = [BG, BG_CROP, OMIT_PHOTO, SAFE_BAND];
  BG = bgPhoto || null;
  try {
    // Full screen's band changes the room the lifts have, so they are laid
    // out exactly as the card will draw them.
    SAFE_BAND = safeBandFor(params);
    const aspect = params.aspect || null;
    const isSquare = aspect ? !isTallAspect(aspect) : !!params.isSquare;
    return sessionLiftCount(Skia, typefaces, wordmark, { ...params, isSquare, aspect, topLifts: lifts, topSet: null });
  } finally {
    [BG, BG_CROP, OMIT_PHOTO, SAFE_BAND] = saved;
  }
}

/**
 * The floor card: plain fill, the moment's headline, one hero value, the
 * quiet mark. Uses ONLY the primitives that have shipped since the first
 * renderer (fillRect + drawText + the wordmark image) - no gradients, no
 * offscreen surfaces - so it stands on any Skia build the app can boot with.
 * Never the intended design; strictly better than no card.
 */
function drawMinimalFallbackCard(canvas, Skia, W, H, p, s, font, wordmark) {
  try {
    fillRect(canvas, Skia, 0, 0, W, H, PALETTE.bg0);
    const pad = Math.round(W * 0.08);
    const title = p.cardType === 'pr' ? 'Personal record'
      : p.cardType === 'weekly' ? (p.tierLabel || 'Your week')
        : p.cardType === 'milestone' ? (p.title || 'Milestone')
          : (p.sessionName || 'Workout complete');
    const hero = p.cardType === 'pr'
      ? setString(p.weight ?? '', p.reps, p.units || 'kg')
      : p.cardType === 'milestone' ? String(p.heroValue ?? '')
        : p.cardType === 'weekly' ? String(p.hero?.value ?? '')
          : String(p.workingSets ? `${p.workingSets} ${plural(p.workingSets, 'set')}` : '');
    const titleFont = fitFont(null, title, W - pad * 2, 64, (px) => font(px), 22);
    text(canvas, Skia, title, pad, Math.round(H * 0.42), titleFont, PALETTE.text, 'left');
    if (hero) {
      const heroFont = fitFont(null, hero, W - pad * 2, 96, (px) => font(px), 28);
      text(canvas, Skia, hero, pad, Math.round(H * 0.42) + Math.round(110 * s), heroFont, PALETTE.accent, 'left');
    }
    // The footer takes the card's own geometry, at the foot of the band the
    // outline goes round (drawShareCard draws it). This call used to pass
    // its arguments in the wrong order, which threw inside this try and left
    // the floor card with no mark at all.
    const bandPad = Math.round(W * 0.074);
    const frame = bandFrame(W, H, p.isSquare, bandPad);
    drawFooter(canvas, Skia, W, H, pad, p.isSquare, s, font, wordmark, frame.y + frame.h - frameInset(bandPad) - footerBlockHeight(W, p.isSquare, s, wordmark));
  } catch (_e) { /* even the floor is best-effort; a dark card is acceptable */ }
}

// ── sticker export (ELITE-SHARE-SPEC pillar 3, Strava Sticker Stats) ──────
//
// A transparent-background PNG meant to be pasted onto the person's OWN story
// or photo rather than shared as a full card. params.stickerStyle picks how it
// sits there: 'light' (light lettering, nothing behind it, for a dark photo),
// 'dark' (dark lettering, for a bright one) or 'panel' (the app's dark card
// surface behind it, for a busy one). A caller that sends none gets the panel,
// which is what the sticker always was. Its choice of colours is its own: the
// card's light/dark theme never touches it.
//
// SUPPRESSION LAW: a sticker has NO data path of its own. `stickerContentFor`
// reads ONLY fields already present on the caller's `params` object -- the
// exact same object the full card draws from. Whatever calm mode / an open
// ED-pattern flag already strips upstream (greatWeek.js et al -- "the
// progress hero, the lift hero and all weight language are already stripped
// before they reach here") is equally absent here: there is no alternate
// derivation that could reconstruct suppressed content, so suppression
// carries over automatically, fail closed, exactly like the Strava-precedent
// rule the spec names. beforeAfter deliberately omits bodyweight from its
// sticker even though the full card may show it (progress-photos DECISIONS
// #2): that founder-approved exception named one specific card, and this file
// lane doesn't extend a privacy-sensitive exception onto a brand-new export
// surface on its own authority.

function stickerContentFor(cardType, p) {
  const unit = p.units || 'kg';
  if (cardType === 'pr') {
    return {
      title: p.exerciseName || '',
      label: 'Personal record',
      runs: p.showPRWeight === false ? prHeroRuns('', p.reps, unit, false) : setRuns(weightString(p.weight || '-', p.units || 'kg'), p.reps),
      note: p.showPrevBest && p.previousBest ? `Previous best: ${weightString(p.previousBest, unit)}` : '',
    };
  }
  if (cardType === 'milestone') {
    if (p.heroValue) return { title: p.title || '', label: p.heroUnit || p.eyebrow || 'Milestone', runs: [{ t: String(p.heroValue), ratio: 1 }] };
    if (p.title) return { title: '', label: p.eyebrow || 'Milestone', runs: [{ t: String(p.title), ratio: 1 }], plain: true };
    return null;
  }
  if (cardType === 'weekly') {
    if (p.hero && p.hero.value) {
      const label = [p.hero.heading, p.hero.context].filter(Boolean).join(' · ') || 'This week';
      return { title: p.tierLabel || '', label, runs: [{ t: String(p.hero.value), ratio: 1 }] };
    }
    if (p.bestLift && p.bestLift.weight) {
      const bl = p.bestLift;
      return { title: bl.exerciseName || '', label: 'Best lift', runs: [{ t: weightString(bl.weight, bl.units || 'kg'), ratio: 1 }] };
    }
    const stats = p.stats || [];
    if (stats.length && stats[0].value) {
      return { title: p.tierLabel || '', label: String(stats[0].label || ''), runs: [{ t: String(stats[0].value), ratio: 1 }] };
    }
    return null;
  }
  if (cardType === 'week') {
    return p.done > 0 ? { title: p.title || 'My week', label: p.doneLabel || 'Workouts done', runs: [{ t: String(p.done), ratio: 1 }], stats: weekStats(p) } : null;
  }
  if (cardType === 'beforeAfter') {
    if (!p.elapsedLabel) return null;
    return { title: '', label: 'Progress', runs: [{ t: String(p.elapsedLabel), ratio: 1 }] };
  }
  if (cardType === 'muscles') {
    const muscles = (p.muscles || []).filter((m) => m && m.sets > 0);
    return muscles.length ? { title: p.sessionName || '', muscles } : null;
  }
  // session, records (and any unrecognised type, matching drawShareCard's own
  // default). The records sticker leads with the new bests.
  const hero = sessionHeroInfo(cardType === 'records' ? { ...p, mainNumber: 'bests' } : p, unit);
  if (!hero.value || hero.value === '0') return null;
  return {
    title: p.sessionName || '', label: hero.label, runs: [{ t: hero.value, ratio: 1 }, { t: hero.unit, ratio: 0.34 }],
    stats: sessionStats(p, unit, hero.kind),
  };
}

// The sticker's one quiet signature line: the mark, and the address beside it.
// Returns the line's top.
function drawStickerMark(canvas, Skia, x, bottom, width, s, font, mark) {
  const markW = width * STICKER_MARK_WIDTH_RATIO;
  const hasMark = !!(mark && mark.width && mark.height && mark.width() && mark.height());
  const markH = hasMark ? Math.round(markW / (mark.width() / mark.height())) : Math.round(18 * s);
  const urlFont = font(18, 'regular');
  if (hasMark) {
    const p = Skia.Paint(); p.setAntiAlias(true);
    canvas.drawImageRect(
      mark,
      Skia.XYWHRect(0, 0, mark.width(), mark.height()),
      Skia.XYWHRect(x, bottom - markH, markW, markH),
      p,
    );
  }
  text(canvas, Skia, 'volyume.app', x + (hasMark ? markW + Math.round(14 * s) : 0), bottom - markH / 2 + urlFont.getSize() * 0.34, urlFont, PALETTE.textMuted, 'left');
  return bottom - markH;
}

/** The sticker's pixel height for a given width (fixed compact ratio). */
export function stickerHeight(width) {
  return Math.round(width * 0.56);
}

/**
 * Draw a transparent-background stat sticker. ONE call per export, same
 * pattern as drawShareCard: pass an offscreen Surface's canvas, then encode.
 * @param canvas SkCanvas from an offscreen Surface (must start transparent)
 * @param deps.Skia the react-native-skia Skia API (or JsiSkApi(CanvasKit) in Node)
 * @param deps.width pixel width
 * @param deps.params the SAME params object the full card for this cardType
 *   would receive (buildParams output) -- already gated upstream
 * @param deps.typefaces { regular, bold } SkTypeface (plus the optional Inter faces)
 * @param deps.wordmark SkImage logo, or null
 * @param deps.wordmarkDark SkImage dark-lettered logo for the dark lettering,
 *   or null (falls back to deps.wordmark)
 */
export function drawSticker(canvas, {
  Skia, width, params, typefaces, wordmark, wordmarkDark = null,
}) {
  const s = width / 700;
  const H = stickerHeight(width);
  const font = makeFonts(Skia, typefaces, s);
  const style = params.stickerStyle === 'light' || params.stickerStyle === 'dark' ? params.stickerStyle : 'panel';
  const panel = style === 'panel';
  // With nothing behind it the lettering runs to the picture's edge, so the
  // person places the words themselves, not a margin round them.
  const pad = Math.round(width * (panel ? 0.055 : 0.02));
  const savedPalette = PALETTE;
  PALETTE = style === 'dark' ? LIGHT_PALETTE : DARK_PALETTE;
  // Straight on a photo there is no ground to promise the muted tone its
  // contrast, so the small print takes the full lettering colour.
  if (!panel) PALETTE = { ...PALETTE, textSecondary: PALETTE.text, textMuted: PALETTE.text };
  try {
    // No drawBackground call: an untouched offscreen Surface starts fully
    // transparent on both the device and CanvasKit-in-Node runtimes.
    if (panel) {
      const r = Math.round(28 * s);
      fillRRect(canvas, Skia, 0, 0, width, H, r, rgba(DARK_PALETTE.bg0, 0.84));
      strokeRRect(canvas, Skia, 0, 0, width, H, r, DARK_PALETTE.rule, Math.max(1, 1.5 * s));
    }
    const w = width - pad * 2;
    const content = stickerContentFor(params.cardType, params);
    const markTop = drawStickerMark(canvas, Skia, pad, H - pad, width, s, font, style === 'dark' && wordmarkDark ? wordmarkDark : wordmark);
    if (!content) return { width, height: H };
    const room = markTop - pad;

    if (content.muscles) {
      const figH = H - pad * 2;
      const figW = figureWidth(params.figure, figH);
      drawFigure(canvas, Skia, width - pad - figW, pad, figH, params.figure, content.muscles, !panel);
      const cw = w - figW - Math.round(36 * s);
      const tf = font(28, 'display');
      const lines = wrapTextCapped(tf, content.title, cw, 2);
      lines.forEach((l, i) => text(canvas, Skia, l, pad, pad + Math.round((24 + i * 32) * s), tf, PALETTE.text, 'left'));
      const top = pad + Math.round((lines.length * 32 + 8) * s);
      drawMuscleRows(canvas, Skia, pad, cw, top, markTop - Math.round(16 * s) - top, content.muscles, 24, s, font);
      return { width, height: H };
    }

    // Measured first on the no-op canvas, then centred in the room above the
    // mark, so a sticker with less to say has no empty band.
    const heroFace = content.plain ? 'display' : 'displayHeavy';
    const stats = content.stats || [];
    let heroSize = stats.length ? (panel ? 82 : 92) : 112;
    while (valueRunsWidth(font, content.runs, heroSize, heroFace) > w && heroSize > 34) heroSize -= 4;
    const drawBody = (cv, top) => {
      let y = top;
      if (content.title) {
        const f = fitFont(null, content.title, w, 32, (px) => font(px, 'display'), 26);
        text(cv, Skia, wrapTextCapped(f, content.title, w, 1)[0], pad, y + Math.round(27 * s), f, PALETTE.text, 'left');
        y += Math.round(52 * s);
      }
      const base = y + Math.round(heroSize * 0.74 * s);
      drawValueRuns(cv, Skia, pad, base, content.runs, heroSize, heroFace, content.plain ? PALETTE.text : PALETTE.accent, font);
      const lf = fitFont(null, content.label, w, 24, (px) => font(px, 'medium'), 14);
      y = base + Math.round(42 * s);
      text(cv, Skia, content.label, pad, y, lf, PALETTE.text, 'left');
      if (content.note) {
        y += Math.round(32 * s);
        text(cv, Skia, content.note, pad, y, font(20, 'regular'), PALETTE.text, 'left');
      }
      if (stats.length) y = drawStatRow(cv, Skia, pad, w, y + Math.round(22 * s), stats, 38, 19, s, font);
      return y;
    };
    const h = drawBody(makeNoopCanvas(), 0);
    drawBody(canvas, pad + Math.max(0, Math.round((room - Math.round(14 * s) - h) / 2)));
  } finally {
    PALETTE = savedPalette;
  }
  return { width, height: H };
}
