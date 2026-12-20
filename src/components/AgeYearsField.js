import { StyleSheet } from 'react-native';
import { spacing, radius, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import TextField from './TextField';

// Shared age-in-years input. Extracted from NutritionTargetsScreen.js so
// the Pro nutrition-targets form and SettingsProfileScreen's free-tier
// date-of-birth correction path (CP-8, 2026-07-09 UX audit) use the exact
// same field. Age is how date of birth is captured/edited everywhere in the
// app today, there is no separate date picker: lib/profileAge.js converts
// age <-> a stored date-of-birth string (dateOfBirthFromAgeYears /
// ageYearsFromDateOfBirth).
export default function AgeYearsField({ value, onChangeText, onBlur }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  return (
    <TextField
      surface={t.colors.inputBg}
      fieldStyle={styles.numInputField}
      inputStyle={styles.numInput}
      placeholderTextColor={t.colors.textMuted}
      value={value}
      onChangeText={onChangeText}
      onBlur={onBlur}
      placeholder="e.g. 28"
      keyboardType="number-pad"
      maxLength={3}
      accessibilityLabel="Age"
    />
  );
}

const styles = StyleSheet.create({
  numInputField: {
    borderRadius: radius.md,
    // Design round 5 (V5-009, 2026-12-20): full width, the same anatomy as the Name field.
    alignSelf: 'stretch',
  },
  numInput: {
    ...type.body,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
});
