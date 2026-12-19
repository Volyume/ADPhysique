import { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Type from './Type';
import { spacing, radius, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import TextField from './TextField';

// Shared feet+inches height input pair. Extracted from
// NutritionTargetsScreen.js (the only place height was editable before
// CP-8, 2026-07-09 UX audit, docs/design-usability-audit-2026-07-09/
// coverage-06-competitive-hps.md) so the Pro nutrition-targets form and the
// free-tier "Profile" personal-details fields in SettingsProfileScreen.js
// share the exact same field: same inputs, same placeholders, same
// validation feel. Neither surface duplicates the markup, so they can
// never silently drift apart.
//
// onBlurFeet/onBlurInches are optional: NutritionTargetsScreen doesn't use
// them (its Calculate button reads the values instead), SettingsProfileScreen
// passes a save-on-blur handler.
export default function HeightFeetInchesField({
  feet, onChangeFeet, onBlurFeet,
  inches, onChangeInches, onBlurInches,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  // A4 (pre-release sweep 2026-07-27): feet and inches are both numeric-pad
  // keyboards (no Return key on iOS), so returnKeyType/onSubmitEditing would
  // be inert here -- the previous wave removed exactly that dead-prop
  // pattern (A3). Chain focus instead via TextField's numeric Done-bar
  // "Next" affordance: the feet field's bar grows a Next button that focuses
  // inches; inches stays the last field in the pair, so it keeps the plain
  // Done-only bar.
  const inchesRef = useRef(null);
  return (
    <View style={styles.heightRow}>
      <View style={styles.heightUnit}>
        <TextField
          surface={t.colors.inputBg}
          fieldStyle={styles.numInputField}
          inputStyle={styles.numInput}
          placeholderTextColor={t.colors.textMuted}
          value={feet}
          onChangeText={onChangeFeet}
          onBlur={onBlurFeet}
          placeholder="5"
          keyboardType="number-pad"
          maxLength={1}
          accessibilityLabel="Height, feet"
          containerStyle={styles.fill}
          trailing={<Type role="detail" tone="muted">ft</Type>}
          onAccessoryNext={() => inchesRef.current?.focus()}
        />
      </View>
      <View style={styles.heightUnit}>
        <TextField
          ref={inchesRef}
          surface={t.colors.inputBg}
          fieldStyle={styles.numInputField}
          inputStyle={styles.numInput}
          placeholderTextColor={t.colors.textMuted}
          value={inches}
          onChangeText={onChangeInches}
          onBlur={onBlurInches}
          placeholder="10"
          keyboardType="decimal-pad"
          maxLength={4}
          accessibilityLabel="Height, inches"
          containerStyle={styles.fill}
          trailing={<Type role="detail" tone="muted">in</Type>}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heightRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  // Design audit 2026-12-19 (#91): the unit sits INSIDE its field, as Add custom food draws it, and the two fields
  // share the row, so the ft and in words no longer hang outside short boxes.
  heightUnit: { flex: 1, minWidth: 0 },
  fill: { flex: 1 },
  numInputField: {
    borderRadius: radius.md,
  },
  numInput: {
    ...type.body,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
});
