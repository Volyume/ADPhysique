/**
 * TodayHero: the redesigned Today's Next-workout block (LOC-742 Step 4; set
 * back to the approved frame by LOC-869, TodayScreens.js on tag loc742-samples).
 * Kept apart from TodayDesign.js because it draws with the shared Button and
 * ClampedName, which the lighter row parts there do not need to load.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import Button from '../Button';
import ClampedName from '../ClampedName';
import Icon from '../Icon';
import { redesignTokens } from '../../styles/theme';
import { DesignText, TodayTextAction } from './TodayDesign';

const pv = redesignTokens;

/** What the options button holds, said to a screen reader (the icon alone says nothing of it). */
export const OPTIONS_HINT = 'View the workout, start a blank one, skip this one or pick a different session';

/**
 * The block: the muted eyebrow ("Next workout", never the programme name, so the
 * programme and the workout are two different things) with the workout-options
 * control at its right, the workout name (clamped, with the look-alike rule,
 * S10), one muted line, the ONE primary button and quiet text actions under it.
 * The options control is an icon button, so Start workout stays the only dark
 * button on Today. Anything in `children` sits between the muted line and the
 * button.
 *
 * @param {{ eyebrow?: string, onOptions?: (() => void)|null, optionsLabel?: string,
 *   name: string, siblings?: string[], plainName?: boolean, sub?: string|null, detail?: string|null,
 *   children?: any, primary?: { title: string, icon?: string, onPress: Function,
 *   disabled?: boolean, accessibilityLabel?: string, testID?: string }|null,
 *   actions?: { label: string, icon?: string|null, onPress: Function, accessibilityLabel?: string, testID?: string }[],
 *   testID?: string }} props
 */
export default function TodayHero({
  eyebrow, onOptions, optionsLabel = 'Workout options', name, siblings, plainName, sub, detail, children, primary, actions = [], testID,
}) {
  return (
    <View style={styles.hero} testID={testID}>
      {eyebrow || onOptions ? <View style={styles.eyebrowRow}>
        {eyebrow ? <DesignText role="eyebrow" muted style={styles.eyebrow}>{eyebrow}</DesignText> : <View />}
        {onOptions ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={optionsLabel}
            accessibilityHint={OPTIONS_HINT}
            hitSlop={pv.hit.slop(44)}
            onPress={onOptions}
            style={styles.more}
            testID="today-options"
          >
            <Icon name="more" role="control" color={pv.color.ink} />
          </Pressable>
        ) : null}
      </View> : null}
      {plainName
        ? <DesignText role="subject" style={styles.name}>{name}</DesignText>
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
          <TodayTextAction label={a.label} icon={a.icon ?? null} onPress={a.onPress} accessibilityLabel={a.accessibilityLabel} testID={a.testID} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm },
  eyebrow: { flexShrink: 1 },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -pv.space.md },
  name: { marginTop: pv.space.hair * 2 },
  sub: { marginTop: pv.space.xs },
  detail: { marginTop: pv.space.xs },
  primary: { marginTop: pv.space.lg },
  action: { marginTop: pv.space.sm, alignSelf: 'flex-start' },
});
