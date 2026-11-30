# LOC-742 stage 2, piece 5: trace of the 447 carried findings

Task [LOC-765](/LOC/issues/LOC-765). Input: the fixes register in this folder ([volyume-fixes-register.md](volyume-fixes-register.md), stage 1 piece 4). Docs only, no code or render changed. Labels: **observed** means I read the line or the diff; where I could not confirm, the row says so.

## 1. Result

| Status | Rows |
|---|---|
| verified already fixed on main (file:line cited) | 11 |
| needs production build | 436 (385 with no fix anywhere, 51 with a fix or part of one on an unmerged branch) |
| fixed in samples | 0 for now: pieces 2a and 2b fill this column in later |
| **Total carried (mark b)** | **447** |

The 10 rows marked (a) or (c) in the register are outside the 447 and are not traced (F-095, F-124, F-131, F-134, F-263, F-267, F-293, F-343 solved by the approved screens; F-305, F-338 dropped).

Extra column **Sample** (y or n): y means the problem is a visible screen matter that a preview sample of the approved design could show corrected, so pieces 2a and 2b can mark it "fixed in samples"; n means engineering, tests, data, safety logic, process or a founder decision, which no sample can show. Counts: 259 y, 188 n.

## 2. How this was checked, and its limits

- **Main** is `a0ddcde28`; the `src/` of this task branch is identical to it (`git diff a0ddcde28 HEAD -- src` is empty). All main file:line citations are from that tree.
- **The unmerged branch** is `LOC-407-volyume-build-combine-group-1-pieces-1-to-5-on-one-branch-tested-together`, head `b85940495`; it is not an ancestor of `origin/main` and no remote branch contains it. Its fixes are classed **needs production build**: nothing on it reaches users until it is merged and built. For the 51 rows I read the commit diffs (`7df1225b0`, `60e99d6a4`, `75e03cedd`, `ef2f99dc8`, `ef56c6e17`, `b85940495`, `29f0dad8a`, `1f2f1814a`, `049b1a848`) and the branch files named in section 3.
- **The 396 other rows** were checked by four read-only Sonnet passes, one per quarter of the register, each reading the file the row names. I spot-checked every verified-fixed row against the code, and corrected two citations (F-361 path, F-455 scope). The rows marked "could not confirm from code" or "not present" are design proposals or wording items where the passes found no matching element; they stay needs production build. I did not re-read every needs-production-build row myself.
- **Approved direction beats the branch.** Wherever the branch fix differs from the approved design (for example solid amber main button against the approved ink button with an amber icon), the approved images win and the production build restyles it.
- **Not checked:** anything that needs a phone, a render, a cloud setting or a founder decision; those rows say so.

## 3. The 51 rows with a fix on an unmerged branch

