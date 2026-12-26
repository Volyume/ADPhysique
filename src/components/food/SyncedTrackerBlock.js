/**
 * SyncedTrackerBlock: one tracker's food for the day, a card of its own above
 * the meals, drawn as a meal is. The header is the tracker's name, the day's synced energy and macros,
 * and where they came from. Several groups get a plain row each beneath it, and
 * those rows are what opens; one group is the header itself, its name (if the
 * tracker gave one) leading the macros line. A row stands for
 * one diary entry, so tap, hold, swipe and selection act on that entry only.
 * Under `figuresWithheld` (F-257) no calorie or macro figure is drawn or said.
 */
import { Fragment } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { format } from 'date-fns';
import Card from '../Card';
import Press from '../Press';
import Type from '../Type';
import { MealRule, SelectionBox, SwipeToDelete, mealInset } from './EntryRow';
import useTheme from '../../hooks/useTheme';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import useAppStore from '../../store/useAppStore';
import * as haptics from '../../lib/haptics';
import { formatEnergy, formatNumber, energyUnitLabel, toEnergy } from '../../lib/format';
import { plural } from '../../lib/displayFormat';
import { localDayKey } from '../../lib/dayKey';
import { syncedGroupName } from '../../lib/food/trackerSync/sources';
import { redesignTokens } from '../../styles/theme';
import useHideNumbers from '../../hooks/useHideNumbers';

const pv = redesignTokens;

// The health store this phone reads.
export const healthStoreName = (os) => (os === 'android' ? 'Health Connect' : 'Apple Health');

// The time is said only when the tracker was last read today, the day it is drawn on.
function readTime(syncedAt) {
  if (!Number.isFinite(syncedAt) || localDayKey(syncedAt) !== localDayKey(Date.now())) return null;
  return format(new Date(syncedAt), 'HH:mm');
}

function spokenKcal(kcal, unit) {
  const word = unit === 'kj' ? 'kilojoule' : 'kilocalorie';
  return `${formatEnergy(kcal, unit)} ${toEnergy(kcal, unit) === 1 ? word : `${word}s`}`;
}

