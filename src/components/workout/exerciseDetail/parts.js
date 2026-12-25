/**
 * Shared pieces of the full-screen exercise detail (LOC-960 piece 2): the
 * panel, hairline, two-state choice, section row, text action and the figure
 * lockups the Guide, History, Records and Manage bodies are all built from. Each is
 * the app's own component (Type, Icon, Press, DisplayFigure, Numeral) set in the
 * redesign tokens; only the arrangement belongs to this feature.
 */
import { View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import Numeral from '../../Numeral';
import DisplayFigure from '../../DisplayFigure';
import SectionLabel from '../../SectionLabel';
import useTheme from '../../../hooks/useTheme';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import { redesignTokens as pv } from '../../../styles/theme';
import { showLoad, showSet } from '../../../lib/gymLoad';
import { lockupSet } from '../../exercise/detailFormat';

/** The layouts stack at the app's one large-text switch (hooks/useStackAtLargeText). */
export function useLargeText() {
  return useStackAtLargeText();
}

// Design audit 2026-12-19 (#68): the kit panel's 16 inner inset, as every other filled panel in the app.
export function Panel({ children, style, tint = false, ...rest }) {
  const t = useTheme();
  return (
    <View
      style={[{ backgroundColor: tint ? pv.color.amberTint : t.colors.surface, borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, padding: pv.space.lg }, style]}
      {...rest}
    >
      {children}
    </View>
  );
}

/** `inPanel`: the rule between rows inside a filled panel (the panel's own hairline token). */
export function Hairline({ inPanel = false } = {}) {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: inPanel ? pv.color.lineInPanel : t.colors.borderSubtle }} />;
}

/** A weight lockup: "72.5 kg × 8" as a hero figure or an inline one. */
export function Figure({ text, role = 'bigCompact' }) {
  if (role === 'bigCompact') return <DisplayFigure role="bigCompact">{text}</DisplayFigure>;
  return <Numeral compact={role === 'valueSmall'}>{text}</Numeral>;
}

/** A trimmed figure: 72.5, 70, 91.1 (never 72.50). */
export function trim(n) {
  const v = Math.round(Number(n) * 10) / 10;
  return Number.isFinite(v) ? v.toLocaleString('en-GB') : '';
}

// A lifted weight is written by the ONE producer (lib/format kg / kgByReps: no-break space between figure and
// unit, grouped thousands, a 1.25 kg plate keeps its second decimal), never by hand here. The guard in
// SetLockup.test.js pins that no screen or component joins a figure and its units label itself.
// LOC-1090 (F-174): `weight` is always the stored kilograms. When the lifter's gym unit is pounds (the
// logger passes 'lbs') the figure is converted here, in the one producer of this folder, and written 'lb';
// every other caller passes 'kg' and is unchanged.
export function weightText(weight, units = 'kg') {
  return showLoad(weight, units);
}

export function setText(weight, reps, units = 'kg') {
  return showSet(weight, reps, units);
}

/**
 * A choice drawn as the approved design draws a selected option: an amber
 * border and tint, a semibold label, no tick. `radio` semantics so a screen
 * reader says which one is chosen.
 */
