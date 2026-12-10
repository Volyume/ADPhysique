# LOC-960 piece 1, revision 2 (10 Dec 2026): the six core screens, drawn to the owner's PDF

Written by builder-sonnet-3 on LOC-969 against `origin/main` `05174df25`. The owner rejected the revision 1 pictures on 6 Dec and sent `Volyume_LOC-960_Design_Revision.pdf` (seven pages, attachment `4ae1059a` on LOC-960) with a written review (LOC-960 comment 3490518a). This section is revision 2; revision 1 is kept below as history. **Nothing under `src/` changed.** Authority: the PDF, then plan revision 3, then `docs/design/stage2-design-system.md`.

## In plain English

- Every picture is the real app drawn at a real phone size: 360 × 800 dp and 412 × 915 dp, device scale 2 (720 × 1600 and 824 × 1830 pixels). Each shows what is on screen when the page opens, then one frame per scroll position until the content ends. The header, tabs and Return footer stay put in every frame.
- The Active card and the Workout settings "before" are renders of the production screens. The new parts are built from the app's own components (`Type`, `Icon`, `Press`, `Button`, `ClampedName`, `SegmentedControl`, `Numeral`, `DisplayFigure`, `VolyumeChart`, `Stepper`, the RN `Switch`) and tokens, in a scratch screen that is committed beside this file (`docs/design/loc960-mockup-src/`). They are not drawn pages. The arrangement is new; the pieces are not.
- Every figure comes from the app's own functions run on placeholder sets: `buildExerciseHistory` (last session, records, volume), `calculate1RM` (91.1 kg), `buildExerciseMetricSeries` (the chart). "+10.6% vs prior session" is 1,720 kg against 1,555 kg. The three-month scope and the "best at 70 kg" card follow `exerciseHistory.js`. The rep-count table uses a small helper (`repRecords` in the source folder) because the function the plan asks for does not exist yet. The persona is placeholder (a harness clock of Thu 17 Sep 2026), not a real person.
- Each core screen has a picture pairing the owner's PDF page with the production render (`pair with PDF`).

## Round 2 of revision 2 (10 Dec 2026, after the review of `8377a9eab`)

1. **Personal bests rows contradicted each other.** A rep count is now listed only when no set with more reps matched or beat its weight; the exact-count version is kept as a labelled alternative picture, and the owner question is back (deviation 2).
2. **Settings tab bar.** Restored (S5 revised, all four sets); listed as deviation 14.
3. **Manage all records.** The all-exercises screen as reached from Settings is drawn (360 and 412) and the entry-point strip uses it.
4. **Next exercise below the fold.** Listed as deviation 12 with the measured cost and the compaction options.
5. **Chart scale.** The PDF's 75 to 95 kg scale; the auto-fit cliff is deviation 13.
6. **Blank band under the card frames.** Explained under "How the frames were made".
7. **Settings at 2.0x.** Equal widths in rows of three and two; the stepper at full size under its sentence.
8. **Journey step 5.** The caption no longer claims a timer on the card; the timer runs in the footer of the detail screens.
Also: the shorter Settings copy drops two facts (deviation 7). Redrawn files carry the suffix `-v2`; the same-named files without it still on the issue are superseded.

## What the pictures found on main that the owner and the plan should know

1. **The card's History shortcut already exists; the premise in revision 1 stands.** Main's logger heading is `ExerciseHeader.js` with a "More" menu and a "Best set | History" row. The revision replaces the menu with three labelled buttons and puts the two figures under them.
2. **A LAST tap writes into the set today** (`onPressLast`, `applyLastSetToEntry`, `ActiveWorkoutScreen.js` 6252). The owner's design makes the value open History at that session. S3 "opened from a LAST value" shows where the apply action goes (a button on that screen).
3. **The Session length defect of revision 1's pictures is already fixed on main.** The Settings screens were rebuilt in `1091eae09` (LOC-866). Today's control is five full-width buttons labelled "30 min" to "90 min" in rows of three and two at 360 (S5 before, frame 1), with a tick in the selected one. Nothing clips at 1.0x or 2.0x (clip check, below). What remains against the owner's page 06: the choices wrap to two rows at 360, they carry "min" instead of a "Minutes" caption, the selected one has a tick, and **Default rest timer's stepper drops under its sentence with a 48 dp gap and sits at the left** (S5 before, frame 1). The revised picture fixes those; the rest of the screen (four switch rows) shows no clipping.
4. **The Records button needs a trophy glyph, and guard tests ban the word "trophy" in the logger sources** (`sessionSheets.guard.test.js`, `loggerVisualArchitecture.guard.test.js`). Plan decision D4 already says those tests change with the build; this is the first place it bites.
5. **At 2.0x the fixed regions eat the screen.** On a Guide, History or Records page at 2.0x text the name, tabs and footer fill about half of 800 dp, which is why the mock moves the title into the scrolling content from 1.3x. The build should do the same. (Not drawn: the owner asked for 2.0x only on the card and Settings in this round.)

