# Volyume full-screen design audit (alignment, consistency, one product)

Date: 2026-12-19. Read-only audit of /home/user/adphysique as it stood today. No repo file was edited.

## Coverage

| | |
|---|---|
| Screens registered (RootNavigator, via the harness registry) | 108 |
| Screens audited | 107 (all except ActiveWorkoutScreen, skipped on instruction: another agent is editing it) |
| Frames rendered at 412 (incl. extra states, excl. ActiveWorkout and store copies) | 179, all mounted |
| Frames rendered at 360 (`PAPER_RENDER_WIDTH=360`, `PAPER_RENDER_ONLY`=all 107) | 160, all mounted |
| Frames measured by script | 179 @412 + 160 @360 |
| Frames looked at by eye | every base screen at 412 plus the main variants (Today x7, Diary, Coach x3, Summary history, ExerciseDetail x4, FoodSearch amount, Welcome signup) and Today/Train/Nutrition/Coach at 360 |

Could not render, or rendered in a state the user does not normally see:
- `020-WorkoutExerciseDetailScreen-journey-strip`: FAIL in the harness ("the logger draws no such control"): depends on the logger.
- ShareCard: "Could not build the preview" (no native view-shot in Jest).
- CommunityPost: "This post is not available"; CommunityProfile, TrainingProfile, Members, Conversation, Group: empty or skeleton (no server data in the harness).
- ScanBarcode/ScanLabel/ClipCamera: camera is a black box; overlay text over it is too faint to judge.
- Skia charts: Lifts sparklines draw stray circles and the "Weight lifted" card is empty; treated as harness artefacts, not reported.
- `-light` variants: the redesign retired the dark/light switch on device, so the light frames were not judged separately.
- Horizontal ScrollViews widen the static page (ShareCard format chips, YearOfLifts story pages): known artefact, not reported.

Artefacts: PNGs `/tmp/claude-0/s/113638555041/scratchpad/audit2/png412/`, `/tmp/claude-0/s/113638555041/scratchpad/audit2/png360/`; contact sheets per area `/tmp/claude-0/s/113638555041/scratchpad/audit2/contact/`; review sheets `/tmp/claude-0/s/113638555041/scratchpad/audit2/sheets/`; raw measurements `/tmp/claude-0/s/113638555041/scratchpad/audit2/measure412.json`, `/tmp/claude-0/s/113638555041/scratchpad/audit2/measure360.json`; script `/tmp/claude-0/s/113638555041/scratchpad/audit2/measure.js`; source greps `/tmp/claude-0/s/113638555041/scratchpad/audit2/legacy_grep.txt`, `/tmp/claude-0/s/113638555041/scratchpad/audit2/legacy_tokens.txt`, `/tmp/claude-0/s/113638555041/scratchpad/audit2/card_md.txt`; working notes `/tmp/claude-0/s/113638555041/scratchpad/audit2/notes.txt`.

Measurement totals (412, 179 frames): text-left near misses 53 frames; mixed panel insets 30; mixed button heights/radii 70; touch boxes under 44 px 47; hairline-only rows beside filled panels 80; side-by-side text centres 1-6 px apart 25; mixed panel radii 17; panel outer edges differing 6; more than one cream fill 14 (most are selected chips, checked by eye); off-grid or 4+ gap values 30. The numbers are a net: each row below was checked against the picture.

## The reference language (what "right" looks like, from Today, Train, Nutrition, Progress, Coach, Settings)

Gutter 24 (16 at 360). Stack screens: "< Back" at y50, 24 px title at y76. Filled panels r12, inner inset 16, hairline rows inside. Section heading 17-18 px white with an optional right link "View ... >". Kit buttons r10: primary cream 52, outline 52 full width, compact outline 36 at the right of a row. Selected chips: amber outline + check. Most of the defects below are a screen leaving one of these.

## Severity key

A = visibly wrong to a user at a glance. B = noticeable on inspection. C = minor.

## Defect table

