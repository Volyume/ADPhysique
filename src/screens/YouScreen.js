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
 *     week's decision once it exists, with whether the plan changed or a change is waiting to apply;
 *   - Your week and Past decisions. There is no Progress row: Progress is its own tab, so a Coach row
 *     that only opened it was a redundant shortcut (LOC-1118, owner brief section 7: "Remove the
 *     redundant Progress shortcut now that Progress has its own dedicated tab");
 *   - Your coaching setup, then Safety checks (Goal lock, Wellbeing check; LOC-882 D2: Calmer coaching is
 *     reached from Settings, Coaching, as the approved frame has no row for it), then Community and settings
 *     (compact hairline rows).
 * The Today weigh-in trend door (`focusWeightTrend`) is routed to the Progress tab by
 * navigation/shellRouting.js, so Coach never receives it.
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useScrollToTop } from '@react-navigation/native';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import ScreenHeader from '../components/ScreenHeader';
import Page from '../components/Page';
import Type from '../components/Type';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import Card from '../components/Card';
import { COACHING_SETUP_COPY } from '../lib/coachingSetup';
import { trackNow } from '../lib/telemetry/growth';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import useReloadOnPull from '../hooks/useReloadOnPull';
import useCoachingPause, { useResumeCoaching } from '../hooks/useCoachingPause';
import CoachingPausedCard from '../components/CoachingPausedCard';
import { NavRow, NavGroup } from '../components/NavRow';
import {reviewFlags} from '../lib/review/flags';
import AskCoachSheet from '../components/AskCoachSheet';
import useAskCoachOpen from '../hooks/useAskCoachOpen';
import { ASK_COACH_TITLE, COACH_ROW_SUB, COACH_ROW_SUB_EARLIER } from '../lib/askCoach/copy';
import { Dot } from '../components/Indicators';
import { openCommunityDoor } from '../lib/community/communityDoor';
import SectionHeader from '../components/SectionHeader';
import { SkeletonRow } from '../components/Skeleton';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import {
  getAllWorkouts,
  getCoachOutputHistory,
  getLatestCheckin,
  getMorningWeightsLast14Days,
  getNutritionTargets,
  getUserBodyProfile,
  getOpenEdPatternFlag,
} from '../lib/database';
import { rollKeepBuilding } from '../lib/keepBuilding';
import { logError } from '../lib/errorLog';
import { GOAL_LABELS, PHASE_LABELS } from '../lib/coachingGoals';
import { buildCoachLedger, CHECKIN_OPEN_LINE } from '../lib/coachLedger';
import { completedDecisionsFrom, splitCoachDecisions } from '../lib/coachDecision';
import { localWeekStartMs, localDayKey } from '../lib/dayKey';
import { WELLBEING_KEY } from '../lib/wellbeing';
import { deriveSafetyState } from '../lib/safetyState';
import useRaisedSafety from '../hooks/useRaisedSafety';
import useDeficitHold from '../hooks/useDeficitHold';
import { pregnancyIn } from '../lib/bodyAnswers';
import useWeightReadOff from '../hooks/useWeightReadOff';
import { goalNamed } from '../lib/deficitHold';
import { goalLockApplies } from '../lib/goalLockApplies';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { COACH_OFFERED_APPLY_KEY_FOR, readOfferedApplyKeys } from '../lib/home/unseenCoachChange';
import { readTrainingAsDrawn } from '../lib/coachOutput/readTrainingAsDrawn';
import { calorieChangeMade } from '../lib/coachOutput/caloriesAsDrawn';
import {
  buildCoachHomeCopy, trainingVerdict, decisionVerdictLine, decisionNumbersLine, pastReviewLine, decisionAsDrawn, carriedCalorieChange, checkinDueLine, limitationsLine,
  COMMUNITY_TARGET, PROFILE_ROW_LABEL, PROFILE_ROW_SUB,
  YOUR_WEEK_ROW_SUB, TARGETS_ROW_SUB, GOAL_LOCK_ROW_SUB, WELLBEING_ROW_SUB,
  CHECKIN_DONE_LINE,
} from '../lib/coachHomeCopy';
import useHideNumbers from '../hooks/useHideNumbers';
import { coverFigures } from '../lib/hideNumbers';

// D231: how many of the latest coach outputs are read to find this week's
// decision and the most recent past one (completed ones only).
const DECISION_HISTORY_LIMIT = 8;