## How the frames were made

- `scripts/paper-render` (`PAPER_RENDER_REDESIGN=1`, light) in a copy of its driver that mounts the scratch screen; Chromium without root (libraries copied from another run's folder, the server's own browser build). The harness's own `clipCheck.js` was run on every frame set. Real screens: `ActiveWorkoutScreen` and `SettingsWorkoutScreen` at 360 and 412, text 1.0 and 2.0.
- Viewport frames: the screen is rendered at the full phone height; the scroll area is clipped to its own box and shifted by a CSS translate, so the fixed regions are the real fixed regions. Frame count and offsets come from the measured content height (step = viewport height minus 100 dp overlap).
- The card "after" is the real logger HTML with three pieces swapped by script: the header (real components), the LAST cell styling, and the lower area (real components). The set table, the top bar and the PR line are the production render.
- The page keeps its own 24 dp status-bar band (blank here; the PDF draws the time and signal). The blank band of about 48 dp under the scroll area of the card frames is the real logger's own bottom inset (an empty 48 dp block under its scroll area, kept in the render), not part of the content.

## Pictures

| Picture (viewport frames, device scale 2) | PDF page | What it shows | Deviations and notes |
|---|---|---|---|
| **S1 Active card**, today (real render): [360 1/1](/api/attachments/5acd893a-06a2-4844-ae2c-714cba0a089e/content) · [412 1/1](/api/attachments/6092ecc9-4f15-4368-9625-de3320f4c6e3/content) | 02 | The production logger on main: name with "More", prescription, "Best set" and "History", the set table, "Add set", "Next exercise". Opens at 360 x 800 with everything visible. | None (real render). [pair with PDF](/api/attachments/498a35e5-efbf-4eed-8fd0-c359b055561f/content) |
| **S1 Active card**, revised: 360 [360 1/2](/api/attachments/49b8601f-d257-492b-a987-142f99d80542/content) · [360 2/2](/api/attachments/c09264af-4922-4e1a-8940-3b691cc2396c/content)<br>412 [412 1/2](/api/attachments/52d63d1e-ab08-4d9a-82e3-c685997f4ceb/content) · [412 2/2](/api/attachments/39e808ba-9ffe-4271-b535-9f8ba1d4c406/content)<br>largest text 360 [360 fs2 1/4](/api/attachments/f745b1d7-fa6d-46d3-b3e8-8841c948dc93/content) · [360 fs2 2/4](/api/attachments/f056d5fb-ecaf-48ad-97e1-210e9d73559a/content) · [360 fs2 3/4](/api/attachments/506110bf-7deb-498b-95f4-8efa3048aaf2/content) · [360 fs2 4/4](/api/attachments/afe1c3cb-7dda-42bb-965d-fbbee2b0006d/content)<br>largest text 412 [412 fs2 1/3](/api/attachments/e9820a26-9171-4705-8aad-ac63dcf0e983/content) · [412 fs2 2/3](/api/attachments/db8c719b-1058-4086-a532-2c674eb6bf01/content) · [412 fs2 3/3](/api/attachments/57ee503e-3e38-4f92-839f-c7042535d00d/content) | 02 | Real logger render with the header replaced by real components: name, an icon-only overflow, "Back · Barbell · 3 × 6–10 reps", three labelled buttons Guide, History, Records, the Estimated 1RM and "Last session · best set" strip (each with a chevron), then the real set table with each LAST value drawn as an underlined tap target, the real PR line, and below it "Add set / Notes / Swap exercise", Plan note, Rest timer, Previous / Next exercise. Frame 2 shows the scrolled part; the top bar stays. At 2.0x text the buttons and the strip stack and nothing is clipped. | D1 to D5, D8, D9, D11 below. LAST cells are drawn only; the production change is the tap target and its destination (S6). |
| **S2 Guide**: [360 1/1](/api/attachments/b766eaa3-ca20-4bf4-a4d9-6f53024164c7/content) · [412 1/1](/api/attachments/a39ecaa3-97ec-4bbd-99d0-017464ac41cc/content) | 03 | Full-screen route: "< Workout" and the session clock, exercise name, "Back · Barbell", fixed tabs (Guide selected), "3 sets · 6–10 reps" chip, Plan note, Setup, Execution, Watch (the exercise corpus text), fixed footer "Rest remaining 01:24" with "Return to workout". Content ends inside the viewport; nothing to scroll. [pair with PDF](/api/attachments/7923f09a-55d7-4e03-917a-0322738d48c6/content) | None beyond the notes below. |
| **S3 History**: 360 [360 1/2](/api/attachments/f9afcf9d-eac0-409d-af8b-5f24e3693041/content) · [360 2/2](/api/attachments/4bf81eb0-fff3-4c3f-94d3-980a76998329/content)<br>412 [412 1/2](/api/attachments/53babed1-cace-4862-8dab-fc04ac655fb0/content) · [412 2/2](/api/attachments/b57b7ac2-9be9-4912-b8dd-89e06a6f8598/content) | 04 | Last session first (date, "3 working sets", one cell per set with weight and reps), the note, Session volume with "+10.6% vs prior session", Progress with "Last 3 months" and the metric choice, the app's `VolyumeChart` on a 75 to 95 kg scale as in the PDF (kg, latest point ringed), "Tap a point to view its session", Previous sessions (7 Sept expanded, every set shown), "Load older sessions". Fixed header, tabs and footer in every frame. [pair with PDF](/api/attachments/6964ddb5-7e7b-4922-877e-b1aed772d0e4/content) | D6 to D8, D13. Revision 2b: the scale is padded as the PDF draws it; the auto-fit scale of the first version (81 to 92 kg) made a 7 kg dip read as a cliff. |
| **S3 History**, insufficient data (360): [360 1/2](/api/attachments/02ea2138-ac81-468a-8841-fea620e6933f/content) · [360 2/2](/api/attachments/607d8759-5c9f-43ab-9c91-aed270591009/content) | 04 (state) | Under three sessions the chart is replaced by "Not enough sessions for a graph yet" and a second line. (This frame reuses the same sample sessions; the line is the state, not the count.) | Wording is mine; the PDF has none. |
| **S3 History opened from a LAST value** (extra): 360 [360 1/3](/api/attachments/5b7a39c2-9341-4144-aef1-e3ee93b1ef8e/content) · [360 2/3](/api/attachments/1b6bd93a-1bdb-450c-a05b-62d2385c3d65/content) · [360 3/3](/api/attachments/7c3e8e9b-acaa-4c9f-891b-07431a5abefa/content)<br>412 [412 1/2](/api/attachments/55f85f87-a72c-4830-9e16-5b2690d6e0c2/content) · [412 2/2](/api/attachments/ce0e7d96-95ba-4145-b14a-cb2ab081296b/content) | 07 | Where the explicit apply action lives. The History screen opened from LAST on set 2 shows a banner "Your last set 2 was 72.5 kg × 8 / It matches set 2 below" with a button "Use 72.5 kg × 8 for set 2", and set 2 in the last session carries an ink outline whose reason the banner names. Browsing writes nothing into the logger; only that button does. | My addition: the PDF says "no automatic overwrites" but does not show the apply control. |
| **S4 Records**: 360 [360 1/2](/api/attachments/fdc5f763-ddb4-44ab-9a66-2313705b67ce/content) · [360 2/2](/api/attachments/61bc2f70-ab62-4b1e-8964-494ed0d02cd8/content)<br>412 [412 1/1](/api/attachments/f2b6c417-c172-4d78-a232-7801b67adf83/content) | 05 | Lifetime and 3 months, the 2 × 2 cards (Heaviest lift 75 kg × 5, Best at 70 kg 8 reps, Estimated 1RM 91.1 kg, Best session volume 1,720 kg), "Estimated 1RM is calculated, not a tested maximum.", Personal bests by reps with "All reps" and the caption "Prioritises your current 6–10 rep range", the two rows inside that range (8 and 10 reps) each opening that workout, "Best reps by weight" (collapsed), "Manage records". [pair with PDF](/api/attachments/49cc7df6-cba6-4880-b8bd-83d77fee7d18/content) | D2 and D10. Revision 2b: a rep count is listed only when no set with more reps matched or beat its weight (see deviation 2); the first version showed 65 kg at 7 reps above 72.5 kg at 8. |
| **S4 Records**, All reps and Best reps by weight open: 360 [360 1/3](/api/attachments/94951a45-412b-491a-9d6c-048198475728/content) · [360 2/3](/api/attachments/ec37636c-f666-476d-9166-f3b6d0fae47d/content) · [360 3/3](/api/attachments/c894c976-66b3-47ae-a597-1d02dd9a0202/content)<br>412 [412 1/2](/api/attachments/d727e0a8-551d-419f-ba46-6208472fa541/content) · [412 2/2](/api/attachments/be287200-a2a6-4821-99d4-4cc765442bb7/content) | 05 | Every rep count that survives the rule above (5, 8, 10, 12), and the weight table, both following the Lifetime choice. | At 2.0x the "N reps" column of the weight table clips (clip check, below); not part of the required set. |
| **S4 Records**, the exact-count alternative (360): [360 1/2](/api/attachments/6a102967-6dc2-4091-a1ad-5855f1005fab/content) · [360 2/2](/api/attachments/90c5a046-866b-4ca7-a440-812678dd3c77/content) | 05 (alternative) | The same tab with every exact rep count (5, 6, 7, 8, 10, 12). It shows the problem the rule above avoids: 7 reps at 65 kg sits directly above 8 reps at 72.5 kg. | Shown so the owner can choose (question 5). |
| **S4 Manage records** (state after a reset): 360 [360 1/1](/api/attachments/d2c07939-06c8-41aa-8660-2dd15a08ae97/content)<br>412 [412 1/1](/api/attachments/55bd57c5-8ea5-422c-b3b9-412950fe61cd/content) | 05, 06 | Back control "Records", the baseline line "Records for this exercise start from 17 Sept", and three separate actions each with its own sentence: Reset records, View earlier records (read-only), Undo reset. | Wording is mine; the PDF names only "Manage records". |
| **S4 Manage all records, reached from Settings** (new): 360 [360 1/1](/api/attachments/bbe04fdf-819f-447e-b296-254c01055edc/content)<br>412 [412 1/1](/api/attachments/c0fc5335-dd58-4076-9f18-a53cb64e61e5/content) | 06 | The all-exercises version: back "Workout settings", title "Manage all records", the baseline line, and three separate actions (Reset all records, View earlier records, Undo reset) with the precedence stated in one sentence each (an exercise reset on its own keeps its own date; a later single reset stays after an undo). No workout footer (the user is not in a workout) and the tab bar stays. | Wording is mine; the PDF names only "Manage all records". |
| **S4 Records since a reset** (360): [360 1/2](/api/attachments/87c9a867-bee0-41ca-905d-c88aaa50181c/content) · [360 2/2](/api/attachments/b7681c77-3808-4833-a362-032b1cb16673/content) | 05 (state) | The banner "Records since 17 Sept" and, under it, records worked out only from the set logged in today's workout so far (70 kg × 8): the next eligible set is a new record, and the history is untouched. | Derived with `buildExerciseHistory` on that one set. |
| **S5 Workout settings**, today (real render): [360 1/2](/api/attachments/bbac4a32-92c6-4bbc-bd81-a815a3197c05/content) · [360 2/2](/api/attachments/74ab511b-c716-4a50-9b35-013454c1c5cf/content)<br>412 [412 1/2](/api/attachments/641b7c14-7c8a-4d91-a23c-15f101306855/content) · [412 2/2](/api/attachments/1f3aca10-a717-4e76-b553-dd419fcf0029/content)<br>largest text 360 [360 fs2 1/4](/api/attachments/e65953ec-07bd-407b-87e2-7c446dde436e/content) · [360 fs2 2/4](/api/attachments/f9a99406-535e-4048-901d-25a0e4666d77/content) · [360 fs2 3/4](/api/attachments/b24f8aad-9afa-4aa3-a913-40ea1a907969/content) · [360 fs2 4/4](/api/attachments/21efd1c9-9bb7-4721-94b9-c9a580bf7c8c/content)<br>largest text 412 [412 fs2 1/3](/api/attachments/20d66322-6bdb-4fde-b84c-b305729362b7/content) · [412 fs2 2/3](/api/attachments/5fd4c3a9-dad7-4363-a0c7-ff0bdb00d838/content) · [412 fs2 3/3](/api/attachments/e3c7061b-2733-49e2-9cc9-3774941d4859/content) | 06 | The real `SettingsWorkoutScreen` on main. | See finding 3 below: the clipped chips of revision 1 are no longer on main. [pair with PDF](/api/attachments/3daad681-81c3-4d36-9692-ef8044bf207d/content) |
| **S5 Workout settings**, revised: 360 [360 1/2](/api/attachments/2b7bb08f-9db1-4984-828d-83f1e471223d/content) · [360 2/2](/api/attachments/aaf06b21-dd58-4bf5-ae71-972122ec585e/content)<br>412 [412 1/1](/api/attachments/66fdc455-99e8-4e69-b9a0-94041e1bf51b/content)<br>largest text 360 [360 fs2 1/3](/api/attachments/e32a23a3-ebde-4440-abb2-93518db9fcf5/content) · [360 fs2 2/3](/api/attachments/228da339-4180-4ea2-96a8-8a7fc56b3427/content) · [360 fs2 3/3](/api/attachments/d8e0b78d-545b-4a77-b859-d635b16eeefa/content)<br>largest text 412 [412 fs2 1/2](/api/attachments/d7ca5fe8-57f5-4ba9-bb31-d99ea0a3cbe0/content) · [412 fs2 2/2](/api/attachments/489f9640-ac6b-4009-adce-ced11c0f1987/content) | 06 | Back "Settings", title, Session length with its sentence and all five choices on one full-width row (selected = amber border and fill, no tick), the caption "Minutes", Default rest timer with the stepper at the right, four switch rows, a "Personal records" section with "Manage all records", and the bottom tab bar (Coach selected) as on the PDF page and on main. At 2.0x the choices are equal widths in rows of three and two and the stepper drops under its sentence at full size. [pair with PDF](/api/attachments/1db55a24-8dc4-49e7-a184-f230f67540fc/content) | D8, D12. Revision 2b: the tab bar was missing from the first version; the "Manage all records" row is now one scroll away at 360. |
| **S6 Navigation journey** (360): [journey strip](/api/attachments/6221cc5c-b8b2-49e5-afde-b5b1e25c3fb5/content) | 07 | Active workout → Guide → History → Records → Return to workout (the same exercise, inputs and scroll position; the rest timer keeps running in the footer of every detail screen while away). Beside the owner's page 07. | It is a strip of the real frames above, not a recording of taps. |
| **S6 Entry points** (360): [entry points](/api/attachments/4234369a-5e90-463d-82ad-9e1cdf9275b5/content) | 07 | LAST value → History at that session; Estimated 1RM → Records; PR line → Records at the record just beaten (state drawn after approval); Settings → Manage all records (the all-exercises screen, reached without a workout). | The PR-highlight and empty states are not drawn this round (owner's correction of 10 Dec). |

The current pictures (68 files; the round 2 ones end `-v2`) are also in two zips attached as work products on LOC-969: [S1 to S3](/api/attachments/230ce997-373d-407b-ae8a-744bb5df9ed9/content) and [S4 to S6](/api/attachments/32039b74-0206-4f32-83db-3e190554af90/content). They replace the first zip.

## Deviations from the PDF, each with the reason and where it is shown

1. **A discreet overflow icon at the end of the name row (S1).** The PDF has none. The owner asked for no prominent "More" and for overflow to be kept for rare actions; the logger still has Film it, remove or add a set, exercise rest and skip, which have no labelled home. The alternative, the PDF literal, is the same frames without the three dots; the owner can strike them with no layout change.
2. **Personal bests by reps: the prescribed range first, and only rep counts that are not beaten at more reps (S4).** The PDF lists 5, 6, 8, 10, 12 on open with the caption "Prioritises your current 6–10 rep range"; showing 5 and 12 first contradicts that caption and the owner's review ("prescribed range first, All reps to expand"), so the opening list is the rows inside the range and "All reps" adds the rest. Exact counts also contradict themselves on this sample (7 reps at 65 kg above 8 reps at 72.5 kg, and 6 reps at 72.5 kg beside 8 reps at 72.5 kg; the PDF's own 6 and 8 rows share 72.5 kg), so a rep count is listed only when no set with more reps matched or beat its weight: 5 (75 kg), 8 (72.5 kg), 10 (65 kg), 12 (60 kg). The alternative, every exact count, is the "exact-count alternative" picture and the plan's D2 as written.
3. **"Best reps by weight" follows the Lifetime / 3 months choice (S4).** Today it is always the last three months (`exerciseHistory.js` `repsAtWeight`). The PDF asks for consistent filters; this is a change to that function, not a restyle.
4. **Selected choice drawn as the PDF draws it: amber border and tint, no tick (S3, S4, S5).** The app's current selected grammar is an ink edge, a tick and semibold ink (`styles/selected.js`, design-system rule 8). The PDF is the newer authority and the owner's Settings guidance asks for no tick, so I followed it; every other chip in the app would need the same change to stay consistent.
5. **LAST values underlined in amber (S1).** The PDF draws them so. Revision 1's review ruled underlined links out of the redesign (`TodayLine.js` 45); the PDF overrides that. The underline is the only thing marking a tap target there, so it carries meaning by shape, not colour.
6. **"+10.6% vs prior session" is in the success ink (S3).** The PDF is green. `colors.success` (#2E7D32) clears 4.5:1 on the grey panel. The design-system doc has its own rule on status inks under colour-blind vision (rule 10), so the sign and the words carry the meaning as well as the colour.
7. **Settings rows drawn without icons, with the PDF's shorter sentences (S5).** The production rows have icons and longer copy, and the shorter "Rest finished alert" and "Rest timer sounds" lines drop facts today's copy gives (it works with the phone locked; the timer's vibration keeps working either way). The PDF has neither; kept as drawn. Alternative: keep the icons on the four switch rows (today's render shows them).
8. **The chart's "View data" text alternative is not drawn, and the newest point is ringed rather than filled amber (S3).** `VolyumeChart` draws a ring for its newest best point; the PDF fills the dot. Production keeps "View data" below the chart for screen readers.
9. **At 1.3x text and over the screens stack (S1, S5).** The PDF is silent. Buttons, the strip and the settings stepper stack; History cells and Records cards also stack in the source, and the title moves into the scroll.
10. **"Previous exercise" wraps at 360 (S1).** The Button's `singleLine` prop shrinks a label on a device; the browser render does not, so the frame shows two lines. Not a layout defect.
11. **Dates read "14 Sept", not "14 Sep".** That is the app's own `formatDateLabel` in this locale.
12. **The card is taller, and "Next exercise" is below the fold on open (S1).** Today's card fits 360 × 800 with Next exercise visible. The revised card is about 294 dp taller at 360 (about 280 at 412): roughly 150 dp for the buttons, the strip and the meta line, and 144 dp for the labelled row, Plan note, Rest timer and Previous / Next. Next exercise ends about 267 dp below the fold at 360 (about 138 at 412), and the rest timer is cut at the bottom at 412. The PDF page 02 fits all of it because it draws no warm-up row, no "Log remaining 2 sets" line and no PR line, which the logger keeps. The owner accepted more height for discoverability. A compaction would cost one of: the Plan note moved to Guide only (about 70 dp), the rest timer moved into the top bar, or Notes and Swap moved back into a menu (the thing the owner rejected). Not drawn; say which if the owner wants it.
13. **The chart is given the PDF's 75 to 95 kg scale (S3).** `VolyumeChart` auto-fits its axis, which drew a 7 kg dip as a cliff on the first version. The build should pad the auto-fit scale (for example by at least 20% of the value) so small changes do not look dramatic; the owner has said load is not the only measure of progress.
14. **The settings tab bar is kept (S5), and "Manage all records" needs one scroll at 360.** The PDF shows the bar and the row in one view; at 360 with the real tab bar the last panel starts under the fold.

## Questions for the owner (not decided by me)

- Is the overflow icon acceptable (deviation 1), or should those actions live elsewhere?
- Selected choice: follow the PDF's amber fill everywhere (deviation 4), or keep today's ink edge and tick on other screens?
- Where else should "Use for this set" appear? Drawn only on the History banner; the set-row sheet is the other candidate.
- **Rep records: which rule?** The plan's D2 reads as exact counts (the best weight at exactly N reps), which on this sample puts 7 reps at 65 kg above 8 reps at 72.5 kg. Drawn instead: a rep count is listed only when no set with more reps matched or beat its weight. A third reading, "N reps or more", repeats the same weight for 6, 7 and 8. All three are drawn or described above; the exact version is the alternative picture. Which does the owner want?
- On Records, should "Best at <weight>" use the weight in the open set (as drawn) or the last session's top weight when no set is open? (The plan says the former, falling back to the latter.)

## Recommendation for plan D1: a sibling screen, not a variant of `ExerciseDetailScreen`

`ExerciseDetailScreen` is 1,382 lines: goal card, substitutes, its own records query (the second records system) and hero-zoom routing from the Progress tab and the library. A `workoutContext` variant needs a different header (back "Workout", clock), fixed tabs, a footer that shows the rest timer, and no goal card or substitutes, so most of the screen would sit behind conditionals. I recommend a new `WorkoutExerciseDetailScreen`, pushed over `ActiveWorkout` (which stays mounted, so inputs, scroll and timers are untouched), that hosts three body components extracted for sharing: Guide, History and Records. `ExerciseDetailScreen` can then adopt the History and Records bodies later and drop its second records query, which is the one-system outcome the plan wants. The price is two screens to keep in step until that migration; the saving is that the workout route cannot regress the Progress-tab screen.

## How Hevy, JEFIT and Strong present the same journey (public material only)

- **Hevy:** each exercise has a History view listing every workout with sets, reps and weight; tapping a workout opens the whole session. Records (heaviest weight, estimated 1RM, best set and session volume) sit in a table lower on the exercise page. During logging it can pre-show last performance. ([help centre](https://help.hevyapp.com/hc/en-us/articles/35382889578135), [feature page](https://www.hevyapp.com/features/exercise-performance/)). Taken: open the workout from a history row; keep records on the same page as history.
- **JEFIT:** on the log screen a chart icon opens the exercise's 1RM chart and its History, with a range from 14 days to lifetime; each set shows an estimated 1RM; a record message appears as you beat it. ([log and track](https://www.jefit.com/features/log-track), [one-rep max](https://www.jefit.com/features/one-rep-max)). Taken: a date range on the chart, and estimated 1RM visible on the logging screen.
- **Strong:** I could not confirm its tab layout from public pages (its newer version is in early access), so I took nothing from it and make no claim. Other trackers' exercise pages (Fitbod, Repster) put charts and records in tabs on one exercise screen, which is the shape the PDF uses.
- Not copied: any branding or layout. The Volyume white, charcoal and amber look is unchanged.

## Not drawn, not checked

- **Not drawn (owner's correction of 10 Dec):** empty history and empty records (the insufficient-data line is the one exception named in the brief), the PR highlight, assisted and bodyweight cards, the Reset confirm dialogs, the "View earlier records" state, and the Guide, History and Records pages at 2.0x. The Manage records page and the "Records since" banner are the two named reset frames.
- **Clip check** (`scripts/paper-render/clipCheck.js`, text width only, 13 frames per set): 0 hits at 360 and 412 at 1.0x (all new screens, the real logger and Settings). At 2.0x the real logger and Settings frames have 0 hits; the only hits are the "N reps" column of the "All reps" table (6 runs at each width), a state outside the required set.
- **Not checked:** any device, TalkBack or VoiceOver reading order, real touch-target measurement (targets are drawn at 48 dp or larger, but the `hitSlop` values were not measured), haptics and motion, the rest timer counting, the back gesture itself (the journey strip is built from frames), dark mode (the app is light-only), the 412 frames beyond a glance at the card and the clip check, and every PDF page beyond comparing its drawing with the render by eye. I compared each of the six PDF pages with its pair picture myself; the CEO and the reviewer check them again.
- **Other LOC-855 tasks in flight (LOC-975 to 980):** nothing I found changes the four parts' layout. I did not read those branches.

## Picture checksums (first 12 characters of sha256, then the first 8 of the attachment id)

```
S1-card-after-360-f1of2.png  cbbe303cbf05  49b8601f
S1-card-after-360-f2of2.png  b8dce5068730  c09264af
S1-card-after-360-fs2-f1of4.png  8538bf350ceb  f745b1d7
S1-card-after-360-fs2-f2of4.png  1360ce885f4b  f056d5fb
S1-card-after-360-fs2-f3of4.png  c1afd39b5fda  506110bf
S1-card-after-360-fs2-f4of4.png  a275feafcc81  afe1c3cb
S1-card-after-412-f1of2.png  9003dbbbae64  52d63d1e
S1-card-after-412-f2of2.png  b044eaebbd69  39e808ba
S1-card-after-412-fs2-f1of3.png  e6c608859b8b  e9820a26
S1-card-after-412-fs2-f2of3.png  aa2eda8687df  db8c719b
S1-card-after-412-fs2-f3of3.png  5517cd6f950c  57ee503e
S1-card-before-360-f1of1.png  2cda61d9e081  5acd893a
S1-card-before-412-f1of1.png  50a9d35895ee  6092ecc9
S1-pair-card-360.png  e2a6e12edcf4  498a35e5
S2-guide-360-f1of1.png  a5cafa545ed7  b766eaa3
S2-guide-412-f1of1.png  7def90d4b63f  a39ecaa3
S2-pair-guide-360.png  d118dff52c9b  7923f09a
S3-history-360-f1of2-v2.png  8c0635366824  f9afcf9d
S3-history-360-f2of2-v2.png  c3642e19816f  4bf81eb0
S3-history-412-f1of2-v2.png  68d19ccf0d48  53babed1
S3-history-412-f2of2-v2.png  06dbc366d178  b57b7ac2
S3-history-from-last-360-f1of3-v2.png  e9267277346c  5b7a39c2
S3-history-from-last-360-f2of3-v2.png  823376b5f314  1b6bd93a
S3-history-from-last-360-f3of3-v2.png  c3642e19816f  7c3e8e9b
S3-history-from-last-412-f1of2-v2.png  f1fdc8676c78  55f85f87
S3-history-from-last-412-f2of2-v2.png  06dbc366d178  ce0e7d96
S3-history-insufficient-360-f1of2.png  a6b39bbece5d  02ea2138
S3-history-insufficient-360-f2of2.png  4946d66461e7  607d8759
S3-pair-history-360-v2.png  27ac54c19b89  6964ddb5
S4-manage-all-records-360-f1of1-v2.png  a2656e86c559  bbe04fdf
S4-manage-all-records-412-f1of1-v2.png  484a18fa60c8  c0fc5335
S4-manage-records-360-f1of1.png  319f38c32bd8  d2c07939
S4-manage-records-412-f1of1.png  c241fbbd2760  55bd57c5
S4-pair-records-360-v2.png  1dbf30e8586e  49cc7df6
S4-records-360-f1of2-v2.png  a56b07f70acd  fdc5f763
S4-records-360-f2of2-v2.png  fd8921cc783a  61bc2f70
S4-records-412-f1of1-v2.png  c1c6f9565f28  f2b6c417
S4-records-all-reps-360-f1of3-v2.png  b429779685bd  94951a45
S4-records-all-reps-360-f2of3-v2.png  7cafa1f8355e  ec37636c
S4-records-all-reps-360-f3of3-v2.png  2f9243fd614d  c894c976
S4-records-all-reps-412-f1of2-v2.png  70fc7d47676d  d727e0a8
S4-records-all-reps-412-f2of2-v2.png  a3019e7c1dab  be287200
S4-records-exact-count-alternative-360-f1of2-v2.png  f1f8aed49140  6a102967
S4-records-exact-count-alternative-360-f2of2-v2.png  89a1aa55438d  90c5a046
S4-records-since-reset-360-f1of2-v2.png  dcdd1b76878a  87c9a867
S4-records-since-reset-360-f2of2-v2.png  57e0e06741a9  b7681c77
S5-pair-settings-360-v2.png  c428ae93e47f  1db55a24
S5-settings-after-360-f1of2-v2.png  d71d3615dbeb  2b7bb08f
S5-settings-after-360-f2of2-v2.png  3d98a976681f  aaf06b21
S5-settings-after-360-fs2-f1of3-v2.png  44d15cdfb412  e32a23a3
S5-settings-after-360-fs2-f2of3-v2.png  dceac737b526  228da339
S5-settings-after-360-fs2-f3of3-v2.png  bf815cb0e1dd  d8e0b78d
S5-settings-after-412-f1of1-v2.png  2168a9886517  66fdc455
S5-settings-after-412-fs2-f1of2-v2.png  94f4adc33127  d7ca5fe8
S5-settings-after-412-fs2-f2of2-v2.png  1bd486f8d0de  489f9640
S5-settings-before-360-f1of2.png  32d4676da21a  bbac4a32
S5-settings-before-360-f2of2.png  569c1ec7679c  74ab511b
S5-settings-before-360-fs2-f1of4.png  b9eaad682915  e65953ec
S5-settings-before-360-fs2-f2of4.png  f697206de109  f9a99406
S5-settings-before-360-fs2-f3of4.png  bd72468c1158  b24f8aad
S5-settings-before-360-fs2-f4of4.png  b9fef35bea76  21efd1c9
S5-settings-before-412-f1of2.png  f7041ee56e52  641b7c14
S5-settings-before-412-f2of2.png  7449457f6390  1f3aca10
S5-settings-before-412-fs2-f1of3.png  8b75ba119b1a  20d66322
S5-settings-before-412-fs2-f2of3.png  1be37f3fa28b  5fd4c3a9
S5-settings-before-412-fs2-f3of3.png  a0f602eb21b6  e3c7061b
S6-entry-points-360-v2.png  19c2b0424c5e  4234369a
S6-journey-360-v2.png  442b1334eb90  6221cc5c
```

# Revision 1 (rejected on 6 Dec 2026): kept for history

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
