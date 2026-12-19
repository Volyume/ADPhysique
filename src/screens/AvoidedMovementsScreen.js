/**
 * AvoidedMovementsScreen.js — D107-2 injury/constraint layer, D109-3 (list
 * home ruling): "active movement constraints are listed from an 'Avoided
 * movements' row in the Plans screen's Plan tools section, opening a simple
 * list with per-row removal; set/clear stays on the exercise long-press."
 *
 * LOC-864 (F-399): this screen lists, removes AND adds. A movement pattern can be chosen here ("Add a movement to
 * avoid": the pattern, then how long), as well as from an exercise's options in the workout editor. Both write the
 * same constraint through setMovementPatternAvoid.
 *
 * Calm, non-clinical copy throughout: no diagnosis vocabulary, no pain
 * scales. A constraint is a preference about future SUGGESTIONS, exactly
 * like the per-exercise intent layer it is built on (src/lib/exercise/
 * intent.js) — it never touches workouts, sets or PRs.
 */
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { spacing, radius, hitSlop } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import QuietEmpty from '../components/QuietEmpty';
import Card from '../components/Card';
import {
  SettingRow, settingsStyles, useSettingsStyles,
} from '../components/SettingsPrimitives';
import { Skeleton } from '../components/Skeleton';
import { getActiveBlock, EXERCISE_INTENT } from '../lib/database';
import {
  loadExerciseIntentState, listActiveMovementConstraints,
} from '../lib/exercise/intent';
import { clearMovementPatternAvoid, setMovementPatternAvoid } from '../lib/exercise/movementConstraints';
import { listMovementFamilies } from '../lib/exercise/movementFamily';
import BottomSheet from '../components/BottomSheet';
import Button from '../components/Button';
import Type from '../components/Type';
import useAppStore from '../store/useAppStore';
import { useToast } from '../components/Toast';
import { logError } from '../lib/errorLog';
import * as haptics from '../lib/haptics';

