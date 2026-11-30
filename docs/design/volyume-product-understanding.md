# Volyume: what it is and how it works today

LOC-753 (stage 1, piece 1 of LOC-742). Written 2026-11-26 from main at baseline `a0ddcde28` (app version 3.4.0). Documentation only; no source file was changed. Companion files: `docs/design/volyume-feature-inventory.md` (every screen) and `docs/design/volyume-tab-discrepancy.md` (six tabs against five).

Reading rules used: a claim is tied to a file and function that was opened. **Observed** = read in code or a header comment. **Comment claim** = rests on a code comment, not on traced behaviour. **Not traced** = looked at the surface, did not follow the whole mechanism. Technical words are explained in plain English in brackets.

## 1. What Volyume is

**Observed** (`CURRENT-APP-MAP.md` section 1, `CLAUDE.md` Section 1, `app.json`). Volyume is a strength training, nutrition and coaching app for Android and iPhone, live on Google Play and in TestFlight/App Store. People log workouts and food. A rule-based coach then builds the training plan, sets calorie and macro targets, and adjusts both every week from what was logged. There is a Community (feed, follows, messages, groups, boards) and a gym challenge facility.

Principles enforced in code:

| Principle | Where it lives | What it means for a designer |
|---|---|---|
| Fully free | `src/lib/proGate.js:43` `FULL_ACCESS_FOR_ALL = true`; store clamps tier writes (`src/store/useAppStore.js`); billing code dormant in `src/lib/payments/` | No trial, price, upsell, locked feature or "Pro" badge anywhere |
| No AI, ever | `weeklyCoach.js`, `nutritionEngine.js`, `planEngine.js`, `structure/engine.js` are pure functions | Coaching words come from fixed rules and templates; nothing is generated live |
| Offline first | `src/lib/database.js` (encrypted SQLite, SQLCipher key via `dbCrypto.js`) is the source of truth on the phone; cloud is a sync target | Every screen must work with no signal |
| Health data needs consent | `Article9ConsentScreen`, gate order in `RootNavigator` (~:2571-2737) | The consent screen cannot be skipped or reordered |
| ED-safety system | `nutritionEngine.js`, `edPatternDetector.js`, `wellbeing.js`, `weeklyCoach.js`, `coachApply.js`, composed in `lib/safetyState.js` | Many surfaces hide numbers or change words under calm mode or an open flag (section 10) |
| No personal data to analytics or error reports | `lib/observability/sentryScrub.js`, `lib/errorLog.js` | Nothing in a design may imply data is sent anywhere else |

Stack, in plain words (CLAUDE.md Section 1): React Native 0.81 with Expo 54, JavaScript, one Zustand store (`src/store/useAppStore.js`) for session and preferences, all reads and writes to the phone's database through `database.js` and `lib/food/db.js`, cloud sync through `src/lib/sync/` and Supabase (EU, Dublin). About 105 screens, five tabs.

## 2. The coaching intelligence

All of it is deterministic: the same inputs give the same output. It is split into five jobs.

### 2.1 Goals and phases (`src/lib/coachingGoals.js`)
- `PHYSIQUE_GOALS` (line 26): the goal list in three groups (`PHYSIQUE_GOAL_GROUPS` = General, Male, Female), for example Men's Physique.
- `TRAINING_PHASES` (line 229), `PHASE_LABELS`: cut (`mild_cut`), recomp, maintain, gain (`mild_bulk`, `mod_bulk`). `isCutPhase` (:215).
- `phaseToNutritionKey`, `phaseToCoachingKey`, `buildNutritionEngineInputs` (:351): turn the person's goal and phase into the inputs the nutrition engine reads.
- `GOAL_OVERLAYS` (:461) and `PHASE_OVERLAYS` (:610): goal-specific coaching notes; `getTrainingNote` (:620).
- `weakPointSetForGoal` (:163), `WEAK_POINT_MUSCLES`: the "bring up these muscles" focus list.
- `shouldShowGoalLockOnboarding` (:193), `isCompetitionGoal` (:202): competition goals trigger the Goal lock consent (a safety surface, section 10).

