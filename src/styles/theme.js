import { fontFamily } from './fontFamily';
import { REDESIGN_ENABLED } from '../lib/redesign';

// Re-exported so a call site needing a specific Inter FACE gets it from the
// same `../styles/theme` import it already has, instead of a second import
// from './fontFamily'. Required by the weight axis below: on a custom font
// registered face-by-face (src/styles/fonts.js), `fontWeight` alone does not
// select another face, so any weight above regular must name its own family.
export { fontFamily };

// Base tokens. `colors` and `fontSize` are exported as MUTABLE objects so
// applyAccessibility() can swap values in place at app boot before any
// screen module evaluates its StyleSheet.create. After that point the
// values are effectively frozen (RN's StyleSheet.create copies primitives
// at creation time), so non-Reduce-Motion accessibility toggles require an
// app reload to fully take effect, see App.js for the boot-time apply,
// and SettingsScreen for the reload prompt after toggle.
//
// ── VOLYUME MATERIALS POLICY (E15 element 6, founder-approved 2026-07-03) ──
// Elevation is communicated by the SURFACE LADDER (background -> surface ->
// surfaceElevated -> surface2 -> surface3), not by shadow, in the dark
// theme; the light theme uses shadows as the primary elevation cue.
// BORDERS are the hairline definition: borderSubtle inside cards, border
// where a control needs a WCAG-contrast edge. TRANSLUCENCY + HAIRLINE
// BORDER is the signature material for docked/floating furniture (the
// mini-bar, the tab bar). BLUR is not used on Android and is not installed
// (expo-blur declined, Android-first rule); on iOS, blur may be introduced
// only per-surface and only after profiling on a mid-range device, never
// as a default. ONE surface in the app may carry a Skia glow (the Home
// Start button, E15 element 3); no other glow, gradient orb or bloom is
// permitted, with a single recorded exception (2026-07-09): shadow.glow, a
// brand-tinted soft shadow reserved for the three Pro-moment hero surfaces,
// applied only via that token, never inline. All surface motion uses the motion.* tokens; Reduce Motion
// flattens it. Chart verdict (E15 element 5, accepted): VolyumeChart is
// the app's one chart engine; no second engine (Victory et al.), no
// rebuild. Optional S-effort uplifts on record: a once-per-mount draw-in
// on the Analytics focal chart and the WeightTrendCard dashed goal band.
const baseColors = {
  // Core backgrounds, dark charcoal, not pure black.
  // Pure black (#000000) causes halation (blurring) for users with astigmatism.
  // #0D0D0D passes WCAG AAA against textPrimary/textSecondary while reducing eye strain.
  //
  // Elevation ladder (design premium audit 2026-05-30): the steps are
  // widened and given a barely-perceptible warm pull (blue channel a few
  // points below red/green) so layered surfaces read as distinct depths and
  // tie subtly to the amber brand, the way premium dark UIs separate
  // elevation by lightening each layer rather than relying on shadows.
  background: '#0D0D0D',
  surface: '#191917',          // 1st elevation: cards, sheets
  surfaceElevated: '#222220',  // nested cards / raised tier (new)
  surface2: '#2A2A27',         // inputs, chips, secondary cards
  surface3: '#343431',         // skeletons, fills, highest
  border: '#6E6E6E',       // 3.81:1 on background, meets WCAG 1.4.11 (3:1 for UI separators)
  borderLight: '#7A7A7A',  // 4.53:1 on background
  borderSubtle: '#2E2E2C', // hairline dividers INSIDE a card (low-contrast, not a card edge)

  // Primary accent, amber gold. `primary` is the bright amber for small
  // marks, icons, text and key data values; `primaryFill` is a slightly
  // deepened amber for large filled buttons, where the bright tone
  // optically vibrates on a dark background.
  primary: '#F5A623',
  primaryFill: '#E08C0B',
  primaryDim: '#B45309',
  primaryBg: 'rgba(245, 166, 35, 0.12)',
  // LOC-742 redesign: the amber MARKER (the active-tab bar, the ring's start
  // tick, the next-session circle). In the approved design amber is never a
  // text colour and never the only carrier of meaning, so it has its own
  // token: with the redesign flag on `primary` becomes the charcoal ink and
  // only `marker` stays amber. Same hex as `primary` in the default palette,
  // so adding it changes nothing there.
  marker: '#F5A623',
  markerTint: 'rgba(245, 166, 35, 0.12)',
  // Ink on an amber/coloured FILL (buttons, active chips, badges). Held
  // separate from `background` so a light theme can keep dark ink on the
  // bright amber fill (amber stays the fill in both modes; the ink on it is
  // always near-black). COMP-029 §4d: this replaces the ~124 `colors.background`
  // foreground sites that meant "dark ink on a coloured fill". In dark it is
  // value-identical to `background` (#0D0D0D), so the migration is a
  // zero-visual-diff change.
  onPrimary: '#0D0D0D',

  // Ink on the `error` FILL (the destructive button). Like onPrimary, held
  // separate from textPrimary so the light theme keeps a light ink on the
  // dark-red fill instead of flipping to dark ink (which fails contrast on red,
  // audit U-F-1). White in every palette: zero-diff in dark (destructive already
  // rendered white via textPrimary) and the fix in light. The applicable WCAG
  // bar is 4.5:1 (AX-06): the destructive label is 13/16px semibold, which is
  // not "large text", so `errorFill` (below) is the fill chosen to clear it.
  onError: '#FFFFFF',

  // Semantic status. warning is Okabe-Ito yellow (#F0E442), retuned off the
  // amber axis (COMP-027): the old #FFC107 sat ~7 deg from brand amber
  // #F5A623, so a 'watch' status mark and an amber action chip weren't
  // reliably distinguishable, worst under the CVD palette where both are
  // kept. Okabe-Ito yellow is the same hue in the default and CVD palettes
  // and markedly lighter than both amber and the red, satisfying the
  // accessible-traffic-light luminance rule. Consumed via stateColors.watch.
  success: '#4CAF50',
  successBg: 'rgba(76, 175, 80, 0.15)',
  warning: '#F0E442',
  warningBg: 'rgba(240, 228, 66, 0.15)',
  error: '#F44336',
  errorBg: 'rgba(244, 67, 54, 0.15)',
  // AX-06 (launch accessibility audit 2026-07-12): the destructive BUTTON
  // fill, held separate from the `error` INK. `error` (#F44336) is correct as
  // a red ink on the dark background, but as a button fill under white
  // `onError` ink it is only 3.68:1 -- and the destructive label is 13/16px
  // semibold, which is NOT WCAG "large text", so the bar is 4.5:1, not 3:1.
  // This deeper red clears 4.5:1 with white (5.58:1) while `error` stays bright
  // for text/icons. Light inherits this value (its own `error` was already
  // #C62828); the CVD palettes override it with a deeper magenta below.
  errorFill: '#C62828',

  // Text/icon ink reserved for rendering ON the matching `*Bg` tint (status
  // pills, banners) rather than on a flat background, analogous to how
  // `onPrimary`/`onError` are the ink for text on a FILL colour (design
  // usability audit 2026-07-09, AY-2, founder decision D7). `successBg`/
  // `errorBg` are semi-transparent tints, so their rendered colour depends on
  // whatever surface they sit over; the flat `success`/`error` inks fail
  // 4.5:1 body text once composited on a raised Card (`surface` and above).
  // These values are chosen to clear >=4.5:1 against their own `*Bg` tint
  // composited on EVERY surface-ladder step (background..surface3), so a
  // badge is safe at any elevation, verified in theme.test.js. `warning` is
  // not given one: `warningBg` already clears 4.5:1 at every elevation in
  // both themes (Okabe-Ito yellow is bright enough).
  onSuccessBg: '#77C27A',
  onErrorBg: '#F88A82',

  // Text hierarchy
  textPrimary: '#FFFFFF',  // 19.44:1 on bg, AAA
  textSecondary: '#9E9E9E', // 7.25:1 on bg, AAA body, AA on raised surfaces
  textMuted: '#9C9C9C',    // 7.08:1 on bg, AAA at body-text bar; >=4.54:1 on every surface (AA)
  textDisabled: '#727272', // 4.04:1 on bg, disabled state only, no WCAG body-text requirement

  // Tab bar
  tabBar: '#111111',
  tabBarBorder: '#222222',
  inputBg: '#1E1E1E',

  // Trophy tier
  gold: '#FFD700',

  // Brand-locked OAuth button colours per Apple's Sign in with Apple
  // guidelines. Not part of the visual system; required for store
  // approval. Use these instead of inline hex literals so the "no
  // hardcoded hex" rule stays absolute.
  appleBtnBg: '#000000',
  appleBtnText: '#FFFFFF',

  // Camera chrome (viewfinder surround). True black is correct behind a live
  // camera preview in BOTH themes, so like appleBtnBg it is deliberately not
  // overridden by the light palette. Tokenised (design audit 03, D0) so the
  // "no hardcoded hex" rule stays absolute in the scanner screens.
  camera: '#000000',
  // Words drawn on the camera surround (the scanner's hints and links on their scrim pills). The surround is true
  // black in both themes, so its words are white in both; `onPrimary` (the cream button's dark ink under Graphite)
  // drew them dark on black (design audit 2026-12-19, round 2).
  onCamera: '#FFFFFF',

  // Decorative chip backing (e.g. ScreenHeader's brand-mark V) that is meant
  // to stay a fixed black backing in BOTH themes, same theme-invariant shape
  // as `camera`/`appleBtnBg` above. Split out as its own token (design
  // usability audit 2026-07-09, AC-7) because `ScreenHeader.js` was borrowing
  // `colors.camera` — a narrowly-scoped, semantically-named token reserved
  // for the live-viewfinder surround — for an unrelated decorative chip.
  // Same value as `camera`, so this is a pure rename: zero visual change.
  chipInk: '#000000',

  // Celebration particle colours (PRCelebration confetti). Fixed festive hues
  // on the dark celebration scrim in both themes; never used as semantic
  // status. Tokenised from the two remaining raw hexes (design audit 03, D0).
  celebrationEmber: '#FF6B35',
  celebrationViolet: '#9C27B0',

  // Chart tokens
  chartLine: '#F59E0B',
  chartFill: 'rgba(245, 158, 11, 0.08)',

  // Macro CATEGORY colours (the food macro bars). Founder decision 2026-06-29
  // (MFP-style per-macro hue), superseding the 2026-05-29 mono-amber bars. These
  // identify WHICH macro a bar is — they are NOT adherence colours and never
  // change on hit/miss, so a coloured bar never reads as "good/bad" (the overall
  // calorie RING stays adherence-neutral amber, see bandColour). Drawn from the
  // Okabe-Ito CVD-safe family so they stay distinguishable under deuteranopia
  // without a separate CVD table; none is the traffic-light green/red used by
  // stateColors. Protein keeps the brand amber (it is the hero macro); fibre is
  // a quiet neutral (the "bonus" macro, no upper-bound pressure).
  // Note: macroCarb is value-identical to the CVD-palette `success` token
  // (darkCVD.success #56B4E9). That is benign — the macro tints deliberately
  // sit outside the CVD modifier tables, and no success/state mark co-renders in
  // the food macro card, so a carbs bar and an on-track mark never appear together.
  macroProtein: '#F5A623', // amber (brand / primary)
  macroCarb:    '#56B4E9', // Okabe-Ito sky blue
  macroFat:     '#C792EA', // soft violet (distinct from the CVD error reddish-purple)
  macroFibre:   '#9E9E9E', // neutral grey

  // One scrim for every dimmed surface (modal / sheet / menu backdrop) so
  // backdrop darkness is consistent app-wide. Replaces the ad-hoc
  // rgba(0,0,0,x) and '#000' literals that drifted between 0.4 and 0.65.
  scrim: 'rgba(0, 0, 0, 0.55)',

  // D214 (progress, recovery heatmap and consistency audit, 2026-10-01): the
  // recovery figure's one hue. A muscle still recovering fills with this at
  // graded intensity (solid under 50% recovered, alpha.half to 74%,
  // alpha.edge with a solid outline to 89%); recovered muscles take the
  // quiet surface3 fill and untrained ones no fill with a dashed hairline.
  // A warm terracotta, deliberately neither the amber (an action) nor the
  // error red (something to act on): a recovering muscle is the ordinary
  // state after good training, never a warning. Intensity, not hue, carries
  // the reading, so the colour-blind-safe tables keep this token. 5.9:1 on
  // surface in dark; the light value is 5.4:1 on white (theme.test.js).
  recovery: '#E8735A',
  // D214: the volume heatmap's "Just enough" band (status 'minimum') gets its
  // own token. It used to resolve through stateColors.info, which is
  // macroCarb, and macroCarb is kept OUT of the colour-blind-safe tables by
  // design (a nutrition category hue), so under that palette "Just enough"
  // and "In range" (CVD success, the same sky blue) drew identically. Same
  // hex as before in the default and light palettes (no visual change for
  // anyone else); the CVD tables below give it a distinct, darker Okabe-Ito
  // blue so lightness tells the two bands apart.
  volumeMinimum: '#56B4E9',
  // Item 14: the volume figure's fourth tone ("Very high", beyond the studied
  // range). Its own token so it no longer shares macroCarb's blue with the
  // "building" tone. Violet: not red (nothing about extra sets is an error), not
  // orange (that is the brand accent) and not the warning yellow. It is far from
  // the blue, green and grey tones in all four palettes, including as a
  // colour-blind reader sees them (theme.test.js pins the distances).
  volumeBeyond: '#A78BFA',
};

