// Finish-time prompt for a workout whose structure differs from its routine
// (brief section 6). One decision, three choices, "This workout only" first and
// chosen by default. Closing the sheet is the same as that default. The
// completed workout is saved before this opens and whatever is chosen.
// "Update existing workout" acts on its one tap (the previous version can be
// restored from the plan); "Save as new workout" needs a name, then Save.
import { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import BottomSheet from './BottomSheet';
import Button from './Button';
import OptionCard from './OptionCard';
import TextField from './TextField';
import Type from './Type';
import { spacing } from '../styles/theme';

/**
 * @param {{ visible: boolean, hasRoutine: boolean, canUpdate: boolean, defaultName?: string,
 *   routineName?: string,
 *   changes?: Array<string | { line: string, reason?: ?string, blocked?: boolean }>,
 *   onChoose: (choice: { mode: 'session'|'update'|'new', name?: string }) => void }} props
 */
// A change is a plain line, or a line with the plan's own reason under it: a
// change the plan's rules block is "not applicable" and is left out of an update.
const asItem = (c) => (typeof c === 'string' ? { line: c, reason: null, blocked: false } : c);

export default function RoutineStructureSheet({ visible, hasRoutine, canUpdate, defaultName = '', routineName = '', changes = [], onChoose }) {
  const items = changes.map(asItem);
  const [mode, setMode] = useState('session');
  const [name, setName] = useState(defaultName);
  useEffect(() => {
    if (visible) { setMode('session'); setName(defaultName); }
  }, [visible, defaultName]);
  const trimmed = name.trim();
  const needsName = mode === 'new' && !trimmed;
  // Pinned: a workout with many changes makes a list longer than the screen, and the button must stay in reach.
  const footer = (
    <Button
      title={mode === 'new' ? 'Save workout' : 'Continue'}
      disabled={needsName}
      disabledReason={needsName ? 'Add a name to save' : undefined}
      onPress={() => onChoose(mode === 'new' ? { mode, name: trimmed } : { mode })}
    />
  );
  return (
    <BottomSheet visible={visible} onClose={() => onChoose({ mode: 'session' })} accessibilityLabel="Keep these changes" scroll footer={footer}>
      <Type role="section">Keep these changes?</Type>
      <Type role="sub" tone="muted" style={styles.sub}>
        {hasRoutine
          ? 'You changed the exercises or sets. This workout is saved either way. Choose what happens to the workout itself.'
          : 'This workout is saved either way. You can also keep it as a saved workout to use again.'}
      </Type>
      <View style={styles.options}>
        <OptionCard
          icon="today-outline"
          label="This workout only"
          detail={hasRoutine ? 'Your workout stays as it is.' : 'Do not save a workout.'}
          active={mode === 'session'}
          onPress={() => setMode('session')}
        />
        {hasRoutine && canUpdate ? (
          <OptionCard
            icon="refresh-outline"
            label="Update existing workout"
            detail={`Future workouts of ${routineName || 'this workout'} use this version. You can restore the previous one from the plan.`}
            active={false}
            accessibilityRole="button"
            onPress={() => onChoose({ mode: 'update' })}
          />
        ) : null}
        <OptionCard
          icon="add-circle-outline"
          label="Save as new workout"
          detail={hasRoutine ? `${routineName || 'Your workout'} stays as it is.` : 'Keep it as a saved workout to use again.'}
          active={mode === 'new'}
          onPress={() => setMode('new')}
        />
      </View>
      {hasRoutine && items.length > 0 ? (
        <View style={styles.changes} accessible accessibilityLabel={`What changed. ${items.map(noteOf).join('. ')}`}>
          <Type role="label" tone="muted">What changed</Type>
          {items.map((c) => (
            <View key={c.line} style={styles.change}>
              <Type role="sub">{c.line}</Type>
              {c.reason ? (
                <Type role="detail" tone="muted">{c.blocked ? `Not applicable: ${c.reason}` : c.reason}</Type>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {mode === 'new' ? (
        <View style={styles.field}>
          <TextField
            label="Workout name"
            value={name}
            onChangeText={setName}
            maxLength={60}
            accessibilityLabel="Workout name"
          />
        </View>
      ) : null}
    </BottomSheet>
  );
}

const noteOf = (c) => (c.reason ? `${c.line}. ${c.blocked ? `Not applicable: ${c.reason}` : c.reason}` : c.line);

const styles = StyleSheet.create({
  sub: { marginTop: spacing.xs },
  options: { marginTop: spacing.md, gap: spacing.sm },
  changes: { marginTop: spacing.md, gap: spacing.xs },
  change: { marginTop: 2 },
  field: { marginTop: spacing.md },
});
