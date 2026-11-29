# Stage 2, piece 4: implementation and regression testing plan

LOC-769. Status: **DRAFT 2, 2026-11-29** (draft 1 `b3f2693bd`, revised after review: counts, D231, consent guards, branch rows, step mapping). Written from saved documents only, on the owner's instruction (LOC-742 comment eb335754): no new research, no design decision reopened. Sections marked **DRAFT** depend on the final LOC-768 verdict and are finalised when it passes.

Inputs, all read in full:
- `docs/design/` on the LOC-742 branch (`e99283eec`): feature inventory, stage 1 assessment, suggestions S1 to S15, fixes register.
- Piece 1 `stage2-design-system.md` and `stage2-coverage.md` (LOC-764, `95628057d`).
- Piece 2a `stage2-2a-coverage.md`, `stage2-2a-findings-covered.md` (LOC-766, on the LOC-779 branch) and the piece 2b `stage2-findings-trace.md` (LOC-767, `1c8fe4509`: rows, improvements placed, defects seen in today's screens).
- Piece 5 trace of the 447 carried findings, also called `stage2-findings-trace.md` (LOC-765, `d4c633488`).
- **Path clash:** the two traces are different files at the same path, `docs/design/stage2-findings-trace.md`. This plan cites each by its commit. The LOC-742 combine must rename one (raised in the hand-off).
- Piece 3 review round 1 (LOC-768, `99d2b6445`): **not passed, 41 defects**. Round 2 is in progress (LOC-779 to LOC-782), so the samples named here are not final.

Not read, and so not claimed: the final sample renders, anything on a phone, the approved PNGs themselves (their content is taken from the documents above).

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
- DRAFT, from review items 3, 5, 11: figures follow text size (the kit's figure and stat parts grow with the setting); one formatter for "×", the minus sign, "Sep", "–" ranges and " · " separators; long names get more lines at large text, the full name is reachable and read by screen readers.
- Guards: `Button.hierarchy`, `Card.test`, `NavRow.test`, `ScreenHeader.a11y`, `SectionLabel.heading`, `Sparkline.test`, `EmptyState.busy`, `Toast.safeAreaOffset.guard`, `BackHeader.a11y`, `AppAlert.a11y`, `AppAlert.overflow.guard`, `Chip.a11y.guard`, `Stepper.a11y.guard`.
- New: port `previewKit.test.js` cases (look-alike rule, 48 dp hit area, tab and switch labels capped) and add a formatter table test (every pattern in review item 5). A source guard that fails on a hard-coded colour or font size in the changed components.
- Pictures: the kit gallery sheet, once per width, to confirm the production parts match the kit parts.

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
- DRAFT review items: one action per row, no chevron beside a "+" action (7); the same workout name on Today and Train (8); safety states drawn as code does (S15 table, Today rows 1 and 2). Review item 6's three undrawn safety surfaces are not on Today: they belong to Steps 6 and 8.
- Guards: all 22 `HomeScreen.*.test.js` (`HomeScreen.d231Today` is rewritten in Step 3), `HomeChangeWorkoutSheet*`, `HomeBlockShapeSheet`, `PlanRebuildNote`, `HomeCommunityTodayRow`, `HomeCommunityIntroCard`, `HomeScreen.stateMatrix`, `nextSession.surfacesAgree`, `lib/safetyState.test.js`.
- New: loading, offline and failed-save render tests; a source guard that one primary button exists per screen; the S15 matrix for Today (rows 1 and 2 of the table, silent weigh-in line under calm, flag and screening).
- Pictures: Today default, the safety frames, long names; changed screens only.

### Step 5. Train, workout logger, summary, share
- Train home with the approved next and done markers (amber filled circle with a play symbol for next, filled charcoal tick for done: review item 9; the part is shared with Today) (week bar, plan card, management destinations given one entry and a distinct name each, none removed: review 10), plan, routine and exercise detail, builders, history, summary, share card, clip camera, injuries (S7 lives here).
- Logger (the largest risk: live data entry). DRAFT review items 12 to 16: bar first then exercise name; kg and reps drawn as editable fields with a focused state; rest timer pinned so no target moves; personal best only on a strictly greater set (a tie is not a record); "Same as last" on one line.
- Summary and share: Share secondary, Done primary (17); progress card withheld under calm or flag unchanged.
- Guards: all 24 `ActiveWorkoutScreen.*` tests, `loggerAudit2026-10-09`, `loggerHeaderCohesion`, `loggerVisualArchitecture`, `PlansScreen.*` (11), `PlanDetailScreen.*`, `RoutineDetailScreen.*`, `WorkoutSummaryScreen.*`, `ShareCardScreen.*`, `ShareCard.recapOfferAndOptIn`, `ClipCameraScreen.*`, `ManualBuilderScreen.*`, `MesocycleBuilderScreen.*`, `PlanUpdateScreen.*`, `VolumeHeatmapScreen.*`, `WorkoutHistoryScreen.*`, `BlockReflectionScreen.*`, `swapScope.surfaces.guard`.
- New: a PR test (tie is not a record, strictly greater is; the standalone PR frame shows the indicator); an editable-field accessibility test; a no-layout-shift test for the rest strip; a journey test (tick sets, finish dialog count equals ticked sets, summary equals what was logged).
- Pictures: logger frames at all three widths, since this is where large text fails first.

### Step 6. Progress tab
Compose the new tab from the existing `CoachProgress` sections: Strength with the S12 line, Bodyweight, Training this week, Personal best (label restored: review 18), Recovery, then Lifts, Exercise progress, Body metrics, Progress photos, Consistency, Recaps, Year of lifts, Snapshots, Weekly story. Coach then links to Progress and no longer repeats it (review 26).
- Safety: withheld figures, photo row hidden, calm insight copy all unchanged. The calm-mode "A gentle pause" interstitial with the helpline is on `BodyMetricsScreen.js:925-950` and is drawn here (review item 6); its render test is in this step. DRAFT review items 19, 20: Body metrics History draws week groups of weigh-ins only, no "Not logged" row; trend chart with dates and a scale.
- Guards: `CoachProgress.*` (7), `ProgressSections.*`, `BodyMetricsScreen.*` (6), `ProgressPhotosScreen.*` (9), `LiftProgressScreen.*`, `ExerciseDetailScreen.*`, `ConsistencyScreen.*`, `RecoveryScreen.*`, `YearOfLiftsScreen.*`, `SnapshotsScreen.*`, `weeklyStoryScreen.guard`, `progressAndBrief.founderRulings.guard`, `progressScan*.guard`, `lib/progressScanSafetyFloorIsolation.test.js`.
- New: Progress state matrix (normal, calm, open flag, failed read, positive screening) asserting the same withholds as the table in `LOC-754-suggestions.md` S15; unit test that every weight on the tab uses `formatLoad` or `formatBodyWeight` (S13); a render test of the gentle-pause interstitial under calm mode (helpline present, text as the code has it).
- Pictures: Progress default, calm, flag; Body metrics normal, calm, flag.

### Step 7. Nutrition
Diary with the compact summary once anything is logged (kcal remaining plus protein, carbs and fat remaining as numbers, owner requirement 1), empty ring with start tick and "Nothing logged yet" (S5), Scan outline (S9), plain date row (21), search, scan, custom food, recipes, meals, meal plan, insights, targets.
- DRAFT: one offline design and one meal naming (24); the "Want a nudge to log?" card only where `DiaryScreen.js` shows it, and last (23); distinct icon for "Higher-calorie day" (22); search is modal or pushed, not both (25).
- Guards: `DiaryScreen.*` (15), `FoodSearchScreen.*` (10), `AddCustomFoodScreen`, `Scan*`, `MyRecipesScreen.*`, `MyMealsScreen`, `RecipeBuilderScreen`, `MealPlanScreen`, `FoodInsightsScreen`, `NutritionTargetsScreen.*`, `MealSection.polish.guard`, `diaryTargetsChangedChip.guard`, `lib/nutritionEngine.test.js` (unchanged).
- New: compact-summary test (numbers present for all four, label and bar each); nudge-card condition test; S15 matrix (no reminder offer under calm or flag, no banking under flag).
- Pictures: empty, full diary, calm, flag.

### Step 8. Coach
Home (status, review button, check-in panel, Community row, profile line "Account, settings and privacy" (S8), setup rows, safety checks, injuries line only if recorded (S7)), weekly check-in, decision, review, goal and phase setup, goal lock, wellbeing check.
- DRAFT: Coach holds no Progress statistics (26); one check-in prompt, not banner plus row (28); the once-ever adherence note drawn as the code shows it (29); "View coaching review" and the screen title agree (30); one "What went well" line (31); Community row grouped sensibly (27).
- Defects found in the current code while drawing (2b trace): chips "Yes yes", "No no" (`WeeklyCheckInScreen.js:130`); raw "maintenance" phase label (`GoalChangeSummaryScreen.js:262`); stones on one Coach screen (`ProGoalSetupScreen.js`). Fixed here as text and formatting only; none touches a calculation.
- Guards: `CoachOutputScreen.*` (20), `CoachReviewScreen.*`, `CoachHeldHistoryScreen.failClosed`, `WeeklyCheckInScreen.*`, `YouScreen.*`, `goalChangeSummary.*`, `goalLockConsent.lockedCopy.guard`, `WellbeingCheckScreen.scoffRadios.guard`, `wellbeingFailClosed.guard`, `methodology.pattern10.guard`, `coachingSetupGating.guard`, `lib/weeklyCoach*.test.js`, `coachApply*.test.js`, `edPattern*.test.js`, `wellbeing.test.js`. **The lib tests are run, never edited.**
- New: the two safety surfaces review item 6 puts on Coach (Coach home under calm mode and an open flag, with the Trend figure withheld as Progress withholds it; the check-in's "Daily weight reminders" dialog under calm mode, an open flag and a positive screening score) get render tests asserting today's behaviour. The third ("A gentle pause") is in Step 6.
- Pictures: the four journeys (check-in, decision, review, Community entry), calm and flag variants.

### Step 9. Community
Hub segments (Feed, People, Groups, You) with Messages and Notifications as labelled rows and S14 counts (32), Groups empty state with "Train with others" and a dark "New group" (32), find-people empty state with a real control (33), no zero counts (34), message field at the bottom (35), handle shown once (36), names via `ClampedName`.
- Guards: all `Community*.test.js` (32), `HomeScreen.communityRow.guard`, `HomeScreen.challengeCard.guard`, `ChallengeScreen`, `ChallengeJoinScreen`, `navigation/__tests__/navigateCommunity`.
- New: count-at-zero test (nothing shown), composer-position test, empty-state control test.
- Pictures: hub segments, empty states, conversation.

### Step 10. Before the app, and Settings
Welcome and Login (no guest mode, one wordmark: 39), Article 9 consent (title readable in full at 412: 37; **layout only, order and gate unchanged**), start choice, onboarding (sex gate untouched), setup complete showing the real output format (38), Settings landing and the 12 pages, sign-out confirmation (D4), Units writes "kg" (41).
- Guards: `LoginScreen.test`, `StartChoiceScreen.test`, `Article9StorageHonesty.guard`, `consentCheckboxRows.guard`, `ConsentCheckboxRow.test`, `ProOnboardingScreen.*` including `proOnboarding.sexGate`, `ProSetupCompleteScreen.*`, `Settings*` (all), `privacyTruth.guard`, `publicNoBilling.guard`, `scripts/check-identity-invariant.sh`.
- New: consent title not truncated at 360 and 2.0x; the consent-order guard from Step 3, prerequisite 2, still green (it was written before the tab change, so it is not first created here).
- Pictures: consent, onboarding steps, settings landing.

### Step 11. Sweep and release readiness
- Re-run every picture at 360 with 2.0x text for the changed screens only; fix collisions (S2) at their source part, not per screen.
- Carried findings (section 5): close the rows each step covered, in the trace file's "fixed in production" column.
- `npm run release:check` (CI is the final arbiter), then the device checklist (section 6).

## 4. Changes caused by the review (DRAFT)

Source: `stage2-piece3-design-review.md` round 1, 41 defects (10 S, 20 M, 11 L). The class items are fixed once at the shared part, then every user of it is re-checked.

| Defect | Where it lands in the build |
|---|---|
| 1 one persona and date; 2 journeys follow their steps | Preview only (a single sample module). In production this is automatic (real data). Becomes Step 5, 7 and 8 journey tests |
| 3 figures grow with text; 5 shared formatter | Step 2 |
| 4 one "Sample data" treatment | Preview only, no production work |
| 6 missing safety frames | Coach under calm and flag, and the daily-weight reminders dialog: Step 8. "A gentle pause": Step 6 |
| 7, 8 Today | Step 4 |
| 9 to 11, 16, 17 Train (9 is the Train marker, shared with Today), logger share | Step 5 (11 also Step 2) |
| 12 to 15 logger | Step 5 |
| 18 to 20 Progress | Step 6 |
| 21 to 25 Nutrition | Step 7 |
| 26 to 31 Coach | Step 8 |
| 32 to 36 Community | Step 9 |
| 37 to 41 before the app, settings | Step 10 (40 needs D4) |

Final counts and any round 2 or 3 changes replace this table when LOC-768 passes.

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

Items that do not change in any step: engineering rows on the coaching engine, sync and billing. Recorded safety-code notes (`safetyState.js:88-90` comment against `HomeScreen.js:2444`) go to the code owner as a separate issue.

## 6. Verification for each step

- Commands: `npm run lint`, the step's guard files by name (`npx jest <path>`), then `npm test` over the whole tree before the merge. `npx tsc --noEmit` runs with lint at Step 11. `npm run release:check` at Step 11 only.
- Large text: one render per changed screen at 360 wide, 2.0x (`PAPER_RENDER_WIDTH=360 PAPER_RENDER_FONT_SCALE=2`), compared with the approved sample frame. Pictures judged by the reviewer, not by the builder.
- Device checklist per step (CLAUDE.md "Testing on device"): numbered steps with expected results on a physical Android phone from an EAS build; ED-safety cases (calm mode, open flag, positive screening, weigh-in, food, notification) wherever a step touches weight, food or reminders; one pass at the maximum accessibility text size. Not run by the builder, and no build is started without the founder's go.
- Not verified by any of the above: tapping and animation on a device, TalkBack and VoiceOver reading order, dark or accessibility palettes (D1), and the iOS layout.

## 7. Open points for the final version

1. LOC-768 verdict and the final defect list (sections 3 and 4).
2. D1 to D5 answers (section 2), the D231 supersede entry and the NOTIFICATIONS_LOCKED.md wording (Step 3).
3. Whether Steps 4 to 10 run in this order or in parallel pairs, and who builds each (the founder's usage rule, not set here).
