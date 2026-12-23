import { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, BackHandler } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fontWeight, spacing, radius, withAlpha, alpha, fontFamily, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { roleText } from '../styles/designRole';
import { FIELD_LABEL_ROLE, FIELD_VALUE_ROLE } from '../styles/fieldIdiom';
import InfoTooltip from './InfoTooltip';
import FieldError from './FieldError';
import { themedStyles } from '../hooks/useThemedStyles';

// Inline dropdown, expands in place, no modal needed. Shared by the Pro
// onboarding wizard and the change-goal screen so both training-setup flows
// pick experience, equipment, focus and recovery the same way.
//
// options: [{ value, label, sub? }]. onChange receives the chosen value.
// tip: optional plain-English gloss (U-E-1) rendered as an InfoTooltip beside the
// label; omitted by default so existing usages are unchanged.
// error (D146): a string renders the trigger border in the error colour and
// a FieldError line under the control.
// style: the wrapper's own style, for a screen that already spaces its fields (a gap or a margin of its own).
export default function Dropdown({ label, hint, value, options, onChange, placeholder = 'Choose…', tip, error, style }) {
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const [open, setOpen] = useState(false);
  // Android Back closes an open list first. Without this the screen's own Back ran with the list still open:
  // on coaching setup it left the step (emulator pass, 2026-12-23). The newest listener is asked first, so this
  // one, added when the list opens, answers before the screen's.
  useEffect(() => {
    if (!open) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setOpen(false); return true; });
    return () => sub.remove();
  }, [open]);
  const selected = options.find(o => o.value === value);
  return (
    <View style={[styles.dropdownWrap, style]}>
      {label ? (
        tip ? (
          <View style={styles.labelRow}>
            <Text style={styles.fieldLabel}>{label}</Text>
            <InfoTooltip text={tip} size={13} />
          </View>
        ) : (
          <Text style={styles.fieldLabel}>{label}</Text>
        )
      ) : null}
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      <TouchableOpacity
        style={[
          styles.dropdownTrigger,
          value && styles.dropdownTriggerFilled,
          open && styles.dropdownTriggerOpen,
          error && !open ? { borderColor: t.colors.error } : null,
        ]}
        onPress={() => setOpen(v => !v)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={label || placeholder}
        accessibilityState={{ expanded: open }}
      >
        <Text style={[styles.dropdownValue, !value && styles.dropdownPlaceholder]}>
          {selected?.label ?? placeholder}
        </Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={value ? t.colors.primary : t.colors.textMuted} />
      </TouchableOpacity>
      {open && (
        <View style={styles.dropdownList}>
          {options.map((opt, i) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.dropdownItem,
                value === opt.value && styles.dropdownItemActive,
                i < options.length - 1 && styles.dropdownItemBorder,
              ]}
              onPress={() => { onChange(opt.value); setOpen(false); }}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={opt.sub ? `${opt.label}. ${opt.sub}` : opt.label}
              accessibilityState={{ selected: value === opt.value }}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.dropdownItemLabel, value === opt.value && styles.dropdownItemLabelActive]}>
                  {opt.label}
                </Text>
                {opt.sub ? <Text style={styles.dropdownItemSub}>{opt.sub}</Text> : null}
              </View>
              {value === opt.value && <Ionicons name="checkmark" size={16} color={t.colors.primary} />}
            </TouchableOpacity>
          ))}
        </View>
      )}
      <FieldError message={error} />
    </View>
  );
}

function buildStyles(t) {
  // The approved frames draw a choice as a hairline field (a muted label over the value, a rule under it),
  // not a boxed control: no fill, no outline, no radius (loc742-samples PlanUpdate, kit Field).
  // `redesign` holds the keys the redesign draws differently; each is laid over its own key below.
  const redesign = t.redesign ? {
    // The approved field: a muted `detail` label over the value in the `label` role (fieldIdiom), not the legacy caption.
    // Owner order 19 Dec 2026: one input style. A choice is drawn as the shared TextField is (a label above, a filled
    // box, the same outline, radius and 50 dp height), not a hairline field beside boxed ones.
    fieldLabel: { ...roleText(FIELD_LABEL_ROLE), color: t.colors.textMuted, marginBottom: spacing.sm },
    dropdownValue: { ...roleText(FIELD_VALUE_ROLE), color: t.colors.textPrimary },
    dropdownWrap: { marginBottom: redesignTokens.space.xl },
    dropdownTrigger: { backgroundColor: t.resolvedTheme === 'light' ? t.colors.background : t.colors.surface2, borderColor: t.colors.border, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 50 },
    dropdownTriggerFilled: { borderColor: t.colors.border },
    dropdownTriggerOpen: { borderColor: withAlpha(t.colors.primary, alpha.strong) },
    dropdownList: { backgroundColor: t.colors.surface2, borderColor: withAlpha(t.colors.primary, alpha.strong), borderWidth: 1.5, borderTopWidth: 0 },
  } : {};
  return StyleSheet.create({
    dropdownWrap: { marginBottom: spacing.xl, ...redesign.dropdownWrap },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
    fieldLabel: {
      ...t.type.captionStrong,
      color: t.colors.textMuted, marginBottom: spacing.sm,
      ...redesign.fieldLabel,
    },
    fieldHint: { fontSize: t.fontSize.xs, color: t.colors.textMuted, lineHeight: 18, marginBottom: spacing.sm },
    dropdownTrigger: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      backgroundColor: t.colors.surface, borderRadius: radius.md,
      borderWidth: 1.5, borderColor: t.colors.border,
      paddingHorizontal: spacing.lg, paddingVertical: spacing.md + 2,
      ...redesign.dropdownTrigger,
    },
    dropdownTriggerFilled: { borderColor: withAlpha(t.colors.primary, alpha.strong), ...redesign.dropdownTriggerFilled },
    dropdownTriggerOpen: { borderColor: t.colors.primary, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, ...redesign.dropdownTriggerOpen },
    dropdownValue: { fontSize: t.fontSize.md, color: t.colors.textPrimary, flex: 1, marginRight: spacing.sm, ...redesign.dropdownValue },
    // Round 7 (LP6-002, LP-003, 2026-12-20): light only, the placeholder is the muted text token (4.5:1 on white and on the panel); dark is unchanged.
    dropdownPlaceholder: { color: t.resolvedTheme === 'light' ? t.colors.textMuted : t.colors.textDisabled },
    dropdownList: {
      backgroundColor: t.colors.surface, borderWidth: 1.5,
      borderColor: t.colors.primary, borderTopWidth: 0,
      borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md,
      overflow: 'hidden',
      ...redesign.dropdownList,
    },
    dropdownItem: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    },
    dropdownItemBorder: { borderBottomWidth: 1, borderBottomColor: t.colors.borderSubtle },
    dropdownItemActive: { backgroundColor: t.colors.primaryBg },
    dropdownItemLabel: { ...t.type.body, color: t.colors.textSecondary, marginBottom: spacing.hair },
    dropdownItemLabelActive: { color: t.colors.textPrimary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
    dropdownItemSub: { ...t.type.captionTight, color: t.colors.textMuted },
  });
}
