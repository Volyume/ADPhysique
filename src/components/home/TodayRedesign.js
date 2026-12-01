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
 * It lives apart from HomeScreen.js so the legacy render stays byte-for-byte
 * what it was, and so the redesigned regions can be tested without mounting
 * the whole screen.
 */
import { View, StyleSheet } from 'react-native';
import EmptyState from '../EmptyState';
import TodayStrip from '../TodayStrip';
import CoachingSetupCard from '../CoachingSetupCard';
import HomeHowYouTrainOfferCard from '../HomeHowYouTrainOfferCard';
import HomeCommunityIntroCard from '../HomeCommunityIntroCard';
import HomeCommunityTodayRow from '../HomeCommunityTodayRow';
import EvidencePanel from './EvidencePanel';
import TodayRedesignBody from './TodayRedesignBody';
import TodayHero from './TodayHero';
import { TodayChip, TodayRow, TodayTextAction, TodayPanel, DesignText } from './TodayDesign';
import { TodayWeekStats, TodayCoaching } from './TodayWeek';
import * as haptics from '../../lib/haptics';
import { sessionDisplayName } from '../../lib/blockProgression';
import { weekCompleteLine } from '../../lib/planDisplay';
import { activationBannerLine } from '../../lib/activationNudge';
import { BLOCK_START_SENTENCE } from '../../lib/blockExplain';
import { inviteMessage } from '../../lib/community/earlyDays';
import { shareCommunityMessage } from '../../lib/community/links';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';
import { openCoachingSetup } from '../../hooks/useCoachingSetUp';
import { snoozeCoachingCard } from '../../lib/coachingSetup';
import { localWeekStartMs } from '../../lib/dayKey';
import { formatDate } from '../../lib/displayFormat';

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
    planProgress,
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
    weekCompleteChipLine,
    latestCoachOutput,
    latestCoachDecisionComplete,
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
  const readinessChip = readinessSummary ? (
    <TodayChip
      line={readinessSummary.line}
      onPress={() => { haptics.selection(); setShowBlockShape(true); }}
      accessibilityLabel="See the shape of your training block and what the effort target means"
    />
  ) : null;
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
        eyebrow="Block complete"
        name="Every week of this block is done"
        plainName
        primary={{
          title: 'Choose what comes next',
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
      >
        {readinessChip}
      </TodayHero>
    );
  } else if (weekComplete) {
    hero = (
      <TodayHero
        eyebrow="Week complete"
        name="Every session done this week"
        plainName
        sub={weekCompleteLine(planAllWorkouts[0]?.name)}
        actions={[anotherSession]}
      >
        {readinessSummary?.line !== weekCompleteChipLine ? readinessChip : null}
      </TodayHero>
    );
  } else if (activePlan && displayWorkout) {
    hero = (
      <TodayHero
        eyebrow={recoveryLabel ? `${recoveryLabel} · ${planProgress}` : planProgress}
        onOptions={() => { haptics.selection(); setShowChangeWorkout(true); }}
        name={sessionName}
        siblings={planAllWorkouts.map((r) => r.name)}
        sub={circuitLine || (exerciseTotal ? `${exerciseTotal} exercises` : null)}
        primary={{
          title: isStartingWorkout ? 'Starting...' : 'Start workout',
          icon: 'play',
          onPress: () => handleStartNextWorkout(false),
          disabled: isStartingWorkout,
          accessibilityLabel: isStartingWorkout ? 'Starting workout' : `Start ${displayWorkout?.routine?.name || 'workout'}`,
          testID: 'today-start',
        }}
      >
        {readinessChip}
        {coachBrief ? (
          <View style={styles.briefRow}>
            <DesignText role="detail" muted style={styles.briefText}>
              {`${coachBrief.headline}. ${coachBrief.body}${coachBrief.lines?.length ? ` ${coachBrief.lines.join(' ')}` : ''}`}
            </DesignText>
            <TodayTextAction label="Dismiss" icon={null} onPress={dismissBrief} accessibilityLabel="Dismiss coaching brief" />
          </View>
        ) : null}
      </TodayHero>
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
    hero = (
      <View>
        <EmptyState
          icon="barbell-outline"
          title="No active plan yet"
          text={`Start with a plan and your coach builds one from your setup. If you just signed in on this phone, your existing plan may still be arriving. ${BLOCK_START_SENTENCE}`}
          actionLabel="Start with a plan"
          onAction={handleStartWithPlanPress}
          busy={preparingPlan}
          secondaryLabel="Browse plans"
          onSecondary={() => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'PlanLibrary'); }}
        />
        <TodayRow
          first
          leadingIcon="barbell-outline"
          label="Start your first workout"
          detail="Log your sets as you go. You do not need a plan to start, and next time Volyume will start you at the weights you log today."
          accessibilityLabel="Start your first workout"
          onPress={() => startBlankSession()}
        />
      </View>
    );
  }
  // While the first load settles the skeleton stands in; a plan-less hero
  // must not flash up before the plan is read.
  if (initialLoading) hero = null;

  // The weigh-in panel: same gates and props as the legacy strip above.
  const weighIn = !initialLoading && user?.id && coachingSetUp && todayWeight == null ? (
    <TodayStrip
      bwu={bwu}
      todayWeight={todayWeight}
      lastWeightKg={recentWeights.length ? recentWeights[recentWeights.length - 1] : (userProfile?.weightKg ?? null)}
      lastWeighInKg={recentWeights.length ? recentWeights[recentWeights.length - 1] : null}
      withholdFigures={firstReviewFacts?.edFlagOpen !== false}
      prefillLastWeight={firstReviewFacts?.weightFiguresWithheld === false}
      savingWeight={savingWeight}
      onLogWeight={handleLogWeight}
      openWeightSignal={route?.params?.openWeightLog ?? null}
      onOpenTrend={() => navigateCrossTab(navigation, 'ProfileTab', 'You', { focusWeightTrend: true })}
      everLogged={hasEverLoggedWeight}
      asRows
    />
  ) : null;
  // The grey panel: the weigh-in row (above) and the "Log food" row (CEO
  // ruling B2 on LOC-825): no figures, shown in every state, opening the diary.
  const foodRow = !initialLoading ? (
    <TodayRow
      first={!weighIn}
      inPanel
      chevron={false}
      testID="today-log-food"
      leadingIcon="restaurant-outline"
      label="Nutrition"
      trailing={<TodayTextAction label="Log food" onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'DiaryTab', 'Diary'); }} />}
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
  const quietOffer = coachingSetupCardShown && coachingCardModeState === 'compact' ? (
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
  const weekSessions = (programmePosition?.sessions ?? []);
  const week = !initialLoading && (weeklyShown || weekSessions.length > 0) ? (
    <TodayWeekStats
      sessions={weekSessions.length > 0 ? { done: weekSessions.filter((x) => x?.state === 'completed').length, of: weekSessions.length } : null}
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
  const nextCheckIn = weeklyShown && evidencePanelItem?.countdown
    ? { countdown: evidencePanelItem.countdown, onPress: openFirstReviewSurface }
    : null;
  const coaching = !initialLoading ? <TodayCoaching latestReview={latestReview} nextCheckIn={nextCheckIn} /> : null;
  // The pane keeps its rows; its countdown now lives in "Next check-in", so a
  // neutral pane (the countdown alone) has nothing left to draw.
  const paneHasRows = !!evidencePanelItem && (evidencePanelItem.rows.length > 0 || !!evidencePanelItem.title);
  const evidence = weeklyShown && paneHasRows ? (
    <EvidencePanel panel={{ ...evidencePanelItem, countdown: null }} onPress={openFirstReviewSurface} testID="evidence-panel" />
  ) : null;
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
      evidence={evidence}
      community={community}
      plateau={plateau}
    />
  );
}

const styles = StyleSheet.create({
  briefRow: { marginTop: 6, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 8 },
  briefText: { flexShrink: 1 },
});
