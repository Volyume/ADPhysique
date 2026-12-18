import { View, StyleSheet } from 'react-native';
import Text from '../components/Text';
import { useShallow } from 'zustand/react/shallow';
import { useEffect } from 'react';
import useAppStore from '../store/useAppStore';
import { spacing, radius, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SettingsPage, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import Chip from '../components/Chip';
import * as haptics from '../lib/haptics';

// Stage 2 item 11 (owner answers): one Units screen. Body weight unit moved
// here from Workout and Energy units moved here from Display, with their
// stores, keys and behaviour unchanged. There is no height unit setting
// (Profile takes feet and inches or cm and saves cm either way, F-043, so the
// choice there is the unit it is typed in; the metric/imperial switch in
// onboarding is form-local state only), so no height row. LOC-1090 (F-174): gym weights have their own choice below (kg unless Pounds is chosen), never the body unit.
//
// LOC-742 Step 10 (review items 41 and 44): the unit is written in lower case
// everywhere else in the app ("204 lb", "kg"), so the labels are "Stone",
// "kg" and "lb". Display labels only: the stored values ('st', 'kg', 'lbs')
// and every conversion are exactly as they were.
export const BODY_WEIGHT_UNIT_OPTIONS = [
  { value: 'st', label: 'Stone' },
  { value: 'kg', label: 'kg' },
  { value: 'lbs', label: 'lb' },
];
const GYM_UNIT_OPTIONS = [
  { value: 'kg', label: 'Kilograms' },
  { value: 'lbs', label: 'Pounds' },
];
const ENERGY_OPTIONS = [
  { value: 'kcal', label: 'kcal' },
  { value: 'kj', label: 'kJ' },
];

export default function SettingsUnitsScreen() {
  const { bodyWeightUnits, setBodyWeightUnits, gymUnits, setGymUnits, accessibility, setAccessibilityPref, loadAccessibility, accessibilityLoaded } = useAppStore(
    useShallow(s => ({
      bodyWeightUnits: s.bodyWeightUnits,
      setBodyWeightUnits: s.setBodyWeightUnits,
      gymUnits: s.gymUnits,
      setGymUnits: s.setGymUnits,
      accessibility: s.accessibility,
      setAccessibilityPref: s.setAccessibilityPref,
      loadAccessibility: s.loadAccessibility,
      accessibilityLoaded: s.accessibilityLoaded,
    })),
  );
  useEffect(() => {
    if (!accessibilityLoaded) loadAccessibility();
  }, [accessibilityLoaded, loadAccessibility]);

  const currentEnergy = accessibility.energyUnit ?? 'kcal';
  const t = useTheme();
  const live = useSettingsStyles();
  const liveText = {
    title: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    sub: { ...t.type.bodySm, color: t.colors.textMuted },
    segment: { backgroundColor: t.colors.surface2 },
  };

  return (
    <SettingsPage title="Units">
      <View style={[styles.section, live.section]}>
        <View style={local.block}>
          <Text style={[local.title, liveText.title]}>Body weight</Text>
          <Text style={[local.sub, liveText.sub]}>
            How your own body weight is shown.
          </Text>
          <View style={[local.segment, liveText.segment]} accessibilityRole="radiogroup">
            {BODY_WEIGHT_UNIT_OPTIONS.map((opt) => {
              const active = (bodyWeightUnits ?? 'st') === opt.value;
              return (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={active}
                  onPress={() => { if (!active) { haptics.selection(); setBodyWeightUnits(opt.value); } }}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.label}
                  style={local.segChip}
                  labelStyle={local.segLabel}
                />
              );
            })}
          </View>
        </View>
      </View>

      <View style={[styles.section, live.section]}>
        <View style={local.block}>
          <Text style={[local.title, liveText.title]}>Gym weights</Text>
          <Text style={[local.sub, liveText.sub]}>
            The weights you lift and log. This is separate from body weight.
          </Text>
          <View style={[local.segment, liveText.segment]} accessibilityRole="radiogroup">
            {GYM_UNIT_OPTIONS.map((opt) => {
              const active = (gymUnits === 'lbs' ? 'lbs' : 'kg') === opt.value;
              return (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={active}
                  onPress={() => { if (!active) { haptics.selection(); setGymUnits(opt.value); } }}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.label}
                  style={local.segChip}
                  labelStyle={local.segLabel}
                />
              );
            })}
          </View>
        </View>
      </View>

      <View style={[styles.section, live.section]}>
        <View style={local.block}>
          <Text style={[local.title, liveText.title]}>Energy</Text>
          <Text style={[local.sub, liveText.sub]}>
            How food energy is shown. kJ (kilojoules) matches the energy on EU food labels. This changes the
            display only. Your targets and coaching stay the same.
          </Text>
          <View style={[local.segment, liveText.segment]} accessibilityRole="radiogroup">
            {ENERGY_OPTIONS.map((opt) => {
              const active = currentEnergy === opt.value;
              return (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={active}
                  onPress={() => { if (!active) { haptics.selection(); setAccessibilityPref('energyUnit', opt.value); } }}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.value === 'kj' ? 'Kilojoules' : 'Kilocalories'}
                  style={local.segChip}
                  labelStyle={local.segLabel}
                />
              );
            })}
          </View>
        </View>
      </View>
    </SettingsPage>
  );
}

// F-044 (LOC-870): inner padding, the same spacing.lg block the Your data screen uses.
const local = StyleSheet.create({
  block: { padding: spacing.lg },
  title: { ...type.bodyStrong, marginBottom: spacing.xs },
  sub: { marginBottom: spacing.md },
  segment: { flexDirection: 'row', borderRadius: radius.md, padding: spacing.xxs, gap: spacing.xxs },
  segChip: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', borderRadius: radius.sm },
  segLabel: { textAlign: 'center' },
});
