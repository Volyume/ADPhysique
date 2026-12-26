import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import EngineLog from '../components/EngineLog';
import EmptyState from '../components/EmptyState';
import Card from '../components/Card';
import Page, { Divider } from '../components/Page';
import Type from '../components/Type';
import Icon from '../components/Icon';
import { NavRow, NavGroup } from '../components/NavRow';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { getCoachOutputHistory, getOpenEdPatternFlag } from '../lib/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WELLBEING_KEY } from '../lib/wellbeing';
import { buildScorecard } from '../lib/coachOutcome';
import { callOutcome } from '../lib/coachCallOutcome';
import { readSetStepFacts } from '../lib/coachSetStepFacts';
import { SkeletonCard } from '../components/Skeleton';
import { logError } from '../lib/errorLog';
import { deriveSafetyState, withholdsFiguresWiderChain } from '../lib/safetyState';
import useRaisedSafety from '../hooks/useRaisedSafety';
import useSafetyState from '../hooks/useSafetyState';
import useDeficitHold from '../hooks/useDeficitHold';
import { readDeficitHold, reviewShown } from '../lib/deficitHold';
import { isApplied } from '../lib/coachApply';
import { trainingRow, calorieRow, dietBreakRow, RECOVERY_WEEK_SET_LABEL } from '../lib/coachDecisionLabels';
import { readTrainingAsDrawn } from '../lib/coachOutput/readTrainingAsDrawn';
import { COACH_OFFERED_APPLY_KEY_FOR, readOfferedApplyKeys } from '../lib/home/unseenCoachChange';
import { localWeekStartMs } from '../lib/dayKey';
import { formatWeekRange } from '../lib/checkinDerive';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import { COACHING_HISTORY_TITLE } from '../lib/coachHomeCopy';
import useHideNumbers from '../hooks/useHideNumbers';
import { coverFigures } from '../lib/hideNumbers';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// "7 Sep": the range line under it ("Mon 7 Sep – Sun 13 Sep", the weekly check-in's own
// formatWeekRange) carries the days.
function formatWeekStart(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

function weekRange(ms) {
  return ms ? formatWeekRange(new Date(ms)) : '';
}

// `drawn`: how this week's own decision is drawn now ({ weekStart, live, autonomy }), and the kept offer record, which
// names the one week it belongs to.
// `outcomeOf(week, decision, held)`: what came of a listed decision, in one sentence, or null (coachCallOutcome.js).
function buildDecisionRows(week, energyUnit = 'kcal', drawn = null, outcomeOf = () => null) {
  const rows = [];

  // An outcome is only ever given for a change that was applied, so the line says so first.
  const withOutcome = (row, decision) => {
    const outcome = outcomeOf(week, decision);
    return outcome ? { ...row, outcome: `Applied. ${outcome}` } : row;
  };

  const calories = calorieRow(week, energyUnit);
  if (calories?.detail) rows.push(withOutcome({ type: 'changed', icon: 'check', ...calories }, 'calories'));

  const dietBreak = dietBreakRow(week);
  if (dietBreak) rows.push({ type: 'changed', icon: 'check', ...dietBreak });

  const training = trainingRow(week, {
    live: drawn?.weekStart === week.weekStart ? drawn.live : null,
    autonomy: drawn?.autonomy,
    offered: readOfferedApplyKeys(drawn?.offeredRaw, week.weekStart),
  });
  if (training) rows.push(withOutcome({ type: 'changed', icon: 'check', ...training }, 'training'));

  if (week.deloadSuggested && week.deloadNote) {
    rows.push(withOutcome({
      type: 'changed',
      icon: 'moon',
      label: isApplied(week, 'deload') ? RECOVERY_WEEK_SET_LABEL : 'Take a recovery week',
      detail: week.deloadNote,
    }, 'deload'));
  }

  for (const d of (week.heldDecisions ?? [])) {
    rows.push({
      type: 'held',
      icon: 'pause',
      label: null,
      detail: d.reason,
      outcome: outcomeOf(week, 'held', d),
    });
  }

  return rows;
}

// C5-P35-06 (D96): the empty state's guaranteed-bounce check-in CTA is gone, so
// the empty state routes nowhere. F-139 / F-122 (LOC-866): the screen navigates
// again, to two places: each week's own decision (CoachOutput for that week) and
// the methodology page ("How your coach decides", source held_decisions).
export default function CoachHeldHistoryScreen({ navigation }) {
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile, energyUnit } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    energyUnit: s.energyUnit,
  })));
  const hideNumbers = useHideNumbers();
  const [savedWeeks, setWeeks] = useState([]);
  const [drawn, setDrawn] = useState(null);
  // S1: the FULL unfiltered history drives the outcomes and the scorecard (the
  // displayed `weeks` is filtered for cards only). `suppress` hides the S1
  // additions under an open ED flag / calm mode.
  const [savedHistory, setHistoryFull] = useState([]);
  // Under 18 or a low BMI: each past review reads as the weekly review itself would show it now.
  const deficitHeld = useDeficitHold(navigation);
  // A week whose one line was a step its screen did not make has nothing to list.
  const weeks = savedWeeks.map((w) => reviewShown(w, deficitHeld))
    .filter((w) => w.adjustments?.steps?.change || buildDecisionRows(w, energyUnit, drawn).length > 0);
  const historyFull = savedHistory.map((w) => reviewShown(w, deficitHeld));
  const [loadedSuppress, setSuppress] = useState(false);
  // Read again whenever the screen is come back to. It only ever adds to the verdict taken with the history below.
  const safetyNow = useSafetyState(user?.id);
  const suppress = useRaisedSafety(user?.id).edFlag || loadedSuppress || (safetyNow.known && safetyNow.suppressed); // item 42
  // Weight and food: the wider gate (a positive Wellbeing check, under 18 or a low BMI as well). Withheld until known.
  const [loadedWithheld, setWithheld] = useState(true);
  const figuresWithheld = suppress || loadedWithheld || !userProfile || !!deficitHeld
    || (safetyNow.known && withholdsFiguresWiderChain(safetyNow));
  const [setStepFacts, setSetStepFacts] = useState(() => new Map());
  const [loadedAt, setLoadedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  // A failed read is said as one (D255): never the "No entries yet" claim.
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const t = useTheme();

  useEffect(() => {
    let cancelled = false;

    const failClosed = (error) => {
      if (cancelled) return;
      if (error) logError('CoachHeldHistory.load', error, { hasUser: !!user?.id });
      setLoadFailed(!!error);
      setSuppress(true);
      setWithheld(true);
      setHistoryFull([]);
      setWeeks([]);
      setLoading(false);
    };

    async function load() {
      if (!user?.id) {
        failClosed();
        return;
      }
      // ED-safety, fail CLOSED: the outcome loop + scorecard are trend-adjacent,
      // so a FAILED flag/wellbeing read suppresses them (never shows over a
      // possibly-open flag). A sentinel 'read_failed' reads as suppress.
      try {
        const [history, edFlag, wellbeing] = await Promise.all([
          getCoachOutputHistory(user.id),
          getOpenEdPatternFlag(user.id).catch(() => 'read_failed'),
          // Fail closed: read wellbeing raw so a genuine failure is
          // distinguishable from 'unspecified'. getWellbeingMode swallows
          // failures to 'unspecified', which would fail OPEN here.
          AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
        ]);
        // This week's decision is drawn against the plan as it stands, as the Coach tab draws it.
        const current = history.find((w) => w.weekStart === localWeekStartMs() && w.hasEnoughData !== false);
        const autonomy = userProfile?.coachAutonomy ?? 'collaborative';
        const live = current ? await readTrainingAsDrawn(current, { userId: user.id, profile: userProfile, autonomy }) : null;
        const offeredRaw = await AsyncStorage.getItem(COACH_OFFERED_APPLY_KEY_FOR(user.id)).catch(() => null);
        // Everything an outcome needs is read before the first draw, so no line arrives late and moves the list.
        const [stepFacts, holdReason] = await Promise.all([
          readSetStepFacts(user.id, history),
          readDeficitHold(user.id, { userProfile }).then((h) => h.reason).catch(() => 'read_failed'),
        ]);
        if (cancelled) return;
        setSetStepFacts(stepFacts);
        setLoadedAt(Date.now());
        setDrawn({ weekStart: current?.weekStart ?? null, live, autonomy, offeredRaw });
        // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
        const safety = deriveSafetyState({ mode: wellbeing, edFlag, scoffScore: userProfile?.scoffScore });
        setSuppress(safety.suppressed);
        setWithheld(withholdsFiguresWiderChain(safety) || !!holdReason);
        setHistoryFull(history);
        const withData = history.filter(w => {
          const hasHeld = Array.isArray(w.heldDecisions) && w.heldDecisions.length > 0;
          const hasChanged = w.adjustments?.calories?.change ||
            (w.adjustments?.training?.signal && w.adjustments.training.signal !== 'hold') ||
            w.adjustments?.steps?.change ||
            w.deloadSuggested ||
            w.appliedAdjustments?.calories ||
            w.appliedAdjustments?.dietBreakReturn ||
            w.appliedAdjustments?.dietBreak;
          return hasHeld || hasChanged;
        });
        setWeeks(withData);
        setLoadFailed(false);
        setLoading(false);
      } catch (e) {
        failClosed(e);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [user?.id, attempt, userProfile]);

  // Suppressed -> null, so the outcome lines + scorecard render nothing.
  const outcomeOf = (week, decision, held = null) => callOutcome({
    week, history: historyFull, decision, held, nowMs: loadedAt,
    stepFacts: setStepFacts.get(week.weekStart), suppressed: suppress, figuresWithheld,
  });
  // The count is of weight trends, so it follows the weight and food gate.
  const scorecard = figuresWithheld ? null : buildScorecard(historyFull);

  const isEmpty = !loading && !loadFailed && weeks.length === 0;
  const totalDecisions = weeks.reduce((n, w) => n + buildDecisionRows(w, energyUnit, drawn).length, 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom', 'left', 'right']}>
      <Page header={<BackHeader title={COACHING_HISTORY_TITLE} />}>
        <Type role="sub" tone="muted">
          Every weekly coaching decision, what changed, what stayed the same, and why.
        </Type>

        {/* S1 the coach's scorecard (the track record). Hidden under ED/calm
            suppression and below the minimum sample; counts only, no body data. */}
        {scorecard != null && (
          <Type role="label" style={styles.scorecard}>
            Weeks you applied the change and your weight trend was on target the following week: {scorecard.onTarget} of {scorecard.of}.
          </Type>
        )}

        {/* Recent engine adaptations and rep-regression warnings, moved
            from the retired Athlete Hub dashboard. */}
        <View style={styles.log}>
          <EngineLog userId={user?.id} />
        </View>

        {loading && (
          <View style={styles.skeletons}>
            <SkeletonCard height={110} />
            <SkeletonCard height={110} />
            <SkeletonCard height={110} />
          </View>
        )}

        {!loading && loadFailed && (
          <EmptyState
            icon="alert"
            title="Could not load your coaching history"
            text="Your coaching decisions are safe on this phone."
            actionLabel="Try again"
            onAction={() => { setLoading(true); setLoadFailed(false); setAttempt((n) => n + 1); }}
          />
        )}

        {/* C5-P35-06 (D96): the "Start check-in" CTA was a guaranteed bounce
            on day 0 - the first check-in needs five days of data, so the tap
            always landed on the check-in's own "needs more data" gate,
            contradicting the sentence directly above it. The empty state now
            states the unlock condition instead of routing to a gate. The
            check-in gate itself is untouched. */}
        {/* Round 2 (V-100): the empty state is the kit panel's content, not a floating headline and paragraph. */}
        {isEmpty && (
          <Card padding="lg" style={styles.week}>
            <EmptyState
              icon="calendar"
              title="No entries yet"
              text="After your first weekly check-in, each week's decisions will appear here, including what stayed the same. You can check in any time: a check-in now keeps your targets the same while your coach builds a baseline from a few days of training and weigh-ins."
              compact
            />
          </Card>
        )}

        {/* Design audit 2026-12-19 (#36): the count heads the list it counts, instead of trailing it as an orphan line. */}
        {totalDecisions > 0 && (
          <Type role="detail" tone="muted" style={styles.count}>
            {totalDecisions} decision{totalDecisions !== 1 ? 's' : ''} across {weeks.length} week{weeks.length !== 1 ? 's' : ''}
          </Type>
        )}

        {weeks.map((week, wi) => {
          const rows = buildDecisionRows(week, energyUnit, drawn, outcomeOf).map((row) => ({
            ...row,
            label: coverFigures(hideNumbers, row.label),
            detail: coverFigures(hideNumbers, row.detail),
            outcome: coverFigures(hideNumbers, row.outcome),
          }));
          return (
            <Card key={week.weekStart ?? wi} padding="lg" style={styles.week}>
              {/* F-139: the week header is the way into that week's decision, so
                  the Coach home's old direct door to a past decision is kept. */}
              <NavRow
                first
                inPanel
                label={`Week of ${formatWeekStart(week.weekStart)}`}
                sub={weekRange(week.weekStart)}
                accessibilityLabel={`Week of ${formatWeekStart(week.weekStart)}, ${weekRange(week.weekStart)}. Opens that week's decision`}
                onPress={() => navigateInStackOrCrossTab(navigation, 'ProfileTab', 'CoachOutput', { weekStart: week.weekStart })}
              />
              {rows.map((row, ri) => (
                <View key={ri}>
                  <Divider inPanel />
                  <View
                    style={styles.decisionRow}
                    accessible
                    accessibilityLabel={
                      (row.label ? `${row.label}. ${row.detail}` : `Stayed the same. ${row.detail}`)
                      + (row.outcome ? ` ${row.outcome}` : '')
                    }
                  >
                    <Icon name={row.icon} role="inline" color={t.colors.textMuted} />
                    <View style={styles.decisionCopy}>
                      {row.label ? <Type role="label">{row.label}</Type> : null}
                      <Type role="detail" tone="muted" style={row.label ? styles.decisionDetail : null}>{row.detail}</Type>
                      {row.outcome ? (
                        <Type role="detail" tone="muted" style={styles.decisionDetail}>{row.outcome}</Type>
                      ) : null}
                    </View>
                  </View>
                </View>
              ))}
            </Card>
          );
        })}

        {/* F-122: the third door to the methodology page, for a reader who has just
            seen what stayed the same and wants to know why. */}
        <View style={styles.methodology}>
          <NavGroup>
            <NavRow
              first
              label="How your coach decides"
              onPress={() => navigateInStackOrCrossTab(navigation, 'ProfileTab', 'Methodology', { source: 'held_decisions' })}
            />
          </NavGroup>
        </View>
      </Page>
    </SafeAreaView>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scorecard: { marginTop: S.md },
  log: { marginTop: S.md },
  skeletons: { gap: S.md, marginTop: S.md },
  week: { marginTop: S.md },
  decisionRow: { flexDirection: 'row', alignItems: 'flex-start', columnGap: S.sm, paddingVertical: S.md },
  decisionCopy: { flex: 1, minWidth: 0 },
  decisionDetail: { marginTop: S.xs },
  count: { marginTop: S.md },
  methodology: { marginTop: S.xl },
});
