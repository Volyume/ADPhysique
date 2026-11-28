/**
 * Sheets. SheetSurface is the content (title, close, body) so it can be drawn
 * inline in a picture and tested; Sheet wraps it in a Modal with a scrim.
 * Rows inside use SheetChoice (48 dp, hairline). S6: the "..." menus open one
 * of these with plain named rows. Maps to components/BottomSheet.js.
 */
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import pv from './tokens';
import T from './Type';
import Icon from './Icon';

export function SheetSurface({ title, onClose, children }) {
  return (
    <View style={styles.sheet} accessibilityViewIsModal testID="sheet">
      <View style={styles.head}>
        <T role="sheetTitle" accessibilityRole="header" style={styles.title}>{title}</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close} hitSlop={pv.hit.slop(44)}>
          <Icon name="close" size={22} />
        </Pressable>
      </View>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false}>{children}</ScrollView>
    </View>
  );
}

/** @param {{ visible: boolean, title: string, onClose: () => void, children?: any }} props */
export function Sheet({ visible, title, onClose, children }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable style={styles.scrimFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <SheetSurface title={title} onClose={onClose}>{children}</SheetSurface>
      </View>
    </Modal>
  );
}

export function SheetChoice({ label, onPress, first }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.choice, !first && styles.choiceRule]}>
      <T role="label">{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: pv.color.scrim },
  scrimFill: { flex: 1 },
  sheet: { backgroundColor: pv.color.paper, borderTopLeftRadius: pv.round.sheet, borderTopRightRadius: pv.round.sheet, paddingTop: 22, paddingHorizontal: 24, paddingBottom: 32, maxHeight: '90%' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  title: { flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: pv.hit.min, justifyContent: 'center', paddingVertical: 8 },
  choiceRule: { borderTopWidth: 1, borderTopColor: pv.color.line },
});
