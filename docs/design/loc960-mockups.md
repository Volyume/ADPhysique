# LOC-960 piece 1: History & Records panel mockups

Written 2026-12-05 by builder-sonnet-3 on LOC-969. Authority: the `plan` document on LOC-960 (revision 2, decisions D1 to D8). Method and report shape follow `docs/design/LOC-757-suggestion-renders.md`. **No file under `src/` was changed.** 36 pictures: every group at 360 and 412 dp wide, device scale 2 (720 and 824 px wide); the card also at the phone's largest text size (2.0x).

## Premise changed since the plan was written (read this first)

The plan was audited at `280f95e8a`. Main is now `ad4a66da3`, which carries the rebuilt logger (LOC-863, `019969cc0`). Observed in the code:

- `ExerciseSection` is no longer used by `ActiveWorkoutScreen.js`; it appears only as text in guard tests. The heading is `src/components/workout/session/ExerciseHeader.js`, used at `ActiveWorkoutScreen.js` 6619-6627: the name (tap opens the guide), a "More" menu, the prescription, then a record row "Best set 72.5 kg x 8 | History".
- There is **no info icon** and no "active section header row" with one. The guide opens from the name tap and from the More menu.
- A **History text action already exists on the card** (`volyume-tool-history`, `ExerciseHeader.js` 82-90), opening the current History/Records sheet. So the 8 Oct 2026 ruling that the plan asks the owner to reverse has in effect already been overtaken in the approved Stage 2 logger.
- The LAST column heading is in `SetTable.js` (line 124) and is plain text. At 1.3x text and over the table restacks and the heading is not drawn at all (`SetTable.js` 33-34: each row shows its own "Last 70x8" line); I rendered it at 2.0x.

So picture group 1 draws what the code supports: the existing History action gains the history glyph (no extra height), and the LAST heading becomes a tap target at normal text sizes. I did not invent an info icon. Whether the plan's owner section should be reworded is for ceo-fable-1.

## Revision 2 (5 Dec 2026, after the review by reviewer-opus-1)

Each "must fix" in the review of `6d2483bd5`, and what was done:

1. **P09a assisted values.** The cards now agree with the table and with `detectPR`; the rule each card uses is in the table row.
2. **Metric switch claim.** The false "fits one row" claim is gone. The switch is drawn with the tick (the shared chip grammar); at 360 "Session volume" wraps to a second row, and the doc says so.
3. **LAST heading underline.** Redrawn in the `TextAction` look. Hit area: 80 x 48 dp target between y 202 and 250, clear of the record row (ends y 200) and the first inputs (start y 251), measured above.
4. **Existing Records content.** The toggle, the "Most reps at this weight" row and the "Best reps at each weight" table are drawn kept in P06, P07, P09a, P09b and P10a. Their removal is put to the owner as a question rather than drawn as the only version.
5. **P07 chevron.** None on the "Just now" row.
6. **P07 margin.** Table rows are inset inside the page side; the highlighted row stays on it.
7. **Dialogs and glyphs.** The open points say the app's confirm is `appAlert` with a red `destructive` style, so the drawn card is a new dialog or a new variant. Undo has its own glyph.

Not re-checked in revision 2: the 412 frames were not all looked at, `clipCheck.js` was not run, and the banned-word script was run again over every rebuilt frame (no hits in 1,454 text lines, which include the real logger and Settings text). The 18 unchanged pictures were not redrawn: P01 before and 2.0x frames, P02, P04, P05, P08, P11a and P11b.

## Revision 3 (5 Dec 2026, after review 2 by reviewer-opus-1)

- **A. Two rep tables disagreed (P06, P07, P10a).** The three-month table is now built the way `exerciseHistory.js` builds it (90 days back from the harness clock, newest set wins a tie): 65 kg x 10 on Mon 22 Jun, a 62.5 kg row, no 60 kg row. P09a was already consistent.
- **B. "Most reps at this weight" (P06, P07, P10a).** Now 70 kg x 8, Mon 14 Sep, the weight in the next set's box in the card pictures; the assumption is stated in the table row. P09a's card is called out as a new rule.
- **Doc correction.** The LAST heading hit area is about 110 x 48 dp, not 80 wide.
- Redrawn: P06, P07 and P10a at 360 and 412 (names end `-r3`). The other 30 pictures are unchanged from revision 2. Not re-checked: every 412 frame, `clipCheck.js`, any device.

