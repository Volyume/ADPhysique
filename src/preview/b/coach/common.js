/**
 * Shared pieces for the Coach lane (LOC-767), built only from kit primitives
 * and `pv` tokens. Nothing here reads the store, a database or an engine.
 */
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { T, PrimaryButton, SecondaryButton, pv } from '../../kit';

const ARROWS = { left: 'm15 6-6 6 6 6', down: 'm6 9 6 6 6-6', up: 'm6 15 6-6 6 6' };

/** The kit's chevron drawn pointing left, down or up (the kit icon points right only; drawn here so no rotation is needed). */
export function Arrow({ dir = 'left', size = 22, color = pv.color.ink }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={ARROWS[dir]} />
    </Svg>
  );
}

const useSide = () => pv.space.pageSide(useWindowDimensions().width);

/** Back control row (with "Sample data" unless the frame is fixed copy) and the page title. */
export function BackHeader({ title, navigation, sample = true, onBack, backLabel = 'Back' }) {
  const side = useSide();
  return (
    <View style={[styles.head, { paddingHorizontal: side }]}>
      <View style={styles.headRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack || (() => navigation.goBack())} style={styles.back} hitSlop={pv.hit.slop(pv.hit.min)}>
          <Arrow dir="left" size={22} />
        </Pressable>
        {sample ? <T role="link" tone="muted">Sample data</T> : null}
      </View>
      <T role="pageTitle" accessibilityRole="header" style={styles.headTitle}>{title}</T>
    </View>
  );
}

/** A labelled box that shows a chosen value (the kit has no text input or dropdown; not editable in the preview). */
export function ValueBox({ value, chevron }) {
  return (
    <View style={styles.box} accessible accessibilityLabel={value}>
      <T role="body" style={styles.boxText}>{value}</T>
      {chevron ? <Arrow dir="down" size={18} color={pv.color.muted} /> : null}
    </View>
  );
}

/** Radio option: circle plus wrapping text, at least 48 dp high. */
export function RadioOption({ label, selected, onPress, detail, tag }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: !!selected }} onPress={onPress} style={[styles.option, selected ? styles.optionOn : null]}>
      <View style={[styles.radio, selected ? styles.radioOn : null]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      <View style={styles.optionCopy}>
        <View style={styles.optionHead}>
          <T role="labelStrong" style={styles.optionTitle}>{label}</T>
          {tag ? <T role="detail" tone="muted">{tag}</T> : null}
        </View>
        {detail ? <T role="detail" tone="muted" style={styles.optionDetail}>{detail}</T> : null}
      </View>
    </Pressable>
  );
}

/** A one-to-five scale of chips, word then number. Five across at normal text, stacked once text is large (S2). */
export function ScaleRow({ options, selected, onSelect, withNumbers = true }) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= 1.15;
  return (
    <View style={stacked ? styles.scaleStack : styles.scaleRow}>
      {options.map(([value, label]) => {
        const on = selected === value;
        return (
          <Pressable
            key={String(value)}
            accessibilityRole="button"
            accessibilityLabel={withNumbers ? `${label}, ${value} of 5` : label}
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(on ? null : value)}
            style={[styles.chip, stacked ? styles.chipWide : styles.chipFlex, on ? styles.chipOn : styles.chipOff]}
          >
            <T role={stacked ? 'label' : 'detailSmall'} tone={on ? 'onInk' : 'ink'} style={styles.chipText}>{label}</T>
            {withNumbers ? <T role="valueSmall" tone={on ? 'onInk' : 'muted'} style={styles.chipText}>{String(value)}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A confirm dialog drawn in place over the screen (the app's AppAlert): title, body, up to two actions. */
export function Dialog({ title, body, primary, secondary }) {
  const side = useSide();
  return (
    <View style={styles.scrim} testID="dialog">
      <View style={[styles.dialog, { marginHorizontal: side }]} accessibilityViewIsModal>
        <T role="sheetTitle" accessibilityRole="header">{title}</T>
        <T role="body" tone="muted" style={styles.dialogBody}>{body}</T>
        <View style={styles.dialogActions}>
          <PrimaryButton label={primary.label} onPress={primary.onPress} />
          {secondary ? <SecondaryButton label={secondary.label} onPress={secondary.onPress} /> : null}
        </View>
      </View>
    </View>
  );
}

/** Vertical space block. */
export function Gap({ n = 14 }) {
  return <View style={{ height: n }} />;
}

const styles = StyleSheet.create({
  head: { paddingTop: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: pv.hit.min },
  back: { width: pv.hit.min, height: pv.hit.min, justifyContent: 'center' },
  headTitle: { marginTop: 2, marginBottom: 6 },
  box: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: pv.color.paper },
  boxText: { flexShrink: 1 },
  option: { minHeight: pv.hit.min, flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.panel, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: pv.color.paper, marginTop: 10 },
  optionOn: { borderColor: pv.color.ink, backgroundColor: pv.color.surface },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: pv.color.outline, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  radioOn: { borderColor: pv.color.ink },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: pv.color.ink },
  optionCopy: { flex: 1, minWidth: 0 },
  optionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  optionTitle: { flexShrink: 1 },
  optionDetail: { marginTop: 3 },
  scaleRow: { flexDirection: 'row', gap: 6 },
  scaleStack: { gap: 8 },
  chip: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: pv.round.button, borderWidth: 1, paddingHorizontal: 2, paddingVertical: 6 },
  chipFlex: { flex: 1, minWidth: 0 },
  chipWide: { width: '100%', flexDirection: 'row', gap: 10, minHeight: pv.hit.min },
  chipOn: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  chipOff: { backgroundColor: pv.color.paper, borderColor: pv.color.outline },
  chipText: { textAlign: 'center' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: pv.color.scrim, justifyContent: 'center' },
  dialog: { backgroundColor: pv.color.paper, borderRadius: pv.round.sheet, padding: 22 },
  dialogBody: { marginTop: 10 },
  dialogActions: { marginTop: 18, gap: 10 },
});
