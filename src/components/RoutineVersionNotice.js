// The way back after a finished workout updated a routine. Two placements of
// one notice, both reading the routine's stored previous version
// (src/lib/routineVersionSnapshot.js) and rendering nothing without one:
//   plan   RoutineDetailScreen: "Updated after your workout on 16 Dec", the
//          list of changes on tap, "Restore previous version" and
//          "Keep this version" (which discards the saved version).
//   start  where the routine is started: one quiet line, "This is the version
//          you updated last time.", with "Restore previous version", only
//          until that routine has been started once since the update.
// Restore asks once. Neither placement blocks or delays starting a workout,
// and restoring never touches completed workouts.
import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Card from './Card';
import Press from './Press';
import Icon from './Icon';
import Type from './Type';
import Button, { SecondaryButton } from './Button';
import { appAlert } from './AppAlert';
import { useToast } from './Toast';
import { spacing, redesignTokens } from '../styles/theme';
import { loadCurrentSnapshot, clearSnapshot, noticeState, updatedOnLabel } from '../lib/routineVersionSnapshot';
import { restorePreviousVersion } from '../lib/routineStructureSave';
import { logError } from '../lib/errorLog';

/**
 * @param {{ userId: ?string, routineId: ?string, variant: 'plan'|'start', routineName?: string,
 *   refreshKey?: *, onChanged?: () => void }} props
 */
export default function RoutineVersionNotice({ userId, routineId, variant, routineName = '', refreshKey = 0, onChanged }) {
  const toast = useToast();
  const [snapshot, setSnapshot] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    // A version whose plan has since changed is cleared quietly, never offered.
    setSnapshot(await loadCurrentSnapshot(userId, routineId));
  }, [userId, routineId]);
  useEffect(() => { load(); }, [load, refreshKey]);

  const state = noticeState(snapshot);
  if (!(variant === 'plan' ? state.plan : state.startLine)) return null;
  const when = updatedOnLabel(snapshot);
  const partial = Array.isArray(snapshot.partialRestore) ? snapshot.partialRestore : [];

  function askRestore() {
    appAlert(
      'Restore the previous version?',
      `${routineName || 'This workout'} goes back to how it was before that workout${when ? ` on ${when}` : ''}. Anything changed in it since is undone too. Your completed workouts are not affected.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', onPress: restore },
      ],
    );
  }

  async function restore() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await restorePreviousVersion({ userId, routineId });
      if (res.restored) toast.show('Previous version restored.');
      else if (res.partial) {
        toast.show(`Previous version only partly restored. Not restored: ${res.notRestored.join(', ')}. The saved version is kept, so you can try again.`, { variant: 'warning', duration: 8000 });
      } else toast.show('There was no previous version to restore.');
    } catch (e) {
      logError('RoutineVersionNotice.restore', e, { routineId });
      toast.show('Could not restore the previous version just now. Please try again.', { variant: 'warning' });
    }
    setBusy(false);
    await load();
    onChanged?.();
  }

  async function keep() {
    await clearSnapshot(userId, routineId);
    await load();
    onChanged?.();
  }

  if (variant === 'start') {
    return (
      <View style={styles.startLine} testID="routine-version-start-line">
        <Type role="sub" tone="muted">This is the version you updated last time.</Type>
        <Button variant="secondary" size="sm" fullWidth={false} title="Restore previous version" onPress={askRestore} disabled={busy} accessibilityLabel="Restore previous version" />
      </View>
    );
  }
  return (
    <Card style={styles.card} testID="routine-version-notice">
      <Press
        label={`Updated after your workout${when ? ` on ${when}` : ''}. ${open ? 'Hide' : 'Show'} what changed`}
        onPress={() => setOpen((v) => !v)}
      >
        <Type role="label">{`Updated after your workout${when ? ` on ${when}` : ''}`}</Type>
        <View style={styles.toggleLine}>
          <Type role="detail" tone="muted">{open ? 'Hide what changed' : 'Tap to see what changed'}</Type>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={redesignTokens.color.muted} />
        </View>
      </Press>
      {open ? (
        <View style={styles.list}>
          {(snapshot.changes ?? []).map((line) => <Type key={line} role="sub">{line}</Type>)}
        </View>
      ) : null}
      {partial.length > 0 ? (
        <Type role="sub" tone="muted" style={styles.list} testID="routine-version-partial">
          {`Only partly restored. Not restored: ${partial.join(', ')}.`}
        </Type>
      ) : null}
      <View style={styles.actions}>
        <SecondaryButton label="Restore previous version" onPress={askRestore} disabled={busy} />
        <Button variant="secondary" size="sm" fullWidth={false} title="Keep this version" onPress={keep} disabled={busy} accessibilityLabel="Keep this version" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  list: { marginTop: spacing.sm, gap: spacing.xs },
  actions: { marginTop: spacing.md, gap: spacing.xs },
  startLine: { marginTop: spacing.sm, alignItems: 'flex-start' },
  toggleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