### 2.2 Nutrition targets (`src/lib/nutritionEngine.js`)
- `calculateNutritionTargets(inputs)` (:923): the main function. BMR by Mifflin-St Jeor or Katch-McArdle (when body fat is known), then maintenance calories (`calculateFormulaMaintenance` :637), then targets by phase and protein approach (`PROTEIN_APPROACHES` :73, caps `PROTEIN_MAX_GKGBW` 2.2 and `PROTEIN_CUSTOM_MAX_GKGBW` 3.5).
- Weight trend: `computeEWMA` (:178, fast alpha) and, separately, `weeklyCoach.js` `computeEWMA` (:60, slow alpha about 10-day memory): two deliberately different smoothings.
- `computeAdaptiveTDEEAdjustment` (:303): learns the person's real maintenance from logged intake against weight trend. `computeStepTrendModifier` (:506).
- **Safety constants** (do not touch): `kcalFloorForSex` (:721) returns 1200 (female) or 1500 (otherwise, including unknown); `FFM_FLOOR_KCAL_PER_KG = 30` (:127) with `computeFFMFloor` (:681); `MAX_SAFE_LOSS_RATE = 0.008` (0.8% of body weight per week, :111); `HARD_GATE_LOSS_RATE = 0.015` (1.5% per week, :112); `energyAvailabilityCaution` (:794); `shouldSuggestDietBreak` (:1145) after `DIET_BREAK_THRESHOLD_WEEKS = 8`.
- `getPlanNutritionContext` (:1173): how targets reconcile with the meal plan.

### 2.3 The weekly coach (`src/lib/weeklyCoach.js`, `coachApply.js`, `coachDecision.js`)
- `runWeeklyCoach(inputs)` (`weeklyCoach.js:636`): a pure function. Inputs: the weekly check-in, last 14 days of morning weights, sessions completed and planned, PRs, goal and phase, weeks in phase, counters of consecutive off-target or poor-recovery weeks, calm mode, block week, current calorie target, units, whether the wellbeing screen was positive, and an injectable clock (`nowMs`) so identical inputs give identical output. Called once, from `src/screens/CoachOutputScreen.js:2065`.
- Output (the "coaching card"): `trend` (smoothed weight, change, on target), `whatWorking`, `adjustments` for `training` (signal and note), `calories`, `steps`, `whyThisWeek`, `deloadSuggested`, `dietBreakSuggested`, `heldDecisions`, `rapidWeightLossFlag`, `ffmFloorHeld`, `adherenceNote`, `volumeSignal`, `loadSignal`, `recoveryFlag`, `hasEnoughData`. With too little data it answers "Logging consistently. The data is building." (`weeklyCoach.js` ~2712).
- Evidence confidence: `assessDataConfidence` (:216), `corroborateConfidenceLevel` (:291, photo corroboration), `GAIN_SETTLE_WEEKS = 4` (:634, early gain is read as water and glycogen).
- Calm and ED gating inside the run: `detectEdPatternFlag` and `hasEdPatternCleared` (from `edPatternDetector.js`); deficit suggestions are gated by `scoffPositive`; over-performance escalation is gated by `calmMode`.
- **Confirm then apply** (`coachApply.js` header, founder direction 2026-05-27): the coach shows each adjustment as a suggestion with an Apply button; nothing changes until the person taps. `computeCalorieTargets` (:78) re-enforces `KCAL_FLOOR` 1200 / `KCAL_FLOOR_MALE` 1500 (:41-48) at the apply step; `computeVolumeApply` (:279) with `ABSOLUTE_WEEKLY_SET_CEILING = 30`; `computeDeloadVolume` (:185); `computeDietBreakTargets` (:111); `markApplied` / `markDeclined` (:220, :242) store state inside the coach output JSON, so no schema change.
- `coachDecision.js`: `isThisWeeksDecision`, `completedDecisionsFrom`, `splitCoachDecisions` pick "this week's decision" and past ones for the Coach tab's This week card.

