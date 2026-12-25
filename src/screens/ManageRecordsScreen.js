/**
 * ManageRecordsScreen: reset, review and undo the personal-record markers
 * (LOC-960 piece 2, plan D11, the owner's design pages 05 and 06).
 *
 * Two entries, one screen:
 *  - "Manage records" at the foot of an exercise's Records tab passes
 *    `exerciseId`: the actions act on that exercise only;
 *  - Settings > Workout > "Manage all records" passes nothing: the actions act
 *    on every exercise.
 *
 * Three separate, clearly named actions, each with its own sentence:
 *  - Reset: records count only from now (behind a confirm that says history is
 *    kept and the reset can be undone);
 *  - View earlier records: a read-only look at the figures from before the
 *    reset (it changes nothing);
 *  - Undo reset: clears the marker, so earlier sets count again. Undoing the
 *    all-exercises marker never clears a later single-exercise marker, and the
 *    reverse.
 *
 * A reset only writes a marker (recordsResets.js, on the profile); no logged
 * set is ever deleted or edited. The effective floor for an exercise is the
 * later of the two markers (recordsFloor), shown here as "Records ... start
 * from <date>".
 */
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { SettingsPage } from '../components/SettingsPrimitives';
import Type from '../components/Type';
import { Skeleton } from '../components/Skeleton';
import Button from '../components/Button';
import Press from '../components/Press';
import Icon from '../components/Icon';
import ExerciseThumb from '../components/ExerciseThumb';
import { appAlert } from '../components/AppAlert';
import { redesignTokens as pv, spacing } from '../styles/theme';
import { logError } from '../lib/errorLog';
import {
  getRecordsResets, saveRecordsResets, exerciseIdsFor, getLoggedExerciseIds, getExerciseLookup,
} from '../lib/database';
import {
  EMPTY_RECORDS_RESETS, recordsFloor, withExerciseReset, withoutExerciseReset, withAllReset, withoutAllReset,
} from '../lib/recordsResets';
import { Panel, Hairline } from '../components/workout/exerciseDetail/parts';
import { formatDate } from '../lib/displayFormat';

export function resetDateLabel(ms) {
  // The month is spelled by the shared producer (one spelling on every device, LOC-867).
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '' : formatDate(d, 'short-year');
}

// Design pass round 3 (2026-12-19): the three actions are rows of ONE panel, split by its in-panel hairlines (they were
// bare blocks on the page with page rules between them). The panel's 16 dp inset is the first and last row's edge.
function Action({ title, text, button, onPress, disabled, testID, first = false, last = false, variant = 'secondary', disabledReason }) {
  return (
    <View style={{ paddingTop: first ? 0 : pv.space.lg, paddingBottom: last ? 0 : pv.space.lg }}>
      <Type role="labelStrong">{title}</Type>
      <Type role="sub" tone="muted" style={{ marginTop: 2 }}>{text}</Type>
      {/* Design round 5 (V5-019, 2026-12-20): an action with nothing to act on is not drawn as a disabled outline button (it read at
          a fraction of its contrast); the panel says why in one muted line and the button appears when there is something to do. */}
      {disabled ? (
        disabledReason ? <Type role="detail" tone="muted" style={{ marginTop: pv.space.sm }} testID={testID ? `${testID}-reason` : undefined}>{disabledReason}</Type> : null
      ) : (
        <View style={{ marginTop: pv.space.sm }}>
          <Button variant={variant} size="md" title={button} fullWidth onPress={onPress} testID={testID} />
        </View>
      )}
    </View>
  );
}

