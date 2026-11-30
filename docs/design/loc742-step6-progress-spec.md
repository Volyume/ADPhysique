# LOC-742 build step 6 (LOC-811): Progress tab, the approved plan section

Verbatim from `git show loc742-plan:docs/design/stage2-implementation-plan.md` (commit b8a0a885a), section 3, Step 6, and the section 1 rules it depends on. The build record for this step; the approved plan stays authoritative.

## Section 1 rules (extract)
## 1. Rules for the whole build

1. **Safety is restyled, never changed.** Gates, floors, withheld figures and Beat UK signposting stay as the code has them (CLAUDE.md section 2). A build step touching `nutritionEngine.js`, `edPatternDetector.js`, `wellbeing.js`, `weeklyCoach.js`, `coachApply.js`, `safetyState.js` or the consent gate in `RootNavigator.js` is out of scope; if a screen needs it, STOP and ask. Every restyled safety surface keeps its existing test file green and gains a state-matrix test (calm, open flag, failed read, positive screening score, as S15 lists).
2. **Presentation only.** No schema, sync, engine or billing change. The dormant billing screens stay unregistered and undrawn.
3. **The preview kit is the reference, not the code to ship.** Production reuses the existing components, restyled (table in section 3, step 2). `src/preview/` stays isolated (`previewIsolation.guard.test.js`) and nothing in production imports it.
4. **One screen group per merge.** Each step is a small commit set that passes `npm run lint && npm test`, is lead-reviewed and merged the same session (CLAUDE.md section 2). Builds, version bumps and What's new entries are the founder's call, not part of any step.
5. **British English, no em dash**, calm voice, no new dependency (Inter, `react-native-svg` and React Navigation are already in the app).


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