## Measured heights (group 1)

Measured in Chromium with `getBoundingClientRect` on the real render, CSS px:

| Width, text size | Record row before | Record row after | Whole page before | Whole page after | LAST heading box |
|---|---|---|---|---|---|
| 360, 1.0x | 36 | 36 | 915 | 915 | 80 x 18 (was 80 x 17), table header row 32 before and after |
| 412, 1.0x | 36 | 36 | 915 | 915 | 80 x 18 (was 80 x 17), table header row 32 before and after |
| 360, 2.0x | 93 | 93 | 1298 | 1298 | not drawn at 2.0x |
| 412, 2.0x | 93 | 93 | 1238 | 1238 | not drawn at 2.0x |

**Hit area of the LAST heading (revision 2).** The visible label is 80 x 18 dp at y 217 to 235 (360 and 412). A 48 dp target centred on it is what `hitSlopFor(18)` gives (`Press.js` 25-28: 15 dp on all four sides, so about 110 wide by 48 high). Vertically it runs from y 202 to 250. The record row above ends at y 200, and the first set's inputs start at y 251, so the target touches neither neighbour; there is no room for a taller slop. Horizontally the extra 15 dp overlaps only the non-interactive "Set" and "kg" headings. The build wraps the label in `Press` with `hitSlopFor(18)` (the design system's rule 7), and a test should pin that the target stays between those two rows.

The after is exactly as tall as the before at every width and text size: the glyph sits inline in the existing action. At 2.0x the action already wraps under "Best set" in the real app, and still does. No header text is clipped at 2.0x (checked by looking at the 360 and 412 frames; I did not run `clipCheck.js` on these edited frames).

## Results

