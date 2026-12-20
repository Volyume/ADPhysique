/**
 * TodayHero: the redesigned Today's Next-workout block (LOC-742 Step 4; set
 * back to the approved frame by LOC-869, TodayScreens.js on tag loc742-samples).
 * Kept apart from TodayDesign.js because it draws with the shared Button and
 * ClampedName, which the lighter row parts there do not need to load.
 */
import { StyleSheet, View } from 'react-native';
import Button from '../Button';
import ClampedName from '../ClampedName';
import { SectionLink } from '../SectionHeader';
import { redesignTokens } from '../../styles/theme';
import { DesignText } from './TodayDesign';

const pv = redesignTokens;

/** The no-programme heading's top inset: the approved empty block's 13 (a 12 and a hairline of the page's own space tokens). */
export const EMPTY_NAME_TOP = pv.space.md + pv.space.hair;

/** The word the options control shows: three dots said nothing of what they open (owner, 4.2.0). */
// B3 (usability round one, 2026-12-20): "Change workout" was tried and read cleanly at 412 and 360 dp, but at font scale 2.0 it pushes the
// "Next workout" eyebrow onto two lines. The ruling's fallback applies: the word stays "Change" and its spoken label is "Change workout".
export const OPTIONS_WORD = 'Change';

/** What the options button holds, said to a screen reader (the word alone does not list it). */
export const OPTIONS_HINT = 'View the workout, start a blank one, skip this one or pick a different session';

/**
 * The block: the muted eyebrow ("Next workout", never the programme name, so the
 * programme and the workout are two different things) with the workout-options
 * control at its right, the workout name (clamped, with the look-alike rule,
 * S10), one muted line, the ONE primary button and quiet text actions under it.
 * The options control is a quiet text button reading "Change", so Start workout
 * stays the only dark button on Today. Anything in `children` sits between the muted line and the
 * button.
 *
 * @param {{ eyebrow?: string, onOptions?: (() => void)|null, optionsLabel?: string,
 *   name: string, siblings?: string[], plainName?: boolean, empty?: boolean, sub?: string|null, detail?: string|null,
 *   children?: any, primary?: { title: string, icon?: string, onPress: Function,
 *   disabled?: boolean, accessibilityLabel?: string, testID?: string }|null,
 *   actions?: { label: string, variant?: 'secondary'|'tertiary', icon?: string|null, onPress: Function, accessibilityLabel?: string, testID?: string }[],
 *   testID?: string }} props
 */
export default function TodayHero({
  eyebrow, onOptions, optionsLabel = 'Change workout', name, siblings, plainName, empty = false, sub, detail, children, primary, actions = [], testID,
}) {
  return (
    <View style={styles.hero} testID={testID}>
      {eyebrow || onOptions ? <View style={styles.eyebrowRow}>
        {eyebrow ? <DesignText role="eyebrow" muted style={styles.eyebrow}>{eyebrow}</DesignText> : <View />}
        {onOptions ? (
          <SectionLink
            label={OPTIONS_WORD}
            accessibilityLabel={optionsLabel}
            accessibilityHint={OPTIONS_HINT}
            onPress={onOptions}
            style={styles.more}
            testID="today-options"
          />
        ) : null}
      </View> : null}
      {plainName
        ? <DesignText role="subject" style={[styles.name, empty && styles.nameEmpty]}>{name}</DesignText>
        : <View style={styles.name}><ClampedName name={name} siblings={siblings} role="subject" lines={2} /></View>}
      {sub ? <DesignText role="sub" muted style={styles.sub}>{sub}</DesignText> : null}
      {detail ? <DesignText role="detail" muted style={styles.detail}>{detail}</DesignText> : null}
      {children}
      {primary ? (
        <View style={styles.primary}>
          <Button
            title={primary.title}
            icon={primary.icon}
            onPress={primary.onPress}
            disabled={primary.disabled}
            disabledReason={primary.disabled ? 'Starting your workout' : undefined}
            accessibilityLabel={primary.accessibilityLabel}
            testID={primary.testID}
          />
        </View>
      ) : null}
      {actions.map((a) => (
        <View key={a.label} style={styles.action}>
          {a.variant === 'tertiary'
            ? <Button variant="tertiary" title={a.label} onPress={a.onPress} accessibilityLabel={a.accessibilityLabel || a.label} testID={a.testID} />
            : <Button variant="secondary" title={a.label} onPress={a.onPress} accessibilityLabel={a.accessibilityLabel || a.label} testID={a.testID} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Design audit r8 V-002: the block is ONE filled panel (radius 12, 16 in) like the cards under it, not bare page.
  hero: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, padding: pv.space.lg },
  // Centred on the eyebrow's line; the link is the shared SectionLink.
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm },
  eyebrow: { flexShrink: 1 },
  // Drawn at the word's own height and grown to the 48 hit area by hitSlop (Press), so the row is as tall as its words.
  // It never shrinks or wraps: the eyebrow gives way first, and the workout name is on the row below.
  more: { flexShrink: 0 },
  name: { marginTop: pv.space.hair * 2 },
  // The approved empty block (EmptyBlock, tag loc742-samples) opens with a 13 dp inset under the page title;
  // the populated block's name sits 2 dp under its eyebrow row. LOC-1018: the heading was 12 px too close.
  nameEmpty: { marginTop: EMPTY_NAME_TOP },
  sub: { marginTop: pv.space.xs },
  detail: { marginTop: pv.space.xs },
  primary: { marginTop: pv.space.lg },
  action: { marginTop: pv.space.sm },
});
