/**
 * MesocycleBuilderScreen: the "Training blocks" screen (F-396).
 *
 * Despite the file and route name (`MesocycleBuilder`, kept so deep links and
 * every navigate() call keep working) this is NOT a builder: it is a read-only
 * list of the active block and past blocks, with tonnage bars. Blocks are
 * created by the plan flow (`activatePlanWithBlock`, 6 weeks), never here.
 */
import { useState, useCallback, useMemo } from 'react';
import useReturnToTab from '../hooks/useReturnToTab';
import {
  View, StyleSheet, useWindowDimensions,
} from 'react-native';
import ClampedName from '../components/ClampedName';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import SectionLabel from '../components/SectionLabel';
import SectionHeader from '../components/SectionHeader';
import { NavRow, NavGroup } from '../components/NavRow';
import { SegmentBar } from '../components/WorkoutMarks';
import { safeDate, safeFormatDate } from '../lib/safeFormat';
import { BLOCK_PLANNED_WEEKS } from '../lib/mesocycle';
import { blockWeekFacts, readPosition, weekByWorkouts } from '../lib/blockWeek';
import SvgBarSparkline from '../components/SvgBarSparkline';
import { useFocusEffect } from '@react-navigation/native';

import { colors, spacing, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SkeletonCard } from '../components/Skeleton';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import {
  getAllMesocycles, getAllWorkouts, getCompletedWorkoutSets, getExerciseLookup,
  getActivePlan, getRoutinesForPlan,
} from '../lib/database';
import { logError, logWarn } from '../lib/errorLog';
import { calculateTonnage } from '../lib/algorithms';
import { setMapsFor } from '../lib/sessionReport';
import { computeRecoveryEMAs } from '../lib/recoveryEMA';
import { planHeadingName } from '../lib/planDisplay';
import { focusName, recoveryReading } from '../lib/trainDisplay';
import Type from '../components/Type';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { loadIn, unitLabel } from '../lib/format';
import { gymUnitFor } from '../lib/gymLoad';
import { navigateCrossTab } from '../navigation/navigateCrossTab';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default function MesocycleBuilderScreen({ navigation, route }) {
  // C9: opened across tabs (Consistency), Back returns to the tab the person came from.
  useReturnToTab(navigation, route);
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user } = useAppStore(useShallow(s => ({
    user: s.user,
  })));
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js). Memoised
  // because this screen renders a FlashList (renderItem runs once per row).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const [mesocycles, setMesocycles] = useState([]);
  const [activePlan, setActivePlanData] = useState(null);  // coach/manual-built plan
  const [activeStats, setActiveStats] = useState(null);   // { tonnageBars, recovery, deload }
  const [loaded, setLoaded] = useState(false);
  // WAVE-A-FINDINGS.md STATE_DEFECT (:162-176): every catch below used to
  // silently reset state to []/null with no error flag exposed to render,
  // so a transient DB read failure painted the "Your training blocks start
  // here" / "No block running yet" EmptyState exactly as if the user had
  // never trained -- a load FAILURE read as a confirmed empty account.
  // Mirrors PlansScreen.js's EP-09/P-06 loadError pattern: each loader now
  // reports success/failure, loadAll flags loadError if any of the three
  // failed, and the render layer shows a retryable error state instead of
  // the empty-account copy when there is genuinely nothing to fall back on.
  const [loadError, setLoadError] = useState(false);

  useFocusEffect(useCallback(() => {
    if (user?.id) loadAll();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]));

  async function loadAll() {
    try {
      const results = await Promise.all([loadMesocycles(), loadActiveStats(), loadActivePlan()]);
      setLoadError(results.some(ok => ok === false));
    } finally {
      setLoaded(true);
    }
  }

  async function loadMesocycles() {
    if (!user?.id) return true;
    try {
      const mine = await getAllMesocycles(user.id);
      setMesocycles(mine);
      return true;
    } catch (e) {
      logError('MesocycleBuilderScreen.loadMesocycles', e, { userId: user.id });
      return false;
    }
  }

  async function loadActivePlan() {
    if (!user?.id) return true;
    try {
      const plan = await getActivePlan(user.id);
      if (!plan) { setActivePlanData(null); return true; }
      const routines = await getRoutinesForPlan(plan.id).catch(() => []);
      setActivePlanData({ ...plan, workoutCount: routines.length });
      return true;
    } catch (_) {
      setActivePlanData(null);
      return false;
    }
  }

  // WAVE-A-FINDINGS.md AUTHORITY_DEFECT (Class C, :109-160): this used to
  // also compute evaluateAutoReg/predictDeloadWeek (src/lib/mesocycle.js)
  // from a 4-workout post-session feedback window and feed ActiveMesoDash-
  // board's deload advisory banner -- an independent, ungated second
  // recovery/deload judgement that could disagree with the authoritative
  // blockAdvisor.getBlockAdvice decision on the Train tab (which reads
  // weekly check-ins) and leaked adaptive coaching copy to Free (no tier
  // check existed on this path). Removed per the change plan; the lib
  // functions in mesocycle.js are left in place (production-unreferenced,
  // a standing D37 founder-triage item) -- only this call site and its
  // JSX are gone. Tonnage bars and recovery EMA (factual display, class A)
  // are unaffected.
  async function loadActiveStats() {
    if (!user?.id) return true;
    try {
      const [mesoRows, workouts, sets, lookup] = await Promise.all([
        getAllMesocycles(user.id),
        getAllWorkouts(user.id),
        getCompletedWorkoutSets(user.id),
        // D218 (founder order 2026-10-03, audit F-8 part 2 and P34): the shared
        // lookup (unfiltered, survivor-aware) says each logged set's exercise
        // type and load semantics. Best-effort, as the library read was: it
        // only refines tonnage, so a read failure must not take the whole
        // block dashboard down. A null lookup reads every set as total weight
        // and reps, the plain totals.
        getExerciseLookup().catch(() => null),
      ]);
      const active = mesoRows.find(m => m.isActive === 1 || m.isActive === true);
      if (!active?.startDate) { setActiveStats(null); return true; }

      const startMs = new Date(active.startDate).getTime();
      const totalWeeks = blockWeekFacts(active).totalWeeks;
      const position = await readPosition(user.id);

      // Per-week tonnage since start
      const tonnageBars = Array.from({ length: totalWeeks }, (_, wk) => {
        const wkStart = startMs + wk * WEEK_MS;
        const wkEnd   = wkStart + WEEK_MS;
        const wkSets = sets.filter(s => {
          const at = s.createdAt ?? s.created_at ?? 0;
          return at >= wkStart && at < wkEnd;
        });
        const currentWeek = getCurrentWeek(active, position);
        // D107-2 and D218: per-hand sets count x2, assistance is excluded, and
        // a distance or duration set (metres or seconds in the weight column)
        // is not kilograms, each by the set's own exercise.
        const maps = setMapsFor(wkSets, lookup);
        return {
          value: Math.round(calculateTonnage(wkSets, maps.exerciseTypeById, maps.loadSemanticsById)),
          label: `W${wk + 1}`,
          frontColor: wk + 1 === active.deloadWeek ? colors.border
            : wk + 1 === currentWeek ? colors.primary
            : colors.primaryDim,
        };
      });

      // Recovery EMA from completed workouts with feedback
      const completed = workouts.filter(w => w.isCompleted ?? w.is_completed ?? false);
      const recovery = computeRecoveryEMAs(completed);

      setActiveStats({ tonnageBars, recovery, active, position });
      return true;
    } catch (e) {
      logWarn('MesocycleBuilderScreen.loadActiveStats', e?.message);
      setActiveStats(null);
      return false;
    }
  }

  // Wave 2 (cross-surface-consistency-audit-2026-07-30): this used to be its
  // own differenceInWeeks calculation -- one of FOUR independent date
  // formulas the audit found answering "which week am I in" across the app.
  // Now shares getBlockStatus's DST-safe day maths (mesocycle.js) so this
  // screen can never disagree with Today/Train/Consistency about which week
  // "now" falls in. getBlockStatus already falls back to week 1 for a
  // malformed/unparseable startDate (EP-23/UI-11), so no separate NaN guard
  // is needed. Clamped to totalWeeks for display, matching the previous
  // behaviour (an overdue block still reads as its final week here rather
  // than "Week 8 of 6"); getBlockStatus's own unclamped currentWeek/status is
  // how overdue blocks are actually detected elsewhere (blockAdvisor).
  // The week is the one the person's workouts are in (blockWeek.weekByWorkouts), as on every other screen.
  function getCurrentWeek(mesocycle, position) {
    if (!mesocycle?.startDate) return 1;
    const { currentWeek, totalWeeks } = weekByWorkouts(blockWeekFacts(mesocycle), position, mesocycle.id);
    return Math.min(Math.max(currentWeek, 1), totalWeeks);
  }

  // Stage 1 (2026-08-09): a block past its recovery week is finished and
  // awaiting the user's next-block decision; this screen must not read
  // "Week 6 of 6 · recovery week" for ever (the same honesty rule as
  // BlockShapeCard's finished state).
  function isBlockFinished(mesocycle) {
    if (!mesocycle?.startDate) return false;
    return !!blockWeekFacts(mesocycle).awaitingDecision;
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Training blocks" /></PageHeader>
      <FlashList
        // The active block is the open header; "Past blocks" are hairline rows below it.
        data={mesocycles.filter(m => !(m.isActive === 1 || m.isActive === true))}
        keyExtractor={m => m.id}
        contentContainerStyle={[styles.list, { paddingHorizontal: t.screenPadding }]}
        ListHeaderComponent={
          <>
            {activeStats?.active ? (() => {
              // The approved Training blocks: eyebrow, name, week line, the segment bar, one action.
              const activeMeso = activeStats.active;
              const currentWeek = getCurrentWeek(activeMeso, activeStats.position);
              const totalWeeks = blockWeekFacts(activeMeso).totalWeeks;
              const finished = isBlockFinished(activeMeso);
              const isDeload = !finished && activeMeso.deloadWeek != null && currentWeek === activeMeso.deloadWeek;
              return (
                <View style={styles.block}>
                  {/* Design audit r8 V-043: name, week and bar sit in one filled panel, the same as the Train programme panel. */}
                  <View style={[styles.currentPanel, { backgroundColor: t.colors.surface }]}>
                  <SectionLabel>Current block</SectionLabel>
                  <ClampedName
                    testID="mesocycle-plan-name"
                    name={planHeadingName(activePlan?.name ?? activeMeso.name)}
                    role="section"
                  />
                  <Type role="sub" tone="muted" style={styles.weekLine}>
                    {finished ? 'Block finished' : `Week ${currentWeek} of ${totalWeeks}${isDeload ? ' · recovery week' : ''}`}
                  </Type>
                  <SegmentBar total={totalWeeks} done={finished ? totalWeeks : currentWeek - 1} current={!finished} />
                  </View>
                  {/* FB-15 (D96): a finished block stays is_active = 1 until the NEXT block is created, so it is
                      neither in Past blocks nor offered a summary; the one screen that answers "what did this
                      block show" is reachable here for the whole decision window it exists to inform. */}
                  {finished ? (
                    <>
                      <NavGroup>
                        <NavRow
                          first
                          label="View block summary"
                          onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'BlockReflection', { mesocycleId: activeMeso.id, returnToTab: 'PlansTab' })}
                        />
                      </NavGroup>
                      <Button
                        variant="primary"
                        title="Choose next block"
                        onPress={() => navigation.navigate('Plans', { focusBlockDecision: Date.now() })}
                        accessibilityLabel="Choose next block, opens the choice on Train"
                      />
                    </>
                  ) : null}
                </View>
              );
            })() : activePlan ? (
              // C5-P11-03 (D96): the block is created with the plan, at a fixed length; there is nothing to set up.
              <View style={styles.block}>
                <SectionLabel>Active plan</SectionLabel>
                <ClampedName testID="mesocycle-plan-name" name={planHeadingName(activePlan.name)} role="subject" />
                <Type role="sub" tone="muted">
                  {`Making a plan active also starts a training block of ${BLOCK_PLANNED_WEEKS} weeks, the last of them a lighter recovery week.`}
                </Type>
              </View>
            ) : null}

            {/* B9: the "Adjust training plan" and "Plans" doors that were here are gone: Train's Manage programme list carries
                Adjust training plan, and the block decision panel and Choose next block are on Train. */}

            {/* The block's weekly load and recovery: plain sections, no card. */}
            {activeStats ? (
              <ActiveMesoDashboard stats={activeStats} currentWeek={getCurrentWeek(activeStats.active, activeStats.position)} />
            ) : null}

            {mesocycles.some(m => !(m.isActive === 1 || m.isActive === true)) ? (
              // Design audit 2026-12-19: the same heading-to-panel gap as Manage programme on Train.
              <View style={styles.pastHead}><SectionHeader title="Past blocks" /></View>
            ) : null}
          </>
        }
        renderItem={({ item: meso, index }) => {
          const dates = meso.startDate && safeDate(meso.startDate)
            ? `${safeFormatDate(meso.startDate, 'MMM d')}${meso.endDate && safeDate(meso.endDate) ? ` · ${safeFormatDate(meso.endDate, 'MMM d')}` : ''}`
            : '';
          const detail = [dates, meso.focus ? focusName(meso.focus) : ''].filter(Boolean).join(' · ');
          // Design audit 2026-12-19: the past blocks read as one panel (slices of it, since the list is
          // virtualised), not one rounded panel per block.
          const pastCount = mesocycles.filter(m => !(m.isActive === 1 || m.isActive === true)).length;
          return (
            <NavGroup style={[index > 0 && styles.sliceRest, index < pastCount - 1 && styles.sliceOpen]}>
              <NavRow
                first={index === 0}
                label={meso.name}
                sub={detail || undefined}
                // BlockReflection is a ProfileStack route and this screen is PlansStack-only, so the bare navigate
                // was silently dropped (D95, AUDIT-ROUTES 5.6 / 6).
                onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'BlockReflection', { mesocycleId: meso.id, returnToTab: 'PlansTab' })}
                accessibilityLabel={`View summary of ${meso.name}`}
              />
            </NavGroup>
          );
        }}
        ListEmptyComponent={
          !loaded ? (
            <View style={styles.skeletonWrap}>
              <SkeletonCard height={120} />
              <SkeletonCard height={72} />
            </View>
          ) : activeStats ? null : loadError ? (
            // WAVE-A-FINDINGS.md STATE_DEFECT (:162-176): a load failure
            // must never be mistaken for a confirmed "no blocks yet"
            // account state, matching PlansScreen.js's EP-09/P-06 pattern.
            // Only shown when there is genuinely nothing to fall back on
            // (gated on !activeStats, same as the empty-account branch it
            // replaces).
            <EmptyState
              icon="cloud-offline-outline"
              title="Could not load your training blocks"
              text="Your training blocks are safe on this phone."
              actionLabel="Try again"
              onAction={loadAll}
              actionAccessibilityLabel="Try loading your training blocks again"
            />
          ) : (
            <EmptyState
              icon="calendar-outline"
              title={activePlan ? 'No block running yet' : 'Your training blocks start here'}
              text={activePlan
                ? 'Your plan is active and ready to train. A training block adds week-by-week tracking on top, and one starts when you activate a plan.'
                : 'Training blocks start when you activate a plan. Activate one to track week-by-week progress across a training phase.'}
              // The same menu Today's and Train's "Choose plan" opens.
              actionLabel="Choose plan"
              onAction={() => navigateCrossTab(navigation, 'PlansTab', 'Plans', { chooseProgramme: Date.now() })}
            />
          )
        }
      />

    </SafeAreaView>
  );
}

