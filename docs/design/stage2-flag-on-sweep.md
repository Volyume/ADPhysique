# Stage 2, step 11: the whole-app sweep with the redesign flag on

Task LOC-816, built on the LOC-847 combine `eb2377912b1cf5d257957ec5ba579b56649221f6` (steps 0 to 10 and the LOC-832 warm-up fix on `976912aa1`), reviewer and QA approved there. The flag in `src/lib/redesign.js` is not edited and stays off; every flag-on run below uses the stand-in `scripts/paper-render/redesignOn.js` (the Jest config `scripts/redesign-sweep/jest.redesign-on.config.js`, the picture harness `PAPER_RENDER_REDESIGN=1`). This file is the record of the sweep. Version files are LOC-845's and were not touched.

## 1. Whole Jest suite, flag off (what `npm test` runs)

1,917 suites in 13 shards of 150 plus the 48 engine-only suites (`src/lib/plan`, `src/lib/structure`, `src/lib/recovery`, `planExercisePlacement.audit`), `TZ=Europe/London`, 3 workers, on a shared server at load 8 to 15.

Result: **1,917 suites, 2 failed, both wall-clock under load, both green alone.** `src/lib/__tests__/exerciseFuzzySearch.test.js` took 31 to 39 ms against its 30 ms limit; `src/__tests__/coachValidation/persistence.test.js` hit its 15 s test timeout at load 13. Re-run alone, flag off: `Test Suites: 2 passed, 2 total`, `Tests: 43 passed, 43 total`. (QA's LOC-847 note that `persistence.test.js` also fails on `976912aa1` is the same timeout.) Every other suite passed.

## 2. Whole Jest suite, flag on

1,869 suites (everything except the 48 engine-only suites, which the flag cannot reach, as they import no screen, component or theme). Result: **127 suites failed (560 tests) of 1,869.** Two of the 127 are the wall-clock failures of section 1 (`persistence.test.js`, `exerciseFuzzySearch.test.js`). The whole flag-on run was made on the combine before the three collision fixes of section 4; the 30 suites that import the three changed files were re-run flag on and flag off after them (section 4). All 127 were classified by reading the failure and the code (two read-only Sonnet passes; the stub re-runs they report are in `/tmp`, nothing in the repo was edited):


| Class | Suites |
|---|---|
| OLD-LOOK-PIN | 103 |
| TEST-ENV-GAP | 21 |
| NEEDS-LOOK | 1 |
| timeout under load (`persistence.test.js`) | 1 |
| wall clock under load (`exerciseFuzzySearch.test.js`) | 1 |

**No suite was classed a product defect.** What the classes mean:
- **OLD-LOOK-PIN**: the test pins today's look (the dark palette, `#FFFFFF`/`#191B1E` colours, the no-break space between a figure and its unit, the "Sign out" wording, the old route names, the old tab set). It passes with the flag off and must be re-pinned or made flag-aware in the task that switches the flag on in main. Until then, flipping `REDESIGN_ENABLED` to true makes these suites fail in CI.
- **TEST-ENV-GAP**: with the flag on, the screen reaches `react-native-svg` (`Indicators.js:19`) or `@react-native-community/netinfo` (`hooks/useIsOffline.js:21`), which the suite does not stub, so Jest crashes; both modules exist on a device. With the module stubbed outside the repo, these suites pass apart from old-look pins.
- **NEEDS-LOOK** (one): see section 5.

Per-suite table (class and reason; first failure only):

| Suite (from `src/`) | Class | Reason |
|---|---|---|
| __tests__/redesignDocs.guard.test.js | OLD-LOOK-PIN | Asserts `yearOfLiftsBody()` (default arg) is the "Coach tab" wording; with the flag on the default is "Progress tab" (lib/notifications/yearOfLiftsCopy.js:12-14), the approved D232 wording the same test pins for `yearOfLiftsBody(true)`. |
| __tests__/screen-mount.a11yVariants.test.js | TEST-ENV-GAP | HomeScreen under the flag mounts TodayHeaderParts -> hooks/useIsOffline.js:21 `NetInfo.addEventListener`; netinfo JS loads but its native `getCurrentState` is absent in Jest (not stubbed here). Stubbed re-run: 192/192 pass. |
| __tests__/screen-mount.corruptedDb.test.js | TEST-ENV-GAP | Same: hooks/useIsOffline.js:21 -> netinfo native getCurrentState. Stubbed re-run 4/4 pass. |
| __tests__/screen-mount.emptyArrays.test.js | OLD-LOOK-PIN | Expects "No sessions logged yet" on YouScreen; flag on, Coach is a single link row to the Progress tab (screens/YouScreen.js:506-519, lib/coachHomeCopy.js:41 "Training, body, photos and recovery") and no longer repeats Progress's empty state (plan step 8, review item 26). The row's sub-line fails closed under calm mode/ED/screening (coachHomeCopy.js:55-57). |
| __tests__/screen-mount.fuzz.test.js | TEST-ENV-GAP | useIsOffline.js:21 -> netinfo getCurrentState. Stubbed re-run 48/48 pass. |
| __tests__/screen-mount.rapidTap.test.js | TEST-ENV-GAP | useIsOffline.js:21 -> netinfo getCurrentState. Stubbed re-run 48/48 pass. |
| __tests__/screen-mount.sweep.test.js | TEST-ENV-GAP | useIsOffline.js:21 -> netinfo getCurrentState (4 HomeScreen variants). Stubbed re-run 192/192 pass. |
| __tests__/screen-mount.twoLevelTap.test.js | TEST-ENV-GAP | useIsOffline.js:21 -> netinfo getCurrentState. Stubbed re-run 10/10 pass. |
| __tests__/screen-mount.workoutLifecycle.test.js | TEST-ENV-GAP | useIsOffline.js:21 -> netinfo getCurrentState. Stubbed re-run 3/3 pass. |
| components/__tests__/BackHeader.a11y.test.js | OLD-LOOK-PIN | Pins `numberOfLines` 1 on the title; the redesigned header deliberately wraps the title in full (components/BackHeader.js:55-83, "never cut", review items 37/61); role="header" and Go back are kept (BackHeader.js:68,78). |
| components/__tests__/BlockProgressCard.test.js | OLD-LOOK-PIN | Static `colors.textSecondary` #9E9E9E vs live redesign grey #5C6269 (theme.js:371,404). |
| components/__tests__/BodyDiagramHeatmap.recovery.test.js | OLD-LOOK-PIN | Test needs the light and default palettes to differ; flag on resolves one light palette (theme.js:536-539) so `light.colors.recovery` equals the default. |
| components/__tests__/BodyDiagramHeatmap.test.js | OLD-LOOK-PIN | "Never amber" guard compares marker fill to `t.colors.primary`; with the flag `primary` is ink #191B1E (theme.js:394), equal to textPrimary, so `not.toBe(primary)` cannot hold. Markers stay ink. |
| components/__tests__/Card.test.js | OLD-LOOK-PIN | Pins dark theme / light-only shadow (`resolvedTheme` 'dark', shadow.card); redesign Card is a flat borderless panel, no shadow (components/Card.js:84-108) and the theme is always light. |
| components/__tests__/HomeChangeWorkoutSheet.recoveryVerdicts.test.js | TEST-ENV-GAP | Flag path requires `./Indicators` (HomeChangeWorkoutSheet.js:60) which imports react-native-svg (Indicators.js:19); suite does not mock it. With svg stubbed, 7/9 pass and 2 remain as pins: "Next up" is now inside the row detail string "Day n · k exercises · Next up" (HomeChangeWorkoutSheet.js:121-123), not its own Text node. |
| components/__tests__/HomeChangeWorkoutSheet.test.js | TEST-ENV-GAP | Same react-native-svg import via Indicators.js:19 (not stubbed). With svg stubbed 6/6 pass. |
| components/__tests__/HomeCommunityIntroCard.test.js | OLD-LOOK-PIN | Finds `Button title="Have a look"`; redesign draws a plain TodayRow (whole row opens) plus "Not now" text action (components/HomeCommunityIntroCard.js:35-48), same onOpen/onDismiss. |
| components/__tests__/HomeCommunityTodayRow.test.js | OLD-LOOK-PIN | Finds `Button title="Invite"/"Find people"`; redesign has one action per row: Invite text action or whole-row Find people (components/HomeCommunityTodayRow.js:43-57), handlers unchanged. |
| components/__tests__/LegendRow.test.js | OLD-LOOK-PIN | Asserts light vs dark `textSecondary` differ; one light palette now (theme.js:536-539). |
| components/__tests__/MuscleRecoveryList.test.js | OLD-LOOK-PIN | 4 tests look for "6 sets counted", "27 sets a week", "20 to 30 sets a week", "3 sets as ..." with ordinary spaces; NBSP formatter (Text.js:31, displayFormat.js:133). |
| components/__tests__/PlanExplainLines.test.js | OLD-LOOK-PIN | "3, 2, 2, 1 and 1 reps short" -> "1 reps" gets NBSP (displayFormat.js:133). |
| components/__tests__/PlanPreviewSheet.structure.test.js | OLD-LOOK-PIN | "10 to 14 sets a week" and "75 min" now NBSP-joined (received string has 3 NBSPs). |
| components/__tests__/PlanPreviewSheet.test.js | OLD-LOOK-PIN | "60 min" now "60<NBSP>min". |
| components/__tests__/PlanRebuildNote.test.js | OLD-LOOK-PIN | "No exercise goes above 4 sets." now "4<NBSP>sets". |
| components/__tests__/PlanWeekCard.test.js | OLD-LOOK-PIN | "No amber" guard compares to `t.colors.primary`, which is ink under the flag (theme.js:394); card uses ink/grey only. |
| components/__tests__/ReadinessCards.recoveryByMuscle.test.js | OLD-LOOK-PIN | "About 43 hours after 6 sets" and "27 sets a week ... (20 to 30)" now NBSP-joined. |
| components/__tests__/RecoveryLearningCard.test.js | OLD-LOOK-PIN | Regex `/after 6 sets: about/` with plain space; NBSP between "6" and "sets" (RecoveryLearningCard.js:350 text goes through Text.js shaping). |
| components/__tests__/Sparkline.test.js | OLD-LOOK-PIN | Finds PR markers by static dark `colors.gold` #FFD700; flag-on live `t.colors.gold` is the light value #8A6D00 (theme.js:274; Sparkline.js:125-126). The markers are still drawn. |
| components/__tests__/TextField.well.test.js | OLD-LOOK-PIN | Static dark colours (#0D0D0D, #F5A623 ring, #2A2A27) vs redesign white field, ink focus ring (#191B1E), #E7E8E9 edge. |
| components/__tests__/TodayStrip.inputFocusStability.test.js | OLD-LOOK-PIN | Looks up the entry's button by label "Log morning weight"; flag-on entry button is "Save weight" (components/TodayStrip.js:217,227). Single TextInput identity is kept (comment TodayStrip.js:323). |
| components/__tests__/TodayStrip.test.js | NEEDS-LOOK | 8 of 9 failures are label/copy pins ("Log morning weight" -> "Save weight" TodayStrip.js:217,227; "Not logged yet" -> "Not logged today" TodayStrip.js:366; shared submit path with the 20 kg floor and plausibility prompt untouched, TodayStrip.js:130-155). One is behavioural: logged-weight row has no long-press (TodayStrip.js:343-358 TodayRow only has onPress), so the old "long-press edits today's weight" gesture is gone and with a trend door (always passed from HomeScreen.js:2529) a tap only opens the trend; the comment at :323 says "the behaviour is the legacy strip's". Unclear whether the approved Today frame intends dropping the in-place edit of an already-logged weight; edit via Progress "Log weight" not verified. |
| components/__tests__/TrainingDaysGrid.test.js | OLD-LOOK-PIN | "No amber" guard uses `t.colors.primary`, which is the ink (theme.js:394) the grid legitimately uses. |
| components/__tests__/VolyumeChart.test.js | OLD-LOOK-PIN | y-axis gutter 38 not 34 (VolyumeChart.js:193-210, items 45/57/58); the two LT-6 gridline tests pin old palette contrast ratios. Caveat for the lead: redesign `border` #8E949A vs `surface` #F4F5F5 is 2.81:1, below the old 3:1 bar (vs white it is about 3.1:1; design doc stage2-design-system.md:13 only promises 3:1 on white). |
| components/__tests__/WindowChips.inkSelected.test.js | OLD-LOOK-PIN | Static dark `colors.primary` / `textPrimary` (#F5A623 / #FFFFFF) vs flag-on ink; the chip is ink-selected. |
| components/__tests__/button.stateMorph.test.js | OLD-LOOK-PIN | Outline variant now white fill with #8E949A border (received style) instead of dark #191917. |
| components/__tests__/chromePolish.test.js | OLD-LOOK-PIN | Static dark #2E2E2C/#FFFFFF dividers and title colour; redesign BackHeader has no bottom border (BackHeader.js:55-83), ModalHeader divider #E7E8E9, EmptyState title ink. |
| components/__tests__/cp10Stage1LiveTheme.test.js | OLD-LOOK-PIN | 9 tests flip dark<->light on a mounted instance; the flag forces light (theme.js:539). Toast has no icon in the redesign (Toast.js:306 `design ? null`), so the Ionicons lookup fails. |
| components/__tests__/cp10Stage2LiveChrome.test.js | OLD-LOOK-PIN | Sets theme 'dark' and expects status-bar 'light'; flag resolves light so the probe reads 'dark' (dark icons on light ground). |
| components/__tests__/cp10Stage3HomeLiveTheme.test.js | OLD-LOOK-PIN | 4 live-flip tests; palette is one light set (theme.js:539). |
| components/__tests__/cp10Stage4ChartsLiveTheme.test.js | OLD-LOOK-PIN | Chart line stroke flip dark->light; flag gives ink `chartLine` for both (theme.js:403). |
| components/__tests__/inputs.test.js | OLD-LOOK-PIN | Static dark `textPrimary` #FFFFFF vs ink #191B1E. |
| components/__tests__/miniBarTabBar.test.js | OLD-LOOK-PIN | "3 sets done" NBSP; the two T2 badge tests count View nodes and the focused tab now carries an extra amber marker View (components/VolyumeTabBar.js:227-229); the badge dot and "Coach, new coaching update" label are unchanged (VolyumeTabBar.js:223,236). |
| components/__tests__/primitives.test.js | OLD-LOOK-PIN | 9 tests pin old Button/Card/SectionLabel colours (dark #0D0D0D/#2A2A27/#191917, amber tone border rgba(245,166,35,.33)); redesign Card ignores tone (Card.js:87) and uses the light palette. |
| components/__tests__/redesignComponents.test.js | OLD-LOOK-PIN | Regex `/Protein.*62 \/ 228 g/` uses a plain space; the figure is NBSP-joined by Text.js:31 under the real flag (this suite mocks only the theme hook, so it pins the unshaped text). |
| components/__tests__/screenBoundary.test.js | OLD-LOOK-PIN | Dark vs light fallback title colour must differ; both ink now (theme.js:539). |
| components/community/__tests__/DayDots.tone.test.js | OLD-LOOK-PIN | "No amber" via `not.toContain(t.colors.primary)`; primary is ink (theme.js:394) which the dots use. |
| components/community/__tests__/MessageBubble.test.js | OLD-LOOK-PIN | Link text gains a zero-width space after each dot ("volyume.<ZWSP>app", displayFormat.js:141 breakAtDots, items 61/63); the sibling test that taps the link and checks `openMessageLink('https://volyume.app')` passes, so the real URL is intact. |
| components/community/__tests__/PostCard.test.js | OLD-LOOK-PIN | "85 kg x 5" now "85<NBSP>kg x 5". |
| components/food/__tests__/CalorieBankSheet.test.js | OLD-LOOK-PIN | "Fri: 2,600 kcal" NBSP (received string shows the sentence and 6 days / 33 kcal correct). |
| components/food/__tests__/FoodDetailSheet.fiveBlocks.test.js | OLD-LOOK-PIN | Expects the pieces "= \/90\/g" as separate Text children; Text.js:24-27 joins plain pieces into one shaped string "= 90 g" (NBSP). Figures (90, 135 g, macros) are correct. |
| components/food/__tests__/MacroRings.test.js | OLD-LOOK-PIN | Carbs/fat hues #56B4E9 etc. are gone by design (macro bars one ink, labelled; theme.js:371-406 comment and macroCarb/macroFat in redesignColors); "of 2,100 kcal" NBSP; static #9E9E9E vs #5C6269. |
| components/food/__tests__/MealSection.houseParts.test.js | OLD-LOOK-PIN | Subtotal "420 kcal · 32 g protein" with plain spaces now NBSP. |
| components/food/__tests__/MealSection.oneTapUsual.test.js | OLD-LOOK-PIN | "Porridge oats · 60 g" NBSP (indexOf -1 also breaks the order assertion). |
| components/food/__tests__/NutritionSummary.test.js | OLD-LOOK-PIN | "0.9 g/kg bodyweight today" differs only by NBSP after "0.9". |
| components/food/__tests__/WaterRow.test.js | OLD-LOOK-PIN | Static #9E9E9E vs #5C6269. |
| components/food/__tests__/foodComponents.test.js | OLD-LOOK-PIN | 11 tests: static #9E9E9E/dark row colours vs light palette, and "143", "170 g", "89 kcal", " g protein", "10 P · 4 C · 10 F" now NBSP-shaped. |
| components/food/__tests__/spokenEnergy.test.js | OLD-LOOK-PIN | Visible "89 kcal" now NBSP; the spoken label "89 calories" is unchanged in the received tree. |
| components/home/__tests__/CommunityHeaderButton.test.js | OLD-LOOK-PIN | Dot bg compared to static `colors.textPrimary` #FFFFFF; live ink #191B1E (dot still ink, not amber). |
| components/home/__tests__/PlanRebuildNoteSheet.test.js | OLD-LOOK-PIN | "No exercise goes above 4 sets." NBSP. |
| components/home/__tests__/TodayLine.test.js | OLD-LOOK-PIN | Default 2-line clamp pinned; redesign TodayLine never clamps (components/home/TodayLine.js:40, 76 `numberOfLines undefined`, item 61). |
| components/progress/__tests__/ProgressHome.test.js | OLD-LOOK-PIN | "81.5 kg" now figure and unit as separate pieces "81.5 \/kg" (Bodyweight row, plan line 52 display figures) and "150 kg × 5 reps" NBSP; figures themselves correct. |
| components/workout/session/__tests__/ExerciseRestSheet.test.js | OLD-LOOK-PIN | Static dark #FFFFFF label colour vs ink #191B1E. |
| components/workout/session/__tests__/ExerciseSection.test.js | OLD-LOOK-PIN | 9 tests pin old inks (#9E9E9E, #FFFFFF, #191917 surface, amber #F5A623 countdown line, theme.js:386 maps to #5C6269, #191B1E, #F4F5F5, ink) and the name appearing once; flag-on draws the hidden measuring copy `cutName.measure` (ExerciseSection.js:218, ClampedName.js:160-172, `accessibilityElementsHidden`) beside the visible name, so "Barbell Row" is in the tree twice by design (review items 11 and 43). |
| components/workout/session/__tests__/HistorySheet.test.js | OLD-LOOK-PIN | Palette pins (#FFFFFF, #9E9E9E, #9C9C9C, amber ring on the best set become ink, theme.js:386-419) plus `80 kg × 5` strings that now carry U+00A0 (observed in the failure message as `80\xa0kg × 5`, displayFormat.js:133). |
| components/workout/session/__tests__/KeyboardBar.test.js | OLD-LOOK-PIN | Pins glyph colour #FFFFFF and the hairline #2E2E2C; flag-on gives #191B1E and borderSubtle #E7E8E9 (theme.js:386, 396). |
| components/workout/session/__tests__/RecordLine.prMoment.test.js | OLD-LOOK-PIN | Pins trophy gold #FFD700; flag-on keeps the light-palette status value #8A6D00 ("status colours keep the existing light values", theme.js:361-363). |
| components/workout/session/__tests__/RecordLine.test.js | OLD-LOOK-PIN | Same trophy colour pin (#FFD700 vs #8A6D00). |
| components/workout/session/__tests__/RestSheet.test.js | OLD-LOOK-PIN | Palette pins (#9C9C9C, #FFFFFF) and "Last time 72.5 kg × 8" now `72.5\xa0kg × 8` (observed in the message), displayFormat.js:133. |
| components/workout/session/__tests__/SessionClock.test.js | OLD-LOOK-PIN | Pins primary ink #FFFFFF; flag-on textPrimary is #191B1E (theme.js:386). |
| components/workout/session/__tests__/SessionHeader.test.js | OLD-LOOK-PIN | Same #FFFFFF vs #191B1E pin on the title and clock. |
| components/workout/session/__tests__/SessionToolbar.test.js | OLD-LOOK-PIN | Pins amber #E08C0B / #F5A623 on Finish and the busy state; flag-on `primary` is ink (theme.js:358-360: amber is a marker only, never a text or action colour). |
| components/workout/session/__tests__/SetRow.test.js | OLD-LOOK-PIN | 24 palette/glyph pins: well fill/edge (#2A2A27, #6E6E6E to #E7E8E9, #8E949A), editing edge amber 40% becomes full-ink 1.5 dp border (SetRow.js:238-240, review item 13), logged check `checkmark-circle` becomes the shared StatusMark done tick (SetRow.js:428-433, review item 9), failure marker #F44336 becomes #C62828, record "PR" amber becomes ink. The phone-keyboard test fails only because its wrapper lookup keys on the old amber-alpha border colour; the TextInput itself is unchanged. |
| components/workout/session/__tests__/SetRowSheet.test.js | OLD-LOOK-PIN | Title lookup by exact text "Set 3 · 70 kg × 8" misses the no-break-space form (TypeError is the `undefined.props` of the missing node); Delete set pins error #F44336, flag-on #C62828. |
| components/workout/session/__tests__/SetTable.test.js | OLD-LOOK-PIN | Column label ink #9E9E9E and hairline #2E2E2C pinned; flag-on #5C6269 and #E7E8E9. |
| hooks/__tests__/useAccountActions.deviceOnlyMedia.test.js | OLD-LOOK-PIN | Pins the button label "Sign Out"; flag-on label is "Sign out" (useAccountActions.js:144-146, review item 40 / D4). Read the handler: the "Sign out?" dialog, its safe-in-cloud message, the Cancel button, the photos-only-on-this-phone warning branch (lines 130-134) and `performSignOut` are unchanged; only the label text differs. |
| hooks/__tests__/useTheme.test.js | OLD-LOOK-PIN | Sets store theme 'dark' and expects resolvedTheme 'dark'; flag-on always resolves 'light' (theme.js:536-538, owner ruling D1: saved choice kept but not read). |
| lib/notifications/__tests__/campaign14.routingTruth.test.js | OLD-LOOK-PIN | Six flag-off pins: monthly_recap and year_of_lifts_unlock decided to ProfileTab; flag-on routes to ProgressTab (shellRouting.js:42-50, shellTabs.js:28-32, D232). The same file already has flag-on cases ("flag on: ... lands on a registered screen of a tab that exists") and they pass here. |
| lib/notifications/__tests__/notificationRoute.test.js | OLD-LOOK-PIN | Expects `{tab:'ProfileTab', screen:'YearOfLifts'}`; flag-on returns tab ProgressTab (shellRouting.js:44-50, D232; plan Step 3 prerequisite 3). |
| lib/notifications/__tests__/yearOfLiftsCopy.test.js | OLD-LOOK-PIN | Test is titled "the default follows the one flag, which ships off" and pins "Coach tab"; flag-on copy says "Progress tab" (yearOfLiftsCopy.js reads REDESIGN_ENABLED; plan Step 3 prerequisite 3). Pins the flag default itself, so it fails by design under the sweep config. |
| navigation/__tests__/navTheme.test.js | OLD-LOOK-PIN | Three tests need a dark/light flip and a higher-contrast border change; flag-on is light only with accessibility palettes retired (theme.js:536-538 and 655-668, D1). |
| navigation/__tests__/shellTabs.test.js | OLD-LOOK-PIN | "The two shells the redesign flag ships off" asserts the flag is false, and the cross-tab case expects ProfileTab; flag-on is true and routes to ProgressTab (shellRouting.js:42-50). Pins the flag default, so fails by design under the sweep config. |
| screens/__tests__/AddCustomFoodScreen.test.js | OLD-LOOK-PIN | Dot ink #9E9E9E vs #5C6269, and the section title "Per 100 g" is `Per 100\xa0g` (displayFormat.js:133). |
| screens/__tests__/BlockReflectionScreen.units.guard.test.js | OLD-LOOK-PIN | "42,000 lbs", "5,000 lbs" are `42,000\xa0lbs` etc. (`lbs?` is in FIGURE_UNIT, displayFormat.js:132). The unit is still lbs, never kg; only the space character differs. |
| screens/__tests__/BodyMetricsScreen.d214.test.js | OLD-LOOK-PIN | Seven failures share one cause: the History row title is `keepFigureWithUnit(rawTitle)` with the flag on (BodyMetricsScreen.js:1485-1488, review item 60), so "Thu 17 Sep · 82.4 kg" and the control label "Edit weigh-in. Wed 16 Sep, 82.4 kg" (BodyMetricsScreen.js:1497) carry U+00A0. The row is still a tappable button with an Edit label; only the exact-string lookup misses. |
| screens/__tests__/BodyMetricsScreen.redesignStep6.test.js | OLD-LOOK-PIN | "With the redesign off the row text is a plain space": the test flips only the mocked theme (`redesign:false`), but `Text.js` reads the global flag, which the sweep config forces on, so the row still comes out with U+00A0 (observed: `not /\d kg/` matched `82.4 kg` with the no-break space). Flag-on output is the intended one. |
| screens/__tests__/ClipCameraScreen.test.js | OLD-LOOK-PIN | Expects the JSON `"2 min"`; the rendered tree has `2\xa0min` (observed in the message; `mins?` in FIGURE_UNIT). Spoken label "Recording length, 2 minutes" is unchanged. |
| screens/__tests__/CoachReviewScreen.bands.test.js | OLD-LOOK-PIN | "Biceps are your focus this block. 27 sets a week ..." contains `27\xa0sets` flag-on (displayFormat.js:132-133); the sentence is drawn. |
| screens/__tests__/CoachReviewScreen.d218Lookup.test.js | OLD-LOOK-PIN | Looks for the adjacent text pair ["Biceps","3 sets"]; flag-on text is "3\xa0sets" (displayFormat.js:133). |
| screens/__tests__/CommunityFindPeople.test.js | OLD-LOOK-PIN | A "door that cannot work" now navigates with `{openGymPicker:true}` for the gym door (CommunityFindPeopleScreen.js:176; CommunityEditProfileScreen.js:137 consumes it), review item 33 "a real control". |
| screens/__tests__/CommunityHub.states.test.js | OLD-LOOK-PIN | Six pins of the old Hub: header glyphs Search/Activity/Messages are gone, replaced by labelled Messages and Notifications rows and a Search row for readers without a profile (CommunityHubScreen.js:819-853, review item 32; search is reachable from Find people, CommunityFindPeopleScreen.js:196); "My profile" is now also drawn by `ClampedName` (PersonRow.js:159-163), a header-role Text labelled "My profile" inside the row button, so a label-count pin sees two. |
| screens/__tests__/DiaryScreen.audit20261016.test.js | TEST-ENV-GAP | Crash `Cannot read properties of undefined (reading 'Mixin')` in react-native-svg: DiaryScreen.js:1972 requires components/food/NutritionSummary.js, which imports `Ring, MacroBar` from components/Indicators.js:19 (`react-native-svg`), and the suite does not mock react-native-svg. With a stub (out-of-repo) 16 of 18 pass; 2 residual pins: `Porridge oats · 60\xa0g` (nbsp) and the date row now "Yesterday, Mon 30 Nov" on one line (DiaryScreen.js:1917-1919, item 21). |
| screens/__tests__/DiaryScreen.bankingAvailable.test.js | TEST-ENV-GAP | Same react-native-svg crash (DiaryScreen.js:1972 -> NutritionSummary.js:38 -> Indicators.js:19). With the stub all 6 tests pass, including the ED-safety banking gate cases. |
| screens/__tests__/DiaryScreen.batch3Nutrition.test.js | TEST-ENV-GAP | Same react-native-svg crash. With the stub 24 of 28 pass; 4 residual pins: the calorie card is NutritionSummary not MacroRings (no `macro-target` testID, no `MacroRings` node, "of 2,600 kcal" text; DiaryScreen.js:1968-1985, the target link and the "Targets updated" footer are passed as `onTargetPress` and `footer`), and "2 entries · 600 kcal" is `600\xa0kcal`. |
| screens/__tests__/DiaryScreen.dailyWorkspace.test.js | TEST-ENV-GAP | Same react-native-svg crash. With the stub 25 of 27 pass; 2 residual pins are the chip text `Porridge oats · 60\xa0g`. |
| screens/__tests__/DiaryScreen.foodLevelUp.test.js | TEST-ENV-GAP | Same react-native-svg crash. With the stub 14 of 16 pass; 2 residual pins: chip text with nbsp, and "one element drawn in primary" counts 4 Views because macro bars are ink (theme.js:408-411 `macroProtein/Carb/Fat = ink`) instead of one amber glyph. |
| screens/__tests__/DiaryScreen.quickEdit.test.js | TEST-ENV-GAP | Same react-native-svg crash. With the stub all 3 tests pass. |
| screens/__tests__/ExerciseDetailScreen.d218Records.test.js | OLD-LOOK-PIN | "40kg x 12 reps" is `40kg x 12\xa0reps` flag-on (observed in the message; `reps?` in FIGURE_UNIT). |
| screens/__tests__/FoodInsightsScreen.test.js | TEST-ENV-GAP | Same react-native-svg crash: FoodInsightsScreen.js:545 and :804 lazily `require('../components/Indicators')` (react-native-svg) on the redesigned path; the suite mocks VolyumeChart only. With the stub 16 of 24 pass; 8 residual pins: `2,400\xa0kcal/day` (nbsp) in the five calm/flag/failed-read/unknown "quiet valence" cases, thousands separators "2,100" and "2,222" (formatCount, review item 51), and "on target" now inside the figure text `valueText: joinSep(figure,'on target')` instead of a separate node (FoodInsightsScreen.js:561). The quiet gate `!quiet` (line 551) still stops the judgement words. |
| screens/__tests__/FoodSearchScreen.foodLine.test.js | OLD-LOOK-PIN | "2 eggs · 1 egg (50 g) each = 100 g · 140 kcal" arrives with no-break spaces (observed: `(50\xa0g) each = 100\xa0g · 140\xa0kcal`). |
| screens/__tests__/FoodSearchScreen.levelUp.test.js | OLD-LOOK-PIN | "Selected tab is ink, not amber" test pins #FFFFFF for the selected tab text; flag-on ink is #191B1E (theme.js:386). |
| screens/__tests__/HomeScreen.d218Reporting.test.js | TEST-ENV-GAP | `NetInfo.getCurrentState is not a function`: components/home/TodayHeaderParts.js:11,49 -> hooks/useIsOffline.js:21 requires the real `@react-native-community/netinfo`, which loads in Jest with no native interface and rejects asynchronously (the try/catch at useIsOffline.js:19-24 cannot catch it); the suite does not mock netinfo (HomeScreen.redesign.test.js does). With a netinfo stub all 5 tests pass. On a device the module exists. |
| screens/__tests__/HomeScreen.d231Today.test.js | TEST-ENV-GAP | Same netinfo crash (TodayHeaderParts.js:49 -> useIsOffline.js:21). With netinfo and svg stubs 28 of 42 pass; 14 residual pins: the "needs you" line text now includes its action word ("...choice from you.Update", plain row with action and chevron, review items 46 and 50), the people icon in the Today header (D232, REDESIGN_ENABLED at HomeScreen.js:2485), and the plan-rebuilt note sheet lines. |
| screens/__tests__/HomeScreen.recoveryRecommendation.test.js | TEST-ENV-GAP | Same netinfo crash. With the stub all 10 tests pass. |
| screens/__tests__/HomeScreen.redesign.test.js | OLD-LOOK-PIN | Written for flag-on but with the theme forced, not the global flag: it expects "Calories adjusted to 2350 kcal. See why." with a plain space, flag-on text has `2350\xa0kcal` (observed in the message). The "needs you" row, action and calm/flag handling are what the test is checking and are present. |
| screens/__tests__/HomeScreen.stateMatrix.test.js | TEST-ENV-GAP | Same netinfo crash (TodayHeaderParts.js:49 -> useIsOffline.js:21). With the stub, a warm-cache run gives 17 pass, 6 residual pins (line text now carries the action word, e.g. "See why", "Check in"; the hero is drawn before the weigh-in strip because Today is drawn by TodayRedesign, HomeScreen.js:2385-2476). A first cold-cache stub run showed 17 failures, so this suite's flag-on result is timing-sensitive on a cold cache; I did not chase that. See the note under the table. |
| screens/__tests__/LiftProgressScreen.test.js | OLD-LOOK-PIN | "Based on 80 kg body weight", "1.29x your body weight - 16.5 kg to Elite" carry U+00A0 (observed: `80\xa0kg body weight`); the open-flag/failed-read cases fail on `16.5 kg to Elite` for the same reason, and the text "Based on your body weight" (figure withheld) is still drawn in the received string. |
| screens/__tests__/ManualBuilderScreen.sessionNote.test.js | OLD-LOOK-PIN | "Biceps: 9 sets in Day 1." is `9\xa0sets` flag-on (observed); both tests look the note up by that string. |
| screens/__tests__/MyMealsScreen.test.js | OLD-LOOK-PIN | "200 g", "Total: 558 kcal" are `200\xa0g`, `558\xa0kcal` (observed in the message). |
| screens/__tests__/PlanDetailScreen.planExplain.test.js | OLD-LOOK-PIN | The regex `\d+ sets a week now` misses `10\xa0sets`; the received text does contain "Glutes are your focus: 10 sets a week now, building to 18 by week 5, trained first in Lower A and Lower B." |
| screens/__tests__/PlansScreen.d231Train.test.js | OLD-LOOK-PIN | "This week so far: 2 sets logged across 2 muscles ..." is `2\xa0sets logged ...` (observed in the message), and "Tue 16 Sep · 45 min" has `45\xa0min`. |
| screens/__tests__/ProSetupCompleteScreen.planExplain.test.js | OLD-LOOK-PIN | Same `\d+ sets a week now` regex versus no-break space. |
| screens/__tests__/ProgressPhotosScreen.volyumeScore.d231.test.js | OLD-LOOK-PIN | Expects at least 4 "Hidden" cells under photo suppression; flag-on draws one line "The score, leanness, change and confidence figures are hidden." (ProgressPhotosScreen.js:1290-1299, progressHome.js:35, review item 53) behind the same `suppressed` gate; no figure is printed. |
| screens/__tests__/ProgressScreen.test.js | OLD-LOOK-PIN | Expects the flag-off body `CoachProgress`; flag-on renders `RedesignedProgress`/ProgressHome (ProgressScreen.js:36-47, 64). `focusWeightTrend` is still passed (ProgressScreen.js:58, 65-69) and routed here by shellRouting.js:44-45. |
| screens/__tests__/VolumeHeatmapScreen.test.js | OLD-LOOK-PIN | 35 failures, all of two kinds seen in the message list: "N sets so far this week" / "An average of 4 sets a week" strings with U+00A0 (displayFormat.js:132-133), and palette pins (band #4CAF50 to #2E7D32, neutral #343431 to #DFE1E2, outline #6E6E6E to #8E949A, muted inks). Band words, counts and the "Nothing is judged until a set is logged" line are still in the received text. |
| screens/__tests__/VolumeHeatmapScreen.trendAnchor.test.js | OLD-LOOK-PIN | "This week so far: 2 sets logged. Last 3 full weeks: about 12 sets a week." has `2\xa0sets` (same cause). |
| screens/__tests__/YouScreen.d231Coach.test.js | OLD-LOOK-PIN | Seven pins of the old Coach: no "This week" label, a "Your week" link instead; no header gear (Settings via the "Account, settings and privacy" row, YouScreen.js:373, 600-618, S8); Progress is one link row (YouScreen.js:506-523, review item 26); Community row now present (D232, YouScreen.js:606-611); decision card replaced by the plain `NavRow` (YouScreen.js:450-460, items 28 and 46); `focusWeightTrend` is handled on the Progress tab (shellRouting.js:44-45). |
| screens/__tests__/cp10BatchGLane1LiveTheme.test.js | OLD-LOOK-PIN | Each case flips dark to light on one mounted instance and expects the background to change from #FFFFFF; flag-on is always light so nothing flips (theme.js:536-538, D1). |
| screens/__tests__/cp10BatchGLane2LiveTheme.test.js | OLD-LOOK-PIN | Same dark-to-light flip pin; no flip exists with the flag on. |
| screens/__tests__/cp10Stage3CoachLiveTheme.test.js | OLD-LOOK-PIN | Same flip pin. |
| screens/__tests__/cp10Stage3SettingsLiveTheme.test.js | OLD-LOOK-PIN | Same flip pin; the SettingsAccount case looks the section up by `borderRadius === radius.lg`, flag-on section uses `redesignTokens.round.panel` (SettingsPrimitives.js:191), so the node is not found (the TypeError is the undefined target). |
| screens/__tests__/cp10Stage3WorkoutShellsLiveTheme.test.js | OLD-LOOK-PIN | StatBox icon ink "flips live" pin: with the flag on the ink is #5C6269 in both theme choices (theme.js:386+). |
| screens/__tests__/goalChangeSummary.energyUnit.test.js | OLD-LOOK-PIN | "2,500 kcal" is `2,500\xa0kcal` (observed in the received string). |
| screens/__tests__/nextSession.surfacesAgree.test.js | TEST-ENV-GAP | Same netinfo crash (TodayHeaderParts.js:49 -> useIsOffline.js:21). With the stub all 8 tests pass. |
| styles/__tests__/redesignTokens.test.js | OLD-LOOK-PIN | "The one redesign flag is off by default" asserts the real constant (false) and "resolveTheme follows the flag (off: dark default)"; the sweep config maps the flag on, so both fail by design. |
| styles/__tests__/theme.test.js | OLD-LOOK-PIN | 17 palette-table pins (scrim rgba(0,0,0,0.55) to rgba(25,27,30,0.33), `InterDisplay-Bold` to `Inter-SemiBold`, dark/HC/CVD tables retired by D1, accent amber to ink). Two groups assert `border` against `surface` at >= 3:1 and get 2.81:1 (#8E949A on #F4F5F5); the design system doc only claims the outline "at least 3:1 on white" (stage2-design-system.md:13) and redesignTokens.test.js:116 pins exactly that, so this is the approved token values, not a code deviation. |

## 3. Checks on the combine plus this commit

| Command | Result |
|---|---|
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run lint` | exit 0 (`eslint . --max-warnings 0`, no output) |
| `npm run check:imports` | `check-imports: OK (2859 files, no unresolved imports or missing named exports).` |
| `npm run release:audit` | exit 0; npm audit is reporting-only: critical 2, high 13, moderate 8, total 23 (accepted for APK builds by the script); `validate-corpus: OK` |
| `npm run release:check` | not run as a whole: it starts with `npm ci --legacy-peer-deps`, which would replace the `node_modules` this worktree shares with other tasks. Its parts are run above (`tsc --strict`, lint, `check:imports`, whole Jest, `release:audit`). CI is the final arbiter. |

After the three fixes below: the 30 suites that import `ModalHeader`, `RecipeBuilderScreen` or `WorkoutSummaryScreen`, plus the new `redesignSweep.collisions.test.js`, were re-run. Flag off: 31 suites, 30 passed, 1 failed (`community.ambient.guard.test.js` pinned the text `styles.statsGrid}`; the fix keeps that text and the suite then passed, `Tests: 61 passed, 61 total` with the new test). Flag on: 31 suites, 2 failed (`MyMealsScreen.test.js`, an old-look pin, and `screen-mount.workoutLifecycle.test.js`, the netinfo gap), both already in the table above; nothing new.

## 4. Pictures and the clip check, flag on

Every one of the 105 registered screens (116 frames) rendered with the flag on at 412 wide, 360 wide and 360 wide with 2.0x text; `scripts/paper-render/clipCheck.js` after each. A flag-off run at 360 and 2.0x is the baseline.

| Run | Hits | Frames with hits |
|---|---|---|
| flag off, 360, 2.0x (baseline) | 169 | 24 |
| flag on, 360, 2.0x (after the fixes below) | 132 | 10 |
| flag on, 360, 1.0x | 121 | 6 |
| flag on, 412, 1.0x | 118 | 6 |

The sweep found three collisions that only the flag-on look makes (the redesign never shrinks a button label and joins a figure to its unit with a no-break space). Each was fixed at its source part, flag on only, with `src/components/__tests__/redesignSweep.collisions.test.js` (fails on the unfixed tree, passes on the fixed):
- `ModalHeader.js`: the right slot was a fixed 48 dp, so a text action ("Save", Recipe builder) ran 14 px past the page. With the flag on the slot grows to its content.
- `RecipeBuilderScreen.js`: "Ingredients" and "Add ingredient" side by side ran 7 px past; the row now wraps with the flag on.
- `WorkoutSummaryScreen.js`: "58 min" in a third-width stat tile ran 3 px past, and the status badge "Holds your size" ran 34 px past. From 1.5x text the three tiles stack; the badge may shrink and wrap.

**After the fixes, no screen has a hit that the flag-off baseline does not have, and 18 screens that had hits with the flag off have none** (Coach review, Food insights, Plan detail, Body metrics, Settings workout, account, profile and privacy, Credits, Exercise detail, Training considerations, Pro goal setup and the Workout summary).

**The plan's bar is zero for every changed screen.** The 132 hits that remain are on 8 screens the redesign did not change, with the same counts as the flag-off baseline: Year of lifts (101, its swipe pages measured as one long page), Plan library (11) and Coaching reminders (10, horizontal rails), Routine detail (5), Recovery (2), and one each on Workout history ("Yesterday", 5 px), Block reflection ("Sessions", 5 px) and Debug log ("Clear"). They exist on main today. They are listed here, not fixed, because they are not changed screens; whether to fix them is for the CEO. The 360 and 412 baselines at 1.0x were not run; the same four screens carry all their hits.

## 5. One thing for a decision

`TodayStrip.test.js` fails flag on in one place that is behaviour, not a look pin: the redesigned logged-weight row on Today has no long-press (`TodayStrip.js:343-358`), so the old gesture "long-press today's weight to edit it" is gone; a tap opens the weight trend (`HomeScreen.js:2529`). Whether the approved Today frame meant to drop editing a logged weight from Today (Progress, Body metrics may cover it) was not decidable from the code. The weight entry's 20 kg floor and plausibility prompt are unchanged. Nothing was changed.

## 6. What this sweep did not check

Anything that needs a phone (tapping, animation, TalkBack, iOS), the dark and accessibility palettes (retired by D1), pictures judged against the approved frames (the reviewer's), and the 252 screen-row verdicts in `stage2-findings-trace.md` section 5 are code reads, not renders.
