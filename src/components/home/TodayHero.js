/**
 * TodayHero: the redesigned Today's main card (LOC-742 Step 4). Kept apart from
 * TodayDesign.js because it draws with the shared Button and ClampedName, which
 * the lighter row parts there (used by the Today line, the weigh-in panel and
 * the offers) do not need to load.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from '../Button';
import ClampedName from '../ClampedName';
import { redesignTokens } from '../../styles/theme';
import { DesignText, TodayTextAction } from './TodayDesign';

const pv = redesignTokens;

/**
 * The main card: the muted eyebrow with the workout-options control at its
 * right, the workout name (clamped, with the look-alike rule, S10), one muted
 * line, anything the screen puts between (the block line, the coach's line),
 * the ONE primary button and quiet text actions under it. The options control
 * is an icon button, so Start workout stays the only dark button on Today.
 *
 * @param {{ eyebrow: string, onOptions?: (() => void)|null, optionsLabel?: string,
 *   name: string, siblings?: string[], plainName?: boolean, sub?: string|null,
 *   children?: any, primary?: { title: string, icon?: string, onPress: Function,
 *   disabled?: boolean, accessibilityLabel?: string, testID?: string }|null,
 *   actions?: { label: string, icon?: string|null, onPress: Function, accessibilityLabel?: string, testID?: string }[],
 *   testID?: string }} props
 */
export default function TodayHero({
  eyebrow, onOptions, optionsLabel = 'Workout options', name, siblings, plainName, sub, children, primary, actions = [], testID,
}) {
  return (
    <View style={styles.hero} testID={testID}>
      <View style={styles.eyebrowRow}>
        <DesignText role="eyebrow" muted style={styles.eyebrow}>{eyebrow}</DesignText>
        {onOptions ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={optionsLabel}
            hitSlop={pv.hit.slop(44)}
            onPress={onOptions}
            style={styles.more}
            testID="today-options"
          >
            <Ionicons name="ellipsis-horizontal" size={22} color={pv.color.ink} />
          </Pressable>
        ) : null}
      </View>
      {plainName
        ? <DesignText role="subject" style={styles.name}>{name}</DesignText>
        : <View style={styles.name}><ClampedName name={name} siblings={siblings} role="subject" lines={2} /></View>}
      {sub ? <DesignText role="sub" muted style={styles.sub}>{sub}</DesignText> : null}
      {children}
      {primary ? (
        <View style={styles.primary}>
          <Button
            title={primary.title}
            icon={primary.icon}
            onPress={primary.onPress}
            disabled={primary.disabled}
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
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { flexShrink: 1 },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  name: { marginTop: 2 },
  sub: { marginTop: 3 },
  primary: { marginTop: 14 },
  action: { marginTop: 6, alignSelf: 'flex-start' },
});
