/**
 * TodayRedesign: the redesigned Today, assembled (LOC-742 Step 4, plan section
 * 3). HomeScreen owns every fact, gate and handler and passes them in as `v`
 * (the same values its legacy render reads); this builds each region from them
 * and hands the regions to TodayRedesignBody for layout. It decides nothing the
 * legacy render did not: each condition below is the legacy render's own, and
 * each handler is the one HomeScreen already had. HomeScreen mounts it only
 * while the redesign flag is on (`t.redesign`), so with the flag off none of
 * this runs.
 *
 * LOC-869 reset the regions to the approved frame (TodayScreens.js, tag
 * loc742-samples): "Next workout" (never the programme name) over the workout,
 * the grey panel with the morning weight and the Nutrition row (the remaining
 * calories, opening food search), "Your week", "Coaching" (with the block link,
 * the review rows and the coach's brief) and the last workout. The "Since your
 * check-in" pane is not drawn here: its weigh-in count is under "Your week", its weight is the
 * morning-weight row and the rest is on the readiness surface that row opens.
 *
 * It lives apart from HomeScreen.js so the legacy render stays byte-for-byte
 * what it was, and so the redesigned regions can be tested without mounting
 * the whole screen.
 */
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { redesignTokens } from '../../styles/theme';
import EmptyState from '../EmptyState';
import { SkeletonCard } from '../Skeleton';
import TodayStrip from '../TodayStrip';
import HomeHowYouTrainOfferCard from '../HomeHowYouTrainOfferCard';
import HomeCommunityIntroCard from '../HomeCommunityIntroCard';
import HomeCommunityTodayRow from '../HomeCommunityTodayRow';
import TodayRedesignBody from './TodayRedesignBody';
import TodayHero from './TodayHero';
import TodayTargetReasonSheet from './TodayTargetReasonSheet';
import { todayTargetReason } from '../../lib/home/todayTargetReason';
import { TodayRow, TodayTextAction, TodayPanel, TodayAttentionRow } from './TodayDesign';
import { NavRow, NavGroup } from '../NavRow';
import SectionHeader from '../SectionHeader';
import { PAUSE_COPY } from '../../lib/coachingPause';
import { TodayWeekStats, TodayCoaching, TodayLastWorkout } from './TodayWeek';
import * as haptics from '../../lib/haptics';
import { sessionDisplayName } from '../../lib/blockProgression';
import { weekCompleteLine } from '../../lib/planDisplay';
import { NEUTRAL_BLOCK_LINE } from '../../lib/readinessSummary';
import { activationBannerLine } from '../../lib/activationNudge';
import { inviteMessage } from '../../lib/community/earlyDays';
import { shareCommunityMessage } from '../../lib/community/links';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';
import { localDayKey, localWeekStartMs } from '../../lib/dayKey';
import { formatDate, joinSep, plural } from '../../lib/displayFormat';
import { weeklyWorkoutCount } from '../../lib/progress/weeklyWorkoutCount';
import { resolveTodayExtra } from '../../lib/home/offerSlot';
import { lastWorkoutRow } from '../../lib/home/lastWorkoutRow';
import { sessionSummaryParams } from '../../lib/sessionReport';
import { getWorkoutSetsForWorkoutIds, getExerciseLookup } from '../../lib/database';
import { energyUnitLabel, formatEnergy } from '../../lib/format';
import { CHECKIN_OPEN_LINE } from '../../lib/coachLedger';
import { todayLocalKey } from '../../lib/dayKey';
import { logWarn } from '../../lib/errorLog';
import { openLiveWorkout } from '../../navigation/navigateCrossTab';
import useHideNumbers from '../../hooks/useHideNumbers';
import { coverFigures } from '../../lib/hideNumbers';

