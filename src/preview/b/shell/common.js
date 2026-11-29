/**
 * Shared pieces for the Shell lane (LOC-767: lock, boot, toast, confirm, error
 * page, sync states), built only from kit primitives and `pv` tokens. Nothing
 * here reads the store, a database or an engine. The kit has no lock, cloud or
 * alert icon, so the three the app draws from Ionicons (lock-closed,
 * cloud-offline-outline, alert-circle-outline) are drawn here as line glyphs
 * in the kit's own stroke (24 grid, 1.7, round caps). Ink on the grey surface:
 * amber is never an icon colour outside the primary button.
 */
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { T, pv } from '../../kit';

const SHAPES = {
  lock: [['rect', { x: 5, y: 11, width: 14, height: 10, rx: 2 }], ['path', { d: 'M8 11V8a4 4 0 0 1 8 0v3' }]],
  cloudOffline: [['path', { d: 'M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 8.5 4 4 0 0 1 17 18z' }], ['path', { d: 'M4 4l16 16' }]],
  alertCircle: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 7.5v5.5M12 16.5v.01' }]],
};
const PRIM = { path: Path, rect: Rect, circle: Circle };

/** A line glyph by name, drawn in ink. Decorative: the words beside it carry the meaning. */
export function Glyph({ name, size = 40, color = pv.color.ink }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      {SHAPES[name].map(([kind, props], i) => { const P = PRIM[kind]; return <P key={i} {...props} />; })}
    </Svg>
  );
}

/** The round grey badge behind the lock glyph (64 across, as the app's lock screen). */
export function GlyphBadge({ name }) {
  return (
    <View style={styles.badge}>
      <Glyph name={name} size={32} />
    </View>
  );
}

/** A full-page, vertically centred column that scrolls when the text is large (D104-3: both buttons stay reachable). */
export function CentredPage({ children, caption, testID }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return (
    <View style={styles.fill} testID={testID}>
      <ScrollView contentContainerStyle={[styles.centred, { paddingHorizontal: side }]} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {caption ? <View style={[styles.caption, { paddingHorizontal: side }]}><T role="detailSmall" tone="muted" style={styles.captionText}>{caption}</T></View> : null}
    </View>
  );
}

/** A centred title and plain line, the shape of the app's lock, boot and error screens. */
export function CentredCopy({ title, body, children }) {
  return (
    <>
      <T role="sheetTitle" accessibilityRole="header" style={styles.title}>{title}</T>
      {body ? <T role="body" tone="muted" style={styles.body}>{body}</T> : null}
      {children}
    </>
  );
}

/** A control that stretches to the column, as the app's lock and boot buttons do (alignSelf: 'stretch'). */
export function Stretch({ children, style }) {
  return <View style={[styles.stretch, style]}>{children}</View>;
}

/** Where the app puts a toast: just above the tab bar (Toast.js), with the page side margins. */
export function ToastDock({ children }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return <View style={[styles.dock, { left: side, right: side }]} pointerEvents="box-none">{children}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: pv.color.paper },
  centred: { flexGrow: 1, minHeight: 560, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  badge: { width: 64, height: 64, borderRadius: 32, backgroundColor: pv.color.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  title: { textAlign: 'center', marginTop: 14 },
  body: { textAlign: 'center', marginTop: 8 },
  stretch: { alignSelf: 'stretch', marginTop: 16 },
  caption: { paddingBottom: 18 },
  captionText: { textAlign: 'center' },
  dock: { position: 'absolute', bottom: 12 },
});
