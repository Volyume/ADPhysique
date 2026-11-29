/**
 * NutritionSummary and MealRow. Presentational only: the screen passes
 * already-formatted text from the app's own nutrition code, so the kit never
 * computes a target, a floor or a remaining figure (ED-safety stays where it
 * is today).
 *
 * Two forms of one panel:
 *  - full (empty day, or opened by tap): the approved panel, ring, hero
 *    number, three labelled macro bars (S5 start state when nothing logged);
 *  - compact (S4, once anything is logged): ring, remaining kcal, and the
 *    remaining protein, carbs and fat as NUMBERS, each with a label and a thin
 *    bar. Owner requirement 1: the numbers stay visible on a full diary.
 * At large text (font scale 1.3 and over) the three macro cells stack as rows
 * so nothing collides (S2).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import pv from './tokens';
import T from './Type';
import { MacroBar, Ring } from './Indicators';
import { TextAction } from './Buttons';
import Icon from './Icon';

/**
 * @typedef {{ key: string, label: string, figures: string, remaining: string, value: number, max: number }} Macro
 * @param {{ mode?: 'auto'|'full'|'compact', loggedAnything: boolean, ringValue: number, ringMax: number,
 *   hero: string, heroLabel: string, sub: string, emptyNote?: string, macros: Macro[] }} props
 */
export function NutritionSummary({ loggedAnything, ringValue, ringMax, hero, heroLabel, sub, emptyNote, macros, mode = 'auto' }) {
  const [open, setOpen] = useState(false);
  const { fontScale } = useWindowDimensions();
  const compact = mode === 'compact' || (mode === 'auto' && loggedAnything && !open);
  const stacked = fontScale >= 1.3;

  if (!compact) {
    return (
      <View style={styles.panel} testID="nutrition-summary-full">
        <View style={styles.fullTop}>
          <Ring value={ringValue} max={ringMax} size={70} startTick={!loggedAnything} />
          <View style={styles.fullCopy}>
            <T role="big">{hero}</T>
            <T role="label" style={styles.tight}>{heroLabel}</T>
            <T role="detail" tone="muted" style={styles.tight}>{loggedAnything ? sub : (emptyNote || sub)}</T>
          </View>
        </View>
        <View style={styles.fullRule}>
          {macros.map((m) => <MacroBar key={m.key} label={m.label} figures={m.figures} value={m.value} max={m.max} />)}
        </View>
        {loggedAnything && mode === 'auto' ? (
          <View style={styles.collapseRow}><TextAction label="Show less" icon={null} onPress={() => setOpen(false)} /></View>
        ) : null}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Daily nutrition. ${hero} ${heroLabel}. ${macros.map((m) => `${m.label} ${m.remaining}`).join('. ')}`}
      accessibilityHint="Opens the full summary"
      accessibilityState={{ expanded: false }}
      onPress={() => setOpen(true)}
      style={styles.compact}
      testID="nutrition-summary-compact"
    >
      <View style={styles.compactTop}>
        <Ring value={ringValue} max={ringMax} size={32} />
        <View style={styles.compactHero}>
          <T role="bigCompact">{hero}</T>
          <T role="label" tone="muted" style={styles.heroLabelInline}>{heroLabel}</T>
        </View>
        <Icon name="chevron" size={17} color={pv.color.muted} />
      </View>
      {stacked ? (
        <View>{macros.map((m) => <MacroBar key={m.key} label={m.label} figures={m.remaining} value={m.value} max={m.max} />)}</View>
      ) : (
        <View style={styles.cells}>
          {macros.map((m) => (
            <View key={m.key} style={styles.cell} accessible accessibilityLabel={`${m.label}, ${m.remaining}`}>
              <T role="detail" tone="muted">{m.label}</T>
              <T role="valueSmall" style={styles.cellValue}>{m.remaining}</T>
              <View style={styles.track}><View style={[styles.fill, { width: `${m.max > 0 ? Math.min(100, Math.max(0, (m.value / m.max) * 100)) : 0}%` }]} /></View>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}

/**
 * A meal: name, its kcal, an action, and its food items beneath. The row
 * wraps the action under the name when there is no room (S2).
 * @param {{ title: string, detail: string, actionLabel: string, onAction?: () => void, items?: { name: string, detail: string }[], first?: boolean }} props
 */
export function MealRow({ title, detail, actionLabel, onAction, items = [], first }) {
  const { fontScale } = useWindowDimensions();
  // S2, S10: at large text the figures drop under the food name, so the full name keeps the row width.
  const stacked = fontScale >= 1.3;
  return (
    <View style={[styles.meal, !first && styles.mealRule]}>
      <View style={styles.mealHead}>
        <View style={styles.mealCopy}>
          <T role="label">{title}</T>
          <T role="detail" tone="muted" style={styles.tight}>{detail}</T>
        </View>
        <TextAction label={actionLabel} onPress={onAction} accessibilityLabel={`${actionLabel}, ${title}`} />
      </View>
      {items.map((it, i) => (
        <View key={`${it.name}-${i}`} style={[styles.item, stacked && styles.itemStacked]}>
          <T role="body" numberOfLines={stacked ? undefined : 2} style={styles.itemName}>{it.name}</T>
          <T role="detail" tone="muted" style={[styles.itemDetail, stacked && styles.itemDetailStacked]}>{it.detail}</T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 12 },
  fullTop: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 13 },
  fullCopy: { flex: 1, minWidth: 0 },
  fullRule: { borderTopWidth: 1, borderTopColor: pv.color.lineInPanel, paddingTop: 2 },
  collapseRow: { alignItems: 'flex-start', marginTop: 4 },
  tight: { marginTop: 2 },
  compact: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, paddingHorizontal: 14, paddingVertical: 12, minHeight: 72 },
  compactTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  compactHero: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6, minWidth: 0 },
  heroLabelInline: { flexShrink: 1 },
  cells: { flexDirection: 'row', gap: 12, marginTop: 10 },
  cell: { flex: 1, minWidth: 0 },
  cellValue: { marginTop: 1 },
  track: { height: 4, backgroundColor: pv.color.track, borderRadius: 2, overflow: 'hidden', marginTop: 5 },
  fill: { height: '100%', backgroundColor: pv.color.amber },
  meal: { paddingVertical: 4 },
  mealRule: { borderTopWidth: 1, borderTopColor: pv.color.line },
  mealHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, minHeight: 54 },
  mealCopy: { flexShrink: 1, paddingVertical: 6 },
  item: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingBottom: 8 },
  itemStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  itemName: { flex: 1, minWidth: 0 },
  itemDetail: { flexShrink: 0, fontVariant: ['tabular-nums'] },
  itemDetailStacked: { flexShrink: 1 },
});