### 2.4 Building the plan
- Orchestrator: `src/lib/planAutoGen.js` `generateAndSavePlan` (:994), `buildPlanInputs` (:118), `generatePlanDryRun` (:2350) (preview before saving), `assessScheduleFit` (:261).
- The live builder is the **structure engine**: `src/lib/structure/release.js` `STRUCTURE_ENGINE = true`; `structure/engine.js` `buildStructurePlan` (:2373) builds a week from a rulebook (`structure/rulebook.js`), places sets in a fixed order of priorities (header comment, stages S0 to S10), and **refuses to save a plan its own checker (`structure/checker.js`) fails**. If a plan cannot be built (kit too small, too few days) it returns a refusal naming the nearest working day count (`suggestedDays`, `suggestedLength`).
- The related planner `src/lib/plan/planner.js` (`PLANNER_V2 = true` in `plan/release.js`) chooses each muscle's role (`roles.js`), sessions per week (`families.js`), set allocation (`allocate.js`), rotation (`rotation.js`) and per-week prescription (`targets.js`, `prescribe.js`) with a readiness check (`readiness.js`). `planAutoGen.js` `plannerV2PlanFacts` records "plan facts" with each plan.
- `src/lib/planEngine.js` (3,714 lines) still holds the exercise pool (`POOL` :533), volume landmarks (`computeLandmarks` :135: MEV, MAV, MRV per muscle), caps (`CAP_COMPOUND = 4`, `CAP_ISOLATION = 3`), exercise selection (`selectExercisesForMuscle` :1488), superset rules (`classifySupersetPair` :3121) and the older `generatePlan` (:3210) which `planAutoGen.js` still calls in places. **Not traced:** exactly which paths still call `generatePlan` against the structure engine; treat both as live until proved otherwise.
- Authored library plans are copied whole with their own facts and are never rebuilt automatically (`database.js` `copyPlanFromLibrary`, `lib/library/authored*`).

