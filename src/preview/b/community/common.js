/**
 * Shared pieces for the Community lane (LOC-767), built only from kit
 * primitives and `pv` tokens. Nothing here reads the store, a database or an
 * engine. Back header, radio, box and dialog helpers are the Coach lane's
 * (imported, not edited).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  T, Page, Panel, Eyebrow, SectionHead, PrimaryButton, SecondaryButton, TextAction, EmptyBlock, ClampedName, CountBadge, Dot, Icon, pv,
} from '../../kit';
import Press from '../../kit/Press';
import { BackHeader, Gap, Arrow, Dialog } from '../coach/common';

export { BackHeader, Gap, Arrow, Dialog };

/** A Community screen: back header, scrolling page, optional footer (a composer). */
export function Screen({ title, navigation, children, footer, testID, onBack }) {
  return (
    <Page header={<BackHeader title={title} navigation={navigation} onBack={onBack} />} footer={footer} testID={testID}>
      {children}
    </Page>
  );
}

/** A pinned bottom bar for a message or comment field: page side margins, a hairline above, clear of the home bar (LOC-768 round 2, item 35). */
export function Footer({ children }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return <View style={[styles.footer, { paddingHorizontal: side }]} testID="footer-field">{children}</View>;
}

/** Header glyphs the kit has no icon for (bell, chat), drawn the kit's way: 24 grid, 1.7 stroke. */
const GLYPHS = {
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 21 12z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
};

export function Glyph({ name, size = 24 }) {
  if (name === 'search' || name === 'community' || name === 'more') return <Icon name={name} size={size} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={pv.color.ink} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={GLYPHS[name]} />
    </Svg>
  );
}

/** A 44 dp header glyph button with an optional count badge or dot (S14: ink, never amber, nothing at zero). */
export function GlyphButton({ name, label, count = 0, dot, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={pv.hit.slop(44)} onPress={onPress} style={styles.glyph}>
      <Glyph name={name} />
      {count > 0 ? <View style={styles.glyphBadge}><CountBadge count={count} /></View> : null}
      {dot ? <View style={styles.glyphBadge}><Dot /></View> : null}
    </Pressable>
  );
}

/** Round mark with an initial. Avatars are initials only: the app's presets are icons, drawn here as the first letter. */
export function Avatar({ label, size = 40, selected }) {
  const initial = String(label || '?').replace(/^@/, '').charAt(0).toUpperCase();
  return (
    <View
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }, selected ? styles.avatarOn : null]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <T role={size >= 48 ? 'value' : 'valueSmall'}>{initial}</T>
    </View>
  );
}

/** Person row: avatar, name (clamped to two lines), optional detail and trailing control. 56 dp minimum. */
export function PersonRow({ name, detail, you, onPress, trailing, first, accessibilityLabel, size = 40, rank }) {
  const body = (
    <>
      {rank ? <T role="valueSmall" tone="muted" style={styles.rank}>{String(rank)}</T> : null}
      <Avatar label={name} size={size} />
      <View style={styles.personCopy}>
        <ClampedName name={name} role="label" />
        {detail ? <T role="detail" tone="muted" style={styles.personDetail}>{detail}</T> : null}
      </View>
      {you ? <T role="detail" tone="muted">You</T> : null}
      {trailing}
    </>
  );
  if (!onPress) return <View style={[styles.person, !first && styles.rule]}>{body}</View>;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || name}
      onPress={onPress}
      style={[styles.person, !first && styles.rule]}
      pressedStyle={styles.pressed}
    >
      {body}
    </Press>
  );
}

/** A switch row: title and wrapping detail left, drawn switch right (ink when on, never amber). Tapping flips it locally. */
export function ToggleRow({ title, detail, value = false, first, inPanel, onChange }) {
  const [on, setOn] = useState(!!value);
  return (
    <Press
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked: on }}
      onPress={() => { setOn(!on); if (onChange) onChange(!on); }}
      style={[styles.toggle, !first && styles.rule, !first && inPanel && styles.ruleInPanel]}
      pressedStyle={styles.pressed}
    >
      <View style={styles.toggleCopy}>
        <T role="label">{title}</T>
        {detail ? <T role="detail" tone="muted" style={styles.toggleDetail}>{detail}</T> : null}
      </View>
      <View style={[styles.track, on ? styles.trackOn : null]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.knob, on ? styles.knobOn : null]} />
      </View>
    </Press>
  );
}