export const colors = { ...baseColors };

// ─── COMP-029 light theme ──────────────────────────────────────────────────
// Token-derived light counterpart of baseColors (blueprint §4a). Only tokens
// that differ from dark are listed; anything omitted keeps its dark value
// (onPrimary stays #0D0D0D ink, primaryDim #B45309 works both sides, the Apple
// OAuth colours are brand-locked). Every ratio is computed (WCAG 2.x) and
// asserted in theme.test.js so the light table can never silently drift below
// its bar. Brand note: the darkened amber ink (#8A5200) and the light hues need
// the founder's on-device sign-off before public release (blueprint risk #3).
const lightColors = {
  background: '#FAFAF7',       // warm near-white, not #FFFFFF (glare; lets white cards register)
  surface: '#FFFFFF',          // cards/sheets, separated by shadow + borderSubtle
  surfaceElevated: '#F6F6F1',  // nested cards (inset darkens on light)
  surface2: '#EFEFEA',         // inputs, chips
  surface3: '#E7E7E1',         // skeletons, fills, highest emphasis
  border: '#8F8F8B',           // 3:1+ on surface/bg (WCAG 1.4.11)
  borderLight: '#767672',      // ~4.5:1
  borderSubtle: '#E4E4DF',     // hairline inside cards (low-contrast by role)
  primary: '#8A5200',          // amber INK, >=4.5:1 on every surface
  primaryFill: '#F5A623',      // the bright brand amber is the fill on light (ink = onPrimary)
  primaryBg: 'rgba(245, 166, 35, 0.18)',
  // COMP-029 NOTE: dark `warning` is Okabe-Ito yellow #F0E442 (post-COMP-027
  // retune); the blueprint table predates that. This is a darkened yellow-olive
  // that clears 4.5:1 on light AND stays distinct from the amber `primary` ink
  // (the COMP-027 watch-vs-amber separation). Pending founder brand sign-off.
  warning: '#6E6300',
  warningBg: 'rgba(240, 228, 66, 0.18)',
  success: '#2E7D32',
  successBg: 'rgba(46, 125, 50, 0.12)',
  error: '#C62828',
  errorBg: 'rgba(198, 40, 40, 0.10)',
  // Text/icon ink for text ON the `*Bg` tint (see baseColors comment, AY-2/
  // D7). Darkened further than the flat `success`/`error` inks so the light
  // theme's "Fresh" pill etc. clear 4.5:1 at every surface-ladder step,
  // where the flat ink fails even on the plain screen background.
  onSuccessBg: '#266729',
  onErrorBg: '#AE2323',
  textPrimary: '#1A1A18',      // warm ink, AAA
  textSecondary: '#555553',    // ~7.5:1
  textMuted: '#5C5C5A',        // >=5.5:1 on every surface
  textDisabled: '#8E8E8B',     // disabled-only role, no body bar
  tabBar: '#FFFFFF',
  tabBarBorder: '#E4E4DF',
  inputBg: '#EFEFEA',
  gold: '#8A6D00',             // trophy INK (bright gold is a fill, keeps onPrimary)
  chartLine: '#B45309',        // clears the 3:1 non-text graphical bar
  chartFill: 'rgba(180, 83, 9, 0.10)',
  // Macro CATEGORY colours, darkened for the light track (≥3:1 graphical on the
  // light surface2). Same hue families as dark; pending the same light-theme
  // brand sign-off as the rest of lightColors.
  macroProtein: '#B45309', // amber ink (matches the light chart amber)
  macroCarb:    '#1E78B4', // deeper blue
  macroFat:     '#8E5BC7', // deeper violet
  macroFibre:   '#6E6E6E', // neutral grey
  scrim: 'rgba(0, 0, 0, 0.45)',
  // D214: the recovery hue darkened for the light surface (5.4:1 on white,
  // 5.2:1 on the background) and the "Just enough" blue matched to the light
  // macroCarb value it replaced (4.8:1 on white).
  recovery: '#B5472F',
  volumeMinimum: '#1E78B4',
  volumeBeyond: '#6D3FC0', // item 14: violet ink, 6.7:1 on white
};

// Higher-contrast and colour-blind-safe modifier tables, now theme-keyed
// (blueprint §4b). The dark tables reproduce the previous inline values exactly
// (zero behavioural change for existing HC/CVD users); the light tables apply
// the same proportional lift / the same Okabe-Ito hue families darkened for a
// light surface.
const darkHC = {
  textSecondary: '#D0D0D0',
  textMuted:     '#C8C8C8',
  textDisabled:  '#8E8E8E',
  border:        '#999999',
  borderLight:   '#AAAAAA',
};
const lightHC = {
  textSecondary: '#3D3D3B',
  textMuted:     '#4A4A48',
  textDisabled:  '#6E6E6B',
  border:        '#5C5C5A',
  borderLight:   '#4A4A48',
};
const darkCVD = {
  success:   '#56B4E9',
  successBg: 'rgba(86, 180, 233, 0.15)',
  error:     '#CC79A7',
  errorBg:   'rgba(204, 121, 167, 0.15)',
  // AX-06: white ink on the CVD pink (#CC79A7) is only 2.89:1 as a button
  // fill; this deeper magenta clears 4.5:1 (5.36:1) while keeping the CVD hue.
  errorFill: '#9C4D76',
  // On-tint ink (AY-2/D7) re-derived for the CVD hue swap above: without
  // these, a colour-blind-safe user would still get the DEFAULT (green/red)
  // onSuccessBg/onErrorBg ink sitting on the swapped blue/pink tint, which
  // is both a colour mismatch and, for the error case, a fresh contrast
  // fail. Same >=4.5:1-at-every-elevation method as the base tokens.
  onSuccessBg: '#6ABDEC',
  onErrorBg:   '#DA9FC0',
  // D214: "Just enough" must not share CVD success's sky blue. Okabe-Ito
  // Item 14: now the Okabe-Ito bluish green (5.2:1 on surface), a different HUE
  // from the swapped success sky blue, not only a darker one.
  volumeMinimum: '#009E73',
};
const lightCVD = {
  // LOC-1095 (LOC-1098 ruling A): the Okabe-Ito blue #0072B2 and bluish green
  // #009E73 darkened by one uniform RGB scale (hue unchanged) so each clears
  // 4.5:1 on every redesign surface step (surface3 #DFE1E2 is the lowest: 4.56
  // and 4.59), the LOC-873 text bar, while keeping the LOC-1024 colour-blind
  // gaps (success to error at least 62.8, "just enough" to success at least
  // 49.1 under normal, protan and deutan vision).
  success:   '#0068A3',
  successBg: 'rgba(0, 104, 163, 0.10)',
  error:     '#9C4D76',
  errorBg:   'rgba(156, 77, 118, 0.10)',
  // AX-06: same deeper magenta as the button fill (already 5.36:1 with white).
  errorFill: '#9C4D76',
  onSuccessBg: '#006096',
  onErrorBg:   '#854164',
  // D214: light CVD success is the Okabe-Ito blue, so "Just enough" takes
  // the Okabe-Ito bluish green, darkened as above (6.03:1 on white).
  volumeMinimum: '#007152',
};

