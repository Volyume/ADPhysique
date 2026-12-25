/**
 * GuideExtras: what the Guide tab of the exercise detail adds below the instructions, moved here, behaviour
 * unchanged, from the old Exercise detail screen when the app's two exercise screens became one:
 *   - "Muscles worked": the app's body figure, the main muscle lit strongly and the others lightly;
 *   - "Ways to set this up": adapted setup guidance (gap-closure Phase G, GC-D9), setup and access only, never
 *     technique coaching and never clinical;
 *   - "Similar exercises": rows that open that exercise (ranked by swapEngine, through the capability resolver and an
 *     authored plan's own slot options, so it never offers a movement the person's rules exclude);
 *   - "About this exercise": the library's facts, closed until asked for (F-236);
 *   - "Delete exercise": only ever for a CUSTOM exercise (EL-18), soft delete, history untouched.
 * A stand-in (sets logged on an exercise the library cannot resolve, D218 F-5) has none of these and says why.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Type from '../Type';
import Button from '../Button';
import SectionLabel from '../SectionLabel';
import { appAlert } from '../AppAlert';
import ExerciseThumb from '../ExerciseThumb';
import BodyDiagramHeatmap, { BODY_FIGURE } from '../BodyDiagramHeatmap';
import useTheme from '../../hooks/useTheme';
import { useToast } from '../Toast';
import { redesignTokens, withAlpha, alpha } from '../../styles/theme';
import { RowPanel, DetailRow, FactRow, Disclosure } from './DetailParts';
import { sentenceCase, scoreWords } from './detailFormat';
import { adaptedSetupFor } from '../../lib/exercise/adaptedSetup';
import { muscleDisplayName } from '../../lib/algorithms';
import { equipmentDisplayLabel, difficultyDisplayLabel, subregionDisplayLabel } from '../../lib/exerciseDisplay';
import { formatRange } from '../../lib/displayFormat';
import { authoredSwapOptions, authoredPlanState } from '../../lib/library/authored';
import { rankSwaps } from '../../lib/swapEngine';
import {
  getAllExercises, getActivePlan, getProgrammePlanFacts, deleteExercise, getRoutinesReferencingExercise,
} from '../../lib/database';
import useAppStore from '../../store/useAppStore';
import { logError } from '../../lib/errorLog';

const S = redesignTokens.space;

// Read at draw time: a suite that stubs the figure component need not stub its paths.
const figureKeys = () => new Set([...(BODY_FIGURE?.front.muscles ?? []), ...(BODY_FIGURE?.back.muscles ?? [])].map(([key]) => key));
const muscleKey = (m) => String(m?.muscle ?? m ?? '').toLowerCase();

/** The body figure with this exercise's muscles lit, spoken in words. Nothing when the figure draws none of them. */
function MusclesWorked({ exercise }) {
  const t = useTheme();
  const main = muscleKey(exercise.primaryMuscle);
  const others = (Array.isArray(exercise.secondaryMuscles) ? exercise.secondaryMuscles : [])
    .map(muscleKey)
    .filter((key) => key && key !== main);
  const drawn = figureKeys();
  const lit = [main, ...others].filter((key) => drawn.has(key));
  if (!lit.length) return null;
  const paint = Object.fromEntries(lit.map((key) => [key, {
    color: key === main ? t.colors.primary : withAlpha(t.colors.primary, alpha.mid),
  }]));
  const words = (keys) => keys.map((key) => muscleDisplayName(key).toLowerCase()).join(', ');
  const label = [
    'Muscles worked, front and back.',
    main ? `Main muscle: ${words([main])}.` : '',
    others.length ? `Also works: ${words(others)}.` : '',
  ].filter(Boolean).join(' ');
  return (
    <View style={styles.section}>
      <SectionLabel variant="title" heading>Muscles worked</SectionLabel>
      <RowPanel padded>
        <View style={styles.figure}>
          <BodyDiagramHeatmap compact volumeByMuscle={paint} compactLabel={label} />
        </View>
      </RowPanel>
    </View>
  );
}