Status for every row here is **needs production build**. Branch result: FIXED = the cited code on the branch removes the problem; PARTLY = part of it; NOT = the branch does not fix it (the register's note was a possible link only); PROCESS = no code can show it, it is a device, render, CI or founder step.

Branch result counts: FIXED 13, PARTLY 18, NOT 10, PROCESS 10.

| F | Branch result | Sample | Evidence (main versus branch b85940495) |
|---|---|---|---|
| F-002 | PARTLY | n | Branch: package.json unchanged against baseline 942a44e0d (no new package); src/lib/sync/signOutGuard.js unchanged; media saved to a chosen folder by src/lib/deviceOnlyMediaBackup.js:2-14. Not shown: dialog fit at maximum text size, any phone run. |
| F-003 | PARTLY | n | Branch: one helper src/lib/deviceOnlyMedia.js:195 feeds sign-out (src/hooks/useAccountActions.js:127), delete account (:233) and withdraw consent (:525), with Back up first (:20). Main has none (useAccountActions.js:78). Not changed: delete and withdraw still being two rows doing the same wipe. |
| F-017 | PARTLY | y | Branch: numeral roles numLg/numSm and unit role (src/styles/theme.js:737-756) and src/components/SetLockup.js. No set-state language or other signature primitive added; the approved design supplies the rest. |
| F-018 | FIXED | n | Branch 7df1225b0: src/screens/ProOnboardingScreen.js uses motion.state and motion.exit; guard src/styles/__tests__/motionTokens.guard.test.js:48 pins that motion.fast is undefined. Main still has motion.fast at ProOnboardingScreen.js:425-426. |
| F-019 | PROCESS | n | Nothing to verify in code: the phone checks (bright light, fade feel, TalkBack, hand-off) and the calm and SCOFF trace are not recorded as run. Needs the device pass on the production build. |
| F-029 | NOT | y | Branch changes only src/screens/__tests__/StartChoiceScreen.test.js (5 insertions, 1 deletion) against baseline; src/screens/StartChoiceScreen.js is unchanged, so the selected-state complaint stands. |
| F-055 | FIXED | n | Main: src/hooks/useAccountActions.js:78 says 'Your data is safe in the cloud'. Branch: the dialog is built from counts (useAccountActions.js:125-140, src/lib/deviceOnlyMedia.js:195-203); the safe-in-cloud line stays only when nothing is kept on the phone only; Clear workout history names videos (src/screens/SettingsDataScreen.js:18). |
| F-056 | NOT | n | Branch only makes the warning truthful and adds a backup to a chosen folder (src/lib/deviceOnlyMediaBackup.js); no sync of photos, scans or clips was added. |
| F-073 | FIXED | y | Main: src/screens/WeeklyCheckInScreen.js:131 prints label plus value. Branch: src/lib/checkInChipText.js:11-18 prints the word alone for yes/no/untracked and gives matching screen reader text, used at WeeklyCheckInScreen.js:132; test checkInChipText.test.js. |
| F-089 | FIXED | n | Branch 7df1225b0: src/lib/startWithPlan.js returns reason 'profile_incomplete' for a missing goal, and HomeScreen.js and PlansScreen.js send the person to openCoachingSetup. Main returns 'dry_run_failed' (startWithPlan.js:28). |
| F-090 | FIXED | y | Main: src/screens/HomeScreen.js:210 draws the sub-line at half strength. Branch: title, sub-line and icon use onSuccess at full strength (src/styles/theme.js:85-88 and the HomeScreen.js continue styles); contrast pinned in src/styles/__tests__/continueCardContrast.test.js. |
| F-164 | FIXED | y | Main: ProOnboardingScreen.js:2823 sets placeholderTextColor to textDisabled. Branch: that line is removed and src/components/TextField.js:117 defaults to textMuted. One other textDisabled use remains at ProOnboardingScreen.js:4191 (a different style, not checked). |
| F-165 | NOT | n | Branch leaves the engine strings as they were: src/lib/weeklyCoach.js:1121-1122 and :1169 still build `${n}%/wk` and `${n}${u}/wk` by hand, outside src/lib/format.js. |
| F-166 | NOT | n | Branch changes only a comment; missingCoachingFields (src/lib/coachingSetup.js:27) and planAutoGen.buildPlanInputs are not aligned for a non-string goal. The row says it is believed unreachable. |
| F-191 | NOT | y | fontScaleCaps.numeral is still 1.15 on the branch (src/styles/theme.js:891, same as main :817); the numerals build changed the format, not the cap. |
| F-207 | PARTLY | n | Branch: one formatter set in src/lib/format.js (kg, joinDot, DOT_JOIN, formatEnergy) applied to 24 screen files in 75e03cedd (e.g. YearOfLiftsScreen.js, WorkoutSummaryScreen.js). Not covered: src/lib/weeklyStory.js:71 and weeklyCoach.js strings still hand built. |
| F-216 | NOT | y | The 36 dp chips and 44 dp dismiss were in a first draft; the branch changes src/components/Chip.js by comment only. Main Chip.js:122 has minHeight 48 on Android but 44 elsewhere, so the 48 dp rule still needs holding in the new build. |
| F-220 | PARTLY | n | Branch swaps the ' - trend' hyphen for DOT_JOIN (WeeklyCheckInScreen.js, commit 75e03cedd). Main WeeklyCheckInScreen.js:1227 has the hyphen. The 7-day count versus Monday to Sunday week and the differing trend value are not changed. |
| F-246 | PARTLY | y | Branch: shared Button primary is a solid amber fill (src/components/Button.js, commit 60e99d6a4; main :69 is a raised grey surface). Today still builds local blocks primaryBtn and startBtnSplit (HomeScreen.js:2578-2583, :3217). Approved design draws the main button in ink with an amber icon, not solid amber, so the colour must follow the approved images. |
| F-247 | PARTLY | n | Branch adds src/screens/__tests__/CoachOutputScreen.doneVariant.test.js (absent on main). Behaviour under calm mode and an open ED flag is not traced in the row; trailing whitespace not checked. |
| F-248 | PROCESS | n | Branch adds the render counter scripts/paper-render/solidCount.js; the logger footer was not rendered, so one solid control in the footer is unverified. Needs a render of the logger footer. |
| F-249 | PARTLY | y | Branch: src/components/SetLockup.js:4-18 gives a tabular SemiBold figure with a smaller unit; used in WorkoutSummaryScreen and ExerciseDetailScreen. DiaryScreen.js, the leaderboard and Coach YOU column are not changed in 75e03cedd. |
| F-250 | FIXED | y | Branch: unit drawn smaller than the figure via unitFontSize (src/styles/theme.js:851) in SetLockup.js, used on the summary and exercise history. Not render-verified on a phone. |
| F-251 | FIXED | n | Main: src/__tests__/screen-mount.test.js is 3694 lines. Branch (29f0dad8a): split into 26 screen-mount.*.test.js files and the heavy screens loaded outside the timed test. Full-suite green runs on Node 22 are not recorded (see F-253). |
| F-252 | PARTLY | n | Branch 1f2f1814a and 049b1a848 bound the seven heavy mount tests by processor time; the row records two fuzz tests still failing their 15 second wall budget at load 27 to 34. |
| F-253 | PROCESS | n | Needs three consecutive green full runs on CI's Node 22; the branch is not on origin (git branch -r --contains b85940495 is empty) so CI has never run it. |
| F-287 | PARTLY | y | Branch: src/screens/FoodInsightsScreen.js switches toEnergy to formatEnergy (main :550). The selected chip white outline is not changed. |
| F-304 | NOT | n | Concerned a first draft that was never merged; no code on main or on the branch contains it. Carry as a constraint on the new Today build: weight figures follow the full safety tier, not a narrower one. |
| F-306 | FIXED | n | Branch: src/styles/theme.js:85-88 now names continueCardContrast.test.js, which exists on the branch (src/styles/__tests__/continueCardContrast.test.js). |
| F-317 | PARTLY | y | Branch: Button primary is a solid amber fill, emphatic and outline variants removed (src/components/Button.js, 60e99d6a4); main Button.js:69 primary is surface2 grey. The approved colour is ink with an amber icon, so the production build must restyle it. |
| F-318 | PROCESS | y | Not rendered at 360 dp or text scale 1.3 and 2.0 for the branch Button change; renders of the new design cover this for the samples, the production build still needs its own. |
| F-326 | FIXED | y | Branch: one lockup, src/components/SetLockup.js, with numLg and numSm roles (src/styles/theme.js:737-756). Not phone-verified. |
| F-327 | NOT | y | Branch adds only the numeral roles (theme.js:737-756); the 11 and 13 px dominance and missing headline tier are unchanged. |
| F-328 | FIXED | n | Branch: header of src/components/__tests__/SetLockup.test.js:5 now says thin breaking spaces (U+2009), matching the code. |
| F-329 | PROCESS | n | Light theme, calm mode, SCOFF, ED-flag and failed-read renders of the numeral change were not made; needs renders on the production build. |
| F-330 | PROCESS | n | Suspected render-tool artefact, unconfirmed on a phone. Branch SetLockup.js:50 sets the figure colour to textSecondary; needs a phone check. |
| F-354 | PARTLY | n | Branch guards only the check-in chips (src/lib/__tests__/checkInChipText.test.js, src/__tests__/placeholderAndCommentFacts.guard.test.js). No general test fails the build when an internal name reaches a screen. |
| F-362 | PARTLY | y | Branch: src/screens/ExerciseDetailScreen.js adds a stacked layout (prInfoStacked, flexDirection column). The records-row icon, set and date overlap at 360 dp and 2.0 text is not shown as fixed. |
| F-363 | PROCESS | n | States the preview tool cannot draw were checked by calculation only; need a phone and integrated-tree check on the production build. |
| F-364 | FIXED | n | Branch 7df1225b0 rewrites the contradicting comments in src/components/Chip.js and src/lib/haptics.js. Main haptics.js:13 and Chip.js:37 still carry the old text. |
| F-370 | PARTLY | n | Branch src/components/Button.js:209-216: only primary ticks unless a caller passes tick. Whether each demoted caller passes tick is not traced; CoachOutputScreen.js:3429 does. |
| F-371 | PROCESS | n | Calm, SCOFF, ED-flag and failed-read states and 48 dp targets were not re-measured for the Button change; needs the checks on the production build. |
| F-376 | PARTLY | n | Branch changes only src/screens/__tests__/PlansScreen.d231Train.test.js (about 18 lines); HomeScreen.d231Today and the other suites that load heavy screens in a timed test are untouched. |
| F-378 | PARTLY | n | Branch splits the mount tests but the pattern remains: expect(tree).not.toBeNull() at src/__tests__/screen-mount.corruptedDb.test.js:46 passes on a blank render. |
| F-390 | PROCESS | n | b85940495 is not an ancestor of origin/main and git branch -r --contains b85940495 is empty; the group 1 fixes reach users only when the branch is merged and built. |
| F-423 | PARTLY | y | Branch fixes the one solid action (Button.js, 60e99d6a4) only. Warning yellow doubling as personal record, offers above the workout, buried strength charts and the number formats are not all addressed. |
| F-425 | FIXED | n | Branch: eslint.config.js:424-432 extends hyphenJoinRules to src/lib, hooks, navigation, widgets, store, styles and App.js. Main eslint.config.js:191 covers screens and components only. |
| F-426 | NOT | y | Branch does not touch src/lib/weeklyStory.js: line 71 still prints ${avgKcal} unformatted (main :67), so '1625 kcal' stands; unit space, subtitle, quote and caps overlines also unchanged. |
| F-449 | PARTLY | y | Branch fixes only the colour part: Button primary is the single solid style (Button.js, 60e99d6a4). Screens that show several main actions were not re-audited. |
| F-452 | NOT | y | Branch routes the quick-start person to coaching set-up (HomeScreen.js and PlansScreen.js, 7df1225b0) but adds no line saying why. |
| F-457 | PROCESS | n | Confirmed in the diff: src/screens/ProUpgradeScreen.js three outline to secondary and joinDot, src/screens/SubscriptionScreen.js DOT_JOIN; both screens are dormant (RootNavigator.js:202-204). Needs the founder's explicit proceed or a revert before the branch merges. |

## 4. The other 396 carried rows

### OS: Onboarding, account, settings, privacy and safety (48 rows)

| F | Status | Sample | Evidence |
|---|---|---|---|
| F-001 | needs production build | n | Calm only cancels win-back and return nudges: scheduler.js:1080, 1463. Weigh-in and meal reminders have no calm read. Copy at SettingsCoachingScreen.js:147. |
| F-004 | needs production build | n | Fallback and pending-credential retry remain by design: useAccountActions.js:208-214, 280. Only an alert at :318 says it needs attention; could not confirm complete. |
| F-005 | needs production build | n | Export still workout CSV only, labelled 'Export workout log (CSV)' at SettingsDataScreen.js:528; backup excludes photo files (:358). No single export. |
| F-006 | needs production build | n | Still opt-out: switch value is !privacy?.analyticsOptOut at SettingsPrivacyScreen.js:133; stored device-only in privacyPrefs.js:5. Founder decision open. |
| F-007 | needs production build | n | Engineering constraint on history edit; could not confirm from code that edit re-runs record detection and pushes idempotently. Not verified. |
| F-008 | needs production build | y | Greys still near-identical: theme.js:122 textSecondary #9E9E9E vs :123 textMuted #9C9C9C. |
| F-009 | needs production build | n | Two style layers remain: buildLiveStyles in 164 files; HomeScreen.js:198 frozen styles, :3149 StyleSheet.create. |
| F-010 | needs production build | y | Local card blocks remain: continueCard at HomeScreen.js:207, 3162; postCard/heroCard keys in Community and Workout summary screens. |
| F-011 | needs production build | n | Near-duplicates remain: Sparkline.js, SvgBarSparkline.js, GradientCard.js, PressableCard.js, NavRow.js, OptionCard.js and community/SwitchRow.js all still exist. |
| F-012 | needs production build | y | Shared TextField well still 44: TextField.js:44 (WELL_HEIGHT = 44), below the 48 floor. |
| F-013 | needs production build | n | Token hygiene and guard item, not done; no guard found. Off-token literals still present (e.g. theme.js:132 hex gold). Process item. |
| F-014 | needs production build | n | Spacing scale unchanged: theme.js:421-432 still has xs2 6 and md 12. Theme re-cut decision not made. |
| F-015 | needs production build | n | Tokens still defined: theme.js:132-134 gold/silver/bronze, :161-162 celebration colours; __tests__/rewardProps.guard.test.js does not exist. |
| F-016 | needs production build | y | Theme re-cut not done: dark charcoal palette still at theme.js:122-123; no #191b1e ink step found. Needs founder visual approval. |
| F-020 | needs production build | y | Boot still a bare charcoal frame: SplashScreen returns an empty View (RootNavigator.js:2785-2787); no 'Setting things up' text; 15 s latch at :1109. |
| F-021 | needs production build | y | Article9ConsentScreen.js has no summary, sticky footer or collapsible headings (grep found none); gate text locked, so only an additive fix is allowed. |
| F-022 | needs production build | y | WelcomeScreen.js has no ScrollView (grep found none); hero floored at 160 at WelcomeScreen.js:90. Large-text reach of the button not device-checked. |
| F-023 | needs production build | y | Wording unchanged: WelcomeScreen.js:147 'Your progress photos and workout videos stay on this phone.' Privacy copy locked, needs founder. |
| F-024 | needs production build | y | Login line still present: AuthSheet.js:370 'If you signed up with Apple, use Apple to sign in.' Welcome captures not re-shot to new design. |
| F-025 | needs production build | y | Sign-up with confirmation only sets a notice then sign-in mode: AuthSheet.js:246-248; no resend or open-mail action found. |
| F-026 | needs production build | y | Founder call: AuthSheet.js:403 still calls email 'the second, equal way in'; equal weight unchanged. |
| F-027 | needs production build | y | Privacy link still closes the sheet first: AuthSheet.js:310-314 (onClose then navigate PrivacyPolicy); typed values lost. |
| F-028 | needs production build | y | Compact stepper buttons still 30 x 34: Stepper.js:219-220, hitSlop 8 at :41. |
| F-030 | needs production build | y | Wizard commitment unchanged: StartChoiceScreen.js:116 navigation.replace('ProOnboarding'); TOTAL_STEPS = 8 at ProOnboardingScreen.js:125. |
| F-031 | needs production build | n | Defaults remain: sessionLengthMinutes useState(60) at ProOnboardingScreen.js:763. Founder decision on rule scope outstanding. |
| F-032 | needs production build | y | Jargon copy not reviewed or changed; could not confirm from code that wizard wording was simplified (ProOnboardingScreen.js:198-240). |
| F-033 | needs production build | n | Stale comment remains: ProOnboardingScreen.js:900 'OAuth only (Apple/Google), the email + password path was removed'. |
| F-034 | needs production build | y | Could not confirm from code: step 6 layout rhythm and the hyphenated step label are render matters; no change found in ProOnboardingScreen.js. |
| F-035 | needs production build | y | Wording unchanged: ProOnboardingScreen.js:3319 'Anything to bring up? (optional, up to 3)' versus capitals in Settings. |
| F-036 | needs production build | n | Tap still retried 20 times at 150 ms then dropped: RootNavigator.js:1381-1385; no stash and replay for notification taps. |
| F-037 | needs production build | y | Technical wording remains: SettingsCoachingScreen.js:268 'Show the science', :294 'Cycle tracking'; SettingsDataScreen.js:510, 522. No settings search found. |
| F-038 | verified already fixed on main | n | Sensitive notes now sit under sex, height and age: SettingsProfileScreen.js:283, 303, 316, plus sex alert at :214 and 'applies next weekly check-in' at :263. |
| F-039 | needs production build | y | Two reminder screens remain: SettingsScreen.js:62 NotificationSettings and :68 CoachingReminders. |
| F-040 | needs production build | y | Reminder times still preset lists: NotificationSettingsScreen.js:49, 63-64 (MEAL_PRESET_TIMES, QUIET presets); no time picker. |
| F-041 | needs production build | y | Toggles still use amber thumb for off state: NotificationSettingsScreen.js:770, 824, 846; 'never marketing' copy at :698. |
| F-042 | needs production build | n | Retired categories still defined: categories.js:27-29 cascade_gate, subscription_*, :43 trial_day3, :46 partner_cheer. |
| F-043 | needs production build | y | Could not confirm fixed: SettingsProfileScreen.js:12 still uses HeightFeetInchesField (ft/in); icon tiles still amber via settingIcon. |
| F-044 | needs production build | y | Could not confirm from code: units labels moved out of SettingsDisplayScreen.js; 'Show salt' still at :141; unit-not-honoured defect not traced. |
| F-045 | needs production build | y | Jargon label remains: SettingsDataScreen.js:534 'Coach handover report (PDF)', :510 'Back up app data (JSON)'. |
| F-046 | needs production build | y | 'We' voice no longer found in SettingsDietaryScreen.js, but chip wrap and Profile duplicate not confirmed; label at food/foodRoles.js:175. |
| F-047 | needs production build | y | Status sentences remain: SettingsSignInMethodsScreen.js:109 'Off. Tap to add.', SettingsCoachingScreen.js:277 'Off. Everything stays in plain English.' |
| F-048 | needs production build | y | Wording remains: SettingsAboutScreen.js:47 'Help & FAQ', :54 'Quick sentiment + optional note'. |
| F-049 | needs production build | n | Tech terms remain: PrivacyPolicyScreen.js:52 'Supabase's EU region', :57 'row-level security'. Privacy copy locked, needs founder. |
| F-050 | verified already fixed on main | n | Debug log now hidden behind 7 taps on the version row, never advertised: SettingsAboutScreen.js:94-111; long-press only in __DEV__ (:140). |
| F-051 | needs production build | y | Copy unchanged: challenges/copy.js:40 'Volyume is free. Completing a challenge... earns free for life'; consent text :10 still names calm mode. |
| F-052 | needs production build | y | Could not confirm fixed: CommunityEditProfileScreen.js:553 still has 'Add another gym'; overline, chip and layout points not re-checked. |
| F-053 | needs production build | y | Blank-looking profile band remains: CommunityProfileScreen.js:560 only 'Follow to see their training posts.' Real-data check not done. |
| F-054 | needs production build | y | Duplicates remain: CommunityTrainingProfileScreen.js:418 and :430-432 'Open to training together' twice; :313 'band' wording. Privacy heading now sentence case (:370). |

### CC: Today, check-in, coaching and progress (100 rows)

| F | Status | Sample | Evidence |
|---|---|---|---|
| F-057 | needs production build | n | Decision item; no encryption code found in progressPhotos.js (grep for encrypt returned nothing). Founder or privacy ruling not recorded. |
| F-058 | needs production build | n | Maintainability item unchanged: planEngine.js 3714 lines and planAutoGen.js 2793 lines. |
| F-059 | needs production build | n | Coupling remains: seedRoutines.js:16 imports OFFSEASON_ALLAN; release.js:26 PROTECTED_PROGRAMME_IDS. |
| F-060 | needs production build | y | Question still shown: WeeklyCheckInScreen.js:1444 'Do your legs look flat in your shorts?' via authoredLegsQuestionDue (:479). |
| F-061 | needs production build | y | Equipment still a single choice; PlanUpdateScreen.js:52 notes Kettlebells/Bands as answers; per-item checklist not found. Not re-traced fully. |
| F-062 | needs production build | n | Cap remains at planEngine.js:1075 MAX_EXERCISES_PER_SESSION = 8; structure engine uses SESSION_LIMITS (engine.js:415). Binding not verified. |
| F-063 | needs production build | n | Still holds without effort: livePrescription.js:506 returns HOLD_EFFORT_UNKNOWN for a topped range with no rating; no rep-based fallback. |
| F-064 | needs production build | n | Not verified from code; depends on a Today hero printing loads that the approved design does not show. Load-advance half sits in F-063 (livePrescription.js:506). |
| F-065 | needs production build | n | Block week is still calendar based: database.js:6563 getCurrentBlockWeekIndex(meso.startDate) and mesocycle.js:56 calendar-day counter. |
| F-066 | needs production build | y | Gates remain: WeeklyCheckInScreen.js:68 imports FIRST_CHECKIN_MIN_DAYS and MIN_WEIGH_INS; 'Check in anyway' only at :1827 (also one other). |
| F-067 | needs production build | n | fastEligible still requires a trainingPerformance and nutrition answer: WeeklyCheckInScreen.js:856-861; thin diary path not changed. |
| F-068 | needs production build | n | Permission alert still in submit path: WeeklyCheckInScreen.js:1089-1090 'Daily weight reminders'. |
| F-069 | needs production build | y | This-week card is still a single title row: YouScreen.js:420-430 shows cardTitle only; no verdict sub line. |
| F-070 | needs production build | y | Card still not gated by coaching set-up: YouScreen.js:405-433 renders the 'This week' card unconditionally. |
| F-071 | needs production build | y | Could not confirm fixed: CoachOutputScreen.js still applies via separate atomic actions (:35, :48); no persistent reminder traced. |
| F-072 | needs production build | n | Separate apply paths remain: applyCoachCalorieAdjustmentAtomically and applyCoachTrainingAdjustmentAtomically imported at CoachOutputScreen.js:35, 48. |
| F-074 | needs production build | y | Scale chips unchanged: WeeklyCheckInScreen.js:119 ChipRow with numbers in labels ('Below normal' :1158, 'Moderate' :1174). |
| F-075 | needs production build | y | Could not confirm fixed: chip text scaling and light disabled button not changed in WeeklyCheckInScreen.js; shared Chip unchanged. |
| F-076 | needs production build | y | Duplicate remains: WeeklyCheckInScreen.js:1595 heading 'Quick check-in' and :2005 header tag 'Quick check-in'. |
| F-077 | needs production build | y | Hint still printed below 'Add more detail' rather than under the disabled button: WeeklyCheckInScreen.js:2096-2133. |
| F-078 | needs production build | y | Footnote unchanged: WeeklyCheckInScreen.js:1580 'N days logged' fragments; no rewritten footnote found. |
| F-079 | needs production build | n | Wording still local: WeeklyCheckInScreen.js:1334 'Hit it', :1553 'Hit your target'; no shared vocabulary module found in src/lib. |
| F-080 | needs production build | y | Plan piece 1 not built: no change found for scan ordering or answer wording in WeeklyCheckInScreen.js; depends on F-074 to F-079. |
| F-081 | needs production build | n | Could not confirm from code that the adherence-scaled cut is capped when daysLogged < 5; proposal not built per plan; not traced in weeklyCoach. |
| F-082 | needs production build | n | No derivedTrainingPerformance field exists in src/lib or src/screens (grep empty); guess still stored via checkinDerive.js. |
| F-083 | needs production build | n | Joint-pain state exists only in the wizard (WeeklyCheckInScreen.js:357, 658); quick form fastEligible (:856) does not include it. |
| F-084 | needs production build | n | 'Add more detail' sets forceFullWizard and step 0 (WeeklyCheckInScreen.js:2110); back handling not changed; could not confirm return to the check-in. |
| F-085 | needs production build | n | Safety-adjacent decision pending; withholdWeight gates only the fast form's calorie ask (WeeklyCheckInScreen.js:855). Full form not shown suppressed. |
| F-086 | needs production build | y | Could not confirm fixed: HomeScreen.js:963-967 still maps raw nutritionKey; 'aggressive_cut' key remains in nutritionEngine.js. |
| F-087 | needs production build | y | Bullets still one flattened string: SettingsCoachingScreen.js:147 with inline bullets; labels 'Coached/Collaborative' at :243-244. |
| F-088 | needs production build | y | Setup cards still compete on Today: HomeScreen.js:2205 and :2831 reference the 'Set up coaching' card; not consolidated. |
| F-091 | needs production build | y | Banner still green: HomeScreen.js:207 continueCard backgroundColor t.colors.success; ActiveSessionMiniBar.js:121 liveDot success. |
| F-092 | needs production build | y | Weigh-in still gated: HomeScreen.js:2428 requires coachingSetUp && todayWeight == null. |
| F-093 | needs production build | y | Row still disappears after logging: HomeScreen.js:2428 renders TodayStrip only when todayWeight == null; no logged edit row. |
| F-094 | needs production build | y | Still two fields: TodayStrip.js:177 placeholder '12st' and :189 '7lb'. |
| F-096 | needs production build | y | Could not confirm from code: '4 of 7' string not found; bodyMetricsDisplay.js:142 uses 'weighed N of M mornings', a daily denominator. |
| F-097 | needs production build | y | Order unchanged: BodyMetricsScreen.js:1577-1585 renders trend, calories, recomposition before readings and history. |
| F-098 | needs production build | y | Could not confirm fixed: trend repeats and lowercase 'trend weight' remain (bodyMetricsDisplay.js:142, BodyMetricsScreen.js). |
| F-099 | needs production build | y | Alerts remain: ProgressPhotosScreen.js:690 'Front saved' and :712 'Back saved' appAlert; no inline pose banner. |
| F-100 | needs production build | y | Explainer still shown once only: coachGlossary.js:110; consent bundled in Article9ConsentScreen.js:222-228. Not shown before first capture. |
| F-101 | needs production build | n | No age or minor check found in ProgressPhotosScreen.js (grep empty); founder safety decision pending. |
| F-102 | needs production build | n | 'Hidden' still shown: ProgressPhotosScreen.js:1166-1179; scan analysis path in progressScanStore.js not gated, only coach summary (:460). |
| F-103 | needs production build | n | Door unchanged: BodyMetricsScreen.js:1549-1551 'Progress photos' NavRow. Intent for safety owner; not changed. |
| F-104 | needs production build | n | Founder decision F-4 open; Coach tab body block not built and Progress tab suppression not verified from code. |
| F-105 | needs production build | n | Ladder remains: progressScanAnalysis.js:51 Foundation to :57 Peak Condition; founder decision F-6 open. |
| F-106 | needs production build | n | Floor remains: progressScanAnalysis.js:645 calibration curve starts [0, 40]. |
| F-107 | needs production build | n | progressSignalFromDelta still takes only delta and confidence: progressScanAnalysis.js:870; no goal or phase argument. |
| F-108 | needs production build | y | Precision unchanged: rangeLow null at progressScanAnalysis.js:1832; whole-number scores and point deltas remain. |
| F-109 | needs production build | n | Anchor remains: progressScanAnalysis.js:624 PROVISIONAL_ANCHOR_MAX_POINTS = 8; tooltip at coachGlossary.js:121 lacks 'combined with height and weight'. |
| F-110 | needs production build | y | Wording differs still: ProgressPhotosScreen.js:1001 'Show score anyway' versus :1167 'Show anyway'; reveal path remains. |
| F-111 | needs production build | n | Decision item: DECISIONS-2026-07-09.md mentions TFLite (line 1698, 1715) but no explicit ruling on 'no AI' for the segmentation model found. |
| F-112 | needs production build | n | Still asks for a visible waistline (progressCaptureGuide.js:66); no wear-what-you-like option. Product decision. |
| F-113 | needs production build | y | Still first person: progressScanVision.js:916 'I could not find one clear person', :918 'I could not read'. |
| F-114 | needs production build | y | Still present: ProgressPhotosScreen.js:1618 'The scale cannot tell muscle from water. Photos can.' |
| F-115 | needs production build | n | Still gated by three SHA-256 digests in progressScanCalibrationAccess.js:11-15; keep/move/remove decision not made. |
| F-116 | needs production build | y | Title still repeated: ProgressPhotosScreen.js:1403 eyebrow, :1404 'Physique progress', :1640 header; '0/2 scoring photos' at :1202. |
| F-117 | needs production build | n | Not measured; memory handling of the photo grid unchecked. Depends on F-118 measurement. Could not confirm from code. |
| F-118 | needs production build | n | Performance measurement is a device exercise on a mid-range Android build; no evidence it has been run. |
| F-119 | needs production build | n | withholdsWeightFigures (safetyState.js:100-103) hides only on ED flag, read failure or unknown; calm-mode alone still shows. Founder look. |
| F-120 | needs production build | n | Advanced choice still raises threshold 2 to 3 (GoalLockConsentScreen.js:29-31, :125). ED-safety item awaiting founder confirmation. |
| F-121 | needs production build | n | Autonomy modes still exist (SettingsCoachingScreen.js:49) against coachApply.js:1-8 no-silent-apply comment. Founder ruling needed. |
| F-122 | needs production build | y | Methodology still has two entry points (CoachOutputScreen.js:3004, ProSetupCompleteScreen.js:626); WeeklyStory one (YouScreen.js:437). |
| F-123 | needs production build | y | Goal lock and Wellbeing check still at YouScreen.js:504-514 near the bottom of the Coach scroll; placement is a safety-owner call. |
| F-125 | needs production build | y | Today still has no strength number; strength rows remain under the Coach hub (YouScreen.js:407-454). Design not built. |
| F-126 | needs production build | y | Weight trend presentation change and banded volume gauge not confirmed built; design proposal only. Could not confirm from code. |
| F-127 | needs production build | y | Single persistent logging entry and unmistakable check-in entry are design proposals; not confirmed built. Could not confirm from code. |
| F-128 | needs production build | y | Header and card drift not unified: HomeScreen local blocks and several header families remain. Proposal not built. Could not confirm every screen. |
| F-129 | needs production build | y | PlanDetailScreen.js:559 BackHeader plan name plus :616 planHeadingName H1 still print the title twice; LOC-405 cancelled. |
| F-130 | needs production build | y | NavRow.js:108-111 still a 36 dp surface2 tile; other tile variants not re-checked. Design consistency item. |
| F-132 | needs production build | y | Plan detail still BackHeader title (PlanDetailScreen.js:559) plus H1 (:616); stat layout and edit affordances not re-checked. |
| F-133 | needs production build | y | Body metrics hero prose and range chips not re-checked; Progress tab half replaced by the redesign. Could not confirm from code. |
| F-135 | needs production build | y | Coach decision layout and wording issues not re-verified; no evidence of a rebuild. Could not confirm from code. |
| F-136 | needs production build | y | Weekly volume review wording and badge repeats not re-verified; lib/volumeBandLabels.js:32 still emits 'Holds your size'. Could not confirm fully. |
| F-137 | needs production build | y | Coach tab wording: YouScreen.js:145 'Check-in is open' vs Home wording not reconciled; jargon rows not re-checked. Could not confirm. |
| F-138 | needs production build | y | MethodologyScreen.js:1,34,44 still use the term 'Precision Coaching' as header and body wording. |
| F-139 | needs production build | y | Titles still differ: CoachHeldHistoryScreen.js:178 'Coaching history' vs YouScreen.js:442 'Past decisions'. |
| F-140 | needs production build | y | Goal screen still shows 'Build muscle (lean gain)' (coachingGoals.js:234, nutritionEngine.js:47); other points not re-checked. |
| F-141 | needs production build | n | Days and phase remain on separate screens in two tabs; founder-gated fork (LOC-354), no decision recorded. |
| F-142 | needs production build | y | GoalLockConsentScreen.js:151 still says 'You → Goal lock'; radio layout not re-checked. Wording needs safety-owner sign-off. |
| F-143 | needs production build | y | CoachingRemindersScreen.js:444 and :523 still repeat title/schedule text; time formats and chip clipping not re-verified. |
| F-144 | needs production build | n | Defaults still opt-out: CoachingRemindersScreen.js:96-97 (!== false). ED-adjacent default needs a lead ruling. |
| F-145 | needs production build | y | ProOnboardingScreen.js:2331-2344 still raises appAlert('Plan ready') for shortfall and capability notes before the payoff card. |
| F-146 | needs production build | y | Header still renders 'Step N of M - stepLabel' (ProOnboardingScreen.js:387-388) on the Plan fit review (:3450-3452); could not confirm the label shown. |
| F-147 | needs production build | y | PlanLibraryScreen.js:496-499 still uses appAlert 'Add this plan?' with three buttons rather than PlanPreviewSheet. |
| F-148 | needs production build | y | PlanLibraryScreen.js:496 still commits via alert dialogs; single preview-then-commit path not built. Other routes not re-counted. |
| F-149 | needs production build | y | ManualBuilderScreen.js:332-333 still presets goal 'hypertrophy' and daysPerWeek 4. |
| F-150 | needs production build | y | Goal chip wording and day-count control on ManualBuilder not re-checked; nothing shows they were changed. Could not confirm. |
| F-151 | needs production build | n | PlanUpdateScreen.js:146,758 still has a separate Recovery selector; low priority, possibly deliberate. |
| F-152 | needs production build | y | Still mismatched: PlansScreen.js:2029-2034 row 'Past blocks' vs MesocycleBuilderScreen.js:201 title 'Training blocks'. |
| F-153 | needs production build | y | PlansScreen.js:2038-2055 'Previous plans' still a collapsed section; no 'Switch plan' in the active-plan overflow found. |
| F-154 | needs production build | y | Block decision card at PlansScreen.js:1637-1919 not restructured as far as read; text-dense card remains. Could not confirm exact state. |
| F-155 | needs production build | y | PlansScreen.js:2015-2028 plan library row still shown only when activePlan; no-plan state uses 'Browse plans' (:1610). |
| F-156 | needs production build | y | PlansScreen.js:1604 still shows 'No active plan yet' block; zero-sessions display not re-checked. Could not confirm fully. |
| F-157 | needs production build | y | Plan library card tag, meta and truncation issues not re-verified; no evidence of rework. Could not confirm from code. |
| F-158 | needs production build | y | MesocycleBuilderScreen.js:503-510 recovery card still shows bare Soreness/Fatigue/Joints; raw enum strings not located. Could not confirm fully. |
| F-159 | needs production build | y | Body figure and day-dot strip are design proposals not confirmed built; Options control size not re-checked. Could not confirm. |
| F-160 | needs production build | y | Dismiss controls still small: HomeScreen.js:2705-2711 icon 14 with hitSlop 8; CoachBriefCard.js:60 hitSlop 10; no shared 48 dp control. |
| F-161 | needs production build | n | No reduceMotion reference in DiaryScreen.js, VolyumeChart.js or SharePhotoFramer.js; navigator wiring not determined. |
| F-162 | needs production build | y | 360 dp and large text overflow checks not re-verified; concept boards are design artefacts. Could not confirm from code. |
| F-163 | needs production build | y | VolyumeChart.js:113 sections default 0; only FoodInsightsScreen.js:503,624 and BodyMetricsScreen.js:1334 pass sections={3}. |

### LG: Workout logger, summary and history (76 rows)

| F | Status | Sample | Evidence |
|---|---|---|---|
| F-167 | needs production build | n | ActiveWorkoutScreen.js still has 84 useState; no React.memo in components/workout/session/*. Not measured. |
| F-168 | needs production build | n | Large screens still build rows with .map in ScrollViews; measure-before-change item, no measurement run (see F-118). |
| F-169 | needs production build | n | ActiveWorkoutScreen.js:3242-3249 still seeds rir from deload/reduction targets and :3446 saves currentSet.rir as performed. |
| F-170 | needs production build | n | iOS lock-screen Live Activity and widget plugin remain parked per CLAUDE.md section 1; native backlog item. |
| F-171 | needs production build | n | ActiveWorkoutScreen.js:3451,3491 still write leftReps: null; columns still added at database.js:1357-1358. |
| F-172 | needs production build | n | No backdated-workout flow found and no watch companion verified; unbuilt feature gaps awaiting a founder decision. |
| F-173 | needs production build | n | Open founder question on a read-only plate caption; no decision recorded and plate calculator stays out. |
| F-174 | needs production build | n | Gym weights remain kg only (Settings states 'Gym weights stay in kg'); founder-decision item, lbs branches still present. |
| F-175 | needs production build | n | Only readers of barWeight found (ActiveWorkoutScreen.js:346,5965); no screen sets it. Founder to confirm before building. |
| F-176 | needs production build | n | Warm-ups still pull-only via SessionSheets overflow (ActiveWorkoutScreen.js:5965 warmupRamp); discoverability unchanged. Could not confirm any change. |
| F-177 | needs production build | n | algorithms.js:549-551 heaviest_weight fires on any weight above prior heaviest regardless of reps; no-history guard not confirmed. |
| F-178 | needs production build | y | Multi-select add and copy-day not found in ExercisePickerModal.js; picker still closes per choice as far as read. Could not confirm fully. |
| F-179 | needs production build | n | ActiveWorkoutScreen.js:2140 'the load is cleared' and :2294 setLoggedSets([]) still on the swap path. |
| F-180 | needs production build | n | Untouched ticked sets still logged (deriveEntryTyped ActiveWorkoutScreen.js:3459-3470); 'as suggested' marking and coach weighting not found. |
| F-181 | needs production build | y | SetRow.js:43-44,123 still delete via 300 ms hold plus 'Hold for more options' hint; no swipe-to-delete found. |
| F-182 | needs production build | n | Tap budget unchanged as far as read; measurement and constraint item for future logger changes. Could not confirm any reduction. |
| F-183 | needs production build | n | ActiveWorkoutScreen.js:3877-3881 still auto-advances after a 1800 ms timeout. |
| F-184 | needs production build | y | Umbrella for logger clutter; toolbar (SessionToolbar.js:74-104) and footer still present as before. Child items F-185 to F-187 open. |
| F-185 | needs production build | y | Collapsed exercise cards still full height (render evidence); no compaction change found. Could not confirm from code. |
| F-186 | needs production build | y | SessionToolbar.js:74-104 still five equal icon controls (Cancel, Rest, Notes, History, Finish) with no filled Finish. |
| F-187 | needs production build | y | ExerciseSection.js:321 footer still flexWrap: 'wrap'; spacing fix not confirmed. |
| F-188 | needs production build | y | SetRow.js:243 checkPending still borderColor c.borderSubtle (1.29:1 contrast). |
| F-189 | needs production build | y | Logged and next markers still ring vs disc; SetRow.js:243 pending ring still borderSubtle, so F-188 not landed. |
| F-190 | needs production build | y | SetRow.js:233 wellEditing still withAlpha(c.primary, alpha.strong), dimmer than idle edge. |
| F-192 | needs production build | y | SetRow.js:102 SET_COLUMNS marker 24, last 80 unchanged; Community tab label cell not re-checked. Fixed-width columns remain. |
| F-193 | needs production build | y | SetTable.js:55 tick-all still 36 dp with hitSlop 6; SET_COLUMNS.check still 36 (SetRow.js:102). |
| F-194 | needs production build | y | WorkoutHistoryScreen.js:1186-1201 calendar dayCircle still 30 dp; month nav icons not enlarged as far as read. |
| F-195 | needs production build | y | ExerciseDetailScreen.js:1032 Edit target pencil still size 14 with hitSlop 8; NutritionTargets icons not re-checked. |
| F-196 | needs production build | y | ActiveWorkoutScreen.js:6567-6572 More/Less toggle still hitSlop 8 around a bare text link. |
| F-197 | needs production build | n | SetRow.js:187-206 weight well spoken text (plainSpoken) still has no unit. |
| F-198 | needs production build | n | ExerciseSection.js:193 still adjustsFontSizeToFit on the exercise name; no device run. |
| F-199 | needs production build | n | SetRow.js:313-322 accessibilityValue still uses last.text with 'x' glyph; no spoken-form change found. |
| F-200 | needs production build | n | RestTimer.js:529 long-press repeat still has no accessibilityActions alternative found. |
| F-201 | needs production build | n | Device check of SetTable header alignment not done; source aligns by shared SET_COLUMNS (SetRow.js:102). Needs a real phone. |
| F-202 | needs production build | y | Row-level completed-set state and aligned ghost column not built; SetRow.js:108 still 28 dp tick only. Benchmark proposal, unruled. |
| F-203 | needs production build | n | Founder order keeps logger numbers-only (ActiveWorkoutScreen.js:176-184); remaining Today/check-in explanation work not confirmed built. |
| F-204 | needs production build | y | Records still use warning yellow: WorkoutSummaryScreen.js:1932, :2785 colors.warning; no new record colour in theme. |
| F-205 | needs production build | n | theme.js:132-134,161-162 still hold deprecated gold, silver, bronze, celebrationEmber, celebrationViolet; LOC-404 cancelled. |
| F-206 | needs production build | y | Offer cards still exist (components/CoachingSetupCard.js, HomeHowYouTrainOfferCard.js, HomeCommunityIntroCard.js); no consolidation found. |
| F-208 | needs production build | y | Section label styling not unified; SectionLabel overline versus Title-case headings not re-checked. Could not confirm from code. |
| F-209 | needs production build | y | Warm-up 'W' marker styling not re-checked (SetRow.js marker at :550); no evidence of change. Could not confirm. |
| F-210 | needs production build | y | Weekly check-in summary row alignment and amber date range not re-verified; no source lines given. Could not confirm from code. |
| F-211 | needs production build | y | Summary share prompt and 'Mark the moment' button hierarchy not re-checked; no evidence of VC-05 work. Could not confirm. |
| F-212 | needs production build | y | Repeated text not swept; lib/volumeBandLabels.js:32 'Holds your size' label source unchanged; render-text guard not confirmed. |
| F-213 | needs production build | y | Information hierarchy redesign across Today, logger, summary and Coach is a design set not confirmed built. Could not confirm from code. |
| F-214 | needs production build | n | Build constraint on P1-11 (keep Film it offer and clipsSuppressed gate); not a defect, carried requirement for the redesign. |
| F-215 | needs production build | n | Constraint only: theme.js:123 textMuted stays #9C9C9C; carried requirement for future work, no code defect. |
| F-217 | needs production build | n | Constraint only: record wording kept in RecordLine.js (typed wording); carried requirement for future redesign. |
| F-218 | needs production build | y | Calm mode, positive SCOFF and open-flag states not drawn in any design; a design requirement carried forward. |
| F-219 | needs production build | y | checkinDerive.js:153 PERF_VERDICT_TEXT.struggled still 'a lighter week than planned or last week'; no counts sentence. |
| F-221 | needs production build | y | Not present: a guard for cut-off label/value rows; ten-screen sweep not evidenced. Name rows still numberOfLines=1 (LiftProgressScreen.js:610). |
| F-222 | needs production build | y | Not present: a shared ScalePicker in src/components; hand-built RatingRow (WorkoutSummaryScreen.js:135) and ChipRow (WeeklyCheckInScreen.js:119) remain. |
| F-223 | needs production build | y | 'Top of N sessions logged for this routine.' (WorkoutSummaryScreen.js:1686) and the fragment consent line (1803) are still present. |
| F-224 | needs production build | y | ExerciseDetailScreen.js:1175 history Card still has no onPress; Train has one 'All sessions' door (PlansScreen.js:1942). |
| F-225 | needs production build | y | WorkoutHistoryScreen.js is a flat FlatList (1065); not present: section headers, per-day count or single-session day opening the summary. |
| F-226 | needs production build | y | Comment at WorkoutSummaryScreen.js:339-340 still says history summary shows neither; PR row only for detectedPRs (1930), not historyPRs. |
| F-227 | needs production build | y | WorkoutSummaryScreen.js:1615-1616 shows success tick and 'Workout complete' on every open; notes loaded only when not readOnly (760). |
| F-228 | needs production build | n | WorkoutHistoryScreen.js:435-440 delete alert says 'This cannot be undone'; not present: edit action or Undo toast for a finished session. |
| F-229 | needs production build | y | formatHistoryExerciseSummary still joins unique weights with '/' and lists reps separately (WorkoutHistoryScreen.js:143-144). |
| F-230 | needs production build | y | LiftProgressScreen.js:627 'Last time' shows weight and est. max, no reps; ExerciseDetail History (1161) still sits after the chart (1104). |
| F-231 | needs production build | y | History row header shows date only (WorkoutHistoryScreen.js:633-636, no routine title); meta divider is '-' (638); tonnage and notes only expanded. |
| F-232 | needs production build | y | Search filters loaded rows (WorkoutHistoryScreen.js:536-537); empty copy at 824 says 'No matches' with no loaded-count note; header not sticky (1065). |
| F-233 | needs production build | n | WorkoutSummaryScreen.js:1905-1909 prints 'BW x reps' for any exercise type, no shared formatter or set-type labels; ExerciseDetailScreen.js:1181 differs. |
| F-234 | needs production build | y | WorkoutHistoryScreen.js:696-704 expand failure swallowed ('silently fail'), skeleton rows stay; not present: retry or 'No sets logged' line. |
| F-235 | needs production build | y | WorkoutHistoryScreen.js:1108-1112 empty state has title and text only, no action; ExerciseDetailScreen.js:1206 offers 'Start workout'. |
| F-236 | needs production build | y | ExerciseDetailScreen.js:840 overview card with metadata leads; 'Estimated max' at :900 and in PR card; not present: 'About this exercise' collapse. |
| F-237 | needs production build | y | Not present: a Records screen or all-time PR list (searched src/screens for Record*/PersonalBest); PRs remain in ExerciseDetailScreen.js:942. |
| F-238 | needs production build | y | pillars.js:231-236 now names the window and counting rule, but LiftProgressScreen.js rows show no per-lift 30-day change or counted mark. |
| F-239 | needs production build | y | LiftProgressScreen.js:398-420 header still stacks weight-lifted hero, search and standing card before the first row; not sticky. |
| F-240 | needs production build | y | Recaps row shows 'N sessions to go' (CoachProgress.js:301), but Year of lifts row renders only once unlocked (436-438); no 'Opens on' line. |
| F-241 | needs production build | y | ExerciseDetailScreen.js:1073 still titles the banner 'Progress has stalled'. |
| F-242 | needs production build | y | ExerciseDetailScreen.js:900 'Estimated max: ~' rounded, 907-909 raw '3/5' Quality, 1176 date 'MMM d': formats still mixed. |
| F-243 | needs production build | y | Name still numberOfLines={1} (LiftProgressScreen.js:610); 'Best' now only on recent best (555) but 'Last time ... Est. max' wording (627) unchanged. |
| F-244 | needs production build | y | Tab bar hidden only for ActiveWorkout (VolyumeTabBar.js:119-121), so still shows under YearOfLifts (RootNavigator.js:708); layout fixes not evidenced. |
| F-245 | needs production build | y | BlockReflectionScreen.js:74 narrative still restates stats, 276 uses '55m'; 'Choose your next block' (373) and 'Done' (393) both remain. |
| F-254 | needs production build | n | Process item: logger smoke walk and device checklist document still owed; no src change closes it. |