// ─── LOC-742 redesign: the one light palette ───────────────────────────────
// Ported from the approved preview kit tokens (tag loc742-samples, 2191512818,
// src/preview/kit/tokens.js; implementation plan section 3, Step 1) and laid
// over the existing token NAMES, so every screen, component and test that
// reads a colour token keeps working and picks the new look up with no edit.
// Owner ruling D1: the redesign is LIGHT ONLY. Used only while
// REDESIGN_ENABLED (src/lib/redesign.js) is true; the tables above are
// untouched while it is false.
//
// Rules written into the values (design system doc, `For the owner`):
//  - amber is a MARKER, never a text colour and never the only carrier of
//    meaning. `primary`, which many screens use as an ink for text, icons and
//    links, is therefore the charcoal; the amber lives in `marker` only;
//  - one charcoal fill per screen: `primaryFill` is the charcoal, `onPrimary`
//    is white on it;
//  - the control outline is `#7A8187` (>= 3:1 on white, on surface and on both grey steps
//    `line` and `track`; it was `#858B91`, which fell to 2.81 and 2.62 on those two, F-313);
//    the hairline `line` is decoration and is not;
//  - the macro bars are one ink, named by their labels, not by hue.
// Status colours (success, warning, error and their tints, trophy, recovery,
// volume bands) keep the existing light values: the design system defines no
// others and a status must stay readable without amber.
const designColorLight = Object.freeze({
  ink: '#191B1E',
  muted: '#5C6269',
  line: '#E7E8E9',
  // Round 4 (P-001/Y-001, 2026-12-20): `rule`, the hairline between list rows on the page, was `line` (#E7E8E9, 1.1:1 on white).
  // #C0C3C6 is 1.77:1 on white and 1.62:1 on the panel, the same tone as `lineInPanel`. Light only: dark has no `rule` and
  // keeps `line`. (`line` itself is also the surface2 fill, so it stays.)
  rule: '#C0C3C6',
  // Light audit T-007: the hairline inside a panel was #DEDFE0 (1.22:1 on the #F4F5F5 panel). #D3D5D7 is 1.35:1 on the
  // panel and 1.5:1 on white: still quiet decoration, but visible (dark's divider is 1.2:1 on its panel and sits on a dark ground).
  // Round 3 light audit (Y-001): darkened again to #C0C3C6, 1.62:1 on the panel and 1.77:1 on white (a low-vision reader
  // now sees the row structure); the ring track below keeps the old tone, so rings are unchanged.
  // Round 7 (LP7-002, 2026-12-20): #B0B4B8, 1.9:1 on the panel and 2.1:1 on white (was #C0C3C6, 1.62:1).
  lineInPanel: '#B0B4B8',
  surface: '#F4F5F5',
  paper: '#FFFFFF',
  amber: '#F5A623',
  outline: '#7A8187',
  outlineQuiet: '#CFD1D3',
  track: '#DFE1E2',
  // Round 2 (U-005): the ring track is the panel hairline tone, so an empty or part-filled ring shows on the panel.
  ringTrack: '#D3D5D7',
  // Round 3 light audit (Y-002, Y-003), light palette only: the meter family, for a bar drawn on a panel. `meterTrack`
  // 1.62:1 on the panel (the pale track was 1.2:1); `meterRange` 3.07:1, the typical-range stretch; `meterBand` 4.52:1, the
  // target band; `meterMarker` the ink bullet, 3.5:1 on the band. Dark has none and keeps its own track and ink.
  meterTrack: '#C0C3C6',
  meterRange: '#878D93',
  // Round 4 (P-002/Y-002, 2026-12-20): the band is drawn ON the range stretch (#878D93), where #6B7177 was 1.4:1; #383D42 is 3.2:1
  // against it (the bullet, ink, is 1.7:1 on the band and 5:1 on the range either side).
  meterBand: '#383D42',
  meterMarker: '#191B1E',
  amberTint: '#FFF4DF',
  // Round 2 light audit (U-003, U-004, U-005), light palette only. `panelEdge`: the 1 px hairline round a grey panel,
  // so it separates from the white page (1.5:1 on white; the panel fill alone is 1.09:1). `switchOff`: the OFF track of a
  // switch, 3.07:1 on the #F4F5F5 panel (the pale track was 1.2:1) with a white knob (3.35:1 on it). `amberGraphic`: the
  // amber for a ring, bar or fill on a light surface, 3.76:1 on the panel and 4.1:1 on white (bright amber is 1.9:1).
  // Round 4 (P-001, 2026-12-20): #A0A6AC, 2.4:1 on white (was #CFD1D3, 1.5:1) and 2.2:1 on the panel, so the edge reads.
  // Round 5 (LP-001, 2026-12-20): #8C9298 is 3.2:1 on white and 2.9:1 on the panel (the card edge is a UI boundary, WCAG 1.4.11).
  // Round 7 (LP7-001, 2026-12-20): #7D8389, 3.5:1 on the panel and 3.8:1 on white (was #8C9298, 2.9:1 on the panel).
  // Round 8 (lead ruling, 2026-12-20): a panel is a container, not a control, so it needs no 3:1 edge. ONE quiet edge for
  // every light panel (Card, hero, prompt, form band, nested card, sheet card): #D6D9DC, 1.4:1 on white, with the panel fill.
  // `panelEdgeWidth` is 1 in light and 0 in dark (a module-scope style can read both, as `selectedEdge`). Controls keep
  // `outline` (#7A8187, 3.6:1): they never read `panelEdge`.
  panelEdge: '#D6D9DC',
  panelEdgeWidth: 1,
  // Round 8: the OFF track is a control, so it takes the control outline grey: #7A8187, 3.6:1 on the panel (was #878D93, 3.07:1).
  switchOff: '#7A8187',
  amberGraphic: '#B06F00',
  // Macro category colours on the Nutrition day card (founder, 26 Dec 2026; the hues are the 29 June 2026 macro colours).
  // They say WHICH macro an arc or bar is, never good or bad; protein keeps the graphic amber.
  // Protein is teal here (founder, 26 Dec 2026): amber is the calories, on the Remaining ring and the Calories bar alike.
  proteinGraphic: '#0F7F6B',
  carbGraphic: '#1E78B4',
  fatGraphic: '#8E5BC7',
  scrim: 'rgba(25, 27, 30, 0.33)',
  onInk: '#FFFFFF',
  // Quiet "done" mark (a ticked set, a completed workout): the ink fill with a white tick, as drawn.
  doneFill: '#191B1E',
  onDone: '#FFFFFF',
  // The glyph on an amber fill, and the amber glyph on the primary fill: as drawn (ink, amber).
  onAmber: '#191B1E',
  markerOnPrimary: '#F5A623',
  // The notification dot (the tab bar's Coach dot): the ink fill, as drawn.
  dot: '#191B1E',
  // A chosen box or the best-set tile: the heavier ink edge, as drawn.
  selectedEdge: 2,
  selectedEdgeColor: '#191B1E',
});
// Graphite: the DARK palette of the same design (owner order 18 Dec 2026, which
// supersedes ruling D1 "light only": two palettes, dark by default, light chosen
// in Settings). Three surface steps only: background #1B1B19, card #262623,
// raised and input #30302C (owner-given); every other value is derived.
// Warm-neutral greys (never blue). The brightest thing on a screen is the one
// cream primary button (`cream`, brighter than the warm off-white `ink`). Amber
// stays a MARKER. Contrast (WCAG 2.x) on background / card / raised:
// ink 13.9 / 12.2 / 10.6; muted 7.3 / 6.4 / 5.6; outline 4.8 / 4.2 / 3.7 (the
// control bar is 3:1); cream with `onInk` ink 14.3. `line` is a quiet hairline
// (decoration, not a control edge); `track` is the one track tone (rings, bars,
// gridlines, skeletons). Elevation is the surface step plus outline, never a shadow.
const designColorDark = Object.freeze({
  ink: '#EAE6DD',
  cream: '#F2E9DA',
  muted: '#ADA89C',
  line: '#2C2C28',
  lineInPanel: '#33332F',
  surface: '#262623',
  paper: '#1B1B19',
  raised: '#30302C',
  amber: '#F5A623',
  amberGraphic: '#F5A623',
  proteinGraphic: '#4EC9B0',
  carbGraphic: '#56B4E9',
  fatGraphic: '#C792EA',
  outline: '#8A867B',
  outlineQuiet: '#45453F',
  track: '#3A3A35',
  ringTrack: '#3A3A35',
  amberTint: '#3F2E12',
  scrim: 'rgba(12, 10, 6, 0.6)',
  onInk: '#1B1B19',
  // Done is quiet: the track tone with an off-white tick (the one cream thing on a screen is the primary action).
  doneFill: '#3A3A35',
  onDone: '#EAE6DD',
  // Graphite ink on amber; on the cream primary fill the amber glyph is a deep amber (4.05:1 on #F2E9DA; plain
  // amber was 1.9:1).
  onAmber: '#1B1B19',
  markerOnPrimary: '#A85F00',
  // The notification dot is amber, a marker.
  dot: '#F5A623',
  // A chosen box and the best-set tile: a 1 px amber edge (on the amber tint for a chosen box).
  selectedEdge: 1,
  selectedEdgeColor: '#F5A623',
});

// The palette the app resolved at boot (applyAccessibility). The static
// `designColor` below reads it through getters, so a module-level StyleSheet
// built after boot gets the right palette in either appearance, and the object
// stays frozen. Dark until a boot says otherwise (the default); the app always
// boots through applyAccessibility before any screen module loads.
let activeDesign = designColorDark;
const designColor = Object.freeze({
  get ink() { return activeDesign.ink; },
  get cream() { return activeDesign.cream ?? activeDesign.ink; },
  get muted() { return activeDesign.muted; },
  get line() { return activeDesign.line; },
  get lineInPanel() { return activeDesign.lineInPanel; },
  get rule() { return activeDesign.rule ?? activeDesign.line; },
  get surface() { return activeDesign.surface; },
  get paper() { return activeDesign.paper; },
  get raised() { return activeDesign.raised ?? activeDesign.surface; },
  get amber() { return activeDesign.amber; },
  // Amber for a ring, bar or fill (round 2, U-005): the same amber in dark, the deeper 3:1 amber in light.
  get amberGraphic() { return activeDesign.amberGraphic; },
  get proteinGraphic() { return activeDesign.proteinGraphic; },
  get carbGraphic() { return activeDesign.carbGraphic; },
  get fatGraphic() { return activeDesign.fatGraphic; },
  // Round 2 (U-003, U-004): light-only panel hairline and switch OFF track; dark has no edge and uses its track tone.
  get panelEdge() { return activeDesign.panelEdge ?? activeDesign.surface; },
  // Round 8: the one panel edge's width: 1 in light, 0 in dark (dark panels have no edge, so no layout change).
  get panelEdgeWidth() { return activeDesign.panelEdgeWidth ?? 0; },
  get switchOff() { return activeDesign.switchOff ?? activeDesign.track; },
  get outline() { return activeDesign.outline; },
  get outlineQuiet() { return activeDesign.outlineQuiet; },
  get track() { return activeDesign.track; },
  get ringTrack() { return activeDesign.ringTrack; },
  // Round 3 (Y-002, Y-003): light-only meter family; undefined in dark, where a bar keeps its own track and ink.
  get meterTrack() { return activeDesign.meterTrack; },
  get meterRange() { return activeDesign.meterRange; },
  get meterBand() { return activeDesign.meterBand; },
  get meterMarker() { return activeDesign.meterMarker; },
  get amberTint() { return activeDesign.amberTint; },
  get scrim() { return activeDesign.scrim; },
  get onInk() { return activeDesign.onInk; },
  get doneFill() { return activeDesign.doneFill; },
  get onDone() { return activeDesign.onDone; },
  get onAmber() { return activeDesign.onAmber; },
  get markerOnPrimary() { return activeDesign.markerOnPrimary; },
  get dot() { return activeDesign.dot; },
  get selectedEdge() { return activeDesign.selectedEdge; },
  get selectedEdgeColor() { return activeDesign.selectedEdgeColor; },
});


