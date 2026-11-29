/**
 * Shared pieces for the 2b Nutrition screens (LOC-767). Everything is built
 * from kit primitives and `pv` tokens; nothing here reads the store, the
 * database or an engine. A static field and a static search box are drawn as
 * a bordered box (the kit has no text input); they show the app's own
 * placeholder or a sample value and are not editable in the preview.
 */
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { T, Icon, pv } from '../../kit';

/** The kit's chevron points right only; this is its mirror, for back and previous controls. */
export function LeftChevron({ size = 22, color = pv.color.ink }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="m15 6-6 6 6 6" />
    </Svg>
  );
}

const useSide = () => pv.space.pageSide(useWindowDimensions().width);

/** Back control row plus the page title. "Sample data" sits on the control row so the title keeps the full width. */
export function BackHeader({ title, navigation, sample = true, backLabel = 'Back' }) {
  const side = useSide();
  return (
    <View style={[styles.head, { paddingHorizontal: side }]}>
      <View style={styles.headRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={() => navigation.goBack()} style={styles.back} hitSlop={pv.hit.slop(pv.hit.min)}>
          <LeftChevron size={22} />
        </Pressable>
        {sample ? <T role="link" tone="muted">Sample data</T> : null}
      </View>
      <T role="pageTitle" accessibilityRole="header" style={styles.headTitle}>{title}</T>
    </View>
  );
}

/** Modal-style header: title left, Close right (the food search, scan and list screens open as modals today). */
export function ModalBar({ title, navigation, sample = true, closeLabel = 'Close' }) {
  const side = useSide();
  return (
    <View style={[styles.head, { paddingHorizontal: side }]}>
      <View style={styles.modalRow}>
        <T role="pageTitle" accessibilityRole="header" style={styles.modalTitle}>{title}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={() => navigation.goBack()} style={styles.close} hitSlop={pv.hit.slop(pv.hit.min)}>
          <Icon name="close" size={22} />
        </Pressable>
      </View>
      {sample ? <T role="link" tone="muted">Sample data</T> : null}
    </View>
  );
}

/** A labelled box that shows a placeholder or sample value. */
export function Field({ label, value, placeholder, suffix, flex }) {
  const shown = value != null && value !== '';
  return (
    <View style={[styles.fieldWrap, flex ? styles.flex : null]}>
      {label ? <T role="detail" tone="muted" style={styles.fieldLabel}>{label}</T> : null}
      <View style={styles.box} accessible accessibilityLabel={label ? `${label}, ${shown ? value : placeholder || 'empty'}` : undefined}>
        <T role="body" tone={shown ? 'ink' : 'muted'} style={styles.boxText}>{shown ? value : placeholder}</T>
        {suffix ? <T role="detail" tone="muted">{suffix}</T> : null}
      </View>
    </View>
  );
}

/** Search box with the magnifier; `value` empty shows the placeholder. */
export function SearchBox({ value, placeholder }) {
  return (
    <View style={styles.search} accessible accessibilityRole="search" accessibilityLabel={placeholder}>
      <Icon name="search" size={19} color={pv.color.muted} />
      <T role="body" tone={value ? 'ink' : 'muted'} style={styles.boxText}>{value || placeholder}</T>
    </View>
  );
}

/** Option chip: ink fill when selected, outline otherwise. 48 dp high. */
export function Chip({ label, selected, onPress, accessibilityLabel }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel || label} accessibilityState={{ selected: !!selected }} onPress={onPress} style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}>
      <T role="label" tone={selected ? 'onInk' : 'ink'} style={styles.chipText}>{label}</T>
    </Pressable>
  );
}

/** One food in a list: name, meta line, macro line (the shape FoodRow draws today). */
export function FoodItem({ name, meta, macros, onPress, first }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityHint="Opens the amount and meal" onPress={onPress} style={[styles.food, !first && styles.foodRule]}>
      <View style={styles.flex}>
        <T role="label" numberOfLines={2}>{name}</T>
        <T role="detail" tone="muted" style={styles.tight}>{meta}</T>
        <T role="detail" tone="muted" style={styles.tight}>{macros}</T>
      </View>
      <Icon name="chevron" size={17} color={pv.color.muted} />
    </Pressable>
  );
}

/** Screen body wrapper with a padded block. */
export function Block({ children, style }) {
  return <View style={[styles.block, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  head: { paddingTop: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: pv.hit.min },
  back: { width: pv.hit.min, height: pv.hit.min, justifyContent: 'center' },
  headTitle: { marginTop: 2, marginBottom: 6 },
  modalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: pv.hit.min, gap: pv.space.sm },
  modalTitle: { flex: 1, minWidth: 0 },
  close: { width: pv.hit.min, height: pv.hit.min, alignItems: 'center', justifyContent: 'center' },
  fieldWrap: { marginTop: 12 },
  flex: { flex: 1, minWidth: 0 },
  fieldLabel: { marginBottom: 4 },
  box: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: pv.color.paper },
  boxText: { flexShrink: 1 },
  search: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: pv.color.paper },
  chip: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: pv.round.pill, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1 },
  chipOn: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  chipOff: { backgroundColor: pv.color.paper, borderColor: pv.color.outline },
  chipText: { textAlign: 'center' },
  food: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, minHeight: 64 },
  foodRule: { borderTopWidth: 1, borderTopColor: pv.color.line },
  tight: { marginTop: 2 },
  block: { marginTop: 14 },
});
