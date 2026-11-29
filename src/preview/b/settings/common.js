/**
 * Shared pieces for the Settings lane (LOC-767), built only from kit
 * primitives and `pv` tokens. Nothing here reads the store, a database or an
 * engine. The kit has no switch, choice chip, text box or dialog, so those
 * are composed here from `T`, `Press`, `PrimaryButton` and `SecondaryButton`;
 * they honour the kit rules (48 dp targets, rows restack at large text,
 * ink and outline only, no amber text, no alarm colour).
 */
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { T, PrimaryButton, SecondaryButton, Panel, pv } from '../../kit';
import Press from '../../kit/Press';

const useSide = () => pv.space.pageSide(useWindowDimensions().width);

/** The kit's chevron drawn pointing left (the kit icon points right only). */
export function BackArrow({ size = 22, color = pv.color.ink }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="m15 6-6 6 6 6" />
    </Svg>
  );
}

/** Back control row (with "Sample data" unless the frame is fixed copy) and the page title. */
export function BackHeader({ title, navigation, sample = true }) {
  const side = useSide();
  return (
    <View style={[styles.head, { paddingHorizontal: side }]}>
      <View style={styles.headRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.back} hitSlop={pv.hit.slop(pv.hit.min)}>
          <BackArrow />
        </Pressable>
        {sample ? <T role="link" tone="muted">Sample data</T> : null}
      </View>
      <T role="pageTitle" accessibilityRole="header" style={styles.headTitle}>{title}</T>
    </View>
  );
}

/** Vertical space block. */
export function Gap({ n = 14 }) {
  return <View style={{ height: n }} />;
}

/** The track and thumb of a switch. Ink when on, outlined when off; the state is also said in the row's accessible state. */
export function Toggle({ on }) {
  return (
    <View style={[styles.track, on ? styles.trackOn : styles.trackOff]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.thumb, on ? styles.thumbOn : styles.thumbOff]} />
    </View>
  );
}

/**
 * A setting with a switch: label, plain explanation, switch. The whole row is
 * the target (48 dp or more); at large text the switch drops under the words (S2).
 */
export function SwitchRow({ label, sub, value, onChange, disabled, first, accessibilityLabel }) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= 1.3;
  return (
    <Press
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ checked: !!value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange && onChange(!value)}
      style={[styles.switchRow, !first && styles.rule, stacked && styles.switchRowStacked, disabled && styles.disabled]}
      pressedStyle={styles.pressed}
    >
      <View style={styles.switchCopy}>
        <T role="label">{label}</T>
        {sub ? <T role="detail" tone="muted" style={styles.sub}>{sub}</T> : null}
      </View>
      <Toggle on={!!value} />
    </Press>
  );
}

/** A row of choices, one selected: ink fill when chosen, outline otherwise. 48 dp high, wraps at large text. */
export function ChoiceChips({ options, value, onChange, groupLabel }) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={groupLabel}>
      {options.map(([key, label, a11y]) => {
        const on = key === value;
        return (
          <Press
            key={key}
            accessibilityRole="radio"
            accessibilityLabel={a11y || label}
            accessibilityState={{ checked: on, selected: on }}
            onPress={() => onChange && onChange(key)}
            style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
            pressedStyle={styles.pressed}
          >
            <T role="label" tone={on ? 'onInk' : 'ink'} style={styles.chipText}>{label}</T>
          </Press>
        );
      })}
    </View>
  );
}

/** A block with a title, a plain line and a control under them (the choice settings). */
export function ChoiceBlock({ title, sub, children, first }) {
  return (
    <View style={[styles.block, !first && styles.rule]}>
      <T role="label">{title}</T>
      {sub ? <T role="detail" tone="muted" style={styles.sub}>{sub}</T> : null}
      {children ? <View style={styles.blockBody}>{children}</View> : null}
    </View>
  );
}