const redesignColors = Object.freeze({
  background: designColorLight.paper,
  surface: designColorLight.surface,
  surfaceElevated: designColorLight.paper,
  surface2: designColorLight.line,
  surface3: designColorLight.track,
  border: designColorLight.outline,
  borderLight: designColorLight.outline,
  borderSubtle: designColorLight.lineInPanel,
  primary: designColorLight.ink,
  primaryFill: designColorLight.ink,
  primaryDim: designColorLight.muted,
  primaryBg: 'rgba(25, 27, 30, 0.06)',
  marker: designColorLight.amber,
  markerTint: designColorLight.amberTint,
  onPrimary: designColorLight.onInk,
  textPrimary: designColorLight.ink,
  textSecondary: designColorLight.muted,
  textMuted: designColorLight.muted,
  textDisabled: designColorLight.outline,
  tabBar: designColorLight.paper,
  // Round 5 (LP-001): the tab bar's top rule is the page rule (1.77:1 on white), not the 1.1:1 hairline fill tone.
  tabBarBorder: designColorLight.rule,
  inputBg: designColorLight.surface,
  chartLine: designColorLight.ink,
  chartFill: 'rgba(25, 27, 30, 0.08)',
  macroProtein: designColorLight.ink,
  macroCarb: designColorLight.ink,
  macroFat: designColorLight.ink,
  macroFibre: designColorLight.muted,
  scrim: designColorLight.scrim,
  // LOC-861 (F-315): the warning ink moves away from the trophy ink (`gold`,
  // #8A6D00). With the amber ink retired from text, those two olive-yellow inks
  // were the pair a colour-blind user could not tell apart (6.5 apart under
  // protanopia, CIE76). This darker olive is at least 13 from gold, error and
  // success under normal, protan and deutan vision (pinned in
  // designSystemRules.test.js), and clears 7:1 on white. A warning is still
  // carried by its words and a glyph, never by this colour alone.
  warning: '#574D00',
  // LOC-873 (F-312, F-313): the three status inks that fell under the bar on the grey
  // steps (surface2 `#E7E8E9`, surface3 `#DFE1E2`), each darkened by the smallest step
  // that clears it with the hue unchanged (HSL lightness only): error `#C62828` was 4.29
  // on surface3, success `#2E7D32` was 4.18 and 3.91, and the volume "building" blue
  // `#1E78B4` (read as badge text by CoachReviewScreen) was 3.89 and 3.64. Now every one
  // is at least 4.5:1 on all five surfaces, and `border` (above) at least 3:1. The base
  // light table above is the flag-off palette and is unchanged. The tints (`errorBg`,
  // `successBg`) and `errorFill` keep their values: they are fills, not ink.
  error: '#BF2727',
  // LOC-1024 (F-314, F-368): the one palette is the colour-vision-safe one.
  // Success was a green (#2E7D32) that sat 1.10:1 from the error red and was
  // told apart by hue alone, which a red-green colour-blind user cannot do,
  // and the safe palette that fixes it was an opt-in switch that was off. The
  // success family is now the Okabe-Ito blue the opt-in palette already used
  // (lightCVD), with its bluish-green "just enough" band so the bands still
  // differ from success. Error keeps its red: blue against red stays apart
  // under normal, protan and deutan vision (pinned in designSystemRules.test.js).
  // A status is still carried by its words and a glyph, never by hue alone.
  success: lightCVD.success,
  successBg: lightCVD.successBg,
  onSuccessBg: lightCVD.onSuccessBg,
  volumeMinimum: lightCVD.volumeMinimum,
});

// Graphite colours under the same token names as `redesignColors`: every key of
// the light table is here (a test pins it), plus the status and trophy tokens the
// light table takes from `lightColors`, which are light-tuned and so are given
// dark values here. Status inks are calm (no neon), each at least 4.5:1 on the
// background, the card and the raised step, and apart from one another under
// protan and deutan vision (pinned in designSystemRules.test.js and theme.test.js).
// A status is still carried by its words and a glyph, never by colour alone.
const redesignColorsDark = Object.freeze({
  background: designColorDark.paper,
  surface: designColorDark.surface,
  surfaceElevated: designColorDark.surface,
  surface2: designColorDark.raised,
  surface3: designColorDark.track,
  border: designColorDark.outline,
  borderLight: designColorDark.outline,
  borderSubtle: designColorDark.line,
  primary: designColorDark.ink,
  primaryFill: designColorDark.cream,
  primaryDim: designColorDark.muted,
  primaryBg: 'rgba(234, 230, 221, 0.08)',
  marker: designColorDark.amber,
  markerOnPrimary: designColorDark.markerOnPrimary,
  markerTint: designColorDark.amberTint,
  onPrimary: designColorDark.onInk,
  textPrimary: designColorDark.ink,
  textSecondary: designColorDark.muted,
  textMuted: designColorDark.muted,
  textDisabled: '#7D796F',
  tabBar: designColorDark.paper,
  tabBarBorder: designColorDark.line,
  inputBg: designColorDark.raised,
  chartLine: designColorDark.ink,
  chartFill: 'rgba(234, 230, 221, 0.10)',
  macroProtein: designColorDark.ink,
  macroCarb: designColorDark.ink,
  macroFat: designColorDark.ink,
  macroFibre: designColorDark.muted,
  scrim: designColorDark.scrim,
  warning: '#CCBD4C',
  warningBg: 'rgba(204, 189, 76, 0.14)',
  error: '#E8888F',
  errorBg: 'rgba(232, 136, 143, 0.14)',
  errorFill: '#A23541',
  onError: '#F2E9DA',
  onErrorBg: '#F2A3AA',
  success: '#AAD2F0',
  successBg: 'rgba(170, 210, 240, 0.14)',
  onSuccessBg: '#B8DAF3',
  volumeMinimum: '#6EB464',
  volumeBeyond: '#AAAAD2',
  recovery: '#E8957B',
  gold: '#F2C58A',
});

// Inter at the three weights the design uses: 600 headings, values and
// buttons; 500 labels; 400 body. Nothing heavier, no second typeface.
const designFace = Object.freeze({
  regular: fontFamily.regular,
  medium: fontFamily.medium,
  semibold: fontFamily.semibold,
});

const designLine = (size, ratio) => Math.round(size * ratio);

/**
 * The design's type roles. Sizes and tracking are the approved prototype's;
 * line heights are its ratios as absolute numbers. `cap` is the largest
 * system text scale a role honours, from `fontScaleCaps` (D104-1): reading
 * text and figures 2.0x, screen titles 2.0x (LOC-1024,
 * F-310), fixed-column tab labels and switch segments 1.15x. A figure honours 2.0 like the label beside
 * it, so it is never smaller than its own label at large text (review item 3).
 * Defined after `fontScaleCaps` below.
 */
function buildDesignText(cap) {
  const t = (family, size, ratio, extra) => ({
    fontFamily: family, fontSize: size, lineHeight: designLine(size, ratio), ...extra,
  });
  return Object.freeze({
    screenTitle: t(designFace.semibold, 25, 1.2, { letterSpacing: -0.9, cap: cap.reading }),
    pageTitle: t(designFace.semibold, 24, 1.24, { letterSpacing: -0.75, cap: cap.reading }),
    subject: t(designFace.semibold, 26, 1.18, { letterSpacing: -1.03, cap: cap.reading }),
    section: t(designFace.semibold, 18, 1.25, { letterSpacing: -0.4, cap: cap.reading }),
    sheetTitle: t(designFace.semibold, 22, 1.25, { letterSpacing: -0.5, cap: cap.reading }),
    big: t(designFace.semibold, 28, 1.15, { letterSpacing: -0.85, cap: cap.reading, tabular: true }),
    bigCompact: t(designFace.semibold, 22, 1.2, { letterSpacing: -0.6, cap: cap.reading, tabular: true }),
    stat: t(designFace.semibold, 30, 1.15, { letterSpacing: -0.9, cap: cap.reading, tabular: true }),
    value: t(designFace.semibold, 17, 1.25, { letterSpacing: -0.35, cap: cap.reading, tabular: true }),
    valueSmall: t(designFace.semibold, 15, 1.35, { letterSpacing: -0.2, cap: cap.reading, tabular: true }),
    label: t(designFace.medium, 15, 1.35, { cap: cap.reading }),
    labelStrong: t(designFace.semibold, 15, 1.35, { cap: cap.reading }),
    body: t(designFace.regular, 15, 1.45, { cap: cap.reading }),
    eyebrow: t(designFace.medium, 14, 1.4, { cap: cap.reading }),
    sub: t(designFace.regular, 14, 1.45, { cap: cap.reading }),
    detail: t(designFace.regular, 13, 1.45, { cap: cap.reading }),
    detailSmall: t(designFace.regular, 12, 1.45, { cap: cap.reading }),
    action: t(designFace.semibold, 14, 1.3, { cap: cap.reading }),
    link: t(designFace.medium, 13, 1.3, { cap: cap.reading }),
    button: t(designFace.semibold, 16, 1.25, { cap: cap.reading }),
    // S1: five tabs leave room for 11. Chrome sized to a fixed column, capped
    // at 1.15 so five labels never touch at 360 wide and 2.0x text, and kept on
    // one row as the approved kit draws them (LOC-882 ruling, 17 Dec: the
    // LOC-1024 two-row wrap was never approved by the owner).
    tab: t(designFace.medium, 11, 1.15, { cap: cap.numeral }),
    tabActive: t(designFace.semibold, 11, 1.15, { cap: cap.numeral }),
    // Chart axis labels (value gutter and day row). Drawn by react-native-svg,
    // which does not follow the phone's text size, so the size is fixed and
    // the gutter is sized from it (VolyumeChart, review items 45, 57, 58).
    axisLabel: t(designFace.regular, 11, 1.2, { cap: cap.numeral }),
    // Four equal segments in one row: the chrome cap, so they never collide.
    switchLabel: t(designFace.medium, 15, 1.35, { cap: cap.chrome }),
    switchLabelActive: t(designFace.semibold, 15, 1.35, { cap: cap.chrome }),
  });
}

