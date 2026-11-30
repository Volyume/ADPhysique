/**
 * NavRow and NavGroup: the grouped list of tappable rows the Coach tab (YouScreen)
 * has always used, extracted so the Progress doors (D214 lane 3) read the same
 * component (the Volume heatmap's "Volume targets" door it was first shared
 * with is gone: the editor was removed, D219, founder answer 2026-10-05).
 *
 * Moved from YouScreen.js: same selection haptic, same layout. D214 (plan
 * 7.0 rule 3, "amber only on an action, at most one per screen, never on a
 * fact"; D174's "accent as decoration" ruling): the icon tile is INK now
 * (`surface2` behind a `textSecondary` glyph) rather than amber on
 * `primaryBg`, so a list of five doors no longer carries five accents and
 * the one amber on a screen stays its one action. The spoken label carries
 * the `sub` line too, so a gate such as "N sessions to go" is read aloud.
 * The frozen `styles` block carries
 * layout and tokens at rest; `buildLiveStyles` mirrors only its colour- and
 * type-bearing keys so the row follows a theme change with no restart (the
 * tree's frozen-plus-live pattern).
 */
import { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing, radius, type, iconSize, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import * as haptics from '../lib/haptics';
import PressableCard from './PressableCard';

// CP-10 batch G (2026-07-11): sibling function-component scope (not
// prop-drilled `live`/`t` from YouScreen, matching NutritionTargetsScreen's
// MacroCard/WhySection precedent from batch E), own useTheme() call and the
// shared buildLiveStyles(t) (same `styles` block this component reads).
// FOUNDER DECISION (fully free, no tier split): the `pro` flag (ProBadge +
// "Part of Pro" accessibility suffix) is retired -- no row on this screen
// gates on tier any more.
export function NavRow({ icon, label, sub, onPress, haptic = true }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // R9 (D70): the house selection() beat on every nav-row tap, added once
  // here so all consumers gain it together (haptics vocabulary rule;
  // navigation taps are never the ED diary-marking exception).
  // D230 R4: `haptic={false}` is for a row whose tap WRITES the diary (the
  // Diary's copy-from-another-day rows), which keeps the recorded no-haptic
  // exception for diary-marking moments. Absent, every row ticks as before.
  const handlePress = onPress
    ? (haptic ? () => { haptics.selection(); onPress(); } : onPress)
    : onPress;
  if (t.redesign) {
    // LOC-742 Step 2: the approved hairline row (kit RowLink): a plain muted
    // glyph, the label, a muted detail, a chevron, at least 48 dp tall, and
    // the row reflows (text wraps whole) instead of cutting at large text.
    const label_ = designRole('label', t.colors.textPrimary);
    const detail_ = designRole('detail', t.colors.textMuted);
    return (
      <PressableCard
        style={[styles.designRow, { borderTopColor: t.colors.borderSubtle }]}
        onPress={handlePress}
        accessibilityLabel={sub ? `${label}. ${sub}` : label}
      >
        <Ionicons name={icon} size={22} color={t.colors.textMuted} />
        <View style={styles.navRowText}>
          <Text maxFontSizeMultiplier={label_.maxFontSizeMultiplier} style={label_.style}>{label}</Text>
          {sub ? <Text maxFontSizeMultiplier={detail_.maxFontSizeMultiplier} style={[detail_.style, styles.designDetail]}>{sub}</Text> : null}
        </View>
        <Ionicons name="chevron-forward" size={17} color={t.colors.textMuted} />
      </PressableCard>
    );
  }
  return (
    <PressableCard
      style={[styles.navRow, live.navRow]}
      onPress={handlePress}
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
    >
      <View style={[styles.navRowIcon, live.navRowIcon]}>
        <Ionicons name={icon} size={18} color={t.colors.textSecondary} />
      </View>
      <View style={styles.navRowText}>
        <View style={styles.navRowLabelRow}>
          <Text style={[styles.navRowLabel, live.navRowLabel]}>{label}</Text>
        </View>
        {sub ? <Text style={[styles.navRowSub, live.navRowSub]}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
    </PressableCard>
  );
}

/**
 * NavGroup
 *
 * One grouped list for a run of NavRows. Each row used to be its own Card,
 * so a section of four links rendered as four separate surfaces with four
 * borders and four sets of padding -- ten near-identical boxes down the
 * screen, with the athlete's own profile card carrying exactly the same
 * weight as a link to a settings page. Nothing ranked.
 *
 * The rows now share one container and are separated by the hairline the
 * rest of the app uses, which is the same shape Settings has always had
 * (SettingsPrimitives' `section` + SettingRow), so the two nav surfaces
 * finally read as one system. The hero cards above keep the Card treatment
 * and are once again the only card-weight objects on the screen.
 */
export function NavGroup({ children }) {
  const t = useTheme();
  if (t.redesign) return <View style={styles.designGroup}>{children}</View>;
  return (
    <View style={[styles.navGroup, { backgroundColor: t.colors.surface, borderColor: t.colors.borderSubtle }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  navGroup: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  navRowIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRowText: { flex: 1, minWidth: 0 },
  // Redesign: rows on the page, separated by the hairline, no box around them.
  designGroup: { overflow: 'hidden' },
  designRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: redesignTokens.space.md - 1,
    minHeight: 52,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  designDetail: { marginTop: 2 },
  navRowLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  navRowLabel: { ...type.bodyStrong, color: colors.textPrimary },
  navRowSub: { ...type.caption, color: colors.textSecondary, marginTop: spacing.xxs },
});

// The frozen `styles` block above stays byte-identical to the one YouScreen
// carried. This mirrors ONLY the colour/type-bearing sub-properties at
// identical rest values, so the rows carry no static island under a live
// theme toggle.
function buildLiveStyles(t) {
  return {
    navRow: { borderBottomColor: t.colors.borderSubtle },
    navRowIcon: { backgroundColor: t.colors.surface2 },
    navRowLabel: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    navRowSub: { ...t.type.caption, color: t.colors.textSecondary },
  };
}
