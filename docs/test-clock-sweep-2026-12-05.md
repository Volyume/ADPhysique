# Wall-clock sweep of the test suite, 5 Dec 2026 (LOC-948)

Scope: every `*.test.js` under `src` and `scripts` that contains `new Date()` or
`Date.now()` (254 files). 29 of them already pin or fake the clock. The other
225 read it unpinned. Most only build relative timestamps ("two days ago"),
which cannot fail on a weekday. The 85 below also read the calendar (week
start, day key, weekday, hour), so they could.

Checked: each of the 85 was run once under an offset clock set to Saturday
5 Dec 12:00 (TZ=Europe/London, `-w 4`, machine load about 20 on 6 cores).
83 passed. Two failed: `CoachReviewToDecision.chain` (a real weekday fault,
owned by LOC-866, passes on a Tuesday) and `coachValidation/persistence`
(a 15 s cold-load timeout, passes alone on Saturday and Tuesday).

NOT checked: the 140 relative-timestamp-only files were not run under an
offset clock; the 85 were run on one weekday (Saturday) only, not all seven;
day-boundary times (23:50, 00:10) were run for the four fixed suites only.
Not fixed here: none of the 85 failed for a weekday reason except the chain
test, so none was changed. They stay on the list as the next suites to move
onto `src/__tests__/helpers/pinClock.js` if one ever fails on a calendar day.

## Second sweep: suites that load a screen inside a test (review of LOC-948)

The cause behind the 65 failures is not about the clock. A suite that
requires a screen inside a test pays for the screen's whole module graph,
transform included, out of that test's own limit; on a cold transform cache
under load that is more than 5 s or 20 s, the test times out, its unfinished
act() overlaps the next test's and the rest of the file fails. Integration
runs start cold, so this stops them. LOC-397 found the same cause in the
screen-mount suites and added `preloadModuleGraph` / `preloadScreens` in
`src/__tests__/mountGuards.js`; this sweep uses that mechanism, not a second one.

Found by scanning every `*.test.js` for a screen required in a function body
(not in a string, not in a jest.mock factory): 50 candidate files.

- 19 already preloaded by LOC-397, untouched:
  - `src/__tests__/proOnboardingFirstRun.mount.test.js`
  - `src/__tests__/screen-mount.corruptedDb.test.js`
  - `src/__tests__/screen-mount.emptyArrays.test.js`
  - `src/__tests__/screen-mount.loggerActiveWorkout.test.js`
  - `src/__tests__/screen-mount.loggerAutoAdvance.test.js`
  - `src/__tests__/screen-mount.loggerEntryTyped.test.js`
  - `src/__tests__/screen-mount.loggerLivePrescription.test.js`
  - `src/__tests__/screen-mount.loggerManyExercises.test.js`
  - `src/__tests__/screen-mount.loggerRestoreReplay.test.js`
  - `src/__tests__/screen-mount.loggerWarmupsLoc860.test.js`
  - `src/__tests__/screen-mount.mealPlanDayType.test.js`
  - `src/__tests__/screen-mount.nutritionForm.test.js`
  - `src/__tests__/screen-mount.nutritionGoals.test.js`
  - `src/__tests__/screen-mount.proOnboardingResume.test.js`
  - `src/__tests__/screen-mount.proScreens.test.js`
  - `src/__tests__/screen-mount.routeParams.test.js`
  - `src/__tests__/screen-mount.scaleStress.test.js`
  - `src/__tests__/screen-mount.workoutLifecycle.test.js`
  - `src/screens/__tests__/PlansScreen.d231Train.test.js`
- 18 fixed here: 3 HomeScreen suites and 13 others with `preloadModuleGraph`
  at module scope, and 2 that reset modules or register `jest.doMock` before
  their own require (`persistence`, `SettingsFaqScreen`) with
  `preloadForResettingSuite`, the isolated-registry variant added next to
  `preloadModuleGraph`:
  - `src/__tests__/coachValidation/persistence.test.js`
  - `src/__tests__/tier-screens-mount.test.js`
  - `src/screens/__tests__/CoachOutputScreen.goalLabel.test.js`
  - `src/screens/__tests__/CommunityCompose.test.js`
  - `src/screens/__tests__/HomeScreen.d218Reporting.test.js`
  - `src/screens/__tests__/HomeScreen.d231Today.test.js`
  - `src/screens/__tests__/HomeScreen.recoveryRecommendation.test.js`
  - `src/screens/__tests__/HomeScreen.redesign.test.js`
  - `src/screens/__tests__/HomeScreen.stateMatrix.test.js`
  - `src/screens/__tests__/PlansScreen.redesign.test.js`
  - `src/screens/__tests__/SettingsFaqScreen.test.js`
  - `src/screens/__tests__/YouScreen.d231Coach.test.js`
  - `src/screens/__tests__/YouScreen.redesign.test.js`
  - `src/screens/__tests__/appleNoNamePrompt.mount.test.js`
  - `src/screens/__tests__/cp10BatchGLane1LiveTheme.test.js`
  - `src/screens/__tests__/cp10BatchGLane2LiveTheme.test.js`
  - `src/screens/__tests__/step10.beforeAppAndSettings.test.js`
  - `src/screens/__tests__/step10.settingsStylesSweep.test.js`