function untilText(row) {
  if (row.kind === EXERCISE_INTENT.PATTERN_AVOID && row.untilMs) {
    const date = new Date(row.untilMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return `Until ${date}`;
  }
  if (row.kind === EXERCISE_INTENT.AVOIDED_BLOCK) return 'Until this training block ends';
  return 'Indefinitely';
}

export default function AvoidedMovementsScreen({ navigation }) {
  const t = useTheme();
  const settings = useSettingsStyles();
  const live = {
    removeLabel: { color: t.colors.primary },
  };
  const user = useAppStore(s => s.user);
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  // D109-2 fail direction: the read failed, so this list may be incomplete
  // or empty even though constraints exist. Never presented as "nothing is
  // avoided" — a visible notice instead.
  const [unavailable, setUnavailable] = useState(false);
  // The add flow: null (closed), then { family } once a pattern is chosen and the length is asked.
  const [adding, setAdding] = useState(null);
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    if (!user?.id) { setRows([]); setLoading(false); return; }
    setLoading(true);
    try {
      const block = await getActiveBlock(user.id).catch(() => null);
      const state = await loadExerciseIntentState(user.id, { activeMesocycleId: block?.id ?? null });
      setRows(listActiveMovementConstraints(state));
      setUnavailable(!!state?.unavailable);
    } catch (_e) {
      setRows([]);
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function handleAdd(family, duration) {
    if (!user?.id) return;
    haptics.selection();
    setAddOpen(false);
    setAdding(null);
    try {
      const block = await getActiveBlock(user.id).catch(() => null);
      const id = await setMovementPatternAvoid(user.id, family.key, duration, { activeMesocycleId: block?.id ?? null });
      if (!id) throw new Error('not saved');
      toast.show(`Volyume will leave out ${family.label}.`, { variant: 'success' });
      await load();
    } catch (e) {
      logError('AvoidedMovementsScreen.handleAdd', e, { userId: user.id, family: family.key });
      toast.show('That did not save. Please try again.', { variant: 'error' });
    }
  }

  async function handleRemove(row) {
    if (!user?.id) return;
    haptics.selection();
    // Optimistic: removal is a simple tombstone and rarely fails; the row
    // disappears immediately, matching the "Allow again" flow elsewhere in
    // the intent layer.
    const previous = rows;
    setRows(prev => prev.filter(r => r.family !== row.family));
    try {
      await clearMovementPatternAvoid(user.id, row.family);
      toast.show(`Volyume can suggest ${row.label} again.`, { variant: 'success' });
    } catch (e) {
      logError('AvoidedMovementsScreen.handleRemove', e, { userId: user.id, family: row.family });
      setRows(previous);
      toast.show('That did not save. Please try again.', { variant: 'error' });
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <PageHeader><BackHeader title="Avoided movements" onBack={() => navigation.goBack()} /></PageHeader>
      {unavailable ? (
        <View style={[styles.noticeRow, { paddingHorizontal: t.screenPadding }]}>
          <Icon name="information-circle-outline" role="inline" color={t.colors.textMuted} />
          <Type role="detail" tone="muted" style={styles.noticeText}>
            Some avoided movements may not be shown right now. Nothing has been removed or changed.
          </Type>
        </View>
      ) : null}
      {/* Restyle 2026-09-02: the list had no scroll container at all, so a
          long list simply ran off the bottom of the screen with no way to
          reach it. It scrolls now, on the same content padding the Settings
          family uses. */}
      <ScrollView contentContainerStyle={[styles.list, { paddingHorizontal: t.screenPadding }]}>
        {/* Design audit 2026-12-19 (#76): full width, as Manage records' and Train's outline buttons. */}
        <Button
          variant="secondary"
          title="Add a movement to avoid"
          icon="add"
          onPress={() => { setAdding(null); setAddOpen(true); }}
          accessibilityLabel="Add a movement to avoid"
        />
        {loading ? (
          <>
            <Skeleton height={64} radius={radius.lg} />
            <Skeleton height={64} radius={radius.lg} />
          </>
        ) : rows.length === 0 ? (
          // QuietEmpty draws its own 12 dp on top, so the panel gives 4 and the words sit 16 in on every side.
          <Card padding="lg" style={styles.emptyPanel}>
            <QuietEmpty
              icon="shield-checkmark-outline"
              title="Nothing avoided"
              text="Movements you choose to leave out show up here, and you can allow them again any time."
            />
          </Card>
        ) : (
          /* Restyle 2026-09-02: each avoided movement was its own bordered
             Card, so the screen read as a stack of loose boxes rather than
             one list - and its icon chip was `surface` ON a `surface` card,
             i.e. invisible. The rows are the shared SettingRow inside one
             grouped section now, exactly like the sibling capability lane
             (Injuries and limitations) this screen points at, so the two surfaces read
             as one feature. Copy, ordering and the remove action are
             unchanged. */
          <View style={[settingsStyles.section, settings.section]}>
            {rows.map(row => (
              <SettingRow
                key={row.family}
                icon="shield-outline"
                label={row.label.charAt(0).toUpperCase() + row.label.slice(1)}
                sub={untilText(row)}
                showArrow={false}
                accessibilityLabel={`${row.label}, ${untilText(row)}`}
                rightElement={(
                  <Press
                    onPress={() => handleRemove(row)}
                    hitSlop={hitSlop}
                    label={`Allow ${row.label} again`}
                    style={styles.removeTap}
                  >
                    <Type role="action" style={live.removeLabel}>Remove</Type>
                  </Press>
                )}
              />
            ))}
          </View>
        )}
        {/* Design audit r8 V-039: the pointer is a footnote row AFTER the list (the real action, "Add a movement to avoid", comes first). */}
        {/* CC33 D112 R6 (closes audit T1-20): the two lanes never
            cross-referenced each other. This is a preference surface -
            things the body needs training built around belong to the
            capability lane instead, so this quiet line points there. */}
        {/* Design pass 2026-12-19 (item 4): the line sits in a filled kit panel, as the page's other rows do
            (supersedes the quiet unboxed line of CC33 D112 R6; the words, the target and the route are unchanged). */}
        <View style={styles.crossLane}>
          <Card padding="none">
            <Press
              onPress={() => { haptics.selection(); navigation.navigate('HowYouTrain'); }}
              style={styles.crossLaneRow}
              label="For an injury, pain or a condition, use Injuries and limitations"
            >
              <Type role="detail" tone="muted" style={styles.crossLaneText}>
                For an injury, pain or a condition, use Injuries and limitations.
              </Type>
              <Icon name="chevron-forward" role="inline" color={t.colors.textMuted} />
            </Press>
          </Card>
        </View>
      </ScrollView>
      <BottomSheet visible={addOpen} onClose={() => { setAddOpen(false); setAdding(null); }} accessibilityLabel="Add a movement to avoid" scroll>
        {adding ? (
          <View style={styles.sheet}>
            <Type role="sheetTitle" accessibilityRole="header">{`Avoid ${adding.label}`}</Type>
            <Type role="body" tone="muted">How long should Volyume leave it out? Your logged sets, records and progress stay exactly as they are.</Type>
            {[{ t: '7 days', d: 7 }, { t: '14 days', d: 14 }, { t: '30 days', d: 30 }, { t: 'For this training block', d: 'this_block' }, { t: 'Until I allow it again', d: 'indefinite' }].map((o) => (
              <Button key={o.t} variant="secondary" title={o.t} onPress={() => handleAdd(adding, o.d)} accessibilityLabel={`${o.t}, avoid ${adding.label}`} />
            ))}
          </View>
        ) : (
          <View style={styles.sheet}>
            <Type role="sheetTitle" accessibilityRole="header">Which movement?</Type>
            {listMovementFamilies()
              .filter((f) => !rows.some((r) => r.family === f.key))
              .map((f) => (
                <Button key={f.key} variant="secondary" title={f.label.charAt(0).toUpperCase() + f.label.slice(1)} onPress={() => setAdding(f)} accessibilityLabel={`Avoid ${f.label}`} />
              ))}
          </View>
        )}
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  sheet: { gap: spacing.md },
  // 24 between the sections (the Add button, then the list or its empty panel), as the design law says.
  list: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  crossLane: { paddingTop: spacing.xl },
  crossLaneText: { flex: 1 },
  emptyPanel: { paddingTop: spacing.xs },
  crossLaneRow: {
    // The row is a real control (it routes to Injuries and limitations): floored at the 48 dp touch target.
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    minHeight: touchTarget.minimum,
  },
  noticeRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.lg, paddingBottom: spacing.sm,
  },
  noticeText: { flex: 1 },
  // ~26dp of box relying on hitSlop to clear the floor. Slop is invisible:
  // it does not show the user where to press and adjacent slop regions
  // steal each other's taps. The box carries the floor itself now (the
  // shape Injuries and limitations' own per-row Remove uses), and hitSlop stays as
  // the belt to that braces. Pinned by capabilityTouchTargets.guard.
  removeTap: {
    minHeight: touchTarget.minimum,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
