/**
 * PlannedMealsLine: the Diary's ONE planned-meals line (D231, app layout
 * rework, batch 3): the count, "Mark all eaten" and "Clear". It sits at the
 * top of the meals and replaces the banner that used to sit at the foot of the
 * page and the two one-time hint captions that taught it. "1 planned meal"
 * for one. The count is of planned MEALS (slots), not foods; the caller counts.
 *
 * The caller owns every action and every gate: it passes `canMarkEaten` false
 * on a future day (nothing there can have been eaten yet, so "Mark all
 * eaten" is not offered, as before), and does not render the line at all
 * while selecting or when nothing is planned. Both actions are the kit's compact outlined button (48 dp to touch). "Mark all eaten" carries
 * its own words as its spoken name, with a hint saying what it does.
 */
import { View, StyleSheet } from 'react-native';
import Button from '../Button';
import Text from '../Text';
import { spacing } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { plural } from '../../lib/displayFormat';

// "3 planned meals" / "1 planned meal"
export function plannedMealsText(count) {
  const n = Number(count) || 0;
  return `${n} planned ${plural(n, 'meal')}`;
}

export default function PlannedMealsLine({ count, canMarkEaten = true, onMarkAllEaten, onClear }) {
  const t = useTheme();
  if (!(count > 0)) return null;
  return (
    <View style={styles.row}>
      <Text style={[t.type.bodySm, { color: t.colors.textSecondary }, styles.text]}>{plannedMealsText(count)}</Text>
      {canMarkEaten ? (
        <Button
          variant="secondary"
          size="sm"
          fullWidth={false}
          title="Mark all eaten"
          onPress={onMarkAllEaten}
          accessibilityLabel="Mark all eaten"
          accessibilityHint="Marks every planned meal on this day as eaten."
        />
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        fullWidth={false}
        title="Clear"
        onPress={onClear}
        accessibilityLabel="Clear the planned meals"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // The line is the count and two compact buttons; it wraps at a large text size and each button keeps its own 48 dp touch area.
  row: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    columnGap: spacing.sm, rowGap: spacing.xs,
  },
  text: { flexShrink: 1 },
});