// D231: the This week card's line once this week's decision exists.
const THIS_WEEK_DECISION_TITLE = "This week's decision";

// D231 lead review: a person with an earlier completed decision is past their
// first check-in, so the card never says "First review" to them. Until this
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

function profileFocusLine(profile = {}, deficitHeld = null) {
  const safeProfile = profile || {};
  const phase = PHASE_LABELS[goalNamed(safeProfile.trainingPhase, deficitHeld)] || null;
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
      title: 'Your first review sets a baseline',
      body: 'Keep logging your morning weight and training as normal. You can check in any time: a check-in now keeps your targets the same while your coach builds your baseline.',
    };
  }
  if (readiness.edSuppressed) {
    return {
      title: readiness.unlockDateMs
        ? `First review ${formatShortDate(readiness.unlockDateMs)}`
        : 'Your first review sets a baseline',
      body: 'Volyume is keeping this calm and will not push weigh-in counts here. Use the check-in whenever you are ready.',
    };
  }
  if (!readiness.firstWeightAt) {
    return {
      title: 'First review starts after your first morning weight',
      body: "Log your first morning weight on the Today tab. Your coach will not change your targets until there are enough weigh-ins to go on.",
    };
  }
  const rows = readiness.ledger?.rows || [];
  const weighInRow = rows.find(r => r.key === 'weighIns');
  const weighInsReady = weighInRow?.done === true;
  const missing = Number(weighInRow?.missing) || 0;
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
      title: 'First review needs more morning weights',
      // Best coach P11: how many more, never "a few".
      body: `${missing === 1 ? '1 more morning weigh-in' : `${missing || 'A few'} more morning weigh-ins`} and there will be enough for your first weekly review, since one morning on its own moves about too much to tell you anything. A check-in now keeps your targets the same.`,
    };
  }
  return {
    title: readiness.unlockDateMs
      ? `First review ${formatShortDate(readiness.unlockDateMs)}`
      : 'Your first review sets a baseline',
    body: 'Keep logging your morning weight and training. A check-in now keeps your targets the same; your coach waits until there are enough weigh-ins before changing them.',
  };
}