### NU: Nutrition (36 rows)

| F | Status | Sample | Evidence |
|---|---|---|---|
| F-255 | needs production build | n | progressScanStore.js:427-444 sends the calibration row unconditionally; submitScanCalibrationRow (progressScanCalibrationTelemetry.js:167) has no opt-out check. |
| F-256 | needs production build | n | DiaryScreen.js:570 bankingAvailable = !!targets && !targetWasFloored && !edFlagOpen; calm mode is not in the gate (isCalm only at 849). |
| F-257 | needs production build | n | DiaryScreen.js:1941 MacroRings rendered unconditionally (comment 1928-1930); no calm or ED suppression on the rings. |
| F-258 | needs production build | n | Not present: Open Food Facts, USDA or barcode lookup disclosure in PrivacyPolicyScreen.js; SettingsPrivacyScreen.js:114 covers label sharing only. |
| F-259 | needs production build | n | usda.js:19-21 still reads process.env.EXPO_PUBLIC_USDA_API_KEY (shipped in bundle); no key returns null with no visible failure. |
| F-260 | needs production build | n | FoodSearchScreen.js:351-358 allergen exclusions apply to suggestions only (comment 427: search results untouched); no allergen warning in FoodDetailSheet.js. |
| F-261 | needs production build | n | progressScanPreferences.js:44 setProgressScanHideExactPreference has no caller outside tests; ProgressPhotosScreen.js:1698 still hideExact={false}. |
| F-262 | needs production build | y | CoachingSetupCard still mounted on Home, Diary (1867), NutritionTargets, WeeklyCheckIn, CoachOutput, MealPlan, Challenge, YouScreen; only frequency is limited. |
| F-264 | needs production build | y | DiaryScreen.js:1813-1818 scanFab style and 2288 FAB comment: the floating scan button is still in code. |
| F-265 | needs production build | y | DiaryScreen.js:2088 'Add another meal' outline Button and MealSection.js:364 'Add food' Button per meal remain. |
| F-266 | needs production build | y | DiaryScreen.js:2168-2182 'Want a nudge to log?' with 'Not now' remains; mealAdditions.js:42 'Optional extras' still shown. |
| F-268 | needs production build | y | Formats still vary: DiaryScreen.js:613 weekday short date; 'Not now' buttons at 2175 and 2210 remain; macro summary formats not unified. |
| F-269 | needs production build | n | FoodSearchScreen.js:1384 autoFocus only when no recents and no around-this-time rows; tap budget unchanged. |
| F-270 | needs production build | y | searchTabs.js:25 tab still labelled 'More'; Quick add only an in-list CTA (FoodSearchScreen.js:1095), not on the top bar. |
| F-271 | needs production build | y | searchTabs.js:21-25 tabs Recent, Suggested, Favourites, Often, More unchanged; no counts. |
| F-272 | needs production build | y | FoodDetailSheet.js:515 Stepper step={isServing ? 0.5 : 10}: portion editing is still stepper-first in 10 g steps. |
| F-273 | needs production build | n | FoodDetailSheet.js:376-380 still asks 'Remove this entry?' while Diary swipe delete uses an Undo toast only: two safety models. |
| F-274 | needs production build | y | AddCustomFoodScreen.js:716 'Per 100 g' section; not present: a per-serving entry mode with serving weight. |
| F-275 | needs production build | y | AddCustomFoodScreen.js:817 and 830: both save buttons disabled when !canSave, no reason shown; 'Add another portion' (760) copy unchanged. |
| F-276 | needs production build | y | MealPlanScreen.js:1560 'Weigh as listed' and 1567 'Weighed' raw/cooked remain; Meal builder still a FeatureRow below Water (DiaryScreen.js:2132). |
| F-277 | needs production build | n | Could not confirm from code: legacy snack and peri-workout slot folding needs a device check with a legacy-slot user (mealSlots.js). |
| F-278 | needs production build | y | DiaryScreen.js:2099 WaterRow still after the meals and Add another meal; not present: a pinned compact water chip in the day card. |
| F-279 | needs production build | y | MealSection.js:161 showYesterdayCopy still requires !hasEntries; whole-day copy only in DayToolsSheet.js:35 'Copy from another day'. |
| F-280 | needs production build | y | NutritionTargetsScreen.js:1000-1182 remains the calculator-style form; 'Targets updated. See why' still conditional (DiaryScreen.js:1955). |
| F-281 | needs production build | y | NutritionTargetsScreen.js has three explanation links (1028, 1823, DiaryScreen.js:1955) and 'Estimated range' text (1469) unchanged. |
| F-282 | needs production build | n | DiaryScreen.js:2191 navigateCrossTab to NotificationSettings with no section param; NotificationSettingsScreen.js reads no route param. |
| F-283 | needs production build | y | HomeScreen.js:2706-2711 dismiss icon 14 with hitSlop 8; SearchBar.js:62-70 clear hitSlop 10; TodayLine.js:62 hitSlop 8: all under 48 dp. |
| F-284 | needs production build | n | Verification task: BodyDiagramHeatmap.js:54-59 list completeness not checked; no test or record found proving it complete. |
| F-285 | needs production build | y | Requirement only: no all-surfaces contrast pin found; theme.test.js:353-366 covers text roles, not row tints, macro bars or chart lines. |
| F-286 | needs production build | y | Could not confirm from code: repeat counts need rendered screens; 'not enough history' no longer found in MealPlanScreen.js, hero lengths not measured. |
| F-288 | needs production build | y | ScanBarcodeScreen.js:309 'Scan barcode' vs ScanLabelScreen.js:311 'Scan the label' still differ; label screen offers 'Type it in instead' (323). |
| F-289 | needs production build | y | FoodInsightsScreen.js:603 'protein on N of M days' and 670 'Out of N days logged' still print for one day; bars wait for 3 days (758-764). |
| F-290 | needs production build | y | RecipeBuilderScreen.js:411 header Save still a tertiary button disabled by canSave with no hint; indent and macro format not changed. |
| F-291 | needs production build | y | MyMealsScreen.js:411 still reads 'choose Select entries, or press and hold one' with the button name unquoted. |
| F-292 | needs production build | y | NutritionEducationScreen.js:41 title '1. Calories. Your energy budget' and :52 'Trend over weeks > perfection' unchanged. |
| F-294 | needs production build | y | planFit.js:257, 265, 270, 287 still use ' x ' in labels; AddCustomFoodScreen.js:333 '(N x label)'; no TIMES constant used. |

