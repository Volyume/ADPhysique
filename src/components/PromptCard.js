/**
 * PromptCard: the one dismissible prompt card (design audit 2026-12-19, batch 1, rows 8, 12, 17, 29, 40).
 *
 * Today drew three prompts three ways (the plan-update notice inset 12, the Community introduction as faded text
 * on the page with a small "Not now" box under it, the injuries offer as a filled card with a chevron and a cross),
 * and Nutrition, the check-in and the meal builder each drew their own tip with a bare "Got it" or "Not now". This
 * is the one: the panel (the card colour, the panel radius 12, the panel inset 16), an optional title, one line,
 * ONE action at the end of the copy, and the cross that puts the prompt away.
 *
 * The action is one of two faces, as NavRow's: `actionKind="link"` (default) when the prompt goes somewhere (the
 * whole card is the tap, the action word carries the kit's link face with its chevron: "Update", "Set it up");
 * `actionKind="button"` when it does something in place (the kit's compact outlined button: "Do a scan"). The
 * cross sits on the panel's inner edge, where every row's chevron sits, and keeps a 44 dp touch area.
 *
 * Presentation only: every handler and its spoken name come from the caller.
 */
import { StyleSheet, View } from 'react-native';
import Press from './Press';
import Text from './Text';
import Icon from './Icon';
import PressableCard from './PressableCard';
import Button from './Button';
import { SectionLinkFace } from './SectionHeader';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useGlyphScale from '../hooks/useGlyphScale';
import { designRole } from '../styles/designRole';
import { redesignTokens } from '../styles/theme';

const pv = redesignTokens;
const CROSS = pv.iconRole.inline;

/**
 * @param {{ title?: string, line?: string, icon?: string, actionLabel?: string, actionKind?: 'link'|'button',
 *   onPress?: () => void, onAction?: () => void, accessibilityLabel?: string, actionAccessibilityLabel?: string,
 *   onDismiss?: () => void, dismissLabel?: string, wrap?: boolean, testID?: string, dismissTestID?: string, actionTestID?: string,
 *   secondaryLabel?: string, onSecondary?: () => void, secondaryAccessibilityLabel?: string, secondaryTestID?: string,
 *   style?: any }} props
 */
export default function PromptCard({
  title, line, icon, actionLabel, actionKind = 'link', onPress, onAction, accessibilityLabel, actionAccessibilityLabel,
  onDismiss, dismissLabel, wrap = true, testID, dismissTestID, actionTestID, style,
  secondaryLabel, onSecondary, secondaryAccessibilityLabel, secondaryTestID,
}) {
  const t = useTheme();
  const glyph = useGlyphScale();
  // At large text the copy takes the whole row and the action drops under it (the kit's 1.3 rule): beside it, at
  // 2.0x, the copy was squeezed to a word a line ("Any / injuries / or / limitations?") on Today. A button action
  // always sits under the copy, at its left edge: beside it, a two-sentence prompt was squeezed into a 160 column.
  const stacked = useStackAtLargeText();
  // Design audit r8 V-053/V-004: a titled prompt with a line of copy takes the row and its action drops under it, at
  // every width; beside the action the copy was a 150 px column of six lines at 412 and four at 360.
  const titledLine = !!(title && line && actionLabel);
  const title_ = designRole('label', t.colors.textPrimary);
  // A prompt with a title reads its line as the muted detail; a one-line notice reads it as the body line.
  const muted = t.colors.textMuted;
  const line_ = designRole(title ? 'detail' : 'sub', title ? muted : t.colors.textPrimary);
  const spoken = accessibilityLabel || [title, line].filter(Boolean).join('. ');
  const copy = (
    <View style={[styles.copy, (stacked || actionKind === 'button' || titledLine) && styles.copyStacked]}>
      {title ? <Text maxFontSizeMultiplier={title_.maxFontSizeMultiplier} style={title_.style}>{title}</Text> : null}
      {line ? (
        <Text
          maxFontSizeMultiplier={line_.maxFontSizeMultiplier}
          style={[line_.style, title ? styles.detail : null]}
          numberOfLines={wrap ? undefined : 2}
        >
          {line}
        </Text>
      ) : null}
    </View>
  );
  const linkBody = (
    <PressableCard onPress={onPress} accessibilityLabel={spoken} style={styles.body} testID={testID}>
      {icon ? <Icon name={icon} role="row" color={muted} /> : null}
      {copy}
      {actionLabel ? (
        <View style={styles.link}>
          <SectionLinkFace label={actionLabel} />
        </View>
      ) : null}
    </PressableCard>
  );
  const buttonBody = (
    <View style={styles.body} testID={testID} accessibilityLabel={spoken}>
      {icon ? <Icon name={icon} role="row" color={muted} /> : null}
      {copy}
      {actionLabel ? (
        <View style={[styles.actions, stacked && styles.actionsStacked]}>
          <Button
            variant="secondary"
            size="sm"
            fullWidth={false}
            title={actionLabel}
            onPress={onAction}
            accessibilityLabel={actionAccessibilityLabel || actionLabel}
            testID={actionTestID}
          />
          {/* Usability round one (F2-8, 2026-12-20): an optional quiet second answer beside the action (a tertiary
              text button), for a question with a plain "no" ("None"). Absent for every other prompt. */}
          {secondaryLabel && onSecondary ? (
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              title={secondaryLabel}
              onPress={onSecondary}
              accessibilityLabel={secondaryAccessibilityLabel || secondaryLabel}
              testID={secondaryTestID}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
  return (
    <View style={[styles.panel, { backgroundColor: t.colors.surface }, style]}>
      {actionKind === 'button' ? buttonBody : linkBody}
      {onDismiss ? (
        <Press
          onPress={onDismiss}
          hitSlop={pv.hit.slop(Math.round(CROSS * glyph))}
          label={dismissLabel || `Dismiss: ${spoken}`}
          testID={dismissTestID}
          style={[styles.cross, title && line ? styles.crossTop : null, glyph > 1 && { width: Math.round(CROSS * glyph), minHeight: Math.round(CROSS * glyph) }]}
        >
          <Icon name="close" role="inline" scale={glyph} tight={glyph > 1} color={muted} />
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: pv.round.panel,
    borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge,
    paddingHorizontal: pv.space.lg,
    columnGap: pv.space.md,
  },
  body: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingVertical: pv.space.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: pv.space.md,
    rowGap: pv.space.xs,
  },
  copy: { flexShrink: 1, flexGrow: 1, flexBasis: 160, minWidth: 0 },
  copyStacked: { flexBasis: '100%' },
  detail: { marginTop: pv.space.xxs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: pv.space.md, rowGap: pv.space.xs },
  // At large text a second action drops under the first, so neither is squeezed past the panel edge.
  actionsStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  link: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs },
  // The cross is drawn at the inline glyph's size on the panel's inner edge (the chevron column of every row);
  // its touch area is grown to 44 dp by the slop, so it never pushes the copy in.
  cross: { width: CROSS, minHeight: CROSS, alignItems: 'center', justifyContent: 'center' },
  // Design round 3 (2026-12-20, X-024): on a titled prompt with a line of copy the cross sits at the top right, beside the title, not mid-right of the whole card.
  // Design round 4 (Z-015): a title alone is one line, so the cross is centred on it like every other row's.
  crossTop: { alignSelf: 'flex-start', marginTop: pv.space.md },
});
