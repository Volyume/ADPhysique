# LOC-960 piece 1: History & Records panel mockups

Written 2026-12-05 by builder-sonnet-3 on LOC-969. Authority: the `plan` document on LOC-960 (revision 2, decisions D1 to D8). Method and report shape follow `docs/design/LOC-757-suggestion-renders.md`. **No file under `src/` was changed.** 36 pictures: every group at 360 and 412 dp wide, device scale 2 (720 and 824 px wide); the card also at the phone's largest text size (2.0x).

## Premise changed since the plan was written (read this first)

The plan was audited at `280f95e8a`. Main is now `ad4a66da3`, which carries the rebuilt logger (LOC-863, `019969cc0`). Observed in the code:

- `ExerciseSection` is no longer used by `ActiveWorkoutScreen.js`; it appears only as text in guard tests. The heading is `src/components/workout/session/ExerciseHeader.js`, used at `ActiveWorkoutScreen.js` 6619-6627: the name (tap opens the guide), a "More" menu, the prescription, then a record row "Best set 72.5 kg x 8 | History".
- There is **no info icon** and no "active section header row" with one. The guide opens from the name tap and from the More menu.
- A **History text action already exists on the card** (`volyume-tool-history`, `ExerciseHeader.js` 82-90), opening the current History/Records sheet. So the 8 Oct 2026 ruling that the plan asks the owner to reverse has in effect already been overtaken in the approved Stage 2 logger.
- The LAST column heading is in `SetTable.js` (line 124) and is plain text. At 1.3x text and over the table restacks and the heading is not drawn at all (`SetTable.js` 33-34: each row shows its own "Last 70x8" line); I rendered it at 2.0x.

So picture group 1 draws what the code supports: the existing History action gains the history glyph (no extra height), and the LAST heading becomes a tap target at normal text sizes. I did not invent an info icon. Whether the plan's owner section should be reworded is for ceo-fable-1.

## Measured heights (group 1)

Measured in Chromium with `getBoundingClientRect` on the real render, CSS px:

| Width, text size | Record row before | Record row after | Whole page before | Whole page after | LAST heading box |
|---|---|---|---|---|---|
| 360, 1.0x | 36 | 36 | 915 | 915 | 80 x 17, unchanged |
| 412, 1.0x | 36 | 36 | 915 | 915 | 80 x 17, unchanged |
| 360, 2.0x | 93 | 93 | 1298 | 1298 | not drawn at 2.0x |
| 412, 2.0x | 93 | 93 | 1238 | 1238 | not drawn at 2.0x |

The after is exactly as tall as the before at every width and text size: the glyph sits inline in the existing action. At 2.0x the action already wraps under "Best set" in the real app, and still does. No header text is clipped at 2.0x (checked by looking at the 360 and 412 frames; I did not run `clipCheck.js` on these edited frames).

## Results