/** Substitutes for an exercise, best first (at most four). Empty on any failure: this surface is navigation only. */
async function loadSubstitutes(ex) {
  try {
    const allExercises = await getAllExercises();
    // `equipment: []` once matched NOTHING; the athlete's real profile (null when unset = no filter) is passed.
    const swapEquipment = useAppStore.getState().userProfile?.equipment ?? null;
    let pool = allExercises;
    try {
      // D112 R2: candidates pass the standard capability question before ranking; a failed read serves the
      // unfiltered list (the serve-class posture: this surface cannot write a plan or a session).
      // eslint-disable-next-line global-require
      const { loadCapabilityResolveState, isCapabilityEligible, capabilityKnown } = require('../../lib/capability/resolve');
      const userId = useAppStore.getState().user?.id ?? null;
      if (userId) {
        const capState = await loadCapabilityResolveState(userId, {});
        if (!capState.empty && capabilityKnown(capState)) {
          pool = allExercises.filter((row) => isCapabilityEligible(capState, row));
        }
      }
    } catch (_) { pool = allExercises; }
    // Register D227 (spec F1): on an AUTHORED plan the substitutes are only the options its slot lists; a plan whose
    // kind cannot be read lists none (fail closed).
    try {
      const uidForPlan = useAppStore.getState().user?.id ?? null;
      const activePlan = uidForPlan ? await getActivePlan(uidForPlan) : null;
      const planState = authoredPlanState(activePlan);
      if (planState === 'authored') {
        const options = authoredSwapOptions(
          await getProgrammePlanFacts(activePlan.id), ex.id, { muscle: ex.primaryMuscle ?? null },
        );
        pool = options ? pool.filter((row) => options.has(row?.id)) : [];
      } else if (planState === 'unknown') pool = [];
    } catch (_) { pool = []; }
    return rankSwaps(ex, pool, { equipment: swapEquipment }).slice(0, 4);
  } catch (_) {
    return []; // swapEngine unavailable, hide the section silently
  }
}

