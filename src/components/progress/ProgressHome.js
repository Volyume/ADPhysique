/**
 * ProgressHome - the redesigned Progress tab's sections (LOC-742 Step 6, plan
 * section 3). Drawn only while the redesign flag is on (ProgressScreen decides).
 *
 *   Strength (with the S12 line)   Bodyweight   Training this week
 *   Personal best                  Recovery     Progress photos
 *   Looking back (Consistency, Recaps, Year of lifts)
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

import Text from '../Text';
import Button from '../Button';
import EmptyState from '../EmptyState';
import { NavRow, NavGroup } from '../NavRow';
import { SkeletonCard } from '../Skeleton';
import { useToast } from '../Toast';
import { Ring } from '../Indicators';
import DisplayFigure from '../DisplayFigure';
import PressableCard from '../PressableCard';
import SectionLabel from '../SectionLabel';
import useTheme from '../../hooks/useTheme';
import useAppStore from '../../store/useAppStore';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';
import useWeightTrend from '../../hooks/useWeightTrend';
import useVisualPillar from '../../hooks/useVisualPillar';
import { designRole } from '../../styles/designRole';
import { redesignTokens } from '../../styles/theme';
import { loadMuscleRecovery } from '../../lib/recovery/load';
import { buildRecoveryPillarCopy } from '../../lib/recovery/recoveryPillar';
import { buildVisualPillarCopy, trainingPillarCopy } from '../../lib/progress/pillars';
import {
  STRENGTH_EXPLAINER, STRENGTH_LABEL, strengthHeadline, personalBestCard, bodyweightSection, trainingWeekFigures,
} from '../../lib/progress/progressHome';
import { logError } from '../../lib/errorLog';
import { joinSep } from '../../lib/displayFormat';
import { recentMonthRecapParams, recapBannerText, RECAP_GATE, YEAR_MS } from '../../lib/progress/recapDoor';

// How long a `focusWeightTrend` arrival waits for the sections to lay out before Bodyweight is measured and scrolled to.
const FOCUS_BODY_DELAY_MS = 350;

const pv = redesignTokens;

function Role({ role, muted, style, children, ...rest }) {
  const t = useTheme();
  const r = designRole(role, muted ? t.colors.textMuted : t.colors.textPrimary);
  return <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, style]} {...rest}>{children}</Text>;
}

/** A section's heading with its one link. The link wraps under the heading at large text instead of cutting. */
function SectionHead({ title, linkLabel, onLinkPress, linkHint }) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionTitle}><SectionLabel variant="title" heading>{title}</SectionLabel></View>
      {linkLabel ? (
        <Button
          title={linkLabel}
          variant="tertiary"
          size="sm"
          fullWidth={false}
          style={styles.linkAction}
          onPress={onLinkPress}
          accessibilityLabel={linkHint ? `${linkLabel}. ${linkHint}` : linkLabel}
        />
      ) : null}
    </View>
  );
}

/** A calm note in place of a withheld figure: a quiet panel, the line as the code has it. */
function CalmNote({ title, children }) {
  const t = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: t.colors.surface }]} accessibilityLabel={joinSep(title, children)} accessible>
      {title ? <Role role="labelStrong">{title}</Role> : null}
      <Role role="body" muted>{children}</Role>
    </View>
  );
}

function Rule() {
  const t = useTheme();
  return <View style={[styles.rule, { backgroundColor: t.colors.borderSubtle }]} />;
}

