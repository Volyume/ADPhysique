/**
 * SegmentedSwitch: the Community Feed / People / Groups / You switch. Selected
 * segment is ink at weight 600 with a 3 px amber underline (the label weight
 * carries the state). An ink dot marks a segment with something new (S14).
 * Maps to components/SegmentedControl.js.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import pv from './tokens';
import T from './Type';
import { Dot } from './Indicators';

/** @param {{ options: string[], value: string, onChange: (v: string) => void, dots?: Record<string, boolean> }} props */
export default function SegmentedSwitch({ options, value, onChange, dots = {} }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable key={o} accessibilityRole="tab" accessibilityLabel={dots[o] ? `${o}, something new` : o} accessibilityState={{ selected: on }} onPress={() => onChange(o)} style={styles.seg}>
            <View style={styles.label}>
              <T role={on ? 'switchLabelActive' : 'switchLabel'} tone={on ? 'ink' : 'muted'} numberOfLines={1} style={styles.text}>{o}</T>
              {dots[o] ? <Dot /> : null}
            </View>
            {on ? <View style={styles.underline} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: pv.color.line, gap: 3, marginBottom: 18 },
  seg: { flex: 1, minHeight: pv.hit.min, alignItems: 'center', justifyContent: 'center' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  text: { flexShrink: 1 },
  underline: { position: 'absolute', bottom: 0, height: 3, width: '60%', backgroundColor: pv.color.amber, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
});