export default function SyncedTrackerBlock({
  block, syncedAt = null, onOpen, onDelete,
  selectionMode = false, selectedIds, onLongPressEntry, onToggleSelect,
  figuresWithheld: withheld = false, thisPhoneSyncs = false,
}) {
  const hidden = useHideNumbers();
  const figuresWithheld = withheld || hidden;
  const t = useTheme();
  const stacked = useStackAtLargeText();
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const single = block.entries.length === 1;
  // Which health store is only known on the phone that syncs; another phone may be the other kind.
  const source = thisPhoneSyncs ? healthStoreName(Platform.OS) : null;
  const time = thisPhoneSyncs ? readTime(syncedAt) : null;

  const macros = [[block.proteinG, 'protein', 'P'], [block.carbsG, 'carbs', 'C'], [block.fatG, 'fat', 'F']]
    .filter(([grams]) => grams != null)
    .map(([grams, name, letter]) => ({ grams: Math.round(grams), name, letter }));
  // One group has no row of its own below, so its name leads the macros line.
  const groupName = single ? syncedGroupName(block.entries[0]) : null;
  const macroText = macros.map((m) => `${m.letter}\u00a0${formatNumber(m.grams)}\u00a0g`).join(' \u00b7 ') || 'Calories only';
  const macroLine = figuresWithheld ? null : [groupName, macroText].filter(Boolean).join(' \u00b7 ');
  // With neither a store name nor a time there is nothing to add to the figures, so there is no third line.
  const sourceLine = source || time
    ? [source ? `Synced from ${source}` : 'Synced', time].filter(Boolean).join(' \u00b7 ')
    : null;
  const spokenMacros = macros.map((m) => `${formatNumber(m.grams)} ${plural(m.grams, 'gram')} ${m.name}`).join(', ');
  const spoken = [
    block.label,
    ...(groupName && !figuresWithheld ? [groupName] : []),
    ...(figuresWithheld ? [] : [spokenKcal(block.kcal, energyUnit), spokenMacros || 'calories only']),
    `synced${source ? ` from ${source}` : ''}${time ? ` at ${time}` : ''}`,
  ].join(', ');

  // The header's total carries the unit; a row under it is the number alone, as a meal's food is.
  const figure = (kcal, role, unit = false) => (figuresWithheld ? null : (
    <Type role={role} style={styles.figure}>{unit ? `${formatEnergy(kcal, energyUnit)} ${energyUnitLabel(energyUnit)}` : formatEnergy(kcal, energyUnit)}</Type>
  ));
  // A row that stands for one entry carries that entry's tap, hold, swipe and tick.
  const entryRow = (entry, label, children) => {
    const selected = !!selectedIds?.has(entry.id);
    return (
      <SwipeToDelete key={entry.id} entry={entry} onDelete={onDelete} enabled={!selectionMode}>
        {(remove) => (
          <Press
            style={[styles.row, mealInset(), { backgroundColor: selected ? t.colors.surface2 : t.colors.surface }]}
            onPress={() => { haptics.selection(); (selectionMode ? onToggleSelect : onOpen)?.(entry); }}
            onLongPress={() => onLongPressEntry?.(entry)}
            delayLongPress={300}
            label={selectionMode
              ? `${label}. ${selected ? 'Selected' : 'Not selected'}. Tap to toggle.`
              : `${label}. ${entry._synced ? 'Tap for details.' : 'Tap to edit.'}`}
            accessibilityHint={selectionMode ? undefined : 'Press and hold to select several foods.'}
            accessibilityActions={[{ name: 'delete', label: 'Delete food' }]}
            onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'delete') remove(); }}
          >
            {selectionMode ? <SelectionBox selected={selected} /> : null}
            <View style={styles.main}>{children}</View>
          </Press>
        )}
      </SwipeToDelete>
    );
  };

  const headerBody = (
    <>
      <View style={[styles.line, stacked && styles.lineStacked]}>
        <Type role="value" style={styles.name}>{block.label}</Type>
        {figure(block.kcal, 'value', true)}
      </View>
      {macroLine ? <Type role="detail" tone="muted" style={styles.detail}>{macroLine}</Type> : null}
      {sourceLine ? <Type role="detail" tone="muted" style={styles.detail}>{sourceLine}</Type> : null}
    </>
  );

  return (
    <Card padding="none" style={styles.block}>
      {single ? entryRow(block.entries[0], spoken, headerBody) : (
        <>
          <View style={[styles.row, mealInset()]} accessible accessibilityRole="header" accessibilityLabel={`${spoken}.`}>
            <View style={styles.main}>{headerBody}</View>
          </View>
          {block.entries.map((entry) => {
            const name = syncedGroupName(entry) ?? `Logged in ${block.label}`;
            const said = figuresWithheld ? name : `${name}, ${spokenKcal(entry.kcal ?? 0, energyUnit)}`;
            return (
              <Fragment key={entry.id}>
                <MealRule />
                {entryRow(entry, said, (
                  <View style={[styles.line, stacked && styles.lineStacked]}>
                    <Type role="labelStrong" style={styles.name}>{name}</Type>
                    {figure(entry.kcal ?? 0, 'valueSmall')}
                  </View>
                ))}
              </Fragment>
            );
          })}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  // The card clips the rows, so a swiped row and its Delete stay inside the rounded corners.
  block: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: pv.space.sm, minHeight: 56 },
  main: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: pv.space.md },
  lineStacked: { flexDirection: 'column', alignItems: 'flex-start', rowGap: pv.space.hair },
  name: { flexShrink: 1 },
  figure: { flexShrink: 0, textAlign: 'right', fontVariant: ['tabular-nums'] },
  detail: { marginTop: pv.space.xxs, fontVariant: ['tabular-nums'] },
});
