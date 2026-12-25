/**
 * WeekDifferentOffer: under the check-in's note, when it mentions being away.
 *
 * The note's travel words changed nothing by themselves. This says so in one line and offers the same choices as
 * Train's "This week is different" row (lib/weekIsDifferent.js), each opening a flow the app already has. It stores
 * nothing and reads no coaching rule. With no choice to offer, nothing is drawn.
 */
import { useEffect, useState } from 'react';
import Type from '../Type';
import { NavRow } from '../NavRow';
import ChoiceSheet from '../ChoiceSheet';
import useAppStore from '../../store/useAppStore';
import useCoachingPause from '../../hooks/useCoachingPause';
import { getActivePlan } from '../../lib/database';
import { pauseRowAvailable } from '../../lib/coachingPause';
import { weekDifferentOptions, WEEK_DIFFERENT_TITLE } from '../../lib/weekIsDifferent';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';

export const WEEK_DIFFERENT_LINE = 'A note on its own does not change your training plan. For time away, choose what fits.';
export const WEEK_DIFFERENT_PAUSE_LINE = 'Pausing coaching also pauses check-ins until you resume.';

export default function WeekDifferentOffer({ navigation }) {
  const userId = useAppStore((s) => s.user?.id);
  const userProfile = useAppStore((s) => s.userProfile);
  const workoutLive = useAppStore((s) => !!s.activeWorkout);
  const { flagged: pauseSet } = useCoachingPause();
  const [hasPlan, setHasPlan] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (userId) {
      getActivePlan(userId).then((plan) => { if (!cancelled) setHasPlan(!!plan); }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [userId]);

  const options = weekDifferentOptions({ hasPlan, coachingSetUp: pauseRowAvailable(userProfile), pauseSet, workoutLive });
  if (!options.length) return null;

  function choose(key) {
    const target = options.find((o) => o.key === key)?.target;
    setOpen(false);
    if (!target) return;
    // The quick workout lives on the Train tab. The other two are in the check-in's own stack, so Back returns to the
    // answers as they were left.
    if (target.screen === 'BuildWorkout') navigateCrossTab(navigation, 'PlansTab', target.screen, target.params);
    else if (target.screen === 'SettingsCoaching') navigation.navigate(target.screen, { section: 'pause' });
    else navigation.navigate(target.screen, target.params);
  }

  return (
    <>
      <Type role="sub" tone="muted">
        {options.some((o) => o.key === 'pause') ? `${WEEK_DIFFERENT_LINE} ${WEEK_DIFFERENT_PAUSE_LINE}` : WEEK_DIFFERENT_LINE}
      </Type>
      <NavRow label={WEEK_DIFFERENT_TITLE} onPress={() => setOpen(true)} />
      <ChoiceSheet visible={open} onClose={() => setOpen(false)} title={WEEK_DIFFERENT_TITLE} options={options} onSelect={choose} />
    </>
  );
}