- 13 left alone, each for a reason. `lazyScreens.guard` requires a fixture, not
  a screen. `clips.wiring.guard`, `recoveryPlace.guard` and
  `d228Item6.orphans.guard` quote a `require` line as source text and never
  load the screen. `SettingsProfileScreen.dietOptions.guard` loads its screen in
  a `describe` body, which Jest runs while it collects the file, so it is
  outside any test limit. The other eight are component
  suites (`MuscleRecoveryList`, `PlanWeekCard`, `ReadinessCards.recoveryByMuscle`,
  `Text.redesign`, `VolyumeChart`, `HubInboxRows`, `diaryAudit.2026-10-16`,
  `VideoTrimBar`) whose graphs are small; none failed cold in a run of the
  50. The list:
  - `src/__tests__/d228Item6.orphans.guard.test.js`
  - `src/screens/__tests__/SettingsProfileScreen.dietOptions.guard.test.js`
  - `src/__tests__/lazyScreens.guard.test.js`
  - `src/components/__tests__/MuscleRecoveryList.test.js`
  - `src/components/__tests__/PlanWeekCard.test.js`
  - `src/components/__tests__/ReadinessCards.recoveryByMuscle.test.js`
  - `src/components/__tests__/Text.redesign.test.js`
  - `src/components/__tests__/VolyumeChart.test.js`
  - `src/components/community/__tests__/HubInboxRows.test.js`
  - `src/components/food/__tests__/diaryAudit.2026-10-16.test.js`
  - `src/components/share/__tests__/VideoTrimBar.test.js`
  - `src/screens/__tests__/clips.wiring.guard.test.js`
  - `src/screens/__tests__/recoveryPlace.guard.test.js`

Cold runs (`--no-cache -w 4`, machine load about 9 to 16 on 6 cores):

- before: 6 of the 50 failed cold in my run (`persistence`, `tier-screens-mount`,
  `HomeScreen.d218Reporting`, `HomeScreen.recoveryRecommendation`,
  `YouScreen.d231Coach`, `appleNoNamePrompt.mount`); the reviewer's own run of
  six of them failed 5 suites and 65 tests. Which suites fail varies with load.
- after (round 3, all 23 touched suites including the guards): 23 of 23 pass,
  357 tests. Round 4 removed the preload from two of them (they now match base),
  leaving 21 touched suites; their counts are in the LOC-948 hand-off.

`persistence` registers its expo mocks inside the test, so its four platform
mocks sit in one function that both the preload and the test call. In
`preloadForResettingSuite` a load that throws is dropped (best effort).

Guard: `src/__tests__/mountGuards.test.js` (the file that owns the preload
rule) fails any suite that requires a screen inside a test, hook or helper
function without a preload at the top of the file, whichever of the repo's
forms it uses. It reads the syntax tree, so a require in a `describe` body or
at module scope (collection time, no limit), a quoted `require` in a source
assertion, and a require inside a `jest.mock` factory are not counted. Its
self-test pins each preload form and both directions of the describe rule.

Not covered: modules that are heavy but not screens (a database or engine
graph) loaded inside a test are not scanned; no suite outside the 50 was run
cold; the isolated variant warms the transform cache only.

