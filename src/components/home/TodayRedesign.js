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
 * check-in" pane is not drawn here: its weigh-in line rides the Next check-in
 * row, its weight is the morning-weight row and the rest is on the readiness
 * surface that row opens.
 *
 * It lives apart from HomeScreen.js so the legacy render stays byte-for-byte
 * what it was, and so the redesigned regions can be tested without mounting
 * the whole screen.
 */
import { View } from 'react-native';
import EmptyState from '../EmptyState';
import TodayStrip from '../TodayStrip';
import CoachingSetupCard from '../CoachingSetupCard';
import HomeHowYouTrainOfferCard from '../HomeHowYouTrainOfferCard';
import HomeCommunityIntroCard from '../HomeCommunityIntroCard';
import HomeCommunityTodayRow from '../HomeCommunityTodayRow';
import TodayRedesignBody from './TodayRedesignBody';
import TodayHero from './TodayHero';
import { TodayRow, TodayTextAction, TodayPanel } from './TodayDesign';
import { TodayWeekStats, TodayCoaching, TodayLastWorkout } from './TodayWeek';
import * as haptics from '../../lib/haptics';
import { sessionDisplayName } from '../../lib/blockProgression';
import { weekCompleteLine } from '../../lib/planDisplay';
import { NEUTRAL_BLOCK_LINE } from '../../lib/readinessSummary';
import { activationBannerLine } from '../../lib/activationNudge';
import { inviteMessage } from '../../lib/community/earlyDays';
import { shareCommunityMessage } from '../../lib/community/links';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';
import { openCoachingSetup } from '../../hooks/useCoachingSetUp';
import { snoozeCoachingCard } from '../../lib/coachingSetup';
import { localWeekStartMs } from '../../lib/dayKey';
import { formatDate, joinSep } from '../../lib/displayFormat';
import { lastWorkoutRow } from '../../lib/home/lastWorkoutRow';
import { sessionSummaryParams } from '../../lib/sessionReport';
import { getWorkoutSetsForWorkoutIds, getExerciseLookup } from '../../lib/database';
import { energyUnitLabel, formatEnergy } from '../../lib/format';
import { todayLocalKey } from '../../lib/dayKey';
import { logWarn } from '../../lib/errorLog';

