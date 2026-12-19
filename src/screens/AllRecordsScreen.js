/**
 * AllRecordsScreen: the all-time personal records list (LOC-855 piece 20c-4,
 * register F-237), on the LOC-960 Records design.
 *
 * One row per logged exercise, newest record first: the exercise, the record's
 * name in words ("Heaviest lift"), its figure and its date, with a chevron that
 * opens that exercise's Records tab (the full set of cards, rep records and
 * Manage records). A record is identified by its words and its date, never by a
 * colour. Every figure comes from `buildExerciseHistory` through
 * `buildAllRecordsList`, so the list, the logger's card, the PR check and the
 * Records tab cannot disagree; a records reset (Manage records) is honoured and
 * no logged set is read for anything else. Opened by tapping the Personal best card on Progress (owner/CEO ruling, LOC-1109);
 * no other entry row. Works with or without a workout running.
 */
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { SettingsPage } from '../components/SettingsPrimitives';
import Type from '../components/Type';
import Press from '../components/Press';
import Icon from '../components/Icon';
import { redesignTokens as pv } from '../styles/theme';
import { logError } from '../lib/errorLog';
import {
  getLoggedExerciseIds, getExerciseById, getRecordsResets,
} from '../lib/database';
import { loadExerciseRecordSources, recordSetsOf } from '../lib/exerciseRecordSources';
import { exerciseKindOf } from '../lib/exerciseDetailModel';
import { buildAllRecordsList } from '../lib/allRecords';
import { Panel, Hairline, Figure, useLargeText } from '../components/workout/exerciseDetail/parts';

export const NO_ALL_RECORDS_TEXT = 'No records yet';
export const NO_ALL_RECORDS_SUB = 'Log a set and your best lifts will be listed here, newest first.';

/**
 * Reads every logged exercise's sets and name (no cap: it is the all-time list); never throws (a failed exercise
 * is left out and logged). The sets come from the same loader as the Records tab, live workout included.
 */
async function loadEntries(userId, activeWorkoutId) {
  const [logged, resets] = await Promise.all([getLoggedExerciseIds(userId, null), getRecordsResets(userId)]);
  const entries = await Promise.all(logged.map(async (l) => {
    try {
      const [exercise, src] = await Promise.all([
        getExerciseById(l.exerciseId),
        loadExerciseRecordSources({ exerciseId: l.exerciseId, userId, activeWorkoutId, resets }),
      ]);
      return {
        exerciseId: l.exerciseId,
        name: exercise?.name ?? '',
        kind: exerciseKindOf(exercise),
        loadSemantics: exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total',
        sets: recordSetsOf({ priorSets: src.priorSets, todaySets: src.todaySets, activeWorkoutId }),
        floorMs: src.floorMs,
      };
    } catch (e) {
      logError('AllRecords.loadExercise', e, { exerciseId: l.exerciseId });
      return null;
    }
  }));
  return entries.filter((e) => e && e.name);
}

function RecordRow({ row, onOpen }) {
  const large = useLargeText();
  const { record } = row;
  return (
    <Press
      label={`${row.name}. ${record.label}, ${record.spoken}, ${record.dateLabel}. Opens the exercise's records`}
      onPress={() => onOpen(row)}
      style={{ minHeight: 64, paddingVertical: pv.space.sm, flexDirection: 'row', alignItems: 'center', gap: pv.space.sm }}
      testID={`volyume-all-records-row-${row.exerciseId}`}
    >
      <View style={{ flex: 1, flexDirection: large ? 'column' : 'row', alignItems: large ? 'flex-start' : 'center', justifyContent: 'space-between', gap: large ? pv.space.xs : pv.space.sm }}>
        <View style={{ flexShrink: 1 }}>
          <Type role="label">{row.name}</Type>
          <Type role="detailSmall" tone="muted" style={{ marginTop: 2 }}>{`${record.label} · ${record.dateLabel}`}</Type>
        </View>
        <Figure text={record.figure} role="valueSmall" />
      </View>
      <Icon name="chevron" role="inline" />
    </Press>
  );
}

export default function AllRecordsScreen() {
  const navigation = useNavigation();
  const { user, units, activeWorkout } = useAppStore(useShallow((s) => ({ user: s.user, units: s.units, activeWorkout: s.activeWorkout })));
  const userId = user?.id ?? null;
  const activeWorkoutId = activeWorkout?.id ?? null;
  const unit = units === 'lb' || units === 'lbs' ? 'lb' : 'kg';
  const [entries, setEntries] = useState(null);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await loadEntries(userId, activeWorkoutId);
        if (!cancelled) setEntries(loaded);
      } catch (e) {
        logError('AllRecords.load', e);
        if (!cancelled) setEntries((p) => p ?? []);
      }
    })();
    return () => { cancelled = true; };
  }, [userId, activeWorkoutId]));

  const rows = useMemo(() => (entries ? buildAllRecordsList({ entries, units: unit }) : null), [entries, unit]);

  const open = useCallback((row) => {
    navigation.navigate('WorkoutExerciseDetail', { exerciseId: row.exerciseId, exerciseName: row.name, tab: 'records' });
  }, [navigation]);

  return (
    <SettingsPage title="Personal records">
      {rows === null ? (
        <Type role="detail" tone="muted">Loading</Type>
      ) : rows.length === 0 ? (
        <Panel testID="volyume-all-records-empty">
          <Type role="labelStrong">{NO_ALL_RECORDS_TEXT}</Type>
          <Type role="detail" style={{ marginTop: 2 }}>{NO_ALL_RECORDS_SUB}</Type>
        </Panel>
      ) : (
        // Design pass round 2 (2026-12-19): the rows are one panel (the kit panel, 16 in), parted by its hairline;
        // they sat bare on the page.
        <Panel testID="volyume-all-records-list" style={{ paddingVertical: pv.space.xs }}>
          {rows.map((row, i) => (
            <View key={row.exerciseId}>
              {i > 0 ? <Hairline inPanel /> : null}
              <RecordRow row={row} onOpen={open} />
            </View>
          ))}
        </Panel>
      )}
    </SettingsPage>
  );
}
