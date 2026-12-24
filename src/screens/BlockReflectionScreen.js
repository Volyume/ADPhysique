/**
 * BlockReflectionScreen: the Block review (LOC-868, F-245).
 *
 * The approved frame: header "Block review" with a back control (it replaces the
 * old second "Done" button), the block name as the eyebrow, the facts as stats,
 * "What got stronger" as hairline rows, then what the block showed and the best
 * session, and ONE solid primary, "Choose next block". The narrative no longer
 * restates the stats (sessions, sets, total weight, duration are shown once, as
 * stats); it keeps what the stats do not say: the weekly climb and the most
 * logged exercise. A duration is "55 min" everywhere, the estimated-max tooltip
 * is written once beside "What got stronger", and dates are the app's one date
 * format.
 *
 * Competitor audit D2, section 4 (2026-12-24), same sections and look: "What got
 * stronger" reads each lift's change across the block and names the lifts that
 * did not move; "What your coach changed, and why" lists the decisions that were
 * applied; one line says workouts done against planned; and "Your next block"
 * says what continuing with adjustments would do, before "Choose next block". The
 * facts and their rules are in lib/blockReviewSections.js. Each is best effort: a
 * part that cannot be read is left out and the rest stands as it was.
 */
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useSafetyState from '../hooks/useSafetyState';
import useReturnToTab from '../hooks/useReturnToTab';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import Numeral from '../components/Numeral';
import Page from '../components/Page';
import { NavRow, NavGroup } from '../components/NavRow';
import ScreenHeader from '../components/ScreenHeader';
import SectionLabel from '../components/SectionLabel';
import Type from '../components/Type';
import LabelValueRow, { LabelValuePair } from '../components/LabelValueRow';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { getBlockReflectionData } from '../lib/database';
import { safeDate, safeToFixed } from '../lib/safeFormat';
import { SkeletonCard } from '../components/Skeleton';
import { selection as hapticSelection } from '../lib/haptics';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
import { withholdsFiguresWiderChain } from '../lib/safetyState';
import { kg, loadTotal, minutes } from '../lib/format';
import { coachChanges, strengthSection, loadBlockReviewFacts, loadNextBlock } from '../lib/blockReviewSections';
import { formatDate, formatDateRange, formatCount, joinSep, plural } from '../lib/displayFormat';
import { redesignTokens } from '../styles/theme';

const S = redesignTokens.space;
const NBSP = '\u00a0';

// The app's one date format ("1 Jun 2026"). A malformed/legacy ms value (bad
// restore/sync, EP-23/UI-11) is guarded to an omitted date, never "NaN".
// Each date is one unbreakable unit, so a long line wraps between dates.
function dateText(ms) {
  const d = safeDate(ms);
  if (!d) return '';
  return formatDate(d, 'short-year').replace(/ /g, NBSP);
}

// What the stats do not say. The sessions, sets, total weight and duration
// sentences are gone (F-245): they restated the stat tiles above them.
// FB-17 (D96): the comparison runs first week vs last BUILD week
// (database.getBlockReflectionData), so the climb line is reachable and the down
// branch does not hedge about a week the app knows for certain was the deload.
export function buildNarrative(data) {
  const { meso, tonnageDelta, topExercise } = data;
  const name = meso?.name ?? 'this block';
  const lines = [];

  if (tonnageDelta !== null && tonnageDelta !== undefined) {
    if (tonnageDelta > 5) {
      lines.push(`The weight you lifted each week climbed ${tonnageDelta}% from your first week to your last training week.`);
    } else if (tonnageDelta < -5) {
      lines.push('You lifted less in total in your last training week than in your first, which can happen after a hard stretch.');
    } else {
      lines.push('Total lifted stayed consistent across the block.');
    }
  }

  if (topExercise) {
    lines.push(`${topExercise} was your most-logged exercise this block.`);
  }

  if (lines.length === 0) {
    lines.push(`Block "${name}" is finished.`);
  }

  return lines;
}