function Stat({ value, label, ring }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value}. ${label}`}>
      <View style={styles.statFigure}>
        <DisplayFigure role="stat">{value}</DisplayFigure>
        {ring ? <Ring value={ring[0]} max={ring[1]} size={44} /> : null}
      </View>
      <Role role="detail" muted>{label}</Role>
    </View>
  );
}

/** The approved "Personal best" card: the label, the lift, its best set. */
function PersonalBest({ card, onPress }) {
  const t = useTheme();
  return (
    <PressableCard
      style={[styles.pbCard, { backgroundColor: t.colors.surface }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={card.spoken}
    >
      <Role role="detail" muted>{card.label}</Role>
      <Role role="label">{card.name}</Role>
      <Role role="valueSmall" muted>{card.detail}</Role>
    </PressableCard>
  );
}

export default function ProgressHome({ navigation, data, scrollRef, focusBody = false, onFocusBodyDone }) {
  const toast = useToast();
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
    loading, loadError, allSets, strength, planWeek, strip, showWeek,
    earliestWorkoutAt, completedWorkoutCount, sessionCount, refresh,
  } = data;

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
  const week = useMemo(() => trainingWeekFigures(planWeek, strip), [planWeek, strip]);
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
  const recapUnlocked = sessionsRead && sessionCount >= RECAP_GATE;
  const recapToGo = Math.max(0, RECAP_GATE - sessionCount);
  const yearOfLiftsUnlocked = !!earliestWorkoutAt && (Date.now() - earliestWorkoutAt) >= YEAR_MS;
  const [recapCardHidden, setRecapCardHidden] = useState(true);
  const recapMonthKey = format(new Date(), 'yyyy-MM');
  useEffect(() => {
    if (new Date().getDate() > 7 || sessionCount < RECAP_GATE) { setRecapCardHidden(true); return; }
    AsyncStorage.getItem(`@volyume_recap_card_${recapMonthKey}`)
      .then(v => setRecapCardHidden(v === 'dismissed'))
      .catch(() => setRecapCardHidden(false));
  }, [sessionCount, recapMonthKey]);
  const recapInvite = recapUnlocked && !recapCardHidden
    ? recapBannerText(recentMonthRecapParams(earliestWorkoutAt).monthLabel)
    : null;
  const recapSub = recapInvite
    ?? (recapUnlocked || !sessionsRead ? null : `${recapToGo} session${recapToGo === 1 ? '' : 's'} to go`);
  const openRecap = () => {
    if (!recapUnlocked) {
      toast.show(sessionsRead
        ? `Your first monthly recap is ready after ${RECAP_GATE} logged sessions. ${recapToGo} to go.`
        : `Your first monthly recap is ready after ${RECAP_GATE} logged sessions.`, { variant: 'info' });
      return;
    }
    if (recapInvite) {
      setRecapCardHidden(true);
      AsyncStorage.setItem(`@volyume_recap_card_${recapMonthKey}`, 'dismissed').catch(() => {});
    }
    navigation.navigate('RecapStory', recentMonthRecapParams(earliestWorkoutAt));
  };

  if (loading) {
    return <View style={styles.page}><SkeletonCard height={420} /></View>;
  }

  return (
    <View style={styles.page}>
      {/* A load that failed is one error state, never "no training yet" (EP-09/P-06). */}
      {loadError && allSets.length === 0 ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn't load your training trends"
          text="Your training history is safe. This is a loading problem, not lost data."
          actionLabel="Retry"
          onAction={refresh}
          actionAccessibilityLabel="Retry loading training trends"
        />
      ) : null}

      <View>
        <SectionHead title="Strength" linkLabel="View exercises" onLinkPress={go('LiftProgress')} />
        {headline ? (
          <View style={styles.strengthRow} accessible accessibilityLabel={headline.spoken}>
            <View style={styles.strengthText}>
              <DisplayFigure role="big">{headline.text}</DisplayFigure>
              <Role role="label" style={styles.tight}>{STRENGTH_LABEL}</Role>
              <Role role="detail" muted style={styles.tight}>{STRENGTH_EXPLAINER}</Role>
            </View>
            <Ring value={headline.improved} max={headline.compared} size={64} />
          </View>
        ) : !loadError ? (
          // Nothing to compare yet: the pillar's own line, never "0 of 0". After a failed load the error state above speaks alone.
          <View style={styles.strengthText}>
            <Role role="label" style={styles.tight}>{trainingCopy.state}</Role>
            {trainingCopy.evidence ? <Role role="detail" muted style={styles.tight}>{trainingCopy.evidence}</Role> : null}
          </View>
        ) : null}
        {bestCard ? <View style={styles.gap}><PersonalBest card={bestCard} onPress={go('ExerciseDetail', { exerciseId: bestCard.exerciseId })} /></View> : null}
      </View>

      <Rule />

      <View ref={bodyRef} collapsable={false}>
        <SectionHead title="Bodyweight" linkLabel="View trend" onLinkPress={go('BodyMetrics')} />
        {body.figure ? (
          <View style={styles.tightBlock} accessible accessibilityLabel={body.spoken}>
            <DisplayFigure role="big">{body.figure}</DisplayFigure>
            <Role role="detail" muted style={styles.tight}>{body.caption}</Role>
            {body.line ? <Role role="body" muted style={styles.gap}>{body.line}</Role> : null}
            {body.evidence ? <Role role="detail" muted style={styles.tight}>{body.evidence}</Role> : null}
          </View>
        ) : (
          <View style={styles.gap}>
            {body.withheld
              ? <CalmNote title="Body metrics">{body.line}</CalmNote>
              : <Role role="body" muted>{body.line}</Role>}
          </View>
        )}
        {/* As the approved normal, calm and flag frames draw it. It is a plain door to Body metrics,
            which offers "Log weight" itself under calm mode and an open flag (BodyMetricsScreen.d214). */}
        <View style={styles.action}>
          <Button title="Log weight" variant="tertiary" size="sm" fullWidth={false} style={styles.linkAction} onPress={go('BodyMetrics')} accessibilityLabel="Log weight" />
        </View>
      </View>

      <Rule />

      {showWeek ? (
        <View>
          <SectionHead title="Training this week" linkLabel="View volume" onLinkPress={go('VolumeHeatmap')} />
          <View style={styles.stats}>
            <Stat value={week.workouts.value} label={week.workouts.label} ring={week.workouts.ring} />
            <Stat value={week.sets.value} label={week.sets.label} />
          </View>
        </View>
      ) : null}

      {showWeek ? <Rule /> : null}

      <NavGroup>
        {!visualPillar.suppressed ? (
          <NavRow
            icon="camera-outline"
            label="Progress photos"
            sub={!visualPillar.loading ? joinSep(visualCopy.state, visualCopy.evidence) || null : null}
            onPress={go('ProgressPhotos')}
          />
        ) : null}
        <NavRow
          icon="battery-charging-outline"
          label="Recovery"
          sub={joinSep(recoveryCopy.state, recoveryCopy.evidence) || null}
          onPress={go('Recovery')}
        />
      </NavGroup>

      <View>
        <SectionHead title="Looking back" />
        <NavGroup>
          <NavRow icon="pulse" label="Consistency" onPress={go('Consistency')} />
          <NavRow icon="newspaper-outline" label="Recaps" sub={recapSub} onPress={openRecap} />
          {yearOfLiftsUnlocked ? <NavRow icon="calendar-outline" label="Year of lifts" onPress={go('YearOfLifts')} /> : null}
          {/* Snapshots and the weekly story live in the Coach tab's stack (they are
              not registered in the Progress stack), so they open through the one
              sanctioned cross-tab jump rather than a bare navigate (the F4 dead-tap class). */}
          <NavRow
            icon="book-outline"
            label="Your week"
            sub="Your training, eating, weigh-ins and your coach's decision, in one place."
            onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'WeeklyStory')}
          />
          <NavRow
            icon="time-outline"
            label="Snapshots"
            sub="Automatic safety copies from before each app update"
            onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'Snapshots')}
          />
        </NavGroup>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: pv.space.lg },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.md },
  sectionTitle: { flexShrink: 1 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.md, marginTop: pv.space.sm },
  strengthText: { flex: 1, minWidth: 0 },
  tight: { marginTop: pv.space.xs },
  tightBlock: { marginTop: pv.space.sm },
  gap: { marginTop: pv.space.md },
  action: { marginTop: pv.space.xs, alignSelf: 'flex-start' },
  rule: { height: StyleSheet.hairlineWidth },
  note: { borderRadius: pv.round.panel, padding: pv.space.lg, gap: pv.space.xs },
  pbCard: { borderRadius: pv.round.panel, padding: pv.space.lg, gap: pv.space.xs, minHeight: pv.hit.min },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: pv.space.xl, rowGap: pv.space.md, marginTop: pv.space.sm },
  stat: { flexGrow: 1, flexBasis: 140, gap: pv.space.hair },
  // The ring drops under the figure when the pair does not fit the cell (large text), never over the next stat.
  statFigure: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: pv.space.sm, rowGap: pv.space.xs },
  // A text action lines up with the heading above it: its own side padding is pulled back.
  linkAction: { marginLeft: -pv.space.md },
});
