/**
 * WeeklyStoryScreen — Audit §15 item 1: connected weekly story surface.
 *
 * One calm, read-only screen narrating THIS WEEK'S story: train -> eat ->
 * weigh -> decision. The fragmentation fix from the 2026-07-08 launch audit
 * (00-full-audit.md §2/§15): today the connected narrative is real in the
 * data layer but scattered across Home banners, Analytics cards, Profile
 * tiles and Check-in. This screen composes the SAME already-computed data
 * those surfaces read — no new data source, no new engine, no AI:
 *
 *   - training  -> getWeeklySessionStats + getWeeklyPRCount (same pair
 *                  CoachOutputScreen already loads for its own week view)
 *   - eating    -> getRecentIntakeSummary + getNutritionTargets (same pair
 *                  CoachOutputScreen already loads for the safety-floor read)
 *   - body      -> getLatestCoachOutput(...).trend, the engine's own
 *                  EWMA-derived weekly weight trend
 *   - decision  -> getLatestCoachOutput(...): whyThisWeek + heldDecisions,
 *                  the engine's own already-written explanation
 *
 * The pure composition lives in src/lib/weeklyStory.js (buildWeeklyStory);
 * this screen only fetches the already-existing reads and renders the
 * result. It is registered ungated like every other screen (fully free since
 * D137; the withProGuard wrapper it once had is gone).
 *
 * ED-safety: mirrors CoachHeldHistoryScreen/CoachOutputScreen's fail-CLOSED
 * suppression contract — an open ED-pattern flag, calm mode, or a failed
 * safety read all suppress the body (weigh-in) chapter's numbers.
 */
import { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import { SkeletonCard } from '../components/Skeleton';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import Page from '../components/Page';
import Type from '../components/Type';
import SectionHeader from '../components/SectionHeader';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import {
  getWeeklySessionStats,
  getWeeklyPRCount,
  getNutritionTargets,
  getLatestCoachOutput,
  getOpenEdPatternFlag,
} from '../lib/database';
import { getRecentIntakeSummary } from '../lib/food/db';
import { coachingIntake } from '../lib/food/fullDays';
import { localWeekStartMs } from '../lib/dayKey';
import { buildWeeklyStory, weekRangeText } from '../lib/weeklyStory';
import { WELLBEING_KEY } from '../lib/wellbeing';
import { logError } from '../lib/errorLog';
import { deriveSafetyState } from '../lib/safetyState';
import useRaisedSafety from '../hooks/useRaisedSafety';
import useDeficitHold from '../hooks/useDeficitHold';
import { reviewShown } from '../lib/deficitHold';
import { pregnancyIn } from '../lib/bodyAnswers';
import useHideNumbers from '../hooks/useHideNumbers';
import { coverFigures } from '../lib/hideNumbers';

const EMPTY = { weekLabel: null, chapters: [] };

export default function WeeklyStoryScreen() {
  const { user } = useAppStore(useShallow(s => ({ user: s.user })));
  const t = useTheme();
  const hideNumbers = useHideNumbers();
  const [readInput, setStoryInput] = useState(null);
  // Item 42: a flag opened on this phone since the read withholds the numbers of the body chapter on this render.
  // So does a concerning Wellbeing check score (founder ruling, 24 Dec 2026).
  const raised = useRaisedSafety(user?.id);
  const weightReadOff = useAppStore((s) => !!pregnancyIn(s)); // pregnant or postnatal (bodyAnswers.js)
  const deficitHeld = useDeficitHold();
  // The decision reads as the weekly review shows it.
  const storyInput = useMemo(() => (readInput
    ? { ...readInput, suppress: readInput.suppress || weightReadOff, coachOutput: reviewShown(readInput.coachOutput, deficitHeld) }
    : null), [readInput, deficitHeld, weightReadOff]);
  const story = useMemo(() => (storyInput
    ? buildWeeklyStory({ ...storyInput, suppress: storyInput.suppress || raised.edFlag || raised.scoffHeld }) : EMPTY), [storyInput, raised.edFlag, raised.scoffHeld]);
  const [loading, setLoading] = useState(true);
  // Chapters whose own read failed: they are not drawn (an empty sentence would
  // claim nothing was logged, D255), and one notice covers them.
  const [failedKeys, setFailedKeys] = useState([]);

  const load = useCallback(async () => {
    if (!user?.id) {
      setStoryInput(null);
      setLoading(false);
      return;
    }
    const weekStart = localWeekStartMs();
    try {
      // ED-safety, fail CLOSED: same contract as CoachHeldHistoryScreen /
      // CoachOutputScreen — a failed flag or wellbeing read suppresses the
      // body chapter's numbers rather than risk showing them over an
      // undetected open flag.
      const failed = [];
      const markFailed = (...keys) => (e) => { logError('WeeklyStoryScreen.read', e, { userId: user.id }); failed.push(...keys); return null; };
      const [sessionStats, prsThisWeek, nutritionTargets, coachOutput, edFlag, wellbeing] = await Promise.all([
        getWeeklySessionStats(user.id, weekStart).catch(markFailed('training')),
        getWeeklyPRCount(user.id, weekStart).catch(() => null),
        getNutritionTargets(user.id).catch(() => null),
        getLatestCoachOutput(user.id).catch(markFailed('body', 'decision')),
        getOpenEdPatternFlag(user.id).catch(() => 'read_failed'),
        AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
      ]);
      const intake = coachingIntake(await getRecentIntakeSummary(user.id).catch(markFailed('eating')));

      // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
      const suppress = deriveSafetyState({ mode: wellbeing, edFlag }).suppressed;
      const isCurrentWeek = coachOutput?.weekStart != null && Number(coachOutput.weekStart) === weekStart;

      setStoryInput({
        weekLabel: weekRangeText(weekStart),
        sessionStats,
        prsThisWeek,
        intake,
        targetKcal: nutritionTargets?.targetKcal ?? null,
        coachOutput,
        isCurrentWeek,
        suppress,
      });
      setFailedKeys(failed);
      setLoading(false);
    } catch (e) {
      logError('WeeklyStoryScreen.load', e, { userId: user?.id });
      // Fail closed on an unexpected read error: no fabricated numbers, and
      // the body chapter reads as suppressed rather than risk showing a
      // number over an undetected open ED flag.
      setStoryInput({ weekLabel: weekRangeText(weekStart), suppress: true });
      setFailedKeys(['training', 'eating', 'body', 'decision']);
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom', 'left', 'right']}>
      <Page header={<BackHeader title="Your week" />}>
        <Type role="sub" tone="muted">
          {story.weekLabel ? `This week: ${story.weekLabel}` : 'This week'}
        </Type>

        {loading && (
          <View style={styles.skeletons}>
            <SkeletonCard height={92} />
            <SkeletonCard height={92} />
            <SkeletonCard height={92} />
            <SkeletonCard height={92} />
          </View>
        )}

        {/* Owner order 19 Dec 2026: each chapter is a heading above its panel (the approved WeeklyStory frame,
            src/preview/b/coach/Review.js, drew the name inside the panel as an eyebrow). Every chapter and the
            suppression behaviour are unchanged; only the drawing is. */}
        {!loading && failedKeys.length > 0 && (
          <EmptyState
            icon="alert"
            title="Could not load your week"
            text="Your workouts and food log are safe on this phone."
            actionLabel="Try again"
            onAction={() => { setLoading(true); load(); }}
          />
        )}

        {!loading && story.chapters.filter((c) => !failedKeys.includes(c.key)).map((c) => (
          <View key={c.key} style={styles.chapter}>
            <SectionHeader title={c.heading} />
            <Card padding="md">
              <Type role="body" tone={c.empty ? 'muted' : 'ink'}>{coverFigures(hideNumbers, c.body)}</Type>
            </Card>
          </View>
        ))}
      </Page>
    </SafeAreaView>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  skeletons: { gap: S.md, marginTop: S.md },
  chapter: { marginTop: S.sectionGap, gap: S.headingGap },
});
