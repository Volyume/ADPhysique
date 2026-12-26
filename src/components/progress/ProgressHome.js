/**
 * ProgressHome - the redesigned Progress tab's sections (LOC-742 Step 6, plan
 * section 3). Drawn only while the redesign flag is on (ProgressScreen decides).
 *
 *   Strength (with the S12 line)   Bodyweight   Training this week
 *   Personal best                  Recovery     Progress photos
 *   Looking back (Consistency, Recaps, Year of lifts)
 *
 * LOC-867 (piece 10): "Your week" is not here (it opens the Coach tab's own
 * screen) and Snapshots live in Settings > Data; Bodyweight is a figure and one
 * line; the Personal best card carries a chevron; the photos and Recovery rows
 * are one line each, said as estimates.
 *
 * It is a re-composition of what the Coach tab's Progress rows read
 * (components/coach/CoachProgress.js), with the same hooks and the same
 * derivations, and no gate of its own:
 *   - Bodyweight keeps withholding its figure through the shared derivation's
 *     `pillarFigure` (calm mode, an open ED flag, a failed read); the section
 *     then carries the derivation's own calm line and no figure. A trend that has
 *     merely lapsed is NOT a withhold (no calm, no flag): it keeps its plain line;
 *   - Progress photos stays hidden while the visual pillar is suppressed
 *     (`useVisualPillar`, fail closed);
 *   - Strength, Personal best and the Lifts list come from one pass
 *     (`computeStrengthLifts`), so the headline is the length of the list.
 * Every weight is written by a unit-aware formatter (progressHome.js), so a
 * lbs setting never sits beside kg.
 *
 * Props: navigation, data (useProgressTab's result), scrollRef, focusBody,
 * onFocusBodyDone (the `focusWeightTrend` arrival scrolls to Bodyweight).
 */
import { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { format } from 'date-fns/format';

import EmptyState from '../EmptyState';
import { NavRow, NavGroup } from '../NavRow';
import { SkeletonCard } from '../Skeleton';
import { Ring } from '../Indicators';
import DisplayFigure from '../DisplayFigure';
import SectionHeader from '../SectionHeader';
import { Role, CalmNote, Stat, Stats } from './PageParts';
import Icon from '../Icon';
import { ICON_MEANING } from '../../lib/iconMeaning';
import PressableCard from '../PressableCard';
import useTheme from '../../hooks/useTheme';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import useAppStore from '../../store/useAppStore';
import useWeightTrend from '../../hooks/useWeightTrend';
import useVisualPillar from '../../hooks/useVisualPillar';
import { redesignTokens } from '../../styles/theme';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';
import { currentTabName } from '../../hooks/useReturnToTab';
import { loadMuscleRecovery } from '../../lib/recovery/load';
import { buildRecoveryPillarCopy } from '../../lib/recovery/recoveryPillar';
import { buildVisualPillarCopy, trainingPillarCopy } from '../../lib/progress/pillars';
import {
  STRENGTH_EXPLAINER, STRENGTH_LABEL, strengthHeadline, personalBestCard, bodyweightSection, trainingWeekFigures,
} from '../../lib/progress/progressHome';
import { logError } from '../../lib/errorLog';
import { recentMonthRecapParams, recapBannerText, recapDoorRows, RECAP_GATE } from '../../lib/progress/recapDoor';
import useHideNumbers from '../../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY } from '../../lib/hideNumbers';

// How long a `focusWeightTrend` arrival waits for the sections to lay out before Bodyweight is measured and scrolled to.
const FOCUS_BODY_DELAY_MS = 350;

const pv = redesignTokens;

/**
 * The approved "Personal best" row: the label, the lift, its best set, and the chevron that says it opens the all-time
 * records list (F-237). Design pass round 3: a row of the Strength panel, under its in-panel hairline (it was a second
 * card floating under the figure).
 */
function PersonalBest({ card, onPress }) {
  const t = useTheme();
  return (
    <PressableCard
      style={[styles.pbCard, { borderTopColor: pv.color.lineInPanel }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={card.spoken}
      accessibilityHint="Opens your personal records for every exercise"
    >
      <View style={styles.pbText}>
        <Role role="detail" muted>{card.label}</Role>
        <Role role="label">{card.name}</Role>
        <Role role="detail" muted>{card.detail}</Role>
      </View>
      {/* The row opens every record, and says so: a lone chevron beside one lift read as "more about this lift" (founder, 26 Dec 2026). */}
      <Role role="detail" muted>All records</Role>
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </PressableCard>
  );
}

export default function ProgressHome({ navigation, data, scrollRef, focusBody = false, onFocusBodyDone }) {
  // Large text (L-029): the ring and its caption drop under the strength text instead of squeezing it.
  const largeText = useStackAtLargeText();
  const user = useAppStore(s => s.user);
  const tier = useAppStore(s => s.tier);
  const bodyWeightUnits = useAppStore(s => s.bodyWeightUnits);
  const units = useAppStore(s => s.units) === 'lbs' ? 'lbs' : 'kg';

  const weightTrend = useWeightTrend(user?.id);
  const visualPillar = useVisualPillar(user?.id, tier);

  // The Recovery row's own read, the same per-muscle estimate the Recovery screen draws.
  const [recoveryLoad, setRecoveryLoad] = useState(undefined);
  useFocusEffect(
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useCallback(() => {
      let cancelled = false;
      if (!user?.id) { setRecoveryLoad(null); return undefined; }
      loadMuscleRecovery(user.id)
        .then((r) => { if (!cancelled) setRecoveryLoad(r ?? null); })
        .catch(() => { if (!cancelled) setRecoveryLoad(null); });
      return () => { cancelled = true; };
    }, [user?.id]),
  );
  const recoveryCopy = useMemo(() => buildRecoveryPillarCopy(recoveryLoad), [recoveryLoad]);

  const {
    loading, loadError, allSets, strength, weekWorkouts, strip, showWeek,
    earliestWorkoutAt, completedWorkoutCount, sessionCount, refresh,
  } = data;

  const hideNumbers = useHideNumbers();
  const unitsLabel = units === 'lbs' ? 'lbs' : 'kg';
  const lastSessionAt = useMemo(
    () => allSets.reduce((m, s) => Math.max(m, s.createdAt ?? s.created_at ?? 0), 0) || null,
    [allSets],
  );
  const trainingCopy = useMemo(
    () => trainingPillarCopy({ completedWorkoutCount, summary: strength, lastSessionAt, unitsLabel }),
    [completedWorkoutCount, strength, lastSessionAt, unitsLabel],
  );
  const headline = useMemo(() => strengthHeadline(strength), [strength]);
  const bestCard = useMemo(() => personalBestCard(strength, units), [strength, units]);
  const body = useMemo(() => bodyweightSection(weightTrend, bodyWeightUnits), [weightTrend, bodyWeightUnits]);
  const week = useMemo(() => trainingWeekFigures(weekWorkouts, strip), [weekWorkouts, strip]);
  const visualCopy = useMemo(() => buildVisualPillarCopy({
    hasScan: visualPillar.hasScan,
    hasNote: visualPillar.hasNote,
    packet: visualPillar.packet,
    capturedAt: visualPillar.capturedAt,
  }), [visualPillar.hasScan, visualPillar.hasNote, visualPillar.packet, visualPillar.capturedAt]);

  // The `focusWeightTrend` arrival (Today's weigh-in trend door) scrolls Bodyweight into view once the sections have laid out.
  const bodyRef = useRef(null);
  useEffect(() => {
    if (!focusBody || loading) return undefined;
    const timer = setTimeout(() => {
      try {
        const scroll = scrollRef?.current;
        const inner = scroll?.getInnerViewRef?.() ?? scroll?.getInnerViewNode?.();
        if (bodyRef.current?.measureLayout && inner && scroll?.scrollTo) {
          bodyRef.current.measureLayout(
            inner,
            (_x, y) => scroll.scrollTo({ y: Math.max(0, y - 12), animated: true }),
            () => { /* unmeasurable: stay where the screen is */ },
          );
        }
      } catch (e) {
        logError('ProgressHome.focusBody', e);
      }
      onFocusBodyDone?.();
    }, FOCUS_BODY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [focusBody, loading, scrollRef, onFocusBodyDone]);

  const go = (route, params) => () => navigation.navigate(route, params);

  // Recaps and Year of lifts, as the Coach tab's "Looking back" has them (same gate, same invitation, same storage key).
  const sessionsRead = !loading && !loadError;
  const [recapCardHidden, setRecapCardHidden] = useState(true);
  const recapMonthKey = format(new Date(), 'yyyy-MM');
  useEffect(() => {
    if (new Date().getDate() > 7 || sessionCount < RECAP_GATE) { setRecapCardHidden(true); return; }
    AsyncStorage.getItem(`@volyume_recap_card_${recapMonthKey}`)
      .then(v => setRecapCardHidden(v === 'dismissed'))
      .catch(() => setRecapCardHidden(false));
  }, [sessionCount, recapMonthKey]);
  // F-240: both doors are always visible; a locked one says what it waits for
  // (one helper, shared with the Coach tab's rows).
  const recapInvite = sessionsRead && sessionCount >= RECAP_GATE && !recapCardHidden
    ? recapBannerText(recentMonthRecapParams(earliestWorkoutAt).monthLabel)
    : null;
  const doors = recapDoorRows({ sessionsRead, sessionCount, earliestWorkoutAt, invite: recapInvite });
  // A locked door is drawn inert (no chevron, no press): its sub line already says what it waits for.
  const openRecap = () => {
    if (recapInvite) {
      setRecapCardHidden(true);
      AsyncStorage.setItem(`@volyume_recap_card_${recapMonthKey}`, 'dismissed').catch(() => {});
    }
    navigation.navigate('RecapStory', recentMonthRecapParams(earliestWorkoutAt));
  };
  const openYear = () => navigation.navigate('YearOfLifts');

  // Nutrition's history lives in the Diary's stack; `returnToTab` brings Back to this tab.
  const openNutritionTrends = () => navigateCrossTab(navigation, 'DiaryTab', 'FoodInsights', { returnToTab: currentTabName(navigation) });

  if (loading) {
    return <View style={styles.page}><SkeletonCard height={420} /></View>;
  }

  return (
    <View style={styles.page}>
      {/* A load that failed is one error state, never "no training yet" (EP-09/P-06). */}
      {loadError && allSets.length === 0 ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load your training trends"
          text="Your training history is safe on this phone."
          actionLabel="Try again"
          onAction={refresh}
          actionAccessibilityLabel="Try again to load your training trends"
        />
      ) : null}

      {/* Design pass round 3 (2026-12-19): every section is its heading and ONE panel under it, rows split by in-panel
          hairlines (Strength, Bodyweight and Training this week were bare blocks with page rules between them, beside
          a "Looking back" that was already a panel). The headings keep their links; the sibling gap is the page's. */}
      {/* D255: after a failed load with nothing read, the notice above speaks for this section. */}
      {loadError && allSets.length === 0 ? null : (
        <View>
          <SectionHeader title="Strength" linkLabel="View lifts" onLinkPress={go('LiftProgress')} />
          <NavGroup style={styles.underHead}>
            {headline ? (
              <View style={[styles.strengthRow, styles.panelBlock, largeText && styles.strengthRowLarge]} accessible accessibilityLabel={headline.spoken}>
                <View style={styles.strengthText}>
                  <DisplayFigure role="big">{headline.text}</DisplayFigure>
                  <Role role="label" style={styles.tight}>{STRENGTH_LABEL}</Role>
                  <Role role="detail" muted style={styles.tight}>{STRENGTH_EXPLAINER}</Role>
                </View>
                {/* The ring carries a caption like the labelled ring under "Training this week": a shape with no word is not allowed. */}
                <View style={[styles.ringCaption, largeText && styles.ringCaptionLarge]}>
                  <Ring value={headline.improved} max={headline.compared} size={64} />
                  <Role role="detail" muted style={styles.ringCaptionText}>Improved</Role>
                </View>
              </View>
            ) : !loadError ? (
              // Nothing to compare yet: the pillar's own line, never "0 of 0". After a failed load the error state above speaks alone.
              <View style={[styles.strengthText, styles.panelBlock]}>
                <Role role="label">{trainingCopy.state}</Role>
                {trainingCopy.evidence ? <Role role="detail" muted style={styles.tight}>{trainingCopy.evidence}</Role> : null}
              </View>
            ) : null}
            {bestCard ? <PersonalBest card={bestCard} onPress={go('AllRecords')} /> : null}
          </NavGroup>
        </View>
      )}

      <View ref={bodyRef} collapsable={false}>
        <SectionHeader title="Bodyweight" linkLabel="View trend" onLinkPress={go('BodyMetrics')} />
        <NavGroup style={styles.underHead}>
          {/* D255: a failed weigh-in read draws nothing here, never "No weigh-ins logged yet". */}
          {weightTrend.readFailed ? null : (
            <View style={styles.panelBlock}>
              {body.figure && hideNumbers ? <Role role="body" muted>{HIDE_NUMBERS_COPY.line}</Role> : body.figure ? (
                <View accessible accessibilityLabel={body.spoken}>
                  <DisplayFigure role="big">{body.figure}</DisplayFigure>
                  <Role role="detail" muted style={styles.tight}>{body.caption}</Role>
                  {body.line ? <Role role="body" muted style={styles.gap}>{body.line}</Role> : null}
                </View>
              ) : body.withheld
                ? <CalmNote title="Body metrics" bare>{body.line}</CalmNote>
                : <Role role="body" muted>{body.line}</Role>}
              {/* As the approved normal, calm and flag frames draw it. It is a plain door to Body metrics,
                  which offers "Log weight" itself under calm mode and an open flag (BodyMetricsScreen.d214). */}
            </View>
          )}
          {/* C5: photos are body progress, so the door sits with Bodyweight, not under Training this week. */}
          {!visualPillar.suppressed ? (
            <NavRow
              icon="camera"
              label="Progress photos"
              sub={!visualPillar.loading ? visualCopy.row : null}
              onPress={go('ProgressPhotos')}
            />
          ) : null}
          {/* Design round 2 (2026-12-19, V-070/R1): the one "Log weight" door is the panel's last row, with a plus, not a
              button floating under the figure. */}
          <NavRow icon="plus" label="Log weight" onPress={go('BodyMetrics', { openNew: 'weight' })} />
        </NavGroup>
      </View>

      {showWeek ? (
        <View>
          <SectionHeader title="Training this week" linkLabel="View volume" onLinkPress={go('VolumeHeatmap')} />
          <NavGroup style={styles.underHead}>
            <View style={styles.panelBlock}>
              <Stats flush>
                <Stat value={week.workouts.value} label={week.workouts.label} ring={week.workouts.ring} />
                <Stat value={week.sets.value} label={week.sets.label} />
              </Stats>
            </View>
            {/* The Recovery door is a row of this panel, under its hairline (it was a second, headless panel). */}
            <NavRow
              icon={ICON_MEANING.recovery}
              label="Recovery"
              sub={recoveryCopy.row}
              onPress={go('Recovery')}
            />
          </NavGroup>
        </View>
      ) : (
        <NavGroup>
          <NavRow
            icon={ICON_MEANING.recovery}
            label="Recovery"
            sub={recoveryCopy.row}
            onPress={go('Recovery')}
          />
        </NavGroup>
      )}

      <View>
        <SectionHeader title="Looking back" />
        <NavGroup style={styles.underHead}>
          {/* `first`: a heading sits above the group, so the first row draws no hairline of its own (LOC-977). The three rows draw no glyph, as the approved frame has them (R233, ruled 14 Dec). */}
          <NavRow first label="Consistency" onPress={go('Consistency')} />
          <NavRow label="Recaps" sub={doors.recap.sub} inert={!doors.recap.unlocked} onPress={doors.recap.unlocked ? openRecap : undefined} />
          <NavRow label="Year of lifts" sub={doors.year.sub} inert={!doors.year.unlocked} onPress={doors.year.unlocked ? openYear : undefined} />
          <NavRow label="Nutrition trends" onPress={openNutritionTrends} />
        </NavGroup>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: pv.space.sectionGap, marginTop: pv.space.tabTitleToContent - pv.space.headingRowInset },
  strengthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.md },
  strengthText: { flex: 1, minWidth: 0 },
  strengthRowLarge: { flexDirection: 'column', alignItems: 'flex-start', rowGap: pv.space.md },
  ringCaptionLarge: { alignSelf: 'flex-start' },
  ringCaption: { alignItems: 'center', flexShrink: 0, gap: pv.space.xs },
  ringCaptionText: { textAlign: 'center' },
  tight: { marginTop: pv.space.xs },
  gap: { marginTop: pv.space.md },
  // A heading and the panel under it: the one heading-to-content gap of the tab roots.
  underHead: { marginTop: pv.space.headingGap },
  // A block of a panel: the panel's own 16 dp inset above and below (the panel draws the 16 dp sides).
  panelBlock: { paddingVertical: pv.space.lg },
  // The Personal best row of the Strength panel: its in-panel hairline above, the panel's inset above and below.
  pbCard: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.md, paddingVertical: pv.space.lg, minHeight: pv.hit.min, borderTopWidth: StyleSheet.hairlineWidth },
  pbText: { flex: 1, minWidth: 0, gap: pv.space.xs },
});
