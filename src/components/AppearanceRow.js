/**
 * AppearanceRow: the Appearance row with its Light / Dark switch, the first thing on the Settings home and the row a
 * search for "dark" or "light" shows (founder ruling, 26 Dec 2026).
 */
import { SettingRow } from './SettingsPrimitives';
import AppearanceSwitch from './AppearanceSwitch';

export default function AppearanceRow() {
  return (
    <SettingRow
      icon="contrast-outline"
      label="Appearance"
      sub="Volyume restarts to apply it"
      showArrow={false}
      rightElement={<AppearanceSwitch returnToSettings />}
    />
  );
}