export default function TodayRedesign({ v }) {
  const {
    navigation,
    route,
    displayWorkout,
    programmePosition,
    effectiveSessionCount,
    exerciseCounts,
    readinessSummary,
    setShowBlockShape,
    setShowChangeWorkout,
    hasActiveWorkout,
    blockAwaitingDecision,
    currentMesoWeek,
    weekComplete,
    planAllWorkouts,
    activePlan,
    recoveryLabel,
    circuitLine,
    isStartingWorkout,
    handleStartNextWorkout,
    coachBrief,
    dismissBrief,
    planHasNoSessions,
    initialLoading,
    handleStartWithPlanPress,
    preparingPlan,
    startBlankSession,
    user,
    coachingSetUp,
    todayWeight,
    bwu,
    recentWeights,
    userProfile,
    firstReviewFacts,
    savingWeight,
    handleLogWeight,
    hasEverLoggedWeight,
    shownOfferKey,
    setCoachingCardModeState,
    dismissHytOffer,
    dismissCommunityIntro,
    activationNudge,
    dismissActivationNudge,
    coachingSetupCardShown,
    coachingCardModeState,
    evidencePanelItem,
    openFirstReviewSurface,
    communityRowVisible,
    communityFriendsCount,
    communityFollowingNone,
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
  // The week's count is the resolver's own (programmePosition.execution, executionSummary in
  // blockProgression.js), the one Train and Coach read, never counted again here.
  const doneOfWeek = programmePosition?.execution?.required > 0
    ? { done: programmePosition.execution.completed, of: programmePosition.execution.required }
    : null;
  const anotherSession = {
    label: 'Do another session',
    onPress: () => { haptics.selection(); setShowChangeWorkout(true); },
    accessibilityLabel: 'Do another session from your plan',
  };
  let hero = null;
  if (hasActiveWorkout) {
    hero = (
      <TodayHero
        eyebrow="Workout in progress"
        name="Workout in progress"
        plainName
        sub="Tap to return to your workout"
        primary={{ title: 'Return to workout', icon: 'play', onPress: () => navigation.navigate('ActiveWorkout'), accessibilityLabel: 'Continue active workout' }}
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
          onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'Plans'); },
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
          ? `${doneOfWeek.done} of ${doneOfWeek.of} ${doneOfWeek.of === 1 ? 'workout' : 'workouts'} done. ${weekCompleteLine(planAllWorkouts[0]?.name)}`
          : weekCompleteLine(planAllWorkouts[0]?.name)}
        primary={{
          title: 'Start a blank workout',
          icon: 'play',
          onPress: () => { haptics.selection(); startBlankSession(); },
          accessibilityLabel: 'Start a blank workout. Your week is done, so this is an extra session.',
          testID: 'today-start-blank',
        }}
        actions={[anotherSession]}
      />
    );
  } else if (activePlan && displayWorkout) {
    hero = (
      <TodayHero
        eyebrow="Next workout"
        onOptions={() => { haptics.selection(); setShowChangeWorkout(true); }}
        name={sessionName}
        siblings={planAllWorkouts.map((r) => r.name)}
        sub={joinSep(circuitLine || (exerciseTotal ? `${exerciseTotal} exercises` : null), recoveryLabel) || null}
        primary={{
          title: isStartingWorkout ? 'Starting...' : 'Start workout',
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
        title="Your plan has no sessions yet"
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
      />
    );
  } else if (!initialLoading) {
    // The approved empty frame (B01, TodayScreens.js:131-132): the title, the one sentence and ONE
    // full-width primary, "Choose programme", which opens the library. The two other ways in keep
    // their handlers as quiet text actions under it (F-088): the coach builds a plan from the
    // person's setup, and a blank workout. The six-week block sentence is not repeated here; it
    // stays on Train's no-plan state and in the plan preview that "Build a plan for me" opens.
    hero = (
      <TodayHero
        name="Choose your programme"
        plainName
        sub="Build a plan or pick one from the library, and your next workout appears here."
        testID="today-empty-block"
        primary={{
          title: 'Choose programme',
          onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'PlanLibrary'); },
          accessibilityLabel: 'Choose a programme from the library',
          testID: 'today-choose-programme',
        }}
        actions={[
          {
            label: preparingPlan ? 'Building your plan...' : 'Build a plan for me',
            onPress: () => { if (!preparingPlan) handleStartWithPlanPress(); },
            accessibilityLabel: 'Build a plan for me from your setup',
            testID: 'today-start-with-plan',
          },
          {
            label: 'Start a blank workout',
            onPress: () => { haptics.selection(); startBlankSession(); },
            accessibilityLabel: 'Start a blank workout. You do not need a plan to start.',
            testID: 'today-start-blank',
          },
        ]}
      />
    );
  }
  // While the first load settles the skeleton stands in; a plan-less hero
  // must not flash up before the plan is read.
  if (initialLoading) hero = null;

  // The weigh-in row: every signed-in person, logged or not (F-092, F-093; it
  // was coached users only and vanished once the weight was in). Same prompt rule
  // and the same withhold as the weekly facts: `withholdFigures` is Home's own
  // formula (calm mode, an open flag, a positive screening score, a failed read
  // or no facts yet all read `edFlagOpen !== false`).
  const withheld = firstReviewFacts?.edFlagOpen !== false;
  const weighIn = !initialLoading && user?.id ? (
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
      everLogged={hasEverLoggedWeight}
      asRows
    />
  ) : null;
  // The Nutrition row (CEO ruling on LOC-894, 2 Dec, item 8, which replaced
  // ruling B2): it opens FOOD SEARCH for today, not the Diary, and shows the
  // figure the Nutrition tab shows. remainingToday is the Diary's own chain
  // (lib/food/remainingToday.js), so the two cannot disagree. No stored target
  // reads as what was logged, or nothing; a failed read draws no figure.
  const energy = energyUnit || 'kcal';
  let nutritionDetail = null;
  if (remainingToday?.remainingKcal != null) {
    const left = remainingToday.remainingKcal;
    nutritionDetail = `${formatEnergy(Math.abs(left), energy)} ${energyUnitLabel(energy)} ${left < 0 ? 'over' : 'remaining'}`;
  } else if (remainingToday?.eatenKcal > 0) {
    nutritionDetail = `${formatEnergy(remainingToday.eatenKcal, energy)} ${energyUnitLabel(energy)} logged`;
  }
  const foodRow = !initialLoading && user?.id ? (
    <TodayRow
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
          onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'DiaryTab', 'FoodSearch', { entryDate: todayLocalKey() }); }}
        />
      )}
    />
  ) : null;
  const panel = weighIn || foodRow ? <TodayPanel testID="today-panel">{weighIn}{foodRow}</TodayPanel> : null;

  // The one offer under the main card (resolveOfferSlot's choice), each a plain row.
  let offer = null;
  if (shownOfferKey === 'coachingSetup') {
    offer = (
      <CoachingSetupCard
        surface="home"
        mode="full"
        onPress={() => openCoachingSetup(navigation)}
        onNotNow={() => { snoozeCoachingCard(user.id); setCoachingCardModeState('compact'); }}
      />
    );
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
        onOpen={() => { haptics.selection(); dismissCommunityIntro(); navigateCrossTab(navigation, 'CommunityTab'); }}
        onDismiss={() => { haptics.selection(); dismissCommunityIntro(); }}
      />
    );
  } else if (shownOfferKey === 'activation') {
    const nudge = activationBannerLine(activationNudge.stage);
    offer = (
      <View testID="home-activation-offer">
        <TodayRow
          first
          leadingIcon="barbell-outline"
          label={nudge?.title}
          detail={nudge?.body}
          accessibilityLabel={nudge?.title}
          onPress={() => { haptics.selection(); handleStartNextWorkout(false); }}
        />
        <TodayTextAction label="Dismiss" icon={null} onPress={dismissActivationNudge} accessibilityLabel="Dismiss" />
      </View>
    );
  }
  // A person with no plan is already being asked to start one, in the empty
  // block above: "Set up coaching" is not said a second and third time there
  // (F-088). Elsewhere the quiet "Coaching isn't set up yet" row is not an offer
  // (D231) and may stand beside the one offer; the full card is never drawn with it.
  const noPlan = !activePlan && !initialLoading && !hasActiveWorkout;
  if (noPlan && shownOfferKey === 'coachingSetup') offer = null;
  const quietOffer = !noPlan && coachingSetupCardShown && coachingCardModeState === 'compact' ? (
    <CoachingSetupCard surface="home" mode="compact" onPress={() => openCoachingSetup(navigation)} />
  ) : null;
  // The weekly facts, gated as the legacy pane is (a signed-in person with
  // coaching set up) and withheld as Home's own derivation says: calm mode, an
  // open flag, a failed read, a positive screening score, or no facts yet all
  // read `edFlagOpen !== false`, so the weigh-ins ring needs a clear "false".
  const weeklyShown = !!user?.id && coachingSetUp;
  const weighInsAllowed = weeklyShown && firstReviewFacts != null && firstReviewFacts.edFlagOpen === false;
  const DAY_MS = 86400000;
  const todayMidnight = new Date(); todayMidnight.setHours(0, 0, 0, 0);
  const daysIntoWeek = Math.min(7, Math.max(1, Math.round((todayMidnight.getTime() - localWeekStartMs()) / DAY_MS) + 1));
  const week = !initialLoading && (weeklyShown || doneOfWeek) ? (
    <TodayWeekStats
      sessions={doneOfWeek}
      weighIns={weighInsAllowed ? { done: firstReviewFacts.weighIns7d ?? 0, of: Math.max(daysIntoWeek, firstReviewFacts.weighIns7d ?? 0) } : null}
      onViewProgress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'You'); }}
    />
  ) : null;
  // Coaching rows (CEO ruling D2): "Latest review" is its title and a date and
  // nothing else in every state (no figure, no coach text); "Next check-in" is
  // the pane's own countdown, a date-only line the neutral variant also keeps.
  // Only a COMPLETED decision is a review (PM-06 / D96, the founder's baseline-week
  // rule): the same predicate the Today line, the Coach tab and the review screen
  // read, so a baseline week or a held output with no check-in is never advertised.
  const latestReview = weeklyShown && latestCoachDecisionComplete && latestCoachOutput?.weekStart
    ? {
      date: formatDate(new Date(latestCoachOutput.weekStart)),
      onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'CoachOutput', { weekStart: latestCoachOutput.weekStart }); },
    }
    : null;
  // "Next check-in": the one set of check-in words (coachLedger.js). The ruled
  // weigh-in line joins it only while the weekly facts are not withheld and the
  // weigh-ins are short (the resolver builds both; this adds no rule of its own).
  const weighInNeed = evidencePanelItem?.variant === 'full'
    ? (evidencePanelItem.rows.find((row) => row.key === 'weighIns' && !row.done)?.label ?? null)
    : null;
  const nextCheckIn = weeklyShown && evidencePanelItem?.countdown
    ? { countdown: evidencePanelItem.countdown, need: weighInNeed, onPress: openFirstReviewSurface }
    : null;
  const brief = coachBrief && !hasActiveWorkout && !blockAwaitingDecision && !weekComplete
    ? {
      text: `${coachBrief.headline}. ${coachBrief.body}${coachBrief.lines?.length ? ` ${coachBrief.lines.join(' ')}` : ''}`,
      onDismiss: dismissBrief,
    }
    : null;
  const coaching = !initialLoading ? <TodayCoaching latestReview={latestReview} nextCheckIn={nextCheckIn} block={activePlan ? blockLink : null} brief={activePlan ? brief : null} /> : null;
  // The last workout (the approved frame's last row): its own read-only summary.
  const last = !initialLoading ? lastWorkoutRow(lastSession, Date.now(), { tonnage: lastSessionParams?.tonnage, setCount: lastSessionParams?.setCount, units }) : null;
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
  const lastWorkout = last ? <TodayLastWorkout name={last.name} when={last.when} facts={last.facts} onPress={openLast} /> : null;
  const community = !initialLoading && communityRowVisible ? (
    <HomeCommunityTodayRow
      count={communityFriendsCount}
      followingNone={communityFollowingNone}
      onFindPeople={() => {
        haptics.selection();
        navigateCrossTab(navigation, 'CommunityTab', 'Community', { segment: 'people' });
      }}
      gymLabel={communityInviteProfile?.gymLabel}
      onOpen={() => { haptics.selection(); navigateCrossTab(navigation, 'CommunityTab'); }}
      onInvite={() => {
        haptics.selection();
        shareCommunityMessage(inviteMessage({
          handle: communityInviteProfile?.handle,
          gymLabel: communityInviteProfile?.gymLabel,
        }));
      }}
    />
  ) : null;
  const plateau = showPlateauBanner ? (
    <View testID="home-plateau-note">
      <TodayRow
        first
        leadingIcon="analytics-outline"
        label={plateauBanner.line}
        accessibilityLabel={plateauBanner.line}
        onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'ExerciseDetail', { exerciseId: plateauBanner.exerciseId }); }}
      />
      <TodayTextAction label="Dismiss" icon={null} onPress={dismissPlateauBanner} accessibilityLabel="Dismiss plateau banner" />
    </View>
  ) : null;
  return (
    <TodayRedesignBody
      navigation={navigation}
      loading={initialLoading}
      line={todayLineItem}
      hero={hero}
      weighIn={panel}
      offer={offer}
      quietOffer={quietOffer}
      week={week}
      coaching={coaching}
      lastWorkout={lastWorkout}
      community={community}
      plateau={plateau}
      loadError={!!loadFailed}
      onRetry={retryLoad}
    />
  );
}
