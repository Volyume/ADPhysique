/**
 * AppearanceSwitch: the one-tap Light / Dark control (founder ruling, 26 Dec 2026), on the first screen and at the
 * top of Settings. It is the kit chip row on the same saved `appearance` value Settings > Display changes.
 *
 * Many screens' colours are fixed when Volyume starts, so a change is saved and Volyume restarts at once to apply it
 * whole. `returnToSettings` brings the person back to Settings after that restart; the first screen needs nothing,
 * it is where a signed-out start lands.
 */
import { useRef } from 'react';
import { Alert, StyleSheet } from 'react-native';
import ChipRow from './ChipRow';
import useAppStore from '../store/useAppStore';
import { redesignTokens } from '../styles/theme';
import { noteSettingsReturn, saveSignedOutAppearance } from '../lib/appearance';
import { logError } from '../lib/errorLog';

export const APPEARANCE_SWITCH_OPTIONS = [
  { value: 'light', label: 'Light', accessibilityLabel: 'Light appearance' },
  { value: 'dark', label: 'Dark', accessibilityLabel: 'Dark appearance' },
];

async function applyAppearance(value, returnToSettings) {
  const { user, accessibility, setAccessibilityPref } = useAppStore.getState();
  try {
    if (user?.id) {
      await setAccessibilityPref('appearance', value);
    } else {
      useAppStore.setState({ accessibility: { ...accessibility, appearance: value } });
      await saveSignedOutAppearance(value);
    }
    if (returnToSettings) await noteSettingsReturn();
    // The rest sounds are let go first: a loaded one stops the restart on an empty screen (24 Dec 2026). Loaded
    // only when asked for, so the first screen carries no sound or haptics module until someone taps.
    // eslint-disable-next-line global-require
    await require('../lib/restSound').unloadRestBeeps();
    // eslint-disable-next-line global-require
    const { runPlannedReload } = require('../lib/observability');
    // eslint-disable-next-line global-require
    await runPlannedReload(() => require('expo-updates').reloadAsync());
  } catch (e) {
    // A build that cannot reload (a development build, or the call failing) says so, never silently.
    logError('AppearanceSwitch.apply', e);
    Alert.alert('Close and reopen Volyume', `Your choice is saved. Close Volyume and open it again to finish switching to ${value}.`);
  }
}

export default function AppearanceSwitch({ returnToSettings = false, accessibilityLabel = 'Appearance' }) {
  const appearance = useAppStore((s) => (s.accessibility?.appearance === 'light' ? 'light' : 'dark'));
  const busy = useRef(false);
  async function choose(value) {
    if (busy.current || value === appearance) return;
    busy.current = true;
    // eslint-disable-next-line global-require
    require('../lib/haptics').selection();
    await applyAppearance(value, returnToSettings);
    busy.current = false;
  }
  return (
    <ChipRow
      options={APPEARANCE_SWITCH_OPTIONS}
      value={appearance}
      onChange={choose}
      accessibilityLabel={accessibilityLabel}
      style={styles.row}
    />
  );
}

// Chip cells share the row's width, so the row has one: two touch targets and a half each.
const styles = StyleSheet.create({
  row: { width: redesignTokens.hit.min * 3 },
});
