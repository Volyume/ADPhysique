/**
 * GuideBody: the Guide tab of the full-screen exercise detail (LOC-960, D1).
 *
 * The content is the exercise-info sheet's, moved here unchanged in what it
 * says (it lived inline in SessionSheets.js): the prescription chip, the
 * "Adjusted today" and "Eased for today" explanations with their one-tap
 * reverts, the reason the opening suggestion is lower than last time, the
 * routine's own note for the exercise, and the corpus's Setup / Execution /
 * Watch text (a custom exercise falls back to its notes or one calm line).
 * Presentation only: every figure and handler comes from the logger through
 * workoutDetailBridge.
 */
import { View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { instructionsFor } from '../../../lib/exerciseInstructions';
import { redesignTokens as pv } from '../../../styles/theme';
import { formatRange } from '../../../lib/displayFormat';
import { Panel } from './parts';

function Block({ label, text, first }) {
  return (
    <View style={{ marginTop: first ? 0 : pv.space.lg }}>
      <Type role="labelStrong">{label}</Type>
      <Type role="body" tone="muted" style={{ marginTop: 2 }}>{text}</Type>
    </View>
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
  adjustedSetCount = null,
  sessionAdjustment = null,
  readinessReduces = false,
  readinessTweak = null,
  readinessRestoreLabel = '',
  prescriptionReason = null,
  onRevertAdjustment = null,
  onDismissReadiness = null,
}) {
  const instructions = instructionsFor(exercise);
  const routineNotes = routineExercise?.notes || null;
  const prescription = routineExercise?.recommendedSets
    ? `${adjustedSetCount || routineExercise.recommendedSets} sets · ${formatRange(routineExercise.recommendedRepsMin, routineExercise.recommendedRepsMax)} reps`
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
            accessibilityLabel: `Use planned sets instead. ${routineExercise?.recommendedSets ?? ''} sets as written.`,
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
            accessibilityLabel: `${readinessRestoreLabel}. Applies to the whole session.`,
            onPress: onDismissReadiness,
          } : null}
        />
      ) : null}

      {/* G2 / item 17: why the opening suggestion is lower than last time. */}
      {prescriptionReason ? (
        <Explainer title={prescriptionReason.title} reason={prescriptionReason.reason} signal={prescriptionReason.signal} />
      ) : null}

      {/* D151: structured instructions from the corpus (Setup / Execution / Watch); a routine's own note renders above them. */}
      {/* Design pass round 2 (2026-12-19): the instructions are one panel (16 in), as Exercise detail's "How to do
          it"; they sat bare on the page. */}
      <Panel>
      {routineNotes ? <Block first label="Plan note" text={routineNotes} /> : null}
      {instructions ? (
        <>
          <Block first={!routineNotes} label="Setup" text={instructions.setup} />
          <Block label="Execution" text={instructions.execution} />
          {instructions.watch ? <Block label="Watch" text={instructions.watch} /> : null}
        </>
      ) : (
        <Block
          first={!routineNotes}
          label="How to do it"
          text={exercise?.notes || 'No instructions for this exercise yet. Start light, move with control and stop a couple of reps before you truly cannot do any more.'}
        />
      )}
      </Panel>
    </View>
  );
}