### VN: Look, feel and navigation across the app (53 rows)

| F | Status | Sample | Evidence |
|---|---|---|---|
| F-295 | needs production build | n | ActiveWorkout registered only in HomeStack (RootNavigator.js:491); PlansScreen.js:571, 1030, 1358 still navigate('HomeTab', ActiveWorkout). |
| F-296 | needs production build | n | PlansScreen.js:1030-1032 handleStartNextWorkout calls startWorkout then navigates, no readiness sheet or computeAndLogSessionAdjustments. |
| F-297 | needs production build | y | HomeScreen.js:1746-1759 readiness sheet shows unless @volyume_intent_prompt_off is set; no new discoverability entry for the toggle found. |
| F-298 | needs production build | y | HomeScreen.js:2428 TodayStrip then 2464 TodayLine render above the workout card; hero not first. |
| F-299 | needs production build | y | Could not confirm from code: injuries question card weight and button styles not read (HomeScreen.js:3014 group); Approved-Today lacks the card. |
| F-300 | needs production build | y | todayLineArbiter.js:212 'Your plan can be updated. It needs a choice from you.' and readinessSummary.js:75 'On track for this block.' unchanged. |
| F-301 | needs production build | y | HomeScreen.js loaders use .catch(() => {}) (551, 563), only a toast at 1763; not present: a Today load-error state. |
| F-302 | needs production build | y | TodayLine.js:59-66 dismiss exists and wrap works (58), but the close icon is 16 with hitSlop 8, below 48 dp. |
| F-303 | verified already fixed on main | y | HomeScreen.js:2729-2737 'Options' labelled button with icon and accessibilityLabel 'Workout options', not a bare glyph. |
| F-307 | needs production build | y | CommunityHubScreen.js:821-823 badge uses onPrimary on primary; theme.js:71 onPrimary #0D0D0D and :239 light primary #8A5200 unchanged. |
| F-308 | needs production build | y | Not present: six-tab bar; RootNavigator.js:805-809 has five tabs; VolyumeTabBar.js:142 minHeight 49 plus inset. |
| F-309 | needs production build | y | VolyumeTabBar.js:185-194 badge dot is amber only; WorkoutHistoryScreen.js:1195 trained-day circles remain 30 dp with hue as the cue. |
| F-310 | needs production build | n | fontScaleCaps.chrome is 1.3 (theme.js:817), used at Chip.js:45, Button.js:212, VolyumeTabBar.js:196; Chip.js comment now accurate. |
| F-311 | needs production build | n | FeedbackSheet uses BottomSheet, PeekMenu.js:139 and ComposerInput.js:46 labelled; NutritionTargets NumericField 3 of 4 uses labelled; touchable count not redone. |
| F-312 | needs production build | y | No theme.test.js pin for error or success text on surface2 and surface3 (theme.test.js:353-366 covers textMuted and primary only). |
| F-313 | needs production build | y | theme.js:52 dark border #6E6E6E and :236 light border #8F8F8B unchanged; no pin for 3:1 on surface2 or surface3. |
| F-314 | needs production build | y | theme.js:89, 93 success and error unchanged; swap only via colorBlindSafe opt-in (theme.js:502); no glyph pairing added. |
| F-315 | needs production build | y | Light primary #8A5200 and warning #6E6300 (theme.js:239, 253) unchanged; no colour-blind separation work or light render test found. |
| F-316 | needs production build | n | Engineering sweep not done: colors.warning still used widely (e.g. WorkoutSummaryScreen.js:2785, 3079); no separate informational token. |
| F-319 | needs production build | y | Chip.js:77 amber tint for selected, Card.js and Button.js amber variants unchanged; no separate action vs selected grammar. |
| F-320 | needs production build | y | theme.js:37-123 token set unchanged; blue and purple macro colours still in use; size or colour change not evidenced. |
| F-321 | needs production build | y | Card.js has no quiet, group or highlight treatments; border widths still vary; no card-treatment refactor found. |
| F-322 | needs production build | y | Chip.js:74-80 selected = tint plus border only, no tick; WorkoutHistoryScreen.js:1195 and SegmentedControl use other grammars. |
| F-323 | needs production build | y | Chip.js:116 borderRadius radius.full still pill; Button.js:301 radius.lg (16); chip shape change not present. |
| F-324 | needs production build | y | Spacing token drift not addressed: no spacing sweep found; literal padding and margin values remain across screens. |
| F-325 | needs production build | y | Not present: a shared Icon component with size roles (searched src/components for ^Icon); icons still sized per call site. |
| F-331 | needs production build | n | Reanimated imported in 19 src files alongside RN Animated; Button, PressableCard and TouchableOpacity press feedback unmigrated. |
| F-332 | needs production build | n | RootNavigator.js:4 and 238 still createStackNavigator (JS card stack) with custom interpolators; native-stack not adopted. |
| F-333 | needs production build | n | Audit item: per-screen loading, empty and error quality still not reviewed; no per-screen audit artefact in src. |
| F-334 | needs production build | n | RootNavigator.js:510-513, 629-632, 667-669 and 924 still register HowYouTrain, SettingsWorkout, TrainingConsiderations in several stacks. |
| F-335 | needs production build | n | Duplicate doors remain: PlansScreen.js:1611, 2020 and HomeScreen.js plan library links; nutrition targets doors in YouScreen and DiaryScreen. |
| F-336 | needs production build | n | RootNavigator.js:808 ProfileTab titled 'Coach'; five tabs (805-809), no dedicated Progress tab; founder direction not implemented. |
| F-337 | needs production build | y | YouScreen.js:350-356 Settings is a gear on the Coach tab only; not present: the new no-header-controls direction. |
| F-339 | needs production build | y | PlansScreen.js:1637-1650 block advisor card still renders between plan card and Recent sessions when a decision is active. |
| F-340 | needs production build | y | volumeStrip.js:162 'no muscle with too few sets', volumeBandLabels.js:32 'Holds your size', PlansScreen.js:1559 'Start next workout' unchanged. |
| F-341 | needs production build | y | CommunityHubScreen.js:962 hero 'Join Community' button plus browsing row (940) and JoinToInteractRow (1067): several join doors. |
| F-342 | needs production build | n | CommunityHubScreen.js:100, 273-284 remembered segment applied on open; no notification route passes a segment param (searched lib/notifications, RootNavigator). |
| F-344 | verified already fixed on main | y | Hub uses the house SegmentedControl (CommunityHubScreen.js:839); Find people is a chevron EntryRow (:1200); My profile PersonRow (:1345) |
| F-345 | needs production build | y | Create profile disabled with no hint (CommunityJoinScreen.js:883); GymPicker.js:290 still says 'discover relevant local' |
| F-346 | needs production build | y | Labels now sentence case, but Post still sits in its own Band (CommunityComposeScreen.js:443-455); counter '0 of 280' kept (:379) |
| F-347 | needs production build | y | Quote row still shows raw 'None' (ShareCardScreen.js:2776); labels use overline SectionLabel (components/SectionLabel.js:15,42) |
| F-348 | needs production build | y | 'This is not available right now' still at CommunityModerationScreen.js:270 and CommunityPostScreen.js:320; 'just now ... in a moment' at :71 |
| F-349 | needs production build | y | EmptyState has no outer margin (components/EmptyState.js:121-133) and lists have no horizontal padding (CommunityActivityScreen.js:351), so the card runs to the edge |
| F-350 | needs production build | y | Copy 'When other people choose this' unchanged (CommunityDimensionScreen.js:650); bare EmptyState in list (:647) |
| F-351 | needs production build | y | Header repeated as SectionHeader (CommunityBoardScreen.js:192 and :278); EmptyState still bare (:264); chips now scroll rows (:187-238) |
| F-352 | verified already fixed on main | y | Group name now in BackHeader (CommunityGroupScreen.js:698); lowercase enum mapped to 'invite only'/'open' phrase in the label line (:77-84) |
| F-353 | needs production build | y | Umbrella of patterns F, G, H: disabled buttons without reasons (CommunityGroupCreateScreen.js:164) and bare empty cards persist |
| F-355 | needs production build | n | Automatic posts still default on after one confirmation (lib/community/firstPost.js:1-22); a privacy default decision, unchanged |
| F-356 | verified already fixed on main | n | migrate_192_community_posts_withheld_under_flag.sql exists and CLAUDE.md:44 records it applied 2026-10-15 (founder 'against production 192') |
| F-357 | needs production build | n | Still polling, no realtime: POLL_MS 20000 (CommunityConversationScreen.js:70) and GROUP_CHAT_POLL_MS 20000 (CommunityGroupChatScreen.js:52) |
| F-358 | needs production build | n | Legacy partner path still handled (navigation/RootNavigator.js:958-974); PARTNER_CHEER still in lib/notifications/budget.js:62 |
| F-359 | needs production build | n | No appeal or statement-of-reasons surface: grep 'appeal' in src/screens finds nothing; CommunityModerationScreen.js has only action sheet |
| F-360 | needs production build | n | could not confirm from code: flakiness under load needs a run; test still asserts REGION.todayLineText (HomeScreen.d231Today.test.js:1178) |

