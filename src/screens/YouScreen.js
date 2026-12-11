/**
 * Coach home.
 *
 * Historical file/route name kept as YouScreen/You for navigation stability,
 * but the visible tab is now Coach. This is the coaching hub: every
 * destination is a clear Volyume flow with its own guardrails.
 *
 * LOC-866 (LOC-855 piece 9, owner brief section 7): built to the approved Coach
 * frame (`Approved-Coach.png`, `src/preview/b/coach/Home.js`) from the shared parts
 * (Page, Type, Button, Card, NavRow, SectionLabel), top to bottom:
 *   - the status block: "Current training status", the verdict read from the latest
 *     decision, the review it comes from, and the one solid "View coaching review"
 *     button (lib/coachHomeCopy.js; neutral under calm mode, an open ED flag, a positive
 *     screening score and a failed read);
 *   - one grey panel row: the weekly check-in with its real status or due day, or this
 *     week's decision once it exists, with whether the plan changed;
 *   - Your week, Past decisions and the one Progress row (LOC-978, render pass 2, C2: the approved
 *     frame keeps the row that opens the Progress tab as well as the tab itself; it holds none of
 *     Progress's figures and its line fails closed, lib/coachHomeCopy.js `progressRowDetail`);
 *   - Your coaching setup, Safety checks, Community and profile (compact hairline rows).
 * The Today weigh-in trend door (`focusWeightTrend`) is routed to the Progress tab by
 * navigation/shellRouting.js, so Coach never receives it.
 */
import { useState, useCallback, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useScrollToTop } from '@react-navigation/native';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import ScreenHeader from '../components/ScreenHeader';
import Page from '../components/Page';
import Type from '../components/Type';
import Card from '../components/Card';
import Button from '../components/Button';
import { AttentionLine } from '../components/States';
import CoachingSetupCard from '../components/CoachingSetupCard';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import { resolveCoachingCardMode, snoozeCoachingCard } from '../lib/coachingSetup';
import { NavRow } from '../components/NavRow';
import SectionLabel from '../components/SectionLabel';
import { SkeletonCard } from '../components/Skeleton';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import {
  getAllWorkouts,
  getCoachOutputHistory,
  getLatestCheckin,
  getMorningWeightsLast14Days,
  getOpenEdPatternFlag,
} from '../lib/database';
import { logError } from '../lib/errorLog';
import { GOAL_LABELS, PHASE_LABELS } from '../lib/coachingGoals';
import { buildCoachLedger, CHECKIN_OPEN_LINE } from '../lib/coachLedger';
import { completedDecisionsFrom, splitCoachDecisions } from '../lib/coachDecision';
import { localWeekStartMs, localDayKey } from '../lib/dayKey';
import { WELLBEING_KEY } from '../lib/wellbeing';
import { deriveSafetyState } from '../lib/safetyState';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import {
  buildCoachHomeCopy, decisionVerdictLine, checkinDueLine, limitationsLine, progressRowDetail,
  COMMUNITY_TARGET, PROGRESS_TARGET, PROGRESS_ROW_LABEL, PROFILE_ROW_LABEL, PROFILE_ROW_SUB,
  YOUR_WEEK_ROW_SUB, TARGETS_ROW_SUB, GOAL_LOCK_ROW_SUB, WELLBEING_ROW_SUB,
} from '../lib/coachHomeCopy';

// D231: how many of the latest coach outputs are read to find this week's
// decision and the most recent past one (completed ones only).
const DECISION_HISTORY_LIMIT = 8;

// D231: the slot the This week card holds while the first read settles (the
// card is 40 dp of icon inside 16 dp of padding each side, about 74 dp).
const CARD_SKELETON_HEIGHT = 74;

// D231: the This week card's line once this week's decision exists.
const THIS_WEEK_DECISION_TITLE = "This week's decision";

// D231 lead review: a person with an earlier completed decision is past their
// first check-in, so the card never says "First check-in" to them. Until this
// week's check-in is open they read the line the old Weekly check-in row gave
// them (`latestReview` branch), which is neutral under calm mode and an ED flag.

