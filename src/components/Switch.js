/**
 * Switch: the app's one on/off control. A thin wrapper over the platform Switch that, in Graphite dark, draws the
 * two states apart at a glance (owner polish 18 Dec 2026): on is an amber track with a graphite knob, off is the
 * track tone with a quiet grey knob. Light, and any palette without the redesign, keeps the colours the caller
 * passes, exactly as before.
 */
import { Switch as RNSwitch } from 'react-native';
import useTheme from '../hooks/useTheme';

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
  return <RNSwitch {...rest} value={value} trackColor={trackColor} thumbColor={thumbColor} />;
}
