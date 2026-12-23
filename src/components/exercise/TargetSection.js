/**
 * TargetSection: the lift's target weight on the exercise detail's Records tab.
 *
 * Moved here, behaviour unchanged, from the old Exercise detail screen when the app's two exercise screens became
 * one (the three-tab screen). A target is an estimated max, so it is offered only for a weight-and-reps exercise that
 * is not an assistance machine and has a real library row (D218, F-5, F-14). Set, edit and remove a target; the bar
 * reads the best estimated max across every logged set (the same rows as the records, B5); a target the best max
 * reaches is marked achieved once and the person is told, calmly.
 *
 * Typed in the gym unit, stored in kilograms (F-174). Writes only the exercise-goal row, nothing else.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import Button from '../Button';
import TextField from '../TextField';
import BottomSheet from '../BottomSheet';
import SectionLabel from '../SectionLabel';
import { useToast } from '../Toast';
import useTheme from '../../hooks/useTheme';
import useAppStore from '../../store/useAppStore';
import { redesignTokens, motion } from '../../styles/theme';
import { designRole } from '../../styles/designRole';
import { touchTarget } from '../../styles/layout';
import { safeDate, safeFormatDate, finiteOr } from '../../lib/safeFormat';
import { kg, unitLabel } from '../../lib/format';
import { parseDecimalInput } from '../../lib/parseDecimalInput';
import { gymUnitFor, kgToEntryText, entryTextToStoredKg } from '../../lib/gymLoad';
import { calculate1RM, isEstimatedMaxRow } from '../../lib/algorithms';
import { getExerciseGoal, saveExerciseGoal, markGoalAchieved, deleteExerciseGoal } from '../../lib/database';
import { logError } from '../../lib/errorLog';
import { RowPanel, FactRow, DetailRow } from './DetailParts';

// Loose date parser, accepts "Dec 2025", "December 2025", "2025-12", "12/2025" etc.
// Returns unix timestamp (ms) for the 1st of the parsed month, or null.
export function parseLooseDate(str) {
  if (!str || !str.trim()) return null;
  const s = str.trim();
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})$/);
  if (isoMatch) {
    const d = new Date(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, 1);
    if (!isNaN(d)) return d.getTime();
  }
  const slashMatch = s.match(/^(\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const d = new Date(parseInt(slashMatch[2], 10), parseInt(slashMatch[1], 10) - 1, 1);
    if (!isNaN(d)) return d.getTime();
  }
  const d = new Date(`1 ${s}`);
  if (!isNaN(d)) return d.getTime();
  const d2 = new Date(s);
  if (!isNaN(d2)) return d2.getTime();
  return null;
}

/**
 * @param {{ exercise: object, exerciseId: string, priorSets: Array<object>, recordsBestMax?: number, units?: string }} props
 *   `units` is the gym unit ('kg' | 'lbs'); `recordsBestMax` the records' own best estimated max (floor-aware), which
 *   decides when a target is reached.
 */
