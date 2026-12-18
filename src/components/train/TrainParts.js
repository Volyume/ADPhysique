/**
 * TrainParts: the small parts of the approved Train layout (LOC-864, piece 7), drawn from the shared kit.
 *
 * The section head is the shared `SectionHeader` (components/SectionHeader.js). `WorkoutSequence` is the grey panel of
 * this week's workouts with their status marks, and `ProgrammeOptionsRow` the eyebrow line with its named "..." control. Every control has a spoken name and a 48 dp hit area; type comes
 * from roles and colours from the theme, so nothing here types a size or a colour.
 */
import { StyleSheet, View } from 'react-native';
import Type from '../Type';
import Press from '../Press';
import Card from '../Card';
import SectionLabel from '../SectionLabel';
import { NavRow } from '../NavRow';
import { StatusMark } from '../WorkoutMarks';
import { spacing } from '../../styles/theme';

/** The word the programme control shows. */
export const OPTIONS_WORD = 'Manage';

/**
 * The eyebrow line of the programme with its control, the word "Manage" (it was three dots, which said nothing of
 * what they open: view or adjust the plan, switch plan, move it, start it again), 48 dp and named.
 * @param {{ label: string, onOptions: () => void, optionsLabel?: string }} props
 */
export function ProgrammeOptionsRow({ label, onOptions, optionsLabel = 'Manage programme' }) {
  return (
    <View style={styles.eyebrowRow}>
      <SectionLabel>{label}</SectionLabel>
      <Press label={optionsLabel} onPress={onOptions} visual={24} style={styles.more}>
        <Type role="sub" tone="muted" numberOfLines={1}>{OPTIONS_WORD}</Type>
      </Press>
    </View>
  );
}

/**
 * This week's workouts in programme order, each with its status mark (done, next, to do) and its own words, so
 * the state never rests on colour. A row opens the workout.
 * @param {{ items: Array<{ key: string, routineId: string|null, name: string, state: 'done'|'next'|'todo', detail: string }>, onOpen?: (item: object) => void }} props
 */
export function WorkoutSequence({ items, onOpen }) {
  if (!items.length) return null;
  return (
    <Card padding="none" style={styles.panel} testID="train-workout-sequence">
      {items.map((it, i) => (
        <NavRow
          key={it.key}
          first={i === 0}
          inPanel
          leading={<StatusMark state={it.state} />}
          label={it.name}
          sub={it.detail || undefined}
          onPress={onOpen && it.routineId ? () => onOpen(it) : undefined}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  // Baseline, so the word sits on the eyebrow's own line at any text size; it never shrinks, the eyebrow gives way.
  eyebrowRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  more: { flexShrink: 0 },
  panel: { paddingHorizontal: spacing.lg },
});