// ─── Active block: weekly load and recovery ──────────────────────────────────

// A sibling function-component scope (rendered via ListHeaderComponent), so its own useTheme() call is cleaner than
// threading `t` through. Plain sections under the block header: no card, one muted caption each.
function ActiveMesoDashboard({ stats, currentWeek }) {
  const t = useTheme();
  const { width: winW } = useWindowDimensions();
  // Bars are stored kilograms; they are drawn in the lifter's gym unit (the store's `units`).
  const gymUnit = useAppStore((s) => gymUnitFor(s.units));
  const { tonnageBars, recovery, active } = stats;
  // A bar's fill (not text): the recovery week in the warning tone, this week in amber.
  const barInk = (i) => {
    // Light (audit T-010): one grey scale, no olive. Done weeks are the muted grey, this week the ink, the recovery week the
    // lighter outline grey; dark keeps its warning tone.
    // Design round 5 (V5-013, 2026-12-20): the recovery week is the lighter outline grey in every theme (palette: neutral and amber only, no olive).
    if (i + 1 === active.deloadWeek) return t.colors.border;
    return i + 1 === currentWeek ? t.colors.primary : t.colors.primaryDim;
  };
  const hasTonnage = tonnageBars.some(b => b.value > 0);
  const BAR_GAP = spacing.sm;
  const chartW = Math.max(120, winW - t.screenPadding * 2 - spacing.lg * 2);
  const barW = Math.max(8, Math.floor((chartW - BAR_GAP * Math.max(0, tonnageBars.length - 1)) / Math.max(1, tonnageBars.length)));
  const readings = [
    ['Soreness', recovery.soreness],
    ['Fatigue', recovery.fatigue],
    ['Joints', recovery.joint],
  ].filter(([, v]) => v != null);

  return (
    <View style={styles.dash}>
      {hasTonnage && (
        <View style={styles.tonnageWrap}>
          <SectionHeader title={`Weekly load (${unitLabel(gymUnit)} moved)`} />
          <Card>
          <SvgBarSparkline
            data={tonnageBars.map((b, i) => ({ value: loadIn(b.value, gymUnit), label: b.label, color: barInk(i) }))}
            // Design audit r8 V-043: the bars fill the panel's width (they were a 30 px column each, a third of it).
            width={chartW}
            height={60}
            barWidth={barW}
            barGap={BAR_GAP}
            showLabels
            labelColor={t.colors.textMuted}
          />
          </Card>
        </View>
      )}

      {readings.length > 0 && (
        <View style={styles.recovWrap}>
          {/* O25: scored 1 to 5 with the direction said, as ReadinessCards.js does. */}
          <View style={styles.recovHead}>
            <SectionHeader title="Recovery" />
            <Type role="detail" tone="muted">1 is fresh and 5 is very sore or tired</Type>
          </View>
          <NavGroup>
            {readings.map(([label, value], i) => (
              <NavRow key={label} first={i === 0} label={label} sub={recoveryReading(value)} chevron={false} />
            ))}
          </NavGroup>
        </View>
      )}
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe:  { flex: 1, backgroundColor: colors.background },
  list:  { paddingBottom: spacing.xxl },
  pastHead: { marginBottom: spacing.sm },
  sliceRest: { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  sliceOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  currentPanel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, padding: spacing.lg, gap: spacing.sm },
  block: { gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.lg },
  weekLine: { marginTop: spacing.xs },
  dash: { gap: redesignTokens.space.sectionGap, marginBottom: spacing.lg },
  tonnageWrap: { gap: redesignTokens.space.headingGap },
  recovWrap: { gap: redesignTokens.space.headingGap },
  recovHead: { gap: redesignTokens.space.xs },
  skeletonWrap: { gap: spacing.md },
});

// The one colour-bearing style that moves with the live theme.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
  };
}