export default function TargetSection({ exercise, exerciseId, priorSets, recordsBestMax = 0, units = 'kg' }) {
  const t = useTheme();
  const userId = useAppStore((s) => s.user?.id ?? null);
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const [goal, setGoal] = useState(null);
  const [goalLoaded, setGoalLoaded] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(false);
  const [dateError, setDateError] = useState(null);
  const toast = useToast();
  const bannerOpacity = useRef(new Animated.Value(0)).current;

  const detailType = exercise?.exerciseType ?? exercise?.exercise_type ?? 'weight_reps';
  const detailSemantics = exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total';
  const eligible = !!exercise && !exercise.unresolved
    && (detailType === 'weight_reps' || detailType === 'weighted_bodyweight')
    && detailSemantics !== 'assisted';

  const showBanner = useCallback(() => {
    setBanner(true);
    if (reduceMotion) {
      bannerOpacity.setValue(1);
      setTimeout(() => { bannerOpacity.setValue(0); setBanner(false); }, 3500);
      return;
    }
    Animated.sequence([
      Animated.timing(bannerOpacity, { toValue: 1, duration: motion.enter, useNativeDriver: true }),
      Animated.delay(3500),
      Animated.timing(bannerOpacity, { toValue: 0, duration: motion.exit, useNativeDriver: true }),
    ]).start(() => setBanner(false));
  }, [reduceMotion, bannerOpacity]);

  useEffect(() => {
    if (!eligible || !userId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const loaded = await getExerciseGoal(userId, exerciseId);
        if (cancelled) return;
        // D218 (audit F-14): auto-achievement reads the records' own best estimated max.
        if (loaded && !loaded.achievedAt && recordsBestMax >= loaded.targetWeight) {
          await markGoalAchieved(loaded.id);
          if (cancelled) return;
          setGoal({ ...loaded, achievedAt: Date.now() });
          showBanner();
        } else {
          setGoal(loaded);
        }
      } catch (e) {
        logError('TargetSection.load', e, { exerciseId });
      } finally {
        if (!cancelled) setGoalLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, [eligible, userId, exerciseId, recordsBestMax, showBanner]);

  if (!eligible) return null;

  // B5: the best estimated max over EVERY logged set (never a capped window), with the same rows as the records.
  const best1RM = (priorSets || []).reduce((best, s) => {
    if (!isEstimatedMaxRow(s, detailType, detailSemantics)) return best;
    const est = calculate1RM(s.weight || 0, s.actualReps || 0);
    return est > best ? est : best;
  }, 0);
  // A malformed or legacy target can turn the division into NaN or Infinity; finiteOr keeps "NaN%" off the screen.
  const rawProgress = goal && !goal.achievedAt ? Math.min(1, best1RM / goal.targetWeight) : goal && goal.achievedAt ? 1 : 0;
  const progress = finiteOr(rawProgress, 0);
  const kgToGo = goal && !goal.achievedAt ? Math.max(0, goal.targetWeight - best1RM) : 0;

  function openSheet() {
    if (goal) {
      setWeightInput(kgToEntryText(goal.targetWeight, gymUnitFor(units)));
      setDateInput(goal.targetDate ? safeFormatDate(goal.targetDate, 'MMM yyyy', '') : '');
    } else {
      setWeightInput('');
      setDateInput('');
    }
    setDateError(null);
    setSheetOpen(true);
  }

  async function save() {
    const typed = parseDecimalInput(weightInput);
    const unit = gymUnitFor(units);
    const w = unit === 'kg' ? typed : entryTextToStoredKg(weightInput, unit, goal?.targetWeight);
    if (!w || !(w > 0)) return;
    const targetDate = parseLooseDate(dateInput);
    // A date that cannot be read is said, never dropped in silence.
    if (dateInput.trim() && targetDate == null) {
      setDateError('Enter a month and year, for example Dec 2025.');
      return;
    }
    setSaving(true);
    try {
      await saveExerciseGoal(userId, exerciseId, { targetWeight: w, targetDate });
      setGoal(await getExerciseGoal(userId, exerciseId));
      setSheetOpen(false);
    } catch (e) {
      logError('TargetSection.save', e, { exerciseId });
      toast.show('Could not save your target. Please try again.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const removed = goal;
    try {
      await deleteExerciseGoal(userId, exerciseId);
    } catch (e) {
      logError('TargetSection.remove', e, { exerciseId });
      toast.show('Could not remove your target. Please try again.', { variant: 'error' });
      return;
    }
    setGoal(null);
    setSheetOpen(false);
    toast.show('Target removed.', { variant: 'undo', action: { label: 'Undo', onPress: () => restore(removed) } });
  }

  async function restore(removed) {
    try {
      const id = await saveExerciseGoal(userId, exerciseId, { targetWeight: removed.targetWeight, targetDate: removed.targetDate ?? null });
      if (removed.achievedAt) await markGoalAchieved(id);
      setGoal(await getExerciseGoal(userId, exerciseId));
    } catch (e) {
      logError('TargetSection.restore', e, { exerciseId });
      toast.show('Could not restore your target. Please try again.', { variant: 'error' });
    }
  }

  if (!goalLoaded) return null;

  return (
    <View style={styles.section}>
      {banner ? (
        <Animated.View style={[styles.banner, { backgroundColor: t.colors.surface, opacity: bannerOpacity }]}>
          <Icon name="check" role="row" color={t.colors.textPrimary} />
          <Type role="label" style={styles.bannerText}>You have hit your target. Set a new one.</Type>
        </Animated.View>
      ) : null}

      {!goal ? (
        <>
          {/* Design audit r8 V-033: the way in is a row inside a panel under its own heading, as the set target is below,
              not an outlined button floating under a caption. */}
          <SectionLabel variant="title" heading>Target</SectionLabel>
          <RowPanel>
            <DetailRow
              title="Set a target weight"
              detail="Track your estimated max against a target"
              label="Set a target weight"
              onPress={openSheet}
            />
          </RowPanel>
        </>
      ) : (
        <>
          <View style={styles.headingLine}>
            <SectionLabel variant="title" heading>Target</SectionLabel>
            {/* F-195: a 16 dp glyph in a 48 dp control. */}
            <Press label="Edit target" onPress={openSheet} style={styles.edit}>
              <Icon name="pencil-outline" role="inline" color={t.colors.textMuted} />
            </Press>
          </View>
          <RowPanel>
            <FactRow
              label="Target weight"
              value={kg(goal.targetWeight, { units, fallback: '-' })}
              detail={goal.targetDate && safeDate(goal.targetDate) ? `By ${safeFormatDate(goal.targetDate, 'MMM yyyy')}` : undefined}
            />
            <View style={styles.goalBlock}>
              <View style={[styles.barTrack, { backgroundColor: t.colors.surface2 }]}>
                <View style={[styles.barFill, { backgroundColor: t.colors.primaryFill, width: `${Math.round(progress * 100)}%` }]} />
              </View>
              <Type role="detail" tone="muted" style={styles.caption}>
                {progress >= 1 ? 'Target reached.' : `${kg(kgToGo, { units, maxDp: 1, fallback: '-' })} to go`}
              </Type>
            </View>
          </RowPanel>
        </>
      )}

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} keyboardAvoiding accessibilityLabel={goal ? 'Edit target' : 'Set a target weight'}>
        <Type role="sheetTitle" accessibilityRole="header">{goal ? 'Edit target' : 'Set a target weight'}</Type>
        <Type role="sub" tone="muted" paragraph>
          Based on your estimated max. Progress will be shown each time you open this exercise.
        </Type>
        <TextField
          label={`Target weight (${unitLabel(units)})`}
          inputStyle={[designRole('big', t.colors.textPrimary).style, styles.weightInput]}
          value={weightInput}
          onChangeText={setWeightInput}
          keyboardType="decimal-pad"
          placeholder="e.g. 100"
          placeholderTextColor={t.colors.textMuted}
          accessibilityLabel={`Target weight in ${unitLabel(units)}`}
        />
        <TextField
          label="Target date (optional)"
          inputStyle={designRole('body', t.colors.textPrimary).style}
          value={dateInput}
          onChangeText={(v) => { setDateInput(v); setDateError(null); }}
          error={dateError}
          placeholder="e.g. Dec 2025"
          placeholderTextColor={t.colors.textMuted}
          returnKeyType="done"
          autoCapitalize="words"
          accessibilityLabel="Target date, optional"
        />
        <Button
          title="Save target"
          onPress={save}
          disabled={saving || !weightInput}
          disabledReason="Enter a target weight"
          loading={saving}
          accessibilityLabel="Save target"
          accessibilityState={{ disabled: saving || !weightInput }}
        />
        {goal ? (
          <Button
            title="Remove target"
            icon="trash-outline"
            variant="outline"
            size="sm"
            fullWidth={false}
            onPress={remove}
            style={styles.removeLink}
            accessibilityLabel="Remove target"
          />
        ) : null}
      </BottomSheet>
    </View>
  );
}

const S = redesignTokens.space;
const styles = StyleSheet.create({
  section: { marginTop: S.xl, gap: S.sm },
  headingLine: { flexDirection: 'row', alignItems: 'center', columnGap: S.xs, minHeight: touchTarget.minimum },
  edit: { width: touchTarget.minimum, height: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  goalBlock: { paddingBottom: S.lg },
  barTrack: { height: S.sm, borderRadius: S.xs, overflow: 'hidden' },
  barFill: { height: S.sm, borderRadius: S.xs },
  caption: { marginTop: S.xs },
  banner: { flexDirection: 'row', alignItems: 'center', columnGap: S.sm, borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, padding: S.md },
  bannerText: { flex: 1 },
  weightInput: { textAlign: 'center' },
  removeLink: { alignSelf: 'center' },
});
