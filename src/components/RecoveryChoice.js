/**
 * RecoveryChoice: one line and one small button for the block's recovery week, the same on Train, Consistency and the
 * coach's decision (founder order, 26 Dec 2026). What it says and offers comes from lib/recoveryChoice.js; the two
 * actions are lib/keepBuilding.js. One tap, no dialog: either answer can be changed with the other button.
 */
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Button from './Button';
import Type from './Type';
import { useToast } from './Toast';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import { logError } from '../lib/errorLog';

const DONE = { keep: 'Your block keeps building', take: 'Next week is your recovery week' };
const NOT_DONE = 'That did not save, so your plan has not changed. Please try again.';

/** The choice for the block week a screen has read, read again whenever that screen reads its block. Null while there is none. */
export function useRecoveryChoice(blockWeek) {
  const userId = useAppStore((s) => s.user?.id);
  const profile = useAppStore((s) => s.userProfile);
  const [choice, setChoice] = useState(null);
  useEffect(() => {
    if (!blockWeek || blockWeek.awaitingDecision) { setChoice(null); return undefined; }
    let alive = true;
    // eslint-disable-next-line global-require
    require('../lib/blockAdvisor').loadRecoveryChoice(userId, profile).then((next) => { if (alive) setChoice(next); });
    return () => { alive = false; };
  }, [userId, profile, blockWeek]);
  return choice;
}

/**
 * @param {object|null} choice recoveryChoice's result
 * @param {'line'|'coachLine'} [words] `coachLine` where the line above already names the week
 * @param {() => void} [onChanged] after the plan has changed: the screen reads its block again
 */
export default function RecoveryChoice({ choice, words = 'line', onChanged }) {
  const userId = useAppStore((s) => s.user?.id);
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const busyRef = useRef(false);
  if (!choice) return null;
  const act = async (which) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(which);
    let done = false;
    try {
      // eslint-disable-next-line global-require
      const { keepBuilding, takeRecoveryWeek } = require('../lib/keepBuilding');
      done = await (which === 'keep' ? keepBuilding(userId) : takeRecoveryWeek(userId));
    } catch (e) {
      logError('RecoveryChoice.act', e, { userId });
    }
    busyRef.current = false;
    setBusy(null);
    toast.show(done ? DONE[which] : NOT_DONE, { variant: done ? 'success' : 'warning' });
    if (done) onChanged?.();
  };
  const button = (which, title) => (
    <Button
      title={title}
      variant="secondary"
      size="sm"
      fullWidth={false}
      loading={busy === which}
      disabled={!!busy}
      onPress={() => act(which)}
      accessibilityLabel={title}
      testID={`recovery-choice-${which}`}
    />
  );
  return (
    <View style={styles.wrap} testID="recovery-choice">
      {choice[words] ? <Type role="sub" tone="muted">{choice[words]}</Type> : null}
      {choice.keep || choice.take ? (
        <View style={styles.buttons}>
          {choice.take ? button('take', 'Take recovery week') : null}
          {choice.keep ? button('keep', 'Keep building') : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
