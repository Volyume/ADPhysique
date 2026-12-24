/**
 * ExerciseGuideModal: the Guide of an exercise, read from the exercise picker without choosing it.
 *
 * The picker is a native modal, so a screen pushed on the stack would open underneath it. This is a second modal over
 * it, drawn from the same parts as the Guide tab of the exercise detail screen (GuideBody, GuideExtras), and the picker
 * stays mounted beneath: its search, filters, ticks and scroll position are untouched. Nothing here adds an exercise.
 * "Similar exercises" opens in place, and Back (the control or the phone's own) steps back through them, then closes.
 */
import { useEffect, useState } from 'react';
import { Modal, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Type from '../Type';
import ClampedName from '../ClampedName';
import { BackLink } from '../ScreenHeader';
import GuideBody from '../workout/exerciseDetail/GuideBody';
import GuideExtras from './GuideExtras';
import useAppStore from '../../store/useAppStore';
import useTheme from '../../hooks/useTheme';
import useExerciseNote from '../../hooks/useExerciseNote';
import { getExerciseById } from '../../lib/database';
import { exerciseMetaLine } from '../../lib/exerciseDisplay';
import { markGuideOpened, guideKeyOf } from '../../lib/exerciseLoops';
import { loadLastAndBest } from '../../lib/exercise/lastAndBest';
import RestReadout from '../workout/RestReadout';
import { logError } from '../../lib/errorLog';
import { redesignTokens as pv } from '../../styles/theme';

function GuidePage({ exercise, onBack, onOpen }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  const userId = useAppStore((s) => s.user?.id);
  const { note } = useExerciseNote(userId, exercise.id);
  const meta = exerciseMetaLine(exercise);
  const guideKey = guideKeyOf(exercise);
  useEffect(() => { markGuideOpened(guideKey); }, [guideKey]);
  // The person's own last and best on this lift, when they have any: a failed read or a new lift says nothing.
  const gymUnits = useAppStore((s) => s.gymUnits);
  const activeWorkoutId = useAppStore((s) => s.activeWorkout?.id ?? null);
  const [own, setOwn] = useState(null);
  useEffect(() => {
    let live = true;
    loadLastAndBest({ exercise, userId, activeWorkoutId, gymUnits })
      .then((line) => { if (live) setOwn(line); })
      .catch((e) => { logError('ExerciseGuideModal.lastAndBest', e, { exerciseId: exercise.id }); });
    return () => { live = false; };
  }, [exercise, userId, activeWorkoutId, gymUnits]);
  // The two calls GuideExtras makes on a navigator, answered here: the real one belongs to the screen under the picker.
  const navigation = {
    push: async (_route, { exerciseId }) => {
      try {
        const row = await getExerciseById(exerciseId);
        if (row) onOpen(row);
      } catch (e) { logError('ExerciseGuideModal.open', e, { exerciseId }); }
    },
    goBack: onBack,
  };
  return (
    <>
      <View style={{ paddingHorizontal: side, paddingTop: pv.space.xxs, paddingBottom: pv.space.xs }}>
        <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <BackLink label="Back" spoken="Back" onPress={onBack} testID="volyume-picker-guide-back" />
          <RestReadout />
        </View>
        <ClampedName name={exercise.name} role="pageTitle" lines={2} />
        {meta ? <Type role="eyebrow" tone="muted" style={{ marginTop: pv.space.xs }}>{meta}</Type> : null}
        {own ? <Type role="sub" style={{ marginTop: pv.space.xs }} testID="volyume-picker-guide-own">{own}</Type> : null}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: side, paddingVertical: pv.space.lg }}>
        <GuideBody exercise={exercise} keptNote={note}>
          <GuideExtras exercise={exercise} navigation={navigation} canDelete={false} />
        </GuideBody>
      </ScrollView>
    </>
  );
}

/** @param {{ exercise: any, onClose: () => void }} props `exercise` null means closed. */
export default function ExerciseGuideModal({ exercise, onClose }) {
  const t = useTheme();
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  // The similar exercises opened from here, the one on show last.
  const [trail, setTrail] = useState([]);
  useEffect(() => { setTrail([]); }, [exercise]);
  const shown = trail[trail.length - 1] || exercise;
  const back = () => { if (trail.length) setTrail(trail.slice(0, -1)); else onClose(); };
  return (
    <Modal
      visible={!!exercise}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      onRequestClose={back}
    >
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.background }} edges={['top', 'bottom']} testID="volyume-picker-guide">
          {shown ? (
            <GuidePage key={`${trail.length}-${shown.id}`} exercise={shown} onBack={back} onOpen={(row) => setTrail((prev) => [...prev, row])} />
          ) : null}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