export default function TodayRedesign({ v }) {
  const hideNumbers = useHideNumbers();
  // F-203: whether the on-demand reason behind today's calorie target is open.
  const [showTargetReason, setShowTargetReason] = useState(false);
  const {
    navigation,
    route,
    displayWorkout,
    pickedAnother,
    programmePosition,
    effectiveSessionCount,
    exerciseCounts,
    readinessSummary,
    setShowBlockShape,
    setShowChangeWorkout,
    hasActiveWorkout,
    restorePending,
    savedWorkoutUnread,
    retrySavedWorkout,
    openWorkout,
    blockAwaitingDecision,
    calendarWeekCount,
    currentMesoWeek,
    weekComplete,
    planAllWorkouts,
    activePlan,
    recoveryLabel,
    circuitLine,
    isStartingWorkout,
    handleStartNextWorkout,
    planHasNoSessions,
    planReadFailed,
    coachBrief,
    dismissBrief,
    initialLoading,
    startBlankSession,
    user,
    coachingSetUp,
    coachingPaused = false,
    todayWeight,
    weightReadOff,
    bwu,
    recentWeights,
    userProfile,
    firstReviewFacts,
    savingWeight,
    handleLogWeight,
    shownOfferKey,
    dismissHytOffer,
    dismissCommunityIntro,
    activationNudge,
    dismissActivationNudge,
    evidencePanelItem,
    openFirstReviewSurface,
    communityRowVisible,
    communityFriendsCount,
    communityInviteProfile,
    showPlateauBanner,
    plateauBanner,
    dismissPlateauBanner,
    todayLineItem,
    latestCoachOutput,
    latestCoachDecisionComplete,
    lastSession,
    lastSessionParams,
    units,
    remainingToday,
    energyUnit,
    loadFailed,
    retryLoad,
  } = v;
  const sessionName = displayWorkout
    ? (sessionDisplayName(
      programmePosition?.nextSession && programmePosition.nextSession.routineId === displayWorkout?.routine?.id
        ? programmePosition.nextSession
        : { name: displayWorkout?.routine?.name ?? '', order: 0 },
      programmePosition?.sessions ?? [],
    ) || displayWorkout?.routine?.name || '')
    : '';
  const exerciseTotal = effectiveSessionCount ?? exerciseCounts[displayWorkout?.routine?.id];
  // The block line is the Coaching head's link (the approved frame), opening the
  // block-shape sheet the old chip opened. In the two finished states the line
  // is a sentence, not a label, so the link reads "Your training block" and the
  // sentence goes where it belongs (the block-complete sub line; week complete
  // already says it in its own sub line).
  // The approved frames draw no block link under a withheld state (TodayScreens.js:
  // `neutral ? undefined`), so the neutral line is not shown as one.
  const blockLinkLine = readinessSummary && readinessSummary.line !== NEUTRAL_BLOCK_LINE
    ? (blockAwaitingDecision || weekComplete ? 'Your training block' : readinessSummary.line)
    : null;
  const blockLink = blockLinkLine
    ? { line: blockLinkLine, onPress: () => { haptics.selection(); setShowBlockShape(true); } }
    : null;
  // The week's count is the one shared producer's (weeklyWorkoutCount.js), the same one Progress reads: the plan
  // week's "<done> of <N>" with a live plan, the calendar week's count with no "of N" without one or once the
  // block is finished and awaits a decision.
  const weekCount = weeklyWorkoutCount({ position: programmePosition, finished: !!currentMesoWeek?.awaitingDecision, calendarCount: calendarWeekCount ?? 0 });
  const doneOfWeek = weekCount.hasPlan ? weekCount : null;
  const anotherSession = {
    label: 'Do another workout',
    onPress: () => { haptics.selection(); setShowChangeWorkout(true); },
    accessibilityLabel: 'Do another workout from your plan',
  };
  // F4-4b: the start choice "Just track food and weight" is stored on the profile; it only changes the plan-less Today.
  const trackOnly = userProfile?.startChoice === 'track';
  // Lead ruling 2026-12-23: once a workout has been finished today, the top card says so and the next one is a
  // second choice, not the main call. Presentation only: the plan's next workout is still the one offered.
  const doneToday = lastSession && localDayKey(lastSession.startedAt) === todayLocalKey()
    ? lastWorkoutRow(lastSession, Date.now(), { tonnage: lastSessionParams?.tonnage, setCount: lastSessionParams?.setCount, units })
    : null;
  let hero = null;
  let emptyToday = false;
  if (hasActiveWorkout) {
    hero = (
      <TodayHero
        eyebrow="Workout in progress"
        // B1: the open workout is named, with when it started and how many sets are in it.
        name={openWorkout?.title || 'Workout in progress'}
        plainName
        sub={openWorkout ? joinSep(openWorkout.started, openWorkout.setsLine) : 'Tap to return to your workout'}
        primary={{ title: 'Return to workout', icon: 'play', onPress: () => openLiveWorkout(navigation), accessibilityLabel: 'Continue active workout' }}
      />
    );
  } else if (blockAwaitingDecision) {
    hero = (
      <TodayHero
        eyebrow="Training block"
        name="Block complete"
        plainName
        sub={Number(currentMesoWeek?.plannedWeeks) > 0
          ? `${currentMesoWeek.plannedWeeks} weeks done. Choose what comes next.`
          : 'Choose what comes next.'}
        // The one extra muted line the frame does not draw: the fact that sets stay light until
        // the choice is made (the block-finished line), kept because it is true and safety-relevant.
        detail={readinessSummary?.line ?? null}
        primary={{
          title: 'Choose next block',
          onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'Plans', { focusBlockDecision: Date.now() }); },
          accessibilityLabel: 'Choose what comes after this block',
        }}
        actions={[
          anotherSession,
          ...(currentMesoWeek?.mesocycleId ? [{
            label: 'Share this block',
            onPress: () => {
              haptics.selection();
              navigation.navigate('CommunityCompose', { kind: 'block', mesocycleId: currentMesoWeek.mesocycleId });
            },
            accessibilityLabel: 'Post this finished block to Community',
          }] : []),
        ]}
      />
    );
  } else if (weekComplete) {
    hero = (
      <TodayHero
        eyebrow="This week"
        name="Week complete"
        plainName
        sub={doneOfWeek
          ? `${doneOfWeek.done} of ${doneOfWeek.of} ${plural(doneOfWeek.of, 'workout')} done. ${weekCompleteLine(planAllWorkouts[0]?.name)}`
          : weekCompleteLine(planAllWorkouts[0]?.name)}
        detail={doneToday ? `${doneToday.name} done today` : null}
        primary={doneToday ? null : {
          title: 'Start a blank workout',
          icon: 'play',
          onPress: () => { haptics.selection(); startBlankSession(); },
          accessibilityLabel: 'Start a blank workout. Your week is done, so this is an extra workout.',
          testID: 'today-start-blank',
        }}
        actions={doneToday ? [{
          label: 'Start a blank workout',
          onPress: () => { haptics.selection(); startBlankSession(); },
          accessibilityLabel: 'Start a blank workout. Your week is done, so this is an extra workout.',
          testID: 'today-start-blank',
        }, anotherSession] : [anotherSession]}
      />
    );
  } else if (activePlan && displayWorkout) {
    // A workout picked from the options is a choice to train again today, so it gets the ordinary Start card.
    hero = doneToday && !pickedAnother ? (
      <TodayHero
        eyebrow="Done today"
        onOptions={() => { haptics.selection(); setShowChangeWorkout(true); }}
        name={doneToday.name}
        plainName
        sub={`Next workout: ${sessionName}`}
        actions={[{
          label: isStartingWorkout ? 'Starting' : `Start ${sessionName}`,
          icon: 'play',
          onPress: () => handleStartNextWorkout(false),
          accessibilityLabel: isStartingWorkout ? 'Starting workout' : `Start ${displayWorkout?.routine?.name || 'workout'}`,
          testID: 'today-start',
        }]}
      />
    ) : (
      <TodayHero
        eyebrow="Next workout"
        onOptions={() => { haptics.selection(); setShowChangeWorkout(true); }}
        name={sessionName}
        siblings={planAllWorkouts.map((r) => r.name)}
        sub={joinSep(circuitLine || (exerciseTotal ? `${exerciseTotal} ${plural(exerciseTotal, 'exercise')}` : null), recoveryLabel) || null}
        primary={{
          title: isStartingWorkout ? 'Starting' : 'Start workout',
          icon: 'play',
          onPress: () => handleStartNextWorkout(false),
          disabled: isStartingWorkout,
          accessibilityLabel: isStartingWorkout ? 'Starting workout' : `Start ${displayWorkout?.routine?.name || 'workout'}`,
          testID: 'today-start',
        }}
      />
    );
  } else if (activePlan && planHasNoSessions) {
    hero = (
      <EmptyState
        icon="barbell-outline"
        title="Your plan has no workouts yet"
        text="Open your plan to add a workout, or pick a different plan to follow."
        actionLabel="Open your plan"
        onAction={() => {
          haptics.selection();
          navigateCrossTab(navigation, 'PlansTab', 'PlanDetail', { planId: activePlan.id, isLibrary: false });
        }}
        actionAccessibilityLabel="Open your plan to add a workout"
        secondaryLabel="Choose a different plan"
        onSecondary={() => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'PlanLibrary'); }}
        secondaryAccessibilityLabel="Choose a different plan from the library"
        secondaryKind="door"
      />
    );
  } else if (!initialLoading) {
    // The approved empty frame (B01, TodayScreens.js:131-132): the title, the one sentence and ONE
    // full-width primary, "Choose plan", which opens the library. CEO ruling (LOC-975, D11) said "Start a
    // blank workout" is not drawn here; RE-RULED by the lead on 2026-12-20 (usability round one, lane F4-4,
    // under D33): the hero gains ONE secondary (outlined) kit Button under the primary, "Start a blank workout", the
    // same empty session Train's blank-workout entry starts (HomeScreen.startBlankSession, one start path).
    // "Build a plan for me", "Your week", "Coaching" and the last workout stay undrawn (`emptyToday`, read
    // where each is built). The weight and nutrition panel IS drawn (F-127, CEO ruling on LOC-1025, 12 Dec:
    // the logging rows show in every Today state). "Start with a plan" stays on Train's no-plan state.
    emptyToday = true;
    if (trackOnly || planReadFailed) {
      // D255: with the plan unread, nothing here says there is none; the load-error notice stands in its place.
      // F4-4b: a person who said "Just track food and weight" is not shown a hero asking them to choose a plan.
      hero = null;
    } else {
      hero = (
        <TodayHero
          name="Choose your plan"
          plainName
          empty
          sub="Build a plan or pick one from the library, and your next workout appears here."
          testID="today-empty-block"
          primary={{
            title: 'Choose plan',
            // A3 / B8: the same menu Train's Choose programme opens (plan built from your answers, library, create your own).
            onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'Plans', { chooseProgramme: Date.now() }); },
            accessibilityLabel: 'Choose plan',
            testID: 'today-choose-programme',
          }}
          actions={[{
            label: 'Start a blank workout',
            variant: 'secondary',
            onPress: () => { haptics.selection(); startBlankSession(); },
            accessibilityLabel: 'Start a blank workout',
            testID: 'today-start-blank',
          }]}
        />
      );
    }
  }
  // While the first load settles the skeleton stands in; a plan-less hero
  // must not flash up before the plan is read.
  if (initialLoading) hero = null;
  // B1 (d): while the kill-recovery read settles, an open workout may be about to appear, so the hero
  // area is the same skeleton the first load uses, never a "Start workout" that then swaps to "Return".
  if (restorePending && !hasActiveWorkout && !initialLoading) {
    hero = <View testID="today-restore-pending"><SkeletonCard height={160} /></View>;
  } else if (savedWorkoutUnread && !hasActiveWorkout && !initialLoading) {
    // Still unreadable after the quiet retries: Today's own attention row above the usual card. A new start keeps the saved one.
    hero = (
      <>
        <TodayAttentionRow
          text="Could not load your workout in progress."
          actionLabel="Try again"
          onPress={retrySavedWorkout}
          accessibilityLabel="Could not load your workout in progress. Try again."
          testID="today-saved-workout-unread"
        />
        {hero}
      </>
    );
  }

  // The weigh-in row: every signed-in person, in every Today state including no plan (F-127), logged or not (F-092, F-093; it
  // was coached users only and vanished once the weight was in). Same prompt rule
  // and the same withhold as the weekly facts: `withholdFigures` is Home's own
  // formula (calm mode, an open flag, a positive screening score, a failed read
  // or no facts yet all read `edFlagOpen !== false`).
  const withheld = firstReviewFacts?.edFlagOpen !== false;
  // Weight read off: the row never asks. A weight already logged today still shows, with its Edit.
  // Silent while the weight is read off (pregnancy or postnatal answer, or that answer unread) and nothing is logged today.
  const weighInSilent = weightReadOff && todayWeight == null;
  const weighIn = !initialLoading && user?.id ? (weighInSilent ? null : (
    <TodayStrip
      bwu={bwu}
      todayWeight={todayWeight}
      lastWeightKg={recentWeights.length ? recentWeights[recentWeights.length - 1] : (userProfile?.weightKg ?? null)}
      lastWeighInKg={recentWeights.length ? recentWeights[recentWeights.length - 1] : null}
      withholdFigures={withheld}
      prefillLastWeight={firstReviewFacts?.weightFiguresWithheld === false}
      savingWeight={savingWeight}
      onLogWeight={handleLogWeight}
      openWeightSignal={route?.params?.openWeightLog ?? null}
      onOpenTrend={() => navigateCrossTab(navigation, 'ProfileTab', 'You', { focusWeightTrend: true })}
      asRows
    />
  )) : null;
  // The Nutrition row (CEO ruling on LOC-894, 2 Dec, item 8, which replaced
  // ruling B2): it opens FOOD SEARCH for today, not the Diary, and shows the
  // figure the Nutrition tab shows, and none where it shows none. remainingToday is the Diary's own chain
  // (lib/food/remainingToday.js), withhold included, so the two cannot disagree. No stored target
  // reads as what was logged, or nothing; a failed read draws no figure.
  const energy = energyUnit || 'kcal';
  let nutritionDetail = null;
  if (remainingToday?.withheld || hideNumbers) {
    // s2 / F-257: the Diary draws no calorie figure under calm mode, an open flag, a positive screen or a failed read, so Today draws none.
    nutritionDetail = 'Open your food diary';
  } else if (remainingToday?.remainingKcal != null) {
    const left = remainingToday.remainingKcal;
    const kcalText = `${formatEnergy(Math.abs(left), energy)} ${energyUnitLabel(energy)}`;
    // F3-12 (N-012): protein steers a lifter's day, so the line names it too while there is protein still to eat.
    // The withhold above is unchanged: under it this branch never runs, so no figure and no protein figure show.
    const proteinLeft = remainingToday.remainingProteinG;
    if (left >= 0 && remainingToday.proteinNotSentBy) {
      // Calories-only tracker food is in today's total, so no protein figure is worked out from it.
      nutritionDetail = `${kcalText} left. Protein not sent by ${remainingToday.proteinNotSentBy}`;
    } else if (left >= 0 && Number.isFinite(proteinLeft) && proteinLeft > 0) {
      // No-break spaces hold each figure to its unit, so on a narrow phone the line breaks once, after "and".
      nutritionDetail = `${kcalText.replace(/ /g, '\u00A0')} and ${Math.round(proteinLeft)}\u00A0g\u00A0protein\u00A0left`;
    } else {
      nutritionDetail = `${kcalText} ${left < 0 ? 'over' : 'remaining'}`;
    }
  } else if (remainingToday?.eatenKcal > 0) {
    nutritionDetail = `${formatEnergy(remainingToday.eatenKcal, energy)} ${energyUnitLabel(energy)} logged`;
  } else if (remainingToday) {
    // No stored target and nothing logged: a plain line, never an invented target (R23). A failed
    // read (null) draws no line at all, so it never claims nothing was logged (D255 rule 5).
    nutritionDetail = 'No food logged today';
  }
  // F-203 (owner answer 11 Dec 2026): the rule behind today's target, on demand behind an info control
  // beside "Nutrition" (the register's "carry the explanation on demand behind an info control ... on
  // Today"). Fixed reason codes (lib/home/todayTargetReason.js); the coach's change is not named under
  // the same withhold as the weekly facts. No stored target, no control.
  const targetReason = todayTargetReason({ target: remainingToday?.target ?? null, latestOutput: latestCoachOutput, withheld });
  const foodRow = !initialLoading && user?.id ? (
    <TodayRow
      info={targetReason ? {
        onPress: () => { haptics.selection(); setShowTargetReason(true); },
        accessibilityLabel: 'Why this calorie target',
      } : undefined}
      first={!weighIn}
      inPanel
      chevron={false}
      testID="today-log-food"
      leadingIcon="nutrition"
      label="Nutrition"
      detail={nutritionDetail}
      trailing={(
        <TodayTextAction
          label="Log food"
          accessibilityLabel="Log food"
          onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'DiaryTab', 'FoodSearch', { entryDate: todayLocalKey(), returnToTab: 'HomeTab' }); }}
        />
      )}
    />
  ) : null;
  const panel = weighIn || foodRow ? <TodayPanel testID="today-panel">{weighIn}{foodRow}</TodayPanel> : null;

  // The one offer under the main card (resolveOfferSlot's choice), each a plain row.
  // Design round 5 (2026-12-20, Today nudges): never two dismissible nudges at once. While the Today line holds a dismissible
  // occupant (the plan update, a coach decision, the check-in) the offer and the plateau note wait; neither is marked seen or
  // dismissed by waiting, so each shows the moment the line clears. (The old one-block pairing put both on screen together.)
  const lineIsDismissible = !!todayLineItem?.onDismiss;
  let offer = null;
  if (lineIsDismissible) {
    offer = null;
  } else if (shownOfferKey === 'howYouTrain') {
    offer = (
      <HomeHowYouTrainOfferCard
        onSetUp={() => { haptics.selection(); dismissHytOffer(); navigation.navigate('HowYouTrainAdd'); }}
        onDismiss={() => { haptics.selection(); dismissHytOffer(); }}
      />
    );
  } else if (shownOfferKey === 'communityIntro') {
    offer = (
      <HomeCommunityIntroCard
        onOpen={() => { haptics.selection(); dismissCommunityIntro(); navigateCrossTab(navigation, 'CommunityTab', 'Community'); }}
        onDismiss={() => { haptics.selection(); dismissCommunityIntro(); }}
      />
    );
  } else if (shownOfferKey === 'activation') {
    const nudge = activationBannerLine(activationNudge.stage);
    offer = (
      <View testID="home-activation-offer">
        <TodayRow
          first
          label={nudge?.title}
          detail={nudge?.body}
          accessibilityLabel={nudge?.title}
          onPress={() => { haptics.selection(); handleStartNextWorkout(false); }}
        />
        <TodayTextAction label="Dismiss" icon={null} onPress={dismissActivationNudge} accessibilityLabel="Dismiss" />
      </View>
    );
  }
  // The weekly facts, gated as the legacy pane is (a signed-in person with
  // coaching set up) and withheld as Home's own derivation says: calm mode, an
  // open flag, a failed read, a positive screening score, or no facts yet all
  // read `edFlagOpen !== false`, so the weigh-ins ring needs a clear "false".
  const weeklyShown = !!user?.id && coachingSetUp;
  const weighInsAllowed = weeklyShown && firstReviewFacts != null && firstReviewFacts.edFlagOpen === false;
  const DAY_MS = 86400000;
  const todayMidnight = new Date(); todayMidnight.setHours(0, 0, 0, 0);
  const daysIntoWeek = Math.min(7, Math.max(1, Math.round((todayMidnight.getTime() - localWeekStartMs()) / DAY_MS) + 1));
  // F4-4 (R4): a person who chose to track only has no plan to count, so "Your week" is the two things they do log:
  // weigh-ins and days with food, each out of the seven days of the Monday-start week. Counts only, and withheld
  // exactly as the coached weigh-ins ring is (calm mode, an open flag, a failed read, a positive screening score, or
  // no facts yet all read edFlagOpen !== false), the whole section going with it.
  const trackWeekAllowed = !!user?.id && trackOnly && emptyToday && firstReviewFacts != null && firstReviewFacts.edFlagOpen === false;
  const trackWeek = !initialLoading && trackWeekAllowed ? (
    <TodayWeekStats
      sessions={null}
      weighIns={{ done: Math.min(7, firstReviewFacts.weighIns7d ?? 0), of: 7 }}
      foodDays={{ done: Math.min(7, firstReviewFacts.foodDaysWeek ?? 0), of: 7 }}
      onViewProgress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'Progress'); }}
    />
  ) : null;
  const week = trackWeek || (!initialLoading && !emptyToday && (weeklyShown || weekCount.hasPlan || calendarWeekCount != null) ? (
    <TodayWeekStats
      sessions={weekCount.hasPlan || calendarWeekCount != null ? weekCount : null}
      weighIns={weighInsAllowed ? { done: firstReviewFacts.weighIns7d ?? 0, of: Math.max(daysIntoWeek, firstReviewFacts.weighIns7d ?? 0) } : null}
      onViewProgress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'Progress'); }}
    />
  ) : null);
  // Coaching rows (CEO ruling D2): "Latest review" is its title and a date and
  // nothing else in every state (no figure, no coach text); "Next check-in" is
  // the pane's own countdown, a date-only line the neutral variant also keeps.
  // Only a COMPLETED decision is a review (PM-06 / D96, the founder's baseline-week
  // rule): the same predicate the Today line, the Coach tab and the review screen
  // read, so a baseline week or a held output with no check-in is never advertised.
  // Lane F6 (N-027): a paused coach has no review to open and no check-in to count down to; its row would open a page
  // that only says coaching is paused, so neither row is drawn.
  const latestReview = weeklyShown && !coachingPaused && latestCoachDecisionComplete && latestCoachOutput?.weekStart
    ? {
      date: formatDate(new Date(latestCoachOutput.weekStart)),
      onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'CoachOutput', { weekStart: latestCoachOutput.weekStart, returnToTab: 'HomeTab' }); },
    }
    : null;
  // "Next check-in": the one set of check-in words (coachLedger.js), the countdown alone. The weigh-in
  // count is stated once on Today, under "Your week" (R27, R231); the check-in's own minimum is said on
  // the readiness surface this row opens.
  const nextCheckIn = weeklyShown && !coachingPaused && evidencePanelItem?.countdown
    ? { countdown: evidencePanelItem.countdown, onPress: openFirstReviewSurface, open: evidencePanelItem.countdown === CHECKIN_OPEN_LINE }
    : null;
  // The coach's brief is not drawn on Today (LOC-855 Q1); it is read in full from the "Latest review" row when that row is drawn, and is otherwise left off Today (CEO ruling, LOC-1154).
  const brief = coachBrief && !hasActiveWorkout && !blockAwaitingDecision && !weekComplete
    ? {
      text: coverFigures(hideNumbers, `${coachBrief.headline}. ${coachBrief.body}${coachBrief.lines?.length ? ` ${coachBrief.lines.join(' ')}` : ''}`),
      onDismiss: dismissBrief,
    }
    : null;
  // Usability round one, R2-2 (2026-12-20): while coaching is paused the Coaching section is ONE row that says so and opens
  // the Coach tab, where the Resume button is. No block status, review or check-in row stands beside it.
  const PAUSED_TODAY_SUB = 'Your plan and targets stay as they are.';
  const pausedCoaching = (
    <View testID="today-coaching">
      <SectionHeader title="Coaching" />
      <NavGroup style={pausedStyles.underHead}>
        <NavRow
          first
          label={PAUSE_COPY.title}
          sub={PAUSED_TODAY_SUB}
          onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'You'); }}
          accessibilityLabel={`${PAUSE_COPY.title}. ${PAUSED_TODAY_SUB} Open Coach`}
          testID="today-coaching-paused"
        />
      </NavGroup>
    </View>
  );
  const coaching = !initialLoading && !emptyToday ? (coachingPaused && weeklyShown ? pausedCoaching : <TodayCoaching latestReview={latestReview} nextCheckIn={nextCheckIn} block={activePlan ? blockLink : null} brief={activePlan ? brief : null} />) : null;
  // The last workout (the approved frame's last row): its own read-only summary.
  const last = !initialLoading && !emptyToday ? lastWorkoutRow(lastSession, Date.now(), { tonnage: lastSessionParams?.tonnage, setCount: lastSessionParams?.setCount, units }) : null;
  const openLast = async () => {
    haptics.selection();
    // The params the loader built with the shared lookup; only if that read failed are they
    // built here, with the same lookup, so the door never opens a different summary than Train's.
    let params = lastSessionParams;
    if (!params) {
      try {
        const [sets, lookup] = await Promise.all([getWorkoutSetsForWorkoutIds([lastSession.id]), getExerciseLookup()]);
        params = sessionSummaryParams(lastSession, sets, lookup);
      } catch (e) {
        logWarn('TodayRedesign.openLast', e?.message);
        params = sessionSummaryParams(lastSession, [], null);
      }
    }
    navigation.navigate('WorkoutSummary', params);
  };
  // F4-4b: one quiet row lower down for a person who chose to track only and has no plan yet; it opens the plan library.
  const addPlanRow = !initialLoading && emptyToday && trackOnly ? (
    <NavGroup>
      <NavRow
        first
        label="Add a training plan"
        sub="Pick one or build your own"
        onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'PlanLibrary'); }}
        testID="today-add-plan"
      />
    </NavGroup>
  ) : null;
  const lastWorkout = last ? <TodayLastWorkout name={last.name} when={last.when} facts={last.facts} onPress={openLast} /> : addPlanRow;
  // Nothing to say (follows people, none has trained yet): no row at all, so no empty slot.
  const communityHasContent = (Number(communityFriendsCount) || 0) > 0;
  const community = !initialLoading && communityRowVisible && communityHasContent ? (
    <HomeCommunityTodayRow
      count={communityFriendsCount}
      gymLabel={communityInviteProfile?.gymLabel}
      onOpen={() => { haptics.selection(); navigateCrossTab(navigation, 'CommunityTab', 'Community'); }}
      onInvite={() => {
        haptics.selection();
        shareCommunityMessage(inviteMessage({
          handle: communityInviteProfile?.handle,
          gymLabel: communityInviteProfile?.gymLabel,
        }));
      }}
    />
  ) : null;
  const plateau = showPlateauBanner && !lineIsDismissible ? (
    <View testID="home-plateau-note">
      <TodayRow
        first
        label={plateauBanner.line}
        accessibilityLabel={plateauBanner.line}
        onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'ExerciseDetail', { exerciseId: plateauBanner.exerciseId, returnToTab: 'HomeTab' }); }}
      />
      <TodayTextAction label="Dismiss" icon={null} onPress={dismissPlateauBanner} accessibilityLabel="Dismiss plateau banner" />
    </View>
  ) : null;
  // One extra row at a time under the panel, as the approved frame draws (R33): the offer, else the
  // plateau note, else the Community row. The others wait; none is dismissed by waiting.
  const extra = resolveTodayExtra({ offer: !!offer, plateau: !!plateau, community: !!community });
  return (
    <>
    <TodayRedesignBody
      navigation={navigation}
      loading={initialLoading}
      line={todayLineItem}
      hero={hero}
      weighIn={panel}
      offer={extra === 'offer' ? offer : null}
      week={week}
      coaching={coaching}
      lastWorkout={lastWorkout}
      community={extra === 'community' ? community : null}
      plateau={extra === 'plateau' ? plateau : null}
      loadError={!!loadFailed}
      onRetry={retryLoad}
    />
    <TodayTargetReasonSheet
      visible={showTargetReason}
      reason={targetReason}
      onClose={() => setShowTargetReason(false)}
      onMore={() => { setShowTargetReason(false); navigateCrossTab(navigation, 'ProfileTab', 'NutritionTargets', { returnToTab: 'HomeTab' }); }}
    />
    </>
  );
}

const pausedStyles = StyleSheet.create({
  underHead: { marginTop: redesignTokens.space.headingGap },
});
