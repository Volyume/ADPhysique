/**
 * SettingsChoice: a settings row whose control sits on its own line under the
 * words (LOC-866, F-087).
 *
 * The register found Workout settings crushing the session-length description
 * into a sliver beside five chips (one word per line at large text), and the
 * Coaching settings tone and autonomy blocks carrying jargon option names with
 * their explanation echoed. This is the approved choice block (kit ChoiceBlock:
 * a title, a muted line, the control): the label and one plain sentence take
 * the full width, and the picker goes under them, never beside them. The
 * caller passes the control (a ScalePicker) as children.
 */
import { StyleSheet, View } from 'react-native';
import Type from './Type';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';

const S = redesignTokens.space;

/**
 * @param {{ label: string, sub?: string, children?: any, testID?: string }} props
 */
export default function SettingsChoice({ label, sub, children, testID }) {
  const t = useTheme();
  return (
    <View testID={testID} style={[styles.block, { borderTopColor: redesignTokens.color.lineInPanel, backgroundColor: t.colors.surface }]}>
      <Type role="label">{label}</Type>
      {sub ? <Type role="detail" tone="muted">{sub}</Type> : null}
      <View style={styles.control}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: S.lg, paddingVertical: S.md, gap: S.xs, borderTopWidth: StyleSheet.hairlineWidth, 
    // Round 8: as the Settings rows, in light the first block's rule is pulled out of the padding box so it does not double the panel's edge; dark keeps 0.
    marginTop: redesignTokens.color.panelEdgeWidth ? -(StyleSheet.hairlineWidth + redesignTokens.color.panelEdgeWidth) : 0 },
  control: { marginTop: S.sm },
});