export default function YouScreen({ navigation }) {
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): the setup card sits at the top until coaching is set up; the rest
  // of the tab stays available (non-blocking).
  const coachingSetUp = useCoachingSetUp();
  // Lane F6 (N-027): the status card says "Coaching is paused" with its one button while the pause is in effect.
  const coachingPause = useCoachingPause();
  const resumeCoaching = useResumeCoaching();
  // `tier` left this selector with the retired Partners row (blueprint
  // section 1, entry point 2): it was read only to pass through to the
  // partner hook, and nothing on this screen consults tier now (fully-free
  // product, D137).
  const communityUnseen = useAppStore((s) => !!s.community?.unseen);
  const { user, userProfile, energyUnit } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    energyUnit: s.accessibility?.energyUnit ?? 'kcal',
  })));
  // D231: this week's completed decision (null until one exists for the week)
  // and the most recent completed decision from an earlier week.
  const [thisWeekDecision, setThisWeekDecision] = useState(null);
  const [coachOfferedRaw, setCoachOfferedRaw] = useState(null);
  const [pastDecision, setPastDecision] = useState(null);
  // A check-in saved before there was enough data for a review: its output is stored with hasEnoughData false.
  const [checkedInNoReview, setCheckedInNoReview] = useState(false);
  const [loadedReadiness, setCoachReadiness] = useState(null);
  // Item 42 (founder 24 Dec 2026): a score or flag raised since the read below makes this neutral on the same render.
  const raised = useRaisedSafety(user?.id);
  const deficitHeld = useDeficitHold(navigation);
  const weightReadOff = useWeightReadOff();
  const coachReadiness = loadedReadiness && (raised.scoff || raised.edFlag) ? { ...loadedReadiness, edSuppressed: true } : loadedReadiness;
  // Item 20 (founder 24 Dec 2026): the Goal lock page speaks to an aggressive cut, so its row shows only for one.
  const [goalLockShown, setGoalLockShown] = useState(false);
  // False until the first read settles (success or failure), so the This week
  // card never flashes a state ("First review not ready yet") that the read is
  // about to replace with this week's decision.
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  // What the decision screen's training card says of the latest decision, whether or not it has been opened.
  const [trainingDrawn, setTrainingDrawn] = useState(null);
  // The calorie change its Apply makes, after the calorie floor.
  const [caloriesDrawn, setCaloriesDrawn] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [askCoachVisible, setAskCoachVisible] = useState(false);
  const closeAskCoach = useCallback(() => setAskCoachVisible(false), []);
  // LOC-742 Step 8 (suggestion S7): how many limitations are applied. null until
  // read, and null again on a failed read, so the Coach home draws the
  // Injuries and limitations line only when one is actually recorded.
  const [limitationCount, setLimitationCount] = useState(null);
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
        await rollKeepBuilding(user.id);
        const [
          workoutsResult,
          historyResult,
          weightsResult,
          prefsResult,
          edFlagResult,
          wellbeingResult,
          offeredResult,
          targetsResult,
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
          // F-071: the decision screen's offer record (what it drew an Apply for).
          AsyncStorage.getItem(COACH_OFFERED_APPLY_KEY_FOR(user.id)),
          Promise.resolve().then(() => getNutritionTargets(user.id)),
        ]);
        if (!alive) return;
        // A failed targets read cannot rule the cut out, so the row shows.
        setGoalLockShown(goalLockApplies({
          targets: targetsResult.status === 'fulfilled' ? targetsResult.value : null,
          readFailed: targetsResult.status === 'rejected',
          profileGoal: userProfile?.goal,
        }));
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
        setCoachOfferedRaw(offeredResult.status === 'fulfilled' ? offeredResult.value : null);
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
        const safety = deriveSafetyState({ mode: wellbeing, edFlag, scoffScore: userProfile?.scoffScore, pregnancy: pregnancyIn(useAppStore.getState()) });
        const edSuppressed = safety.suppressed || safety.scoffPositive || !!safety.weightReadOff;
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
          // Read before the decision is set, so its line is never drawn first with a change its own screen does not make.
          const shown = split.thisWeek || split.past;
          const training = await readTrainingAsDrawn(shown, {
            userId: user.id, profile: userProfile, autonomy: userProfile?.coachAutonomy ?? 'collaborative',
          });
          const body = Number(shown?.adjustments?.calories?.change)
            ? await Promise.resolve().then(() => getUserBodyProfile(user.id)).catch(() => null) : null;
          if (!alive) return;
          setCaloriesDrawn(shown ? {
            weekStart: shown.weekStart,
            change: calorieChangeMade(shown, {
              nutrition: targetsResult.status === 'fulfilled' ? targetsResult.value : null,
              sex: body?.sex ?? userProfile?.sex ?? null, bodyweightKg: userProfile?.weightKg ?? null,
              bodyFatPercent: userProfile?.bodyFatPct ?? null, bodyFatSource: userProfile?.bodyFatSource ?? null,
            }),
          } : null);
          setTrainingDrawn(training ? { weekStart: shown.weekStart, training } : null);
          setThisWeekDecision(split.thisWeek);
          setPastDecision(split.past);
          setCheckedInNoReview((history || []).some((row) => row?.hasEnoughData === false));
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
          setGoalLockShown(true);
          setLoadError(true);
          setLoaded(true);
        }
      }
    }
    load();
    return () => { alive = false; };
  }, [user?.id, reloadKey, userProfile]));
  useReloadOnPull(() => setReloadKey((k) => k + 1));

  const hideNumbers = useHideNumbers();
  const profileFocus = profileFocusLine(userProfile, deficitHeld);
  // Before the facts are read, the weight read being off already keeps the weigh-in ask out.
  const pendingCoachCopy = buildPendingCoachCopy(coachReadiness ?? (weightReadOff ? { edSuppressed: true } : null));
  // The state is known and clear only once the read settled without a failure and neither calm mode,
  // an open ED flag nor a positive screening score applies (the same verdict buildPendingCoachCopy
  // and the Progress row used). Until then nothing here judges the person's training or weight.
  const suppressed = !coachReadiness || !!coachReadiness.edSuppressed || loadError;
  const latestDecision = thisWeekDecision || pastDecision;
  const homeCopy = buildCoachHomeCopy(latestDecision, {
    suppressed, checkedIn: checkedInNoReview,
    firstReviewDate: coachReadiness?.unlockDateMs != null ? new Date(coachReadiness.unlockDateMs) : null,
  });
  // The latest decision in numbers (owner order 19 Dec 2026): the decision screen's own wording, absent whenever
  // the status verdict is neutral (calm mode, an open ED flag, a positive screening score, a failed read).
  const drawn = (decision) => decisionAsDrawn(decision, {
    autonomy: userProfile?.coachAutonomy ?? 'collaborative', offered: readOfferedApplyKeys(coachOfferedRaw, decision?.weekStart),
    live: trainingDrawn && trainingDrawn.weekStart === decision?.weekStart ? trainingDrawn.training : null,
    calorieChange: caloriesDrawn && caloriesDrawn.weekStart === decision?.weekStart ? caloriesDrawn.change : null,
  });
  // Under 18 or a low BMI a calorie cut from an earlier review no longer stands (the target went back up), so neither line states it.
  const cutUndone = (decision) => !!deficitHeld
    && (carriedCalorieChange(decision) || Number(decision?.adjustments?.calories?.change)) < 0;
  const numbersLine = cutUndone(latestDecision) ? null : decisionNumbersLine(drawn(latestDecision), { suppressed, energyUnit });
  // An earlier review's numbers say whether they were ever applied, from the same state the review's buttons use.
  const decisionLine = thisWeekDecision ? numbersLine : pastReviewLine(numbersLine, drawn(latestDecision), Date.now(), {
    autonomy: userProfile?.coachAutonomy ?? 'collaborative',
    liveWeekStartMs: localWeekStartMs(),
    offered: readOfferedApplyKeys(coachOfferedRaw, latestDecision?.weekStart),
  });

  // The one panel row under the status: this week's decision once it exists (and whether the plan
  // changed), else the weekly check-in with its real status or due day. Neutral under calm mode and
  // an open ED flag (buildPendingCoachCopy owns that rule for a first check-in; the due day is a day
  // count only).
  let panelLabel = 'Weekly check-in';
  let panelDetail;
  if (thisWeekDecision) {
    panelLabel = THIS_WEEK_DECISION_TITLE;
    panelDetail = cutUndone(thisWeekDecision) ? null : decisionVerdictLine(drawn(thisWeekDecision), {
      suppressed,
      autonomy: userProfile?.coachAutonomy ?? 'collaborative',
      liveWeekStartMs: localWeekStartMs(),
      offered: readOfferedApplyKeys(coachOfferedRaw, thisWeekDecision?.weekStart),
    });
  } else if (pendingCoachCopy.open === true) {
    panelDetail = pendingCoachCopy.title;
  } else if (pastDecision) {
    panelDetail = checkinDueLine(coachReadiness?.ledger?.unlockDate) || 'Not open yet';
  } else if (checkedInNoReview && !suppressed) {
    panelDetail = CHECKIN_DONE_LINE;
  } else {
    panelDetail = pendingCoachCopy.title;
  }
  if (loadError && !thisWeekDecision) panelDetail = null;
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

  // "Ask your coach": only with a decision to ask about, never one the safety system has spoken on (no verdict), and only
  // once the sheet's own check has passed for this person.
  const askReview = (reviewFlags.typed || reviewFlags.suggestions) && !suppressed && !deficitHeld &&
    !!user?.id && latestDecision?.reviewEvidence?.owner === user.id;
  const askable = !!user?.id && !suppressed && !deficitHeld && trainingVerdict(latestDecision) !== null;
  const { open: canAskCoach, prepared: askCoachFacts } = useAskCoachOpen(
    navigation, askable ? { surface: 'coach', userId: user.id, decision: drawn(latestDecision) } : null,
  );
  // Withheld while the sheet is open: it stays closed when the row comes back.
  useEffect(() => { if (!canAskCoach) setAskCoachVisible(false); }, [canAskCoach]);

  const weekRows = (first) => (
    <>
      <NavRow
        first={first}
        label="Your week"
        sub={YOUR_WEEK_ROW_SUB}
        onPress={() => navigation.navigate('WeeklyStory')}
      />
      {pastDecision ? (
        <NavRow
          label="Coaching history"
          onPress={() => navigation.navigate('CoachHeldHistory')}
        />
      ) : null}
      {(askReview || canAskCoach) ? (
        <NavRow
          label={ASK_COACH_TITLE}
          sub={thisWeekDecision ? COACH_ROW_SUB : COACH_ROW_SUB_EARLIER}
          onPress={() => askReview ? navigation.navigate('CoachOutput', { weekStart: reviewWeek }) : setAskCoachVisible(true)}
          testID="coach-ask-coach"
        />
      ) : null}
    </>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <Page scrollRef={scrollRef} header={<ScreenHeader title="Coach" />} testID="coach-home">
        {/* F-262: the one place the offer is made. Design audit r8 V-091: until coaching is set up the offer is the
            screen's hero action, the kit primary button, not a quiet row. Same copy and same telemetry as the row had. */}
        {!coachingSetUp ? (
          <Card testID="coach-setup-hero" style={styles.setupHero}>
            <Type role="subject" accessibilityRole="header">{COACHING_SETUP_COPY.gateTitle}</Type>
            <Type role="sub" tone="muted" style={styles.setupText}>Set it up and Coach works from your own targets and plan.</Type>
            <Button
              title={COACHING_SETUP_COPY.title}
              accessibilityLabel="Set up coaching"
              onPress={() => {
                try { trackNow('coaching_setup_started', { entry: 'coach_home' }); } catch (_) { /* telemetry only */ }
                navigation.navigate('CoachingSetup');
              }}
            />
          </Card>
        ) : null}

        {/* DD113 (design-consistency-audit-2026-08-06): a slim degrade-in-place line above the rest of the
            screen, which keeps rendering underneath it, so a load failure never blocks the coaching nav. */}
        {loadError ? (
          <View style={styles.loadNotice}>
            <EmptyState
              compact
              text="Could not refresh Coach. Your saved profile stays unchanged."
              actionLabel="Try again"
              onAction={() => setReloadKey((n) => n + 1)}
            />
          </View>
        ) : null}

        {/* One composed block (owner order 19 Dec 2026): what the coach decided and what to do next. The status,
            the review's date, the decision in numbers, the one primary button, then the weekly check-in row in the
            same panel as the lists below. Kit pass 2: the check-in is offered only once coaching is set up; its page
            for a person who has not set up is a plain gate with no button (src/lib/coachingSetup.js, F-262), and the
            one set-up offer is the card above. */}
        {coachingSetUp && !coachingPause.paused ? (
          <NavGroup style={styles.hero}>
            {/* D255: after a failed read with no review in hand, the block says nothing about reviews. */}
            {user?.id && !loaded ? (
            // D255: "No weekly review yet" is a claim about the person's data, so until the reads answer the block is a placeholder.
            // Keyed apart from the block that replaces it: a reused Android view kept the "Loading" label, so
            // TalkBack went on reading the answered block as still loading.
            <View key="loading" style={styles.status} testID="coach-status-loading" accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
              <SkeletonRow />
              <SkeletonRow />
            </View>
            ) : loadError && !latestDecision ? null : (
            <View key="answered" style={styles.status} testID="coach-status">
              <Type role="eyebrow" tone="muted">{homeCopy.eyebrow}</Type>
              <Type role="subject" accessibilityRole="header" style={styles.statusTitle}>{homeCopy.title}</Type>
              {homeCopy.sub ? <Type role="sub" tone="muted">{homeCopy.sub}</Type> : null}
              {decisionLine ? <Type role="label" style={styles.decisionLine} testID="coach-decision-line">{coverFigures(hideNumbers, decisionLine)}</Type> : null}
              {/* Design audit 2026-12-19 (#24): no "View coaching review" under "No weekly review yet"; the button
                  shows once there is a review to open. */}
              {latestDecision ? (
                <View style={styles.statusAction}>
                  {/* sweep-allow competing-primary: drawn only once coaching is set up; the set-up hero above is drawn only before it */}
                  <Button title={homeCopy.action} onPress={() => navigation.navigate('CoachReview', reviewWeekParams)} />
                </View>
              ) : pendingCoachCopy.open === true ? (
                // Design audit r13 V-090: the hero always has its one action. With no review yet and the first check-in open, it is the check-in.
                <View style={styles.statusAction}>
                  {/* sweep-allow competing-primary: drawn only while there is no review, when the "View coaching review" button above is not */}
                  <Button title="Do your weekly check-in" onPress={openThisWeek} />
                </View>
              ) : <View style={styles.statusGap} />}
            </View>
            )}
            {/* Design round 4 (2026-12-20, Z-003): while the primary "Do your weekly check-in" is showing, no row opens the same action. */}
            {!latestDecision && pendingCoachCopy.open === true ? null : user?.id && !loaded ? (
              <SkeletonRow />
            ) : (
              <NavRow
                label={panelLabel}
                sub={panelDetail}
                onPress={openThisWeek}
                accessibilityLabel={thisWeekDecision ? "Open this week's coaching decision" : (panelDetail ? `Weekly check-in. ${panelDetail}` : 'Weekly check-in')}
              />
            )}
            {weekRows(false)}
          </NavGroup>
        ) : coachingSetUp ? (
          // Lane F6 (N-027): coaching is paused. One status card, one primary button; the rows below it stay.
          // R2-1: drawn exactly as the not-set-up hero above is (same card, roles and gaps).
          <>
            <CoachingPausedCard hero pausedAt={coachingPause.pausedAt} onResume={resumeCoaching} testID="coach-paused" />
            <NavGroup style={styles.pausedRows}>
              {weekRows(true)}
            </NavGroup>
          </>
        ) : null}
        {/* Design audit r8 V-091: "Your week" and "Coaching history" cannot apply before coaching is set up, so they are
            not drawn; the safety rows and the Community and settings rows below stay. */}

        {/* FOUNDER DECISION (fully free, no tier split): the coaching setup renders for everyone.
            Coaching-first onboarding (founder brief 2026-10-19): until it is set up the card at the
            top is the way in. "Goal and phase" carries the focus line (phase, goal, days a week). */}
        {coachingSetUp ? (
          <View style={styles.section}>
            <SectionHeader title="Your coaching setup" />
            <NavGroup>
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
            </NavGroup>
          </View>
        ) : null}

        {/* LOC-882 D2 (R174, "Restore the approved compact grouping"): the safety section sits after the coaching
            setup, as the approved Coach frame draws it, with its two rows only. Calmer coaching is not a Coach
            row; calm mode is unchanged and stays reachable from Settings, Coaching. The section and the Wellbeing
            check row are ungated; Goal lock shows for an aggressive cut only (founder 24 Dec 2026, goalLockApplies.js).
            W-8 / C5-P7-07 (D96): this section is tier-blind and reachable without coaching set up: both rows
            are guardrail INPUTS (the SCOFF score the safety system reads, the ED-pattern threshold), and
            YouScreen is the ONLY route to WellbeingCheckScreen. No screen, question, score, threshold, flag
            or floor is changed by its wording. */}
        <View style={styles.section}>
          <SectionHeader title="Safety checks" />
          <NavGroup>
          {goalLockShown ? (
            <NavRow
              first
              label="Goal lock"
              sub={GOAL_LOCK_ROW_SUB}
              onPress={() => navigation.navigate('GoalLockConsent', { editMode: true })}
            />
          ) : null}
          <NavRow
            first={!goalLockShown}
            label="Wellbeing check"
            sub={WELLBEING_ROW_SUB}
            onPress={() => navigation.navigate('WellbeingCheck')}
          />
          </NavGroup>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Community and settings" />
          <NavGroup>
          <NavRow
            first
            label="Community"
            onPress={() => (communityUnseen ? openCommunityDoor(navigation, true) : navigateCrossTab(navigation, COMMUNITY_TARGET.tab, COMMUNITY_TARGET.screen))}
            mark={communityUnseen ? <Dot /> : null}
            accessibilityLabel={communityUnseen ? 'Community, something new' : undefined}
          />
          <NavRow
            label={PROFILE_ROW_LABEL}
            sub={PROFILE_ROW_SUB}
            onPress={() => navigation.navigate('Settings')}
          />
          </NavGroup>
        </View>
      </Page>
      {canAskCoach ? (
        <AskCoachSheet
          visible={askCoachVisible}
          onClose={closeAskCoach}
          surface="coach"
          prepared={askCoachFacts}
          userId={user?.id}
          decision={drawn(latestDecision)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const S = redesignTokens.space;
const styles = StyleSheet.create({
  loadNotice: { marginBottom: S.md },
  safe: { flex: 1 },
  hero: { marginTop: S.xs },
  pausedRows: { marginTop: S.lg },
  status: { paddingTop: S.lg },
  statusTitle: { marginTop: S.xs, marginBottom: S.xs },
  decisionLine: { marginTop: S.sm },
  statusAction: { marginTop: S.lg, marginBottom: S.lg },
  statusGap: { height: S.lg },
  setupHero: { marginTop: S.xs, gap: S.sm },
  setupText: { marginBottom: S.sm },
  section: { marginTop: S.sectionGap, gap: S.headingGap },
});
