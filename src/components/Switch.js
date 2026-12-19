/**
 * Switch: the app's one on/off control. A thin wrapper over the platform Switch that, in Graphite dark, draws the
 * two states apart at a glance (owner polish 18 Dec 2026): on is an amber track with a graphite knob, off is the
 * track tone with a quiet grey knob. Light (redesign) draws on as an amber track and off as the grey track tone, so
 * the two states differ by more than the knob's position (light audit T-001); OFF is the `switchOff` track (3:1 on a panel) with a white knob (round 2, U-004); the knob colour is still the caller's
 * (reminderSettings.f041 pins ON primary, OFF muted ink). A palette without the redesign keeps the caller's colours.
 */
import { Switch as RNSwitch } from 'react-native';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';

export default function Switch({ trackColor, thumbColor, value, ...rest }) {
  const t = useTheme();
  if (t.redesign && t.resolvedTheme === 'dark') {
    const c = t.colors;
    return (
      <RNSwitch
        {...rest}
        value={value}
        trackColor={{ false: c.surface3, true: c.marker }}
        thumbColor={value ? c.background : c.border}
        ios_backgroundColor={c.surface3}
      />
    );
  }
  if (t.redesign && t.resolvedTheme === 'light') {
    const c = t.colors;
    return (
      <RNSwitch
        {...rest}
        value={value}
        trackColor={{ false: redesignTokens.color.switchOff, true: c.marker }}
        thumbColor={value ? c.primary : (c.onPrimary || c.textSecondary)}
        ios_backgroundColor={redesignTokens.color.switchOff}
      />
    );
  }
  return <RNSwitch {...rest} value={value} trackColor={trackColor} thumbColor={thumbColor} />;
}
