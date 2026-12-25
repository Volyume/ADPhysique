/**
 * SummaryExerciseRows: the exercises of a session and the sets logged on each,
 * for the fresh finish and the past session (LOC-868, F-233).
 *
 * Every set is described by `lib/sessionSetFormat.js`, the one description of a
 * logged set: a load and reps is the SetLockup figure, every other kind is
 * plain text by its exercise type (a 45-second plank prints a time, never
 * "BW ×"), a set type is a word ("Drop set") and the warm-ups fold into one
 * line ("2 warm-up sets"). A past session opens each exercise's progress; the
 * fresh finish lists them as before.
 *
 * Names and lines wrap whole; nothing here has a fixed height or a line cap.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import SetLockup from '../../SetLockup';
import ExerciseThumb from '../../ExerciseThumb';
import { getExerciseLookup } from '../../../lib/database';
import { Divider } from '../../Page';
import useTheme from '../../../hooks/useTheme';
import { designRole } from '../../../styles/designRole';
import { spacing } from '../../../styles/theme';
import { touchTarget } from '../../../styles/layout';
import { describeExerciseSets } from '../../../lib/sessionSetFormat';
import { TIMES } from '../../../lib/format';
import { formatRange } from '../../../lib/displayFormat';

function Lines({ exercise, units, setStyle }) {
  const sets = Array.isArray(exercise.loggedSets) ? exercise.loggedSets : [];
  const exerciseType = exercise.exerciseType || sets.find((s) => s?.exerciseType)?.exerciseType;
  const { lines, warmupLine, isEmpty } = describeExerciseSets(sets, { units, exerciseType });
  if (isEmpty) {
    // An exercise with no logged set prints its plan, if it had one, never a done set.
    const planned = exercise.recommendedSets ? `${exercise.recommendedSets}${TIMES}${formatRange(exercise.repsMin, exercise.repsMax)}` : '';
    return planned ? <Type role="detail" tone="muted">{planned}</Type> : null;
  }
  return (
    <View style={styles.lines}>
      {lines.map((line) => (
        <View key={line.key} style={styles.setLine}>
          {line.load ? (
            // Spoken with the exercise and in words, so a row heard on its own still says what was lifted.
            <SetLockup
              weight={line.load.weight}
              reps={line.load.reps}
              units={units}
              style={setStyle}
              accessibilityLabel={`${exercise.name}, ${line.text.split(TIMES)[0].trim()} for ${line.load.reps} ${line.load.reps === 1 ? 'rep' : 'reps'}`}
            />
          ) : (
            <Type role="valueSmall">{line.text}</Type>
          )}
          {line.typeWord ? <Type role="detail" tone="muted">{line.typeWord}</Type> : null}
        </View>
      ))}
      {warmupLine ? <Type role="detail" tone="muted">{warmupLine}</Type> : null}
    </View>
  );
}

/**
 * @param {{ exercises: Array<object>, units: string, onOpenExercise?: (exerciseId: string) => void }} props
 */
/** The library rows behind a session's exercises, for their stills. Null until read, or when the read fails. */
function useLookup() {
  const [lookup, setLookup] = useState(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const read = await getExerciseLookup();
        if (live) setLookup(read ?? null);
      } catch (_) { /* the rows keep their placeholder */ }
    })();
    return () => { live = false; };
  }, []);
  return lookup;
}

const NAME_SLOP = { top: (touchTarget.minimum - 20) / 2, bottom: (touchTarget.minimum - 20) / 2, left: 0, right: 0 };

export default function SummaryExerciseRows({ exercises, units, onOpenExercise }) {
  const t = useTheme();
  const setStyle = designRole('valueSmall', t.colors.textPrimary).style;
  const list = Array.isArray(exercises) ? exercises : [];
  const lookup = useLookup();
  return (
    <View>
      {list.map((ex, i) => {
        const key = ex.exerciseId || `ex-${i}`;
        const heading = <Type role="label" style={styles.name}>{ex.name}</Type>;
        return (
          <View key={key}>
            {i > 0 ? <Divider /> : null}
            <View style={styles.block}>
              <ExerciseThumb exercise={lookup?.get?.(ex.exerciseId) ?? null} />
              <View style={styles.body}>
              {onOpenExercise && ex.exerciseId ? (
                <Press
                  label={`See progress for ${ex.name}`}
                  onPress={() => onOpenExercise(ex.exerciseId)}
                  style={styles.nameRow}
                  hitSlop={NAME_SLOP}
                >
                  {heading}
                  <Icon name="chevron" role="inline" color={t.colors.textMuted} />
                </Press>
              ) : <View style={styles.nameRow}>{heading}</View>}
              <Lines exercise={ex} units={units} setStyle={setStyle} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // The still stands beside the name and its sets, so the name row keeps its height.
  block: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.md, paddingVertical: spacing.sm },
  body: { flex: 1, minWidth: 0, gap: spacing.xs },
  // Design audit 2026-12-19 (#64): one sets list. The name row is the same height whether it opens the exercise (a past
  // session) or not (a fresh finish); the touch target reaches 48 dp through its slop, not a taller row.
  nameRow: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.md },
  name: { flex: 1, minWidth: 0 },
  lines: { gap: spacing.xs },
  setLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.sm },
});
