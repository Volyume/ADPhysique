/**
 * SyncedMealSheet: what a tap on a meal from MyFitnessPal or Cronometer opens
 * on the Diary. Its figures belong to the tracker, so there is nothing to edit
 * here: it says where to change it, opens Tracker sync, and removes the row
 * from this day through the Diary's own delete-with-Undo.
 */
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import { NavRow } from '../NavRow';
import SectionLabel from '../SectionLabel';
import Type from '../Type';
import { TRACKER_LABEL, trackerOfRef } from '../../lib/food/trackerSync/sources';
import { redesignTokens } from '../../styles/theme';

const S = redesignTokens.space;

export default function SyncedMealSheet({ entry, onClose, onOpenSync, onRemove }) {
  // The last row's tracker is kept while the sheet slides away with no entry.
  const lastLabel = useRef('');
  const label = TRACKER_LABEL[trackerOfRef(entry?.food_ref)] ?? lastLabel.current;
  lastLabel.current = label;
  const title = `From ${label}`;
  return (
    <BottomSheet visible={!!entry} onClose={onClose} scroll accessibilityLabel={title}>
      <SectionLabel heading>{title}</SectionLabel>
      <Type role="sub" style={styles.line}>
        {`This meal was logged in ${label}. Make changes to it there.`}
      </Type>
      <View style={styles.actions}>
        <NavRow label="Tracker sync" onPress={onOpenSync} first />
        <Button title="Remove from this day" variant="destructiveOutline" onPress={onRemove} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  line: { marginTop: S.sm },
  actions: { marginTop: S.md, gap: S.md },
});