/**
 * The minimum hit area (S3): Android 48 dp (Material), iOS 44 pt (HIG).
 * `slop(visual)` is the hitSlop that grows a control of visual height
 * `visual` to the minimum without changing how it looks. The platform is read
 * lazily so a plain-node test that only imports this file does not need
 * react-native.
 */
function designMinHit() {
  try {
    // eslint-disable-next-line global-require
    return require('react-native').Platform.OS === 'android' ? 48 : 44;
  } catch (_) {
    return 48;
  }
}
const designHit = Object.freeze({
  get min() { return designMinHit(); },
  slop: (visual) => {
    const extra = Math.max(0, Math.ceil((designMinHit() - visual) / 2));
    return { top: extra, bottom: extra, left: extra, right: extra };
  },
});

// Light shadows are the PRIMARY elevation cue (dark carries it via the surface
// ladder, which barely reads on charcoal). Same offsets/radii/elevation; only
// the opacities change (blueprint §4a "Shadows become real").
const baseShadowOpacity = { sm: 0.3, md: 0.4, lg: 0.5 };
const lightShadowOpacity = { sm: 0.10, md: 0.14, lg: 0.18 };
const flatShadowOpacity = { sm: 0, md: 0, lg: 0 };

// Shape (offset/radius/elevation) for shadow.sm/md/lg — only the OPACITY
// differs between themes (applyAccessibility swaps it in place below).
// Factored out (CP-10 stage 0) so the legacy mutable `shadow` export further
// down this file and resolveTheme()'s pure derivation (which useTheme() —
// src/hooks/useTheme.js — calls directly) build identical shadow objects
// from one definition and can never drift apart.
const shadowShape = {
  sm: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowRadius: 2, elevation: 2 },
  md: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowRadius: 6, elevation: 5 },
  lg: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowRadius: 12, elevation: 10 },
};

// The Card primitive's light-theme-only shadow (LT-3). Theme-invariant — its
// opacity is never mutated by applyAccessibility, unlike sm/md/lg above — so
// it is safe to share the same object by reference between the legacy
// `shadow.card` export and resolveTheme()'s returned shadow table.
const flatCardShadow = Object.freeze({ shadowColor: '#000', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0, elevation: 0 });
const cardShadow = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.08,
  shadowRadius: 4,
  elevation: 1,
};

// The theme actually resolved by the last applyAccessibility() call. A live
// binding so the StatusBar + NavigationContainer chrome can follow it. Default
// 'dark' so no existing user's appearance changes.
export let resolvedTheme = 'dark';
// Whether the redesign's Graphite dark is the live palette (set by applyAccessibility).
let flatShadows = false;

// Resolve prefs.theme ('dark' | 'light' | 'system' | absent) to a concrete
// palette. 'system' reads the OS scheme at call time; absent => 'dark'.
function resolveThemeChoice(prefs, redesign = REDESIGN_ENABLED) {
  // Owner order 18 Dec 2026 (supersedes ruling D1, "light only"): the redesign
  // has two palettes, Graphite dark and light. The choice is its own key,
  // `appearance`, so a stale `theme` ('light', 'system') left on a phone by the
  // pre-redesign app is never read here. No `appearance` reads as dark: that is
  // the existing person's look. Founder ruling 26 Dec 2026: a NEW install opens
  // in light, and boot passes that in explicitly (lib/appearance.js).
  if (redesign) return prefs?.appearance === 'light' ? 'light' : 'dark';
  const t = prefs?.theme;
  if (t === 'light') return 'light';
  if (t === 'dark') return 'dark';
  if (t === 'system') {
    try {
      // eslint-disable-next-line global-require
      const { Appearance } = require('react-native');
      return Appearance.getColorScheme?.() === 'light' ? 'light' : 'dark';
    } catch (_) {
      return 'dark';
    }
  }
  return 'dark';
}


// Apply an alpha to a colour token. Accepts hex (#RGB / #RRGGBB / #RRGGBBAA)
// or rgb()/rgba() strings and returns an rgba() string. Replaces the fragile
// `colour + '55'` hex-concat pattern, which silently breaks on the rgba()
// primaries (primaryBg, chartFill) and on 3-digit hex. Pure function.
export function withAlpha(color, alpha) {
  const a = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  if (typeof color !== 'string') return color;
  const c = color.trim();
  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
    if (hex.length === 8) hex = hex.slice(0, 6); // drop any existing alpha
    if (hex.length !== 6) return color;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return color;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  const m = c.match(/^rgba?\(\s*([^)]+)\)$/i);
  if (m) {
    const [r, g, b] = m[1].split(',').map(s => s.trim());
    if (r === undefined || g === undefined || b === undefined) return color;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return color;
}

export const spacing = {
  hair: 1,   // optical baseline nudge (replaces the hand-rolled marginTop:1)
  xxs: 2,
  xs: 4,
  xs2: 6,    // dense data-row gaps (replaces the hand-rolled gap:3/5/6)
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  hair: 2,   // progress-bar caps and 2-3px pills, where 4px visibly rounds a thin bar
  xs: 4,     // chart dots, tiny chips, micro-UI (replaces hand-rolled 2-4px)
  sm: 6,
  md: 10,
  lg: 16,    // card radius (MFP-parity premium-feel bump 14 -> 16, 2026-06-29)
  xl: 20,
  full: 999,
};

// Helper for perfect circles (avatars, FABs, round icon buttons) so call
// sites stop hand-computing `borderRadius: width / 2`.
export function circle(size) {
  return Math.round(size / 2);
}

const baseFontSize = {
  micro: 10, // dense chart axis / data micro-labels only, below body min (replaces hand-rolled 8-10px)
  xs: 11,
  sm: 13,
  md: 16,   // body (design premium audit 2026-05-30: 16 is the premium body size; was 15)
  lg: 17,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  display: 40,
};

export const fontSize = { ...baseFontSize };

// ─── CP-10 stage 0: the restart-free theming primitive ─────────────────────
// Pure derivation shared by BOTH theming systems. Given the same four raw
// preferences applyAccessibility already reads (theme/higherContrast/
// colorBlindSafe/largerText), returns a FRESH { colors, fontSize, shadow,
// resolvedTheme, type } object with no mutation of any shared/module state.
// applyAccessibility (below) calls this and copies the result onto the
// legacy mutable exports for every screen not yet migrated to useTheme()
// (src/hooks/useTheme.js) — the boot-then-reload path is unchanged.
// useTheme() calls this directly on every render where a raw preference
// changed, so migrated components get a live value instead. Routing both
// paths through this one function means they can never resolve to
// different palettes for the same preferences — the token TABLES
// (baseColors, lightColors, the HC/CVD modifier tables, baseFontSize) stay
// exactly as they are; only this read/derive mechanism is new.
// D104-2 (Campaign 27 phase 2c, built 2026-10-09, D220 addendum 32): below
// NARROW_WIDTH_DP of window width (the S22 class and everything smaller) the
// three display sizes step down one notch (display 40 to 36, xxxl 32 to 29,
// xxl 24 to 22; body stays 16) and the screen padding drops one step (lg to
// md). A discrete device-class bucket, as both platform vendors ramp type;
// never a continuous scale. useTheme passes `narrow` from the live window
// width, so every migrated surface gets it for free; the Larger text 1.2x
// then applies on top of the stepped sizes.
export const NARROW_WIDTH_DP = 390;
const narrowFontSize = Object.freeze({ xxl: 22, xxxl: 29, display: 36 });

// The window width the page token reads. useTheme passes the live width; a caller that has none
// (the boot-time applyAccessibility path) gets the bucket's side of the 360 line.
function pageWidth(prefs, narrow) {
  const w = Number(prefs?.width);
  if (Number.isFinite(w) && w > 0) return w;
  return narrow ? 360 : 414;
}

export function resolveTheme(prefs) {
  // `prefs.redesign` is an explicit override for tests and previews; the app
  // never passes it, so the one flag (src/lib/redesign.js) decides.
  const redesign = typeof prefs?.redesign === 'boolean' ? prefs.redesign : REDESIGN_ENABLED;
  const themeName = resolveThemeChoice(prefs, redesign);
  const narrow = !!prefs?.narrow;
  // D220 addendum 34: the row's facts take a compact form when text is scaled
  // (the app's Larger text, or the phone's own size above 1.05x), so a fixed
  // column never truncates them.
  const fontScale = Number(prefs?.fontScale);
  const textScaled = !!prefs?.largerText || (Number.isFinite(fontScale) && fontScale > 1.05);
  const isLight = themeName === 'light';

  const resolvedColors = { ...baseColors };
  if (isLight) Object.assign(resolvedColors, lightColors);
  if (redesign) {
    // Two palettes (dark by default, light chosen). Higher contrast and the
    // colour-blind swaps are retired, so the saved preferences are not read here.
    Object.assign(resolvedColors, isLight ? redesignColors : redesignColorsDark);
  } else {
    if (prefs?.higherContrast) Object.assign(resolvedColors, isLight ? lightHC : darkHC);
    if (prefs?.colorBlindSafe) Object.assign(resolvedColors, isLight ? lightCVD : darkCVD);
  }

  const sized = narrow ? { ...baseFontSize, ...narrowFontSize } : baseFontSize;
  const resolvedFontSize = { ...sized };
  if (prefs?.largerText) {
    Object.assign(resolvedFontSize, {
      micro:   Math.round(sized.micro   * 1.2),
      xs:      Math.round(sized.xs      * 1.2),
      sm:      Math.round(sized.sm      * 1.2),
      md:      Math.round(sized.md      * 1.2),
      lg:      Math.round(sized.lg      * 1.2),
      xl:      Math.round(sized.xl      * 1.2),
      xxl:     Math.round(sized.xxl     * 1.2),
      xxxl:    Math.round(sized.xxxl    * 1.2),
      display: Math.round(sized.display * 1.2),
    });
  }

  // Graphite carries elevation by surface step and outline: no shadow at all
  // (opacity 0 and, for Android, elevation 0), so nothing paints a smudge on
  // dark or a glow of the light ink.
  const flatDark = redesign && !isLight;
  const opacity = flatDark ? flatShadowOpacity : isLight ? lightShadowOpacity : baseShadowOpacity;
  const flat = (shape) => (flatDark ? { ...shape, elevation: 0 } : shape);
  const resolvedShadow = {
    sm: { ...flat(shadowShape.sm), shadowOpacity: opacity.sm },
    md: { ...flat(shadowShape.md), shadowOpacity: opacity.md },
    lg: { ...flat(shadowShape.lg), shadowOpacity: opacity.lg },
    // Theme-invariant (LT-3) — same static object the legacy `shadow.card`
    // export uses below, never mutated by either system.
    card: flatDark ? flatCardShadow : cardShadow,
    // Getter (same pattern as the legacy `shadow.glow`) so shadowColor tracks
    // resolvedColors.primary, which the HC/CVD tables above may have changed.
    get glow() {
      return {
        shadowColor: resolvedColors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: flatDark ? 0 : 0.18,
        shadowRadius: 16,
        elevation: flatDark ? 0 : 8,
      };
    },
  };

  return {
    colors: resolvedColors,
    fontSize: resolvedFontSize,
    shadow: resolvedShadow,
    resolvedTheme: themeName,
    // D104-2: the bucket and the screen padding it sets (lg, md when narrow).
    narrow,
    // The page side padding has ONE producer: with the redesign on it is the page token
    // (redesignTokens.space.pageSide: 24, 16 at 360 wide and under), the same number `Page` and
    // `usePageSide()` give, so a screen that reads `t.screenPadding` and one that reads the token
    // cannot sit on different edges (LOC-975, D12). The 16 at 360 is that token's own narrow rule,
    // not a second one. With the redesign off it is the D104-2 bucket (lg, md when narrow).
    screenPadding: redesign ? redesignTokens.space.pageSide(pageWidth(prefs, narrow)) : (narrow ? spacing.md : spacing.lg),
    textScaled,
    // LOC-742: true while the redesign is in force (the flag, or the explicit
    // `prefs.redesign` override of a test). The shared components read this to
    // choose the approved look; it is never read from the flag a second time.
    redesign,
    type: buildTypeRoles(resolvedFontSize, redesign),
  };
}