/** A box that shows a value (the kit has no text input, so it is drawn and not editable). */
export function ValueBox({ value, placeholder, label, suffix, flex, secure }) {
  const shown = value != null && value !== '';
  const text = shown ? (secure ? '•'.repeat(value.length) : value) : placeholder;
  return (
    <View style={[styles.fieldWrap, flex ? styles.flex : null]}>
      {label ? <T role="detail" tone="muted" style={styles.fieldLabel}>{label}</T> : null}
      <View style={styles.fieldRow}>
        <View style={[styles.box, styles.flex]} accessible accessibilityLabel={label ? `${label}, ${shown ? value : 'empty'}` : shown ? value : placeholder}>
          <T role="body" tone={shown ? 'ink' : 'muted'} style={styles.boxText}>{text}</T>
        </View>
        {suffix ? <T role="body" tone="muted">{suffix}</T> : null}
      </View>
    </View>
  );
}

/** Group heading above a Panel. */
export function GroupHead({ children }) {
  return <T role="eyebrow" tone="muted" accessibilityRole="header" style={styles.groupHead}>{children}</T>;
}

/** The grey panel with a little room around its rows, for a group of rows. */
export function Group({ children, style }) {
  return <Panel style={[styles.group, style]}>{children}</Panel>;
}

/** A small muted note (the closing lines under a page). */
export function Note({ children, style }) {
  return <T role="detail" tone="muted" style={[styles.note, style]}>{children}</T>;
}

/**
 * The app's AppAlert drawn over the page: title, message, the buttons in the
 * order the app gives them. The kit has no alarm colour, so the safe choice
 * (a button with style 'cancel') is the filled one and every other button is
 * outlined; labels and order are the app's.
 * @param {{ title: string, body: string, buttons: { text: string, style?: 'cancel'|'destructive'|'default', onPress?: () => void }[] }} props
 */
export function Alert({ title, body, buttons }) {
  const side = useSide();
  const filled = buttons.findIndex((b) => b.style === 'cancel');
  const primaryAt = filled >= 0 ? filled : buttons.length - 1;
  return (
    <View style={styles.scrim} testID="dialog">
      <View style={[styles.dialog, { marginHorizontal: side }]} accessibilityViewIsModal>
        <T role="sheetTitle" accessibilityRole="header">{title}</T>
        <T role="body" tone="muted" style={styles.dialogBody}>{body}</T>
        <View style={styles.dialogActions}>
          {buttons.map((b, i) => (
            i === primaryAt
              ? <PrimaryButton key={b.text} label={b.text} onPress={b.onPress} />
              : <SecondaryButton key={b.text} label={b.text} onPress={b.onPress} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingTop: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: pv.hit.min },
  back: { width: pv.hit.min, height: pv.hit.min, justifyContent: 'center' },
  headTitle: { marginTop: 2, marginBottom: 6 },
  track: { width: 48, height: 28, borderRadius: 14, justifyContent: 'center', paddingHorizontal: 3 },
  trackOn: { backgroundColor: pv.color.ink },
  trackOff: { backgroundColor: pv.color.paper, borderWidth: 1.5, borderColor: pv.color.outline },
  thumb: { width: 20, height: 20, borderRadius: 10 },
  thumbOn: { backgroundColor: pv.color.paper, alignSelf: 'flex-end' },
  thumbOff: { backgroundColor: pv.color.outline, alignSelf: 'flex-start' },
  switchRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  switchRowStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 8 },
  switchCopy: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  rule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.lineInPanel },
  sub: { marginTop: 2 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: pv.hit.min, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: pv.round.button, borderWidth: 1 },
  chipOn: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  chipOff: { backgroundColor: pv.color.paper, borderColor: pv.color.outline },
  chipText: { textAlign: 'center' },
  block: { paddingVertical: 12 },
  blockBody: { marginTop: 10 },
  fieldWrap: { marginTop: 6 },
  flex: { flex: 1, minWidth: 0 },
  fieldLabel: { marginBottom: 4 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  box: { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: pv.color.paper },
  boxText: { flexShrink: 1 },
  groupHead: { marginTop: 22, marginBottom: 8 },
  group: { paddingVertical: 4 },
  note: { marginTop: 14 },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: pv.color.scrim, justifyContent: 'center' },
  dialog: { backgroundColor: pv.color.paper, borderRadius: pv.round.sheet, padding: 22 },
  dialogBody: { marginTop: 10 },
  dialogActions: { marginTop: 18, gap: 10 },
});