export function Choice({ label, selected, onPress, flex, small, testID, accessibilityLabel }) {
  const t = useTheme();
  return (
    <Press
      label={accessibilityLabel || label}
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      onPress={onPress}
      testID={testID}
      style={{
        ...(flex ? { flex: 1 } : { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' }),
        minHeight: small ? 40 : 48,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: pv.space.sm,
        borderRadius: pv.round.button,
        borderWidth: selected ? 1.5 : 1,
        borderColor: selected ? pv.color.amber : pv.color.outlineQuiet,
        backgroundColor: selected ? pv.color.amberTint : t.colors.background,
      }}
    >
      <Type role={selected ? 'labelStrong' : 'label'} tone={selected ? 'ink' : 'muted'} style={{ textAlign: 'center' }}>{label}</Type>
    </Press>
  );
}

export function Section({ title, right, children, style, testID }) {
  // Round 4 (Q-002): at large text a trailing link ("All reps") drops under the heading instead of squeezing it to two lines.
  const stacked = useStackAtLargeText() && !!right;
  return (
    <View style={style} testID={testID}>
      <View style={stacked
        ? { flexDirection: 'column', alignItems: 'flex-start', minHeight: 32 }
        : { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
        {/* Design pass round 2 (2026-12-19): the app's one section heading face, not a smaller label. */}
        <SectionLabel variant="title" heading style={{ flexShrink: 1 }}>{title}</SectionLabel>
        {right}
      </View>
      {children}
    </View>
  );
}

/** A quiet text action with an optional leading glyph and a 48 dp target. */
export function TextBtn({ icon, label, onPress, testID, accessibilityLabel, grow }) {
  return (
    <Press
      label={accessibilityLabel || label}
      onPress={onPress}
      testID={testID}
      style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, flexGrow: grow ? 1 : 0, justifyContent: 'center' }}
    >
      {icon ? <Icon name={icon} role="inline" /> : null}
      <Type role="action">{label}</Type>
    </Press>
  );
}

/** One set as a compact cell: "Set 2", the weight, "8 reps · RIR 2" (RIR only where the row has it, "to failure" where the set is marked). */
export function SetCell({ set, number, units = 'kg', highlighted = false, caption = null, showCaption = true, testID, inPanel = false, kind = 'weight_reps' }) {
  const t = useTheme();
  // Non-breaking spaces keep "12 reps" and "3 left" whole, so a narrow cell breaks between them, not inside one.
  // A timed or distance set is read as a time or a distance (sessionSetFormat), never as a weight and a rep count
  // ("0:45", not "BW x 45"): the old Exercise detail screen did, and the merged one keeps it.
  const measured = kind === 'duration' || kind === 'distance';
  const measure = measured ? lockupSet({ weight: set.weight, reps: set.reps }, { units, exerciseType: kind }) : '';
  const rirText = set.rir != null ? ` · ${set.rir}\u00A0left in the tank` : '';
  const failedText = set.failed ? ' · not completed' : set.toFailure ? ' · to failure' : '';
  const endWords = set.failed ? ', not completed' : set.toFailure ? ', to failure' : '';
  const label = measured ? `Set ${number}, ${measure}${endWords}${caption ? `. ${caption}` : ''}` : `Set ${number}, ${weightText(set.weight, units)} for ${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}${set.rir != null ? `, ${set.rir} left in the tank` : ''}${endWords}${caption ? `. ${caption}` : ''}`;
  return (
    <View style={{ flex: 1 }} testID={testID}>
      <View
        accessible
        accessibilityLabel={label}
        // Design pass round 2 (2026-12-19): the ring (drawn or transparent) sits outside the cell, so the cells keep the
        // page's edges instead of starting 2 px in.
        style={[
          highlighted ? { borderRadius: pv.round.panel, borderWidth: pv.color.selectedEdge, borderColor: pv.color.selectedEdgeColor } : { borderRadius: pv.round.panel, borderWidth: pv.color.selectedEdge, borderColor: 'transparent' },
          { margin: -pv.color.selectedEdge },
        ]}
      >
        {/* Inside a filled panel (a previous session opened in place) the cell is a step up, so it still reads. */}
        {/* The cell's one label says all of this, so the figure inside is not a second stop. */}
        <Panel accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ paddingVertical: pv.space.sm, paddingHorizontal: pv.space.sm }, inPanel && t.resolvedTheme !== 'light' && { backgroundColor: t.colors.surface2 }]}>
          <Type role="detailSmall" tone="muted">{`Set ${number}`}</Type>
          {/* The weight and its unit from the one producer, at the one figure size ("75 kg", as the approved PDF): the
              unit is no longer set small beside the number (LOC-1083, X3). DisplayFigure wraps the unit under the
              number in a cell too narrow for both, never clipping it. */}
          <Figure text={measured ? measure : weightText(set.weight, units)} role="bigCompact" />
          {measured ? (failedText ? <Type role="detailSmall" tone="muted">{failedText.replace(' · ', '')}</Type> : null) : (
            <Type role="detailSmall" tone="muted">{`${set.reps}\u00A0${set.reps === 1 ? 'rep' : 'reps'}${rirText}${failedText}`}</Type>
          )}
        </Panel>
      </View>
      {caption && showCaption ? <Type role="detailSmall" style={{ marginTop: pv.space.xs }}>{caption}</Type> : null}
    </View>
  );
}
