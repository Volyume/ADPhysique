/**
 * PastSetsState: the three states of a past session's sets that used to look
 * the same (LOC-868, F-234): still loading, could not load, and nothing logged.
 *
 *   loading  a skeleton of the rows to come, announced once as "Loading";
 *   error    "Could not load this session's sets." with a Try again action;
 *   empty    "No sets logged" with one line saying what that means.
 *
 * Calm and plain: no alarm colour, no blame. The caller draws nothing in the
 * `ready` state with sets, so this is only ever one of the three.
 */
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Button from '../../Button';
import { Skeleton } from '../../Skeleton';
import { spacing } from '../../../styles/theme';

/**
 * @param {{ state: 'loading'|'error'|'empty', onRetry?: Function }} props
 */
export default function PastSetsState({ state, onRetry }) {
  if (state === 'loading') {
    return (
      <View accessible accessibilityLabel="Loading" accessibilityRole="progressbar" style={styles.stack} testID="past-sets-loading">
        {[0, 1, 2].map((i) => <Skeleton key={i} height={44} />)}
      </View>
    );
  }
  if (state === 'error') {
    return (
      <View style={styles.stack} testID="past-sets-error">
        <Type role="body" paragraph>{"Could not load this session's sets."}</Type>
        <Button
          title="Try again"
          variant="secondary"
          size="sm"
          fullWidth={false}
          onPress={onRetry}
          accessibilityLabel="Try again"
        />
      </View>
    );
  }
  return (
    <View style={styles.stack} testID="past-sets-empty">
      <Type role="label">No sets logged</Type>
      <Type role="sub" tone="muted" paragraph>Nothing was recorded for this workout, so there is nothing to list or share.</Type>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
});