/** One choice chip: ink fill when selected (the words carry the state), outlined otherwise. 48 dp tall. */
export function Chip({ label, selected, disabled, onPress }) {
  return (
    <Press
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      onPress={disabled ? undefined : onPress}
      style={[styles.chip, selected ? styles.chipOn : null, disabled ? styles.chipOff : null]}
      pressedStyle={styles.pressed}
    >
      <T role="label" tone={selected ? 'onInk' : disabled ? 'muted' : 'ink'}>{label}</T>
    </Press>
  );
}

/** A wrapping row of chips with a single choice held in local state. */
export function ChipChoice({ options, initial, disabled = [], onChange }) {
  const [value, setValue] = useState(initial);
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {options.map((o) => (
        <Chip key={o} label={o} selected={value === o} disabled={disabled.includes(o)} onPress={() => { setValue(o); if (onChange) onChange(o); }} />
      ))}
    </View>
  );
}

/** A wrapping row of chips where any number can be chosen (disciplines). */
export function ChipMulti({ options, initial = [] }) {
  const [picked, setPicked] = useState(initial);
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = picked.includes(o);
        return (
          <Press
            key={o}
            accessibilityRole="checkbox"
            accessibilityLabel={o}
            accessibilityState={{ checked: on }}
            onPress={() => setPicked(on ? picked.filter((p) => p !== o) : [...picked, o])}
            style={[styles.chip, on ? styles.chipOn : null]}
            pressedStyle={styles.pressed}
          >
            <T role="label" tone={on ? 'onInk' : 'ink'}>{o}</T>
          </Press>
        );
      })}
    </View>
  );
}

/** The avatar presets (profileAvatarPresets.js): initial marks with the preset name under each, one chosen locally. */
export function AvatarPicker({ labels, initial }) {
  const [value, setValue] = useState(initial);
  return (
    <View style={styles.presets} accessibilityRole="radiogroup">
      {labels.map((l) => (
        <Press
          key={l}
          accessibilityRole="radio"
          accessibilityLabel={l}
          accessibilityState={{ selected: value === l }}
          onPress={() => setValue(l)}
          style={styles.preset}
          pressedStyle={styles.pressed}
        >
          <Avatar label={l} size={56} selected={value === l} />
          <T role="detailSmall" tone="muted" style={styles.presetLabel}>{l}</T>
        </Press>
      ))}
    </View>
  );
}

/** Share toggles with their wrapping detail, in one grey panel. rows: [{ key, label, sub, on }]. */
export function ToggleList({ rows }) {
  return (
    <Panel>
      {rows.map((r, i) => <ToggleRow key={r.key} first={i === 0} inPanel title={r.label} detail={r.sub} value={r.on} />)}
    </Panel>
  );
}

/** A labelled input drawn as the kit's outlined box. The preview does not take typing; a placeholder shows muted. */
export function Field({ label, value, placeholder, hint, tall }) {
  const shown = value || placeholder || '';
  return (
    <View style={styles.field}>
      {label ? <T role="label" style={styles.fieldLabel}>{label}</T> : null}
      <View style={[styles.box, tall ? styles.boxTall : null]} accessible accessibilityLabel={label ? `${label}, ${value || 'empty'}` : shown}>
        <T role="body" tone={value ? 'ink' : 'muted'}>{shown}</T>
      </View>
      {hint ? <T role="detail" tone="muted" style={styles.fieldHint}>{hint}</T> : null}
    </View>
  );
}