// Called once from App.js BEFORE any screen module is required, so the
// mutated values land in every downstream StyleSheet.create call. Calling
// this after RootNavigator is mounted is a no-op for already-built styles;
// SettingsScreen prompts a reload to make changes visible.
//
// Higher contrast bumps:
//   textSecondary 7.25:1 → 13.6:1
//   textMuted     6.99:1 → 12.3:1
//   border        3.81:1 → 6.36:1
//   borderLight   4.53:1 → 7.72:1
//   textDisabled  4.04:1 → 5.40:1
// All ratios computed against the #0D0D0D background.
//
// Colour-blind safe (Okabe–Ito deuteranopia-tested swaps):
//   success #4CAF50 (green)  → #56B4E9 (sky blue)
//   error   #F44336 (red)    → #CC79A7 (reddish purple, distinct from amber)
// Amber primary and warning yellow are kept: warning is already Okabe-Ito
// #F0E442 (COMP-027 retune), the same hue in both palettes and distinct from
// amber, so no swap is needed.
//
// Larger text multiplies every fontSize token by 1.2 (rounded). The user
// can also lean on the OS-level font size; this in-app toggle stacks
// with allowFontScaling=true (RN default).
export function applyAccessibility(prefs) {
  // CP-10 stage 0: delegates to the pure resolveTheme() above (same tables,
  // same rules) and copies the result onto the legacy mutable exports below.
  // resolved.colors/fontSize always carry every key (each starts as a full
  // spread of baseColors/baseFontSize before any override lands), so
  // Object.assign-ing the resolved object over the live singleton is
  // equivalent to the previous reset-then-layer sequence — byte-identical
  // output for every existing (non-migrated) StyleSheet.create call site.
  const resolved = resolveTheme(prefs);
  Object.assign(colors, resolved.colors);
  Object.assign(fontSize, resolved.fontSize);
  shadow.sm.shadowOpacity = resolved.shadow.sm.shadowOpacity;
  shadow.md.shadowOpacity = resolved.shadow.md.shadowOpacity;
  shadow.lg.shadowOpacity = resolved.shadow.lg.shadowOpacity;
  shadow.sm.elevation = resolved.shadow.sm.elevation;
  shadow.md.elevation = resolved.shadow.md.elevation;
  shadow.lg.elevation = resolved.shadow.lg.elevation;
  flatShadows = resolved.redesign && resolved.resolvedTheme !== 'light';
  // The static design colours follow the palette resolved here (boot).
  activeDesign = resolved.redesign && resolved.resolvedTheme === 'light' ? designColorLight : designColorDark;
  resolvedTheme = resolved.resolvedTheme;
}

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
  black: '800',
};

// Line-height multipliers (USWDS-style). Absolute line height is
// round(fontSize * multiplier), computed in the type roles below so it
// tracks the larger-text fontSize swap.
export const lineHeight = {
  tight: 1.2,
  snug: 1.35,
  normal: 1.5,
  relaxed: 1.6,
};

// Letter-spacing stays neutral on Android for running text. Negative
// tracking and loose micro-copy made the default system font look blocky on
// real devices. Two deliberate exceptions (decision 2026-07-09, recorded in
// docs/design-usability-audit-2026-07-09/DECISIONS-2026-07-09.md): uppercase
// micro-labels track slightly open via `overline` (the one sanctioned value
// for every uppercase section/eyebrow label; raw literals are drift), and
// the brand wordmark tracks wide via `wordmark` (SettingsAbout app name,
// PRCelebration hero). No other non-zero tracking is permitted.
export const letterSpacing = {
  display: 0,
  heading: 0,
  body: 0,
  label: 0,
  caption: 0,
  overline: 0.5,
  wordmark: 2,
};

