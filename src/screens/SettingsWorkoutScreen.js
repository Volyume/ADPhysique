import { useCallback, useEffect, useState } from 'react';
import { View, Platform, StyleSheet } from 'react-native';
import Switch from '../components/Switch';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { canScheduleExactAlarms, requestExactAlarmAccess } from '../lib/notifications/restForeground';
import { SettingsPage, SettingRow, SectionHeader, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import SettingsChoice from '../components/SettingsChoice';
import Press from '../components/Press';
import Type from '../components/Type';
import Icon from '../components/Icon';
import NumericStepper from '../components/Stepper';
import { withAlpha, alpha, redesignTokens } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import { selectedChoice } from '../styles/selected';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import * as haptics from '../lib/haptics';
import { formatRestSeconds } from '../lib/restDuration';
import { BAR_KG_MIN, BAR_KG_MAX, BAR_KG_STEP, BAR_LB_MIN, BAR_LB_MAX, BAR_LB_STEP, barKgFor, normaliseBarWeightKg } from '../lib/warmupRamp';
import { kg } from '../lib/format';
import { gymUnitFor, kgToLb, lbToKg } from '../lib/gymLoad';

// The session-length options and what is stored for each (minutes) are unchanged. LOC-970 (D12, owner page 06):
// the buttons show the bare number and one "Minutes" caption names the unit, instead of "min" on every button.
const SESSION_LENGTHS = [30, 45, 60, 75, 90];
// One row of five at normal text; two to a row at large text (the app's one pairing switch, useStackAtLargeText).
// Round 2 (M-011): two to a row at large text (3 + 2 left the boxes narrow); a lone last box takes its row.
const STACKED_PER_ROW = 2;
const R = redesignTokens;

// The five equal choices. Equal widths come from every box being flex 1 in its row, and the short second row at
// large text carries a hidden spacer so its two boxes are as wide as the three above. Selected is a border and a
// fill (no tick), the label turns semibold (owner order 19 Dec 2026: the one chosen-box style, styles/selected.js); the box keeps its size either way.
function SessionLengthChoices({ value, onChange }) {
  const t = useTheme();
  const large = useStackAtLargeText();
  const perRow = large ? STACKED_PER_ROW : SESSION_LENGTHS.length;
  const rows = [];
  for (let i = 0; i < SESSION_LENGTHS.length; i += perRow) rows.push(SESSION_LENGTHS.slice(i, i + perRow));
  return (
    <View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Session length" testID="volyume-session-length" style={local.group}>
        {rows.map((row, ri) => (
          <View key={ri} style={local.row}>
            {row.map((min) => {
              const chosen = min === value;
              return (
                <Press
                  key={min}
                  label={`Session length ${min} minutes`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen }}
                  testID={`volyume-session-length-${min}`}
                  onPress={() => onChange(min)}
                  style={[local.box, selectedChoice(t, chosen, { horizontal: 0, vertical: 0 }).box]}
                >
                  <Type role={chosen ? 'labelStrong' : 'label'} tone={chosen ? 'ink' : 'muted'} style={local.word}>{String(min)}</Type>
                </Press>
              );
            })}
            {Array.from({ length: row.length === 1 && rows.length > 1 ? 0 : perRow - row.length }, (_, k) => (
              <View key={`spacer-${k}`} style={local.box} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" testID="volyume-session-length-spacer" />
            ))}
          </View>
        ))}
      </View>
      <Type role="detailSmall" tone="muted" style={local.caption}>Minutes</Type>
    </View>
  );
}

