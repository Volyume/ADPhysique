/**
 * scripts/paper-render/treeToHtml.js
 *
 * Converts a react-test-renderer host tree (the shape `tree.toJSON()`
 * produces -- see paper-render.test.js's `safeTreeJSON`, which falls back
 * to an equivalent hand-walked tree for a screen whose
 * `refreshControl` prop makes the real `toJSON()` throw) into a standalone
 * HTML document with inline CSS, close enough to React Native's own layout
 * rules that dark/light theme, type sizes, fitting and density read
 * honestly for a design review. See README.md for the full rule list this
 * implements; the header comments below track it section by section.
 *
 * Pure module: no jest dependency. It reads the font files and any image
 * file an Image node names (embedded as a data URI), resolved under the repo
 * root, which the caller may override via opts.repoRoot.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT_DEFAULT = path.resolve(__dirname, '..', '..');

// ── Fonts: theme.js's fontFamily block, name -> file (README documents this
// table so a future font-file rename is a one-line fix here). Numeric
// fontWeight is deliberately NEVER applied (see mapTextStyle): on a custom
// font registered face-by-face, the named face alone decides the render,
// and RN itself only reads fontWeight for the accessibility bold-text
// setting, not to pick a different face -- applying it here would fight the
// @font-face declarations below and risk a synthesised (faux) bold that no
// device ever shows.
const FONT_FACES = [
  { family: 'Inter-Regular', file: 'Inter-Regular.ttf', weight: 400 },
  { family: 'Inter-Medium', file: 'Inter-Medium.ttf', weight: 500 },
  { family: 'Inter-SemiBold', file: 'Inter-SemiBold.ttf', weight: 600 },
  { family: 'Inter-Bold', file: 'Inter-Bold.ttf', weight: 700 },
  { family: 'Inter-ExtraBold', file: 'Inter-ExtraBold.ttf', weight: 800 },
  { family: 'InterDisplay-Bold', file: 'InterDisplay-Bold.ttf', weight: 700 },
  { family: 'InterDisplay-ExtraBold', file: 'InterDisplay-ExtraBold.ttf', weight: 800 },
];
const IONICONS_TTF_REL = 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf';
const IONICONS_GLYPHMAP_REL = 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';

const HAIRLINE = 1; // StyleSheet.hairlineWidth under the repo's RN mock

// ── Small helpers ───────────────────────────────────────────────────────

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fileUrl(p) {
  return `file://${p.replace(/\\/g, '/')}`;
}

// Numeric style values are px; strings (percentages, 'auto') pass through
// unchanged, matching RN's own dimension contract.
function px(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'number') return `${v}px`;
  return String(v);
}
function unitless(v) {
  if (v === undefined || v === null) return null;
  return String(v);
}

function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) {
    return Object.assign({}, ...style.filter(Boolean).map(flattenStyle));
  }
  if (typeof style === 'object') return style;
  return {};
}

// ── Container (View-like) style mapping ─────────────────────────────────
// RN Yoga defaults, applied before the flattened style overrides them.
const VIEW_BASE_CSS = {
  display: 'flex',
  'flex-direction': 'column',
  'align-items': 'stretch',
  'flex-shrink': '0',
  'box-sizing': 'border-box',
  position: 'relative',
  'min-width': '0',
};

const DIRECT_PX_PROPS = {
  width: 'width', height: 'height',
  minWidth: 'min-width', minHeight: 'min-height',
  maxWidth: 'max-width', maxHeight: 'max-height',
  top: 'top', left: 'left', right: 'right', bottom: 'bottom',
  borderWidth: 'border-width',
  borderTopWidth: 'border-top-width', borderRightWidth: 'border-right-width',
  borderBottomWidth: 'border-bottom-width', borderLeftWidth: 'border-left-width',
  borderRadius: 'border-radius',
  borderTopLeftRadius: 'border-top-left-radius', borderTopRightRadius: 'border-top-right-radius',
  borderBottomLeftRadius: 'border-bottom-left-radius', borderBottomRightRadius: 'border-bottom-right-radius',
  borderTopStartRadius: 'border-top-left-radius', borderTopEndRadius: 'border-top-right-radius',
  borderBottomStartRadius: 'border-bottom-left-radius', borderBottomEndRadius: 'border-bottom-right-radius',
  gap: 'gap', rowGap: 'row-gap', columnGap: 'column-gap',
  flexBasis: 'flex-basis',
};
const DIRECT_UNITLESS_PROPS = {
  zIndex: 'z-index', flexGrow: 'flex-grow', flexShrink: 'flex-shrink', opacity: 'opacity',
};
const DIRECT_VALUE_PROPS = {
  flexDirection: 'flex-direction', justifyContent: 'justify-content', alignItems: 'align-items',
  alignSelf: 'align-self', flexWrap: 'flex-wrap', backgroundColor: 'background-color',
  overflow: 'overflow', position: 'position',
  borderColor: 'border-color', borderTopColor: 'border-top-color',
  borderRightColor: 'border-right-color', borderBottomColor: 'border-bottom-color',
  borderLeftColor: 'border-left-color',
};
const MARGIN_PADDING_LONGHAND = {
  Top: 'top', Right: 'right', Bottom: 'bottom', Left: 'left',
};

function applyBoxSpacing(css, style, base) {
  // margin / padding: the plain form, the *Horizontal/*Vertical shorthand,
  // and the four longhand sides. Later (more specific) keys must win, so
  // apply in the same order RN resolves them: base -> horizontal/vertical
  // -> the exact side.
  const plain = style[base];
  if (plain !== undefined) {
    const v = px(plain);
    if (v) css[base] = v;
  }
  const h = style[`${base}Horizontal`];
  if (h !== undefined) {
    const v = px(h);
    if (v) { css[`${base}-left`] = v; css[`${base}-right`] = v; }
  }
  const vert = style[`${base}Vertical`];
  if (vert !== undefined) {
    const v = px(vert);
    if (v) { css[`${base}-top`] = v; css[`${base}-bottom`] = v; }
  }
  for (const [rn, css_] of Object.entries(MARGIN_PADDING_LONGHAND)) {
    const val = style[`${base}${rn}`];
    if (val !== undefined) { const v = px(val); if (v) css[`${base}-${css_}`] = v; }
  }
  // Start/End (no RTL support here; app is LTR-only in practice) map onto
  // left/right exactly like their *Left/*Right siblings.
  const start = style[`${base}Start`];
  if (start !== undefined) { const v = px(start); if (v) css[`${base}-left`] = v; }
  const end = style[`${base}End`];
  if (end !== undefined) { const v = px(end); if (v) css[`${base}-right`] = v; }
}

function mapContainerCss(style) {
  return { ...VIEW_BASE_CSS, ...mapBoxCss(style) };
}

// The box a style sets on its own (size, position, flex item, margin,
// padding, border, background), without the Yoga container defaults: a
// View's is mapContainerCss() above, a Text's is its text CSS plus this
// (React Native lays a Text out as a box like any other; the kit trial's
// alert text is indented by its own padding).
function mapBoxCss(style) {
  const css = {};
  if (style.flex !== undefined) css.flex = `${style.flex} 1 0%`;
  for (const [rn, cssProp] of Object.entries(DIRECT_PX_PROPS)) {
    if (style[rn] !== undefined) { const v = px(style[rn]); if (v) css[cssProp] = v; }
  }
  for (const [rn, cssProp] of Object.entries(DIRECT_UNITLESS_PROPS)) {
    if (style[rn] !== undefined) { const v = unitless(style[rn]); if (v) css[cssProp] = v; }
  }
  for (const [rn, cssProp] of Object.entries(DIRECT_VALUE_PROPS)) {
    if (style[rn] !== undefined) css[cssProp] = String(style[rn]);
  }
  applyBoxSpacing(css, style, 'margin');
  applyBoxSpacing(css, style, 'padding');
    // CSS draws no border without a border-style; React Native draws one for
  // any width. Every hairline, card edge and outline was missing from the
  // first renders because of this line's absence.
  // Per side: a bare `border-style: solid` would give every UNSPECIFIED side
  // the CSS default width (medium, 3 px) and box every hairline-ruled row.
  if (css['border-width']) css['border-style'] = 'solid';
  for (const side of ['top', 'bottom', 'left', 'right']) {
    if (css[`border-${side}-width`]) css[`border-${side}-style`] = 'solid';
  }
return css;
}

// ── Text style mapping ───────────────────────────────────────────────────

// The phone's font scale (opts.fontScale, 1 by default), applied the way
// React Native's text renderer applies it: a Text's fontSize, lineHeight and
// letterSpacing are multiplied by the scale unless the Text sets
// allowFontScaling={false}, and the multiplier is capped at the Text's
// maxFontSizeMultiplier when that is 1 or more (0, or unset, is no cap). Both
// props are inherited by nested Text, as in React Native. A Text with no
// fontSize is React Native's default 14 scaled. At scale 1 nothing changes.
function textScaleAttrs(node, ctx) {
  const props = (node && node.props) || {};
  const allow = props.allowFontScaling !== undefined && props.allowFontScaling !== null
    ? props.allowFontScaling !== false : ctx.textAllowFontScaling !== false;
  const max = props.maxFontSizeMultiplier !== undefined && props.maxFontSizeMultiplier !== null
    ? Number(props.maxFontSizeMultiplier) : (ctx.textMaxFontSizeMultiplier || 0);
  return { allow, max };
}
function textScaleMultiplier(attrs, fontScale) {
  if (!Number.isFinite(fontScale) || fontScale === 1 || !attrs.allow) return 1;
  return attrs.max >= 1 ? Math.min(fontScale, attrs.max) : fontScale;
}
function scaleTextStyle(style, mult, isRoot) {
  if (mult === 1) return style;
  const out = { ...style };
  if (style.fontSize !== undefined) out.fontSize = Number(style.fontSize) * mult;
  else if (isRoot) out.fontSize = 14 * mult;
  if (style.lineHeight !== undefined) out.lineHeight = Number(style.lineHeight) * mult;
  if (style.letterSpacing !== undefined) out.letterSpacing = Number(style.letterSpacing) * mult;
  return out;
}

// `inline`: a nested Text, which in React Native inherits its parent's colour,
// font and line height when it sets none of its own; CSS inheritance does the
// same once those defaults are left off the span.
function mapTextCss(style, fontFamilyMap, inline = false) {
  const css = {};
  if (style.fontSize !== undefined) css['font-size'] = px(style.fontSize);
  if (style.lineHeight !== undefined) css['line-height'] = px(style.lineHeight);
  else if (!inline) css['line-height'] = 'normal';
  if (style.letterSpacing !== undefined) css['letter-spacing'] = px(style.letterSpacing);
  // A Text of its own with NO colour renders BLACK on a real device (RN's own
  // default) -- surfaced honestly, not hidden with a fallback. See README.
  if (style.color !== undefined) css.color = String(style.color);
  else if (!inline) css.color = '#000000';
  if (style.textAlign !== undefined) css['text-align'] = style.textAlign;
  if (style.textTransform !== undefined) css['text-transform'] = style.textTransform;
  if (style.textDecorationLine !== undefined) css['text-decoration-line'] = style.textDecorationLine;
  if (Array.isArray(style.fontVariant) && style.fontVariant.includes('tabular-nums')) {
    css['font-variant-numeric'] = 'tabular-nums';
  }
  if (style.opacity !== undefined) css.opacity = unitless(style.opacity);
  // Font FACE by name, never numeric fontWeight (see FONT_FACES header).
  // SINGLE-quoted, deliberately: cssToString() below does no HTML escaping
  // of its own, and this whole declaration block is embedded verbatim
  // inside a DOUBLE-quoted style="..." attribute -- a literal `"` here
  // closes that attribute early (found by opening a real render: every
  // property after font-family silently stopped applying, including the
  // font-family itself, so every Text rendered in the body's inherited
  // Inter-Regular fallback regardless of its real weight, plus the
  // numberOfLines line-clamp properties that come after it in the object).
  // Single quotes are equally valid CSS for a font-family string and never
  // collide with the outer double quotes.
  const family = style.fontFamily;
  if (family && fontFamilyMap.has(family)) {
    css['font-family'] = `'${family}'`;
  } else if (family) {
    css['font-family'] = `'${family}', sans-serif`;
  } else if (!inline) {
    css['font-family'] = "'Inter-Regular'";
  }
  css['font-synthesis'] = 'none';
  return css;
}

function cssToString(css) {
  return Object.entries(css)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
}

// ── Node-type dispatch ────────────────────────────────────────────────────

// zeego/context-menu's shared repo-root mock (__mocks__/zeego/context-menu.js)
// renders Root/Content as an unconditional passthrough with no open/closed
// state at all (real screen-mount tests only assert the items exist and
// their onSelect fires, never that they are hidden) -- so every ContextMenu
// this converter meets is, by that mock's own construction, ALWAYS "open".
// On a real device this content is invisible until a long-press, and
// rendering it inline was found (opening a real render, not assumed) to sit
// its own converter debug label directly on top of the row's real text at
// the SAME top-left origin -- an overlap `renderUnknown`'s own label
// mechanism cannot avoid for two nested unknown types. Hidden entirely
// here instead, matching what a closed menu on a real device actually
// shows: nothing. Named host types straight from that mock's own object
// literal, not guessed.
const HIDDEN_TYPES = new Set([
  // StatusBar draws nothing of its own: it only sets the OS bar's style.
  'StatusBar',
  'ContextMenuItem', 'ContextMenuItemTitle', 'ContextMenuItemSubtitle',
  'ContextMenuItemIcon', 'ContextMenuItemImage', 'ContextMenuItemIndicator',
  'ContextMenuSeparator', 'ContextMenuCheckboxItem', 'ContextMenuLabel',
  'ContextMenuPreview', 'ContextMenuArrow', 'ContextMenuSubTrigger',
]);

const CONTAINER_TYPES = new Set([
  'View', 'ScrollView', 'SafeAreaView', 'RCTScrollView', 'Pressable', 'TouchableOpacity',
  'TouchableHighlight', 'TouchableWithoutFeedback', 'KeyboardAvoidingView', 'FlatList',
  'SectionList', 'VirtualizedList', 'Animated.View', 'Animated.ScrollView', 'GHRoot',
  'GestureDetector', 'WebView', 'ImageBackground', 'RefreshControl',
  // Swipeable: mockPreamble.js's react-native-gesture-handler/Swipeable mock
  // is a bare passthrough (`React.createElement('Swipeable', props,
  // props.children)`), laid out exactly like a View -- DiaryScreen wraps
  // every food-entry row in one, so leaving it as an "unknown type" fallback
  // would slap a grey label on every diary row rather than treating it as
  // the plain wrapper it is.
  'Swipeable',
  // KeyboardGestureArea: react-native-keyboard-controller's own official
  // jest mock (__mocks__/react-native-keyboard-controller.js re-exports it)
  // resolves this to a plain string host component, same passthrough shape.
  'KeyboardGestureArea',
  // @gorhom/bottom-sheet's parts (its jest mock, __mocks__/@gorhom/bottom-sheet.js,
  // renders each as a plain host node): the sheet body and its scroll view
  // lay out like a View; the backdrop carries its own absolute-fill scrim.
  'BottomSheetView', 'BottomSheetScrollView', 'BottomSheetBackdrop', 'BottomSheetHandle',
]);
const SCROLL_TYPES = new Set(['ScrollView', 'RCTScrollView', 'Animated.ScrollView']);
const SVG_TAGS = new Set(['Svg', 'Path', 'Rect', 'Circle', 'Ellipse', 'Line', 'G', 'Polyline', 'Polygon', 'Defs', 'LinearGradient', 'Stop', 'ClipPath']);
// react-native-svg's own Text (inside an Svg tree) vs RN's host Text -- both
// arrive here typed 'Text'; disambiguated by an svgDepth counter in ctx.

function isModalLike(node) {
  if (node.type === 'Modal') return true;
  return /modal|sheet/i.test(String(node.type)) && node.props && 'visible' in node.props;
}

function textContentOf(node) {
  // Concatenates a Text node's own string/number children AND nested Text
  // children's content, for the line-wrap estimator and for icon-glyph
  // fallbacks. Does not recurse into non-Text host children (there
  // shouldn't be any inside a real Text node).
  let out = '';
  for (const c of node.children || []) {
    if (typeof c === 'string' || typeof c === 'number') out += String(c);
    else if (c && c.type === 'Text') out += textContentOf(c);
  }
  return out;
}

function renderChildren(children, ctx) {
  if (!children) return '';
  const arr = Array.isArray(children) ? children : [children];
  return arr.map((c) => renderNode(c, ctx)).join('');
}

function renderTextChildren(children, ctx) {
  if (!children) return '';
  const arr = Array.isArray(children) ? children : [children];
  return arr.map((c) => {
    if (typeof c === 'string' || typeof c === 'number') return escapeHtml(c);
    return renderNode(c, ctx, true);
  }).join('');
}

function bumpStat(ctx, bucket, key) {
  ctx.stats[bucket][key] = (ctx.stats[bucket][key] || 0) + 1;
}

function renderIonicons(node, ctx) {
  const { name, size, color, style: styleProp } = node.props;
  const style = flattenStyle(styleProp);
  const codepoint = name != null ? ctx.ionicons[name] : undefined;
  const fontSize = typeof size === 'number' ? size : (style.width || style.fontSize || 22);
  const css = {
    // Single-quoted: see mapTextCss's comment above on why a double-quoted
    // value here breaks the outer style="..." attribute (and, because
    // font-family is the FIRST key in this object, would have taken
    // font-size/color/line-height/display down with it -- every icon on
    // every screen, not just a missing glyph).
    'font-family': "'Ionicons'",
    'font-size': px(fontSize),
    color: color || style.color || String(style.tintColor || '#FFFFFF'),
    'line-height': px(fontSize),
    display: 'inline-block',
    ...(style.margin !== undefined ? { margin: px(style.margin) } : {}),
  };
  if (codepoint === undefined) {
    bumpStat(ctx, 'converterFallbacks', `ionicons-glyph-missing:${name}`);
    return `<span style="${cssToString(css)}" title="missing glyph: ${escapeHtml(name)}">${escapeHtml('?')}</span>`;
  }
  return `<span style="${cssToString(css)}">${String.fromCodePoint(codepoint)}</span>`;
}

// ── Images ───────────────────────────────────────────────────────────────
// An Image's `source` reaches the converter in one of these shapes:
//   { testUri: <path> }   what the harness's own Jest config (jest.config.js
//                         + assetTransform.js) makes of require('x.png'); the
//                         path is absolute, or relative to the repo or to
//                         node_modules/react-native/jest (the react-native
//                         preset's own convention);
//   { uri: <string> }     a file:// or absolute path on disk, a data: URI, or
//                         a remote http(s) URL;
//   a number              an asset-registry id (what package.json's own
//                         moduleNameMapper stub gives, `1`): the file is lost;
//   a string, or an array of any of the above (first wins).
// A source that names an image file that exists is embedded as a data URI so
// the page stays standalone. A remote URL, a number or a missing file keeps
// the dark placeholder box and is counted as 'image-unresolved:<why>'.
const IMAGE_MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml',
};
const imageDataUriCache = new Map();

function imageFileToDataUri(file) {
  if (imageDataUriCache.has(file)) return imageDataUriCache.get(file);
  const mime = IMAGE_MIME[path.extname(file).toLowerCase()];
  let uri = null;
  if (mime) {
    try { uri = `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`; } catch (_) { uri = null; }
  }
  imageDataUriCache.set(file, uri);
  return uri;
}

/** @returns {{ dataUri: string|null, why: string|null }} */
function resolveImageSource(source, repoRoot) {
  const first = Array.isArray(source) ? source[0] : source;
  if (first === null || first === undefined) return { dataUri: null, why: 'no-source' };
  if (typeof first === 'number') return { dataUri: null, why: 'asset-id' };
  let raw = null;
  if (typeof first === 'string') raw = first;
  else if (typeof first === 'object') raw = first.testUri || first.uri || null;
  if (!raw) return { dataUri: null, why: 'no-uri' };
  if (/^data:image\//i.test(raw)) return { dataUri: raw, why: null };
  if (/^https?:\/\//i.test(raw)) return { dataUri: null, why: 'remote' };
  const bare = raw.replace(/^file:\/\//, '');
  const candidates = path.isAbsolute(bare)
    ? [bare]
    : [path.resolve(repoRoot, bare), path.resolve(repoRoot, 'node_modules', 'react-native', 'jest', bare)];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      const uri = imageFileToDataUri(c);
      if (uri) return { dataUri: uri, why: null };
      return { dataUri: null, why: 'unreadable-type' };
    }
  }
  return { dataUri: null, why: 'file-missing' };
}

const OBJECT_FIT = {
  cover: 'cover', contain: 'contain', fill: 'fill', stretch: 'fill', none: 'none', center: 'none',
  'scale-down': 'scale-down', repeat: 'fill',
};

function renderImage(node, ctx) {
  const flat = flattenStyle(node.props.style);
  const { dataUri, why } = resolveImageSource(node.props.source, ctx.repoRoot);
  if (dataUri) {
    const css = mapContainerCss(flat);
    css.display = 'block';
    const fit = OBJECT_FIT[node.props.contentFit || node.props.resizeMode || flat.resizeMode] || 'cover';
    const tint = node.props.tintColor || flat.tintColor;
    if (tint) {
      // RN's tintColor paints every opaque pixel in one colour: the image is
      // a mask over a flat fill.
      css['background-color'] = String(tint);
      css['-webkit-mask-image'] = `url('${dataUri}')`;
      css['-webkit-mask-repeat'] = 'no-repeat';
      css['-webkit-mask-position'] = 'center';
      css['-webkit-mask-size'] = fit === 'fill' ? '100% 100%' : (fit === 'none' ? 'auto' : fit);
      return `<div style="${cssToString(css)}"></div>`;
    }
    css['object-fit'] = fit;
    return `<img alt="" src="${dataUri}" style="${cssToString(css)}">`;
  }
  bumpStat(ctx, 'converterFallbacks', `image-unresolved:${why}`);
  const style = mapContainerCss(flat);
  style.background = '#1c1b19';
  style['border-width'] = style['border-width'] || '1px';
  style['border-style'] = 'solid';
  style['border-color'] = style['border-color'] || '#2a2926';
  if (!style.width) style.width = '48px';
  if (!style.height) style.height = '48px';
  return `<div style="${cssToString(style)}"></div>`;
}

function renderSwitch(node, ctx) {
  const { value, trackColor, thumbColor } = node.props;
  const track = (trackColor && (value ? trackColor.true : trackColor.false)) || (value ? '#F5A623' : '#3A3A38');
  const thumb = thumbColor || '#FFFFFF';
  const w = 51; const h = 31; const pad = 2; const knob = h - pad * 2;
  const style = {
    width: `${w}px`, height: `${h}px`, 'border-radius': `${h / 2}px`,
    'background-color': track, position: 'relative', 'flex-shrink': '0', 'box-sizing': 'border-box',
  };
  const knobStyle = {
    position: 'absolute', top: `${pad}px`, width: `${knob}px`, height: `${knob}px`,
    'border-radius': `${knob / 2}px`, 'background-color': thumb,
    left: value ? `${w - knob - pad}px` : `${pad}px`,
  };
  return `<div style="${cssToString(style)}"><div style="${cssToString(knobStyle)}"></div></div>`;
}

// React Native's textAlignVertical (Android) places the text inside a box that is taller than it: top, center or
// bottom. A browser div always starts its text at the top, so the focused reps well drew its "7" at the top of its
// box (LOC-1168). The box becomes a column flex container and the text moves to an inner block.
const VERTICAL_ALIGN_JUSTIFY = { top: 'flex-start', center: 'center', bottom: 'flex-end', auto: 'flex-start' };
function verticalAlignJustify(style) {
  const v = style && style.textAlignVertical;
  return Object.prototype.hasOwnProperty.call(VERTICAL_ALIGN_JUSTIFY, v) ? VERTICAL_ALIGN_JUSTIFY[v] : null;
}

function renderTextInput(node, ctx) {
  const style = flattenStyle(node.props.style);
  const mult = textScaleMultiplier(textScaleAttrs(node, ctx), ctx.fontScale);
  const textCss = mapTextCss(scaleTextStyle(style, mult, true), ctx.fontFamilyMap);
  const containerCss = mapContainerCss(style);
  const value = node.props.value;
  const hasValue = value !== undefined && value !== null && value !== '';
  if (!hasValue) textCss.color = style.placeholderTextColor || '#5C5C5A';
  const text = hasValue ? String(value) : String(node.props.placeholder || '');
  // A single-line TextInput (no `multiline`) never wraps: it keeps one line and clips what does not fit, which the
  // placeholder shows as an ellipsis. Drawing it as a wrapping block made a long placeholder run to three lines
  // (LOC-1083, M7), a layout the app never produces.
  const oneLine = node.props.multiline ? {} : { 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis', 'min-width': '0' };
  const justify = verticalAlignJustify(style);
  if (justify) {
    const outer = { ...containerCss, display: 'flex', 'flex-direction': 'column', 'justify-content': justify };
    return `<div style="${cssToString(outer)}"><div style="${cssToString({ ...textCss, ...oneLine, 'min-width': '0', 'text-align': textCss['text-align'] || 'left' })}">${escapeHtml(text)}</div></div>`;
  }
  return `<div style="${cssToString({ ...containerCss, ...textCss, ...oneLine })}">${escapeHtml(text)}</div>`;
}

const SVG_ATTR_PASSTHROUGH = [
  'd', 'fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'strokeDasharray',
  'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'viewBox',
  'points', 'offset', 'stopColor', 'stopOpacity', 'id', 'opacity', 'transform', 'fillOpacity',
  'fillRule', 'clipRule', 'textAnchor',
];
const SVG_ATTR_RENAME = {
  strokeWidth: 'stroke-width', strokeLinecap: 'stroke-linecap', strokeLinejoin: 'stroke-linejoin',
  strokeDasharray: 'stroke-dasharray', stopColor: 'stop-color', stopOpacity: 'stop-opacity',
  fillOpacity: 'fill-opacity', fillRule: 'fill-rule', clipRule: 'clip-rule', textAnchor: 'text-anchor',
  viewBox: 'viewBox', // SVG attribute is camelCase in the DOM already
};

function renderSvgNode(node, ctx) {
  const tag = node.type;
  const attrs = [];
  // react-native-svg's <G x y> is a translation; a browser's <g> has no x or
  // y attributes and silently ignores them, which drew BodyDiagramHeatmap's
  // back view on top of its front. So a G's x/y become a translate().
  const isGroup = tag === 'G';
  for (const key of SVG_ATTR_PASSTHROUGH) {
    if (isGroup && (key === 'x' || key === 'y')) continue;
    const v = node.props[key];
    if (v === undefined || v === null) continue;
    const attrName = SVG_ATTR_RENAME[key] || key;
    attrs.push(`${attrName}="${escapeHtml(v)}"`);
  }
  if (isGroup && (node.props.x !== undefined || node.props.y !== undefined) && node.props.transform === undefined) {
    attrs.push(`transform="translate(${Number(node.props.x) || 0} ${Number(node.props.y) || 0})"`);
  }
  const inner = renderChildren(node.children, { ...ctx, svgDepth: ctx.svgDepth + 1 });
  if (tag === 'Svg') {
    const w = node.props.width ?? 24;
    const h = node.props.height ?? 24;
    attrs.push(`xmlns="http://www.w3.org/2000/svg"`);
    // react-native-svg resolves `currentColor` (the kit trial's lucide icons
    // stroke with it) from the Svg's `color` prop or style colour; a browser
    // resolves it from CSS `color`, so that colour is carried across.
    const svgColour = node.props.color ?? flattenStyle(node.props.style).color;
    if (svgColour !== undefined && svgColour !== null) attrs.push(`style="color:${escapeHtml(svgColour)}"`);
    if (node.props.width !== undefined) attrs.push(`width="${w}"`);
    if (node.props.height !== undefined) attrs.push(`height="${h}"`);
    return `<svg ${attrs.join(' ')}>${inner}</svg>`;
  }
  const svgTag = tag.toLowerCase();
  return `<${svgTag} ${attrs.join(' ')}>${inner}</${svgTag}>`;
}

// A react-native-skia Canvas. mockPreamble.js makes each Skia path record the
// commands the app drew it with, so its Paths draw here as the same shapes in
// SVG (the calorie ring reads as the ring). A path handed over as a shared
// value (useDerivedValue) is read through its `.value`.
function skiaPathData(p) {
  const path = p && typeof p === 'object' && p.value && typeof p.value.toSVGString === 'function' ? p.value : p;
  return path && typeof path.toSVGString === 'function' ? path.toSVGString() : '';
}

function renderSkiaCanvas(node, ctx) {
  const style = flattenStyle(node.props.style);
  const w = Number(style.width) || 0;
  const h = Number(style.height) || 0;
  const parts = [];
  const walk = (children) => {
    const arr = Array.isArray(children) ? children : (children ? [children] : []);
    for (const c of arr) {
      if (!c || typeof c !== 'object') continue;
      if (c.type !== 'Path') {
        bumpStat(ctx, 'unknownTypes', `Skia:${c.type}`);
        walk(c.children);
        continue;
      }
      const d = skiaPathData(c.props.path);
      if (!d) continue;
      const colour = escapeHtml(c.props.color || '#000000');
      const attrs = [`d="${escapeHtml(d)}"`];
      if (c.props.style === 'stroke') {
        attrs.push('fill="none"', `stroke="${colour}"`, `stroke-width="${Number(c.props.strokeWidth) || 1}"`);
        if (c.props.strokeCap) attrs.push(`stroke-linecap="${escapeHtml(c.props.strokeCap)}"`);
        if (c.props.strokeJoin) attrs.push(`stroke-linejoin="${escapeHtml(c.props.strokeJoin)}"`);
      } else {
        attrs.push(`fill="${colour}"`);
      }
      if (c.props.opacity !== undefined && c.props.opacity !== null) attrs.push(`opacity="${Number(c.props.opacity)}"`);
      parts.push(`<path ${attrs.join(' ')}/>`);
    }
  };
  walk(node.children);
  const css = mapContainerCss(style);
  return `<div style="${cssToString(css)}"><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">${parts.join('')}</svg></div>`;
}

function renderUnknown(node, ctx) {
  bumpStat(ctx, 'unknownTypes', node.type);
  const style = mapContainerCss(flattenStyle(node.props.style));
  const label = `<span style="position:absolute;top:0;left:0;font-size:8px;line-height:10px;color:#888;background:#222;padding:1px 3px;z-index:9999;font-family:monospace;pointer-events:none;">${escapeHtml(node.type)}</span>`;
  style.position = style.position || 'relative';
  return `<div style="${cssToString(style)}">${label}${renderChildren(node.children, ctx)}</div>`;
}

// A presented BottomSheetModal (the mock only renders one once the screen has
// called present(); WelcomeScreen opens its sheet on mount when given a `sheet` param). On a device it is a
// portal above everything, the tab bar included: a scrim over the whole
// screen and the sheet anchored to the bottom. It is collected here and
// emitted as the last, absolutely positioned child of the page.
function renderBottomSheet(node, ctx) {
  const kids = Array.isArray(node.children) ? node.children : (node.children ? [node.children] : []);
  const isBackdrop = (k) => k && typeof k === 'object' && k.type === 'BottomSheetBackdrop';
  const backdrop = kids.filter(isBackdrop).map((k) => renderNode(k, ctx)).join('');
  const content = kids.filter((k) => !isBackdrop(k)).map((k) => renderNode(k, ctx)).join('');
  const sheetCss = mapContainerCss(flattenStyle(node.props.backgroundStyle));
  sheetCss['max-height'] = '88%';
  sheetCss.overflow = 'hidden';
  sheetCss.position = 'relative';
  sheetCss['z-index'] = '1';
  // The default grab handle, unless the sheet passed its own component (the
  // wrapper passes a no-op one to hide it).
  let handle = '';
  if (typeof node.props.handleComponent !== 'function') {
    const bar = mapContainerCss(flattenStyle(node.props.handleIndicatorStyle));
    const wrap = mapContainerCss(flattenStyle(node.props.handleStyle));
    wrap['align-items'] = 'center';
    handle = `<div style="${cssToString(wrap)}"><div style="${cssToString({ ...bar, width: bar.width || '36px', height: bar.height || '4px', 'border-radius': bar['border-radius'] || '2px', 'background-color': bar['background-color'] || '#888' })}"></div></div>`;
  }
  const overlay = 'position:absolute;left:0;top:0;right:0;bottom:0;display:flex;flex-direction:column;justify-content:flex-end;z-index:5000;';
  ctx.overlays.push(`<div style="${overlay}">${backdrop}<div style="${cssToString(sheetCss)}">${handle}${content}</div></div>`);
  return '';
}

function renderNode(node, ctx, forceInlineText) {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string' || typeof node === 'number') return escapeHtml(node);
  const { type } = node;

  if (HIDDEN_TYPES.has(type)) return '';

  if (type === 'Canvas') return renderSkiaCanvas(node, ctx);
  if (type === 'BottomSheetModal') return renderBottomSheet(node, ctx);

  if (isModalLike(node)) {
    // React Native's Modal is visible unless `visible` is false (its default is true): a dialog that leaves the prop
    // out (AppAlertHost renders its Modal only while an alert is up) is drawn, never dropped.
    if (node.type === 'Modal' ? node.props.visible === false : !node.props.visible) return '';
    // A visible bare Modal/Sheet: render its content as a plain container
    // (real device would show it as an overlay; a static paper render has
    // no meaningful "on top of" -- content still needs to be visible).
  }

  if (ctx.svgDepth > 0 || SVG_TAGS.has(type) || (type === 'Text' && ctx.svgDepth > 0)) {
    if (SVG_TAGS.has(type)) return renderSvgNode(node, ctx);
    if (type === 'Text') {
      const style = flattenStyle(node.props.style);
      const attrs = [];
      if (node.props.x !== undefined) attrs.push(`x="${node.props.x}"`);
      if (node.props.y !== undefined) attrs.push(`y="${node.props.y}"`);
      // react-native-svg's Text takes fontSize as a PROP (VolyumeChart's
      // axis labels pass fontSize={9}); reading only the style left the
      // browser's 16px default in place and the labels clipped at the
      // chart's left edge in every render, a harness artefact, not the app.
      const svgFontSize = node.props.fontSize || style.fontSize;
      if (svgFontSize) attrs.push(`font-size="${svgFontSize}"`);
      if (node.props.fontFamily || style.fontFamily) attrs.push(`font-family="${node.props.fontFamily || style.fontFamily}"`);
      if (node.props.fill || style.color) attrs.push(`fill="${node.props.fill || style.color}"`);
      if (node.props.textAnchor) attrs.push(`text-anchor="${node.props.textAnchor}"`);
      return `<text ${attrs.join(' ')}>${escapeHtml(textContentOf(node))}</text>`;
    }
  }

  // A native camera preview (react-native-vision-camera's Camera, mocked to a
  // host node by mockPreamble.js): a live video feed has no still to draw, so
  // it is a black surface at the node's own size, its children on top.
  if (type === 'Camera') {
    const css = mapContainerCss(flattenStyle(node.props.style));
    css['background-color'] = '#000000';
    return `<div style="${cssToString(css)}">${renderChildren(node.children, ctx)}</div>`;
  }

  // The native spinner (ActivityIndicator is a host node in the jest mock): a still ring, not the unknown-type label
  // the converter prints on anything it cannot draw (the label read as app text on the scan frame, audit r8 V-060).
  if (type === 'ActivityIndicator') {
    const size = node.props.size === 'large' ? 36 : 20;
    const colour = (typeof node.props.color === 'string' && node.props.color) || '#888888';
    const css = mapContainerCss(flattenStyle(node.props.style));
    css.width = `${size}px`; css.height = `${size}px`; css['box-sizing'] = 'border-box'; css['border-radius'] = '50%';
    css.border = `2px solid ${colour}`; css['border-top-color'] = 'transparent';
    return `<div style="${cssToString(css)}"></div>`;
  }
  if (type === 'Ionicons') return renderIonicons(node, ctx);
  if (type === 'Image') return renderImage(node, ctx);
  if (type === 'Switch') return renderSwitch(node, ctx);
  if (type === 'TextInput') return renderTextInput(node, ctx);

  if (type === 'Text') {
    const style = flattenStyle(node.props.style);
    const scaleAttrs = textScaleAttrs(node, ctx);
    const mult = textScaleMultiplier(scaleAttrs, ctx.fontScale);
    const textCss = mapTextCss(scaleTextStyle(style, mult, !forceInlineText), ctx.fontFamilyMap, !!forceInlineText);
    // A nested Text is a span of its parent's paragraph (React Native ignores
    // its box); a Text of its own also has a box: margin, padding, size,
    // position, border and background. Before LOC-649 the box was dropped.
    const box = forceInlineText ? {} : mapBoxCss(style);
    const css = { ...box, ...textCss };
    const tag = forceInlineText ? 'span' : 'div';
    const textCtx = mult === 1 && ctx.fontScale === 1 ? ctx : {
      ...ctx, textAllowFontScaling: scaleAttrs.allow, textMaxFontSizeMultiplier: scaleAttrs.max,
    };
    if (!forceInlineText) {
      css.display = 'block';
      // A line feed inside a Text is a hard line break in React Native; HTML collapses it to a space, so a Text that holds one
      // keeps its breaks (round 5: the large-text meta lines draw one fact to a line). A Text with none is unchanged.
      if (node.children && node.children.some((c) => typeof c === 'string' && c.includes('\n'))) css['white-space'] = 'pre-line';
      // numberOfLines line-clamp.
      const n = node.props.numberOfLines;
      if (Number.isInteger(n) && n > 0) {
        css.overflow = 'hidden';
        css.display = '-webkit-box';
        css['-webkit-line-clamp'] = String(n);
        css['-webkit-box-orient'] = 'vertical';
        // A clamped Text with padding: Chromium paints the clipped lines
        // into the padding, React Native leaves it empty. The clamp goes on
        // an inner box inside the padded one.
        if (Object.keys(box).some((k) => k.startsWith('padding'))) {
          const inner = { ...textCss, overflow: 'hidden', display: '-webkit-box', '-webkit-line-clamp': String(n), '-webkit-box-orient': 'vertical' };
          return `<div style="${cssToString({ ...box, display: 'block' })}"><div style="${cssToString(inner)}">${renderTextChildren(node.children, textCtx)}</div></div>`;
        }
      }
    }
    const justify = forceInlineText ? null : verticalAlignJustify(style);
    if (justify) {
      const outer = { ...box, display: 'flex', 'flex-direction': 'column', 'justify-content': justify };
      return `<div style="${cssToString(outer)}"><div style="${cssToString({ ...textCss, display: 'block' })}">${renderTextChildren(node.children, textCtx)}</div></div>`;
    }
    return `<${tag} style="${cssToString(css)}">${renderTextChildren(node.children, textCtx)}</${tag}>`;
  }

  if (CONTAINER_TYPES.has(type)) {
    const style = flattenStyle(node.props.style);
    const css = mapContainerCss(style);
    // A ScrollView's `contentContainerStyle` is where a screen's gutter and
    // section gap live (`content: { padding, gap }`). The jest mock keeps it
    // as a prop on the RCTScrollView node rather than on an inner View, so it
    // is applied here to an inner wrapper -- without this every scroll screen
    // rendered flush to the edge with no rhythm, which is not the app.
    const contentStyle = node.props.contentContainerStyle
      ? mapContainerCss(flattenStyle(node.props.contentContainerStyle))
      : null;
    const inner = contentStyle
      ? `<div style="${cssToString(contentStyle)}">${renderChildren(node.children, ctx)}</div>`
      : renderChildren(node.children, ctx);
    // A scroll view is marked so a phone-height capture can start partway
    // down it (opts.phone.scrollToText): its content is wrapped once more
    // so the page script can shift just the content, never the view.
    if (SCROLL_TYPES.has(type)) {
      // Usability round one (R1-9a): a HORIZONTAL scroller is a clipped strip as on a phone, never a box as wide as its
      // content. Without this the strip's chips set the width of every box above it and the page rendered wider than the
      // viewport (FoodSearchScreen 415 at 412, SessionEditScreen picker 1184), so the PNG showed chips running off to
      // the right. The strip clips to its parent (min-width 0 for a flex item, max-width 100% for one that does not shrink)
      // and its content stays one row at its natural width, as a native horizontal ScrollView lays it out.
      if (node.props.horizontal) {
        const strip = { ...css, 'overflow-x': 'hidden', 'overflow-y': 'hidden', 'min-width': '0', 'max-width': '100%' };
        return `<div data-pr-scroll="1" data-pr-hscroll="1" style="${cssToString(strip)}"><div data-pr-scroll-content="1" style="display:flex;flex-direction:row;width:max-content;min-width:100%">${inner}</div></div>`;
      }
      return `<div data-pr-scroll="1" style="${cssToString(css)}"><div data-pr-scroll-content="1">${inner}</div></div>`;
    }
    return `<div style="${cssToString(css)}">${inner}</div>`;
  }

  return renderUnknown(node, ctx);
}

// ── Height estimator (best-effort; see README "Height estimate" section) ──

function estimateTextLines(text, fontSizePx, containerWidthPx) {
  const clean = String(text || '').trim();
  if (!clean) return clean.length ? 1 : 0;
  const avgCharWidth = fontSizePx * 0.56;
  const words = clean.split(/\s+/).filter(Boolean);
  let lines = 1;
  let cur = 0;
  const w = Math.max(20, containerWidthPx);
  for (const word of words) {
    const wWidth = word.length * avgCharWidth;
    if (cur === 0) { cur = wWidth; continue; }
    if (cur + avgCharWidth + wWidth > w) { lines += 1; cur = wWidth; } else cur += avgCharWidth + wWidth;
  }
  return Math.max(1, lines);
}

function estimateNode(node, availWidth) {
  if (node === null || node === undefined) return 0;
  if (typeof node === 'string' || typeof node === 'number') return 0; // handled by the owning Text
  const style = flattenStyle(node.props && node.props.style);
  const marginV = (Number(style.marginTop) || Number(style.margin) || Number(style.marginVertical) || 0)
    + (Number(style.marginBottom) || Number(style.margin) || Number(style.marginVertical) || 0);

  if (node.type === 'Text') {
    const fontSize = Number(style.fontSize) || 14;
    const lineHeight = Number(style.lineHeight) || Math.round(fontSize * 1.3);
    const n = Number.isInteger(node.props.numberOfLines) ? node.props.numberOfLines : Infinity;
    const text = textContentOf(node);
    const lines = Math.min(estimateTextLines(text, fontSize, availWidth) || 1, n);
    return lines * lineHeight + marginV;
  }
  if (node.type === 'Image' || node.type === 'Switch') {
    const h = Number(style.height) || (node.type === 'Switch' ? 31 : 48);
    return h + marginV;
  }
  if (node.type === 'Ionicons') {
    const size = Number(node.props.size) || 22;
    return size + marginV;
  }
  if (node.type === 'TextInput') {
    const fontSize = Number(style.fontSize) || 14;
    const padV = (Number(style.paddingVertical) || 0) * 2
      + (Number(style.paddingTop) || 0) + (Number(style.paddingBottom) || 0);
    return Math.round(fontSize * 1.4) + padV + marginV;
  }
  if (!node.children) {
    const explicit = Number(style.height);
    return (Number.isFinite(explicit) ? explicit : 0) + marginV;
  }

  const padH = (Number(style.paddingLeft) || Number(style.paddingHorizontal) || Number(style.padding) || 0)
    + (Number(style.paddingRight) || Number(style.paddingHorizontal) || Number(style.padding) || 0);
  const childAvail = Math.max(20, availWidth - padH);
  const kids = Array.isArray(node.children) ? node.children : [node.children];
  const heights = kids.map((k) => estimateNode(k, childAvail));
  const gap = Number(style.gap) || Number(style.rowGap) || 0;
  let contentHeight;
  if (style.flexDirection === 'row' && style.flexWrap !== 'wrap') {
    contentHeight = Math.max(0, ...heights, 0);
  } else if (style.flexDirection === 'row' && style.flexWrap === 'wrap') {
    // Rough wrap estimate: assume children share childAvail width evenly
    // sized by their own estimated "footprint" -- too irregular to do
    // properly without real widths, so fall back to the SUM (safer
    // over-estimate than under, per the brief's own guidance).
    contentHeight = heights.reduce((a, b) => a + b, 0);
  } else {
    contentHeight = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, heights.length - 1);
  }
  const padV = (Number(style.paddingTop) || Number(style.paddingVertical) || Number(style.padding) || 0)
    + (Number(style.paddingBottom) || Number(style.paddingVertical) || Number(style.padding) || 0);
  const borderV = (Number(style.borderTopWidth) || Number(style.borderWidth) || 0)
    + (Number(style.borderBottomWidth) || Number(style.borderWidth) || 0);
  const explicit = Number(style.height);
  const computed = contentHeight + padV + borderV;
  return Math.max(Number.isFinite(explicit) ? explicit : 0, computed) + marginV;
}

// ── Top-level entry point ────────────────────────────────────────────────

/**
 * @param {object|object[]} json - a toJSON()-shaped host tree.
 * @param {object} opts
 * @param {'dark'|'light'} opts.theme
 * @param {string} opts.title - <title> / on-page identifier.
 * @param {string} opts.backgroundColor - page background (theme colors.background).
 * @param {Record<string,string>} opts.fontFamilyMap - not required; every
 *   name in FONT_FACES is always registered. Reserved for future faces.
 * @param {string} [opts.repoRoot]
 * @param {number} [opts.foldY] - default 915.
 * @param {number} [opts.minHeight] - the least height of a full-page render
 *   (default foldY, one phone tall): the screen's own flex: 1 root fills it
 *   and the tab bar sits at its foot, as on a device; a longer screen is
 *   simply taller.
 * @param {number} [opts.fontScale] - the phone's font scale (default 1),
 *   applied to each Text as React Native does (see textScaleAttrs).
 * @param {boolean} [opts.sampleMarker] - draw one "Sample data" strip under the
 *   phone screen, outside it (preview frames that show sample figures; the
 *   frame's own tree never draws the words).
 * @param {{height:number}} [opts.phone] - lay the page out as one phone
 *   screen of this CSS height instead of the full scroll: the screen fills
 *   the height (its own flex does the rest, so a pinned footer sits at the
 *   bottom and a scroll view clips), anything rendered after it (the tab
 *   bar) keeps its natural height at the foot, and the fold line is not
 *   drawn. Used for the Welcome screen's product captures (welcome.js).
 *   `scrollTo: 'end'` (optional): start the scroll view at its foot instead (LOC-1162).
 *   `scrollToText` (optional): start the screen's scroll view at the
 *   element whose own text is exactly this (a section heading), a little
 *   below the top, as if the person had scrolled there; the header and tab
 *   bar stay put. Used by the store set (store.js).
 * @returns {{ html: string, stats: { unknownTypes: object, converterFallbacks: object, estimatedHeightPx: number } }}
 */
function treeToHtml(json, opts) {
  const repoRoot = opts.repoRoot || REPO_ROOT_DEFAULT;
  const foldY = Number.isFinite(opts.foldY) ? opts.foldY : 915;
  const fontFamilyMap = new Map(FONT_FACES.map((f) => [f.family, f]));
  let glyphmap = {};
  try { glyphmap = require(path.join(repoRoot, IONICONS_GLYPHMAP_REL)); } catch (_) { /* best-effort */ }

  const stats = { unknownTypes: {}, converterFallbacks: {} };
  const fontScale = Number.isFinite(opts.fontScale) ? opts.fontScale : 1;
  const ctx = { fontFamilyMap, ionicons: glyphmap, stats, svgDepth: 0, repoRoot, overlays: [], fontScale };

  const pageWidth = Number.isFinite(opts.width) ? opts.width : 412;
  const roots = Array.isArray(json) ? json : [json];
  const bodyHtml = roots.map((r) => renderNode(r, ctx)).join('') + ctx.overlays.join('');
  const estimatedHeightPx = 24 /* status-bar padding */
    + roots.reduce((sum, r) => sum + estimateNode(r, pageWidth), 0);

  const fontFaceCss = FONT_FACES.map((f) => `
    @font-face {
      font-family: "${f.family}";
      src: url("${fileUrl(path.join(repoRoot, 'assets', 'fonts', f.file))}") format("truetype");
      font-weight: ${f.weight};
      font-display: block;
    }`).join('\n');
  const ioniconsFaceCss = `
    @font-face {
      font-family: "Ionicons";
      src: url("${fileUrl(path.join(repoRoot, IONICONS_TTF_REL))}") format("truetype");
      font-display: block;
    }`;

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(opts.title || 'paper-render')}</title>
<style>
${fontFaceCss}
${ioniconsFaceCss}
* { font-synthesis: none; -webkit-font-smoothing: antialiased; }
html, body { margin: 0; padding: 0; }
body {
  background: ${opts.backgroundColor || (opts.theme === 'light' ? '#FAFAF7' : '#111110')};
  width: ${pageWidth}px;
  position: relative;
  font-family: "Inter-Regular";
}
#pr-page { padding-top: 24px; position: relative; box-sizing: border-box; width: ${pageWidth}px; }
/* The "Sample data" marker (LOC-768 item 4): one strip under the phone screen, outside it, the same on every preview frame. */
#pr-sample { box-sizing: border-box; width: ${pageWidth}px; padding: 10px 16px; background: #eceff1; border-top: 1px solid #b8bec4; color: #3d4349; font: 500 13px/1.3 "Inter-Medium", sans-serif; text-align: center; }
#pr-fold {
  position: absolute; left: 0; top: ${foldY}px; width: ${pageWidth}px; height: 0;
  border-top: 1px dashed #ff2d55; z-index: 100000; pointer-events: none;
}
${process.env.PAPER_RENDER_NO_FOLD === '1' ? '#pr-fold { display: none; }\n' : ''}${opts.phone ? '' : `/* A screen is at least one phone tall: its root (flex: 1) fills the viewport and the tab bar sits at the foot of it, as on a device. Longer content simply makes the page taller. */
#pr-page { display: flex; flex-direction: column; min-height: ${Number.isFinite(opts.minHeight) ? opts.minHeight : foldY}px; }
#pr-page > * { flex-shrink: 0; }
#pr-page > :nth-child(2) { margin-top: auto; }
`}${opts.phone ? `#pr-page { display: flex; flex-direction: column; height: ${Number(opts.phone.height)}px; overflow: hidden; }
#pr-page > * { flex-shrink: 0; }
#pr-page > :first-child { flex: 1 1 0%; min-height: 0; overflow: hidden; }
/* React Native's ScrollView is flexShrink 1 (the converter's default for a View is 0): in a phone-height page it gives way to a docked footer, and clips. */
#pr-page [data-pr-scroll] { flex-shrink: 1; min-height: 0; overflow: hidden; }
/* and every box that holds the scroll view may be shorter than its content too (a flex item's min-height is auto), so a docked column under it keeps its place. */
#pr-page div:has([data-pr-scroll]) { min-height: 0; }
#pr-fold { display: none; }
` : ''}#pr-fold::after {
  content: "fold"; position: absolute; right: 4px; top: 2px; font-family: monospace;
  font-size: 10px; color: #ff2d55; background: rgba(0,0,0,0.55); padding: 1px 4px; border-radius: 3px;
}
</style>
</head>
<body>
<div id="pr-page">${bodyHtml}</div>
${opts.sampleMarker ? '<div id="pr-sample">Sample data</div>\n' : ''}<div id="pr-fold"></div>
<script>
/* The page's real height, for shoot.js (read with --dump-dom): the layout is
   measured once the fonts are in, never estimated. */