// Semantic type roles. A factory (CP-10 stage 0) taking the fontSize table
// to read from as a parameter, so the SAME role definitions build both the
// legacy `type` export just below (bound to the mutable, boot-mutated
// `fontSize` singleton — getters so they still reflect the larger-text
// swap the same way they always have) and each useTheme() call's fresh
// resolved fontSize table (resolveTheme() above) — one definition, two live
// bindings, never two copies to keep in sync. Usage unchanged:
// style={{ ...type.body, color: ... }}.
const HERO_FONT_SIZE = 120;
const REDESIGN_FOLDED_FACES = new Set([fontFamily.bold, fontFamily.heavy, fontFamily.displayBold, fontFamily.displayHeavy]);
function buildTypeRoles(fontSizeTable, redesign = REDESIGN_ENABLED) {
  // The redesign uses Inter at weights 400, 500 and 600 only: the display
  // cut and the bold and extra-bold faces fold to semibold while it is on.
  const face = (family) => (redesign && REDESIGN_FOLDED_FACES.has(family) ? fontFamily.semibold : family);
  const roles = {
    get display() {
      return { fontFamily: face(fontFamily.displayBold), fontSize: fontSizeTable.display,
        lineHeight: Math.round(fontSizeTable.display * lineHeight.tight), letterSpacing: letterSpacing.display };
    },
    // The one-numeral-on-screen size: 120px, fixed (not a step of the
    // fontSize table, so Larger text and the narrow bucket leave it alone;
    // call sites cap it with fontScaleCaps.numeral). Founder report
    // 2026-10-19: the camera countdown asked for a role that did not exist and
    // fell back to body (16px). Use it through type.num('hero').
    get hero() {
      return { fontFamily: face(fontFamily.displayBold), fontSize: HERO_FONT_SIZE,
        lineHeight: Math.round(HERO_FONT_SIZE * lineHeight.tight), letterSpacing: letterSpacing.display };
    },
    get h1() {
      return { fontFamily: face(fontFamily.displayBold), fontSize: fontSizeTable.xxxl,
        lineHeight: Math.round(fontSizeTable.xxxl * lineHeight.tight), letterSpacing: letterSpacing.heading };
    },
    get h2() {
      return { fontFamily: fontFamily.semibold, fontSize: fontSizeTable.xxl,
        lineHeight: Math.round(fontSizeTable.xxl * lineHeight.snug), letterSpacing: letterSpacing.heading };
    },
    get h3() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.xl,
        lineHeight: Math.round(fontSizeTable.xl * lineHeight.snug), letterSpacing: letterSpacing.heading };
    },
    get title() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.lg,
        lineHeight: Math.round(fontSizeTable.lg * lineHeight.snug), letterSpacing: letterSpacing.body };
    },
    get body() {
      return { fontFamily: fontFamily.regular, fontSize: fontSizeTable.md,
        lineHeight: Math.round(fontSizeTable.md * lineHeight.normal), letterSpacing: letterSpacing.body };
    },
    get bodyStrong() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.md,
        lineHeight: Math.round(fontSizeTable.md * lineHeight.normal), letterSpacing: letterSpacing.body };
    },
    get label() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.sm,
        lineHeight: Math.round(fontSizeTable.sm * lineHeight.snug), letterSpacing: letterSpacing.label };
    },
    get overline() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.xs,
        lineHeight: Math.round(fontSizeTable.xs * lineHeight.snug), letterSpacing: letterSpacing.overline, textTransform: 'uppercase' };
    },
    get caption() {
      return { fontFamily: fontFamily.regular, fontSize: fontSizeTable.xs,
        lineHeight: Math.round(fontSizeTable.xs * lineHeight.snug), letterSpacing: letterSpacing.caption };
    },
    // Small body copy: 13px with a body-comfort line height (13 × 1.5 ≈ 20).
    // Design audit 03 (D0): the app's dominant hand-rolled combination is
    // fontSize.sm + lineHeight 18-20 (~177 sites) because no token carried it —
    // `label` is too tight (18) for multi-line copy. Adopt in later sweeps.
    get bodySm() {
      return { fontFamily: fontFamily.regular, fontSize: fontSizeTable.sm,
        lineHeight: Math.round(fontSizeTable.sm * lineHeight.normal), letterSpacing: letterSpacing.body };
    },
    // Caption with a slightly roomier line (11 × 1.45 ≈ 16) for two-line
    // caption copy; absorbs the hand-rolled xs + lineHeight 16/17 sites (D0).
    get captionTight() {
      return { fontFamily: fontFamily.regular, fontSize: fontSizeTable.xs,
        lineHeight: Math.round(fontSizeTable.xs * 1.45), letterSpacing: letterSpacing.caption };
    },
    // The semibold sibling of `caption`: same 11px/1.35-line-height/neutral-
    // tracking box, one weight step up, for small non-uppercase labels that
    // want a touch more emphasis (form-field labels, data-adjacent chip/badge
    // text). Design audit 03 coverage (AC-5): a fourth, unnamed micro-label
    // combination -- fontSize.xs + an independently hand-picked fontWeight
    // (medium/semibold/bold/black, or none at all) -- had drifted across ~29
    // files with no shared name. Named once here; uppercase eyebrow labels
    // stay on `overline` (a separate, already-tracked finding) and tabular
    // numeric readouts stay raw (a different role, not a label).
    get captionStrong() {
      return { fontFamily: fontFamily.semibold, fontSize: fontSizeTable.xs,
        fontWeight: fontWeight.semibold,
        lineHeight: Math.round(fontSizeTable.xs * lineHeight.snug), letterSpacing: letterSpacing.caption };
    },
    // 10px, the dense chart-axis / data micro-label size. Named here because
    // ~11 sites hand-assembled `fontSize.micro` + a weight and therefore lost
    // the font face (see `w` below); `caption` (11px) is the nearest role but
    // is a different size, so mapping them onto it would have resized them.
    get micro() {
      return { fontFamily: fontFamily.regular, fontSize: fontSizeTable.micro,
        lineHeight: Math.round(fontSizeTable.micro * lineHeight.snug), letterSpacing: letterSpacing.caption };
    },
    // ─── The numeral lockup roles (P1-07, L7, design direction 3.1) ─────────
    // One family of roles for a figure the lifter reads as data. Each is
    // already tabular, so a column aligns and a changing value does not
    // jitter; each steps with the same fontSize table as the text roles
    // (Larger text, the narrow bucket), and a call site caps the large ones
    // with fontScaleCaps.numeral. Tracking stays neutral: the 2026-07-09
    // decision above `letterSpacing` permits no other non-zero value, so the
    // direction's -0.5 / -0.25 on the two largest are left at 0.
    //   numHero  40  the one big number on a screen ("6,120 kg")
    //   numLg    24  stat blocks, summary tiles, Coach numbers
    //   numMd    20  logger wells, the session clock, leaderboard scores
    //   numBody  16  the Last column, food rows, list values, chart callouts
    //   numSm    13  secondary figures in rows, chart axis values
    // `unit` is the unit set beside a numeral ("kg" in "72.5 kg"): medium
    // weight, after a space, drawn in textSecondary by the caller (roles carry
    // no colour). Its size is NOT fixed: it is always smaller than the figure
    // it sits beside, so it comes from unitFontSize(figureSize) below; the
    // 13px here is only the fallback for a caller that cannot say how big its
    // figure is. The set lockup is "72.5 kg × 8": the weight in the caller's
    // numeral size, the unit smaller, the × and reps in the numeral role.
    get numHero() {
      return { fontFamily: fontFamily.displayBold, fontSize: fontSizeTable.display,
        lineHeight: Math.round(fontSizeTable.display * 1.1), letterSpacing: letterSpacing.display,
        fontVariant: ['tabular-nums'] };
    },
    get numLg() {
      return { fontFamily: fontFamily.semibold, fontSize: fontSizeTable.xxl,
        fontWeight: fontWeight.semibold,
        lineHeight: Math.round(fontSizeTable.xxl * 1.17), letterSpacing: letterSpacing.heading,
        fontVariant: ['tabular-nums'] };
    },
    get numMd() {
      return { fontFamily: fontFamily.semibold, fontSize: fontSizeTable.xl,
        fontWeight: fontWeight.semibold,
        lineHeight: Math.round(fontSizeTable.xl * lineHeight.tight), letterSpacing: letterSpacing.body,
        fontVariant: ['tabular-nums'] };
    },
    get numBody() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.md,
        lineHeight: Math.round(fontSizeTable.md * 1.375), letterSpacing: letterSpacing.body,
        fontVariant: ['tabular-nums'] };
    },
    get numSm() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.sm,
        lineHeight: Math.round(fontSizeTable.sm * 1.385), letterSpacing: letterSpacing.label,
        fontVariant: ['tabular-nums'] };
    },
    get unit() {
      return { fontFamily: fontFamily.medium, fontSize: fontSizeTable.sm,
        lineHeight: Math.round(fontSizeTable.sm * 1.385), letterSpacing: letterSpacing.label };
    },
  };
  // Numerals are the hero. Any text node rendering a number the user reads
  // as data (weight, reps, sets, %, kcal, timer, table date) should use
  // tabular figures so columns align and a changing value doesn't jitter as
  // digit widths change. `roleName` is any key of `roles` above; defaults to
  // body. Usage: style={{ ...type.num('display'), color }}.
  //
  // CP-10 stage 3 (theming FINAL batch, 2026-07-10) fix: attached HERE, on
  // the `roles` table this function builds and closes over, instead of only
  // ever being mutated onto the one legacy module-level `type` singleton
  // (the original shape, kept below for back-compat). That original shape
  // meant ANY other resolved type table -- specifically the one `useTheme()`
  // returns via resolveTheme() -- never got a `.num()` at all, since it is a
  // fresh `buildTypeRoles()` call result, not the mutated singleton. Two
  // frozen call sites (ActiveWorkoutScreen.js's `timerText`,
  // WorkoutSummaryScreen.js's `heroValue`/`statValue`/`exerciseListMeta`/
  // `exerciseSetChip`) already called `type.num(...)`; converting those
  // screens to `t.type.num(...)` for CP-10 would otherwise throw
  // "t.type.num is not a function" the moment a user flips theme with
  // either screen mounted -- a crash, not just a stale colour. Attaching
  // `num` per-table here fixes both the legacy singleton and every future
  // `resolveTheme()` result identically.
  // The WEIGHT AXIS. The role table carries exactly one weight per size, so a
  // call site wanting (say) 13px semibold had no role to reach for and
  // hand-assembled `{ fontSize: fontSize.sm, fontWeight: fontFamily: fontFamily.semibold, fontWeight.semibold }`
  // instead -- 344 such blocks app-wide. That loses the FONT FACE: the app
  // registers Inter face-by-face (Inter-Regular, Inter-SemiBold, ... in
  // src/styles/fonts.js) and installs `fontFamily: Inter-Regular` as the Text
  // default, so a `fontWeight` with no `fontFamily` asks a single-face family
  // for a weight it does not contain. The renderer then either ignores the
  // request or synthesises a smeared faux bold; neither is the real face.
  //
  // `w` returns a role at a chosen weight with BOTH the matching Inter face and
  // the numeric fontWeight set, so the face is correct on every platform and
  // the semantic weight still reads to accessibility services. `roleName` may
  // be a key of `roles` OR an already-built role object, so it composes with
  // num(): type.w(type.num('h2'), 'bold'). `weightName` is a key of fontWeight;
  // `black` and `heavy` are both '800' and resolve to the one ExtraBold face.
  roles.w = function w(roleName = 'body', weightName = 'semibold') {
    const role = typeof roleName === 'string' ? (roles[roleName] || roles.body) : roleName;
    const family = fontFamily[weightName === 'black' ? 'heavy' : weightName];
    const folded = redesign && REDESIGN_FOLDED_FACES.has(family);
    return {
      ...role,
      fontFamily: face(family || role.fontFamily),
      fontWeight: folded ? fontWeight.semibold : (fontWeight[weightName] || fontWeight.semibold),
    };
  };
  roles.num = function num(roleName = 'body') {
    const role = roles[roleName] || roles.body;
    return { ...role, fontVariant: ['tabular-nums'] };
  };
  return roles;
}

export const type = buildTypeRoles(fontSize);

/**
 * The size of a unit ("kg") set beside a figure of `figureSize` px: about
 * 85% of it, never below 10 px and always at least 1 px smaller than the
 * figure (L7: "unit smaller"). 11 -> 10, 13 -> 11, 16 -> 14, 24 -> 20.
 * @param {number} figureSize
 * @returns {number}
 */
export function unitFontSize(figureSize) {
  const f = Number(figureSize);
  if (!Number.isFinite(f) || f <= 0) return fontSize.sm;
  return Math.min(f - 1, Math.max(10, Math.round(f * 0.85)));
}

// Standalone export kept for back-compat (no known external importer as of
// 2026-07-10, other than the self-attach below) -- reads through the legacy
// singleton `type`, same behaviour as before this fix.
export function num(roleName = 'body') {
  const role = type[roleName] || type.body;
  return { ...role, fontVariant: ['tabular-nums'] };
}

export const hitSlop = { top: 12, bottom: 12, left: 12, right: 12 };

// Named alpha stops for withAlpha() tints (design audit 03, D0). The codebase
// had drifted to 29 ad-hoc alpha values, many of them mechanical hex-suffix
// conversions (0.251 = 0x40/255, 0.314 = 0x50/255) that are visually identical
// to their round neighbours. New code uses these seven stops; existing call
// sites migrate in later mechanical sweeps (maximum delta 0.033 on an
// already-translucent tint, imperceptible).
//   ghost  — barest wash (chart fills, faint rows)
//   tint   — the primaryBg-strength tint (0.12)
//   soft   — soft fills behind content
//   edge   — tinted borders on quiet cards
//   mid    — accent borders (the Card tone border)
//   strong — heavy tinted borders / focus edges
//   half   — 50% (scrims layered on colour)
// Per-surface font-scale caps (D104-1, Campaign 27 phase 2b, built
// 2026-10-09 under D220 addendum 31). The ONE table every cap comes from;
// no inline literal anywhere else (accessibilityDesign.guard enforces it).
//   reading  body copy, coach lines, explainers: the OS multiplier honoured
//            up to 2.0x, Apple's own "at least 200%" bar. The house Text and
//            TextInput primitives (components/Text.js, components/TextInput.js)
//            carry it by default.
//   chrome   chrome in fixed geometry that cannot reflow (the kcal ring's
//            planned line, the camera overlay and the share card): 1.3x.
//            LOC-1024 (F-310): navigation and buttons moved off this cap to
//            `reading` (2.0x): tab labels, screen titles, Button, Chip and
//            SectionLabel, on the redesign and the legacy path alike. The
//            old 1.3 cap fell short of the 200% text enlargement the
//            platform guidance and the owner's ruling ask for.
//   numeral  numerals in fixed geometry (the rest readout, the session clock,
//            the set wells, the kcal ring, share heroes): 1.15x.
//   control  (round 4, Q-007, 2026-12-20) chip, pill and segment-tab labels in a row of siblings: 1.5x, where they still fit
//            without wrapping at 412 and 360. The bottom tab bar stays on `chrome`.
export const fontScaleCaps = Object.freeze({ reading: 2.0, chrome: 1.3, numeral: 1.15, control: 1.5 });

/**
 * The approved design's tokens as one frozen table (LOC-742 Step 1), for the
 * restyled shared components of Step 2 onward to read: colours, the Inter
 * faces, the type roles with their text-size caps, spacing, radii and the
 * minimum hit area. Same values as the approved preview kit; nothing here
 * depends on the redesign flag, so a component can be tested against it
 * before the flag is on. `colors` (above) carries the same palette under the
 * old token names while the flag is on.
 */
