/**
 * ShareChoiceSheet: what to share, when a finished workout also carries a milestone or a finished block (C7).
 * The summary has ONE share button; with nothing else to offer it opens the share screen at once, and with a milestone or
 * a finished block it opens this sheet first so those two artefacts keep a way in without a button each. The shared
 * BottomSheet chrome with the kit's NavRow list; the screen owns what each row does.
 */
import { StyleSheet, View } from 'react-native';
import BottomSheet from '../../BottomSheet';
import { NavRow, NavGroup } from '../../NavRow';
import Type from '../../Type';
import { spacing } from '../../../styles/theme';

/**
 * @param {{ visible: boolean, onClose: Function, choices: { key: string, label: string, sub?: string, icon: string, onPress: Function }[] }} props
 */
export default function ShareChoiceSheet({ visible, onClose, choices }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel="What to share">
      <View style={styles.body}>
        <Type role="sheetTitle">What would you like to share?</Type>
        <NavGroup>
          {choices.map((c, i) => (
            <NavRow
              key={c.key}
              first={i === 0}
              icon={c.icon}
              label={c.label}
              sub={c.sub}
              onPress={() => { onClose(); c.onPress(); }}
            />
          ))}
        </NavGroup>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
});