/** A section: heading, then content, with the page rhythm used on the other lanes. */
export function Section({ title, linkLabel, onLinkPress, children, top = 22 }) {
  return (
    <View style={{ marginTop: top }}>
      <SectionHead title={title} linkLabel={linkLabel} onLinkPress={onLinkPress} />
      {children}
    </View>
  );
}

/** Grey panel with its own padding, for content (not rows). */
export function Block({ children, style }) {
  return <Panel style={[styles.block, style]}>{children}</Panel>;
}

/** The "Nothing about your body, food or coaching is ever shared." receipt, expandable in place (components/community/PrivacyReceipt.js). */
export function Receipt({ data }) {
  const [open, setOpen] = useState(false);
  return (
    <Block>
      <View style={styles.receiptLine}>
        <Icon name="check" size={18} />
        <T role="detail" style={styles.receiptText}>{data.line}</T>
      </View>
      {open ? (
        <View style={styles.receiptCols}>
          <T role="labelStrong" accessibilityRole="header">{data.shownTitle}</T>
          {data.shown.map((l) => <T key={l} role="sub" style={styles.receiptItem}>{l}</T>)}
          <T role="labelStrong" accessibilityRole="header" style={styles.receiptGap}>{data.neverTitle}</T>
          {data.never.map((l) => <T key={l} role="sub" tone="muted" style={styles.receiptItem}>{l}</T>)}
        </View>
      ) : (
        <TextAction label={data.open} icon={null} onPress={() => setOpen(true)} accessibilityLabel={`${data.open}. Expands the full list.`} />
      )}
    </Block>
  );
}

/** A wrapped paragraph of body copy in muted ink. */
export function Copy({ children, tone = 'muted', role = 'sub', style }) {
  return <T role={role} tone={tone} style={style}>{children}</T>;
}

export { EmptyBlock, PrimaryButton, SecondaryButton, TextAction, Eyebrow };

const styles = StyleSheet.create({
  footer: { paddingTop: 8, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line, backgroundColor: pv.color.paper },
  glyph: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  glyphBadge: { position: 'absolute', top: 2, right: -2 },
  avatar: { backgroundColor: pv.color.surface, borderWidth: 1, borderColor: pv.color.outlineQuiet, alignItems: 'center', justifyContent: 'center' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  preset: { minWidth: pv.hit.min, minHeight: pv.hit.min, alignItems: 'center', paddingVertical: 4 },
  presetLabel: { marginTop: 4, textAlign: 'center' },
  avatarOn: { borderColor: pv.color.ink, borderWidth: 2 },
  person: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rank: { minWidth: 18, textAlign: 'center' },
  personCopy: { flex: 1, minWidth: 0 },
  personDetail: { marginTop: 2 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line },
  ruleInPanel: { borderTopColor: pv.color.lineInPanel },
  pressed: { opacity: 0.7 },
  toggle: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  toggleCopy: { flex: 1, minWidth: 0 },
  toggleDetail: { marginTop: 2 },
  track: { width: 46, height: 28, borderRadius: 14, backgroundColor: pv.color.track, borderWidth: 1, borderColor: pv.color.outline, justifyContent: 'center', paddingHorizontal: 2 },
  trackOn: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: pv.color.paper, borderWidth: 1, borderColor: pv.color.outline, alignSelf: 'flex-start' },
  knobOn: { alignSelf: 'flex-end', borderColor: pv.color.paper },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: pv.hit.min, justifyContent: 'center', borderRadius: pv.round.pill, borderWidth: 1, borderColor: pv.color.outline, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: pv.color.paper },
  chipOn: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  chipOff: { backgroundColor: pv.color.surface, borderColor: pv.color.line },
  field: { marginTop: 12 },
  fieldLabel: { marginBottom: 6 },
  fieldHint: { marginTop: 6 },
  box: { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: pv.color.paper },
  boxTall: { minHeight: 96, justifyContent: 'flex-start' },
  block: { paddingVertical: 12 },
  receiptLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  receiptText: { flex: 1 },
  receiptCols: { marginTop: 10 },
  receiptItem: { marginTop: 4 },
  receiptGap: { marginTop: 12 },
});
