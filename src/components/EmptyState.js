import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Icon from './Icon';
import Press from './Press';
import Button from './Button';
import { colors, spacing, radius, type, withAlpha, alpha, redesignTokens, circle } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useGlyphScale from '../hooks/useGlyphScale';
import { designRole } from '../styles/designRole';

/**
 * Shared empty-state component used across screens.
 * Adherence-neutral, no shame copy, purely directional ("here's what to do next").
 *
 * Props:
 *   icon       - Ionicons name (default 'information-circle-outline')
 *   title      - short headline
 *   text       - one or two sentence explanation
 *   actionLabel / onAction         - primary CTA (optional)
 *   actionAccessibilityLabel       - overrides the primary CTA's a11y label (defaults to actionLabel, same as Button)
 *   secondaryLabel / onSecondary   - secondary CTA (optional)
 *   secondaryAccessibilityLabel    - overrides the secondary CTA's a11y label (defaults to secondaryLabel)
 *   secondaryKind                  - what the secondary CTA is, so it does not draw as bare text (lane T, 2026-12-20):
 *                'door'   -> a word that goes somewhere: the quiet text button with its forward chevron;
 *                'action' -> does something in place: the compact outlined button;
 *                absent keeps today's look. A secondary that is the ONLY control always draws as the outlined main action.
 *   ghost      - if true, renders faint/dismissible "your data will look like this" style
 *   onDismiss  - if provided with ghost, shows a dismiss control
 *   compact    - tighter padding for inline use
 *   busy       - primary action is mid-attempt (item 3, D141): disables the
 *                primary Button and morphs it to Button's own inline
 *                ActivityIndicator/busy treatment (ADX-B26.1a). The
 *                accessibility label stays the original actionLabel even
 *                while the visual content is the spinner (Button always
 *                sets accessibilityLabel from `title`), and
 *                accessibilityState carries disabled+busy the same way
 *                every other Button in the app does. The secondary action
 *                is left enabled -- ruling: "Browse plans" never conflicts
 *                with an in-flight "Start with a plan" preview.
 */
// The one pair of calls to action, shared by the redesign and the old look: the main button (the
// screen's one charcoal button) and, when given, the outlined secondary. `size` is the old look's
// "md"; the redesign takes the Button default.
function EmptyActions({
  containerStyle, size, stretch, actionLabel, onAction, actionAccessibilityLabel, busy,
  secondaryLabel, onSecondary, secondaryAccessibilityLabel, secondaryKind, quiet = false,
}) {
  if (!actionLabel && !secondaryLabel) return null;
  return (
    <View style={containerStyle}>
      {actionLabel && onAction && (
        <Button title={actionLabel} onPress={onAction} variant={quiet ? 'secondary' : 'primary'} tick={quiet ? true : undefined} size={size} fullWidth={!!stretch} accessibilityLabel={actionAccessibilityLabel} loading={busy} />
      )}
      {/* sweep-allow competing-primary: the second action is outlined, or the quiet text action when the first is outlined; never a second filled button */}
      {secondaryLabel && onSecondary && (
        <Button
          title={secondaryLabel}
          onPress={onSecondary}
          variant={!quiet || secondaryKind === 'action' || !(actionLabel && onAction) ? 'secondary' : 'tertiary'}
          trailingIcon={quiet && secondaryKind === 'door' && actionLabel && onAction ? 'chevron-forward' : undefined}
          size={size ?? (quiet && secondaryKind === 'action' && actionLabel && onAction ? 'sm' : undefined)}
          fullWidth={false}
          accessibilityLabel={secondaryAccessibilityLabel}
        />
      )}
    </View>
  );
}

