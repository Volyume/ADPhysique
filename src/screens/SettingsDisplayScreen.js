import { useEffect } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import Switch from '../components/Switch';
import Text from '../components/Text';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { colors, withAlpha, alpha, spacing, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { logError } from '../lib/errorLog';
import { unloadRestBeeps } from '../lib/restSound';
import { SettingsPage, SettingRow, SectionHeader, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import ChipRow from '../components/ChipRow';
import * as haptics from '../lib/haptics';
import { REDESIGN_ENABLED } from '../lib/redesign';
import useHideNumbers from '../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY, withHideNumbers } from '../lib/hideNumbers';
import { useToast } from '../components/Toast';

// COMP-029: appearance is a FREE display setting (never Pro-gated). These three
// choices are the pre-redesign `theme`; Match phone follows the OS scheme.
const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Match phone' },
];

// Owner order 18 Dec 2026 (supersedes D1, "light only"): the redesign has two
// palettes, Graphite dark and light. It is its own saved key, `appearance`,
// never the old `theme`. Founder ruling 26 Dec 2026: a new install opens in light.
const APPEARANCE_OPTIONS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

// CP-10 stage 5 (docs/ux-world-class-audit-2026-07-09/
// CP-10-restart-free-theming-plan.md): live theming is now complete across
// every screen (Stage 3) and Skia/chart consumer (Stage 4), so Appearance,
// larger text, higher contrast and the colour-blind safe palette all apply
// immediately, the same as reduce motion always has. There is no reload
// prompt any more.

// Display & accessibility: font scale, contrast, colour-blind palette,
// reduced motion. All changes apply immediately.
export default function SettingsDisplayScreen() {
  const { accessibility, setAccessibilityPref, loadAccessibility, accessibilityLoaded } = useAppStore(
    useShallow(s => ({
      accessibility: s.accessibility,
      setAccessibilityPref: s.setAccessibilityPref,
      loadAccessibility: s.loadAccessibility,
      accessibilityLoaded: s.accessibilityLoaded,
    })),
  );

  // Hydrate accessibility prefs once on mount so the toggles reflect the
  // user's saved state (otherwise they all read as 'off' until the user
  // touches one).
  useEffect(() => {
    if (!accessibilityLoaded) loadAccessibility();
  }, [accessibilityLoaded, loadAccessibility]);

  const currentTheme = REDESIGN_ENABLED
    ? (accessibility.appearance === 'light' ? 'light' : 'dark')
    : (accessibility.theme ?? 'dark');
  const themeOptions = REDESIGN_ENABLED ? APPEARANCE_OPTIONS : THEME_OPTIONS;
  // The colours several screens are built with are fixed when Volyume starts, so a new
  // appearance is saved and Volyume restarts to apply it in one go, never half and half.
  const chooseAppearance = (opt) => {
    Alert.alert(
      `Switch to ${opt.label.toLowerCase()}?`,
      'Volyume restarts to apply it. Your data is not affected.',
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Restart',
          onPress: async () => {
            haptics.selection();
            await setAccessibilityPref('appearance', opt.value);
            try {
              // The rest sounds are let go first: a loaded one stops the restart on an empty screen (24 Dec 2026).
              await unloadRestBeeps();
              // eslint-disable-next-line global-require
              await require('expo-updates').reloadAsync();
            } catch (e) {
              // A build that cannot reload (a development build, or the call failing) says so, never silently.
              logError('SettingsDisplay.reload', e);
              Alert.alert('Close and reopen Volyume', `Your choice is saved. Close Volyume and open it again to finish switching to ${opt.label.toLowerCase()}.`);
            }
          },
        },
      ],
    );
  };
  // CP-10 stage 3: live theme (src/hooks/useTheme.js). This screen is where
  // the Appearance/larger-text/contrast/colour-blind toggles themselves
  // live, so its own chrome and section labels flip live the instant a
  // toggle is switched, same as every other migrated Settings screen and,
  // as of Stage 5, the same as every other screen in the app.
  const t = useTheme();
  const toast = useToast();
  const hideNumbers = useHideNumbers();
  const switchColours = (on) => ({
    trackColor: { false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) },
    thumbColor: on ? t.colors.primary : t.colors.textMuted,
  });
  // Kept in the person's profile (lib/hideNumbers.js), so it goes with them to another phone.
  async function toggleHideNumbers(value) {
    haptics.selection();
    const { user, userProfile, saveLocalProfile } = useAppStore.getState();
    try {
      if (!user?.id || !userProfile) throw new Error('profile not read yet');
      await saveLocalProfile(user.id, withHideNumbers(userProfile, value, Date.now()));
    } catch (e) {
      logError('SettingsDisplay.toggleHideNumbers', e);
      toast.show(HIDE_NUMBERS_COPY.notSaved, { variant: 'error' });
    }
  }
  const live = useSettingsStyles();
  const liveText = {
    sub: { ...t.type.bodySm, color: t.colors.textMuted },
  };

  return (
    <SettingsPage title="Display">
      {/* Appearance: Light (a new install) or Dark. With the redesign on it is the two-option
          `appearance` choice; the old three-option `theme` choice is shown only with it off. */}
        <SectionHeader title="Appearance" />
        <View style={[styles.section, live.section]}>
          <View style={local.block}>
            <Text style={[local.sub, liveText.sub]}>
              {REDESIGN_ENABLED
                ? 'Light is easier to read in daylight. Dark is easier on the eyes at night. Changing it restarts Volyume.'
                : 'Dark is the Volyume default. Light is easier to read in daylight. Match phone follows your system setting.'}
            </Text>
            <ChipRow
              options={themeOptions}
              value={currentTheme}
              onChange={async (v) => {
                if (v === currentTheme) return;
                const opt = themeOptions.find((o) => o.value === v);
                if (REDESIGN_ENABLED) { chooseAppearance(opt); return; }
                haptics.selection();
                await setAccessibilityPref('theme', opt.value);
              }}
              accessibilityLabel="Appearance"
            />
          </View>
        </View>

      {/* "Show nutrition on Home" row retired (Campaign 24 Wave F, LEAD
          RULING D33 on the showHomeNutrition dead toggle,
          WAVE-F-FINDINGS.md DEAD_SETTING finding): the toggle was fully
          wired end-to-end (store write, AsyncStorage persist, cloud pref
          push) but no component anywhere in src/ ever read
          accessibility.showHomeNutrition to gate anything -- the "gap #17"
          Home nutrition-glance feature it was built for never shipped. A
          toggle that controls nothing fails the truth law, and building
          the unbuilt feature was ruled out of scope as sprawl this
          campaign forbids. If the Home nutrition-glance feature is ever
          built, this row (and the accessibility.showHomeNutrition field in
          useAppStore.js) returns with it. */}

      {/* "Hide numbers" (founder 24 Dec 2026): a privacy switch for a busy gym or a shared screen. Display only, and not
          calm mode; lib/hideNumbers.js says what it covers. */}
      <SectionHeader title="Privacy on screen" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="eye-off-outline"
          label={HIDE_NUMBERS_COPY.label}
          sub={HIDE_NUMBERS_COPY.sub}
          showArrow={false}
          rightElement={
            <Switch
              value={hideNumbers}
              onValueChange={toggleHideNumbers}
              accessibilityRole="switch"
              accessibilityLabel={HIDE_NUMBERS_COPY.label}
              accessibilityState={{ checked: hideNumbers }}
              {...switchColours(hideNumbers)}
            />
          }
        />
      </View>

      <SectionHeader title="Nutrients shown" />
      <View style={[styles.section, live.section]}>
        <View style={local.block}>
          <Text style={[local.sub, liveText.sub]}>
            Which extra nutrients appear under a food's calories and macros, when the food carries them. Shown for that food only. This never changes your targets or daily totals.
          </Text>
        </View>
        <SettingRow
          icon="leaf-outline"
          label="Fibre"
          sub="Show grams of fibre on a food's detail."
          showArrow={false}
          rightElement={
            <Switch
              value={accessibility.showFibre !== false}
              onValueChange={(v) => { haptics.selection(); setAccessibilityPref('showFibre', v); }}
              {...switchColours(accessibility.showFibre !== false)}
            />
          }
        />
        <SettingRow
          icon="cube-outline"
          label="Sugars"
          sub="Show grams of sugars on a food's detail."
          showArrow={false}
          rightElement={
            <Switch
              value={accessibility.showSugar !== false}
              onValueChange={(v) => { haptics.selection(); setAccessibilityPref('showSugar', v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={(accessibility.showSugar !== false) ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
        {/* D230 R15 and R8: UK packs print salt, not sodium, so the food sheet
            shows salt (sodium x 2.5) under this same switch. The stored
            preference key (showSodium) is unchanged. */}
        <SettingRow
          icon="water-outline"
          label="Salt"
          sub="Shown as salt, the way UK packs label it."
          showArrow={false}
          rightElement={
            <Switch
              value={accessibility.showSodium !== false}
              onValueChange={(v) => { haptics.selection(); setAccessibilityPref('showSodium', v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={(accessibility.showSodium !== false) ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
      </View>

      <SectionHeader title="Accessibility" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="text-outline"
          label="Larger text"
          sub="Increases font size across the app. For finer control, use your phone's system text size. Volyume follows it, within limits that keep every screen usable."
          showArrow={false}
          rightElement={
            <Switch
              value={!!accessibility.largerText}
              onValueChange={async v => {
                haptics.selection();
                await setAccessibilityPref('largerText', v);
              }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={accessibility.largerText ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
        {!REDESIGN_ENABLED && (
          <SettingRow
            icon="contrast-outline"
            label="Higher contrast"
            sub="Brightens secondary text and strengthens dividers. Easier to read in bright light or with low vision."
            showArrow={false}
            rightElement={
              <Switch
                value={!!accessibility.higherContrast}
                onValueChange={async v => {
                  haptics.selection();
                  await setAccessibilityPref('higherContrast', v);
                }}
                trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
                thumbColor={accessibility.higherContrast ? t.colors.primary : t.colors.textMuted}
              />
            }
          />
        )}
        {!REDESIGN_ENABLED && (
          <SettingRow
            icon="eye-outline"
            label="Colour-blind safe palette"
            sub="Replaces success-green and error-red with sky blue and reddish purple. Distinguishable in red-green colour blindness."
            showArrow={false}
            rightElement={
              <Switch
                value={!!accessibility.colorBlindSafe}
                onValueChange={async v => {
                  haptics.selection();
                  await setAccessibilityPref('colorBlindSafe', v);
                }}
                trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
                thumbColor={accessibility.colorBlindSafe ? t.colors.primary : t.colors.textMuted}
              />
            }
          />
        )}
        <SettingRow
          icon="pause-circle-outline"
          label="Reduce motion"
          sub="Turns off PR celebration particles, rest timer animations, and other large transitions. Does not change vibration; use Haptics for that. Useful if on-screen motion makes you feel unwell."
          showArrow={false}
          rightElement={
            <Switch
              value={!!accessibility.reduceMotionUserPref}
              onValueChange={v => { haptics.selection(); setAccessibilityPref('reduceMotionUserPref', v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={accessibility.reduceMotionUserPref ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
        <SettingRow
          icon="phone-portrait-outline"
          label="Haptics"
          sub="Small vibrations when you log a set, finish a rest or hit a PR. On by default. Separate from Reduce motion."
          showArrow={false}
          rightElement={
            <Switch
              value={accessibility.hapticsEnabled !== false}
              onValueChange={(v) => { if (v) haptics.selection(); setAccessibilityPref('hapticsEnabled', v); }}
              trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
              thumbColor={(accessibility.hapticsEnabled !== false) ? t.colors.primary : t.colors.textMuted}
            />
          }
        />
        <Text style={[styles.a11yNote, live.a11yNote]}>
          Apart from Appearance, these settings apply straight away. There is no need to restart or reopen Volyume.
        </Text>
      </View>
    </SettingsPage>
  );
}

const local = StyleSheet.create({
  // F-044 (LOC-870): the title, the line under it and the segment sit inside
  // the panel's inner padding, the same spacing.lg block the Your data screen's
  // keep choice uses, instead of flush against the panel edge.
  block: { padding: spacing.lg },
  sub: { ...type.bodySm, color: colors.textMuted, marginBottom: spacing.md },
});