## The 85 calendar-sensitive, unpinned suites
- `src/__tests__/coaching-simulation.test.js`
- `src/__tests__/coachValidation/persistence.test.js`
- `src/__tests__/coachValidation/properties.test.js`
- `src/lib/food/__tests__/batchedEntryWrites.test.js`
- `src/__tests__/campaign6.reinstall.test.js`
- `src/lib/food/__tests__/importHistory.test.js`
- `src/__tests__/campaign15.reinstallContract.test.js`
- `src/__tests__/campaign5.firstUse.test.js`
- `src/__tests__/campaign4.boundaries.test.js`
- `src/__tests__/coachValidation/temporal.test.js`
- `src/__tests__/coachValidation/scenarios.training.test.js`
- `src/lib/__tests__/weeklyCoach.d15ExceededEscalation.test.js`
- `src/lib/__tests__/d218.reportingReaders.test.js`
- `src/lib/__tests__/weekWindows.test.js`
- `src/lib/__tests__/database.rebuildPlanKeepingBlockV2.test.js`
- `src/lib/__tests__/weeklyCoach.f10.test.js`
- `src/lib/__tests__/coachLongitudinal.test.js`
- `src/lib/__tests__/offseasonAllan.simulation.test.js`
- `src/lib/__tests__/weeklyCoach.d16AutonomyHold.test.js`
- `src/lib/__tests__/capabilityAdherence.test.js`
- `src/lib/__tests__/upwardGateCompression.test.js`
- `src/lib/__tests__/coachIntervention.test.js`
- `src/lib/__tests__/bodyMetricValidate.test.js`
- `src/lib/__tests__/notifications.handler.test.js`
- `src/lib/__tests__/weeklyCoach.test.js`
- `src/lib/__tests__/bodyMetricsDisplay.test.js`
- `src/lib/recovery/__tests__/nextLikelyTrainingTime.test.js`
- `src/lib/notifications/__tests__/returnNudge.test.js`
- `src/lib/__tests__/campaign1.integrity.test.js`
- `src/lib/__tests__/weeklyCoach.stage4.fatigueContext.test.js`
- `src/lib/__tests__/swapScope.review.test.js`
- `src/lib/__tests__/weeklyCoach.stepTrend.test.js`
- `src/lib/__tests__/weeklyCoach.evidencedClaims.test.js`
- `src/lib/__tests__/blockAdvisor.test.js`
- `src/lib/__tests__/coachResponse.test.js`
- `src/lib/__tests__/coachLearningLoop.test.js`
- `src/lib/__tests__/weeklyCoach.signals.audit.test.js`
- `src/lib/__tests__/weeklyCoach.gainCeiling.test.js`
- `src/lib/community/__tests__/homeFriendsRow.test.js`
- `src/lib/__tests__/engine-invariants.test.js`
- `src/lib/__tests__/standDown.deedHooks.test.js`
- `src/lib/__tests__/morningWeightNewest.realdb.test.js`
- `src/lib/__tests__/engineRobustness.fuzz.test.js`
- `src/lib/__tests__/coachAdversarial.test.js`
- `src/lib/__tests__/adaptiveTdee.b1.replay.test.js`
- `src/lib/__tests__/checkinCoachAudit.guard.test.js`
- `src/lib/__tests__/progressSeries.test.js`
- `src/lib/community/__tests__/trainingConsistency.test.js`
- `src/lib/notifications/__tests__/campaign14.inactivityStandDown.test.js`
- `src/lib/__tests__/coachCrossDomain.test.js`
- `src/lib/__tests__/planRebuild.test.js`
- `src/lib/notifications/__tests__/blockReadyRelay.test.js`
- `src/lib/widgets/__tests__/writer.test.js`
- `src/screens/__tests__/FoodInsightsScreen.test.js`
- `src/screens/__tests__/YouScreen.redesign.test.js`
- `src/screens/__tests__/CommunityHub.states.test.js`
- `src/screens/__tests__/DiaryScreen.batch3Nutrition.test.js`
- `src/screens/__tests__/WorkoutHistoryScreen.progressAudit20260924.test.js`
- `src/components/__tests__/ReadinessCards.rateLastSession.test.js`
- `src/lib/recovery/__tests__/load.test.js`
- `src/lib/sync/__tests__/sync.regressionMatrix.test.js`
- `src/lib/shareCard/__tests__/greatWeek.integration.test.js`
- `src/screens/__tests__/CoachOutputScreen.goalLabel.test.js`
- `src/screens/__tests__/HomeScreen.weekBoundaryConsistency.guard.test.js`
- `src/screens/__tests__/FoodInsightsScreen.redesign.test.js`
- `src/lib/notifications/__tests__/budget.test.js`
- `src/lib/notifications/__tests__/trainingHabitSchedule.test.js`
- `src/screens/__tests__/CommunityGroup.test.js`
- `src/components/__tests__/PhotoDateRangeSheet.test.js`
- `src/components/__tests__/ReadinessCards.recoveryByMuscle.test.js`
- `src/components/__tests__/PhotoDetailsSheet.test.js`
- `src/screens/__tests__/CoachReviewScreen.d218Lookup.test.js`
- `src/screens/__tests__/H2.sourceGuards.test.js`
- `src/screens/__tests__/CoachReviewToDecision.chain.test.js`
- `src/screens/__tests__/WorkoutHistoryScreen.loc868.test.js`
- `src/screens/__tests__/ProgressPhotosScreen.addFlow.test.js`
- `src/screens/__tests__/FoodSearchScreen.levelUp.test.js`
- `src/screens/__tests__/WorkoutHistoryScreen.d218Reporting.test.js`
- `src/screens/__tests__/CoachOutputScreen.progressScanAssessment.test.js`
- `src/screens/__tests__/PlansScreen.d231Train.test.js`
- `src/screens/__tests__/YouScreen.d231Coach.test.js`
- `src/screens/__tests__/HomeScreen.recoveryRecommendation.test.js`
- `src/components/__tests__/ProgressSections.workloadCopy.test.js`
- `src/screens/__tests__/PlansScreen.redesign.test.js`
- `src/screens/__tests__/CoachReviewScreen.week.test.js`
