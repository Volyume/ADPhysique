/**
 * GuideBody: the Guide tab of the full-screen exercise detail (LOC-960, D1).
 *
 * The content is the exercise-info sheet's, moved here unchanged in what it
 * says (it lived inline in SessionSheets.js): the prescription chip, the
 * "Adjusted today" and "Eased for today" explanations with their one-tap
 * reverts, the reason the opening suggestion is lower than last time, the
 * person's own kept note and the routine's note for the exercise, and the corpus's Setup / Execution /
 * Watch text (a custom exercise falls back to its notes or one calm line).
 * Presentation only: every figure and handler comes from the logger through
 * workoutDetailBridge.
 */
import { useState } from 'react';
import { View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import useTheme from '../../../hooks/useTheme';
import ExerciseLoop from '../../exercise/ExerciseLoop';
import { instructionsFor } from '../../../lib/exerciseInstructions';
import { formTipFor } from '../../../lib/formTips';
import { splitInstructionSteps } from '../../exercise/detailFormat';
import { redesignTokens as pv } from '../../../styles/theme';
import { formatRange, plural } from '../../../lib/displayFormat';
import { Panel } from './parts';

// `current`: the narrated step (D248), marked by a thin amber leading rule drawn in the panel's padding, so nothing moves.
function Block({ label, text, first, current = false }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: first ? 0 : pv.space.lg }}>
      {current ? (
        <View
          testID="volyume-guide-current-step"
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{ position: 'absolute', left: -pv.space.sm, top: 0, bottom: 0, width: 2, backgroundColor: t.colors.marker }}
        />
      ) : null}
      <Type role="labelStrong">{label}</Type>
      <Type role="body" tone="muted" style={{ marginTop: 2 }}>{text}</Type>
    </View>
  );
}

// A custom exercise (no corpus row) keeps its own notes, shown as numbered steps when they read as steps (moved from
// the old Exercise detail screen's "How to do it"), else as the one paragraph, else one calm line.
function HowTo({ first, exercise }) {
  const text = formTipFor(exercise) ?? exercise?.notes;
  const steps = splitInstructionSteps(text);
  if (steps.length >= 2) {
    return (
      <View style={{ marginTop: first ? 0 : pv.space.lg }}>
        <Type role="labelStrong">How to do it</Type>
        {steps.map((step, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: pv.space.md, marginTop: 2 }}>
            <Type role="labelStrong" style={{ minWidth: pv.space.xl }}>{`${i + 1}.`}</Type>
            <Type role="body" tone="muted" style={{ flex: 1 }}>{step}</Type>
          </View>
        ))}
      </View>
    );
  }
  return (
    <Block
      first={first}
      label="How to do it"
      text={text || 'No instructions for this exercise yet. Start light, move with control and stop a couple of reps before you truly cannot do any more.'}
    />
  );
}

function Explainer({ title, reason, signal, action }) {
  return (
    <Panel tint style={{ marginBottom: pv.space.md }}>
      <Type role="labelStrong">{title}</Type>
      <Type role="sub" style={{ marginTop: 2 }}>{reason}</Type>
      {signal ? <Type role="detail" tone="muted" style={{ marginTop: pv.space.xs }}>{signal}</Type> : null}
      {action ? (
        <Press
          label={action.accessibilityLabel || action.label}
          onPress={action.onPress}
          style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs }}
        >
          <Icon name="arrow-undo-outline" role="inline" />
          <Type role="action">{action.label}</Type>
        </Press>
      ) : null}
    </Panel>
  );
}

export default function GuideBody({
  exercise,
  routineExercise = null,
  keptNote = null,
  adjustedSetCount = null,
  sessionAdjustment = null,
  readinessReduces = false,
  readinessTweak = null,
  readinessRestoreLabel = '',
  prescriptionReason = null,
  onRevertAdjustment = null,
  onDismissReadiness = null,
  children = null,
}) {
  const instructions = instructionsFor(exercise);
  const [step, setStep] = useState(null);
  const routineNotes = routineExercise?.notes || null;
  const prescription = routineExercise?.recommendedSets
    ? `${adjustedSetCount || routineExercise.recommendedSets} ${plural(adjustedSetCount || routineExercise.recommendedSets, 'set')} · ${formatRange(routineExercise.recommendedRepsMin, routineExercise.recommendedRepsMax)} reps`
    : null;
  const lastTrained = sessionAdjustment?.signals?.lastTrainedAt
    ? `Last trained ${new Date(sessionAdjustment.signals.lastTrainedAt).toLocaleDateString(undefined, { weekday: 'long' })}.`
    : null;
  return (
    <View testID="volyume-guide-body">
      {prescription ? (
        <Type role="label" style={{ marginBottom: pv.space.md }} testID="volyume-guide-prescription">{prescription}</Type>
      ) : null}

      {/* COMP-015: Adjusted today, the reason, the plain-words signals and the
          one-tap revert (only when there is a real set change to undo). */}
      {sessionAdjustment?.show ? (
        <Explainer
          title="Adjusted today"
          reason={sessionAdjustment.reasonText}
          signal={lastTrained}
          action={sessionAdjustment.setDelta !== 0 && onRevertAdjustment ? {
            label: 'Use planned sets instead',
            accessibilityLabel: `Use planned sets instead. ${routineExercise?.recommendedSets ?? ''} ${plural(routineExercise?.recommendedSets, 'set')} as written.`,
            onPress: onRevertAdjustment,
          } : null}
        />
      ) : null}

      {/* B2: Eased for today, both written whys, one tap to dismiss for the whole session. */}
      {readinessReduces && readinessTweak ? (
        <Explainer
          title="Eased for today"
          reason={readinessTweak.whySets}
          signal={readinessTweak.whyLoad || null}
          action={onDismissReadiness ? {
            label: readinessRestoreLabel,
            accessibilityLabel: `${readinessRestoreLabel}. Applies to the whole workout.`,
            onPress: onDismissReadiness,
          } : null}
        />
      ) : null}

      {/* G2 / item 17: why the opening suggestion is lower than last time. */}
      {prescriptionReason ? (
        <Explainer title={prescriptionReason.title} reason={prescriptionReason.reason} signal={prescriptionReason.signal} />
      ) : null}

      {/* D246/D248: the demonstration, above the words that guide it. Draws nothing when there is none. */}
      <ExerciseLoop exercise={exercise} style={{ marginBottom: pv.space.md }} onStep={setStep} />

      {/* D151: structured instructions from the corpus (Setup / Execution / Watch); a routine's own note renders above them. */}
      {/* Design pass round 2 (2026-12-19): the instructions are one panel (16 in), as Exercise detail's "How to do
          it"; they sat bare on the page. */}
      <Panel>
      {keptNote ? <Block first label="Your note" text={keptNote} /> : null}
      {routineNotes ? <Block first={!keptNote} label="Plan note" text={routineNotes} /> : null}
      {instructions ? (
        <>
          <Block first={!routineNotes && !keptNote} label="Setup" text={instructions.setup} current={step === 'setup'} />
          <Block label="Execution" text={instructions.execution} current={step === 'execution'} />
          {instructions.watch ? <Block label="Watch" text={instructions.watch} current={step === 'watch'} /> : null}
        </>
      ) : (
        <HowTo first={!routineNotes && !keptNote} exercise={exercise} />
      )}
      </Panel>
      {children}
    </View>
  );
}
