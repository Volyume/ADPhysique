/**
 * SwipePanelRow: a NavRow inside a NavGroup panel with the swipe-to-act actions on it (Train's Recent sessions and
 * Saved workouts).
 *
 * The swipe clips to its own row, which sits inside the panel (the panel clips its rounded corners), so no action is
 * drawn outside the panel. The panel's hairline between rows is a negative-margin top border on the NavRow, which a
 * clipping wrapper would cut off; so this draws that hairline itself, above the wrapper, and hands the NavRow `first`.
 * The row sliding over the buttons is filled with the panel's own surface so, at rest, nothing of the buttons shows
 * and the row looks exactly as it did unwrapped.
 *
 * `renderRow({ first, accessibilityActions, onAccessibilityAction })` returns the NavRow; the screen passes the
 * accessibility pair to it so each swipe action is also an accessibility action on the row.
 */
import { View, StyleSheet } from 'react-native';
import SwipeActionsRow from '../SwipeActionsRow';
import useTheme from '../../hooks/useTheme';
import { redesignTokens } from '../../styles/theme';

export default function SwipePanelRow({ first = false, actions, fullSwipeKey = null, renderRow }) {
  const t = useTheme();
  return (
    <View>
      {first ? null : <View style={[styles.rule, { backgroundColor: redesignTokens.color.lineInPanel }]} />}
      <SwipeActionsRow actions={actions} fullSwipeKey={fullSwipeKey} rowBackground={t.colors.surface}>
        {({ accessibilityActions, onAccessibilityAction }) => renderRow({ first: true, accessibilityActions, onAccessibilityAction })}
      </SwipeActionsRow>
    </View>
  );
}

const styles = StyleSheet.create({
  rule: { height: StyleSheet.hairlineWidth },
});