| # | Screen | Variant | What is wrong | Measured | Source | Sev | Fix |
|---|---|---|---|---|---|---|---|
| 1 | Train (PlansScreen) | base, 360 | Recent sessions row 1 draws its chevron to the left of the Repeat button, so it sits 92 px left of every other row's chevron | chevron x271 vs x363 (360: 596 vs 688) | src/components/NavRow.js:87 (chevron rendered inside body when `action` set); PlansScreen.js:1583 | A | NavRow: when `action` is a button, drop the chevron (or render it after the action) |
| 2 | Community hub | all 4 segments | Whole Community section is bare hairline rows, no filled panels; every tab uses filled r12 panels. Reads as another app | 0 filled panels on Feed/People/Groups/You | CommunityHubScreen.js, components/community/HubInboxRows.js | A | Wrap hub rows in NavGroup panels like Settings/Coach |
| 3 | Community hub | all 4 segments | Messages and Notifications rows repeated at the foot of Feed, People, Groups and You (4 copies) | 4x2 rows | components/community/HubInboxRows.js:59,65 | A | Show the inbox rows once (header icons or You only) |
| 4 | Plan detail / Training blocks / Train | base | The programme header (Active programme, name, Week 2 of 6, 6-segment bar) is drawn three times on three screens; Plan repeats Start workout too | 3 copies | PlanDetailScreen.js, MesocycleBuilderScreen.js, PlansScreen.js | A | Keep it on Train only; Plan and Blocks open on their own content |
| 5 | Plan detail vs Train | base | Same four workouts: Train shows a panel with status rings, Plan shows bare numbered hairline rows | 2 designs | PlanDetailScreen.js | A | Use the Train NavGroup list on Plan |
| 6 | Training blocks | base | "Adjust training plan >" and "Plans >" stacked bare links, both duplicating Train > Manage programme | 2 bare links | MesocycleBuilderScreen.js | A | Remove; they are on Train already |
| 7 | Exercise detail (Train) vs Exercise detail (logger) | base | Two different screens for the same exercise: different header, history list, selectors, records | ExerciseDetailScreen vs WorkoutExerciseDetailScreen | ExerciseDetailScreen.js, WorkoutExerciseDetailScreen.js | A | One exercise detail layout; the logger one adds only the rest-timer footer |
| 8 | Today | base, light, decision, weight-sheet, welcome, not-set-up | "Your plan has an update" banner text inset 12 while every other Today card is 16 | text x36 vs x40 | src/components/home/TodayLine.js:98-99 (`paddingHorizontal: spacing.md`, radius.md) | A | spacing.lg and the panel radius 12 |
| 9 | Today | weight sheet | Weight input ends at x370 with an 11 px "kg" outside it; Save button runs to x388 | input 24-370, button 24-388 | src/components/TodayStrip.js:88,317 | A | Put the unit inside the field (as AddCustomFood) and make the field full width |
| 10 | Today | not-set-up | "Coaching / Training block on track >" heading with nothing under it | empty section | HomeScreen.js | A | Hide the section, or show the set-up row |
| 11 | Today | base, day0 | Right-hand compact buttons in the same panel have different widths, so their left edges differ | Edit x320 w52 vs Log food x286 w86; day0 Log weight x272 vs Log food x286 | HomeScreen.js / TodayStrip.js | B | Give the trailing buttons one min width (e.g. 96) |
| 12 | Today | welcome | Community prompt is unpanelled faded text with a small left "Not now"; injuries prompt is a filled card with chevron and x | 2 prompt patterns | components/HomeCommunityIntroCard.js vs HomeHowYouTrainOfferCard.js | A | One dismissible prompt card pattern |
| 13 | Today vs Progress | base | Same weekly figures: Today draws a filled panel with two rings; Progress draws ring + number with no panel and a divider | 2 designs | HomeScreen.js, ProgressScreen.js | B | Use one "week" stat block on both |
| 14 | Nutrition (Diary) | all | "Day tools >" is an orphan right-aligned link alone on its own row between the date bar and the summary | own 36 px row | DiaryScreen.js | A | Move into the date bar as an icon, or into the summary header |
| 15 | Nutrition | all | Nudge card inset 12 and its buttons 12 from the edge; water card buttons 16 | text x456 vs x460; buttons right 796 vs 792 | DiaryScreen.js:2312,2337 (`Card padding="md"`) | A | padding lg |
| 16 | Nutrition | base | Trends / Nutrition targets card after Plan has no heading; Nutrition targets also lives on Coach | orphan panel | DiaryScreen.js | B | Fold into Plan section; keep targets in one place |
| 17 | Nutrition | base | Water card carries a "Got it" dismiss button inside a data card | 1 | DiaryScreen.js (WaterRow) | B | Make the hint a one-time caption or toast |
| 18 | Nutrition | base | Meal header "+ Add" right edge x372 while item chevrons sit at x363 | 9 px | DiaryScreen.js | B | Align Add to the chevron column |
| 19 | Nutrition | 360 | "Includes Breakfast · 511 kcal · 25 g protein" wraps "protein" alone onto a third line | 1 orphan word | DiaryScreen.js | C | Shorten to "25 g P" or drop "Includes" at narrow widths |
| 20 | Progress | base | Only tab using hairline section separators between sections | 4 separators | ProgressScreen.js | B | Use 24-32 px gaps like other tabs |
| 21 | Progress / Body metrics | base | Compact outline buttons left-aligned on their own row (Log weight, Add measurements, Create share image); Today puts compact buttons at the right of a row | 3 | ProgressScreen.js, BodyMetricsScreen.js | B | Put as trailing action of the row, or full-width outline |
| 22 | Settings vs Coach/Train | base | Two section-heading styles across tabs: Settings 14 px grey labels, Coach/Train/Nutrition 17-18 px white headings | 14 vs 17-18 px | SettingsScreen.js; SectionHeader usage | A | One SectionHeader style app-wide |
| 23 | Coach | base | "Community and profile" section duplicates Settings > Community and Profile; "Your profile" says "Account, settings and privacy" | 2 duplicate rows | YouScreen.js | B | One entry ("Settings") on Coach |
| 24 | Coach | day0 | "View coaching review" primary shown under "No weekly review yet" | 1 | YouScreen.js | A | Hide the button until a review exists |
| 25 | Coach | not-set-up | "Set up coaching" card inset 12 (icon x36) above cards at 16 | x36 vs x40 | components/CoachingSetupCard.js:42 (`padding="md"`) | A | padding lg |
| 26 | Coach | base | "Your week / Past decisions" panel has no heading | orphan | YouScreen.js | C | Give it a heading |
| 27 | Coaching decision | base | Decision panel inset 16, "Your week" panel inset 12 | x880 vs x876 | components/coachOutput/CoachOutputCards.js:131 | B | padding lg |
| 28 | Coaching decision | base | Apply and Keep as is meant to be a pair, 2 px apart in width | 176 vs 178 | CoachOutputScreen.js | C | flex:1 both |
| 29 | Weekly check-in | all | Scan prompt card inset 12 with bare "Do a scan / Not now" text actions | 12 inset; 2 bare links | WeeklyCheckInScreen.js:290,308 | A | padding lg; compact outline buttons as on Today |
| 30 | Weekly check-in | all | "Below normal" wraps to three lines inside a 5-up chip; chips 69/70 px | 4.9 px width diff | WeeklyCheckInScreen.js | B | Two-line max: "Low-ish" or label above the number |
| 31 | Weekly check-in | all | "Required" inline on 3 questions, on its own line under the 4th | 2 placements | WeeklyCheckInScreen.js | C | One placement |
| 32 | Weekly check-in | all | "Add more detail" bare bold text under the disabled primary | 1 | WeeklyCheckInScreen.js | B | Outline button or a NavRow |
| 33 | Weekly check-in | all | Main column gaps 0/4/8/12/16/24 | 6 values | WeeklyCheckInScreen.js | B | 24 between sections, 8 label-to-control |
| 34 | Coaching review | base | All panels inset 12 (others 16); muscle list is a panel here but bare rows with green dots on Workout summary | x456 vs 460; 2 designs | CoachReviewScreen.js:476-540 | B | padding lg; one muscle-volume list component |
| 35 | Weekly story | base | All four panels inset 12 | x36 | WeeklyStoryScreen.js:137 | B | padding lg |
| 36 | Coaching history | base | Card inset 12; orphan "2 decisions across 1 week" line | x876 | CoachHeldHistoryScreen.js:251 | B | padding lg; move count to header |
| 37 | Nutrition targets | base | Profile card text x456 directly above energy card text x460: visible 4 px step | 4 px | NutritionTargetsScreen.js:1029 (`radius="md" padding="md"`) | A | padding lg, radius default |
| 38 | Nutrition targets | base | "Adjust" is a bare icon+text action | 1 | NutritionTargetsScreen.js | C | NavRow or compact outline |
| 39 | Meal builder | base | "Show weights" chips wrap: "Mixed" alone on a second row | 3 chips, 2 rows | MealPlanScreen.js:1376 | A | Segmented control full width, or label above chips |
| 40 | Meal builder | base | "Dietary needs" big outline button + tip + bare "Got it" | 1 | MealPlanScreen.js:1438 | B | NavRow "Dietary needs" with a caption |
| 41 | Meal builder | base | Panels inset 12; page 3298 px | x36 | MealPlanScreen.js:1306,1443,1477,1635 | B | padding lg |
| 42 | Food search | all | Tabs Recent/Suggested/Favourites/Often/More left-packed; every other underline tab row is evenly spaced | 5 tabs, unequal | FoodSearchScreen.js | B | Same tab component as Body metrics/Community |
| 43 | Food search vs Add food / Recipe / Scan / Saved meals / Recipes | base | Two modal header styles: left 24 px title + X (Food search) vs centred 17 px title + X + hairline (6 screens) | title y35 vs y49.5, 24 vs 17 px | components/ModalHeader.js; FoodSearchScreen.js | A | One modal header |
| 44 | Recipe builder | base | "Save" bare grey text alone on a row under the header | own row | RecipeBuilderScreen.js:420 | A | Header action at the X position, or footer primary |
| 45 | Add custom food | base | "Per 100 g" tab immediately repeated as a "Per 100 g" heading; intro sits 18 px under the header hairline | 1 | AddCustomFoodScreen.js | C | Drop the heading |
| 46 | Saved meals / Recipes vs Avoided / Injuries / Community | empty | Five empty-state forms: 24 px headline + primary; 15 px semibold + grey; + outline; grey line only; 11 px centred | 5 forms | EmptyState.js not used consistently | A | Use components/EmptyState.js everywhere |
| 47 | Workout history / Plan library | base | Search is a bare underline field; Settings, Lifts, Find people, Search use a boxed 48 px field | 2 search styles | WorkoutHistoryScreen.js:764, PlanLibraryScreen.js:507 | A | One search field |
| 48 | Plan library | base | Collections hairline runs from the screen edge x0 to 388 | starts at 0 not 24 | PlanLibraryScreen.js:508-514 (`hairline` on the row) | A | Inset the hairline to the gutter |
| 49 | Plan library | base | Tags are plain grey words ("Featured Beginner Full gym"); list bare rows; 4439 px page | | PlanLibraryScreen.js | B | Chips or a single caption; panel list |
| 50 | Workout history / All records / Body metrics history / Block review / Exercise detail history | base | Long lists drawn as bare hairline rows beside filled panels on the same screen | 80 frames flagged | various | B | NavGroup panels for lists |
| 51 | Progress photos | with-scans | Share button ends at x366, 22 px short of the 388 gutter Compare and every block use | 22 px | ProgressPhotosScreen.js:1482 | A | ButtonPair (equal flex) |
| 52 | Progress photos | with-scans | Two stacked underline tab bars (All/Front/Back/Side then Newest/Oldest) of different widths | 2 bars | ProgressPhotosScreen.js | B | One filter row + sort in a menu |
| 53 | Progress photos | both | Bare icon-text actions "Show weight and confidence", "About photo readings", "Any dates" | 3 | ProgressPhotosScreen.js:1841-1943 (TouchableOpacity) | B | NavRows in a panel |
| 54 | Lifts | base | Filter row mixes 48 px amber chips with a bare "Est. max v" text dropdown | 2 control styles | LiftProgressScreen.js | B | Chip for the metric too |
| 55 | Lifts | base | "+32% since first log" in light blue (#AAD2F0, `success`) — the only blue text in the product | | theme.js:581 | C | Use text-muted or amber |
| 56 | Consistency | base | Four section-label styles on one page (grey 15, white semibold 14 + ⓘ, grey, white 17 orphan sentence) | 4 | ConsistencyScreen.js | A | SectionHeader for all |
| 57 | Consistency / Recovery / Volume / Routine | base | Panel radii 12 and 16 mixed (Card default radius 'lg'=16 vs panel 12) | [12,16] in 17 frames | src/components/Card.js:39 | B | Card default radius 12 to match panel |
| 58 | Recovery / Volume | base | Body map in a bordered r16 outline panel among filled r12 panels; Recovery colours it salmon, Volume bright green/blue/purple | 2 palettes, off-palette | components/BodyDiagramHeatmap.js | B | Filled panel; one amber/charcoal ramp |
| 59 | Recovery | base | Underlined "How this is worked out" link (only underlined link in app); "Show details" bare bold action | 2 | RecoveryScreen.js / RecoveryLearningCard.js | B | Kit link face |
| 60 | Recovery | base | Fatigue bars sit right of centre in their card | ~50 px off | components/FatigueTrendCard.js | C | Centre or left-align the chart |
| 61 | Year of lifts | all | Story card fills only the top 395 px of a 915 px screen | 520 px empty | YearOfLiftsScreen.js | B | Card flex:1 or vertically centre |
| 62 | Workout summary | base | Adjacent cards "Strongest workout" and "Fifty sessions" start text at different x | x484 vs x494 (icons 467 vs 470) | WorkoutSummaryScreen.js | A | Same icon size + gap in both |
| 63 | Workout summary | base | "Share milestone" bare bold text in card; "Not now / Don't ask again" bare text under "Add a photo"; "Repeat this workout" bare icon link at the end | 4 bare actions | WorkoutSummaryScreen.js | A | Compact outline buttons / ButtonPair |
| 64 | Workout summary vs history | history | "Your sets" header has chevron and a 38 px gap before sets in history, no chevron and 4 px in the fresh summary | 2 designs | WorkoutSummaryScreen.js | B | One sets list |
| 65 | Workout summary | both | Status "Holds your size, some growth" wraps; dot centred on two lines; green dot off-palette; 12-row list makes the page 3532 px | | WorkoutSummaryScreen.js | B | Collapse the muscle list to 3 + "All muscles" |
| 66 | Workout summary | history | Header "Options" is bare text top right; Routine detail "Reorder", Block review "Play story >" also bare header text | 3 screens | WorkoutSummaryScreen.js, RoutineDetailScreen.js, BlockReflectionScreen.js | C | components/HeaderAction.js for all |
| 67 | Workout exercise detail | all | Back row and title 4 px higher than every other stack screen | title y72 vs y76 | WorkoutExerciseDetailScreen.js | B | Use BackHeader/Page like the rest |
| 68 | Workout exercise detail | empty-records | Stat tiles in a row have unequal heights | 54 vs 72 px | WorkoutExerciseDetailScreen.js | A | alignItems stretch / equal min height |
| 69 | Workout exercise detail | records, history | Three selector styles on one screen: underline tabs, full-width Lifetime/3 months toggle, Estimated 1RM/Heaviest/Volume chips | 3 | WorkoutExerciseDetailScreen.js | B | Chips for both sub-selectors |
| 70 | Share | base | Three selector styles: filled segmented (Session/New PR, Dark/Light), icon segmented (Background), amber chips (Format) | 3 | ShareCardScreen.js | B | One segmented component |
| 71 | Injuries add | base | Footer Continue spans x16-396; content gutter is 24 | 8 px each side | HowYouTrainAddScreen.js:963 (`footer: { padding: spacing.lg }`) | A | paddingHorizontal spacing.xl |
| 72 | Injuries add | base | Header has both Back and Cancel | 2 exits | HowYouTrainAddScreen.js | C | One |
| 73 | Routine detail | base | Muscle chips 25 px r6 — the only chip that size; exercise card radius joins 0 | | RoutineDetailScreen.js | B | Chip component |
| 74 | Routine detail / Build workout / Today | base | Three different "start" icons: circled play, play-skip, triangle play | 3 | RoutineDetailScreen.js, BuildWorkoutScreen.js | C | One icon |
| 75 | Plan update / Manual builder | base | Field affordances mixed: chevron-down (dropdowns) beside chevron-right (Training style, Focus) in one form; numeric choices as underline tabs | | PlanUpdateScreen.js | C | Chevron-down for all pickers; chips for numbers |
| 76 | Avoided movements | base | Intro text row with a stray chevron at far right; "Add a movement" outline auto-width where Manage records uses full width | | AvoidedMovementsScreen.js | B | Full-width outline; NavRow for the link |
| 77 | Build workout | base | Quick full-body row is bare icon/text/chevron, no panel | | BuildWorkoutScreen.js | C | NavGroup |
| 78 | Session edit | base | "Add a set" / "Remove exercise" bare centred text actions | 2 | SessionEditScreen.js | B | Compact outline |
| 79 | Join Community / Edit profile | base | 60-80 px empty gaps between sections | gaps up to 80 | CommunityJoinScreen.js, CommunityEditProfileScreen.js | A | 24-32 |
| 80 | Join Community / Edit profile | base | 6th avatar alone on a second row; chip rows leave one chip alone ("Returning to training") | | components/ProfileAvatarPicker.js | B | 3x2 avatar grid |
| 81 | Join Community | base | "Use my location" 36 px outline above a 44 px dim search field; bare "Not now"; tinted green/blue/yellow/red avatar icons | | CommunityJoinScreen.js | B | Matching 48 px controls; neutral icons |
| 82 | Group chat | base | Composer at the top under the empty text; input uses a 16 gutter and is 50 px beside a 36 px "Send" | 50 vs 36 px | CommunityGroupChatScreen.js:317 | A | Composer docked at the foot, same height send |
| 83 | Post to Community | base | Preview card has no inner padding: avatar flush to the panel's left edge | inset 0 | components/community/PostCard.js | A | padding lg |
| 84 | Group | base | "Join" is a 53x36 primary pill — the only primary that is not full width 52 | | CommunityGroupScreen.js | B | Full-width primary |
| 85 | Board / Dimension | base | Two different screens both titled "Ironworks Gym, Leeds" | | CommunityBoardScreen.js, CommunityDimensionScreen.js | C | Distinct titles |
| 86 | Community privacy | base | 70 px gap after "What is shared" | | CommunityPrivacyScreen.js | B | 24 |
| 87 | Community hub | all | No tab highlighted in the tab bar | | VolyumeTabBar | C | Highlight the tab that opened it (Today) |
| 88 | Community hub | People | "Set your gym" uses a calendar icon | | CommunityHubScreen.js | C | Location icon |
| 89 | Text fields app-wide | | Two field styles: transparent outlined (Gym add, New group, Join, Edit profile, Password, Compose) vs filled grey (Session edit, Manual builder, Profile, Plan update) | 2 | components/TextField? per screen | A | One field style |
| 90 | Profile (Settings) | base | Male/Female separated buttons (8 px gap) directly above ft+in/cm joined segmented (2 px gap) | 2 styles adjacent | SettingsProfileScreen.js:54 | A | Same segmented component |
| 91 | Profile (Settings) | base | Units outside fields ("ft", "in") vs inside on Add custom food | | SettingsProfileScreen.js | C | Inside |
| 92 | Reminders | base | Intro and body paragraphs at x32, 8 px in from the gutter with no panel | x32 vs 24/40 | NotificationSettingsScreen.js:1060,1063,1064 (`paddingHorizontal: spacing.sm`) | A | Remove the extra padding |
| 93 | Reminders | base | Day chips 4-up then 3-up with different widths | 76 vs 104 px | NotificationSettingsScreen.js | B | 7 equal chips or a single row of letters |
| 94 | Snapshots | base | Footnote at x40 with no panel | x40 | SnapshotsScreen.js | B | Gutter 24 |
| 95 | Help and FAQ vs How your coach decides | base | Same accordion: bare hairline rows on FAQ, inside a filled panel on Methodology | 2 | SettingsFaqScreen.js, MethodologyScreen.js | B | Panel on both |
| 96 | Sign-in methods | base | Rows "Tap to add." have no chevron or button | | SettingsSignInMethodsScreen.js | B | NavRow with chevron |
| 97 | Settings workout | base | Session length as 5 square tiles (a fourth selector style); bare "− 20 kg +" steppers | | SettingsWorkoutScreen.js | C | Chips; kit stepper |
| 98 | Display / Units | base | Joined segmented r6 inside r12 panels beside r10 kit buttons | radii 6/10/12 | SettingsDisplayScreen.js, SettingsUnitsScreen.js | C | Segmented r10 |
| 99 | Debug log | base | Pill chips/buttons r16 36 px (Share, Sync diag, Clear) | | DebugLogScreen.js:102-135 (TouchableOpacity) | C | Kit compact buttons |
| 100 | Wellbeing check | base | Yes/No pills r16 44 px in outlined r16 cards: only r16 buttons outside Debug log | | WellbeingCheckScreen.js:140,150 (TouchableOpacity) | B | Kit outline buttons; filled panels |
| 101 | Welcome | base | Everything in the top 400 px, bottom 500 px empty | | WelcomeScreen.js | B | Centre the block or dock the CTA at the foot |
| 102 | Welcome | signup | Apple 48 / Google 50 / Email 52 px buttons, gaps 8 then 28 | 3 heights | components/auth/OAuthButtons.js:110-122 | A | One height (52) and one gap |
| 103 | Article 9 consent / Pro onboarding / Start choice | base | Three header styles: bare chevron (no "Back"), chevron + logo, logo only; none matches "< Back" + 24 px title | | Article9ConsentScreen.js, ProOnboardingScreen.js, StartChoiceScreen.js | B | One onboarding header |
| 104 | Pro onboarding | base | Training-style tiles: text inset 8, right column 6 px short of the panel's inner edge; 50 px gaps between fields | | ProOnboardingScreen.js | B | Grid full width, inset 12 |
| 105 | Goal setup | base | 48 px gaps above two sections, 16-24 elsewhere | [4,12,48,20,24,16] | ProGoalSetupScreen.js | B | 24 |
| 106 | Goal change summary / Nutrition basics / Injuries / Settings subpages | base | Grey 14 px section labels on content screens that otherwise use 17 px headings | | various | B | SectionHeader |
| 107 | Challenge join vs Challenge | base | Same challenge title 24 px on one, 17 px on the other; 20 px headings inside panels | | ChallengeJoinScreen.js, ChallengeScreen.js | C | One title style |
| 108 | Touch targets | 47 frames | Compact outline buttons 36 px (Log food, Check in, Repeat, Scan, Saved meals, Log weight, Send, Use my location, muscle chips 25) | 36 px boxes | components/Button.js (compact size) | B | hitSlop to 44 or 44 px compact |
| 109 | Clip camera | base | "Guides On" / "Cues Sound and light" read as unlabelled text toggles | | ClipCameraScreen.js | C | Icon toggles with state |
| 110 | Training considerations | base | Search placeholder clipped mid-word ("wheelc") | text 362 > box 330 | TrainingConsiderationsScreen.js | B | Shorter placeholder |
| 111 | Privacy policy | 360 | support@volyume.app broken across lines | | PrivacyPolicyBody.js | C | Non-breaking or own line |

Counts: A = 37, B = 51, C = 23 (111 defects).

## Ten worst (what the owner will see first)

1. #1 Train Recent sessions chevron 92 px out of line (NavRow with action).
2. #2/#3 Community is a different product (no panels) and repeats Messages/Notifications on every segment.
3. #4/#5/#6 Programme header and workout list repeated across Train, Plan and Training blocks, with two designs.
4. #7 Two different exercise detail screens.
5. #22 Two section-heading systems (Settings 14 px grey vs tabs 17-18 px white).
6. #8/#15/#25/#29/#37 cards with a 12 px inset beside 16 px cards on Today, Nutrition, Coach, Check-in, Targets (Card padding="md").
7. #43/#44 Two modal header styles in Nutrition; Recipe builder's orphan "Save".
8. #47/#89/#90 Two search fields, two text-field styles, two segmented styles on one Settings screen.
9. #51/#71/#82 Buttons that miss the gutter: Photos Share, Injuries Continue, Group chat composer.
10. #62/#63 Workout summary: misaligned adjacent cards and four bare text actions.

## Fix batches

### 1. Shared components (do first: each clears many rows)

| Fix | Clears |
|---|---|
| `Card` (src/components/Card.js): retire `padding="md"` for full-width cards (32 uses, list in card_md.txt) and make the default radius 12 to match the panel | #8 (TodayLine has the same 12 inset, fix there too), 15, 25, 27, 29, 34, 35, 36, 37, 41, 57, 83 and the 30 mixed-inset frames |
| `NavRow` (src/components/NavRow.js:87): no chevron inside the body when the row has a button action | #1 |
| `SectionHeader`: one heading style for every section; delete hand-set grey 14 px labels | #22, 56, 106, 107 |
| One `SearchField`, one `TextField` (filled or outline, choose one), one `Segmented`, one `ChipRow` that does not leave orphans | #42, 47, 54, 69, 70, 89, 90, 93, 97, 98 |
| `ModalHeader`: one layout (left title + X, matching stack titles) with a header action slot | #43, 44, 66 |
| `EmptyState`: one form (15 px title, grey line, optional single action) | #46 and Community empty screens |
| `Button` compact: 44 px box (or hitSlop); one radius 10, retire r16 pills; `ButtonPair` for side-by-side pairs | #11, 28, 51, 99, 100, 102, 108 |
| `NavGroup` for every list currently drawn as bare hairline rows | #2, 49, 50, 77, 95, 96 |
| One dismissible prompt card (title, line, compact action, x) | #12, 17, 29, 40, 63 |
| `BodyDiagramHeatmap`: filled panel, one palette ramp | #58 |

### 2. Today
#8 (TodayLine.js:98-99), #9 weight sheet unit and width (TodayStrip.js), #10 empty Coaching section, #11 trailing button widths, #12 prompt pattern, #13 week block shared with Progress.

### 3. Train (incl. routines, plan, logger-adjacent screens)
#1, #4, #5, #6, #7, #62-#66 Workout summary, #67-#69 Workout exercise detail, #70 Share, #71-#72 Injuries add, #73-#74 Routine detail, #75 Plan update, #76 Avoided, #77 Build workout, #78 Session edit, #47-#50 history/library lists and search, #109, #110.

### 4. Nutrition
#14 Day tools orphan, #15 nudge card inset, #16 headless card, #17 water "Got it", #18 Add column, #19 360 orphan word, #39-#41 Meal builder, #42 Food search tabs, #43-#45 modal headers and Recipe "Save", #46 empty states, #37-#38 Targets.

### 5. Progress
#20 hairline separators, #21 left-aligned compact buttons, #51-#53 Photos, #54-#55 Lifts, #56-#57 Consistency, #58-#60 Recovery/Volume, #61 Year of lifts, #50 Body metrics history.

### 6. Coach
#23 duplicate Community/Profile, #24 day0 primary, #25-#27, #29-#36 check-in/review/story/history insets and actions, #105 goal setup gaps, #106 grey labels, #100 Wellbeing buttons.

### 7. Community
#2, #3, #79-#88, #107, plus the empty-state batch (#46). This is the largest single "not one product" area.

### 8. Settings / account
#22, #90-#99, #96, #95.

### 9. Onboarding / auth
#101-#104, #111.

## Source: hand-rolled controls and legacy tokens (where "not the same style as elsewhere" comes from)

Raw `<TouchableOpacity>` in registered screens (file: lines):
- src/screens/HomeScreen.js: 2355, 2652, 2702, 2908, 2928, 2995, 3009 (7)
- src/screens/ProgressPhotosScreen.js: 1841, 1858, 1905, 1919, 1943 (5)
- src/screens/ProSetupCompleteScreen.js: 306, 480, 555, 611 (4)
- src/screens/DebugLogScreen.js: 102, 127, 131, 135 (4)
- src/screens/CreditsScreen.js: 61, 77, 93 (3)
- src/screens/WellbeingCheckScreen.js: 140, 150 (2)
- src/screens/BodyMetricsScreen.js: 1129, 1236 (2)

Components with raw TouchableOpacity and their own button styles (count TO / button style blocks): ExercisePickerModal 10/9, ProgressPhotoCompare 6/0, HomeChangeWorkoutSheet 6/0, ProGate 5/5, community/PostCard 4/0, ProfileAvatarPicker 4/2, community/CommentRow 3/0, auth/OAuthButtons 2/11, TodayStrip 2/4, SessionIntentSheet 2/0, ProgressScanCompare 2/0, ProgressPhotoViewer 2/1, PhotoDetailsSheet 2/1, PhotoDateRangeSheet 2/1, Dropdown 2/0, BeforeAfterShareSheet 2/1, AppAlert 2/0, food/FoodLineReviewSheet 2/2, community/MessageBubble 2/0, and 20 more with one each (full list: legacy_grep.txt).

Legacy `colors.` / `spacing.` references per screen (top): ProSetupComplete 105/51, HomeScreen 95/45, ProgressPhotos 80/43, ShareCard 61/63, RoutineDetail 58/60, ManualBuilder 51/59, Import 49/26, DebugLog 47/19, HowYouTrainAdd 37/31, SettingsDisplay 36/5, Article9Consent 34/22, YearOfLifts 34/20, SettingsWorkout 33/0, PlanDetail 27/33, WellbeingCheck 26/8, HowYouTrain 26/35, BuildWorkout 25/22, Credits 24/10, PlanLibrary 20/24, ProOnboarding 18/83 (legacy_tokens.txt). These line up with the screens that drift most in the table (Photos, Routine, Share, Wellbeing, Debug log, onboarding).

`Card padding="md"` (12 px inset) call sites: 32, listed with lines in card_md.txt (WeeklyCheckIn 7, CoachReview 6, MealPlan 4, Diary 2, PrivacyReceipt 2, and one each in WeeklyStory, CoachHeldHistory, CommunityHub, PlanLibrary, NutritionTargets, SavedMealItemRow, PresenceBand, CoachOutputCards, ClipsSheet, EngineLog, CoachingSetupCard).

## What this method could not see

- Motion, gestures and swipes (e.g. the owner's swipe-between-exercises complaint), pressed states, keyboard behaviour, scroll position, sheets mid-drag.
- Real device fonts, safe areas, status bar and Android navigation bar; the harness lays out with Chromium, not Yoga, so 1 px differences can be converter rounding.
- Server-backed states (Community content, profiles, posts, groups), camera screens, native share previews and Skia charts.
- ActiveWorkoutScreen (excluded on instruction) and the journey-strip state that depends on it.
- Touch targets are inferred from boxes that look like controls; invisible hitSlop is not visible in the render, so #108 may be partly covered in code.
- Large text (2.0x) was not rendered in this pass.