### 2.5 Blocks and week progression (`src/lib/mesocycle.js`)
- A plan runs as a **block** (mesocycle) of `BLOCK_PLANNED_WEEKS = 6` weeks, the last being the recovery (deload) week (`mesocycle.js:28-29`). `getBlockStatus` (:533), `blockCompletionState` (:513) return `active`, `completed` (awaiting the person's next-block decision) or `abandoned`.
- `evaluateAutoReg` (:212) and `predictDeloadWeek` (:315) read the person's feedback to bring a deload forward; `applyTimeCrunch` (:372) shortens a session to a target length.

## 3. The flexible workout sequence (workouts are NOT tied to weekdays)

This is the fact a designer is most likely to get wrong.

**Observed.** `src/lib/blockProgression.js` header: "VOLYUME TRAINING IS SESSION-SEQUENCED, NOT CALENDAR-SEQUENCED. Dates remain the authority for elapsed time, evidence freshness and history. They are not the authority for which workout is next, whether a week is finished, or whether the recovery phase has begun." `src/lib/recovery/nextInPlan.js` header repeats it: "there are no scheduled training days, and the title never names a day."

How the next workout is decided:
1. `requiredSessions(weekId, routines)` (`blockProgression.js:202`): each programme week requires every routine (session) in the plan once, in the plan's own order (`position`). The order is programme order, "not weekday and not the order things were done in".
2. `resolveWeekSessions` (:242) gives each required session one of four states from `SESSION_STATE` (:52): `outstanding`, `completed`, `skipped_by_user`, `ended_early`. A real completion outranks a skip ("if the athlete skipped Legs on Monday and then actually trained Legs on Thursday, they trained Legs").
3. `nextOutstandingSession(sessions)` (:305): the first outstanding session by `order`. `weekProgressionResolved` (:312): the week is done when every session is resolved, whatever the date.
4. `src/lib/programmePosition.js` `resolveProgrammePosition(userId)` (:97) reads the active plan, active block and workouts, walks the weeks the person has reached (never ahead of the calendar week, never past the recovery week) and returns the position. `resolveNextSession` (:251) and `isWeekComplete` (:243) are what screens call. The calendar week is still carried as `calendarWeekIndex` "but never obeyed".
5. Who consumes it: `HomeScreen.js` (:1448 onward: `position?.nextSession`; week complete shows "Week complete" instead of re-offering session 1), `PlansScreen.js` (:400, :1010) and the recovery card `recovery/nextInPlan.js`. They share one resolver so they cannot disagree.
6. The old method (a counter `programmes.next_workout_index`, `database.js` `advancePlanNextWorkout` at :6193) is retired and now does nothing; it advanced past sessions a person trained out of order.
7. Out-of-order training is a first-class action: Today's workout options sheet (`components/HomeChangeWorkoutSheet.js`) lets the person view the planned workout, start a blank session, pick a different session, or skip this one. Completing a workout resolves the session that was actually performed. "Choosing a different workout today can never renumber the programme" (`blockProgression.js` `requiredSessions` comment). Skipping and ending early are explicit resolutions with confirm copy (`skipConfirmation` :380, `endEarlyConfirmation` :399).
8. Recovery is advisory, not a scheduler. `recovery/nextWorkoutRecommendation.js` `recommendNextWorkout` (:195) always names the plan's own next session ("programmeNext") and describes each muscle's readiness; recovery times are rounded to parts of the day because each estimate carries about a 25% band. Wording describes, never instructs (D204).
9. "Week 3 of 6" is the calendar reading of the block (`getCurrentMesoWeek`, `mesocycle.js:106`); "2 of 4 done" is the session count. Both are shown on Train. A legacy rule exists for blocks created under the old pointer (`programmePosition.js` `candidateFloor`).

## 4. The training logger

- `src/screens/ActiveWorkoutScreen.js` (7,503 lines) composes components in `src/components/workout/session/`: `SessionHeader`, `SessionToolbar`, `ExerciseSection`, `SetTable` and `SetRow` (one-tap check logs a set, pre-seeded from the last working set), `RestSheet` and `ExerciseRestSheet`, `KeyboardBar` (above the phone keyboard; its last action logs the set), `HistorySheet`, `RecordLine` (a personal record appears as a line under the set table), `SessionNotesSheet`, `SessionClock`.
- Rest timer: `components/RestTimer.js`; lock-screen countdown through `modules/rest-timer-live` and `modules/live-activity`; finished alert via `lib/notifications/restEnd.js`.
- Per-set video: `ClipCameraScreen`, shares via `ShareCardScreen` (`lib/shareVideo/`, clips in `lib/clips/`).
- The logger was rebuilt from device feedback with a standing rule that nothing on the logger truncates into a neighbour at 360 dp (`docs/ux-world-class-audit-2026-07-09/_HANDOVER-AND-RESUME.md`, D220 addenda). **A redesign of the logger carries the highest regression risk in the app.**
- After finishing: `WorkoutSummaryScreen` (totals, PRs, notes, share, Community post), `lib/progress/*` records.

## 5. Nutrition logging and scanning

- Diary: `DiaryScreen.js` with `lib/food/diaryViewModel.js`; entries in `food_entries` (SQLite via `lib/food/db.js`). Meals are numbered slots (`lib/food/mealSlots.js`); water by atomic delta (`adjustWaterMl`).
- Finding food: `FoodSearchScreen.js` with a waterfall lookup (`lib/food/waterfall.js`) across bundled UK data (CoFID, Open Government Licence), Open Food Facts (ODbL) and USDA (public domain), per `CreditsScreen.js`. Recent, Suggested, Favourites tabs (`lib/food/searchTabs.js`).
- Scanning: `ScanBarcodeScreen.js` (react-native-vision-camera, live barcode) then, on a miss, `ScanLabelScreen.js` (photo of front and nutrition panel, on-device text recognition via `lib/food/ocr.js`, `ocrParser.js`). Sharing a scanned label to Open Food Facts is an opt-in in Settings > Privacy and legal.
- Custom foods, recipes (`recipeWeight.js`, `cookYield.js`), saved meals, a generated meal plan (`MealPlanScreen.js`, `lib/food/mealPlanService.js`, `mealPlanAssembler.js`) that fills only meals not yet logged; dietary needs and 14 allergen excludes (`SettingsDietaryScreen`).
- Targets and bank: `lib/food/effectiveTargets.js`, `perDayTargets.js`, `calorieBank.js` (the Higher-calorie day tool; its safety gate is unchanged under ED flag).
- Adherence for the coach: `lib/food/adherence.js`, `food/insights.js`; daily roll-ups sync as `daily_intake_rollups`.

## 6. Progress and body metrics (now inside Coach)

- Rows on Coach: `src/components/coach/CoachProgress.js` (moved unchanged from the old Progress screen): Training (`LiftProgressScreen`: exercises getting stronger, bests), Body (`BodyMetricsScreen`), Progress photos (`ProgressPhotosScreen`), Recovery (`RecoveryScreen`), Consistency, Recaps, Year of lifts.
- Weight: `hooks/useWeightTrend.js` supplies `pillarFigure`; figures are withheld under calm mode or an open ED flag (CoachProgress header). Weigh-ins from Today, the check-in or Body metrics land in `weight_log` and sync.
- Body composition and photos: `body_composition_log`, `lib/progressPhotos.js`, `modules/progress-scan-image`; hidden while the visual pillar is suppressed (`useVisualPillar`, fails closed).
- Training progress inputs: `lib/progress/planWeek.js`, `volumeStrip.js`, `pillars.js`, `lib/volumeJudgement.js` (the one role-aware weekly-sets judgement every surface reads).
- Recovery: `lib/recovery/*` (`muscleRecoveryModel`, `load.js`, `nextInPlan.js`).

## 7. The weekly check-in

- `WeeklyCheckInScreen.js`: collects energy (1 to 5, `energyScore`), training performance (`exceeded`, `hit`, `struggled`, `dropped`), adherence (with food-derived verdict and a way to confirm "I ate as planned"), recovery, notes and optional cycle question. Saved by `saveWeeklyCheckin` (`database.js`), table `weekly_checkins_v2`.
- Derivations: `lib/checkinDerive.js`. Then `CoachOutputScreen` runs `runWeeklyCoach` and shows the decision; adjustments need Apply.
- Reminder: push category `weekly_checkin_reminder` on the person's check-in day; missed check-in follow-ups (`lib/notifications/missedCheckin.js`); the next-check-in countdown is `lib/notifications/nextCheckinDate.js` and drives Coach's This week card (countdown, "Check-in is open", "This week's decision").
- The ED-pattern detector reads check-ins as well as weights and food (`edPatternDetector.js` signals: rapid loss, low energy, sustained under-adherence, weight-only check-ins).

## 8. Community

- Tab root `CommunityHubScreen.js`: header with search, activity and messages; segments Feed, People, Groups, You. Hosted through `lib/community/*` against Supabase RPCs (`transport.js`); screens never call Supabase directly.
- Nobody is in Community until they choose a handle and accept the rules (`CommunityJoinScreen`); that records the consent.
- **Sharing defaults (observed):** `lib/community/trainingProfile.js:162` `share_sessions: true` (the Join screen and the onboarding step both show the switch on with its audience before "Create profile", so joining with it on is the person's own act; it can be switched off at any time on the Training profile screen). Server side, `supabase/migrate_184` made an omitted choice on a new profile ON, `migrate_186` (applied 2026-09-26) made an omitted choice OFF so builds already installed cannot stay on silently. **Audience:** a NEW member on either join path (Join screen, onboarding step) starts with sharing on and the audience set to Followers (`trainingProfile.js:183-187` `JOIN_DEFAULT_SESSIONS_AUDIENCE = 'followers'`, used by `CommunityJoinScreen.js:211` and `lib/community/onboardingJoin.js:218`; owner answer to Stage 2 item 31, commit `b5b618f7a`). `DEFAULT_SESSIONS_AUDIENCE = 'everyone'` (`:181`) is only how a STORED settings row with no audience is read, so existing members keep their stored value or read as Everyone. A person under 18 starts with sharing off and their audience is clamped to followers (`migrate_184` header, `trainingProfile.js` ~:158-179, ICO Children's Code). **Feed opening scope** (`trainingProfile.js:193-198` `defaultFeedScope`): the gym feed if a gym is set, otherwise Everyone, until the person follows 5 people (`FEED_FOLLOWING_THRESHOLD`), then Following; an unknown follow count keeps Following. What is shared is only a session's training facts (the allow-list in `lib/community/validation.js`).
- Automatic session posts are withheld server-side while an ED flag is open and restored at its clear (`migrate_192`, CLAUDE.md status block; client gate `lib/community/ambient.js` `sessionShareGateState`). Moderation ships with the feature (`CommunityModerationScreen`, "Harmful body or eating content" is priority).
- Groups, group chat (text only, members only, 1 to 500 characters), one-to-one messages between connected people, boards, dimension pages, a gym challenge with entrant board and free-for-life grant (`migrate_201`, `migrate_203`).

## 9. Notifications

- `src/lib/notifications/`: `scheduler.js` (lays local schedules, applies quiet hours, cancels the previous slot), `handler.js` (suppression at delivery), `budget.js` (global cap: at most 2 event pushes a day and 8 a week, `EVENT_PRIORITY`), `quietHours.js` (default 22:00 to 07:00), `categories.js`, `notificationRoute.js` (tap routing).
- Pushes in use (`docs/NOTIFICATIONS_LOCKED.md` inventory): morning weight, training day reminder, weekly check-in reminder, weekly coach ready, monthly recap, year of lifts, win-back, early-activation nudge, planned-meal confirm, missed check-in, rest finished. Habit reminders sit outside the event cap.
- **Rules:** the ED-pattern flag never fires by push or email; an open flag suppresses weight and food-adjacent pushes at scheduling and at delivery and cancels those already queued (D228 item 4); calm mode only changes the return nudge, win-back and monthly recap copy; every category has a disable path. **Note:** parts of that document still describe the Pro trial and payment pushes, which are dormant since D137; treat those rows as historical.

## 10. Safety system (do not touch, CLAUDE.md Section 2)

- `lib/safetyState.js` `deriveSafetyState`: one composition of three reads (calm mode, open ED flag, failed read). Fails closed: a failed or unknown read counts as suppressed. Every surface that hides numbers uses it.
- Calm mode: `lib/wellbeing.js` (`WELLBEING_KEY`, `calm | normal | unspecified`), switched in Settings > Coaching ("Calmer coaching"). Beat UK helpline text `WELLBEING_HELPLINE` ("0808 801 0677").
- ED-pattern flag: `lib/edPatternDetector.js` (four signals; fires when they stack); raised and cleared on the phone, pushed to the cloud by migrate_182, in-app only.
- Floors: 1,500 kcal men, 1,200 women; FFM floor 30 kcal per kg; rapid-loss gate 1.5% per week; max safe loss 0.8% per week. Enforced in the engine and re-enforced at Apply.
- Guardrails are tier-blind (they never read tier).
- Surfaces that change under calm or a flag (from the headers read): Today weigh-in and calorie lines, Body metrics figures, Progress photos (hidden), share cards with weight (withheld), Higher-calorie day, weight and food pushes, Community automatic posts, Lifts rows (ratio withheld, distance kept), coaching decision wording. Not exhaustively traced; the registers `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md` (D214, D228) list them.
- Wellbeing check (SCOFF questions) and Goal lock consent are Coach "Safety checks".
- GDPR: Article 9 consent gate; EU-Dublin residency; privacy policy last updated 17 October 2026; no PII to Sentry; delete account and data export in Settings (inventory section 5).

## 11. Sync and offline, at designer level

- The phone's encrypted database is the truth; the app works offline. Writes save locally first, then push; failures queue in `pending_sync_ops` with back-off 0, 1 min, 5 min, 30 min, 2 h, 8 h, up to 6 attempts (`lib/syncQueue.js`). `lib/sync/runner.js` `syncAll()` is the single entry for four triggers (foreground, network, write, periodic) and exposes `getStatus()`: synced, pending, offline, error.
- Pull happens on session restore (`pullFromCloud` in `lib/sync.js`); conflicts are last-write-wins by `updated_at` except profiles, which merge per column (`lib/sync/registry.js` `SYNC_REGISTRY`: 22 tables including `weekly_checkins_v2`, `weight_log`, `food_entries`, `custom_foods`, `recipes`, `meal_plans`, `nutrition_targets`, `ed_pattern_flags`, `profiles`, `notification_preferences`). Deletes are soft (`deleted_at`) then removed server-side after 30 days (registry header). Workout, routine and plan tables still sync through legacy functions in `lib/sync.js`; **not traced here**, so the full table list is not claimed.
- Designer consequences: no screen may depend on being online; a "changes waiting" state exists; sign-out pushes local data first, then wipes the phone, and a guard (`lib/sync/signOutGuard.js`) stops a sync pulling rows back into the database mid-wipe; a new device pulls everything after sign-in; video clips and photos are local files with a keep-days setting.

## 12. What each tab is for (current main, five tabs)

**Today.** The person opens the app wanting to know "what should I do now?" Today answers with the next workout (decided by programme position, not weekday), a one-tap morning weigh-in and a single line only when something needs them (a check-in, a decision, a plan update). It should be fast, calm and never a dashboard of everything.

**Train.** The person wants to see their programme and manage it: where they are in the block, what is done this week, recent sessions to repeat, and the tools to change the plan, find another plan, record an injury or look at past blocks. This is the home of the plan, not of progress charts.

**Nutrition.** The person wants to log food quickly against today's calorie and macro targets, by search, barcode or label scan, see what is left, plan meals and see adherence over time. It is the daily diary, with targets visible.

**Coach.** The person wants to know "is this working, and what should change?" It holds the weekly loop (countdown, check-in, the week's decision and past decisions), the progress evidence (strength, body, photos, recovery, consistency, recaps), the coaching setup (goal, phase, targets) and the safety checks. In the approved six-tab design this job is split between a Progress tab and a Coach tab.

**Community.** The person wants company and accountability: see what others they follow trained, find people at their gym or training like them, message, join groups and a gym challenge. It is optional, consent-gated and privacy-first.

(Former tab, in the approved images: **Progress.** The person wants proof of change: strength direction, bodyweight trend, this week's training, photos and recovery. On main this is the "Your progress" and "Looking back" sections of Coach plus the week and volume on Train.)

## 13. For the design assessment

Facts a designer must not get wrong, each tied to code:

1. **Workouts are not scheduled to weekdays.** The next workout is the first outstanding session in plan order (`blockProgression.nextOutstandingSession`, `programmePosition.resolveNextSession`); a week is finished when every required session is done, skipped or ended early, whatever the date (`weekProgressionResolved`). Today must never show "Monday: Chest". People can train out of order, do a blank session, skip, or train extra. A rest-day calendar or a weekday strip would be inventing a concept the product removed on purpose. Day cells on Train show Monday to Sunday completion only as a record of what was done that week.
2. **New blocks are six weeks, the last a recovery week** (`mesocycle.js` `BLOCK_PLANNED_WEEKS`, written by `database.js` `activatePlanWithBlock` :5976-6015; older blocks fall back to 5 weeks, `database.js:6296`). A finished block waits for the person's decision (Today sheet "Choose what comes next"). The approved Train image's "Week 3 of 8" is not a length main's block writer creates; treat it as a sample value (per the READ ME the prototype's values are not production logic). Not traced: any other path that sets a different block length.
3. **The product is fully free.** No tiers, trial, price, upgrade or locked badge (`proGate.js` `FULL_ACCESS_FOR_ALL = true`). Billing files exist but are unregistered and must not leak into the experience.
4. **The coach is deterministic, not AI.** Do not draw chat bubbles, "Ask coach", typing indicators or a conversational coach. The approved Coach image shows a status, a review button and a check-in; the prototype's "placeholder dialogues are not production logic" (READ ME). The coach speaks in fixed, calm, plain-English copy (`docs/COACHING_VOICE_SYNTHESIS_LOCKED.md`): no shame, no guilt, no clipped commands; British English; **no em dash in user-facing text** (lint enforces it).
5. **Suggestions need a tap.** Calorie and training adjustments from the weekly coach are applied only when the person taps Apply (`coachApply.js`).
6. **Calorie floors and ED gating exist.** 1,500 kcal men, 1,200 women; the engine and Apply both enforce it; under calm mode or an open ED flag many numbers disappear (weigh-in figures, trend, photos, some share cards). A layout that always shows weight, calories remaining or a progress ring must have a state with those withheld (`lib/safetyState.js`). The approved Today draws "3,802 kcal remaining" and "Morning weight"; both need their safe state designed.
7. **The weigh-in and food notifications never fire under an open flag**, and the ED flag itself never uses push.
8. **Community sharing defaults:** a new member joining today (either join path) sees "Share what I did" switched ON with the audience set to Followers, and can change either before creating the profile and at any time afterwards; a stored row with no audience reads as Everyone (existing members); under-18s start with sharing OFF and are clamped to followers. Automatic posts are withheld while an ED flag is open. The only thing posted without the person composing it is that on-by-default session share, which they see switched on before joining and can turn off; every other post is composed and tapped by the person (`CommunityComposeScreen` header). The feed opens on the gym feed if a gym is set, else Everyone, until 5 follows, then Following (`defaultFeedScope`). Share cards never carry name, bodyweight, measurements or private notes (one founder-approved exception: the progress card, withheld under calm or ED flag).
9. **Health consent, sign-out, account deletion, data export, privacy settings, What's new** all exist and are not in the approved images; they must have a home (inventory sections 5 and 7).
10. **Five tabs on main, six in the approved images.** See the tab-discrepancy file. A redesign that restores a Progress tab must re-point notifications, deep links (`volyume://progress`), cross-tab helpers and the guard tests D231 re-pointed (about a dozen files, see `git show 2962dd6f1 --stat`), and move the pieces D231 placed on Train back.
11. **Onboarding fields are enforced.** Biological sex (and every required field) blocks progress with no default (`proOnboarding.sexGate.test.js`).
12. **Injuries and limitations are plan inputs, not decoration.** They change swaps and plan building (`HowYouTrain*`, `AvoidedMovements`); wording avoids "injury", "restricted" for baseline capability.
13. **Logger rules:** 360 dp must not truncate; 48 dp targets; the phone's maximum accessibility text size must be checked for any screen change (CLAUDE.md "Testing on device").
14. **The founder cannot run a simulator** and works from a phone; builds are run only by the founder; every change needs a physical-device checklist. Builds cost money and are never started without an explicit go.
15. **Dark is the default theme**; Light and "Match phone" exist (`SettingsDisplayScreen`). The approved images are light with an amber accent; tokens must come from `src/styles/theme.js`, not hard-coded values (`docs/rules/styling.md`).
16. **Approved image values are samples.** "204 lb", "3,802 kcal", "Men's Physique Off Season - Allan" are sample data; units follow the person's setting (`SettingsUnits`).

What is not established by this investigation: the visual comparison of every one of the original-app reference screenshots (the "Original app - functional reference" folder was not opened); exact per-screen behaviour beyond header comments and navigation targets; the legacy sync tables; runtime behaviour (nothing was run or built).
