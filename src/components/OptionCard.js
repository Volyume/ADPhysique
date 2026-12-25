import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Icon from './Icon';
import Press from './Press';
import { radius, spacing, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { selectedChoice, selectedRow } from '../styles/selected';
import { fontFamily } from '../styles/fontFamily';
import { themedStyles } from '../hooks/useThemedStyles';

// A full-width selectable card: an icon, a label, a one-line detail, and a
// checkmark when selected. Shared by the onboarding wizard and the coached
// builder for choices that read better with a description visible (experience,
// equipment, focus, recovery) so the two flows use the same control.
// `accessibilityRole` (additive, 2026-09-03): the Injuries and limitations wizard uses
// this card for multi-select steps too, where a screen reader must hear
// "checkbox, checked" rather than "radio, selected". Default unchanged.
// `inPanel` (design round 3, 2026-12-20, X-017): the card is a ROW of a shared panel (no box of its own, a hairline above
// every row but `first`), for a list of choices that sits in one panel beside the screen's other controls.
export default function OptionCard({ icon, label, detail, active, onPress, iconSize = 18, accessibilityRole = 'radio', inPanel = false, first = false }) {
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  // Round 8 (LQ6-008): at large text the description takes the row's full width under the icon, title and tick (beside them it
  // was squeezed to a 220 px column of three or four lines); at normal text the row is as before.
  const stacked = useStackAtLargeText() && !!detail;
  // LOC-861 (F-322): under the redesign the chosen card uses the one shared
  // selected grammar (ink edge, SemiBold label, tick); the legacy tint stays
  // for the legacy look.
  const choice = t.redesign ? selectedChoice(t, !!active, { horizontal: spacing.lg, vertical: spacing.lg }) : null;
  // Design round 6 (018, 2026-12-20): a row of a shared panel takes the standard chosen-row style (selectedRow), under the panel's own
  // hairline, not a box of its own.
  const rowStyle = inPanel && t.redesign ? selectedRow(t, !!active, { vertical: spacing.sm, bleed: redesignTokens.space.sm }) : null;
  return (
    <>
    {inPanel && !first ? <View style={[styles.panelRule, { backgroundColor: redesignTokens.color.lineInPanel }]} /> : null}
    <Press
      label={label}
      style={inPanel
        ? [styles.panelRow, rowStyle]
        : [styles.card, active && styles.cardActive, choice && choice.box]}
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityRole === 'checkbox' ? { checked: !!active } : { selected: !!active }}
    >
      {(() => {
        const head = (
          <>
            <View style={styles.iconWrap}>
              <Icon name={icon} role={iconSize > 20 ? 'control' : 'row'} color={active ? t.colors.primary : t.colors.textSecondary} />
            </View>
            <View style={styles.body}>
              <Text style={[styles.label, active && styles.labelActive, (choice || rowStyle) && active && { fontFamily: fontFamily.semibold, color: t.colors.textPrimary }]}>{label}</Text>
              {detail && !stacked ? <Text style={styles.detail}>{detail}</Text> : null}
            </View>
            {active ? <Icon name="checkmark-circle" role="row" color={t.colors.primary} /> : null}
          </>
        );
        return stacked ? (
          <View style={styles.stackedBody}>
            <View style={styles.headRow}>{head}</View>
            <Text style={styles.detail}>{detail}</Text>
          </View>
        ) : head;
      })()}
    </Press>
    </>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      borderRadius: radius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      padding: spacing.lg,
      marginBottom: spacing.sm,
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
    },
    // Round 8 (V8-001, 2026-12-20): rows are 8 tall plus a 4 margin each side of the hairline, so two chosen rows sit 9 apart (never stacked boxes).
    panelRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.sm },
    panelRule: { height: StyleSheet.hairlineWidth, marginVertical: spacing.xs },
    cardActive: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      backgroundColor: t.colors.surface2,
    },
    body: { flex: 1 },
    // Large text: the head row (icon, title, tick) and the description under it, full width.
    stackedBody: { flex: 1, gap: spacing.xs },
    headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    label: { marginBottom: spacing.xs, ...t.type.bodyStrong, color: t.colors.textPrimary },
    labelActive: { color: t.colors.primary },
    detail: { ...t.type.bodySm, color: t.colors.textSecondary },
  });
}


