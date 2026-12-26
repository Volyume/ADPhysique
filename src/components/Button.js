/**
 * Button
 *
 * The single button primitive. One press model (the PressableCard spring),
 * one disabled treatment, one loading treatment, so every CTA in the app
 * looks and behaves the same. Replaces the 14+ hand-rolled `primaryBtn`
 * style blocks the component audit found.
 *
 * Variants (D148, founder 2026-09-04: colour is hierarchy; amber is an
 * accent, a selection and an identity, not "this is a button"):
 *   emphatic    solid amber fill, dark ink. The ONE action in a region that
 *               must be the strongest thing on screen: a final confirmation,
 *               a committing step (create the account, build the plan,
 *               agree). Normally at most one per screen.
 *   primary     the standard primary, and the default: a raised charcoal
 *               surface with a neutral border, a white semibold label and
 *               amber icons. Routine important actions (Start workout, Log
 *               set, Add food, Save, Continue) live here: obvious through
 *               position, size, contrast and the amber glyph, not fill.
 *   secondary   the quieter sibling: the base surface, the same border, a
 *               softer label. Supporting choices beside a primary.
 *   outline     alias of secondary (kept for existing callers).
 *   tertiary    quiet ghost button, amber label on a faint amber tint, for
 *               compact contextual actions.
 *   destructive solid error fill, light text
 *   destructiveOutline  the same alarm as an outline in the error ink, for a destructive action inside a panel (Z-008)
 *
 * Sizes: sm | md (default) | lg. `loading` shows an inline spinner and
 * disables the button. `icon` is a leading Ionicons name.
 *
 * The primary variant gives a selection tick as its onPress fires (audit
 * 03b M1); every other variant stays silent by default. The tick follows the
 * ACTION, not the visual tier: pass `tick` to override the default, so a
 * button that ticked before it became a quieter choice keeps its tick (no
 * existing haptic is removed), and one that was silent and becomes solid can
 * stay silent (none is added). The old `emphatic` ticks as `primary` does.
 *
 * State morphing (audit 03b §3.3b, Wave 6 M4): pass `state` to drive the
 * committing-moment morph idle → loading → success. Content cross-fades
 * inside a width-locked container (the button never resizes under the
 * finger), success shows a checkmark for a short readable beat with a
 * commit haptic, then `onSettled` fires so the caller can swap to its
 * settled rendering. Reduce-motion collapses the cross-fade to an instant
 * swap; the haptic vocabulary already no-ops there by itself. The success
 * beat still runs at full length under reduce motion: it is information
 * pacing (time to read the outcome), not decoration.
 */

import { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import Text from './Text';
import Reanimated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import PressableCard from './PressableCard';
import useAppStore from '../store/useAppStore';
import useTheme from '../hooks/useTheme';
import * as haptics from '../lib/haptics';
import { spacing, radius, motion, withAlpha, alpha, lineHeight, fontScaleCaps, redesignTokens } from '../styles/theme';
import { fontFamily } from '../styles/fontFamily';
import { designRole } from '../styles/designRole';
import { touchTarget } from '../styles/layout';

// CP-10 stage 1: VARIANTS (colour) and SIZES (fontSize) were module-scope
// consts baked at import time from the static `colors`/`fontSize` singletons
// (class 2, CP-10 plan section 1.4) — frozen until an app restart. Now built
// per-render from the live theme (src/hooks/useTheme.js) inside the
// component, below, so a Button re-renders correctly on a theme change.
function buildVariants(c) {
  return {
    // fg uses onPrimary (always-dark ink, theme.js:42), NOT `background`, which flips
    // near-white in the light theme and fails contrast on the amber fill (audit U-F-1).
    emphatic: { bg: c.primaryFill, fg: c.onPrimary, border: 'transparent', iconFg: c.onPrimary },
    // The standard primary: lifted one surface, bordered so it separates on
    // any parent (the border token clears 3:1), white label, amber glyphs.
    primary: { bg: c.surface2, fg: c.textPrimary, border: c.border, iconFg: c.primary },
    secondary: { bg: c.surface, fg: c.textSecondary, border: c.border, iconFg: c.textSecondary },
    tertiary: { bg: c.primaryBg, fg: c.primary, border: withAlpha(c.primary, alpha.edge), iconFg: c.primary },
    outline: { bg: c.surface, fg: c.textSecondary, border: c.border, iconFg: c.textSecondary },
    // fg uses onError (always-light ink, theme.js), NOT textPrimary, which flips
    // dark in the light theme and fails contrast on the dark-red fill (audit U-F-1).
    // bg uses errorFill, not error: the flat `error` ink is only 3.68:1 under
    // white in dark/CVD, while errorFill is the deeper red/magenta that clears
    // the 4.5:1 semibold-label bar (AX-06 launch accessibility audit).
    destructive: { bg: c.errorFill, fg: c.onError, border: 'transparent', iconFg: c.onError },
    destructiveOutline: { bg: c.surface, fg: c.error, border: c.error, iconFg: c.error },
  };
}

// LOC-742 Step 2 (the approved hierarchy): ONE filled charcoal button per
// screen (primary and emphatic are the same fill: amber is a marker, never a
// button fill), an outlined button beside it (Scan, the `outline` colour that
// clears 3:1 on white), and quiet text actions for everything else. The amber
// glyph sits inside the charcoal fill only, where it clears 8.5:1. A
// destructive button keeps the status red: the design defines no other alarm
// colour (open point, see the step report).
function buildRedesignVariants(c, quietDisabled = false, light = false) {
  const fill = c.primaryFill; // charcoal in the redesign palette
  const filled = quietDisabled
    // Round 7 (LP7-003, 2026-12-20): in LIGHT the quiet fill (1.2:1 on a panel) takes a 1 px edge; dark is unchanged.
    // Round 8: that edge is the CONTROL outline (3.6:1), not `panelEdge`, which is now the quiet container edge.
    ? { bg: c.surface3, fg: c.textSecondary, border: light ? redesignTokens.color.outline : 'transparent', iconFg: c.textSecondary }
    : { bg: fill, fg: c.onPrimary, border: 'transparent', iconFg: c.markerOnPrimary ?? c.marker };
  const outlined = { bg: c.background, fg: c.textPrimary, border: c.border, iconFg: c.textPrimary };
  return {
    emphatic: filled,
    primary: filled,
    secondary: outlined,
    outline: outlined,
    tertiary: { bg: 'transparent', fg: c.textPrimary, border: 'transparent', iconFg: c.textPrimary },
    destructive: { bg: c.errorFill, fg: c.onError, border: 'transparent', iconFg: c.onError },
    // Design round 4 (2026-12-20, Z-008): the destructive action that sits inside a panel is an outline in the error ink, not a
    // second filled button beside the screen's one primary.
    destructiveOutline: { bg: c.background, fg: c.error, border: c.error, iconFg: c.error },
  };
}

function buildSizes(fs) {
  return {
    sm: { pv: spacing.sm, ph: spacing.md, font: fs.sm, icon: 16, gap: spacing.xs },
    md: { pv: spacing.md, ph: spacing.lg, font: fs.md, icon: 18, gap: spacing.sm },
    lg: { pv: spacing.lg, ph: spacing.lg, font: fs.md, icon: 20, gap: spacing.sm },
  };
}

/** The drawn height of a button of `size` at the live font table: padding twice plus one snug line. Tests read it, so the 48 dp proof never hard-codes a height. */
export function buttonDrawnHeight(size, fs) {
  const s = buildSizes(fs)[size] || buildSizes(fs).md;
  return (s.pv * 2) + Math.round(s.font * lineHeight.snug);
}

/** The one floor width of a compact boxed button, so compact buttons stacked down a column share a left edge. */
export const COMPACT_MIN_WIDTH = 100;

/** Side touch slop of a bare text action: half the smallest sibling gap (spacing.sm), so neighbours never overlap. */
export const TEXT_ACTION_SIDE_SLOP = spacing.sm / 2;

// How long the success checkmark holds before onSettled fires. A hold time
// (like Toast's per-variant HOLD values), not a motion duration, so it is
// deliberately not a motion.* token: it paces reading the outcome, and the
// audit sized it at ~900 ms (03b §3.3b).
export const SUCCESS_HOLD_MS = 900;

const STATES = ['idle', 'loading', 'success'];

export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  state,
  onSettled,
  successLabel,
  icon,
  trailingIcon,
  // Selection tick override. undefined follows the variant (primary and
  // emphatic tick); true ticks on any variant, false is silent on any variant.
  tick,
  fullWidth = true,
  style,
  textStyle,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  testID,
  // R9 (D70): forwarded to PressableCard so compact size="sm" buttons can
  // keep a 44pt effective touch target without visual growth (the
  // converted hand-rolled CTAs relied on TouchableOpacity hitSlop).
  hitSlop,
  // Founder defect (2026-07-13 Android walk): side-by-side CTAs ("Log set"
  // + "Finish workout" in WorkoutBottomBar) mis-sized because the longer
  // label wrapped to two lines and doubled that button's height. Opt-in:
  // the label stays on one line and scales down slightly if tight, so
  // paired buttons always match height. Off by default so no existing
  // button changes.
  singleLine = false,
  // LOC-861 (F-448): a main button that cannot be pressed yet says why, on a
  // line directly under it ("Add a name to continue"). The reason is also the
  // button's accessibility hint, so a screen reader hears it with the button.
  // Drawn only while the button is disabled, and never for loading/success.
  disabledReason,
  // LOC-871: a button that is waiting on something it can still queue a press for (the share card's Play
  // control before the tone is read) shows a small spinner in place of its icon and reports busy, but stays
  // pressable. `loading` disables; `waiting` never does.
  waiting = false,
  // Round 3 (N-001): a caller whose label must stay on one line at every text size (the three Welcome account buttons)
  // caps the label's text scale here; the glyph beside it is capped the same, so mark and label grow together.
  labelScaleCap,
  children,
}) {
  const t = useTheme();
  // Large text (L-031): the glyph beside the label grows with the phone's text size (to the 2.0 reading cap its label follows, round 2 L-031), so it is not
  // a speck beside a 2x label. At normal text the factor is 1 and nothing changes.
  const { fontScale } = useWindowDimensions();
  const iconGrow = Math.min(Math.max(Number(fontScale) || 1, 1), labelScaleCap || 2);
  const redesign = !!t.redesign;
  // Owner order 19 Dec 2026: a disabled FILLED button (primary, emphatic) is not the cream fill at half opacity (muddy),
  // it is the quiet track surface with the muted ink: same radius and height as enabled, label 4.5:1 or better.
  const quietDisabled = redesign && disabled && !loading && (state === undefined || state === 'idle');
  const VARIANTS = redesign ? buildRedesignVariants(t.colors, quietDisabled, t.resolvedTheme === 'light') : buildVariants(t.colors);
  const SIZES = buildSizes(t.fontSize);
  const v = VARIANTS[variant] || VARIANTS.primary;
  const sizeBase = SIZES[size] || SIZES.md;
  const s = iconGrow === 1 ? sizeBase : { ...sizeBase, icon: Math.round(sizeBase.icon * iconGrow) };
  // `state` is the morph API; the legacy `loading` bool keeps every existing
  // caller working unchanged.
  const phase = STATES.includes(state) ? state : (loading ? 'loading' : 'idle');
  const isDisabled = disabled || phase !== 'idle';
  const mergedAccessibilityState = {
    ...(accessibilityState || {}),
    disabled: isDisabled,
    busy: phase === 'loading' || waiting,
  };

  // Touch-target floor. A size="sm" Button draws at roughly
  // spacing.sm*2 + a 13px line -- about 34dp, well under the platform
  // minimum, and every compact CTA in the app is one of these. Growing the
  // box would throw away the reason `sm` exists, so the shortfall is padded
  // onto the TOUCH area instead: hitSlop is what the minimum actually
  // governs. Horizontal padding is usually generous already, so only the
  // vertical shortfall is made up. A caller that passes its own hitSlop
  // keeps it untouched.
  const drawnHeight = buttonDrawnHeight(size, t.fontSize);
  const shortfall = Math.max(0, touchTarget.minimum - drawnHeight);
  // A tertiary button that hugs its label (the approved TextAction: no fill, no outline) has no box to
  // pad, so it carries no horizontal padding and its first letter sits on the page side like every other
  // line (LOC-871). The side padding it gives up is NOT made up in full in the touch area: text actions
  // are grouped in rows (By meal, Nutrition targets, Show less; Cancel beside Save) at the smallest gap
  // the spacing scale allows between siblings (spacing.sm), and a slop that reaches past half of that
  // gap lands on the neighbour, which on Android is hit-tested first. So the side slop is
  // TEXT_ACTION_SIDE_SLOP, half of spacing.sm: two neighbours at the smallest gap meet and never overlap.
  const bareText = redesign && variant === 'tertiary' && !fullWidth;
  const sideSlop = bareText ? TEXT_ACTION_SIDE_SLOP : 0;
  const autoHitSlop = shortfall > 0 || sideSlop > 0
    ? { top: Math.ceil(shortfall / 2), bottom: Math.ceil(shortfall / 2), left: sideSlop, right: sideSlop }
    : undefined;
  const effectiveHitSlop = hitSlop ?? autoHitSlop;

  const reduceMotion = useAppStore(st => st.accessibility?.reduceMotion);

  // Width lock: capture the idle content size so the spinner/checkmark
  // phases never let the button shrink under the finger (min, not fixed,
  // so longer content can still grow rather than clip).
  const [idleSize, setIdleSize] = useState(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  function onContentLayout(e) {
    if (phaseRef.current !== 'idle') return;
    const { width, height } = e.nativeEvent.layout;
    if (width && height) setIdleSize({ width, height });
  }

  // Success beat: one commit haptic on entry (the vocabulary self-gates
  // under reduce motion), then onSettled after the hold. The cleanup
  // clears the timer when the phase moves on or the button unmounts, so
  // a caller navigating away mid-beat never receives a stale callback.
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;
  // Fire the haptic only on a genuine transition INTO success, never when the
  // button (re)mounts already in success. A parent that keeps the success
  // marker as its own state (CoachOutput apply rows, the check-in submit) can
  // re-mount a button straight into 'success' after a collapse/step change; a
  // remount must not replay the commit beat. The onSettled timer still runs in
  // that case, so a marker stranded by an unmount always clears on remount.
  const prevPhaseRef = useRef(phase);
  useEffect(() => {
    if (phase !== 'success') { prevPhaseRef.current = phase; return undefined; }
    const enteredNow = prevPhaseRef.current !== 'success';
    prevPhaseRef.current = 'success';
    if (enteredNow) haptics.commit();
    const timer = setTimeout(() => {
      if (onSettledRef.current) onSettledRef.current();
    }, SUCCESS_HOLD_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  // M1 (audit 03b §3.3f): the primary and emphatic CTAs tick as their action
  // fires, an outcome-adjacent beat rather than press-in. Secondary,
  // tertiary, outline and destructive stay silent unless the caller passes
  // `tick` (F-370: a button demoted from the main style keeps the tick it had).
  // The vocabulary itself no-ops under reduce motion, so no extra gating is
  // needed here.
  const ticks = tick === undefined ? (v === VARIANTS.primary || v === VARIANTS.emphatic) : !!tick;
  const handlePress = onPress && ticks
    ? (e) => { haptics.selection(); return onPress(e); }
    : onPress;
  const iconFg = v.iconFg ?? v.fg;
  // The redesign sets the label in its own role (button 16, action 14 for a
  // compact one) at the role's own text-size cap, and lets it wrap whole
  // instead of cutting a word; the legacy label keeps its size and chrome cap.
  // A filled button's label keeps the ink made for that fill, whatever `textStyle` says: a caller's page ink on the fill
  // was invisible in both looks (the saved meal's "Save", 26 Dec 2026). An unfilled button's label may still be recoloured.
  const ownInk = v === VARIANTS.primary || v === VARIANTS.emphatic || v === VARIANTS.destructive ? { color: v.fg } : null;
  const labelRole = redesign ? designRole(size === 'sm' ? 'action' : 'button', v.fg) : null;
  const labelProps = redesign
    ? { maxFontSizeMultiplier: labelScaleCap ? Math.min(labelScaleCap, labelRole.maxFontSizeMultiplier) : labelRole.maxFontSizeMultiplier, style: [labelRole.style, styles.redesignLabel, textStyle, ownInk] }
    : { maxFontSizeMultiplier: fontScaleCaps.reading, style: [styles.label, { color: v.fg, fontSize: s.font, lineHeight: Math.round(s.font * lineHeight.snug) }, textStyle, ownInk] };

  const content = phase === 'loading' ? (
    <ActivityIndicator color={v.fg} />
  ) : phase === 'success' ? (
    <>
      <Ionicons name="checkmark" size={s.icon} color={v.fg} />
      {successLabel ? (
        <Text {...labelProps}>
          {successLabel}
        </Text>
      ) : null}
    </>
  ) : (
    <>
      {waiting ? (
        <ActivityIndicator size="small" color={iconFg} testID={testID ? `${testID}-waiting` : undefined} />
      ) : icon ? <Ionicons name={icon} size={s.icon} color={iconFg} /> : null}
      {title != null ? (
        <Text
          // The redesign never shrinks or cuts a label (items 61 and 62): `singleLine` only
          // applies to the legacy button. Paired buttons that need equal height are Step 5's call.
          numberOfLines={singleLine && !redesign ? 1 : undefined}
          adjustsFontSizeToFit={singleLine && !redesign}
          minimumFontScale={singleLine && !redesign ? 0.8 : undefined}
          {...labelProps}
          >
          {title}
        </Text>
      ) : null}
      {children}
      {trailingIcon ? <Ionicons name={trailingIcon} size={s.icon} color={iconFg} /> : null}
    </>
  );

  // Cross-fade the phases inside the locked container. Same defensive shape
  // as AnimatedRow: reduce motion (or unavailable builders) falls back to an
  // instant swap rather than ever risking a render throw.
  let morphed = content;
  if (!reduceMotion) {
    try {
      morphed = (
        <Reanimated.View
          key={phase}
          entering={FadeIn.duration(motion.state)}
          exiting={FadeOut.duration(motion.state)}
          style={[styles.contentRow, { gap: s.gap }, redesign && { flexShrink: 1, minWidth: 0 }]}
        >
          {content}
        </Reanimated.View>
      );
    } catch (_) {
      morphed = content;
    }
  }

  const reasonShown = !!disabledReason && disabled && phase === 'idle';
  const button = (
    <PressableCard
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityHint={reasonShown ? disabledReason : accessibilityHint}
      accessibilityState={mergedAccessibilityState}
      testID={testID}
      hitSlop={effectiveHitSlop}
      style={[
        styles.base,
        {
          backgroundColor: v.bg,
          borderColor: v.border,
          borderWidth: v.border === 'transparent' ? 0 : 1,
          // Design audit 2026-12-19 (#28): a borderless button carries the 1 px its outlined partner spends on
          // the outline as padding, so a filled and an outlined button of the same size are the same box and a
          // flex:1 pair ("Apply" and "Keep as is") splits the row exactly in half.
          paddingVertical: s.pv + (redesign && v.border === 'transparent' ? 1 : 0),
          paddingHorizontal: bareText ? 0 : s.ph + (redesign && v.border === 'transparent' ? 1 : 0),
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        // 52 tall like the approved main button; a compact one keeps its own
        // height and grows its TOUCH area to 48/44 through hitSlop (S3).
        redesign && { borderRadius: redesignTokens.round.button, minHeight: size === 'sm' ? 36 : 52 },
        // Design audit 2026-12-19 (#11): compact boxed buttons stacked at the ends of rows ("Edit" over "Log food",
        // "Log weight" over "Log food") were as wide as their words, so their left edges stepped. One floor width
        // (the widest common compact label, "Log weight") lines them up; a longer label still grows.
        redesign && size === 'sm' && !fullWidth && !bareText && { minWidth: COMPACT_MIN_WIDTH },
        // A fit-content button never grows past its parent: a long label wraps inside it (the row above
        // may shrink) instead of the button running off the right edge at large text or 360 wide.
        redesign && !fullWidth && { maxWidth: '100%' },
        isDisabled && phase === 'idle' && !(quietDisabled && (v === VARIANTS.primary || v === VARIANTS.emphatic)) && styles.disabled,
        style,
      ]}
    >
      <View
        onLayout={onContentLayout}
        style={[
          styles.contentRow,
          { gap: s.gap },
          // Redesign: the row may shrink to the button's width, so a label too long for it
          // wraps whole inside (LOC-742 clip check, 360 wide at 2.0x: "See this week's coaching"
          // ran 17 px past the page). Without it the row keeps its one-line width.
          redesign && { flexShrink: 1, minWidth: 0 },
          phase !== 'idle' && idleSize
            ? { minWidth: idleSize.width, minHeight: idleSize.height }
            : null,
        ]}
      >
        {morphed}
      </View>
    </PressableCard>
  );
  if (!reasonShown) return button;
  const reasonRole = designRole('detail', t.colors.textMuted);
  return (
    <View style={fullWidth ? styles.reasonWrap : styles.reasonWrapFit}>
      {button}
      <Text
        testID="button-disabled-reason"
        maxFontSizeMultiplier={reasonRole.maxFontSizeMultiplier}
        style={[reasonRole.style, styles.reason]}
      >
        {disabledReason}
      </Text>
    </View>
  );
}

// LOC-861 (piece 4): the approved kit's four button names, as the one Button.
// They are not second components: each fixes the variant and nothing else, so a
// screen reading "PrimaryButton" gets the 52 high solid ink button, "Secondary"
// the outlined one and "TextAction" the quiet text one. `label` is the title.
export function PrimaryButton({ label, ...rest }) { return <Button variant="primary" title={label} {...rest} />; }
export function SecondaryButton({ label, ...rest }) { return <Button variant="secondary" title={label} {...rest} />; }
export function TextAction({ label, ...rest }) { return <Button variant="tertiary" size="sm" fullWidth={false} title={label} {...rest} />; }

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // One disabled treatment app-wide. Applied only in the idle phase: the
  // loading/success phases are busy states, not "unavailable" states, and
  // dimming them would read as a fault at the exact committing moment.
  disabled: { opacity: 0.5 },
  label: {
    fontFamily: fontFamily.semibold,
  },
  // Redesign: a label longer than the button wraps whole (never clipped) and
  // centres; the button grows to hold it.
  redesignLabel: { flexShrink: 1, textAlign: 'center' },
  // F-448: the reason sits straight under the button, in the button's own width.
  reasonWrap: { alignSelf: 'stretch', gap: spacing.xs },
  reasonWrapFit: { alignSelf: 'flex-start', gap: spacing.xs },
  reason: { textAlign: 'center' },
});
