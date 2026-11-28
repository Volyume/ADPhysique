/**
 * Buttons. One filled charcoal PrimaryButton per screen (the approved
 * hierarchy), an outlined SecondaryButton beside it (Scan, S9 stronger
 * outline), and quiet TextAction / TextLink for everything else.
 * Maps to src/components/Button.js (variants primary / secondary / tertiary);
 * the amber glyph sits inside the primary only, where it clears 8.51:1.
 * Hit areas follow S3 (48 Android, 44 iOS) without changing the look.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import Press from './Press';
import pv from './tokens';
import T from './Type';
import Icon from './Icon';

/** @param {{ label: string, icon?: string, onPress?: () => void, disabled?: boolean, accessibilityHint?: string, testID?: string }} props */
export function PrimaryButton({ label, icon, onPress, disabled, accessibilityHint, testID }) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={[styles.primary, disabled && styles.disabled]}
      pressedStyle={styles.pressed}
    >
      {icon ? <Icon name={icon} size={22} color={pv.color.amber} /> : null}
      <T role="button" tone="onInk" style={styles.flexText}>{label}</T>
    </Press>
  );
}

/** Outlined button beside a primary (Scan). Border is `outline`, 3:1 on white (S9). */
export function SecondaryButton({ label, icon, onPress, accessibilityHint, testID, style }) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      testID={testID}
      style={[styles.secondary, style]}
      pressedStyle={styles.pressed}
    >
      {icon ? <Icon name={icon} size={20} /> : null}
      <T role="action">{label}</T>
    </Press>
  );
}

/** Quiet inline action: "+ Log weight", "+ Add food". Wraps under its label when the row is too narrow (S2). */
export function TextAction({ label, icon = 'plus', onPress, accessibilityLabel, testID }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      hitSlop={pv.hit.slop(44)}
      onPress={onPress}
      testID={testID}
      style={styles.textAction}
    >
      {icon ? <Icon name={icon} size={17} /> : null}
      <T role="action">{label}</T>
    </Pressable>
  );
}

/** Section-head link: muted text and a chevron ("View progress"). */
export function TextLink({ label, onPress, accessibilityLabel, testID }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel || label}
      hitSlop={pv.hit.slop(44)}
      onPress={onPress}
      testID={testID}
      style={styles.textLink}
    >
      <T role="link" tone="muted">{label}</T>
      <View style={styles.linkChevron}><Icon name="chevron" size={16} color={pv.color.muted} /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  primary: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: pv.color.ink,
    borderRadius: pv.round.button,
    paddingVertical: pv.space.md,
    paddingHorizontal: pv.space.lg,
  },
  secondary: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: pv.color.outline,
    borderRadius: pv.round.button,
    paddingHorizontal: pv.space.lg,
    backgroundColor: pv.color.paper,
  },
  textAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  textLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  linkChevron: { marginTop: 1 },
  flexText: { flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
});
