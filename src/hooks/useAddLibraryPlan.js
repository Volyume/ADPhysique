/**
 * useAddLibraryPlan: the one way a library plan joins a person's plans (LOC-864, piece 7; F-147, F-148).
 *
 * Adding a library plan is the heaviest decision in the plan library (it can replace the programme in use), and it
 * was a three-button system alert with no week and no word of which plan it replaces, committed from two screens
 * (the library card and the plan preview) by two copies of the same code, one of them without the double-tap guard
 * or the exercise-conflict check. There is now ONE commit path, here, and it lives where the plan is previewed:
 * the card opens the preview, and the preview calls `requestAdd`.
 *
 * The sheet names the plan, names the plan it replaces (when one is active), lists the week, says in one sentence
 * what starting a block means, and offers "Add and start this plan" or "Save for later". What each choice does after
 * the confirmation is unchanged: copy, the mid-block confirm, activation with a block, the toast, the exercise
 * conflict sheet.
 *
 * @param {{ navigation: any, userId: string|null|undefined }} args
 */
import { useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { spacing } from '../styles/theme';
import Type from '../components/Type';
import Button from '../components/Button';
import BottomSheet from '../components/BottomSheet';
import ExerciseConflictSheet from '../components/ExerciseConflictSheet';
import { useToast } from '../components/Toast';
import {
  copyPlanFromLibrary, activatePlanWithBlock, getActiveBlock, updateRoutineExerciseExercise, recordExerciseSwap,
} from '../lib/database';
import { loadExerciseIntentState, findPlanIntentConflicts } from '../lib/exercise/intent';
import { SWAP_SCOPE } from '../lib/exercise/swapScope';
import { confirmPlanSwitchMidBlock } from '../lib/planSwitch';
import { planHeadingName } from '../lib/planDisplay';
import {
  BLOCK_START_SENTENCE, AUTHORED_BLOCK_START_SENTENCE, ACTIVATION_MEANING_SENTENCE, isAuthoredPlanTags,
} from '../lib/blockExplain';

/** The sentence about the block a start creates: the authored one for an authored plan, else the shared one. */
export function blockSentenceFor(plan) {
  return isAuthoredPlanTags(plan?.tags) ? AUTHORED_BLOCK_START_SENTENCE : BLOCK_START_SENTENCE;
}

export default function useAddLibraryPlan({ navigation, userId }) {
  const toast = useToast();
  // RB-3 (D96): one synchronous guard across the whole add flow, so a second tap cannot run a second copy.
  const addingRef = useRef(false);
  const [pending, setPending] = useState(null);
  const [planConflicts, setPlanConflicts] = useState(null);
  const [conflictIntentState, setConflictIntentState] = useState(null);

  /**
   * Opens the sheet for `plan`. `context.workouts` is the week to list ({ name, detail }), `context.currentPlanName`
   * the active plan it would replace (null when none).
   */
  function requestAdd(plan, context = {}) {
    if (!userId) {
      toast.show('Your profile is still being set up. Please try again in a moment.', { variant: 'info' });
      return;
    }
    setPending({ plan, workouts: context.workouts ?? [], currentPlanName: context.currentPlanName ?? null });
  }

  /** C9 closeout item 3: true when a conflict sheet was opened, so the caller holds the screen. */
  async function surfaceConflicts(planId) {
    try {
      const block = await getActiveBlock(userId).catch(() => null);
      const state = await loadExerciseIntentState(userId, { activeMesocycleId: block?.id ?? null });
      const conflicts = await findPlanIntentConflicts(planId, state);
      if (!conflicts.length) return false;
      setConflictIntentState(state);
      setPlanConflicts({ planId, conflicts });
      return true;
    } catch (_) {
      // Never block the person's own plan choice on this.
      return false;
    }
  }

  async function handleConflictReplacement(conflict, picked) {
    // Replace it in THIS plan only. The global exclusion is untouched.
    try {
      if (conflict?.routineExerciseId && picked?.id) {
        await updateRoutineExerciseExercise(conflict.routineExerciseId, picked.id);
        // D112 R6: an install-time replacement is a real swap and belongs in the same provenance log as every other.
        if (conflict?.exerciseId && userId) {
          await recordExerciseSwap(userId, conflict.exerciseId, picked.id, {
            routineId: conflict.routineId ?? null,
            explicit: true,
            scope: SWAP_SCOPE.PROGRAMME,
          }).catch(() => { /* best effort */ });
        }
      }
    } catch (_) { /* best effort */ }
  }

  async function saveForLater() {
    if (!pending || addingRef.current) return;
    addingRef.current = true;
    const { plan } = pending;
    setPending(null);
    try {
      const copy = await copyPlanFromLibrary(plan.id, userId);
      if (!copy?.id) throw new Error('Copy failed.');
      if (await surfaceConflicts(copy.id)) return;
      navigation.goBack();
    } catch (_e) {
      toast.show('Could not copy that plan. Please try again.', { variant: 'error' });
    } finally {
      addingRef.current = false;
    }
  }

  async function addAndStart() {
    if (!pending || addingRef.current) return;
    addingRef.current = true;
    const { plan } = pending;
    setPending(null);
    // RB-5 (D96): the whole path is wrapped, so an activation throw is a toast and not a stray copy with no word.
    try {
      const copy = await copyPlanFromLibrary(plan.id, userId);
      if (!copy?.id) throw new Error('Copy failed.');
      const ok = await confirmPlanSwitchMidBlock(userId, {
        newPlanName: planHeadingName(plan.name), blockSentence: blockSentenceFor(plan),
      });
      if (!ok) { navigation.goBack(); return; }
      await activatePlanWithBlock(userId, copy.id, planHeadingName(plan.name));
      // C5-P10-05 (D96): every activation entry point confirms identically.
      toast.show(`"${planHeadingName(plan.name)}" is now your active plan`, { variant: 'success' });
      if (await surfaceConflicts(copy.id)) return;
      navigation.goBack();
    } catch (_e) {
      toast.show('Could not set your active plan. Please try again.', { variant: 'error' });
    } finally {
      addingRef.current = false;
    }
  }

  const name = pending ? planHeadingName(pending.plan.name) : '';
  const addElement = (
    <>
      <BottomSheet visible={!!pending} onClose={() => setPending(null)} accessibilityLabel="Add this plan" scroll>
        {pending ? (
          <View testID="add-library-plan-sheet" style={styles.sheet}>
            <Type role="sheetTitle" accessibilityRole="header">{name}</Type>
            {pending.currentPlanName ? (
              <Type role="body">{`Adding and starting it replaces "${planHeadingName(pending.currentPlanName)}" as your active plan. That plan stays in Previous plans.`}</Type>
            ) : null}
            {pending.workouts.length > 0 ? (
              <View style={styles.week}>
                <Type role="label">The week</Type>
                {pending.workouts.map((w, i) => (
                  <Type key={`${w.name}-${i}`} role="sub" tone="muted">{w.detail ? `${w.name} · ${w.detail}` : w.name}</Type>
                ))}
              </View>
            ) : null}
            <Type role="sub" tone="muted">{`${blockSentenceFor(pending.plan)} ${ACTIVATION_MEANING_SENTENCE}`}</Type>
            <Button variant="primary" title="Add and start this plan" onPress={addAndStart} accessibilityLabel="Add and start this plan" />
            <Button variant="secondary" title="Save for later" onPress={saveForLater} accessibilityLabel="Save for later" />
            <Button variant="tertiary" title="Cancel" onPress={() => setPending(null)} accessibilityLabel="Cancel" />
          </View>
        ) : null}
      </BottomSheet>
      <ExerciseConflictSheet
        visible={!!planConflicts}
        mode="plan"
        conflicts={planConflicts?.conflicts ?? []}
        userId={userId ?? null}
        intentState={conflictIntentState}
        onChooseReplacement={handleConflictReplacement}
        onKeep={() => { /* explicit exception for this plan only; the global exclusion stands */ }}
        onDone={() => { setPlanConflicts(null); navigation.goBack(); }}
        onClose={() => { setPlanConflicts(null); navigation.goBack(); }}
      />
    </>
  );

  return { requestAdd, addElement };
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.md },
  week: { gap: spacing.xs },
});
