/**
 * TabBar: five tabs, Today, Train, Nutrition, Progress, Coach (owner choice).
 * Community is not on the bar; it opens from the people icon on Today and a
 * row on Coach. White bar, 1 px top hairline, 22 px icons, 11 sp labels,
 * the active tab marked by a 3 px amber bar above the icon AND ink label at
 * weight 600 (colour is never the only cue). Labels honour text size up to
 * 1.15x (the app's numeral cap); each tab is a full-height touch target, 48 dp on Android.
 * Maps to components/VolyumeTabBar.js (kept, restyled in the real build).
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import pv from './tokens';
import T from './Type';
import Icon from './Icon';
import { Dot } from './Indicators';

export const TABS = Object.freeze([
  { key: 'Today', icon: 'today' },
  { key: 'Train', icon: 'train' },
  { key: 'Nutrition', icon: 'nutrition' },
  { key: 'Progress', icon: 'progress' },
  { key: 'Coach', icon: 'coach' },
]);

/** @param {{ active: string, onSelect: (key: string) => void, dots?: Record<string, boolean>, tabs?: typeof TABS }} props */
export function TabBar({ active, onSelect, dots = {}, tabs = TABS }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 6) }]} accessibilityRole="tablist" testID="tab-bar">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityLabel={dots[t.key] ? `${t.key}, something new` : t.key}
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(t.key)}
            style={styles.tab}
            testID={`tab-${t.key}`}
          >
            {on ? <View style={styles.marker} /> : null}
            <View>
              <Icon name={t.icon} size={22} color={on ? pv.color.ink : pv.color.muted} />
              {dots[t.key] ? <View style={styles.dot}><Dot /></View> : null}
            </View>
            <T role={on ? 'tabActive' : 'tab'} tone={on ? 'ink' : 'muted'} numberOfLines={1}>{t.key}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: pv.color.paper, borderTopWidth: 1, borderTopColor: pv.color.line, paddingTop: 9, paddingHorizontal: 4 },
  tab: { flex: 1, minWidth: 0, minHeight: Math.max(52, pv.hit.min), alignItems: 'center', gap: 5 },
  marker: { position: 'absolute', top: -9, width: 25, height: 3, backgroundColor: pv.color.amber, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  dot: { position: 'absolute', top: -2, right: -4 },
});
