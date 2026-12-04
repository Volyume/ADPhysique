/**
 * SaveWorkoutSheet: the "Save this workout to reuse" name prompt (LOC-868).
 * The shared BottomSheet (one sheet chrome app-wide, keyboard avoidance owned
 * by the sheet), a plain title, the name field, then a quiet Cancel beside the
 * one primary Save. Moved out of WorkoutSummaryScreen unchanged in behaviour:
 * the screen owns the name, the visibility and the write.
 */
import { StyleSheet, View } from 'react-native';
import BottomSheet from '../../BottomSheet';
import Button from '../../Button';
import TextField from '../../TextField';
import Type from '../../Type';
import useTheme from '../../../hooks/useTheme';
import { spacing } from '../../../styles/theme';

/**
 * @param {{ visible: boolean, name: string, onChangeName: (v: string) => void, onClose: Function, onConfirm: Function }} props
 */
export default function SaveWorkoutSheet({ visible, name, onChangeName, onClose, onConfirm }) {
  const t = useTheme();
  const empty = !name.trim();
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      keyboardAvoiding
      accessibilityLabel="Save this workout to reuse"
    >
      <View style={styles.body}>
        <Type role="sheetTitle">Save this workout to reuse</Type>
        <TextField
          accessibilityLabel="Workout name"
          value={name}
          onChangeText={onChangeName}
          placeholder="Workout name"
          placeholderTextColor={t.colors.textMuted}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={onConfirm}
          selectTextOnFocus
        />
        <View style={styles.actions}>
          <Button
            title="Save"
            fullWidth={false}
            onPress={onConfirm}
            disabled={empty}
            disabledReason="Add a name to save"
            accessibilityLabel="Save workout"
            accessibilityState={{ disabled: empty }}
          />
          <Button
            title="Cancel"
            variant="tertiary"
            size="sm"
            fullWidth={false}
            onPress={onClose}
            accessibilityLabel="Cancel"
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xs },
});