export default function GuideExtras({ exercise, navigation, canDelete = true }) {
  const toast = useToast();
  const user = useAppStore((s) => s.user);
  const [substitutes, setSubstitutes] = useState([]);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const exerciseKey = exercise?.id ?? null;
  const unresolved = !!exercise?.unresolved;

  useEffect(() => {
    if (!exercise || unresolved) { setSubstitutes([]); return undefined; }
    let cancelled = false;
    loadSubstitutes(exercise).then((rows) => { if (!cancelled) setSubstitutes(rows); });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseKey, unresolved]);

  if (!exercise) return null;
  if (unresolved) {
    return (
      <View style={styles.section}>
        <Type role="detail" tone="muted">This exercise is not in your library on this device. Its logged sets are shown here.</Type>
      </View>
    );
  }

  const adaptedLines = adaptedSetupFor(exercise);
  const primaryMuscle = exercise.primaryMuscle ? muscleDisplayName(String(exercise.primaryMuscle).toLowerCase()) : exercise.primaryMuscle;
  const equipmentLabel = equipmentDisplayLabel(exercise);
  const difficultyLabel = difficultyDisplayLabel(exercise);
  const subregionLabel = subregionDisplayLabel(exercise.subregion);
  const aboutFacts = [
    ['Main muscle', primaryMuscle ? sentenceCase(primaryMuscle) : ''],
    ['Also works', (exercise.secondaryMuscles || []).map((m) => sentenceCase(muscleDisplayName(m.muscle || m))).join(', ')],
    ['Region', subregionLabel ? sentenceCase(subregionLabel) : ''],
    ['Equipment', equipmentLabel ? sentenceCase(equipmentLabel) : ''],
    ['Type', exercise.compoundIsolation ? sentenceCase(exercise.compoundIsolation) : ''],
    ['Level', difficultyLabel ? sentenceCase(difficultyLabel) : ''],
  ].filter(([, v]) => v);
  const loadNote = exercise.loadSemantics === 'per_hand'
    ? 'Weights are entered per hand, one dumbbell or kettlebell of the pair.'
    : exercise.loadSemantics === 'assisted'
      ? 'The weight entered here is the assistance. Less assistance means a stronger set.'
      : exercise.loadSemantics === 'added_bodyweight'
        ? 'The weight entered here is what you add on top of your own bodyweight.'
        : '';

  // EL-18: a soft delete (past workout history keeps showing this exercise exactly as logged). A routine that still
  // uses it is DISCLOSED in the confirm, not blocked and not silently stripped.
  async function handleDelete() {
    if (!exercise?.isCustom) return;
    const routines = await getRoutinesReferencingExercise(user?.id, exercise.id).catch(() => []);
    const routineNames = routines.map((r) => r.name).filter(Boolean);
    let usageLine = '';
    if (routineNames.length === 1) {
      usageLine = ` It's still used in "${routineNames[0]}". That keeps showing it as before, but you will not be able to add it to a workout again.`;
    } else if (routineNames.length > 1) {
      const shown = routineNames.slice(0, 3).join('", "');
      const more = routineNames.length > 3 ? ` and ${routineNames.length - 3} more` : '';
      usageLine = ` It's still used in "${shown}"${more}. Those keep showing it as before, but you will not be able to add it to a workout again.`;
    }
    appAlert(
      `Delete ${exercise.name}?`,
      `This removes it from your exercises.${usageLine} Your past workout history is not affected. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteExercise(exercise.id);
              toast.show(`${exercise.name} deleted`, { variant: 'success' });
              navigation.goBack();
            } catch (e) {
              logError('ExerciseDetail.deleteExercise', e, { exerciseId: exercise.id });
              toast.show('Could not delete that exercise. Please try again.', { variant: 'error' });
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  }

  return (
    <View>
      <MusclesWorked exercise={exercise} />

      {adaptedLines.length > 0 ? (
        <View style={styles.section}>
          <SectionLabel variant="title" heading>Ways to set this up</SectionLabel>
          <RowPanel padded style={styles.prose}>
            {adaptedLines.map((line) => (
              <View key={line.context}>
                <Type role="labelStrong" accessibilityRole="header">{line.label}</Type>
                <Type role="body" tone="muted" paragraph>{line.text}</Type>
              </View>
            ))}
          </RowPanel>
        </View>
      ) : null}

      {substitutes.length > 0 ? (
        <View style={styles.section}>
          <SectionLabel variant="title" heading>Similar exercises</SectionLabel>
          <RowPanel>
            {substitutes.map(({ exercise: sub }) => {
              const subPrimary = sub.primaryMuscle ? muscleDisplayName(String(sub.primaryMuscle).toLowerCase()) : sub.primaryMuscle;
              return (
                <DetailRow
                  key={sub.id}
                  leading={<ExerciseThumb exercise={sub} />}
                  title={sub.name}
                  detail={sentenceCase(sub.equipment || subPrimary || '')}
                  label={`View ${sub.name}`}
                  // Origin-aware hero zoom (D31): the push grows from this row's measured rect; null falls back to the centre zoom.
                  onPressWithLayout={(rect) => navigation.push('ExerciseDetail', { exerciseId: sub.id, exerciseName: sub.name, tab: 'guide', __heroOrigin: rect || undefined })}
                />
              );
            })}
          </RowPanel>
        </View>
      ) : null}

      <View style={styles.section}>
        <RowPanel>
          <Disclosure title="About this exercise" open={aboutOpen} onToggle={() => setAboutOpen((o) => !o)}>
            {aboutFacts.map(([label, value]) => <FactRow key={label} label={label} value={value} />)}
            {loadNote ? <Type role="body" tone="muted" paragraph style={styles.loadNote}>{loadNote}</Type> : null}
            <FactRow
              label="Quality"
              value={scoreWords(exercise.stimulusToFatigueRatio || 3)}
              tooltip="Quality: how much growth this exercise produces relative to how tiring it is overall. 5 of 5 means you get a lot of growth for how tiring it is. 3 of 5 is moderate. 1 of 5 means it is very demanding for what you get back."
            />
            <FactRow
              label="Fatigue"
              value={scoreWords(exercise.fatigueCost || 3)}
              tooltip="How much fatigue this exercise creates on your whole body, not just the muscle it works. 5 of 5 is very demanding (deadlift). 1 of 5 is minimal fatigue. High-fatigue exercises need more recovery between workouts."
            />
            <FactRow label="Rep range" value={formatRange(exercise.defaultRepMin || 6, exercise.defaultRepMax || 12)} />
          </Disclosure>
        </RowPanel>
      </View>

      {exercise.isCustom && canDelete ? (
        <View style={styles.section}>
          <Button
            title="Delete exercise"
            variant="destructive"
            icon="trash-outline"
            onPress={handleDelete}
            loading={deleting}
            disabled={deleting}
            accessibilityLabel={`Delete ${exercise.name}`}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: S.xl, gap: S.sm },
  prose: { gap: S.md },
  figure: { width: '100%', maxWidth: 320, alignSelf: 'center' },
  loadNote: { paddingVertical: S.sm },
});