### AX: Accessibility (8 rows)

| F | Status | Sample | Evidence |
|---|---|---|---|
| F-361 | verified already fixed on main | y | Wells 44 dp plus 2 dp slop and tick 28 dp plus 6 dp side slop reach 48 dp: src/components/workout/session/SetRow.js:105-116, pinned in its SetRow.test.js |
| F-365 | needs production build | y | Well variant still borderSubtle on background (TextField.js:154), used at CommunityGroupCreateScreen.js:113 |
| F-366 | verified already fixed on main | n | Light-surface guards exist: text roles on every surface, status inks, borders 3:1 (styles/__tests__/theme.test.js:353-402) |
| F-367 | needs production build | n | No test renders the logger row at 2x font scale (no fontScale hit in SetRow.test.js); icon-only touch guard not present in components tests |
| F-368 | needs production build | n | colorBlindSafe still defaults to false (store/useAppStore.js:2427) |
| F-369 | needs production build | n | Tritanopia simulation covers only the four volume tones (theme.test.js:507-545); no record-colour versus warning figure recorded |
| F-372 | needs production build | n | Provisional kcal rendered (ProOnboardingScreen.js:3273-3275) from calculateNutritionTargets (:836-850); no ED-flag or calm-mode check seen in the gate |
| F-373 | needs production build | n | could not confirm from code: a verification gate on the cancelled LOC-405 Settings entry, not a code defect |