// UK short date (DD/MM/YYYY) for the pending-coach-decision title, which sits
// in a narrow card and wrapped to a second line with the long-form date
// (founder D13.1, 2026-07-09). Same en-GB locale as every other date on this
// screen, just the default numeric format instead of day/month/year options.
// R2-7 (remediation 2026-07-11, founder device walk build 2684): the check-in
// row's date fact reads as a calm British day-and-month line ("19 July"), not a
// numeric DD/MM/YYYY. It titles a one-line NavRow subtitle now that the
// explanatory sentence lives on WeeklyCheckInScreen (where it was already
// conveyed in full), so the row sits level with its one-line siblings.
function formatShortDate(ms) {
  if (!ms) return null;
  try {
    return new Date(Number(ms)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  } catch (_) {
    return null;
  }
}

function profileFocusLine(profile = {}) {
  const safeProfile = profile || {};
  const phase = PHASE_LABELS[safeProfile.trainingPhase] || null;
  const goal = GOAL_LABELS[safeProfile.trainingGoal] || null;
  const days = Number(safeProfile.daysPerWeek);
  return [
    phase,
    goal && goal !== 'Not competing' ? goal : null,
    Number.isFinite(days) && days > 0 ? `${days} days a week` : null,
    // D231 lead review: the owner-approved shape, "Building · 4 days a week"
    // (the app's own separator and plain words, no slash).
  ].filter(Boolean).join(' \u00B7 ');
}

function parseCheckinDay(rawPrefs) {
  try {
    const prefs = rawPrefs ? JSON.parse(rawPrefs) : null;
    return Number.isFinite(prefs?.checkinDay) ? prefs.checkinDay : 0;
  } catch (_) {
    return 0;
  }
}

function localMidnightMs(ms = Date.now()) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function buildPendingCoachCopy(readiness) {
  if (!readiness) {
    return {
      title: 'First check-in not open yet',
      body: 'Keep logging your morning weight and training as normal. Your first check-in opens once you have logged enough days of morning weights.',
    };
  }
  if (readiness.edSuppressed) {
    return {
      title: readiness.unlockDateMs
        ? `First check-in ${formatShortDate(readiness.unlockDateMs)}`
        : 'First check-in not open yet',
      body: 'Volyume is keeping this calm and will not push weigh-in counts here. Use the check-in when it opens.',
    };
  }
  if (!readiness.firstWeightAt) {
    return {
      title: 'First check-in starts after your first morning weight',
      body: "Log your first morning weight on the Today tab. Your coach will not change your targets until there are enough weigh-ins to go on.",
    };
  }
  const rows = readiness.ledger?.rows || [];
  const weighInsReady = rows.find(r => r.key === 'weighIns')?.done === true;
  const daysReady = rows.find(r => r.key === 'days')?.done === true;
  const unlockIsTodayOrPast = readiness.unlockDateMs != null
    && readiness.unlockDateMs <= localMidnightMs();
  if (unlockIsTodayOrPast && weighInsReady && daysReady) {
    return {
      // D231: the This week card reads "Check-in is open" (it was the Weekly
      // check-in row's "Weekly check-in is open").
      title: CHECKIN_OPEN_LINE,
      open: true,
      body: "Answer the weekly check-in and your coach will make this week's decision. Until then, your targets stay the same.",
    };
  }
  if (daysReady && !weighInsReady) {
    return {
      title: 'First check-in needs more morning weights',
      body: 'Keep logging your morning weight. A few more and there will be enough for your first weekly review, since one morning on its own moves about too much to tell you anything.',
    };
  }
  return {
    title: readiness.unlockDateMs
      ? `First check-in ${formatShortDate(readiness.unlockDateMs)}`
      : 'First check-in not open yet',
    body: 'Keep logging your morning weight and training. Your coach waits until there are enough weigh-ins before changing your targets.',
  };
}

export default function YouScreen({ navigation }) {
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): the setup card sits at the top until coaching is set up; the rest
  // of the tab stays available (non-blocking).
  const coachingSetUp = useCoachingSetUp();
  // `tier` left this selector with the retired Partners row (blueprint
  // section 1, entry point 2): it was read only to pass through to the
  // partner hook, and nothing on this screen consults tier now (fully-free
  // product, D137).
  const { user, userProfile } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
  })));
  // D231: this week's completed decision (null until one exists for the week)
  // and the most recent completed decision from an earlier week.
  const [thisWeekDecision, setThisWeekDecision] = useState(null);
  const [pastDecision, setPastDecision] = useState(null);
  const [coachReadiness, setCoachReadiness] = useState(null);
  // False until the first read settles (success or failure), so the This week
  // card never flashes a state ("First check-in not open yet") that the read is
  // about to replace with this week's decision.
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // The permanent way into coaching setup: full unless "Not now" applies
  // (src/lib/coachingSetup.js). null until the read resolves, so no flash.
  const [coachingCardMode, setCoachingCardMode] = useState(null);
  // LOC-742 Step 8 (suggestion S7): how many limitations are applied. null until
  // read, and null again on a failed read, so the Coach home draws the
  // Injuries and limitations line only when one is actually recorded.
  const [limitationCount, setLimitationCount] = useState(null);
  useFocusEffect(useCallback(() => {
    if (!user?.id) return undefined;
    let alive = true;
    if (coachingSetUp) return undefined;
    resolveCoachingCardMode(user.id, 'coach_home').then((next) => { if (alive) setCoachingCardMode(next); });
    return () => { alive = false; };
  }, [user?.id, coachingSetUp]));
  const t = useTheme();

  // D231: the screen scrolls to the top on a re-tap of the tab (it was the
  // Progress tab's). The Today weigh-in trend door (`focusWeightTrend`) is routed
  // to the Progress tab by navigation/shellRouting.js, so Coach never receives it.
  const scrollRef = useRef(null);
  useScrollToTop(scrollRef);

  useFocusEffect(useCallback(() => {
    let alive = true;
    async function load() {
      if (!user?.id) {
        setLoadError(false);
        setCoachReadiness(null);
        return;
      }
      try {
        const [
          workoutsResult,
          historyResult,
          weightsResult,
          prefsResult,
          edFlagResult,
          wellbeingResult,
        ] = await Promise.allSettled([
          getAllWorkouts(user.id),
          // D231: the latest outputs; the COMPLETED ones decide this week's
          // card and the Past decisions row (lib/coachDecision.js).
          getCoachOutputHistory(user.id, DECISION_HISTORY_LIMIT),
          // FOUNDER DECISION (fully free, no tier split): these four used to
          // read Free as an empty/absent placeholder; they run unconditionally
          // now, for everyone.
          getMorningWeightsLast14Days(user.id),
          AsyncStorage.getItem('@volyume_notification_prefs'),
          getOpenEdPatternFlag(user.id),
          AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified'),
        ]);
        if (!alive) return;
        const history = historyResult.status === 'fulfilled' ? historyResult.value : [];
        // An output is a decision only once the check-in it was built from
        // exists for the same week (coachDecision.js, PM-06). A failed
        // check-in read is a failed load, never a quiet "no decision".
        let decisions = [];
        let decisionsFailed = false;
        if (historyResult.status === 'fulfilled') {
          try {
            decisions = await completedDecisionsFrom(history, (weekStart) => getLatestCheckin(user.id, weekStart));
          } catch (e) {
            decisionsFailed = true;
            logError('YouScreen.decisions', e, { userId: user?.id, reloadKey });
          }
        }
        if (!alive) return;
        const failed = [workoutsResult, historyResult].some((r) => r.status === 'rejected') || decisionsFailed;
        if (failed) {
          logError('YouScreen.load', new Error('coach_hub_partial_load_failed'), {
            reloadKey,
            workouts: workoutsResult.status,
            history: historyResult.status,
            decisions: decisionsFailed ? 'rejected' : 'fulfilled',
          });
        }
        const workouts = workoutsResult.status === 'fulfilled' ? workoutsResult.value : [];
        const weights = weightsResult.status === 'fulfilled' ? weightsResult.value : [];
        const checkinDay = parseCheckinDay(prefsResult.status === 'fulfilled' ? prefsResult.value : null);
        const wellbeing = wellbeingResult.status === 'fulfilled' ? (wellbeingResult.value || 'unspecified') : 'read_failed';
        const edFlag = edFlagResult.status === 'fulfilled' ? edFlagResult.value : 'read_failed';
        const completed = (workouts || []).filter(w => !!(w.isCompleted ?? w.is_completed));
        // X11 (cross-surface consistency audit 2026-07-30): was a rolling
        // trailing-7-day window; every "this week" weigh-in count now shares
        // the same Monday-anchored boundary (dayKey.js) as CoachOutputScreen.
        const weekAgo = localWeekStartMs();
        // D93 (review B finding 1): distinct mornings, matching the engine's
        // per-day credit and the ledger label.
        const weighIns7d = new Set(
          (weights || [])
            .filter(w => Number.isFinite(Number(w.loggedAt ?? w.logged_at)) && Number(w.loggedAt ?? w.logged_at) >= weekAgo)
            .map(w => localDayKey(Number(w.loggedAt ?? w.logged_at)))
        ).size;
        const firstWeightAt = weights.length
          ? Math.min(...weights.map(w => w.loggedAt ?? w.logged_at ?? Infinity))
          : null;
        // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
        const safety = deriveSafetyState({ mode: wellbeing, edFlag, scoffScore: userProfile?.scoffScore });
        const edSuppressed = safety.suppressed || safety.scoffPositive;
        // FOUNDER DECISION (fully free, no tier split): the ledger runs for
        // everyone now, not only Pro.
        const ledger = buildCoachLedger({
          weighIns7d,
          completedSessions: completed.length,
          firstWeightAt: Number.isFinite(firstWeightAt) ? firstWeightAt : null,
          checkinDay,
          edFlagOpen: edSuppressed,
        });
        if (historyResult.status === 'fulfilled' && !decisionsFailed) {
          const split = splitCoachDecisions(decisions);
          setThisWeekDecision(split.thisWeek);
          setPastDecision(split.past);
        }
        setCoachReadiness({
          ledger,
          unlockLabel: ledger.unlockLabel,
          unlockDateMs: ledger.unlockDate ? ledger.unlockDate.getTime() : null,
          firstWeightAt: Number.isFinite(firstWeightAt) ? firstWeightAt : null,
          edSuppressed,
        });

        // LOC-742 Step 8 (S7): the Coach home names the limitations line only
        // when one is recorded. Local read, failure leaves it hidden.
        try {
          const { loadCapabilityState } = require('../lib/capability/store');
          const cap = await loadCapabilityState(user.id);
          if (alive) {
            setLimitationCount(cap?.unavailable ? null : (cap.baseline?.length || 0) + (cap.episodes?.length || 0));
          }
        } catch (_) {
          if (alive) setLimitationCount(null);
        }
        setLoadError(failed);
        setLoaded(true);
      } catch (e) {
        if (alive) {
          logError('YouScreen.load', e, { userId: user?.id, reloadKey });
          setLoadError(true);
          setLoaded(true);
        }
      }
    }
    load();
    return () => { alive = false; };
  }, [user?.id, reloadKey, userProfile]));

  const profileFocus = profileFocusLine(userProfile);
  const pendingCoachCopy = buildPendingCoachCopy(coachReadiness);
  // The state is known and clear only once the read settled without a failure and neither calm mode,
  // an open ED flag nor a positive screening score applies (the same verdict buildPendingCoachCopy
  // and the Progress row used). Until then nothing here judges the person's training or weight.
  const suppressed = !coachReadiness || !!coachReadiness.edSuppressed || loadError;
  const latestDecision = thisWeekDecision || pastDecision;
  const homeCopy = buildCoachHomeCopy(latestDecision, { suppressed });

  // The one panel row under the status: this week's decision once it exists (and whether the plan
  // changed), else the weekly check-in with its real status or due day. Neutral under calm mode and
  // an open ED flag (buildPendingCoachCopy owns that rule for a first check-in; the due day is a day
  // count only).
  let panelLabel = 'Weekly check-in';
  let panelDetail;
  if (thisWeekDecision) {
    panelLabel = THIS_WEEK_DECISION_TITLE;
    panelDetail = decisionVerdictLine(thisWeekDecision, { suppressed });
  } else if (pendingCoachCopy.open === true) {
    panelDetail = pendingCoachCopy.title;
  } else if (pastDecision) {
    panelDetail = checkinDueLine(coachReadiness?.ledger?.unlockDate) || 'Not open yet';
  } else {
    panelDetail = pendingCoachCopy.title;
  }
  const openThisWeek = () => {
    if (thisWeekDecision) {
      navigation.navigate('CoachOutput', thisWeekDecision?.weekStart ? { weekStart: thisWeekDecision.weekStart } : undefined);
    } else {
      navigation.navigate('WeeklyCheckIn');
    }
  };

  // LOC-858: the button opens the week the block advertises. It used to open
  // the review with no week, which reads the current (incomplete) week.
  const reviewWeek = latestDecision?.weekStart;
  const reviewWeekParams = Number.isFinite(Number(reviewWeek)) && Number(reviewWeek) > 0
    ? { weekStart: Number(reviewWeek) }
    : undefined;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <Page scrollRef={scrollRef} header={<ScreenHeader title="Coach" />} testID="coach-home">
        {!coachingSetUp && coachingCardMode ? (
          <CoachingSetupCard surface="coach_home"
            variant="coach"
            mode={coachingCardMode}
            onPress={() => navigation.navigate('CoachingSetup')}
            onNotNow={() => { if (user?.id) snoozeCoachingCard(user.id); setCoachingCardMode('compact'); }}
          />
        ) : null}

        {/* DD113 (design-consistency-audit-2026-08-06): a slim degrade-in-place line above the rest of the
            screen, which keeps rendering underneath it, so a load failure never blocks the coaching nav. */}
        {loadError ? (
          <AttentionLine actionLabel="Try again" onAction={() => setReloadKey((n) => n + 1)}>
            Could not refresh Coach. Your saved profile stays unchanged.
          </AttentionLine>
        ) : null}

        {coachingSetUp ? (
          <View style={styles.status} testID="coach-status">
            <Type role="eyebrow" tone="muted">{homeCopy.eyebrow}</Type>
            <Type role="subject" accessibilityRole="header" style={styles.statusTitle}>{homeCopy.title}</Type>
            {homeCopy.sub ? <Type role="sub" tone="muted">{homeCopy.sub}</Type> : null}
            <View style={styles.statusAction}>
              <Button title={homeCopy.action} onPress={() => navigation.navigate('CoachReview', reviewWeekParams)} />
            </View>
          </View>
        ) : null}

        {user?.id && !loaded ? (
          <SkeletonCard height={CARD_SKELETON_HEIGHT} />
        ) : (
          <Card padding="md" style={styles.panel}>
            <NavRow
              first
              inPanel
              icon={thisWeekDecision ? 'coach' : 'calendar'}
              label={panelLabel}
              sub={panelDetail}
              onPress={openThisWeek}
              accessibilityLabel={thisWeekDecision ? "Open this week's coaching decision" : (panelDetail ? `Weekly check-in. ${panelDetail}` : 'Weekly check-in')}
            />
          </Card>
        )}

        <View style={styles.rows}>
          <NavRow
            first
            label="Your week"
            sub={YOUR_WEEK_ROW_SUB}
            onPress={() => navigation.navigate('WeeklyStory')}
          />
          {pastDecision ? (
            <NavRow
              label="Past decisions"
              onPress={() => navigation.navigate('CoachHeldHistory')}
            />
          ) : null}
          {/* C2 (render pass 2): the approved Coach frame keeps this row beside the Progress tab. Its line
              names only what the tab shows and fails closed (S15): the quiet words until the state is
              known and clear, so "body" and "photos" are never said under calm mode, an open ED flag, a
              positive screening score or a failed read. */}
          {coachingSetUp ? (
            <NavRow
              label={PROGRESS_ROW_LABEL}
              sub={progressRowDetail({ known: !!coachReadiness && !loadError, suppressed })}
              onPress={() => navigateCrossTab(navigation, PROGRESS_TARGET.tab, PROGRESS_TARGET.screen)}
            />
          ) : null}
        </View>

        {/* FOUNDER DECISION (fully free, no tier split): the coaching setup renders for everyone.
            Coaching-first onboarding (founder brief 2026-10-19): until it is set up the card at the
            top is the way in. "Goal and phase" carries the focus line (phase, goal, days a week). */}
        {coachingSetUp ? (
          <View style={styles.section}>
            <SectionLabel variant="title" heading>Your coaching setup</SectionLabel>
            <NavRow
              first
              label="Goal and phase"
              sub={profileFocus || null}
              onPress={() => navigation.navigate('ProGoalSetup')}
            />
            <NavRow
              label="Nutrition targets"
              sub={TARGETS_ROW_SUB}
              onPress={() => navigation.navigate('NutritionTargets')}
            />
            {limitationsLine(limitationCount) ? (
              // Suggestion S7: only when one is recorded.
              <NavRow
                label="Injuries and limitations"
                sub={limitationsLine(limitationCount)}
                onPress={() => navigation.navigate('HowYouTrain')}
              />
            ) : null}
          </View>
        ) : null}

        {/* W-8 / C5-P7-07 (D96): this section is tier-blind and reachable without coaching set up: both rows
            are guardrail INPUTS (the SCOFF score the safety system reads, the ED-pattern threshold), and
            YouScreen is the ONLY route to WellbeingCheckScreen. No screen, question, score, threshold, flag
            or floor is changed by its wording. */}
        <View style={styles.section}>
          <SectionLabel variant="title" heading>Safety checks</SectionLabel>
          <NavRow
            first
            label="Goal lock"
            sub={GOAL_LOCK_ROW_SUB}
            onPress={() => navigation.navigate('GoalLockConsent', { editMode: true })}
          />
          <NavRow
            label="Wellbeing check"
            sub={WELLBEING_ROW_SUB}
            onPress={() => navigation.navigate('WellbeingCheck')}
          />
          {/* F-123 (LOC-876, owner s6): the calm-mode control joins the two safety rows so every safety
              control is in one visible place. The row opens Coaching settings; the switch and its
              behaviour stay there unchanged. The section order stays as approved (loadState guard). */}
          <NavRow
            label="Calmer coaching"
            sub="Turn calm mode on or off"
            onPress={() => navigation.navigate('SettingsCoaching')}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel variant="title" heading>Community and profile</SectionLabel>
          <NavRow
            first
            label="Community"
            onPress={() => navigateCrossTab(navigation, COMMUNITY_TARGET.tab, COMMUNITY_TARGET.screen)}
          />
          <NavRow
            label={PROFILE_ROW_LABEL}
            sub={PROFILE_ROW_SUB}
            onPress={() => navigation.navigate('Settings')}
          />
        </View>
      </Page>
    </SafeAreaView>
  );
}

const S = redesignTokens.space;
const styles = StyleSheet.create({
  safe: { flex: 1 },
  status: { paddingTop: S.xs },
  statusTitle: { marginTop: S.xs, marginBottom: S.sm },
  statusAction: { marginTop: S.lg, marginBottom: S.lg },
  panel: { marginTop: S.xs, paddingVertical: S.xs },
  rows: { marginTop: S.md },
  section: { marginTop: S.xl },
});