export { designColorLight, designColorDark, redesignColors, redesignColorsDark };

export const redesignTokens = Object.freeze({
  // LOC-861 (piece 4): the shared rules every later piece reads, written once.
  // Icon roles: the only four sizes an icon may be drawn at (F-325). `row` is
  // the approved kit's own default (22).
  iconRole: Object.freeze({ inline: 16, row: 22, control: 24, feature: 32 }),
  // Type tiers (F-327): which roles are headlines, which carry reading copy,
  // which are small. `detail`, `detailSmall`, `link` and `tab` are the small
  // tier: captions, links and chrome, never a paragraph (F-320).
  typeTiers: Object.freeze({
    headline: Object.freeze(['screenTitle', 'pageTitle', 'subject', 'sheetTitle', 'section', 'big', 'bigCompact', 'stat']),
    body: Object.freeze(['value', 'valueSmall', 'label', 'labelStrong', 'body', 'eyebrow', 'sub', 'action', 'button', 'switchLabel', 'switchLabelActive']),
    small: Object.freeze(['detail', 'detailSmall', 'link', 'tab', 'tabActive', 'axisLabel']),
  }),
  // One press feedback (F-331): the PressableCard spring, written as numbers
  // so Press, PressableCard and any future surface read the same ones.
  press: Object.freeze({ scale: 0.97, dim: 0.92 }),
  color: designColor,
  face: designFace,
  text: buildDesignText(fontScaleCaps),
  space: Object.freeze({
    hair: 1, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24,
    // The approved kit's own insets that are not on the scale (LOC-861 review, finding 2):
    // `panel` is the food panel's inset, `snug` the gap between a figure and its caption,
    // `fine` the gap from a bar to its label and the padding inside a count badge, `row`
    // the padding that makes a 52 high row. Named here so a component reads a token and the
    // sweep still holds every other file to the scale.
    panel: 14, snug: 10, fine: 5, row: 9,
    // 24 on the approved 414 screens, 16 at 360 or less.
    pageSide: (width) => (width <= 360 ? 16 : 24),
    // The space above a tab root's title, inside its scroller: none. The five tab roots (Today,
    // Train, Nutrition, Progress, Coach) draw the title at the top of the safe area, as the approved
    // frames and Coach do; a root that pads its scroller by a step on top sits that step lower
    // (LOC-975, D2/C1: about 16 px).
    tabRootTop: 0,
    // The one gap between a tab root's title and its first block, on all five tabs (owner order
    // 18 Dec 2026; it was 4 to 36 px more, per screen). The title block adds none of its own below it.
    tabTitleToContent: 16,
    // The vertical rhythm of a tab root (owner polish 18 Dec 2026): one gap between one section and the next,
    // one smaller gap between a heading and its content. Tab screens read these two and no other number.
    sectionGap: 24,
    headingGap: 12,
    // A tab root whose first block is an eyebrow row (Today's next workout, Train's active programme) draws
    // its first glyph this much lower than a root that starts with a heading (the row centres its text in a 24 dp
    // control); the root takes it off its top gap so the visible gap from the title is the same on all five.
    eyebrowRowInset: 4,
    // A tab root that starts with a heading row (Progress's Strength): the row is 28 tall and centres its title,
    // so the first glyph sits this much below the row top; the root takes it off its top gap.
    headingRowInset: 6,
    // The scroller's bottom padding on a tab root: the last block clears the tab bar and no more.
    tabBottom: 32,
  }),
  // `track` rounds a 5 high bar, `badge` a count badge (the kit's own two off-scale radii).
  round: Object.freeze({ secondary: 8, button: 10, panel: 12, sheet: 18, pill: 999, track: 3, badge: 9 }),
  // D246: the background painted into the demonstration loop files, so the video edge never shows.
  loopBackdrop: Object.freeze({ dark: '#252522', light: '#F4F4F4' }),
  hit: designHit,
  cap: fontScaleCaps,
});

// Round 8 (lead ruling, 2026-12-20): a virtualised list draws ONE panel as a stack of row slices (each row its own View), so
// the panel's single quiet edge is split across them: every slice takes the side edges, the first the top, the last the bottom.
// Spread these into the slice styles; they read the live palette (width 0 in dark, so dark is unchanged).
export const panelSlice = Object.freeze({
  get side() {
    const w = designColor.panelEdgeWidth; const c = designColor.panelEdge;
    return { borderLeftWidth: w, borderRightWidth: w, borderLeftColor: c, borderRightColor: c };
  },
  get first() { return { borderTopWidth: designColor.panelEdgeWidth, borderTopColor: designColor.panelEdge }; },
  get last() { return { borderBottomWidth: designColor.panelEdgeWidth, borderBottomColor: designColor.panelEdge }; },
});

export const alpha = Object.freeze({
  ghost: 0.08,
  tint: 0.12,
  soft: 0.19,
  edge: 0.25,
  mid: 0.33,
  strong: 0.4,
  half: 0.5,
});

export const shadow = {
  // Built from shadowShape (defined above, CP-10 stage 0) + the dark-default
  // opacities; applyAccessibility mutates .shadowOpacity in place per theme,
  // same as before — only the initial construction is now shared with
  // resolveTheme() rather than a second copy of these literals.
  sm: { ...shadowShape.sm, shadowOpacity: baseShadowOpacity.sm },
  md: { ...shadowShape.md, shadowOpacity: baseShadowOpacity.md },
  lg: { ...shadowShape.lg, shadowOpacity: baseShadowOpacity.lg },
  // Soft, low-elevation shadow for the shared Card primitive, LIGHT THEME
  // ONLY (LT-3, Materials Policy above: light theme uses shadow as the
  // PRIMARY elevation cue; dark theme carries elevation via the surface
  // ladder and must stay untouched). Calm and subtle: small radius, low
  // opacity, a barely-there lift rather than a heavy card shadow. Card.js
  // applies this only when `resolvedTheme === 'light'`; dark output is
  // unaffected, so the dark surface ladder stays byte-identical.
  card: cardShadow,

  // The one sanctioned brand-tinted shadow (decision 2026-07-09, recorded in
  // docs/design-usability-audit-2026-07-09/DECISIONS-2026-07-09.md): a soft
  // amber halo reserved for Pro-moment hero surfaces (Welcome Pro card,
  // ProOnboarding offer card, ProUpgrade success circle). One value set so
  // the three sites cannot drift apart again. Getter so shadowColor reads
  // colors.primary AFTER applyAccessibility's boot-time palette swap, the
  // same pattern as the type.* roles.
  get glow() {
    return {
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: flatShadows ? 0 : 0.18,
      shadowRadius: 16,
      elevation: flatShadows ? 0 : 8,
    };
  },
};

// The state-colour grammar (COMP-027): one learned-once vocabulary for every
// surface that signals a coaching state. Action words, not progress words:
//   onTrack — nothing needed, inside the productive band
//   watch   — worth a look, approaching a limit or drifting; no demand
//   act     — the coach suggests a concrete, reversible change
//   neutral — no state (unknown / suppressed / body-data under an ED flag)
// Lazy getters aliasing the semantic tokens (same lazy-getter pattern as the palette swaps)
// so the CVD and higher-contrast swaps in applyAccessibility propagate for
// free and there is never a second palette. Bg variants resolve the same
// way via successBg / warningBg / errorBg.
export const stateColors = {
  get onTrack() { return colors.success; },
  get watch()   { return colors.warning; },
  get act()     { return colors.error; },
  get neutral() { return colors.textMuted; },
  // O1 (comprehension-trust-audit-2026-08-06): a low-key "worth noting, no
  // action needed" tone, distinct from `watch` (worth a look) and `act`
  // (do something). Reuses macroCarb, the app's one existing blue/info-
  // family token -- no separate info palette exists. CAVEAT: macroCarb is
  // deliberately kept OUT of the colour-blind-safe modifier tables (see its
  // own comment above), and CVD-dark's `success` swap already lands on the
  // same hex (#56B4E9); under colour-blind-safe mode this token and
  // `onTrack` can render identically. No CVD-safe blue exists yet in the
  // palette to avoid that -- flagged here rather than silently shipped.
  get info() { return colors.macroCarb; },
};

// Convenience: consistent icon button size used across screens
export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

// Motion timing tokens (single source of truth for animation durations and
// easing). Durations in ms; easing as cubic-bezier control points usable by
// Reanimated's Easing.bezier(...) and RN Animated's Easing.bezier(...).
// Respect Reduce Motion at call sites by collapsing duration to 0.
//
// Curves follow Material 3's motion system (design premium audit 2026-05-30):
// standard for on-screen changes, emphasized-decelerate for entrances,
// emphasized-accelerate for exits. The spring (≈ iOS 0.8 damping) is the
// premium physical-feel default for press and drag-release.
export const motion = {
  // durations (ms)
  micro: 120,   // taps, toggles, opacity dips
  state: 200,   // state changes, colour / size shifts
  enter: 320,   // sheets, cards, screen content entering
  exit: 220,    // leaving
  hero: 440,    // the one "important moment" per screen
  sheet: 260,   // bottom-sheet open (BottomSheet's historical timing, tokenised in D0)
  pulse: 750,   // indeterminate attention loops (Skeleton pulse, info-tip pulse)

  // easing control points [x1, y1, x2, y2]
  easeStandard: [0.2, 0, 0, 1],
  easeDecelerate: [0.05, 0.7, 0.1, 1],
  easeAccelerate: [0.3, 0, 0.8, 0.15],
  // CSS-string twins of the curves above for Reanimated 4's CSS transition
  // API, so both call styles read one source (audit 03b §3.1).
  cssEase: {
    standard: 'cubic-bezier(0.2, 0, 0, 1)',
    decelerate: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
    accelerate: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
  },

  // The named spring family (Reanimated withSpring configs). Press-in must
  // respond next frame and settle fast with no overshoot; release gets one
  // tiny overshoot beat; settle is the resting default (the historical
  // motion.spring); expressive is for the sanctioned celebration moments
  // ONLY (audit 03b fit rule 1).
  springs: {
    press:      { stiffness: 420, damping: 36, mass: 1 },
    release:    { stiffness: 250, damping: 22, mass: 1 },
    settle:     { stiffness: 150, damping: 18, mass: 1 },
    expressive: { stiffness: 120, damping: 13, mass: 1 },
  },
  // Legacy name for springs.settle (zero call sites at tokenisation time).
  spring: { stiffness: 150, damping: 18, mass: 1 },

  // Legacy aliases (kept so any older call site keeps working).
  card: 320,
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
};
