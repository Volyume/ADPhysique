import { View, StyleSheet } from 'react-native';
import Text from '../components/Text';
import { useShallow } from 'zustand/react/shallow';
import { useEffect } from 'react';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SettingsPage, SectionHeader, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import ChipRow from '../components/ChipRow';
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
  // Design audit r8 V-108: UK order, kg then stone then lb.
  { value: 'kg', label: 'kg' },
  { value: 'st', label: 'Stone' },
  { value: 'lbs', label: 'lb' },
];
const GYM_UNIT_OPTIONS = [
  // Design audit r13 V-108: the same short labels as the body-weight choice above (the spoken names stay in full).
  { value: 'kg', label: 'kg', accessibilityLabel: 'Kilograms' },
  { value: 'lbs', label: 'lb', accessibilityLabel: 'Pounds' },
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
    sub: { ...t.type.bodySm, color: t.colors.textMuted },
  };

  return (
    <SettingsPage title="Units">
      <SectionHeader title="Body weight" />
      <View style={[styles.section, live.section]}>
        <View style={local.block}>
          <Text style={[local.sub, liveText.sub]}>
            How your own body weight is shown. Tape measurements follow it: centimetres with kg, inches with stone or lb.
          </Text>
          <ChipRow
            options={BODY_WEIGHT_UNIT_OPTIONS}
            value={bodyWeightUnits ?? 'st'}
            onChange={(v) => { if (v !== (bodyWeightUnits ?? 'st')) { haptics.selection(); setBodyWeightUnits(v); } }}
            accessibilityLabel="Body weight unit"
          />
        </View>
      </View>

      <SectionHeader title="Gym weights" />
      <View style={[styles.section, live.section]}>
        <View style={local.block}>
          <Text style={[local.sub, liveText.sub]}>
            The weights you lift and log. This is separate from body weight.
          </Text>
          <ChipRow
            options={GYM_UNIT_OPTIONS}
            value={gymUnits === 'lbs' ? 'lbs' : 'kg'}
            onChange={(v) => { if (v !== (gymUnits === 'lbs' ? 'lbs' : 'kg')) { haptics.selection(); setGymUnits(v); } }}
            accessibilityLabel="Gym weight unit"
          />
        </View>
      </View>

      <SectionHeader title="Energy" />
      <View style={[styles.section, live.section]}>
        <View style={local.block}>
          <Text style={[local.sub, liveText.sub]}>
            How food energy is shown. kJ (kilojoules) matches the energy on EU food labels. This changes the
            display only. Your targets and coaching stay the same.
          </Text>
          <ChipRow
            options={ENERGY_OPTIONS.map((opt) => ({ ...opt, accessibilityLabel: opt.value === 'kj' ? 'Kilojoules' : 'Kilocalories' }))}
            value={currentEnergy}
            onChange={(v) => { if (v !== currentEnergy) { haptics.selection(); setAccessibilityPref('energyUnit', v); } }}
            accessibilityLabel="Energy unit"
          />
        </View>
      </View>
    </SettingsPage>
  );
}

// F-044 (LOC-870): inner padding, the same spacing.lg block the Your data screen uses.
const local = StyleSheet.create({
  block: { padding: spacing.lg },
  sub: { marginBottom: spacing.md },
});