### PR: Engineering, tests and process (75 rows)

| F | Status | Sample | Evidence |
|---|---|---|---|
| F-374 | needs production build | n | Node versions still disagree: .nvmrc 20.19.4, CI 22.22.2 with --legacy-peer-deps (.github/workflows/main-ci.yml:52-56), engines >=20.19.4 (package.json:7) |
| F-375 | needs production build | n | Tests still use react-test-renderer in 346 files; scripts/paper-render remains Chromium only, no layout-geometry assertions |
| F-377 | needs production build | n | 30 ms bound still asserted (src/lib/__tests__/exerciseFuzzySearch.test.js:349); wall-clock tests unchanged |
| F-379 | needs production build | n | Guard test still reads nanoid source for 'bytes < 0' RangeError (src/__tests__/nanoidAdvisory.guard.test.js:71); dependency fix needs founder yes |
| F-380 | needs production build | n | Process item: source-reading guard tests still the pattern (guard tests under src/**/__tests__); no restructure done |
| F-381 | needs production build | n | screenshot-net.yml:63-65 still reads E2E_* secrets; no evidence of a run, workflows unchanged |
| F-382 | needs production build | n | Process gap: no on-device TalkBack, VoiceOver or large-text result recorded; could not confirm from code |
| F-383 | needs production build | n | fontScale only read from useWindowDimensions (hooks/useTheme.js:56); no developer text-scale toggle found (searched src for override names) |
| F-384 | needs production build | n | Label rule still error only for HomeScreen.js (eslint.config.js:279-310) and warn elsewhere (:159) |
| F-385 | needs production build | n | No stored render references or baseline; scripts/paper-render/README.md:35 still one dark persona set, light only for six screens (:86) |
| F-386 | needs production build | n | Harness still deletes its output folder (scripts/paper-render/shoot.js:104) and uses virtual-time budget (:78); font-face added (treeToHtml.js:804) |
| F-387 | needs production build | n | No design-token counts check in scripts/ci or main-ci.yml; not present |
| F-388 | needs production build | n | app.json:18 updates.checkAutomatically still NEVER; a founder decision |
| F-389 | needs production build | n | No per-build commit record in the repo; process item still open |
| F-391 | needs production build | n | Process gates (AC-0) for every screen change; not a code state, nothing to verify as done |
| F-392 | needs production build | n | CURRENT-APP-MAP.md:73,125 still say six tabs below a superseded banner (:3); TAB-INVENTORY.md:412 six tabs |
| F-393 | needs production build | n | docs/DESIGN_SYSTEM.md:46 still 'No social feed, no leaderboard'; docs/UI_FLOWS_LOCKED.md:9 still amber #F59E0B, no banner |
| F-394 | needs production build | n | could not confirm from code: decision-register contradictions need a ruling; CLAUDE.md still carries two version-bump rules |
| F-395 | needs production build | n | RootNavigator.js:60 still 'all eighty screens'; ActiveWorkoutScreen.js:247 still 'three stacks' |
| F-396 | needs production build | n | mesocycle.js:31-34 still holds the 5-week MESO_SCHEDULE; LoginScreen.js and four billing screens still on disk |
| F-397 | needs production build | n | could not confirm from code: boot stage overlap is unmeasured; the plan is to measure first |
| F-398 | needs production build | n | Founder decisions F-1 to F-8 are open; nothing in code records answers |
| F-399 | needs production build | y | AvoidedMovementsScreen.js:115-118 still the 'live under' jargon link; screen is read and remove only (:86,166) |
| F-400 | needs production build | n | One-off builder still saves via template prompt on the summary (WorkoutSummaryScreen.js:1412-1421, BuildWorkoutScreen has no save-as-plan) |
| F-401 | needs production build | n | Generator still overrides landmarks separately from display (lib/algorithms.js:28-36 note, lib/planEngine.js); no explanatory line added |
| F-402 | needs production build | n | Step 2 header still passes onBack only in coaching mode (ProOnboardingScreen.js:2558) |
| F-403 | needs production build | y | Step 2 still one long screen (ProOnboardingScreen.js:2573-2760), no change to hint structure seen |
| F-404 | needs production build | n | StartChoiceScreen.js:77 still replaces itself with ProOnboarding when a draft has answers |
| F-405 | needs production build | n | History menu still has 'View in Plans' beside Repeat as-is (WorkoutHistoryScreen.js:424-425); no Repeat on summary found |
| F-406 | needs production build | n | Heatmap doors still conditional: PlansScreen.js:1626 (hasData) and ConsistencyScreen.js:255 (blockProgress.length > 0) |
| F-407 | needs production build | y | Lift charts still TREND_WINDOWS '1M 3M 6M Y' (lib/chartWindows.js:25-30), weight uses words (:34-41) |
| F-408 | needs production build | y | ConsistencyScreen.js:206-291 unchanged: multiple stacked sections; RecoveryScreen.js:34-52 still a thin wrapper |
| F-409 | needs production build | n | Verification list for new-design builds; not a code change, items unchecked |
| F-410 | needs production build | n | InfoTooltip.js:13,60 size 14 with hitSlop 15 = about 44 dp, under 48 |
| F-411 | needs production build | y | SegmentedControl.js:55-57 paddingVertical sm+2 on an 18 px line, no hitSlop, about 38 dp tall |
| F-412 | needs production build | n | ManualBuilderScreen.js:1475,1490 icons 14-16 with hitSlop T/B 12 L/R 8, still under 48 dp |
| F-413 | needs production build | n | SessionSheets.js:1001,1012 hitSlop 8 on a 28 box = 44 dp, not 48 |
| F-414 | needs production build | n | could not confirm from code: no reduceMotion reference at the flash (ActiveWorkoutScreen.js:3525-3527); check still needed |
| F-415 | needs production build | y | not present: no per-muscle banded gauge in VolumeHeatmapScreen.js or components (searched band, gauge names); only BodyDiagramHeatmap |
| F-416 | needs production build | n | Standing quality rule with no enforcement in code; layout-geometry assertions not present |
| F-417 | needs production build | n | Founder verdicts; Recovery now has per-muscle readiness cards (components/ReadinessCards.js:304) but no verification of the rest |
| F-418 | needs production build | y | RoutineDetailScreen.js:1278,1575 header 'Edit workout', :1326 'Start this workout', :1554 red trash icon still visible |
| F-419 | verified already fixed on main | y | countsLine now has screenPadding inside the band (ChallengeScreen.js:287, style :376) so it aligns with the inner padding |
| F-420 | needs production build | y | Hero still shows draw lines plus thresholds line (ChallengeScreen.js:200-229; lib/challenges/display.js:143-153) |
| F-421 | needs production build | n | could not confirm from code: the five-moment haptics rule was never built; haptics unchanged (lib/haptics used at ActiveWorkoutScreen.js:5841) |
| F-422 | needs production build | n | Deprecated gold, silver, bronze still in theme (styles/theme.js:132-134, 265-267) and referenced in Card.js, Sparkline.js, WorkoutSummaryScreen.js |
| F-424 | needs production build | y | Hand-written plurals persist (CommunityGroupScreen.js:84, VolumeHeatmapScreen.js:512); mixed unit and format styles not unified |
| F-427 | needs production build | y | BackHeader 'Create workout' (BuildWorkoutScreen.js:320) still over button 'Start blank workout' (:480); subtitle added at :329 |
| F-428 | needs production build | y | Hint still 'Stops by itself at 90 s' (lib/clips/rules.js:291) beside Length '90 s' (ClipCameraScreen.js:1147); Countdown/Length fragments remain |
| F-429 | needs production build | y | 'Add something' still the CTA (HowYouTrainScreen.js:1269) and wizard title (HowYouTrainAddScreen.js:520) |
| F-430 | needs production build | y | PlanUpdateScreen.js:630 says goal set on Coach tab, :633 'Update goal and phase' first; overline label '(optional)' at :640 |
| F-431 | needs production build | y | Rows still say 'N sets so far this week' (VolumeHeatmapScreen.js:512); groupLabel overline caps at :1038 |
| F-432 | verified already fixed on main | y | Per-muscle rows now carry percent and status word (components/ReadinessCards.js:304-335); 'estimated recovered now' and 'Show details' strings no longer in screen code |
| F-433 | needs production build | y | Header 'What changed' (GoalChangeSummaryScreen.js:233) over hero 'Goals updated' (:239); success-toned Card still used (:236) |
| F-434 | needs production build | y | WellbeingCheckScreen.js:111 'stored only on this device' versus :181 'Only the overall result is saved'; hint below button (:162-172) |
| F-435 | needs production build | y | Join disabled with no reason (ChallengeJoinScreen.js:404); lib/challenges/copy.js:39 still 'earns free for life'; '(with coaching)' at :339 |
| F-436 | needs production build | y | Counters still '0/40' (CommunityGroupCreateScreen.js:117,130); Create disabled alone with no hint (:163-164) |
| F-437 | needs production build | y | Title still `${groupName} members` (CommunityGroupMembersScreen.js:212) and EmptyState bare (:207) |
| F-438 | needs production build | y | Headings still end with periods (CommunityRulesScreen.js:50-73); intro still in a Band (:260-263) |
| F-439 | needs production build | y | 'Optional' still thrice (CommunityGymAddScreen.js:198,201,211) and Add gym disabled with no hint (:226-227) |
| F-440 | needs production build | y | Each door in its own Band with no gap (CommunityFindPeopleScreen.js:226-232); Band has no margin (components/community/Band.js) |
| F-441 | needs production build | y | Title 'Nobody here yet' (CommunityPeopleListScreen.js:256) with zero-state text repeating it; EmptyState bare |
| F-442 | needs production build | y | CONVERSATION_CLOSED_LINE printed in empty list (CommunityConversationScreen.js:528) and again below (:563); header now uses the name (:461) |
| F-443 | needs production build | y | could not confirm from code: composer is after the list (CommunityGroupChatScreen.js:315) but placement needs a device render |
| F-444 | needs production build | y | Save password disabled only while saving (SetNewPasswordScreen.js:97), not when fields are empty |
| F-445 | needs production build | y | Jargon persists: SnapshotsScreen.js:156 'database', ImportScreen.js:197 'unmatched exercises', CreditsScreen.js:55 'OFF's API' |
| F-446 | needs production build | y | Steps renumbered (ProSetupCompleteScreen.js:340), but 'so Coach can make' (:332) and 'switch to Calm' (:464) vs Calmer coaching remain |
| F-447 | needs production build | y | Edit workout cards still carry four icons beside text (RoutineDetailScreen.js:1554 region); pattern E not systematically fixed |
| F-448 | needs production build | y | Disabled main buttons without reasons persist: CommunityGroupCreateScreen.js:164, CommunityGymAddScreen.js:227, ChallengeJoinScreen.js:404, WellbeingCheckScreen.js:162 |
| F-450 | needs production build | y | Card padding defects not systematically fixed; ChallengeScreen footnote fixed (:287) but pattern I screens 085/086 not verified |
| F-451 | needs production build | y | Robotic copy persists: HowYouTrainScreen.js:1269, PlanUpdateScreen.js:630, CreditsScreen.js:55 |
| F-453 | needs production build | n | not present: no prompt-priority rule or single prompt slot in WorkoutSummaryScreen.js (searched prompt, slot, priority, share-days) |
| F-454 | needs production build | n | Build never started; no prompt-row large-text handling to verify in code |
| F-455 | verified already fixed on main | y | TextField idle edge is neutral t.colors.border, primary only when focused (src/components/TextField.js:150-156); scoped to TextField, other inputs not checked |
| F-456 | needs production build | n | ManualBuilderScreen.js:332-333 still preselects goal 'hypertrophy' and 4 days |