// CP-6 (2026-07-09 UX audit): this block used to render inline on the
// Settings root, breaking that screen's own "tap for a sub-page" contract.
// Moved wholesale into its own sub-page; the JSX, state and persistence keys
// are unchanged from the original inline block (Hevy teardown 2026-06-29,
// R1/R2): body-weight unit, global default rest timer, auto-start rest and
// the rest-finished alert (the bar-weight row named in the original R1/R2
// scope was removed at founder request, see SettingsProfileScreen.js:227-231).
// These wire over existing/new store setters so a user who
// picked the wrong unit in onboarding, or wants a non-90s default rest, is
// no longer stuck.
export default function SettingsWorkoutScreen() {
  const { user, userProfile, saveLocalProfile,
    defaultRestSeconds, setDefaultRestSeconds,
    autoStartRestTimer, setAutoStartRestTimer,
    openRestViewAfterLog, setOpenRestViewAfterLog,
    restEndAlertEnabled, setRestEndAlertEnabled,
    restSoundsEnabled, setRestSoundsEnabled,
    restVibrationEnabled, setRestVibrationEnabled,
    setCompleteSoundEnabled, setSetCompleteSoundEnabled,
    keepScreenAwake, setKeepScreenAwake,
    accessibility, setAccessibilityPref,
    workoutPrefsLoaded, loadWorkoutPrefs,
    barWeight, setBarWeight, gymUnits,
  } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    saveLocalProfile: s.saveLocalProfile,
    defaultRestSeconds: s.defaultRestSeconds,
    setDefaultRestSeconds: s.setDefaultRestSeconds,
    autoStartRestTimer: s.autoStartRestTimer,
    setAutoStartRestTimer: s.setAutoStartRestTimer,
    openRestViewAfterLog: s.openRestViewAfterLog,
    setOpenRestViewAfterLog: s.setOpenRestViewAfterLog,
    restEndAlertEnabled: s.restEndAlertEnabled,
    restSoundsEnabled: s.restSoundsEnabled,
    setRestSoundsEnabled: s.setRestSoundsEnabled,
    restVibrationEnabled: s.restVibrationEnabled,
    setRestVibrationEnabled: s.setRestVibrationEnabled,
    setCompleteSoundEnabled: s.setCompleteSoundEnabled,
    setSetCompleteSoundEnabled: s.setSetCompleteSoundEnabled,
    keepScreenAwake: s.keepScreenAwake,
    setKeepScreenAwake: s.setKeepScreenAwake,
    accessibility: s.accessibility,
    setAccessibilityPref: s.setAccessibilityPref,
    setRestEndAlertEnabled: s.setRestEndAlertEnabled,
    workoutPrefsLoaded: s.workoutPrefsLoaded,
    loadWorkoutPrefs: s.loadWorkoutPrefs,
    barWeight: s.barWeight,
    setBarWeight: s.setBarWeight,
    gymUnits: s.gymUnits,
  })));

  // E6A exact alarms: Android 12+ batches alarms unless the user grants the
  // exact-alarm special access, so the rest-finished alert can land late.
  // Re-checked on focus because the grant happens on a SYSTEM screen and
  // there is no result callback. Defaults granted (row hidden) so iOS and
  // older Android never see it.
  const [exactAlarmsGranted, setExactAlarmsGranted] = useState(true);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (Platform.OS === 'android') {
      canScheduleExactAlarms()
        .then((v) => { if (active) setExactAlarmsGranted(!!v); })
        .catch(() => {});
    }
    return () => { active = false; };
  }, []));

  // Hydrate the device-local workout prefs once so the rest-timer rows reflect
  // the saved values rather than reading as the defaults until touched.
  useEffect(() => {
    if (!workoutPrefsLoaded) loadWorkoutPrefs();
  }, [workoutPrefsLoaded, loadWorkoutPrefs]);

  const restSeconds = Number(defaultRestSeconds) || 90;
  const barLb = gymUnitFor(gymUnits) === 'lbs';
  const barLbValue = Math.round(kgToLb(barKgFor(barWeight, 'lbs')));
  // CP-10 stage 3: live theme (src/hooks/useTheme.js). `live` is the shared
  // settingsStyles override (SettingsPrimitives.js); 
  const t = useTheme();
  const live = useSettingsStyles();
  const stackedText = useStackAtLargeText();
  const navigation = useNavigation();

  return (
    <SettingsPage title="Workout">
      <SectionHeader title="Session" />
      <View style={[styles.section, live.section]}>
        {/* F-087: the control sits on its own row under the words, so the
            description never shares a sliver of width with five chips. */}
        <SettingsChoice
          label="Session length"
          sub="Your preferred workout duration. Plans and suggestions adapt to this."
        >
          <SessionLengthChoices
            value={userProfile?.sessionLengthMinutes ?? 60}
            onChange={async (min) => {
              if ((userProfile?.sessionLengthMinutes ?? 60) === min || !user?.id) return;
              haptics.selection();
              try {
                await saveLocalProfile(user.id, { ...(userProfile || {}), sessionLengthMinutes: min });
              } catch (_) { /* best effort; the row re-reads the store */ }
            }}
          />
        </SettingsChoice>

        {/* LOC-1090 (F-175): the bar the warm-up ramp starts from and the plate caption subtracts. */}
        <SettingRow
          icon="barbell-outline"
          label="Bar weight"
          stackControl
          sub="The empty bar on your barbell lifts. Warm-up sets start from it and the plate line under the weight counts it."
          showArrow={false}
          rightElement={
            barLb ? (
              // Pounds when the body unit is lb (LOC-1090, F-174): the bar is shown to the nearest 5 lb and a press
              // stores the kilograms of the new pound figure.
              <NumericStepper
                value={barLbValue}
                onChange={(lb) => setBarWeight(lbToKg(lb))}
                min={BAR_LB_MIN}
                max={BAR_LB_MAX}
                step={BAR_LB_STEP}
                size={stackedText ? 'md' : 'compact'}
                label="bar weight"
                decreaseLabel="Decrease Bar weight"
                increaseLabel="Increase Bar weight"
                valueLabel={`Bar weight ${barLbValue} lb`}
                formatValue={(v) => `${v} lb`}
              />
            ) : (
              <NumericStepper
                value={normaliseBarWeightKg(barWeight)}
                onChange={setBarWeight}
                min={BAR_KG_MIN}
                max={BAR_KG_MAX}
                step={BAR_KG_STEP}
                size={stackedText ? 'md' : 'compact'}
                label="bar weight"
                decreaseLabel="Decrease Bar weight"
                increaseLabel="Increase Bar weight"
                valueLabel={`Bar weight ${kg(normaliseBarWeightKg(barWeight))}`}
                formatValue={(v) => kg(v)}
              />
            )
          }
        />

      </View>

      <SectionHeader title="Rest timer" />
      <View style={[styles.section, live.section]}>
        {/* LOC-970 (D12): the stepper sits at the right of its row at normal text and drops under its sentence, full
            size, at large text. SettingRow already restacks a control under its words at the pairing switch. */}
        <SettingRow
          icon="time-outline"
          label="Default rest timer"
          stackControl
          sub="For exercises without a prescribed rest."
          showArrow={false}
          rightElement={
            <NumericStepper
              value={restSeconds}
              onChange={setDefaultRestSeconds}
              min={30}
              max={600}
              step={15}
              size={stackedText ? 'md' : 'compact'}
              label="default rest timer"
              decreaseLabel="Decrease Default rest timer"
              increaseLabel="Increase Default rest timer"
              valueLabel={`Default rest timer ${formatRestSeconds(restSeconds)}`}
              formatValue={formatRestSeconds}
            />
          }
        />

        <SettingRow
          icon="play-outline"
          label="Auto-start rest timer"
          sub="Starts after a set is logged."
          showArrow={false}
          rightElement={
            <Switch
              value={!!autoStartRestTimer}
              onValueChange={v => { haptics.selection(); setAutoStartRestTimer(v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={autoStartRestTimer ? t.colors.primary : t.colors.textMuted}
            />
          }
        />

        {/* D220 (12-BUILD-SPEC section 1.7): the full rest view can open by
            itself when a logged set starts a rest. Off by default; the
            strip stays the always-on surface either way. */}
        <SettingRow
          icon="expand-outline"
          label="Open rest view after a set"
          sub="Show the large countdown automatically."
          showArrow={false}
          rightElement={
            <Switch
              value={!!openRestViewAfterLog}
              onValueChange={v => { haptics.selection(); setOpenRestViewAfterLog(v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={openRestViewAfterLog ? t.colors.primary : t.colors.textMuted}
            />
          }
        />

        {/* A2 rest-end alert off switch (founder decision 2026-07-01): the
            lock-screen "Rest done" alert is loud by design, so it carries its
            own in-app disable rather than relying on OS channel settings. */}
        <SettingRow
          icon="notifications-outline"
          label="Rest finished alert"
          sub="Sound and vibration when rest ends."
          showArrow={false}
          rightElement={
            <Switch
              value={!!restEndAlertEnabled}
              onValueChange={v => { haptics.selection(); setRestEndAlertEnabled(v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={restEndAlertEnabled ? t.colors.primary : t.colors.textMuted}
            />
          }
        />

        {/* C10C: the in-app cues, separate from the lock-screen alert above.
            A user training with the app open may want silence without
            losing the alert that reaches them when the phone is locked, or
            the other way round, so neither switch touches the other. */}
        <SettingRow
          icon="volume-high-outline"
          label="Rest timer sounds"
          sub="Play countdown and end-of-rest sounds."
          showArrow={false}
          rightElement={
            <Switch
              value={!!restSoundsEnabled}
              onValueChange={v => { haptics.selection(); setRestSoundsEnabled(v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={restSoundsEnabled ? t.colors.primary : t.colors.textMuted}
            />
          }
        />

        <SettingRow
          icon="phone-portrait-outline"
          label="Rest timer vibration"
          sub="Vibrate when your rest ends. Separate from the sounds."
          showArrow={false}
          rightElement={
            <Switch
              value={restVibrationEnabled !== false}
              onValueChange={v => { haptics.selection(); setRestVibrationEnabled(v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={restVibrationEnabled !== false ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
      </View>

      <SectionHeader title="Sound and haptics" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="musical-note-outline"
          label="Set logged sound"
          sub="Play a short, quiet sound when you log a set. Off by default."
          showArrow={false}
          rightElement={
            <Switch
              value={!!setCompleteSoundEnabled}
              onValueChange={v => { haptics.selection(); setSetCompleteSoundEnabled(v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={!!setCompleteSoundEnabled ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
        <SettingRow
          icon="phone-portrait-outline"
          label="Haptics"
          sub="Small vibrations when you log a set or hit a PR. Same setting as in Display."
          showArrow={false}
          rightElement={
            <Switch
              value={accessibility?.hapticsEnabled !== false}
              onValueChange={v => { haptics.selection(); setAccessibilityPref('hapticsEnabled', v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={accessibility?.hapticsEnabled !== false ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
      </View>

      <SectionHeader title="During a workout" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="sunny-outline"
          label="Keep screen awake"
          sub="Prevent your screen from locking during an active workout."
          showArrow={false}
          rightElement={
            <Switch
              value={keepScreenAwake !== false}
              onValueChange={v => { haptics.selection(); setKeepScreenAwake(v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={keepScreenAwake !== false ? t.colors.primary : t.colors.textMuted}
            />
          }
        />

        {/* E6A: exact-alarm access (Android 12+ only, hidden once granted or
            when the rest alert itself is off). The grant lives on a system
            screen; declining simply keeps today's near-time alerts. */}
        {Platform.OS === 'android' && !!restEndAlertEnabled && !exactAlarmsGranted ? (
          <SettingRow
            icon="alarm-outline"
            label="Make rest alerts exact"
            sub="Android can delay alerts a little to save battery. Allow exact alarms and the rest alert fires to the second."
            onPress={() => { requestExactAlarmAccess().catch(() => {}); }}
          />
        ) : null}
      </View>

      {/* LOC-970 (D12): the one door to the records management screen, which owns every reset. */}
      <SectionHeader title="Personal records" />
      <View style={[styles.section, live.section]}>
        <Press
          label="Manage all records"
          testID="volyume-settings-manage-records"
          onPress={() => { haptics.selection(); navigation.navigate('ManageRecords'); }}
          style={local.manageRow}
        >
          <View style={local.manageText}>
            <Type role="label">Manage all records</Type>
          </View>
          <Icon name="chevron" role="inline" color={t.colors.textMuted} />
        </Press>
      </View>
    </SettingsPage>
  );
}

const local = StyleSheet.create({
  group: { gap: R.space.sm },
  row: { flexDirection: 'row', gap: R.space.sm },
  box: { flex: 1, minWidth: 0, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center', paddingHorizontal: R.space.sm, borderRadius: R.round.button },
  word: { textAlign: 'center' },
  // Design audit r13 V-107: the unit caption starts on the row's own left edge (it was right-aligned under the last chip).
  caption: { marginTop: R.space.xs, alignSelf: 'flex-start' },
  manageRow: { flexDirection: 'row', alignItems: 'center', gap: R.space.md, minHeight: touchTarget.minimum + 8, paddingVertical: R.space.md, paddingHorizontal: R.space.lg },
  manageText: { flex: 1, minWidth: 0 },
});
