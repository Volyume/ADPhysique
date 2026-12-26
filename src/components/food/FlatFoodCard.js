/**
 * FlatFoodCard: the day's own food as one list in one card, the default diary (founder ruling 26 Dec 2026: flat diary by
 * default, grouping optional). The rows are the meal cards' rows (EntryRow), so a tap, a hold, a swipe and the figures
 * withheld from them are the same in both. No meal is named anywhere in it.
 */
import { StyleSheet, View } from 'react-native';
import Button from '../Button';
import Card from '../Card';
import Type from '../Type';
import FoodRows from './FoodRows';
import { mealInset } from './EntryRow';
import useAppStore from '../../store/useAppStore';
import useHideNumbers from '../../hooks/useHideNumbers';
import { energyUnitLabel } from '../../lib/format';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;

/** The unit of the list's one column of figures, over that column. Nothing is drawn while the figures are withheld. */
export function FlatFoodUnit({ figuresWithheld = false }) {
  const hidden = useHideNumbers();
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  if (figuresWithheld || hidden) return null;
  return (
    <Type
      role="detail"
      tone="muted"
      style={styles.unit}
      accessibilityLabel={`Energy in ${energyUnit === 'kj' ? 'kilojoules' : 'calories'}`}
      testID="flat-food-unit"
    >
      {energyUnitLabel(energyUnit)}
    </Type>
  );
}

/** `copyYesterday` ({ onPress, accessibilityLabel }): on an empty day whose day before has food, one quiet way to copy it. */
export default function FlatFoodCard({ entries, copyYesterday = null, ...rows }) {
  return (
    <Card padding="none" style={styles.card}>
      {entries.length === 0 ? (
        <View style={[styles.empty, mealInset()]}>
          <Type role="detail" tone="muted">Nothing logged yet.</Type>
          {copyYesterday ? (
            <Button variant="tertiary" size="sm" fullWidth={false} title="Copy yesterday" testID="diary-copy-yesterday" {...copyYesterday} />
          ) : null}
        </View>
      ) : <FoodRows rows={entries} {...rows} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  // The card clips the rows, so a swiped row and its Delete stay inside the rounded corners.
  card: { overflow: 'hidden' },
  empty: { minHeight: 56, paddingVertical: pv.space.sm, justifyContent: 'center' },
  // Set in by the card's own inset, so the unit stands over the figures it names.
  unit: { paddingRight: pv.space.lg },
});
