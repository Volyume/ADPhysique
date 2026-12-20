/**
 * PanelFootnote: the muted last line of a panel, under a hairline (round 8, V7-009, 2026-12-20).
 *
 * A note about a panel's rows belongs to that panel, so it is the panel's footer, not a loose paragraph floating in the gap
 * between two panels. It is the same row anatomy as SettingsChoice (16 side, 12 top and bottom, the in-panel hairline above)
 * in the `detail` role and the muted tone, the size of the rows' own sub lines. Drawn as the last child of the panel's own View.
 */
import { StyleSheet, View } from 'react-native';
import Type from './Type';
import { redesignTokens } from '../styles/theme';

const S = redesignTokens.space;

export default function PanelFootnote({ text, testID }) {
  return (
    <View testID={testID} style={[styles.block, { borderTopColor: redesignTokens.color.lineInPanel }]}>
      <Type role="detail" tone="muted">{text}</Type>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: S.lg, paddingVertical: S.md, borderTopWidth: StyleSheet.hairlineWidth },
});
