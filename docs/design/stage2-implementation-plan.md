# Stage 2, piece 4: implementation and regression testing plan

LOC-769. Status: **FINAL, 2026-11-29** (draft 1 `b3f2693bd`, draft 2 `574a45e57` approved, this version finalised after LOC-768 passed). Written from saved documents only, on the owner's instruction (LOC-742 comment eb335754): no new research, no design decision reopened.

**Approved sample baseline: `2191512818872a9f519495cdc09e945950402f77`** (LOC-804, round 3g). Review record: `082c1ab96aa20f72057bec50a69992bf947b9261`, `docs/design/stage2-piece3-design-review.md`, items 1 to 65, each with an outcome and all fixed. Where this plan says "the approved samples" it means that tree. A sample change after it needs a new line here.

Inputs, all read in full:
- `docs/design/` on the LOC-742 branch (`e99283eec`): feature inventory, stage 1 assessment, suggestions S1 to S15, fixes register.
- Piece 1 `stage2-design-system.md` and `stage2-coverage.md` (LOC-764, `95628057d`).
- Piece 2a `stage2-2a-coverage.md`, `stage2-2a-findings-covered.md` (LOC-766, on the LOC-779 branch) and the piece 2b `stage2-findings-trace.md` (LOC-767, `1c8fe4509`: rows, improvements placed, defects seen in today's screens).
- Piece 5 trace of the 447 carried findings, also called `stage2-findings-trace.md` (LOC-765, `d4c633488`).
- **Path clash:** the two traces are different files at the same path, `docs/design/stage2-findings-trace.md`. This plan cites each by its commit. The LOC-742 combine must rename one (raised in the hand-off).
- Piece 3 review record (LOC-768, `082c1ab96`): **passed at round 3g**, 65 defects raised and fixed (round 1: items 1 to 41; round 2: 42 to 45; round 3: 46 to 65). Section 4 maps every item to a step.
- Sample fix specs at the baseline: `stage2-round3d-fixes-spec.md`, `stage2-round3f-fix-spec.md`, `LOC-793-spec.md`.

Not read, and so not claimed: the final sample renders and the approved PNGs themselves (their content is taken from the documents above), anything on a phone. I did not re-render any frame for this plan.

## 1. Rules for the whole build

1. **Safety is restyled, never changed.** Gates, floors, withheld figures and Beat UK signposting stay as the code has them (CLAUDE.md section 2). A build step touching `nutritionEngine.js`, `edPatternDetector.js`, `wellbeing.js`, `weeklyCoach.js`, `coachApply.js`, `safetyState.js` or the consent gate in `RootNavigator.js` is out of scope; if a screen needs it, STOP and ask. Every restyled safety surface keeps its existing test file green and gains a state-matrix test (calm, open flag, failed read, positive screening score, as S15 lists).
2. **Presentation only.** No schema, sync, engine or billing change. The dormant billing screens stay unregistered and undrawn.
3. **The preview kit is the reference, not the code to ship.** Production reuses the existing components, restyled (table in section 3, step 2). `src/preview/` stays isolated (`previewIsolation.guard.test.js`) and nothing in production imports it.
4. **One screen group per merge.** Each step is a small commit set that passes `npm run lint && npm test`, is lead-reviewed and merged the same session (CLAUDE.md section 2). Builds, version bumps and What's new entries are the founder's call, not part of any step.
5. **British English, no em dash**, calm voice, no new dependency (Inter, `react-native-svg` and React Navigation are already in the app).

## 2. Decisions needed before the build starts

Not decided in any document I read (D5 and the D231 and `NOTIFICATIONS_LOCKED.md` points in Step 3 also need the owner). Each needs the owner (CLAUDE.md section 4, no silent corner-cutting). I give no recommendation.

| # | Question | Options |
|---|---|---|
| D1 | **Dark theme.** The approved design is light only (design system, "For the owner", 1). The live app defaults to dark and offers Light, Match phone, high contrast and colour-blind palettes (`SettingsDisplay`). | (a) Redesign is light only and the dark option is retired. (b) Light redesign first, dark and accessibility palettes re-derived from the same tokens in a later step. (c) Ship light, keep today's dark screens until (b) is done. |
| D2 | **How the redesign reaches users while half-built.** Five tabs and a restyled Today beside an old Train would show two styles in a live app. | (a) One redesign flag, set off, all steps merge behind it, switched on when the whole set is done. (b) Ship step by step, each merged step live. |
| D3 | **Community off the tab bar** will probably lower opens (stage 1 assessment, "the case against"). Owner chose it; confirm the S14 count and dot are enough, or add a review point after release. | confirm / add a measure (the growth telemetry already exists) |
| D4 | **Sign-out wording** (review item 40): draw LOC-396's wording, which is not on main. Build waits for LOC-396 to land, or takes its text. | wait / take the text |
| D5 | **The LOC-407 combine branch (51 carried rows) and when it merges.** Only sign-out and workout-test fixes were kept after LOC-303 was replaced (owner, 2026-11-26). Rows such as F-018, F-073, F-089, F-164, F-251, F-306, F-328, F-364 and F-425 are correct but were not named. Merging the branch changes how much the steps redo, but also brings its design rows into main. | (a) Merge only the sign-out and workout-test fixes, before Step 1. (b) Also merge the other correctness rows listed in section 5. (c) Merge nothing; each step redoes what it needs. |

## 3. Build order

Order: foundations, then the shell, then the screens people use daily, then the long tail. Each step lists the existing guards that must stay green (all in `src/**/__tests__`), the new tests, and the picture-tool use (`bash scripts/paper-render/run.sh`, `PAPER_RENDER_ONLY=<ScreenName>`, concurrency 1 to 2, once at 412, once at 360, once at 360 with 2.0x text, only for screens the step changed).

### Step 1. Tokens and type
- Port `src/preview/kit/tokens.js` into `src/styles/theme.js` as the light palette (ink, muted, surface, line, outline `#8e949a`, amber marker only, track), the Inter roles and the text-size caps (reading 2.0x, titles 1.3x, tab and numerals 1.15x). Subject to D1.
- Guards: `styles/__tests__/theme.test.js`, `layout.test.js`, `narrowBucket.test.js`, `Button.hierarchy.guard.test.js`, `cp10*LiveTheme.test.js`.
- New: port `previewTokens.test.js` (contrast 4.5:1 for ink and muted, amber never a text colour) against the real theme.
- Pictures: none yet (no screen changes).

### Step 2. Shared components, restyled in place
Existing component to change, per the design system table: `Button.js` (one charcoal fill per screen, outlined Scan, text actions), `ScreenHeader.js`, `Card.js`, `NavRow.js`, `SectionLabel.js`, `VolyumeChart.js` and `Sparkline.js` (ring with start tick, week bar, labelled macro bar), `BottomSheet.js`, `Skeleton.js`, `Toast.js`, `EmptyState.js`, `SegmentedControl.js`; new small parts for `ClampedName` plus the look-alike rule and a shared number and date formatter.
- From review items 3, 5, 11, 43, 45, 49, 51, 57, 58, 60, 61, 63 and notes 1 and 4 (class items, fixed once here, then every user re-checked):
  - **Figures follow text size** (3): the figure and stat parts grow with the setting.
  - **One formatter** (5, 51, 63, 60): "×", the minus sign, "Sep", "–" ranges, " · " separators, thousands separators ("1,625"), spaced units ("228 g"), and a figure kept with its unit. Inline text joins them with a no-break space. Display figures are a wrapping row of whole pieces ("1,992" over "kcal/day"), never shrunk and never clipped (61).
  - **Long names** (11, 43): more lines at large text, the full name reachable and read by screen readers. The "Show full name" control appears **only when the name is actually cut**. A name of 24 or more characters that fits must not offer "Show fewer lines". Production has no such control today (no match in `src`), so this is new behaviour.
  - **Charts** (45, 57, 58): value labels sit in a gutter beside the plot, never where the line can cross them; day labels have their own column and never sit under a bar track at 2.0x. Dots follow the live rule (every logged day when six or fewer; `FoodInsightsScreen.js:501`); the seven-point Body metrics and exercise charts draw the line alone, as live.
  - **Selector** (49): the time-range control (`SegmentedControl`) shows a visible selected state, and is not the block-progress bar.
  - **No clipping** (61, 62): no text is wider than its box or its nearest clipping ancestor at any size. Card and chip rows reflow to fewer per row instead of cutting a word.
- Guards: `Button.hierarchy`, `Card.test`, `NavRow.test`, `ScreenHeader.a11y`, `SectionLabel.heading`, `Sparkline.test`, `EmptyState.busy`, `Toast.safeAreaOffset.guard`, `BackHeader.a11y`, `AppAlert.a11y`, `AppAlert.overflow.guard`, `Chip.a11y.guard`, `Stepper.a11y.guard`.
- New: port `previewKit.test.js` cases (look-alike rule, 48 dp hit area, tab and switch labels capped) and `src/preview/__tests__/round3g.test.js` style cases; a formatter table test (every pattern in review items 5, 51, 60, 63); a `ClampedName` test (cut name shows the control and the full name in its accessibility label; a fitting 24-character name shows no control); a chart test (labels clear of the line, day labels clear of bar tracks, dots rule). A source guard that fails on a hard-coded colour or font size in the changed components.
- Pictures: the kit gallery sheet, once per width, to confirm the production parts match the kit parts. The paper-render **clip check** (`scripts/paper-render/clipCheck.js`, LOC-800, in the sample tree) is run over every screen the step changes at 360 with 2.0x text and must report zero.

### Step 3. Shell: five tabs, Community off the bar
This step reverses two parts of **D231** (decisions register `docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md`, line 12724 and its landing note, line 12726): Progress folded into Coach, and Today's Community button removed. The owner's five-tab choice supersedes it, so the guards that pin D231 are rewritten on purpose, and only after the prerequisites below.

**Prerequisites, in this order, before any guard is touched:**
1. **A decisions-register entry** that supersedes D231 under the owner's LOC-742 choice (five tabs: Today, Train, Nutrition, Progress, Coach; Community from the Today icon and a Coach row). The founder made D231, so the owner confirms the entry text. Each rewritten guard's header then cites the new entry, not D231.
2. **A consent-order guard captured from main.** No existing test pins the whole order. `src/__tests__/healthConsentRouting.guard.test.js` pins that a failed consent read resolves to unresolved, `onboardingConsentRouting.guard.test.js` pins the hold on the splash until the check resolves, and `appLockGateRouting.guard.test.js` pins the lock gate; none pins the gate sequence itself. So a new source guard, written against main's `RootNavigator.js` before it is edited, pins the sequence (consent check, then onboarding, then tabs). It passes unchanged after the edit. The three existing files are never edited.
3. **`docs/NOTIFICATIONS_LOCKED.md` (locked).** D231 ruling (8) changed the year-of-lifts message to "swipe through it on the Coach tab" (lines 180 to 190). With Progress back on its own tab the wording becomes "Progress tab". This is a locked document, so the change goes to the owner as a named question and is not edited by a build step on its own authority. Its test is `notificationRoute.test.js` and `campaign14.routingTruth.test.js`.

**Changes:**
- `RootNavigator.js` tab list (HomeTab, PlansTab, DiaryTab, ProfileTab, CommunityTab at lines 805 to 809) becomes Today, Train, Nutrition, Progress, Coach. The Community stack stays registered under its existing screen names and opens from a people icon on Today and a row on Coach, so `navigateCommunity.js` and the many `Community*` routes keep working (verify at build; the preview does this with a root stack above the tabs).
- `volyume://progress` moves from the Coach root to the Progress tab (`RootNavigator.js:1086 to 1090`; stage 1 assessment).
- `VolyumeTabBar.js`: amber marker plus ink label, labels capped at large text, count or dot only when there is something new (S14, nothing at zero).

**D231 guards that are rewritten (each by name, with its new header):**
- `src/navigation/__tests__/coachStackBatch4.test.js`: pins "no Progress tab, no Progress stack, no code names the ProgressTab route" (header lines 7 to 8, test at 90 to 93). It goes red by design and is rewritten to pin the new five tabs and that every screen once in the Progress stack is registered in the Progress tab's stack.
- `src/navigation/__tests__/plansStackBatch2.test.js`: Train's duplicate registrations (WorkoutSummary, WorkoutHistory, VolumeHeatmap) are re-read; kept where Train still opens them.
- `YouScreen.d231Coach.test.js`, `HomeScreen.d231Today.test.js`, `SettingsScreen.d231.test.js`, `PlansScreen.d231Train.test.js`: changed only where they pin Progress inside Coach or the missing Today Community button.
- `linkingConfig.test.js` (the `progress` mapping), `HomeCommunityTodayRow.test.js` (Today's Community button).
- Other suites that name a tab found by `grep -E "ProgressTab|CommunityTab|ProfileTab|Coach tab" src --include=*.test.js` (about 47 files): re-read one by one; rewritten only where they pin the old membership. The navigation, notification and Home ones to expect: `communityTab.guard`, `iaNavigation.guard`, `navigationTargets.guard`, `coachTabBadge.guard`, `community.ambient.guard`, `navigateCommunity`, `miniBarTabBar`, `campaign14.routingTruth`, `communityCategories`, `notificationRoute`, `HomeCommunityIntroCard`, `PostLapseSheet`, `lib/navigation.test.js`.

**Guards that stay green unedited:** `capabilityRoutesReachable.test.js`, `tabBarGeometry.guard.test.js`, `tabHeaderGap.guard.test.js`, `safeGetStateFromPath.test.js`, and the `rootNavigator*.guard.test.js` files (account admission, auth latch, billing lifecycle, challenge join, db init recovery and timeout, db reset, food work after setup, session error, sheet isolation, splash width).
- New: a tab-set test (exact five names and order), a deep-link test for `volyume://progress`, a test that every `Community*` route is still reachable from Today and from Coach, a test that the active-session mini bar still sits above the new bar, and the consent-order guard from prerequisite 2.
- Pictures: shell frames from `stage2-coverage.md` row A, once each width.

### Step 4. Today
Home layout, next-workout states (the next-workout markers of review item 9 are on Train, so they are built in Step 5; Today reuses the same part), "Needs you" line kinds, Workout options sheet (S6), weigh-in prompt and sheet, Community icon with badge, loading, offline and failed-save states (S11), long names (S10).
- Review items: one action per row, no chevron beside a "+" action (7); the same workout name on Today and Train (8); safety states drawn as code does (S15 table, Today rows 1 and 2). Review item 6's three undrawn safety surfaces are not on Today: they belong to Steps 6 and 8.
- Items 46 and 50 (round 3): the plan-rebuild banners (`PlanRebuildNote` and the rebuild choice) lose the amber fill and the underlined link and become the plain attention row with its action and a chevron, the same pattern as "Needs you" lines. The "Set up coaching" offer is secondary, so **Start workout is the only dark button on Today**. Item 47: one active programme prints one name on every surface. The test is in Step 5, where Train, Plan detail, the mesocycle view and the plan library are built; Today and the mini bar are covered there too.
- Guards: all 22 `HomeScreen.*.test.js` (`HomeScreen.d231Today` is rewritten in Step 3), `HomeChangeWorkoutSheet*`, `HomeBlockShapeSheet`, `PlanRebuildNote`, `HomeCommunityTodayRow`, `HomeCommunityIntroCard`, `HomeScreen.stateMatrix`, `nextSession.surfacesAgree`, `lib/safetyState.test.js`.
- New: loading, offline and failed-save render tests; a source guard that one primary button exists per screen (covers 50); a test that no "needs you" or rebuild line has a filled background or an underlined action (46); the S15 matrix for Today (rows 1 and 2 of the table, silent weigh-in line under calm, flag and screening).
- Pictures: Today default, the safety frames, long names, plan-rebuild and offer-coaching frames; changed screens only.

### Step 5. Train, workout logger, summary, share
- Train home with the approved next and done markers (amber filled circle with a play symbol for next, filled charcoal tick for done: review item 9; the part is shared with Today) (week bar, plan card, management destinations given one entry and a distinct name each, none removed: review 10), plan, routine and exercise detail, builders, history, summary, share card, clip camera, injuries (S7 lives here).
- Logger (the largest risk: live data entry). Review items 12 to 16: bar first then exercise name; kg and reps drawn as editable fields with a focused state; rest timer pinned so no target moves; personal best only on a strictly greater set (a tie is not a record); "Same as last" on one line. Item 42 (round 2): at 360 with 2.0x text the "Last" reference ("32 kg × 9") stays on one line in every set row, for example under the set number at large text. Long exercise names: the full name is reachable and read by screen readers (11), with the control only when cut (43). The live rest timer, the set tick and the keyboard row keep their behaviour; only layout changes.
- Volume (`VolumeHeatmapScreen`, items 52, 54 and 49): the rows keep the live band headings with counts, the one legend and the band word in each row's spoken label (`VolumeHeatmapScreen.js:80`, `:520-524`, `:748`); the range bar stays hidden from screen readers (`RangeBar.js`). The samples were corrected to match this, so **production keeps these as they are**, and the existing `VolumeHeatmapScreen.*` tests stay green unedited. Its time-range control uses the Step 2 selector with a visible selected state.
- Summary and share: Share secondary, Done primary (17); progress card withheld under calm or flag unchanged.
- Guards: all 24 `ActiveWorkoutScreen.*` tests, `loggerAudit2026-10-09`, `loggerHeaderCohesion`, `loggerVisualArchitecture`, `PlansScreen.*` (11), `PlanDetailScreen.*`, `RoutineDetailScreen.*`, `WorkoutSummaryScreen.*`, `ShareCardScreen.*`, `ShareCard.recapOfferAndOptIn`, `ClipCameraScreen.*`, `ManualBuilderScreen.*`, `MesocycleBuilderScreen.*`, `PlanUpdateScreen.*`, `VolumeHeatmapScreen.*`, `WorkoutHistoryScreen.*`, `BlockReflectionScreen.*`, `swapScope.surfaces.guard`.
- New: a programme-name test (47): one stored active programme shows the same name on Today, Train, the mini bar, Plan detail, the mesocycle view and the plan library (the defect was the long look-alike name on the last three, not on Today or Train); a PR test (tie is not a record, strictly greater is; the standalone PR frame shows the indicator); an editable-field accessibility test; a no-layout-shift test for the rest strip; a journey test (tick sets, finish dialog count equals ticked sets, summary equals what was logged); a render test at width 360 and font scale 2.0 that the "Last" figure is one line (42); a Volume test that each row's accessibility label names its band.
- Pictures: logger frames at all three widths, since this is where large text fails first. Volume frame once at 412 and once at 360 with 2.0x text.

### Step 6. Progress tab
Compose the new tab from the existing `CoachProgress` sections: Strength with the S12 line, Bodyweight, Training this week, Personal best (label restored: review 18), Recovery, then Lifts, Exercise progress, Body metrics, Progress photos, Consistency, Recaps, Year of lifts, Snapshots, Weekly story. Coach then links to Progress and no longer repeats it (review 26).
- Safety: withheld figures, photo row hidden, calm insight copy all unchanged. The calm-mode "A gentle pause" interstitial with the helpline is on `BodyMetricsScreen.js:925-950` and is drawn here (review item 6); its render test is in this step. Review items 19, 20: Body metrics History draws week groups of weigh-ins only, no "Not logged" row; trend chart with dates and a scale.
- Round 2 and 3 items on this tab:
  - **45, 57:** chart labels in a gutter beside the plot, fewer at large text, never under the line (Step 2 part; checked here on Body metrics and Exercise progress at 2.0x).
  - **60:** History rows keep a figure with its unit ("92.4 kg"); at 2.0x the row breaks at the "·".
  - **Keep, not drawn in the samples** (note 3 of the review): the live Body metrics chart's faint weigh-in dots (`BodyMetricsScreen.js:1325`, `dots2`) and the gold personal-best marks on the exercise chart (`ExerciseDetailScreen.js:1128`). Production keeps both, and the existing chart tests stay green.
  - **48, 55:** Lifts lists only lifts that improved under "Getting stronger", and the headline count ("4 of 5") comes from the same list the rows come from, on Lifts and on Progress. One producer, one window (F-238).
  - **49:** the time ranges on Exercise progress use the Step 2 selector with a visible selected range.
  - **53:** when photos are hidden (calm or open flag), one line says the figures are hidden instead of four "Hidden" rows. What is withheld does not change.
- Guards: `CoachProgress.*` (7), `ProgressSections.*`, `BodyMetricsScreen.*` (6), `ProgressPhotosScreen.*` (9), `LiftProgressScreen.*`, `ExerciseDetailScreen.*`, `ConsistencyScreen.*`, `RecoveryScreen.*`, `YearOfLiftsScreen.*`, `SnapshotsScreen.*`, `weeklyStoryScreen.guard`, `progressAndBrief.founderRulings.guard`, `progressScan*.guard`, `lib/progressScanSafetyFloorIsolation.test.js`.
- New: Progress state matrix (normal, calm, open flag, failed read, positive screening) asserting the same withholds as the table in `LOC-754-suggestions.md` S15; unit test that every weight on the tab uses `formatLoad` or `formatBodyWeight` (S13); a render test of the gentle-pause interstitial under calm mode (helpline present, text as the code has it); a test that the Lifts headline count equals the number of rows listed (55); a test that the hidden-photos state renders one line and the same withholds as before (53).
- Pictures: Progress default, calm, flag; Body metrics normal, calm, flag (including 2.0x for the chart labels); Lifts; Exercise progress at 2.0x.

### Step 7. Nutrition
Diary with the compact summary once anything is logged (kcal remaining plus protein, carbs and fat remaining as numbers, owner requirement 1), empty ring with start tick and "Nothing logged yet" (S5), Scan outline (S9), plain date row (21), search, scan, custom food, recipes, meals, meal plan, insights, targets.
- Review items: one offline design and one meal naming (24); the "Want a nudge to log?" card only where `DiaryScreen.js` shows it, and last (23); distinct icon for "Higher-calorie day" (22); search is modal or pushed, not both (25).
- Round 3 items: **56** one food log for Today, the diary, Trends and the weekly story (a journey test over one seeded day; production uses real data, so this is the test, not new data); **58** day labels in their own column at 2.0x (Step 2 chart part); **59** Trends dots follow the live rule; **63** gram figures are spaced ("228 g") on Nutrition targets and its calm variant, where live writes `{grams}g` (`NutritionTargetsScreen.js:256`). That is display text only: no target, floor or calculation changes, and the existing `NutritionTargetsScreen.*` tests are re-read for any that pin "228g". Under calm mode or an open flag the Trends screen keeps totals and charts and drops the judgement words, as live `FoodInsightsScreen.js:19-26` already does (unchanged). **65** the education tips (`NutritionEducationScreen.js:122-136`) are already one paragraph with a bold lead-in in the live screen, so there is **no production change**; the existing test stays green.
- Guards: `DiaryScreen.*` (15), `FoodSearchScreen.*` (10), `AddCustomFoodScreen`, `Scan*`, `MyRecipesScreen.*`, `MyMealsScreen`, `RecipeBuilderScreen`, `MealPlanScreen`, `FoodInsightsScreen`, `NutritionTargetsScreen.*`, `MealSection.polish.guard`, `diaryTargetsChangedChip.guard`, `lib/nutritionEngine.test.js` (unchanged).
- New: compact-summary test (numbers present for all four, label and bar each); nudge-card condition test; S15 matrix (no reminder offer under calm or flag, no banking under flag); one-food-day journey test (56); a Trends chart test at 2.0x (day labels not under a bar track, 58); a spaced-grams test for Nutrition targets (63).
- Pictures: empty, full diary, calm, flag; Food insights and Nutrition targets at 2.0x.

### Step 8. Coach
Home (status, review button, check-in panel, Community row, profile line "Account, settings and privacy" (S8), setup rows, safety checks, injuries line only if recorded (S7)), weekly check-in, decision, review, goal and phase setup, goal lock, wellbeing check.
- Review items: Coach holds no Progress statistics (26); one check-in prompt, not banner plus row (28); the once-ever adherence note drawn as the code shows it (29); "View coaching review" and the screen title agree (30); one "What went well" line (31); Community row grouped sensibly (27).
- Round 2 and 3 items:
  - **47, goal label.** The decision screen draws "Build muscle (lean gain)" where the live screen prints the engine's phase label "Lean bulk" (`weeklyCoach.js:433`). Production makes that change **in the screen only**, mapping the label at display. `weeklyCoach.js` and its output are not touched (hard bound: deterministic engine); the lib tests run, never edited, and a new screen test pins that the displayed label is the mapped one while the engine value is unchanged. Where Coach, Adjust training plan and onboarding step 7 each print a goal name, they print one label for one goal unless the code shows two different things; the build greps the labels and lists each hit.
  - **62:** the Coaching setup training-style cards ("Powerbuilder", "Minimalist") keep whole titles inside their card at 360 and at 2.0x; the cards reflow to one per row instead of cutting a word. A test at width 360, scale 2.0.
  - **64:** the three review stats ("3 sessions", "58 total sets", "Triceps most trained") size each cell by its own content: three across at 412, "Triceps most trained" drops whole to the next row at 2.0x.
  - **46 (class of 28):** the check-in banner and every "needs you" style line is a plain row, no amber fill and no underlined link.
- Defects found in the current code while drawing (2b trace): chips "Yes yes", "No no" (`WeeklyCheckInScreen.js:130`); raw "maintenance" phase label (`GoalChangeSummaryScreen.js:262`); stones on one Coach screen (`ProGoalSetupScreen.js`). Fixed here as text and formatting only; none touches a calculation.
- Guards: `CoachOutputScreen.*` (20), `CoachReviewScreen.*`, `CoachHeldHistoryScreen.failClosed`, `WeeklyCheckInScreen.*`, `YouScreen.*`, `goalChangeSummary.*`, `goalLockConsent.lockedCopy.guard`, `WellbeingCheckScreen.scoffRadios.guard`, `wellbeingFailClosed.guard`, `methodology.pattern10.guard`, `coachingSetupGating.guard`, `lib/weeklyCoach*.test.js`, `coachApply*.test.js`, `edPattern*.test.js`, `wellbeing.test.js`. **The lib tests are run, never edited.**
- New: the two safety surfaces review item 6 puts on Coach get render tests: Coach home under calm mode and an open flag (the Trend figure withheld as Progress withholds it, asserting today's behaviour), and the check-in's "Daily weight reminders" dialog. **The dialog test asserts the behaviour on main now, not the sample frame**: the founder decided on LOC-784 (2026-11-29) to hide it in calm mode, under an open flag and after a positive screening score, and that landed on main as `185716d42` (LOC-787) with the wider reminder gates in `6c6de4635` (LOC-794). The sample frame `coach-check-in-confirm-flag` was drawn from the live app before that fix and still shows the dialog under a flag. It is stale on this one point; the build does not copy it (see section 5, item P2). The third surface ("A gentle pause") is in Step 6.
- Pictures: the four journeys (check-in, decision, review, Community entry), calm and flag variants; Coaching setup and Review at 2.0x.

### Step 9. Community
Hub segments (Feed, People, Groups, You) with Messages and Notifications as labelled rows and S14 counts (32), Groups empty state with "Train with others" and a dark "New group" (32), find-people empty state with a real control (33), no zero counts (34), message field at the bottom (35), handle shown once (36), names via `ClampedName`.
- Guards: all `Community*.test.js` (32), `HomeScreen.communityRow.guard`, `HomeScreen.challengeCard.guard`, `ChallengeScreen`, `ChallengeJoinScreen`, `navigation/__tests__/navigateCommunity`.
- New: count-at-zero test (nothing shown), composer-position test, empty-state control test.
- Pictures: hub segments, empty states, conversation. The Community rules page address wraps after "volyume." inside its box (LOC-800 sweep); the clip check covers it.

### Step 10. Before the app, and Settings
Welcome and Login (no guest mode, one wordmark: 39), Article 9 consent (title readable in full at 412: 37; **layout only, order and gate unchanged**), start choice, onboarding (sex gate untouched), setup complete showing the real output format (38), Settings landing and the 12 pages, sign-out confirmation (D4), Units labels (41, 44, below).
- Guards: `LoginScreen.test`, `StartChoiceScreen.test`, `Article9StorageHonesty.guard`, `consentCheckboxRows.guard`, `ConsentCheckboxRow.test`, `ProOnboardingScreen.*` including `proOnboarding.sexGate`, `ProSetupCompleteScreen.*`, `Settings*` (all), `privacyTruth.guard`, `publicNoBilling.guard`, `scripts/check-identity-invariant.sh`.
- **Units labels (items 41 and 44; a separate production item).** `SettingsUnitsScreen.js:20-22` labels the options "Stone", "Kg" and "Lbs". They become "Stone", "kg" and "lb", lower case like the unit everywhere else in the app and the approved Progress screen ("204 lb"). Display labels only: the stored values (`'st'`, `'kg'`, `'lbs'`) and the conversion code do not change. Tests that pin the old labels are re-read and moved with the labels; a new test pins the three labels.
- New: consent title not truncated at 360 and 2.0x; the consent-order guard from Step 3, prerequisite 2, still green (it was written before the tab change, so it is not first created here).
- Pictures: consent, onboarding steps, settings landing, Units, Setup complete at 2.0x (the "•" bullet column is as wide as the glyph, LOC-800).

### Step 11. Sweep and release readiness
- Re-run every picture at 360 with 2.0x text for the changed screens only; fix collisions (S2) at their source part, not per screen. Run the clip check once over every changed screen; it must report zero.
- Carried findings (section 5): close the rows each step covered, in the trace file's "fixed in production" column.
- `npm run release:check` (CI is the final arbiter), then the device checklist (section 6).

## 4. Changes caused by the review

Source: `stage2-piece3-design-review.md` at `082c1ab96`: 65 defects raised over rounds 1 to 3g, all fixed, samples passed at `2191512818`. Round 1 found 41 (10 S, 20 M, 11 L). The class items are fixed once at the shared part, then every user of it is re-checked. "Preview only" means the fault was in the sample's own data or code, so production has nothing to do beyond the journey tests.

| Item | Where it lands in the build |
|---|---|
| 1 one persona and date; 2 journeys follow their steps; 56 one food day | Preview only (one sample data module). In production this is automatic (real data). Becomes the journey tests in Steps 5, 7 and 8 |
| 3 figures grow with text; 5 shared formatter; 51 thousands separator; 60, 61 figure kept with its unit, never clipped; 63 spaced units | Step 2 (formatter and figure parts); 63 also Step 7 (`NutritionTargetsScreen.js:256` writes `{grams}g`) |
| 4 one "Sample data" treatment | Preview only, no production work |
| 6 missing safety frames | Coach under calm and flag: Step 8. The daily-weight reminders dialog: Step 8, asserting main after LOC-787 (section 5, P2). "A gentle pause": Step 6 |
| 7, 8, 46, 50 | Step 4 |
| 47 one programme name and one goal label | Step 5 (programme name on Today, Train, mini bar, Plan detail, mesocycle, plan library); Step 8 (goal label) |
| 9 to 11, 16, 17 Train (9 is the Train marker, shared with Today), logger share; 43 name control only when cut | Step 5 (11 and 43 also Step 2) |
| 12 to 15 logger; 42 "Last" figure on one line | Step 5 |
| 49 time-range selector | Step 2 part; used in Steps 5 (Volume) and 6 (Exercise progress) |
| 52, 54 Volume range bar, bands and legend | Step 5, **no production change**: the live screen already has them; its tests stay green |
| 18 to 20, 48, 53, 55 Progress, Lifts, hidden photos; 45, 57 chart labels | Step 6 (45 and 57 are Step 2 chart parts) |
| 21 to 25 Nutrition; 58 day labels; 59 Trends dots; 65 education tips | Step 7. 59 and 65: **no production change** (live already draws them so) |
| 26 to 31 Coach; 62 setup cards; 64 review stats | Step 8 |
| 32 to 36 Community | Step 9 |
| 37 to 40 before the app, settings | Step 10 (40 needs D4) |
| 41 "Kg" and 44 "Lbs" unit labels | Step 10, a separate production item (below the Step 10 list) |

Notes in the review record that bind production, all placed above: (1) the full-name control only when a name is cut (Step 2); (2) the goal label is mapped in the screen and the engine's "Lean bulk" output is never changed (Step 8); (3) keep the live weigh-in dots and gold personal-best marks (Step 6); (4) keep the formatting rules and the width-only clip check (Steps 2 and 11).

## 5. Findings from the 447 that need production work

From the LOC-765 trace (`stage2-findings-trace.md` at `d4c633488`, not the LOC-767 file of the same name): 447 carried rows. The split below is counted from that table.

| Group | Rows | Sample = y (a screen matter a sample can show) | Sample = n (engineering, data, safety, process, decision) |
|---|---|---|---|
| No fix anywhere (needs production build) | 385 | 232 | 153 |
| Fix or part of one on the unmerged LOC-407 combine branch (head `b85940495`; needs production build) | 51 | 20 | 31 |
| **Need production work** | **436** | **252** | **184** |
| Verified already fixed on main | 11 | 7 | 4 |
| Total | 447 | 259 | 188 |

How the plan treats them:
- **252 `y` rows:** done by the step that owns the screen. The 2a list (`stage2-2a-findings-covered.md`) shows 62 as drawn corrected in 2a frames; the 2b frames add theirs. "Drawn" does not mean fixed: each stays open until its production step merges. Evidence per row is the file and line in the trace.
- **184 `n` rows:** not covered by any step above. The trace's examples include logger rows that need a device (`ActiveWorkoutScreen`), `RootNavigator`, `WeeklyCheckInScreen`, onboarding, summary, diary, photos, settings and the privacy policy. They go to the owner as a separate list grouped by area, before Step 11; none is silently dropped or deferred (CLAUDE.md section 4).
- **The 51 branch rows** (FIXED 13, PARTLY 18, NOT 10, PROCESS 10). The owner's instruction of 2026-11-26 on LOC-303 is that the LOC-303 design work is replaced by LOC-742 and only correctness fixes go on: sign-out (LOC-425) and the workout tests (LOC-426, LOC-690). Against that, the 13 FIXED rows sort as follows (this sorting is mine, from the trace's evidence column):
  - *Correctness, named by the owner:* F-055 (sign-out dialog tells the truth about photos kept only on the phone). F-002 and F-003 (PARTLY) are the same sign-out work.
  - *Design, replaced by the approved samples:* F-090 (continue-card contrast), F-250 and F-326 (the `SetLockup` numeral roles). The PARTLY design rows F-017, F-246, F-249, F-317, F-423 and F-449 (solid amber primary button, numeral roles) are replaced too: the approved main button is ink with an amber icon.
  - *Correct but not named by the owner:* F-018 (motion tokens), F-073 (check-in chip text), F-089 (plan start reason), F-164 (placeholder colour), and the test, comment or lint rows F-251, F-306, F-328, F-364 and F-425. Whether these survive is **decision D5** below; the plan does not assume it.
  - Not sorted: the PARTLY, NOT and PROCESS rows other than those above. They are sorted the same way when D5 is answered.
- **Defects the 2b pass found in today's screens** (LOC-767 trace, section "Defects seen in the current screens"; for example `AppAlert.js:296` red destructive text, `Toast.js` variant icons, `CommunityFindPeopleScreen.js` "fix" doors all opening Edit profile): assigned to Steps 2, 8 and 9. The red destructive text needs an owner ruling because the approved design has no alarm colour.

**Counts after the samples passed.** The 447 split above comes from the LOC-765 trace and does not move. No commit in the sample tree after the piece 2a and 2b merge edited `stage2-2a-findings-covered.md` (62 rows shown by a 2a frame; last edited by the merge `8fbc1a51c`, "Merge piece 2b samples into the 2a base", which rewrote only row F-426's evidence to point at the 2b Coach weekly story) or the 2b trace (`1c8fe4509`), so none of the 252 `y` rows or 184 `n` rows changed class, and the owner's list stays at **184**. Two limits: the 2a list was judged before items 42 to 65 changed frames, and its row F-218 says "logger and Coach not drawn", which was true then and is not now (Coach calm and flag frames exist since round 2). "Drawn" still does not mean fixed.

**Production items from the review that are not carried findings** (they are not in the 447, so they are listed once here and in their step):

| # | Item | Where | Bound |
|---|---|---|---|
| P1 | Unit labels "Stone / kg / lb" (review 41 and 44) | Step 10, `SettingsUnitsScreen.js` | Labels only; stored values and conversions unchanged |
| P2 | Weekly check-in "Daily weight reminders" prompt hidden in calm mode, under an open flag and after a positive screening score (founder decision, LOC-784) | **Already on main**: `185716d42` (LOC-787) and the reminder gates `6c6de4635` (LOC-794). Not a build step. Step 8 tests assert it. Founder-gated safety change; nothing further is built under this plan | The sample frame `coach-check-in-confirm-flag` still shows the dialog under a flag and is stale on this point |
| P3 | Goal label "Build muscle (lean gain)" shown where the engine prints "Lean bulk" (review note 2) | Step 8, in the screen | `weeklyCoach.js` untouched |
| P4 | "Show full name" control only when a name is cut (review 43, note 1) | Step 2, `ClampedName` | New behaviour; no such control exists in `src` today |
| P5 | Spaced gram figures on Nutrition targets (review 63) | Step 7 | Display text; no target or floor changes |

Items that do not change in any step: engineering rows on the coaching engine, sync and billing. Recorded safety-code notes (`safetyState.js:88-90` comment against `HomeScreen.js:2444`) go to the code owner as a separate issue.

## 6. Verification for each step

- Commands: `npm run lint`, the step's guard files by name (`npx jest <path>`), then `npm test` over the whole tree before the merge. `npx tsc --noEmit` runs with lint at Step 11. `npm run release:check` at Step 11 only.
- Clip check: `scripts/paper-render/clipCheck.js` (LOC-800) over each changed screen at 360 wide with 2.0x text; zero hits is the bar, with a 1 px tolerance.
- Large text: one render per changed screen at 360 wide, 2.0x (`PAPER_RENDER_WIDTH=360 PAPER_RENDER_FONT_SCALE=2`), compared with the approved sample frame. Pictures judged by the reviewer, not by the builder.
- Device checklist per step (CLAUDE.md "Testing on device"): numbered steps with expected results on a physical Android phone from an EAS build; ED-safety cases (calm mode, open flag, positive screening, weigh-in, food, notification) wherever a step touches weight, food or reminders; one pass at the maximum accessibility text size. Not run by the builder, and no build is started without the founder's go.
- Not verified by any of the above: tapping and animation on a device, TalkBack and VoiceOver reading order, dark or accessibility palettes (D1), and the iOS layout.

## 7. Open points

1. Owner answers to D1 to D5 (section 2), the D231 supersede entry and the `NOTIFICATIONS_LOCKED.md` wording (Step 3). None is assumed.
2. Whether Steps 4 to 10 run in this order or in parallel pairs, and who builds each (the founder's usage rule, not set here).
3. The `docs/design/stage2-findings-trace.md` path clash between the LOC-765 and LOC-767 traces (one is renamed at the LOC-742 combine).
4. Stale sample frame: `coach-check-in-confirm-flag` (P2). Not a blocker: production follows main, and no sample is reopened.