export default function ManageRecordsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const exerciseId = route.params?.exerciseId ?? null;
  const exerciseName = route.params?.exerciseName ?? null;
  const all = !exerciseId;
  const { user } = useAppStore(useShallow((s) => ({ user: s.user })));
  const userId = user?.id ?? null;

  const [resets, setResets] = useState(EMPTY_RECORDS_RESETS);
  const [loaded, setLoaded] = useState(false);
  const [exercises, setExercises] = useState(null);

  const load = useCallback(async () => {
    try {
      setResets(await getRecordsResets(userId));
    } catch (e) {
      logError('ManageRecords.load', e, { exerciseId });
    } finally {
      setLoaded(true);
    }
  }, [userId, exerciseId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const ids = exerciseId ? exerciseIdsFor(exerciseId) : [];
  const ownMarker = exerciseId ? (resets.byExercise[exerciseId] ?? null) : null;
  const floor = exerciseId ? recordsFloor(resets, ids) : (resets.all ?? 0);
  const hasMarker = all ? resets.all != null : ownMarker != null;
  // A single exercise can be under the all-exercises marker only: its own undo has nothing to clear.
  const underAllOnly = !all && ownMarker == null && resets.all != null;

  async function write(next) {
    try {
      const saved = await saveRecordsResets(next, userId);
      setResets(saved);
      return true;
    } catch (e) {
      logError('ManageRecords.save', e, { exerciseId });
      appAlert('That did not save', 'Your records are unchanged. Please try again.', [{ text: 'OK' }]);
      return false;
    }
  }

  function confirmReset() {
    // Until the saved resets are read, a write would be built on an empty set and drop the others.
    if (!loaded) return;
    appAlert(
      all ? 'Reset records for every exercise?' : 'Reset records for this exercise?',
      all
        ? 'Records will start again from now in every exercise. Your workout history, graphs and sets are kept, and you can undo this at any time.'
        : 'Records will start again from now. Your workout history, graphs and sets are kept, and you can undo this at any time.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: all ? 'Reset all records' : 'Reset records',
          style: 'destructive',
          onPress: () => { write(all ? withAllReset(resets, Date.now()) : withExerciseReset(resets, exerciseId, Date.now())); },
        },
      ],
    );
  }
  function undo() {
    if (!loaded) return;
    write(all ? withoutAllReset(resets) : withoutExerciseReset(resets, exerciseId));
  }
  function viewEarlier() {
    if (all) {
      // Records are read exercise by exercise: list the exercises that have sets.
      (async () => {
        try {
          const [rows, lookup] = await Promise.all([getLoggedExerciseIds(userId), getExerciseLookup()]);
          setExercises(rows.map((r) => ({
            id: r.exerciseId,
            name: lookup.nameFor({ exerciseId: r.exerciseId }),
            exercise: lookup.get?.(r.exerciseId) ?? null,
          })));
        } catch (e) {
          logError('ManageRecords.listExercises', e);
          setExercises([]);
        }
      })();
      return;
    }
    navigation.navigate({ name: 'WorkoutExerciseDetail', params: { exerciseId, exerciseName, tab: 'records', viewBefore: true }, merge: true });
  }

  const baseline = all
    ? (resets.all != null ? `Records for every exercise start from ${resetDateLabel(resets.all)}` : 'Records count all your logged sets')
    : (floor > 0 ? `Records for this exercise start from ${resetDateLabel(floor)}` : 'Records count all your logged sets');

  useEffect(() => { if (!all) setExercises(null); }, [all]);

  return (
    <SettingsPage title="Manage records">
      {!all && exerciseName ? <Type role="eyebrow" tone="muted" style={{ marginBottom: pv.space.sm }}>{exerciseName}</Type> : null}
      <Panel testID="volyume-manage-baseline">
        {loaded ? <Type role="labelStrong">{baseline}</Type> : (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
            <Skeleton width="72%" height={18} />
          </View>
        )}
        <Type role="detail" style={{ marginTop: 2 }}>Your workout history is never deleted by a reset.</Type>
        {underAllOnly ? (
          <Type role="detail" tone="muted" style={{ marginTop: pv.space.xs }}>
            This comes from the reset for every exercise. Undo it in Settings, Workout, Manage all records.
          </Type>
        ) : null}
      </Panel>

      {/* SettingsPage already spaces its children by space.sm, so the panel adds the rest of the 24 section gap. */}
      <Panel style={{ marginTop: pv.space.sectionGap - spacing.sm }} testID="volyume-manage-actions">
        <Action
          first
          title="View records from before the reset"
          text={all
            ? 'A read-only look at earlier records, exercise by exercise. Nothing changes.'
            : 'A read-only look at your earlier records. Nothing changes.'}
          button="View earlier records"
          onPress={viewEarlier}
          disabled={!all && floor <= 0}
          disabledReason={loaded ? 'Nothing has been reset yet, so there are no earlier records to view.' : undefined}
          testID="volyume-manage-view-before"
        />
        {all && exercises ? (
          <View testID="volyume-manage-exercises" style={{ paddingBottom: pv.space.sm }}>
            {exercises.length === 0 ? (
              <Type role="detail" tone="muted">No logged exercises yet.</Type>
            ) : exercises.map((e) => (
              <Press
                key={e.id}
                label={`${e.name}. See earlier records`}
                onPress={() => navigation.navigate('WorkoutExerciseDetail', { exerciseId: e.id, exerciseName: e.name, tab: 'records', viewBefore: true })}
                style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm }}
                testID={`volyume-manage-exercise-${e.id}`}
              >
                <ExerciseThumb exercise={e.exercise} size="small" />
                <Type role="label" style={{ flex: 1 }}>{e.name}</Type>
                <Icon name="chevron" role="inline" />
              </Press>
            ))}
          </View>
        ) : null}
        <Hairline inPanel />
        <Action
          title={all ? 'Undo reset for every exercise' : 'Undo reset'}
          text={all
            ? 'Count earlier sets towards records again. A later reset of one exercise stays.'
            : 'Count your earlier sets towards records again.'}
          button="Undo reset"
          onPress={undo}
          disabled={!hasMarker}
          disabledReason={loaded ? 'There is no reset to undo.' : undefined}
          testID="volyume-manage-undo"
          last
        />
      </Panel>

      {/* Design round 2 (2026-12-19, V-037/R3): resetting is the one action that removes something, so it sits last, apart, in the destructive style. */}
      <Panel style={{ marginTop: pv.space.sectionGap - spacing.sm }}>
        <Action
          title={all ? 'Reset records for every exercise' : 'Reset records for this exercise'}
          text={all
            ? 'Records start again from today in all exercises. An exercise you reset on its own keeps its own date.'
            : 'Records start again from today. Your history, graphs and sets stay as they are.'}
          button={all ? 'Reset all records' : 'Reset records'}
          onPress={confirmReset}
          testID="volyume-manage-reset"
          variant="destructiveOutline"
          first
          last
        />
      </Panel>
    </SettingsPage>
  );
}