window.addEventListener('load', function () {
  var done = function () {
    var page = document.getElementById('pr-page');
    var h = Math.ceil(Math.max(page.getBoundingClientRect().bottom, document.body.scrollHeight));
    document.documentElement.setAttribute('data-pr-height', String(h));
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(done); else done();
});
</script>
${opts.phone && (opts.phone.scrollToText || opts.phone.scrollTo === 'end') ? `<script>
(function () {
  var want = ${opts.phone.scrollToText ? JSON.stringify(String(opts.phone.scrollToText)) : 'null'};
  var view = document.querySelector('[data-pr-scroll]');
  var content = view && view.querySelector('[data-pr-scroll-content]');
  if (!content) return;
  if (want === null) {
    // Scrolled to the end: the content's foot meets the scroll view's foot (a short screen does not move).
    var overflow = content.getBoundingClientRect().height - view.getBoundingClientRect().height;
    content.style.transform = 'translateY(' + (-Math.max(0, overflow)) + 'px)';
    document.documentElement.setAttribute('data-pr-scrolled-by', String(Math.round(Math.max(0, overflow))));
    return;
  }
  var nodes = content.querySelectorAll('*');
  for (var i = 0; i < nodes.length; i += 1) {
    var el = nodes[i];
    if (el.children.length === 0 && el.textContent.trim() === want) {
      var offset = el.getBoundingClientRect().top - view.getBoundingClientRect().top - 36;
      content.style.transform = 'translateY(' + (-Math.max(0, offset)) + 'px)';
      return;
    }
  }
})();
</script>` : ''}
</body>
</html>`;

  return { html, stats: { ...stats, estimatedHeightPx } };
}

module.exports = { treeToHtml, FONT_FACES, flattenStyle, estimateNode };