// Figures side by side; stacked one per row from 1.3x text so labels never collide.
function StatGrid({ items }) {
  const stacked = useStackAtLargeText();
  return (
    <View style={[styles.statGrid, stacked && styles.statGridStacked]}>
      {items.map((item) => (
        <View key={item.label} style={[styles.stat, stacked && styles.statStacked]}>
          <Numeral>{item.value}</Numeral>
          <View style={styles.statLabelRow}>
            <Type role="detail" tone="muted" style={styles.statLabel}>{item.label}</Type>
            {item.tooltip ? <InfoTooltip text={item.tooltip} /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

// A section title (with an optional help control beside it).
function Section({ title, tooltip = null, note = null, children }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionTop}>
        <View style={styles.sectionHead}>
          <SectionLabel variant="title" heading style={styles.sectionTitle}>{title}</SectionLabel>
          {tooltip ? <InfoTooltip text={tooltip} /> : null}
        </View>
        {note ? <Type role="detail" tone="muted">{note}</Type> : null}
      </View>
      {children}
    </View>
  );
}

const PR_TYPE_LABELS = {
  '1rm_estimate': 'Est. max',
  heaviest_weight: 'Heaviest weight',
  most_reps: 'Most reps',
};

export default function BlockReflectionScreen({ navigation, route }) {
  // Live theme (src/hooks/useTheme.js), so the page follows a theme change with no restart.
  const t = useTheme();
  const live = {
    panel: { backgroundColor: t.colors.surface },
    ruled: { borderTopColor: redesignTokens.color.lineInPanel },
  };
  const { mesocycleId } = route.params ?? {};
  // Opened from Train, this screen sits in Coach's stack: Back returns to where the person was.
  useReturnToTab(navigation, route);
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, units, energyUnit } = useAppStore(useShallow(s => ({
    user: s.user,
    units: s.units,
    energyUnit: s.energyUnit,
})));
  // Starts withheld and reads again on focus: it decides only whether a calorie change is listed below.
  const safety = useSafetyState(user?.id);
  const [data, setData] = useState(null);
  // Stage 8: the stored Block Ledger's per-muscle story.
  const [ledgerRows, setLedgerRows] = useState([]);
  // lib/blockReviewSections.js: undefined while it is read (the lifts wait for it, so they never swap), null when it cannot be.
  const [facts, setFacts] = useState(undefined);
  const [nextBlock, setNextBlock] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const loadRequestRef = useRef(0);

  useEffect(() => {
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, mesocycleId]);

  async function loadData() {
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    const isCurrentRequest = () => loadRequestRef.current === requestId;

    if (!user?.id || !mesocycleId) {
      setData(null);
      setLoadError(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const d = await getBlockReflectionData(user.id, mesocycleId);
      if (!isCurrentRequest()) return;
      setData(d);
      setFacts(undefined);
      setNextBlock(null);
      loadFacts(isCurrentRequest);
      let storedLedger = null;
      // Stage 8 (§3.6): the block's stored ledger, muscle by muscle, in
      // the coach's own delta-composed words. Best-effort: the summary
      // renders without it.
      try {
        // eslint-disable-next-line global-require
        const { getAllMesocyclesForUser } = require('../lib/database');
        // eslint-disable-next-line global-require
        const { buildLedgerReflectionRows } = require('../lib/blockExplain');
        // C6 P9-01 (D97): a block the user switched away from never had
        // its ledger computed, so this summary showed no rows for ever.
        // Compute-if-absent; idempotent, refuses unfinished blocks, and
        // the stale-evidence hold applies at the real gap.
        try {
          // eslint-disable-next-line global-require
          const { computeAndStoreBlockLedger } = require('../lib/blockLedgerRunner');
          // eslint-disable-next-line global-require
          const store = require('../store/useAppStore').default;
          const st = store.getState();
          await computeAndStoreBlockLedger(user.id, mesocycleId, {
            userProfile: st.userProfile ?? null, tier: st.tier ?? 'free',
          }).catch(() => null);
        } catch (_) { /* best effort */ }
        const mesos = await getAllMesocyclesForUser(user.id);
        const meso = mesos.find((m) => m.id === mesocycleId);
        const ledger = meso?.blockLedger ? JSON.parse(meso.blockLedger) : null;
        // C6 M-13 (D97-24): the adaptive ledger rationales are COACHING
        // output and the identical rows are deliberately Pro-gated on
        // PlansScreen - Free must not read them here either (free/pro
        // gating is binary, Section 2). Free keeps the reflection's
        // training facts; the coach's per-muscle story is Pro's.
        // Fully free product (D137): the ledger rows show for everyone.
        if (isCurrentRequest()) setLedgerRows(buildLedgerReflectionRows(ledger));
        storedLedger = ledger;
      } catch (_e) { if (isCurrentRequest()) setLedgerRows([]); }
      loadNextBlockSection(storedLedger, isCurrentRequest);
    } catch (_) {
      if (!isCurrentRequest()) return;
      setData(null);
      setLoadError(true);
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }

  // Neither is waited for: the page stands without them.
  async function loadFacts(isCurrentRequest) {
    let next = null;
    try {
      next = await loadBlockReviewFacts(user.id, mesocycleId);
    } catch (_) { next = null; }
    if (isCurrentRequest()) setFacts(next);
  }

  async function loadNextBlockSection(ledger, isCurrentRequest) {
    try {
      // eslint-disable-next-line global-require
      const st = require('../store/useAppStore').default.getState();
      const next = await loadNextBlock(user.id, mesocycleId, {
        userProfile: st.userProfile ?? null, tier: st.tier ?? 'free', ledger,
      });
      if (isCurrentRequest()) setNextBlock(next);
    } catch (_) { /* the choice itself is still one tap away */ }
  }

  const narrative = data ? buildNarrative(data) : [];
  if (facts?.workouts) narrative.unshift(facts.workouts);
  const strength = facts ? strengthSection(facts.lifts, units) : null;
  const coach = facts ? coachChanges({
    ...facts.coach, energyUnit, figuresWithheld: withholdsFiguresWiderChain(safety) || facts.deficitHeld,
  }) : null;
  const weeks = data?.meso?.plannedWeeks ?? data?.meso?.planned_weeks;
  const dateLine = data?.startDate
    ? joinSep(
      data.endDate ? formatDateRange(dateText(data.startDate), dateText(data.endDate)) : dateText(data.startDate),
      weeks ? `${weeks} weeks` : null,
    )
    : '';

  // COMP-005: this analytic screen gains the story as its front door.
  // RecapStory used to be a ProgressStack route and this screen is
  // ProfileStack, so the bare navigate was silently dropped and the
  // block recap was inert (D95, AUDIT-ROUTES 6 row 2). D231 (batch 4):
  // the Progress tab is gone and RecapStory is registered in this
  // stack, so it is a plain in-stack push and Back returns here.
  // Round 2 (V-101, W-043): the story door is a row in a panel under the facts it retells (the same NavRow every
  // list uses), not a boxed action in the header beside Back.
  const playStory = () => { hapticSelection(); navigation.navigate('RecapStory', { variant: 'block', mesocycleId, blockName: data.meso?.name }); };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'left', 'right']}>
      <Page
        header={<ScreenHeader variant="stack" title="Block review" onBack={() => navigation.goBack()} />}
      >
        {loading && (
          <View style={styles.skeletons}>
            <SkeletonCard height={100} />
            <SkeletonCard height={160} />
            <SkeletonCard height={140} />
          </View>
        )}

        {!loading && loadError && (
          <EmptyState
            icon="warning-outline"
            title="Could not load block summary"
            text="Your workouts are safe. This is a loading problem, not lost data."
            actionLabel="Try again"
            onAction={loadData}
            compact
          />
        )}

        {!loading && !loadError && !data && (
          <EmptyState
            icon="calendar-outline"
            title="Nothing to show yet"
            text="This block does not have any logged workouts yet."
            // FB-18 (D96): MesocycleBuilder cannot start a block; the Train
            // tab's block card is the only place that decision lives.
            actionLabel="Choose your next block"
            onAction={() => navigateCrossTab(navigation, 'PlansTab', 'Plans')}
            compact
          />
        )}

        {data && (
          <>
            {/* The block name is the eyebrow; its dates are the quiet line under it. */}
            <View style={styles.titleBlock}>
              <SectionLabel>{data.meso?.name ?? 'Training block'}</SectionLabel>
              {dateLine ? <Type role="detail" tone="muted">{dateLine}</Type> : null}
            </View>

            {/* The facts and the narrative share one filled panel. */}
            <View style={[styles.panel, styles.factsPanel, live.panel]}>
            <StatGrid items={[
              { value: formatCount(data.totalSessions), label: 'Workouts done' },
              // WAVE-A-FINDINGS.md UNIT_DEFECT (:262): the store's units, never a hard-coded kg.
              { value: loadTotal(data.tonnage, units), label: 'Total weight lifted', tooltip: GLOSSARY.tonnage },
            ]}
            />
            <StatGrid items={[
              { value: formatCount(data.totalSets), label: 'Working sets', tooltip: GLOSSARY.workingSets },
              ...(data.avgDuration > 0 ? [{ value: minutes(data.avgDuration), label: 'Avg workout' }] : []),
            ]}
            />

            <View style={[styles.narrative, live.ruled]}>
              {narrative.map((line, i) => (
                <Type key={i} role="body" tone="muted">{line}</Type>
              ))}
            </View>
            </View>

            <View style={styles.storyDoor}>
              <NavGroup>
                <NavRow first label="Play story" accessibilityLabel="Play story" onPress={playStory} />
              </NavGroup>
            </View>

            {/* FB-16 (D96): these rows are the best estimated max per exercise
                WITHIN this block (database.js's blockBestByExercise), never
                compared against a prior block, a prior best or any record
                store. On a first block every row is by construction a
                first-ever performance, the same set the logger deliberately
                refuses to call a record ("logged as your starting point",
                Wave A A1). The note says what the rows are; no PR maths
                touched. The estimated-max gloss is written once, here. */}
            {strength ? (
              <Section title="What got stronger" tooltip={GLOSSARY.estMax} note="First week to last training week: your estimated max, or your best reps where there is no weight">
                <View style={[styles.panel, live.panel]}>
                  {strength.rows.map((row, i) => (
                    <View key={`${row.name}-${i}`} style={i > 0 ? [styles.ruled, live.ruled] : null}>
                      {/* The range has its own line, so a long lift name never pushes the change onto a line of its own. */}
                      <LabelValuePair
                        spoken={`${row.name}, ${row.range}, ${row.change}`}
                        label={(
                          <View style={styles.liftCopy}>
                            <Type role="label">{row.name}</Type>
                            <Type role="detail" tone="muted">{row.range}</Type>
                          </View>
                        )}
                        value={<Numeral compact>{row.change}</Numeral>}
                      />
                    </View>
                  ))}
                  {strength.lines.map((line, i) => (
                    <View key={line} style={i > 0 || strength.rows.length > 0 ? [styles.ruled, live.ruled] : null}>
                      <Type role="body" tone="muted" style={styles.ledgerLine}>{line}</Type>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}

            {/* No lift was trained often enough in the block to show a change (or the records could not be read):
                the best figures, as before, and never called a change. */}
            {facts !== undefined && !strength && data.prs?.length > 0 && (
              <Section title="What got stronger" tooltip={GLOSSARY.estMax} note="Your best estimated max per lift in this block">
                <View style={[styles.panel, live.panel]}>
                {data.prs.map((pr, i) => {
                  const recordType = pr.recordType ?? pr.record_type;
                  const name = pr.exerciseName ?? pr.exercise_name;
                  // The estimated max is what the section says; only another kind of record is named on its row.
                  const typeLabel = recordType === '1rm_estimate' ? null : (PR_TYPE_LABELS[recordType] ?? recordType);
                  return (
                    <View key={i} style={i > 0 ? [styles.ruled, live.ruled] : null}>
                      <LabelValueRow
                        label={joinSep(name, typeLabel)}
                        value={kg(pr.value, { units, maxDp: 1, fallback: safeToFixed(pr.value, 1) })}
                      />
                    </View>
                  );
                })}
                </View>
              </Section>
            )}

            {coach?.rows.length > 0 && (
              <Section title="What your coach changed, and why">
                <View style={[styles.panel, live.panel]}>
                  {coach.rows.map((row, i) => (
                    <View key={row.key} style={[styles.coachRow, i > 0 && styles.ruled, i > 0 && live.ruled]}>
                      <View style={styles.coachCopy}>
                        <Type role="label">{row.label}</Type>
                        {row.detail ? <Type role="detail" tone="muted">{row.detail}</Type> : null}
                      </View>
                      <Type role="detail" tone="muted">{safeDate(row.at) ? formatDate(safeDate(row.at), 'short').replace(/ /g, NBSP) : ''}</Type>
                    </View>
                  ))}
                  {coach.more > 0 ? (
                    <View style={[styles.ruled, live.ruled]}>
                      <Type role="detail" tone="muted" style={styles.ledgerLine}>
                        {`Plus ${coach.more} more ${plural(coach.more, 'change')} in this block.`}
                      </Type>
                    </View>
                  ) : null}
                </View>
              </Section>
            )}

            {/* Stage 8 (§3.6): what each muscle's block showed and what the
                next block does differently, in the coach's own words. */}
            {ledgerRows.length > 0 && (
              <Section title="What this block showed">
                <View style={[styles.panel, live.panel]}>
                  {ledgerRows.map((row, i) => (
                    <View key={row.muscle} style={i > 0 ? [styles.ruled, live.ruled] : null}>
                      <Type role="body" tone="muted" style={styles.ledgerLine}>{row.rationale}</Type>
                    </View>
                  ))}
                </View>
              </Section>
            )}

            {data.bestSession?.volume > 0 && (
              <View style={[styles.bestSession, styles.panel, live.panel]}>
                <LabelValueRow
                  label={joinSep('Best workout', dateText(data.bestSession.startedAt))}
                  value={loadTotal(data.bestSession.volume, units)}
                />
              </View>
            )}

            {/* The same proposal Train's "See why" shows, before the choice it is about. */}
            {nextBlock ? (
              <Section title="Your next block" note="What continuing with adjustments would do. Running the plan again keeps the same targets as last time.">
                <View style={[styles.panel, live.panel]}>
                  {nextBlock.title ? <Type role="label" style={styles.ledgerLine}>{nextBlock.title}</Type> : null}
                  {nextBlock.lines.map((line, i) => (
                    <View key={line} style={i > 0 || nextBlock.title ? [styles.ruled, live.ruled] : null}>
                      <Type role="body" tone="muted" style={styles.ledgerLine}>{line}</Type>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}

            {/* FB-18 (D96): the old copy told the user to "take a few days of
                lighter activity to recover" on the day they finished a
                recovery week as the block's final week. MesocycleBuilder is
                read-only and has no create action, so the decision lives on
                the Train tab's block card, where the Home block sheet already
                sends it. F-245: this is the screen's ONE solid primary. */}
            {facts?.current === false ? null : (
            <View style={styles.next}>
              <Card>
                <Type role="body" tone="muted">
                  Your recovery week is done, so the next step is choosing your next block. Nothing starts on its own.
                </Type>
              </Card>
              <Button
                title="Choose next block"
                variant="primary"
                // A7 (certification 2026-09-05): one cross-tab call does the whole jump, exactly as
                // the empty-state action above does; no goBack followed by a timer on a dead route.
                onPress={() => navigateCrossTab(navigation, 'PlansTab', 'Plans')}
                accessibilityLabel="Choose next block"
              />
            </View>
            )}
          </>
        )}
      </Page>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  skeletons: { gap: S.md },
  titleBlock: { gap: S.xs },
  statGrid: { flexDirection: 'row', columnGap: S.lg },
  statGridStacked: { flexDirection: 'column', rowGap: S.md },
  stat: { flex: 1, gap: S.xs },
  statStacked: { flex: 0 },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: S.xs },
  statLabel: { flexShrink: 1 },
  narrative: { gap: S.sm, paddingTop: S.lg, borderTopWidth: StyleSheet.hairlineWidth },
  // One filled panel per section (kit radius and inset), rows split by an
  // in-panel hairline.
  panel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, paddingHorizontal: S.lg, overflow: 'hidden' },
  factsPanel: { marginTop: S.sectionGap, paddingVertical: S.lg, gap: S.lg },
  ruled: { borderTopWidth: StyleSheet.hairlineWidth },
  section: { marginTop: S.sectionGap, gap: S.headingGap },
  sectionTop: { gap: S.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', columnGap: S.xs },
  sectionTitle: { flexShrink: 1 },
  ledgerLine: { paddingVertical: S.sm },
  // The coaching log's row (components/EngineLog.js): what changed, its reason under it, the day at the right.
  coachRow: { flexDirection: 'row', alignItems: 'flex-start', columnGap: S.sm, paddingVertical: S.sm },
  coachCopy: { flex: 1, minWidth: 0, gap: S.xs },
  liftCopy: { gap: S.xs },
  bestSession: { marginTop: S.sectionGap },
  storyDoor: { marginTop: S.sectionGap },
  next: { marginTop: S.sectionGap, gap: S.lg },
});