export default function EmptyState({
  icon = 'information-circle-outline',
  title,
  text,
  actionLabel,
  onAction,
  actionAccessibilityLabel,
  secondaryLabel,
  onSecondary,
  secondaryAccessibilityLabel,
  secondaryKind,
  ghost = false,
  onDismiss,
  compact = false,
  busy = false,
  // The approved empty block's one main action spans the page (Dimension and Board frames); the default stays
  // the compact left-aligned button every other empty state draws.
  stretch = false,
  // Design round 3 (2026-12-20, X-031): the page's single action is the kit PRIMARY (a not-set-up page, "Set up coaching"), not the outline.
  primary = false,
}) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const glyph = useGlyphScale();
  const live = buildLiveStyles(t);
  if (t.redesign) {
    // LOC-742 Step 2 (kit EmptyBlock): a page title, one plain muted line and
    // one main button, left-aligned on the page: no icon tile, no card, no
    // dashed ghost box. A ghost (a "this is what it will look like" prompt)
    // keeps its dismiss control but drops the box. The main action is the
    // screen's one charcoal button; a second action is the outlined one.
    // Design audit 2026-12-19 (#46): one empty-state form app-wide, and it sits under the screen's own 24 px title, so
    // its headline is the 15 semibold row label (a second 24 px headline read as a second page), then the one muted
    // line, then at most one outlined action (the screen's one filled button stays the screen's).
    const title_ = designRole('labelStrong', t.colors.textPrimary);
    const text_ = designRole('sub', t.colors.textMuted);
    return (
      <View style={[styles.designWrap, compact && styles.designWrapCompact]}>
        {ghost && onDismiss ? (
          <Press label="Dismiss" style={styles.designDismiss} onPress={onDismiss} hitSlop={redesignTokens.hit.slop(44)}>
            <Icon name="close" role="control" color={t.colors.textMuted} />
          </Press>
        ) : null}
        {!!title && <Text accessibilityRole="header" maxFontSizeMultiplier={title_.maxFontSizeMultiplier} style={title_.style}>{title}</Text>}
        {!!text && <Text maxFontSizeMultiplier={text_.maxFontSizeMultiplier} style={[text_.style, styles.designText]}>{text}</Text>}
        <EmptyActions
          containerStyle={[styles.designActions, (stretch || primary) && styles.designActionsStretch]}
          stretch={stretch || primary}
          quiet={!primary}
          actionLabel={actionLabel} onAction={onAction} actionAccessibilityLabel={actionAccessibilityLabel} busy={busy}
          secondaryLabel={secondaryLabel} onSecondary={onSecondary} secondaryAccessibilityLabel={secondaryAccessibilityLabel} secondaryKind={secondaryKind}
        />
      </View>
    );
  }
  return (
    <View
      style={[
        styles.card,
        live.card,
        compact && styles.cardCompact,
        ghost && [styles.cardGhost, live.cardGhost],
      ]}
    >
      {ghost && onDismiss && (
        <Press
          label="Dismiss"
          style={styles.dismiss}
          onPress={onDismiss}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Icon name="close" role="inline" scale={glyph} tight={glyph > 1} color={t.colors.textMuted} />
        </Press>
      )}

      <View style={[styles.iconWrap, live.iconWrap, compact && styles.iconWrapCompact, ghost && [styles.iconWrapGhost, live.iconWrapGhost]]}>
        <Icon name={icon} role={compact ? 'control' : 'feature'} color={ghost ? t.colors.textMuted : t.colors.primary} />
      </View>

      {!!title && (
        <Text style={[styles.title, live.title, ghost && [styles.titleGhost, live.titleGhost]]}>{title}</Text>
      )}
      {!!text && (
        <Text style={[styles.text, live.text]}>{text}</Text>
      )}

      {/* D1 sweep (f): the CTAs are the shared Button primitive, so empty
          states carry the app's one press model / disabled treatment instead
          of the last two hand-rolled primaryBtn blocks. */}
      <EmptyActions
        containerStyle={styles.actions}
        size="md"
        actionLabel={actionLabel} onAction={onAction} actionAccessibilityLabel={actionAccessibilityLabel} busy={busy}
        secondaryLabel={secondaryLabel} onSecondary={onSecondary} secondaryAccessibilityLabel={secondaryAccessibilityLabel} secondaryKind={secondaryKind}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    // radius.lg, not md: Card's own docblock records the 2026-07-09 fix (A-1)
    // that moved the card radius to lg precisely so two different corner radii
    // never sit side by side on one screen. EmptyState was missed by that
    // sweep and kept md, so on every screen that shows an empty state beside
    // a Card the two boxes had visibly different corners.
    borderRadius: radius.lg,
    padding: spacing.xxl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    gap: spacing.md,
  },
  cardCompact: { padding: spacing.lg },
  cardGhost: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
    borderColor: colors.borderSubtle,
    opacity: 0.75,
  },
  dismiss: { position: 'absolute', top: spacing.md, right: spacing.md, padding: spacing.xxs },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: circle(52),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: withAlpha(colors.primary, alpha.edge),
  },
  iconWrapCompact: { width: 44, height: 44 },
  iconWrapGhost: {
    backgroundColor: colors.surface2,
    borderColor: colors.borderSubtle,
  },
  title: {
    ...type.title,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  titleGhost: { color: colors.textMuted },
  text: {
    ...type.bodySm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs, flexWrap: 'wrap', justifyContent: 'center' },
  designWrap: { paddingTop: spacing.md, alignItems: 'flex-start' },
  designWrapCompact: { paddingTop: spacing.sm },
  designText: { marginTop: 8 },
  // A column, not a wrapping row: at the largest text size a long label ("Share my consistency") held its
  // one-line width and ran past the page edge (clip check, LOC-871); a column lets it wrap inside the page.
  designActions: { alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.lg },
  designActionsStretch: { alignSelf: 'stretch', alignItems: 'stretch' },
  designDismiss: { alignSelf: 'flex-end', minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles -- the
// component calls `const t = useTheme(); const live = buildLiveStyles(t);`
// and appends `live.KEY` after `styles.KEY` in each style array. Only
// mirrors the colour-bearing sub-properties of the matching frozen style, at
// identical rest values; cardCompact/iconWrapCompact/dismiss/actions have no
// colour tokens, so there is nothing to unfreeze for them.
function buildLiveStyles(t) {
  return {
    card: { backgroundColor: t.colors.surface, borderColor: t.colors.borderSubtle },
    cardGhost: { borderColor: t.colors.borderSubtle },
    iconWrap: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    iconWrapGhost: { backgroundColor: t.colors.surface2, borderColor: t.colors.borderSubtle },
    title: { ...t.type.title, color: t.colors.textPrimary },
    titleGhost: { color: t.colors.textMuted },
    text: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