| Group | Files | What changed from the base | Rendering artefact or note |
|---|---|---|---|
| 1 Card, today and with the shortcut | [P01-card-before-360](/api/attachments/d68dffa9-c891-4875-afaa-1f07b8f27505/content)<br>[P01-card-before-412](/api/attachments/8b49d3d7-4f18-46ca-8558-35becfe389e9/content)<br>[P01-card-after-360-r2](/api/attachments/be0da49e-25b9-46c0-8e80-64a128ee6d28/content)<br>[P01-card-after-412-r2](/api/attachments/895e9da4-c963-439a-abea-b42be7b1629a/content)<br>[P01-card-before-360-text2x](/api/attachments/623dc067-eea5-49d7-9d90-aba91a35a562/content)<br>[P01-card-before-412-text2x](/api/attachments/10d9e6f9-ba0d-405e-9dee-bdbdd10a1f11/content)<br>[P01-card-after-360-text2x](/api/attachments/8d9d96f4-37b8-4101-be66-4b2e0e6f4587/content)<br>[P01-card-after-412-text2x](/api/attachments/893d76fe-701c-4723-909d-17b12f691c4f/content) | Before = the real logger (`ActiveWorkoutScreen`) rendered by `scripts/paper-render` (redesign on, light, 360 and 412 wide, text size 1.0 and 2.0). After = the same HTML with two edits: (a) a 16 px history glyph (clock with a return arrow, stroke 1.7, ink) placed in front of the existing "History" action in the record row; (b) the LAST column heading drawn as a tap target in the kit's `TextAction` look, the same as the "History" action beside it (14 px semibold ink, no underline), instead of the muted 12 px label. Revision 2: the first version drew it underlined, which the redesign rules out. The info icon of the brief does not exist on current main (see "Premise changed" below), so nothing is kept or drawn for it; the name tap and the More menu are untouched. At 2.0x (from 1.3x) the table restacks and has no LAST heading, so (b) cannot be drawn there; only (a) is. | The test persona's numbers (Barbell Row, 70 x 8, 72.5 x 8) are the harness's synthetic data. "6-10" breaks onto two lines in the reps box at 360 wide in the real render, before and after alike. At 2.0x the header row ("Exercise 2 of 6" and the clock) wraps in the real app, before and after alike; nothing is cut off. Icons keep their fixed size at 2.0x, as in the app. |
| 2 Guide tab | [P02-guide-tab-360](/api/attachments/328a6086-4e88-47c4-9302-80ee923ee3f0/content)<br>[P02-guide-tab-412](/api/attachments/f5204346-6687-4da0-801e-1bb66104a7a4/content) | New sheet: title, then the three-way switch with three choices, Guide, History and Records, with Guide selected (the app's redesigned `SegmentedControl`: selected label ink and semibold with the 3 px amber marker, others muted, hairline beneath). Content is today's exercise sheet from `SessionSheets.js` 1029-1202 for this exercise: "Back · Barbell", "3 sets of 6-10 reps", then Setup, Execution and Watch with the exercise corpus's real text for Barbell Row (Bent Over) (`exerciseCorpus/families/barbell.js` 227-241). | Hand-drawn HTML, not rendered from the component. The conditional blocks of the real sheet ("Adjusted today", "Eased for today", a plan note) are not drawn; they appear only in those states. |
| 3 History tab, rich | [P03-history-rich-360-r2](/api/attachments/6ef363a2-bd57-4f93-b982-67b5222da8b0/content)<br>[P03-history-rich-412-r2](/api/attachments/6a6da5ac-3c6c-412a-979f-0c2365d12693/content) | Last session first (date, "3 working sets", every working set as a chip, a note), then Progress: the metric switch with three choices, Estimated max, Heaviest and Session volume (shown because there are 3 or more sessions; 9 here), the graph, then Previous sessions with one expanded (its sets as chips) and "Show earlier sessions". Chips are the house chip, so a tap on a set still fills the logger as today; the session's best set keeps the ink ring it has today. | Graph is hand-drawn SVG that follows `VolyumeChart`'s elements (dashed hairline rules, 11 px axis labels, line, one dot per session) but is not rendered by it; the latest dot is the amber marker. The switch uses the shared chip grammar (selected: tick, ink edge, semibold ink label); at 360 wide "Session volume" wraps to a second row, which is what the grammar gives (it fits on one row at 412). Revision 2: the first version dropped the tick and wrongly said that made it fit. Picture is the whole sheet unscrolled, so it is taller than a phone (1337 px at 360, 1298 px at 412); on a phone it scrolls. |
| 4 History tab, thin | [P04-history-thin-360](/api/attachments/3f021bc2-8dbe-4998-99ff-0cdacdc2baee/content)<br>[P04-history-thin-412](/api/attachments/bc36db43-717f-4a24-8617-c13db65fca54/content) | Two sessions only: the last session, then in place of the graph the line "Not enough sessions for a graph yet" with "A graph appears once you have three sessions." under it, and one previous session. No metric switch. | I used the plan's wording; the design system has no empty-graph line of its own (its only empty lines are "Nothing logged yet" and the app's "No sets..."). |
| 5 History tab, empty | [P05-history-empty-360](/api/attachments/344a3a0c-1307-430b-b0f5-d3fb77e07d3f/content)<br>[P05-history-empty-412](/api/attachments/1ce080d3-3174-445d-beeb-8bf93548ee10/content) | First time: "No sessions yet for this exercise" with "After this workout, your sets will show here." No last session, graph or list. | Today's wording is "No sets logged yet for this exercise." (`HistorySheet.js`, pinned by `HistorySheet.test.js`); the build piece updates that test. |
| 6 Records tab, rich | [P06-records-rich-360-r3](/api/attachments/262b3d9a-6716-4869-971a-8021ef7514c4/content)<br>[P06-records-rich-412-r3](/api/attachments/0d39e749-e158-482a-a760-ede8657f8a30/content) | Revision 2 keeps what today's Records tab already has. Top: the Lifetime and 3 months toggle (the app's radio chips). Then four compact cards: Heaviest weight, Most reps at this weight (today's row), Estimated max and Best session volume. Revision 3: "Most reps at this weight" is the best reps at the weight in the next set's box (`ActiveWorkoutScreen.js` 6059 passes `currentSet.weight`; `exerciseHistory.js` 127-134), which is 70 kg in the logger of the card pictures, so it reads 70 kg x 8, Mon 14 Sep; the line "At 70 kg, the weight in your next set" is added copy that says so, and P07 and P10a assume the box still holds 70 kg. Both rep tables now follow their producers: the three-month table lists sets from Fri 19 Jun (90 days before the harness clock of Thu 17 Sep), heaviest first, newest set winning a tie (`exerciseHistory.js` 282-320), so it shows 65 kg x 10 on Mon 22 Jun like the lifetime table, and leaves out 60 kg x 12 on Mon 8 Jun, which is older than the cutoff. Each card: each label, figure and date; Estimated max carries "Worked out from your best set, not a weight you lifted". Then "Best weight at each rep count": rows for 5, 8, 10, 12 and 15 reps with weight, the workout date and a chevron (tap opens that workout in History); 15 reads "No set yet", never a zero. Under it, unchanged from today, "Best reps at each weight" (last three months; a tap fills the logger through `onUseSet`). Footer: "Reset records for this exercise" with one line saying history is kept. The toggle governs the cards; the existing table is always three months, as today; the new rep table is lifetime (D2). | The first version dropped the toggle and the existing table without asking; revision 2 draws them kept and puts the removal to the owner as a question (open points). The new rep table rows are inset 8 px inside the page side. Dates are the harness's (clock 17 Sep 2026). |
| 7 Records tab, from the PR banner | [P07-records-highlighted-360-r3](/api/attachments/e2841151-e9fe-4f37-8f86-830a0e91739b/content)<br>[P07-records-highlighted-412-r3](/api/attachments/3dcd8005-c9b3-4840-a257-9f939b5c1d23/content) | Same tab, opened from the PR banner. One line at the top names the record: "You just set a new heaviest weight: 77.5 kg, up from 75 kg." The matching card has an ink edge, a tick and "New record", the amber-tint attention background, "Just now" and the one it replaced; the 5-rep row is highlighted the same way, and the new 77.5 kg row heads the existing three-month table. Revision 2: the "Just now" row has no chevron (today's workout is not in History yet, so there is nowhere to open), and the highlighted row now stays inside the page side. | Records count today's logged sets (founder ruling 2026-08-23, `ActiveWorkoutScreen.js` 6053-6057), so "Just now" is correct before the workout is saved; History does not. |
| 8 Records tab, empty | [P08-records-empty-360](/api/attachments/6236577f-5e70-47b1-b681-b342c188fba9/content)<br>[P08-records-empty-412](/api/attachments/d87f7c39-835b-4b5a-9fac-6d997b4b3dd6/content) | "No records yet" with "Log a set and your records start here." No cards, no table, no reset footer (nothing to reset). | None. |
| 9a Records, assisted exercise | [P09a-records-assisted-360-r2](/api/attachments/31b3df3e-5c12-4d1b-b498-f1ab1e91dec6/content)<br>[P09a-records-assisted-412-r2](/api/attachments/40282555-f96c-45f7-a181-c859f79adf0c/content) | Assisted Pull-Up (Machine). Revision 2: the cards now agree with the table and with `detectPR`. "Least assistance" is the lowest assistance over all eligible sets (`detectPR` `lowestAssistance`), here 25 kg assistance x 5 on Mon 3 Aug, the same set as the 5-rep row; "Most reps at one assistance" is the highest rep count at any single assistance (the `most_reps_at_weight` branch), here 12 reps at 40 kg assistance on Mon 8 Jun, the same set as the 12-rep row. This card is a new rule put to the owner, not today's behaviour: today's row is the best reps at the weight in the next set's box, and `detectPR`'s `most_reps_at_weight` branch only compares against the same assistance. The toggle and a "Best reps at each assistance" table are kept as in the weight view. No Estimated max and no Session volume; one line says why. Rep table is "Least assistance at each rep count". Follows `detectPR` (`algorithms.js` 483-525): on an assistance machine less is stronger, there is no estimated max and no heaviest-weight record; `liftProgress.js` leaves the estimated-max series empty and the volume lens does not count assistance. | The plan leaves the assisted rep table open. This is the most honest option I could find and is flagged for decision. Placeholder exercise name. |
| 9b Records, bodyweight (reps only) | [P09b-records-bodyweight-360-r2](/api/attachments/c972db2d-f02a-4b12-a152-3fc27862e65c/content)<br>[P09b-records-bodyweight-412-r2](/api/attachments/c7cccf36-36d6-4d66-a73b-ccc07b7392d4/content) | Push-Up. The toggle, then the app's existing reps-only rows as cards: Most reps in a set, Most reps in a session. No weight column, so no rep table; one line says so. | Weighted bodyweight (added weight) reads like any weight exercise and is not drawn separately. Placeholder exercise name. |
| 10a Reset, confirm | [P10a-reset-confirm-360-r3](/api/attachments/666c42b5-be94-46f5-bdb6-bb47e8b95cc7/content)<br>[P10a-reset-confirm-412-r3](/api/attachments/25696488-b9dd-462f-9f63-f364528aa9f3/content) | Records tab dimmed with the confirm dialog: "Reset records for this exercise?", "Records for Barbell Row (Bent Over) start fresh from now. Your history stays as it is and nothing you logged is deleted. You can bring the old records back from this tab." Buttons: Reset records (ink, 52 high), Cancel (outlined). | Drawn as a centred card at the sheet radius, in the design system's button hierarchy. The design has no red, so the action is not red. This is not the app's confirm: `appAlert` (`AppAlert.js`) draws a `destructive` button as red text and has about 65 callers. The build either adds a variant to `appAlert` or builds a new dialog; the owner is asked (open points). Records picture underneath is the revision 2 one, with the toggle and the existing table. |
| 10b Reset, after, with undo | [P10b-reset-after-undo-360-r2](/api/attachments/5e401a75-450d-424f-9217-fa78510ee5f7/content)<br>[P10b-reset-after-undo-412-r2](/api/attachments/28fd6821-2fc7-43ba-b5a7-fb5c44a8674e/content) | Records tab after a reset: a panel "Records start fresh from Thu 17 Sep" with "Show records from before the reset", then the empty state. Revision 2: the undo has its own glyph (an undo arrow); the first version used the same restart glyph as Reset. The reset footer is gone (nothing to reset). | None. |
| 11a Settings > Workout, row | [P11a-settings-row-360](/api/attachments/16b3f3b1-89ba-4f81-94e5-4fbed0b8b703/content)<br>[P11a-settings-row-412](/api/attachments/2df5ec4b-2f91-49fd-99a8-bed6ae592a8d/content) | Real render of `SettingsWorkoutScreen` with one new section after the rest settings: heading "Personal records" and a row "Reset all personal records" with a restart glyph, its explanation and a chevron. | The Session length chips are clipped ("60") in the real app render, before and after; not part of this change. 360 is the real, cramped layout. |
| 11b Settings, confirm | [P11b-settings-confirm-360](/api/attachments/8d355929-8efc-47f3-b95c-b0d27e742574/content)<br>[P11b-settings-confirm-412](/api/attachments/a4c44f56-54e9-456f-8e2f-9b17a90309d3/content) | Same screen dimmed with "Reset all personal records?", "Records for every exercise start fresh from now. Your workout history is kept and nothing you logged is deleted. You can undo this from the same place in Settings." Buttons: Reset all records, Cancel. | None. |
| 11c Settings, after a reset (extra, not in the brief) | [P11c-settings-after-reset-360-r2](/api/attachments/217ad367-20a1-4aa2-a05b-9988aaf2296b/content)<br>[P11c-settings-after-reset-412-r2](/api/attachments/82b38d83-a7a8-48ac-9642-f352cc3f44ee/content) | Where the undo lives for the all-exercises reset: the row's line reads "Records have started fresh since Thu 17 Sep..." and a second row "Show records from before the reset" appears, with the undo arrow (revision 2; it shared the restart glyph with Reset before). | Added because the plan says an undo exists "in the same place"; this shows that place for Settings. |

Sheet pictures include a grey strip at the top, "Sample values from the test persona, not a real person's records". It is my addition, not design intent. The dimmed screen above each sheet is the real logger render, cropped. Placeholder values: every weight, rep count, date and note is invented for the test persona ("Alex") that `scripts/paper-render` seeds; the harness clock is Thursday 17 Sep 2026, so "Mon 14 Sep" is last Monday. The note reads "Sample note: ...". No empty-state picture contains any value, zero or otherwise.

## Method

1. Chromium without root from `/tmp/loc649/env.sh` (`--disable-dev-shm-usage`, one Chromium at a time). `node_modules` linked from the LOC-396 install (git-ignored).
2. Real renders with `PAPER_RENDER_REDESIGN=1 PAPER_RENDER_THEME=light PAPER_RENDER_ONLY=ActiveWorkoutScreen,SettingsWorkoutScreen`, at `PAPER_RENDER_WIDTH` 360 and 412 and `PAPER_RENDER_FONT_SCALE` 1 and 2, then the harness's `shoot.js`. Four runs.
3. The card "after" and the Settings frames are those real HTML files edited by script (inserts only, listed in the table). Sheets and dialogs (groups 2 to 10, 11b) are **hand-drawn HTML** written for this piece from the tokens in `src/styles/theme.js` `redesignTokens` and the type roles in `docs/design/stage2-design-system.md` (Inter faces from `assets/fonts`, ink `#191B1E`, muted `#5C6269`, panel `#F4F5F5`, radii 12 / 10 / 18, amber only as the tab marker and the latest graph dot, `#FFF4DF` attention background, no red). They are not rendered from React components, so layout rules the real components apply (hit areas, text caps, `BottomSheet` height limit) are drawn by hand and not proved. Hit areas are drawn at 48 high.
4. Shot at device scale 2 with the harness's Chromium flags and gap crop, written to a scratch folder outside the repository, uploaded to LOC-969, then the scratch folder was deleted.

## Guard tests read

Read for their banned words and rules (the relevant blocks, not every line): `src/components/workout/session/__tests__/HistorySheet.test.js` (no `%`, plate, RPE or RIR in the sheet text; "Best estimated max" is pinned), `.../sessionSheets.guard.test.js` line 90 (source bans `plate`, RPE, RIR, `est max` and `est. max`, `e1rm`, `trophy`, em dash), `.../SetRow.test.js` 1016 and `.../SetTable.test.js` 498 (no `e1rm`, `1rm`, `est max`, plate, RPE, RIR), `.../RecordLine.test.js` (record words: "New estimated max", "New heaviest weight"), `src/screens/__tests__/loggerVisualArchitecture.guard.test.js` (no "Est. max", no trophy on a log control), `ActiveWorkoutScreen.usability.guard.test.js` 281 and `loggerHeaderCohesion.guard.test.js` 125 (routine estimated-max copy kept off the logger). I listed every test file that names the four files (about 100) and searched them only for those banned words; I did **not** read `campaign5.firstUse.test.js` (header tap opens the guide through `setShowExecution(true)`) or the other guards in full. Every drawn string was then checked by script against `plate|RPE|RIR|est max|e1rm|1rm|trophy|%|em dash|en dash` and a short US-spelling list: no hits in 173 distinct strings (this includes the real logger and Settings text). "Estimated max" is used because the existing sheet and `RecordLine` already use it and the guards ban only the short forms.

## Open points the pictures put to the owner

- The card shortcut and the reversal: see "Premise changed". The History action is already on the card; the picture only adds the glyph. Glyph: the redesign kit's `Icon` has no history glyph (it has `trendUp`); the build would need an Ionicons fallback or a new glyph. Alternative: the chart glyph `trendUp`.
- LAST heading as a tap target is drawn in the `TextAction` look (semibold ink, no underline). From 1.3x text upward the heading does not exist, so that entry point is absent there; the History action is the entry at 2.0x.
- Rep records: drawn as "exactly that many reps" (D2 says best weight per rep count 1 to 20, which reads that way). The alternative, "that many reps or more", gives a table where weights only fall as reps rise. Flagged for decision; the sentence under the heading would change.
- Rep-record rows always list 5, 8, 10, 12 and 15 and show "No set yet" for a count never lifted. The alternative is to list only counts with a record.
- **Owner question, existing Records content.** Today's Records tab has a Lifetime and 3 months toggle, a "Most reps at this weight" row, and a "Best reps at each weight" table whose rows fill the logger. Plan D1 says the sheet becomes the new bodies and does not say those go, so P06 and P07 draw them kept (toggle governs the cards, the table stays three months, the new rep table is lifetime). Removing the toggle or the old table would shorten the tab a lot; that is for the owner to choose, and I have drawn only the kept version because the plan does not authorise a removal.
- The metric switch uses the shared chip grammar with the tick, so at 360 wide "Session volume" wraps to a second row. The alternative the design system also allows is the kit's segmented switch (underline marker, three equal segments), which fits one row at both widths; not drawn.
- Reset dialogs: Reset is the ink primary button and Cancel is outlined, because the design has no red; the safer alternative is Cancel as the primary. The app's own confirm, `appAlert`, draws a `destructive` button as red text, so these dialogs are either a new `appAlert` variant or a new dialog (about 65 callers use `appAlert` today). Which one is the owner's choice. The undo and the reset have different glyphs (undo arrow, restart arrow).
- Settings: the row sits in its own section "Personal records" after the rest settings. It could instead be the last row in the existing panel.
- Assisted exercises: no estimated max, no volume, least-assistance records (group 9a).
- History and Records use different bases by existing rule: Records include sets logged today, History lists previous sessions only. The pictures follow that.

## Not drawn, and why

- The Guide, History and Records tabs at 2.0x text: the brief asks for the card only. The switch labels are capped at 1.15x by `fontScaleCaps`; nothing here proves the sheets at 2.0x.
- A weighted-bodyweight (added weight) exercise, duration and distance exercises: they use the existing per-kind rows and are not part of the brief.
- The History tab opened from the LAST heading (focused on the last session) and the Records tab scrolled to a tapped workout: same screens as groups 3 and 6 with a different scroll position.
- The toolbar History button: the plan keeps it pointing at the same panel; there is no toolbar History button in the redesigned logger on main, so nothing to draw.
- Motion, haptics, screen-reader names and the sheet's drag-to-close: pictures only.
- Dark, high-contrast and colour-blind palettes: light only, as decided on 30 Nov.
- Any check on a device: none was done. Nothing was built.

## Picture checksums (first 12 characters of sha256)

```
P01-card-after-360-r2.png  e8b1177991c5
P01-card-after-360-text2x.png  84333d2e46ff
P01-card-after-412-r2.png  03b352b3b323
P01-card-after-412-text2x.png  a60039510d4b
P01-card-before-360.png  de9863e66527
P01-card-before-360-text2x.png  d6bd7b9badd8
P01-card-before-412.png  50a9d35895ee
P01-card-before-412-text2x.png  2c8e2cbf098e
P02-guide-tab-360.png  222dfc574357
P02-guide-tab-412.png  2b3a3ad3387a
P03-history-rich-360-r2.png  015ebeb4f6d9
P03-history-rich-412-r2.png  ef78ee018b17
P04-history-thin-360.png  be1190a4bbc8
P04-history-thin-412.png  632a6aa55ef6
P05-history-empty-360.png  e293c683c8c8
P05-history-empty-412.png  fe188e0be335
P06-records-rich-360-r3.png  9b2b8aada353
P06-records-rich-412-r3.png  74850f8851fd
P07-records-highlighted-360-r3.png  a078d270cfa2
P07-records-highlighted-412-r3.png  14ed39d857dd
P08-records-empty-360.png  ebd877c1a372
P08-records-empty-412.png  e10290d925ca
P09a-records-assisted-360-r2.png  634c484cb2aa
P09a-records-assisted-412-r2.png  5e3db347fd01
P09b-records-bodyweight-360-r2.png  3db4a274bcc5
P09b-records-bodyweight-412-r2.png  b863970de241
P10a-reset-confirm-360-r3.png  1c1f4c3e775b
P10a-reset-confirm-412-r3.png  2c3ab3aa51a8
P10b-reset-after-undo-360-r2.png  b777cb495740
P10b-reset-after-undo-412-r2.png  ff03ca9f8308
P11a-settings-row-360.png  d5ab0b1102bf
P11a-settings-row-412.png  a4c47aefeaa8
P11b-settings-confirm-360.png  758131743f41
P11b-settings-confirm-412.png  87efa00e2662
P11c-settings-after-reset-360-r2.png  50bb28ca7869
P11c-settings-after-reset-412-r2.png  9f8f290d0d33
```

A zip of all 36 current files is attached to LOC-969 as a work product: [loc960-mockups-all-r3.zip](/api/attachments/c2baaa07-868f-4068-91ec-f904d9e0bf33/content). It replaces the earlier zips. The 18 pictures re-drawn in revision 2 have names ending `-r2` and the 3 re-drawn in revision 3 (P06, P07, P10a) end `-r3`; the pictures with the same names without `-r2` that are still attached to the issue are the superseded first versions and are not linked here.
