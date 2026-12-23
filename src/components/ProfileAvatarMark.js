import { StyleSheet, View } from 'react-native';
import Text from './Text';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontWeight, radius, spacing, type, circle, withAlpha, alpha, motion } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { avatarPresetFor } from '../lib/profileAvatarPresets';
import useAppStore from '../store/useAppStore';

function initialFor(displayName) {
  const first = String(displayName || 'Athlete').trim()[0];
  return (first || 'A').toUpperCase();
}

export default function ProfileAvatarMark({
  avatarUri,
  presetKey,
  displayName,
  size = 56,
  editable = false,
  selected = false,
  style,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const preset = presetKey ? avatarPresetFor(presetKey) : null;
  const accent = t.colors[preset?.tone || 'primary'] || t.colors.primary;
  // Lead visual review 2026-09-06, ruling V5: an unselected preset's ring is
  // neutral (`border` at `alpha.edge`), never the preset's own accent — the
  // accent stays in the glyph and the tint below. Only the selected ring is
  // amber.
  const borderColor = selected ? t.colors.primary : withAlpha(t.colors.border, alpha.edge);
  const baseStyle = [
    styles.avatar,
    {
      width: size,
      height: size,
      borderRadius: circle(size),
      borderColor,
      backgroundColor: preset ? withAlpha(accent, alpha.tint) : t.colors.primaryBg,
    },
    style,
  ];
  // Founder defect 2026-09-14 ("it looks rubbish"): both of these floored
  // at 20 dp, so a 24 dp avatar in a cohort stack drew a 20 dp glyph AND a
  // 20 dp badge inside a 24 dp disc with a 2 dp ring -- an unreadable blob
  // rather than a person. The floor now scales with the mark, so the look
  // at 40 dp and above is byte-identical to before and only the small
  // sizes are fixed. The preset badge is a PICKER affordance (the selection
  // tick, or the category on the editable mark). Seen on an Android emulator,
  // 2026-12-23: on a list row or a profile it sat over the glyph, at every
  // size, so a mark that is only being shown draws no badge.
  const iconSize = Math.max(Math.round(size * 0.38), Math.min(20, Math.round(size * 0.5)));
  const badgeSize = Math.max(Math.round(size * 0.34), Math.min(20, Math.round(size * 0.42)));
  const showBadge = selected || editable;

  if (avatarUri) {
    return (
      <View style={baseStyle}>
        <Image
          source={{ uri: avatarUri }}
          style={styles.image}
          contentFit="cover"
          transition={reduceMotion ? 0 : motion.state}
        />
        {editable ? (
          <View style={[styles.badge, live.badge, { width: badgeSize, height: badgeSize, borderRadius: circle(badgeSize), backgroundColor: t.colors.primaryFill }]}>
            <Ionicons name="camera-outline" size={Math.max(12, Math.round(size * 0.17))} color={t.colors.onPrimary} />
          </View>
        ) : null}
      </View>
    );
  }

  if (preset) {
    const badge = showBadge ? (
      <View style={[styles.badge, live.badge, styles.badgeOutside, { width: badgeSize, height: badgeSize, borderRadius: circle(badgeSize), backgroundColor: selected ? t.colors.primary : t.colors.surface }]}>
        <Ionicons
          name={selected ? 'checkmark' : preset.badgeIcon}
          size={Math.max(10, Math.round(badgeSize * 0.6))}
          color={selected ? t.colors.onPrimary : accent}
        />
      </View>
    ) : null;
    const glyph = <Ionicons name={preset.icon} size={iconSize} color={accent} />;
    // The badge hangs off the rim, outside the clipped disc, so the glyph under it can still be read.
    if (showBadge) {
      return (
        <View style={{ width: size, height: size }}>
          <View style={baseStyle}>{glyph}</View>
          {badge}
        </View>
      );
    }
    return <View style={baseStyle}>{glyph}</View>;
  }

  return (
    <View style={baseStyle}>
      <Text style={[styles.initial, live.initial, { fontSize: Math.round(size * 0.34) }]}>{initialFor(displayName)}</Text>
      {editable ? (
        <View style={[styles.badge, live.badge, { width: badgeSize, height: badgeSize, borderRadius: circle(badgeSize), backgroundColor: t.colors.primaryFill }]}>
          <Ionicons name="camera-outline" size={Math.max(12, Math.round(size * 0.17))} color={t.colors.onPrimary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  initial: { ...type.h3, color: colors.primary, fontWeight: fontWeight.black },
  badge: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.surface,
    borderRadius: radius.full,
  },
  badgeOutside: { right: -spacing.xs, bottom: -spacing.xs },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BottomSheet.js's buildLiveStyles. `avatar`/`image` carry no colour tokens
// of their own (borderColor/backgroundColor are supplied inline per call, see
// baseStyle above).
function buildLiveStyles(t) {
  return {
    initial: { ...t.type.h3, color: t.colors.primary },
    badge: { borderColor: t.colors.surface },
  };
}
