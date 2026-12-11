/**
 * TrainParts: the small parts of the approved Train layout (LOC-864, piece 7), drawn from the shared kit.
 *
 * The section head is the shared `SectionHeader` (components/SectionHeader.js). `WorkoutSequence` is the grey panel of
 * this week's workouts with their status marks, and `ProgrammeOptionsRow` the eyebrow line with its named "..." control. Every control has a spoken name and a 48 dp hit area; type comes
 * from roles and colours from the theme, so nothing here types a size or a colour.
 */
import { StyleSheet, View } from 'react-native';
import Icon from '../Icon';
import Press from '../Press';
import Card from '../Card';
import SectionLabel from '../SectionLabel';
import { NavRow } from '../NavRow';
import { StatusMark } from '../WorkoutMarks';
import useTheme from '../../hooks/useTheme';
import { spacing } from '../../styles/theme';

/**
 * The eyebrow line of the programme with its "Programme options" control (the approved "...", 44 dp and named).
 * @param {{ label: string, onOptions: () => void, optionsLabel?: string }} props
 */
export function ProgrammeOptionsRow({ label, onOptions, optionsLabel = 'Programme options' }) {
  const t = useTheme();
  return (
    <View style={styles.eyebrowRow}>
      <SectionLabel>{label}</SectionLabel>
      <Press label={optionsLabel} onPress={onOptions} visual={44} style={styles.more}>
        <Icon name="more" role="control" color={t.colors.textPrimary} />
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
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  more: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.md },
  panel: { paddingHorizontal: spacing.lg },
});
