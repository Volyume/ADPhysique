import { View, StyleSheet, ScrollView } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import Button, { TextAction } from '../Button';
import { usePageSide } from '../Page';
import { redesignTokens } from '../../styles/theme';
import { useSessionClock, formatClock } from './session/SessionClock';
import { plural } from '../../lib/displayFormat';

const pv = redesignTokens;

// LOC-1120 (D2): the empty logger on the approved kit, matching the logger's own
// top bar (close, the clock, a worded Finish) with the exercises already in the
// workout as hairline rows and one primary action. No bordered header buttons,
// no pill tabs, no raw icon size.
export default function EmptyExerciseView({ onAdd, onFinish, onCancel, startTime, workoutExercises, setCurrentExerciseIndex, currentExerciseIndex }) {
  // Stage A of the logger rebuild (D220): the screen no longer ticks once a
  // second, so this view keeps its own clock from the store's start time.
  const elapsed = formatClock(useSessionClock(startTime));
  const side = usePageSide();
  return (
    <View style={styles.view}>
      <View style={[styles.top, { paddingHorizontal: side }]}>
        <Press style={styles.topSide} onPress={onCancel} label="Cancel workout" visual={24}>
          <Icon name="close" role="control" />
        </Press>
        <View style={styles.topMid}>
          <Type role="detail" tone="muted">Elapsed</Type>
          <Type role="value">{elapsed}</Type>
        </View>
        <View style={[styles.topSide, styles.topEnd]}>
          <TextAction label="Finish" onPress={onFinish} accessibilityLabel="Finish workout" />
        </View>
      </View>

      {workoutExercises.length > 0 && (
        <ScrollView style={styles.exerciseList} contentContainerStyle={{ paddingHorizontal: side }}>
          {workoutExercises.map((entry, i) => {
            const count = entry.sets?.length ?? 0;
            const name = entry.exercise?.name || `Exercise ${i + 1}`;
            return (
              <Press
                key={i}
                style={styles.exerciseRow}
                onPress={() => setCurrentExerciseIndex(i)}
                visual={56}
                label={name}
                accessibilityState={{ selected: i === currentExerciseIndex }}
              >
                <View style={styles.exerciseText}>
                  <Type role="label" numberOfLines={2} ellipsizeMode="tail">{name}</Type>
                  {count > 0 ? <Type role="detail" tone="muted">{`${count} ${plural(count, 'set')} logged`}</Type> : null}
                </View>
                {i === currentExerciseIndex ? <Type role="detail" tone="muted">Now</Type> : null}
              </Press>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.emptyContent}>
        <Type role="pageTitle" style={styles.center}>Add your first exercise</Type>
        <Type role="sub" tone="muted" paragraph style={styles.center}>Search the exercise library to get started</Type>
        <Button
          variant="primary"
          icon="add"
          title="Add exercise"
          fullWidth={false}
          style={styles.addFirst}
          onPress={onAdd}
          accessibilityLabel="Add exercise"
        />
      </View>
    </View>
  );
}

// Layout only. Type, colour and glyph sizes come from the shared parts above.
const styles = StyleSheet.create({
  view: { flex: 1, backgroundColor: pv.color.paper },
  top: { flexDirection: 'row', alignItems: 'center', paddingVertical: pv.space.sm },
  topSide: { minWidth: 56, minHeight: 48, alignItems: 'flex-start', justifyContent: 'center' },
  topEnd: { alignItems: 'flex-end' },
  topMid: { flex: 1, alignItems: 'center' },
  exerciseList: { maxHeight: 240 },
  exerciseRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.rule,
    paddingVertical: pv.space.sm,
  },
  exerciseText: { flex: 1, minWidth: 0 },
  emptyContent: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: pv.space.xl, gap: pv.space.md, paddingHorizontal: pv.space.xl },
  center: { textAlign: 'center' },
  // A button that is not full width aligns itself left unless told otherwise.
  addFirst: { marginTop: pv.space.sm, alignSelf: 'center' },
});
