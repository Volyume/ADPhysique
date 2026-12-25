/**
 * SyncedTrackerBlock: one tracker's food for the day, at the top of the Meals
 * card. The header is the tracker's name, the day's synced energy and macros,
 * and where they came from. Several groups get a plain row each beneath it, and
 * those rows are what opens; one group is the header itself, its name (if the
 * tracker gave one) leading the macros line. A row stands for
 * one diary entry, so tap, hold, swipe and selection act on that entry only.
 * Under `figuresWithheld` (F-257) no calorie or macro figure is drawn or said.
 */
import { Platform, StyleSheet, View } from 'react-native';
import { format } from 'date-fns';
import Press from '../Press';
import Type from '../Type';
import { RowChevron, SelectionBox, SwipeToDelete } from './EntryRow';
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
  block, first = false, ruledBelow = false, syncedAt = null, onOpen, onDelete,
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

  const macros = [[block.proteinG, 'protein'], [block.carbsG, 'carbs'], [block.fatG, 'fat']]
    .filter(([grams]) => grams != null)
    .map(([grams, name]) => ({ grams: Math.round(grams), name }));
  // One group has no row of its own below, so its name leads the macros line.
  const groupName = single ? syncedGroupName(block.entries[0]) : null;
  const macroText = macros.map((m) => `${formatNumber(m.grams)} g\u00a0${m.name}`).join(' \u00b7 ') || 'Calories only';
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

  const figure = (kcal) => (figuresWithheld ? null : (
    <Type role="detail" tone="muted" style={styles.figure}>{`${formatEnergy(kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}</Type>
  ));
  // A row that stands for one entry carries that entry's tap, hold, swipe and tick.
  const entryRow = (entry, label, children) => {
    const selected = !!selectedIds?.has(entry.id);
    return (
      <SwipeToDelete key={entry.id} entry={entry} onDelete={onDelete} enabled={!selectionMode}>
        {(remove) => (
          <Press
            style={[styles.row, { backgroundColor: selected ? t.colors.surface2 : t.colors.surface }]}
            onPress={() => { haptics.selection(); (selectionMode ? onToggleSelect : onOpen)?.(entry); }}
            onLongPress={() => onLongPressEntry?.(entry)}
            delayLongPress={300}
            label={selectionMode
              ? `${label}. ${selected ? 'Selected' : 'Not selected'}. Tap to toggle.`
              : `${label}. ${entry._synced ? 'Tap for details.' : 'Tap to edit.'}`}
            accessibilityHint={selectionMode ? undefined : 'Press and hold to select several entries.'}
            accessibilityActions={[{ name: 'delete', label: 'Delete entry' }]}
            onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'delete') remove(); }}
          >
            {selectionMode ? <SelectionBox selected={selected} /> : null}
            <View style={styles.main}>{children}</View>
            {!selectionMode ? <RowChevron /> : null}
          </Press>
        )}
      </SwipeToDelete>
    );
  };

  const headerBody = (
    <>
      <View style={[styles.line, stacked && styles.lineStacked]}>
        <Type role="label" style={styles.name}>{block.label}</Type>
        {figure(block.kcal)}
      </View>
      {macroLine ? <Type role="detail" tone="muted" style={styles.detail}>{macroLine}</Type> : null}
      {sourceLine ? <Type role="detail" tone="muted" style={styles.detail}>{sourceLine}</Type> : null}
    </>
  );

  return (
    <View style={[styles.block, !first && styles.ruleAbove, ruledBelow && styles.ruleBelow]}>
      {single ? entryRow(block.entries[0], spoken, headerBody) : (
        <>
          <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel={`${spoken}.`}>
            <View style={styles.main}>{headerBody}</View>
          </View>
          {block.entries.map((entry) => {
            const name = syncedGroupName(entry) ?? `Logged in ${block.label}`;
            const said = figuresWithheld ? name : `${name}, ${spokenKcal(entry.kcal ?? 0, energyUnit)}`;
            return entryRow(entry, said, (
              <View style={[styles.line, stacked && styles.lineStacked]}>
                <Type role="body" style={styles.name}>{name}</Type>
                {figure(entry.kcal ?? 0)}
              </View>
            ));
          })}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingVertical: pv.space.xs },
  ruleAbove: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: pv.color.lineInPanel },
  ruleBelow: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: pv.color.lineInPanel },
  // With the block's own xs: 18, where an empty Meal row's name stands below its rule (xs, then a 20 line centred in 48).
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: pv.space.md + pv.space.xxs, minHeight: pv.hit.min },
  main: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: pv.space.md },
  lineStacked: { flexDirection: 'column', alignItems: 'flex-start', rowGap: pv.space.hair },
  name: { flexShrink: 1 },
  figure: { flexShrink: 0, fontVariant: ['tabular-nums'] },
  detail: { marginTop: pv.space.xs / 2, fontVariant: ['tabular-nums'] },
});