| Group | Files | What changed from the base | Rendering artefact or note |
|---|---|---|---|
| 1 Card, today and with the shortcut | [P01-card-before-360](/api/attachments/d68dffa9-c891-4875-afaa-1f07b8f27505/content)<br>[P01-card-before-412](/api/attachments/8b49d3d7-4f18-46ca-8558-35becfe389e9/content)<br>[P01-card-after-360](/api/attachments/de768272-ca44-49e4-a890-5c7622f32836/content)<br>[P01-card-after-412](/api/attachments/095b66c5-0c42-435d-b54f-dd18137125ca/content)<br>[P01-card-before-360-text2x](/api/attachments/623dc067-eea5-49d7-9d90-aba91a35a562/content)<br>[P01-card-before-412-text2x](/api/attachments/10d9e6f9-ba0d-405e-9dee-bdbdd10a1f11/content)<br>[P01-card-after-360-text2x](/api/attachments/8d9d96f4-37b8-4101-be66-4b2e0e6f4587/content)<br>[P01-card-after-412-text2x](/api/attachments/893d76fe-701c-4723-909d-17b12f691c4f/content) | Before = the real logger (`ActiveWorkoutScreen`) rendered by `scripts/paper-render` (redesign on, light, 360 and 412 wide, text size 1.0 and 2.0). After = the same HTML with two edits: (a) a 16 px history glyph (clock with a return arrow, stroke 1.7, ink) placed in front of the existing "History" action in the record row; (b) the LAST column heading drawn as a tap target: ink, medium weight, underlined, instead of muted regular. The info icon of the brief does not exist on current main (see "Premise changed" below), so nothing is kept or drawn for it; the name tap and the More menu are untouched. At 2.0x (from 1.3x) the table restacks and has no LAST heading, so (b) cannot be drawn there; only (a) is. | The test persona's numbers (Barbell Row, 70 x 8, 72.5 x 8) are the harness's synthetic data. "6-10" breaks onto two lines in the reps box at 360 wide in the real render, before and after alike. At 2.0x the header row ("Exercise 2 of 6" and the clock) wraps in the real app, before and after alike; nothing is cut off. Icons keep their fixed size at 2.0x, as in the app. |
| 2 Guide tab | [P02-guide-tab-360](/api/attachments/328a6086-4e88-47c4-9302-80ee923ee3f0/content)<br>[P02-guide-tab-412](/api/attachments/f5204346-6687-4da0-801e-1bb66104a7a4/content) | New sheet: title, then the three-way switch Guide | History | Records with Guide selected (the app's redesigned `SegmentedControl`: selected label ink and semibold with the 3 px amber marker, others muted, hairline beneath). Content is today's exercise sheet from `SessionSheets.js` 1029-1202 for this exercise: "Back · Barbell", "3 sets of 6-10 reps", then Setup, Execution and Watch with the exercise corpus's real text for Barbell Row (Bent Over) (`exerciseCorpus/families/barbell.js` 227-241). | Hand-drawn HTML, not rendered from the component. The conditional blocks of the real sheet ("Adjusted today", "Eased for today", a plan note) are not drawn; they appear only in those states. |
| 3 History tab, rich | [P03-history-rich-360](/api/attachments/4a50a5d3-3822-4c3f-b6d1-c099f111fd45/content)<br>[P03-history-rich-412](/api/attachments/9d59c2e0-8315-4763-b8d5-cee1f4076db8/content) | Last session first (date, "3 working sets", every working set as a chip, a note), then Progress: the metric switch Estimated max | Heaviest | Session volume (shown because there are 3 or more sessions; 9 here), the graph, then Previous sessions with one expanded (its sets as chips) and "Show earlier sessions". Chips are the house chip, so a tap on a set still fills the logger as today; the session's best set keeps the ink ring it has today. | Graph is hand-drawn SVG that follows `VolyumeChart`'s elements (dashed hairline rules, 11 px axis labels, line, one dot per session) but is not rendered by it; the latest dot is the amber marker. Picture is the whole sheet unscrolled, so it is taller than a phone (1335 px at 360, 1242 px at 412); on a phone it scrolls. |
| 4 History tab, thin | [P04-history-thin-360](/api/attachments/3f021bc2-8dbe-4998-99ff-0cdacdc2baee/content)<br>[P04-history-thin-412](/api/attachments/bc36db43-717f-4a24-8617-c13db65fca54/content) | Two sessions only: the last session, then in place of the graph the line "Not enough sessions for a graph yet" with "A graph appears once you have three sessions." under it, and one previous session. No metric switch. | I used the plan's wording; the design system has no empty-graph line of its own (its only empty lines are "Nothing logged yet" and the app's "No sets..."). |
| 5 History tab, empty | [P05-history-empty-360](/api/attachments/344a3a0c-1307-430b-b0f5-d3fb77e07d3f/content)<br>[P05-history-empty-412](/api/attachments/1ce080d3-3174-445d-beeb-8bf93548ee10/content) | First time: "No sessions yet for this exercise" with "After this workout, your sets will show here." No last session, graph or list. | Today's wording is "No sets logged yet for this exercise." (`HistorySheet.js`, pinned by `HistorySheet.test.js`); the build piece updates that test. |
| 6 Records tab, rich | [P06-records-rich-360](/api/attachments/c2483992-deaa-4a62-83fc-98792545dd7e/content)<br>[P06-records-rich-412](/api/attachments/b18e795c-c169-46a6-8d17-1ae7bda1ba9d/content) | Three compact cards (Heaviest weight, Estimated max, Best session volume), each label, figure and date; Estimated max carries "Worked out from your best set, not a weight you lifted". Then "Best weight at each rep count": rows for 5, 8, 10, 12 and 15 reps with weight, the workout date and a chevron (tap opens that workout in History); 15 reads "No set yet", never a zero. Footer: "Reset records for this exercise" with one line saying history is kept. | Today's Records tab has a Lifetime | 3 months toggle and four rows; this picture drops the toggle and shows lifetime only (see open points). Dates are the harness's (clock 17 Sep 2026). |
| 7 Records tab, from the PR banner | [P07-records-highlighted-360](/api/attachments/06c44d13-44c3-4d72-83e8-e4059eafa26f/content)<br>[P07-records-highlighted-412](/api/attachments/18ae8278-74df-4af3-9504-2adec59dcea0/content) | Same tab, opened from the PR banner. One line at the top names the record: "You just set a new heaviest weight: 77.5 kg, up from 75 kg." The matching card has an ink edge, a tick and "New record", the amber-tint attention background, "Just now" and the one it replaced; the 5-rep row is highlighted the same way. | Records count today's logged sets (founder ruling 2026-08-23, `ActiveWorkoutScreen.js` 6053-6057), so "Just now" is correct before the workout is saved; History does not. |
| 8 Records tab, empty | [P08-records-empty-360](/api/attachments/6236577f-5e70-47b1-b681-b342c188fba9/content)<br>[P08-records-empty-412](/api/attachments/d87f7c39-835b-4b5a-9fac-6d997b4b3dd6/content) | "No records yet" with "Log a set and your records start here." No cards, no table, no reset footer (nothing to reset). | None. |
| 9a Records, assisted exercise | [P09a-records-assisted-360](/api/attachments/23632a78-e262-46cd-aeb1-6c79404c4eaa/content)<br>[P09a-records-assisted-412](/api/attachments/f8546bbe-5921-4d48-aae5-0082576dd646/content) | Assisted Pull-Up (Machine). Cards: Least assistance, Most reps at one assistance. No Estimated max and no Session volume; one line says why. Rep table is "Least assistance at each rep count". Follows `detectPR` (`algorithms.js` 483-525): on an assistance machine less is stronger, there is no estimated max and no heaviest-weight record; `liftProgress.js` leaves the estimated-max series empty and the volume lens does not count assistance. | The plan leaves the assisted rep table open. This is the most honest option I could find and is flagged for decision. Placeholder exercise name. |
| 9b Records, bodyweight (reps only) | [P09b-records-bodyweight-360](/api/attachments/743fa36b-2747-4b0e-b4ad-5223b446adcf/content)<br>[P09b-records-bodyweight-412](/api/attachments/e4e536f3-6ea1-41b5-a972-1cac3de5d33d/content) | Push-Up. Cards use the app's existing reps-only rows: Most reps in a set, Most reps in a session. No weight column, so no rep table; one line says so. | Weighted bodyweight (added weight) reads like any weight exercise and is not drawn separately. Placeholder exercise name. |
| 10a Reset, confirm | [P10a-reset-confirm-360](/api/attachments/c192f435-06bd-4b6c-a83d-3c4fcee8bbef/content)<br>[P10a-reset-confirm-412](/api/attachments/79e590ee-1147-4adc-a0c2-7a4e86fcb178/content) | Records tab dimmed with the confirm dialog: "Reset records for this exercise?", "Records for Barbell Row (Bent Over) start fresh from now. Your history stays as it is and nothing you logged is deleted. You can bring the old records back from this tab." Buttons: Reset records (ink, 52 high), Cancel (outlined). | Drawn as a centred card at the sheet radius, in the design system's button hierarchy. The design has no red, so the action is not red. |
| 10b Reset, after, with undo | [P10b-reset-after-undo-360](/api/attachments/bc6e2b76-ef24-436c-b682-befd1b00a197/content)<br>[P10b-reset-after-undo-412](/api/attachments/c792c012-b8e3-4eca-96e8-130726ac7b18/content) | Records tab after a reset: a panel "Records start fresh from Thu 17 Sep" with "Show records from before the reset", then the empty state. The reset footer is gone (nothing to reset). | None. |
| 11a Settings > Workout, row | [P11a-settings-row-360](/api/attachments/16b3f3b1-89ba-4f81-94e5-4fbed0b8b703/content)<br>[P11a-settings-row-412](/api/attachments/2df5ec4b-2f91-49fd-99a8-bed6ae592a8d/content) | Real render of `SettingsWorkoutScreen` with one new section after the rest settings: heading "Personal records" and a row "Reset all personal records" with a restart glyph, its explanation and a chevron. | The Session length chips are clipped ("60") in the real app render, before and after; not part of this change. 360 is the real, cramped layout. |
| 11b Settings, confirm | [P11b-settings-confirm-360](/api/attachments/8d355929-8efc-47f3-b95c-b0d27e742574/content)<br>[P11b-settings-confirm-412](/api/attachments/a4c44f56-54e9-456f-8e2f-9b17a90309d3/content) | Same screen dimmed with "Reset all personal records?", "Records for every exercise start fresh from now. Your workout history is kept and nothing you logged is deleted. You can undo this from the same place in Settings." Buttons: Reset all records, Cancel. | None. |
| 11c Settings, after a reset (extra, not in the brief) | [P11c-settings-after-reset-360](/api/attachments/4fb5d589-d0da-4f1d-8cd7-a8202d8cdc5d/content)<br>[P11c-settings-after-reset-412](/api/attachments/d8e03b81-7f65-4f3b-a097-30a6be9f74a6/content) | Where the undo lives for the all-exercises reset: the row's line reads "Records have started fresh since Thu 17 Sep..." and a second row "Show records from before the reset" appears. | Added because the plan says an undo exists "in the same place"; this shows that place for Settings. |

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
- LAST heading as a tap target is drawn as an underlined ink label. From 1.3x text upward the heading does not exist, so that entry point is absent there; the History action is the entry at 2.0x.
- Rep records: drawn as "exactly that many reps" (D2 says best weight per rep count 1 to 20, which reads that way). The alternative, "that many reps or more", gives a table where weights only fall as reps rise. Flagged for decision; the sentence under the heading would change.
- Rep-record rows always list 5, 8, 10, 12 and 15 and show "No set yet" for a count never lifted. The alternative is to list only counts with a record.
- The existing Records tab has a Lifetime | 3 months toggle and a "Best reps at each weight" table over three months that fills the logger when tapped. The plan names lifetime records and a table by rep count, so the toggle and the tap-to-fill on table rows are not drawn (table rows open that workout instead). If the toggle stays, it needs a place.
- The metric switch is drawn as three chips without the tick that the shared chip grammar adds to a selected chip, because with the tick "Session volume" drops to a second line at 360. Selected is still shown by the ink edge and the semibold label.
- Reset dialogs: Reset is the ink primary button and Cancel is outlined, because the design has no red. The safer alternative is to make Cancel the primary.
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
P01-card-after-360-text2x.png  84333d2e46ff
P01-card-after-360.png  ea5c33299bf3
P01-card-after-412-text2x.png  a60039510d4b
P01-card-after-412.png  19e901f15b47
P01-card-before-360-text2x.png  d6bd7b9badd8
P01-card-before-360.png  de9863e66527
P01-card-before-412-text2x.png  2c8e2cbf098e
P01-card-before-412.png  50a9d35895ee
P02-guide-tab-360.png  222dfc574357
P02-guide-tab-412.png  2b3a3ad3387a
P03-history-rich-360.png  37a1549f16be
P03-history-rich-412.png  437435f4659d
P04-history-thin-360.png  be1190a4bbc8
P04-history-thin-412.png  632a6aa55ef6
P05-history-empty-360.png  e293c683c8c8
P05-history-empty-412.png  fe188e0be335
P06-records-rich-360.png  a83a2a9973d9
P06-records-rich-412.png  781be7b98b08
P07-records-highlighted-360.png  5a537d738eae
P07-records-highlighted-412.png  6c4aaa24f61a
P08-records-empty-360.png  ebd877c1a372
P08-records-empty-412.png  e10290d925ca
P09a-records-assisted-360.png  a31bd2dd20ee
P09a-records-assisted-412.png  cf3308b4e75c
P09b-records-bodyweight-360.png  2d51eedbaba1
P09b-records-bodyweight-412.png  5567e45c4999
P10a-reset-confirm-360.png  e3980857d137
P10a-reset-confirm-412.png  a1cbfa05f878
P10b-reset-after-undo-360.png  35c6ee43d8fc
P10b-reset-after-undo-412.png  73536661b94a
P11a-settings-row-360.png  d5ab0b1102bf
P11a-settings-row-412.png  a4c47aefeaa8
P11b-settings-confirm-360.png  758131743f41
P11b-settings-confirm-412.png  87efa00e2662
P11c-settings-after-reset-360.png  a2ab7428782b
P11c-settings-after-reset-412.png  284f342ad563
```

A zip of all 36 files is also attached to LOC-969 as a work product: [loc960-mockups-all.zip](/api/attachments/3fc19ef6-2dcb-4e20-b7e7-d6d8999ce8ca/content).
