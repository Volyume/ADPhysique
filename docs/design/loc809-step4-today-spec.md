# LOC-809: Step 4 (Today) build spec

Verbatim extract of the approved plan (`git show loc742-plan:docs/design/stage2-implementation-plan.md`, tag loc742-plan, commit b8a0a885a): section 1 rules and the Step 4 section, plus the owner rulings given on LOC-742 (30 Nov). Authoritative text is the tag; this file exists so the build can cite it.

## 1. Rules for the whole build

1. **Safety is restyled, never changed.** Gates, floors, withheld figures and Beat UK signposting stay as the code has them (CLAUDE.md section 2). A build step touching `nutritionEngine.js`, `edPatternDetector.js`, `wellbeing.js`, `weeklyCoach.js`, `coachApply.js`, `safetyState.js` or the consent gate in `RootNavigator.js` is out of scope; if a screen needs it, STOP and ask. Every restyled safety surface keeps its existing test file green and gains a state-matrix test (calm, open flag, failed read, positive screening score, as S15 lists).
2. **Presentation only.** No schema, sync, engine or billing change. The dormant billing screens stay unregistered and undrawn.
3. **The preview kit is the reference, not the code to ship.** Production reuses the existing components, restyled (table in section 3, step 2). `src/preview/` stays isolated (`previewIsolation.guard.test.js`) and nothing in production imports it.
4. **One screen group per merge.** Each step is a small commit set that passes `npm run lint && npm test`, is lead-reviewed and merged the same session (CLAUDE.md section 2). Builds, version bumps and What's new entries are the founder's call, not part of any step.
5. **British English, no em dash**, calm voice, no new dependency (Inter, `react-native-svg` and React Navigation are already in the app).

### Step 4. Today
Home layout, next-workout states (the next-workout markers of review item 9 are on Train, so they are built in Step 5; Today reuses the same part), "Needs you" line kinds, Workout options sheet (S6), weigh-in prompt and sheet, Community icon with badge, loading, offline and failed-save states (S11), long names (S10).
- Review items: one action per row, no chevron beside a "+" action (7); the same workout name on Today and Train (8); safety states drawn as code does (S15 table, Today rows 1 and 2). Review item 6's three undrawn safety surfaces are not on Today: they belong to Steps 6 and 8.
- Items 46 and 50 (round 3): the plan-rebuild banners (`PlanRebuildNote` and the rebuild choice) lose the amber fill and the underlined link and become the plain attention row with its action and a chevron, the same pattern as "Needs you" lines. The "Set up coaching" offer is secondary, so **Start workout is the only dark button on Today**. Item 47: one active programme prints one name on every surface. The test is in Step 5, where Train, Plan detail, the mesocycle view and the plan library are built; Today and the mini bar are covered there too.
- Guards: all 22 `HomeScreen.*.test.js` (`HomeScreen.d231Today` is rewritten in Step 3), `HomeChangeWorkoutSheet*`, `HomeBlockShapeSheet`, `PlanRebuildNote`, `HomeCommunityTodayRow`, `HomeCommunityIntroCard`, `HomeScreen.stateMatrix`, `nextSession.surfacesAgree`, `lib/safetyState.test.js`.
- New: loading, offline and failed-save render tests; a source guard that one primary button exists per screen (covers 50); a test that no "needs you" or rebuild line has a filled background or an underlined action (46); the S15 matrix for Today (rows 1 and 2 of the table, silent weigh-in line under calm, flag and screening).
- Pictures: Today default, the safety frames, long names, plan-rebuild and offer-coaching frames; changed screens only.


## 6. Verification for each step

- Commands: `npm run lint`, the step's guard files by name (`npx jest <path>`), then `npm test` over the whole tree before the merge. `npx tsc --noEmit` runs with lint at Step 11. `npm run release:check` at Step 11 only.
- Clip check: `scripts/paper-render/clipCheck.js` (LOC-800) over each changed screen at 360 wide with 2.0x text; zero hits is the bar, with a 1 px tolerance.
- Large text: one render per changed screen at 360 wide, 2.0x (`PAPER_RENDER_WIDTH=360 PAPER_RENDER_FONT_SCALE=2`), compared with the approved sample frame. Pictures judged by the reviewer, not by the builder.
- Device checklist per step (CLAUDE.md "Testing on device"): numbered steps with expected results on a physical Android phone from an EAS build; ED-safety cases (calm mode, open flag, positive screening, weigh-in, food, notification) wherever a step touches weight, food or reminders; one pass at the maximum accessibility text size. Not run by the builder, and no build is started without the founder's go.
- Not verified by any of the above: tapping and animation on a device, TalkBack and VoiceOver reading order, dark or accessibility palettes (D1), and the iOS layout.

## CEO ruling on LOC-825 (1 Dec 2026), verbatim

**CEO ruling: A1 B2 C2 D2 E1. Week/block-complete heroes keep today's wording (confirmed).**

- **A1, keep the inline weigh-in entry.** Restyle it to the frame's look (last weight shown, one "Save weight" action).
- **B2, "Log food" row with no figures.** It shows in every state and opens the diary.
- **C2, the two rings** from data Today already loads. The weigh-ins ring is hidden in every withheld state (calm, open flag, failed read, positive screening score), exactly as the evidence pane does now. No new data reads.
- **D2, "Latest review" and "Next check-in" rows.** Suppression for Latest review: in any withheld state, show the row title and date only, with no figures or quoted coach text. Next check-in shows as now.
- **E1, no Last workout row on Today.** D231 moved it to Train (Step 5).
