// The way back after a finished workout updated a routine: the notice on
// RoutineDetailScreen, reading the routine's stored previous version
// (src/lib/routineVersionSnapshot.js) and rendering nothing without one:
// "Updated after your workout on 16 Dec", the list of changes on tap,
// "Restore previous version" and "Keep this version" (which discards the saved
// version). Restore asks once and never touches completed workouts. Train's row
// line and the logger's one-off notice point to the same stored version.
import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Card from './Card';
import Press from './Press';
import Icon from './Icon';
import Type from './Type';
import Button, { SecondaryButton } from './Button';
import useRestorePreviousVersion from '../hooks/useRestorePreviousVersion';
import { spacing, redesignTokens } from '../styles/theme';
import { loadCurrentSnapshot, clearSnapshot, noticeState, updatedOnLabel } from '../lib/routineVersionSnapshot';

/**
 * @param {{ userId: ?string, routineId: ?string, routineName?: string,
 *   refreshKey?: *, onChanged?: () => void }} props
 */
export default function RoutineVersionNotice({ userId, routineId, routineName = '', refreshKey = 0, onChanged }) {
  const [snapshot, setSnapshot] = useState(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    // A version whose plan has since changed is cleared quietly, never offered.
    setSnapshot(await loadCurrentSnapshot(userId, routineId));
  }, [userId, routineId]);
  useEffect(() => { load(); }, [load, refreshKey]);
  const { askRestore, busy } = useRestorePreviousVersion({
    userId, routineId, routineName, onDone: async () => { await load(); onChanged?.(); },
  });

  if (!noticeState(snapshot).plan) return null;
  const when = updatedOnLabel(snapshot);
  const partial = Array.isArray(snapshot.partialRestore) ? snapshot.partialRestore : [];

  async function keep() {
    await clearSnapshot(userId, routineId);
    await load();
    onChanged?.();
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
  toggleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
