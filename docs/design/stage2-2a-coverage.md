# Stage 2 piece 2a: what is drawn, and where to look

LOC-766 (stage 2, piece 2a). Checklist: [stage2-coverage.md](stage2-coverage.md), sections A (2a lines), B, C and G. Pictures are on the kit from piece 1 only; no new style. Sample data is test-person data (persona "Alex") and the strings that safety and consent rows show are copied from the code that draws them today.

## Where the pictures are

- `stage2-2a/compare-<row>.jpg`: one sheet per checklist row. Each frame is a row of four pictures: the **current screen** (live app, dark default, 412 wide, from the same harness), then the **new** one at 412 wide, 360 wide and 360 wide at 2.0x text. Where there is no separate live screen the cell says so (Workout options is a sheet inside the live Home; Recap story did not render).
- `stage2-2a/journey-workout.jpg` and `journey-progress.jpg`: the two tappable journeys as ordered steps.
- Full-size PNGs (330 files) were rendered on the server in `/tmp/loc766-evidence/final/{w412,w360,w360-fs2}` and are not committed (43 MB). Re-render: `PAPER_RENDER_SET=preview-2a PAPER_RENDER_WIDTH=360 PAPER_RENDER_FONT_SCALE=2 PAPER_RENDER_FRAMES="B0*" bash scripts/paper-render/run.sh` (frame ids or a row prefix ending in `*`; needs the Chromium setup in the harness README).
- In the preview app (`index.preview.js`, see stage2-design-system.md): Today, Train and Progress are tabs; every other screen opens by tapping through. Workout journey: Today > Start workout > tick set 2 (rest strip) > tick set 3 (personal best) > Finish > Finish workout > Workout complete > Share workout. Progress journey: Progress > View exercises (Lifts) > an exercise > View trend (Body metrics) > Progress photos row.

## Checklist line to frames

| Row | Line | Frames (ids in `src/preview/screens2a/frames.js`) |
|---|---|---|
| A2 | Community people icon with badge on Today | community-entry |
| A3 | Active-session mini bar | mini-bar |
| A6 | What's new sheet | whats-new |
| B01 | Today home: default, empty, loading, offline, long names | today-default, today-empty, today-loading, today-offline, today-long-names, today-failed-save |
| B02 | "Needs you" line, one frame per kind | needs-you-block-complete, needs-you-plan-update, needs-you-coach-decision, needs-you-check-in, needs-you-limitation, needs-you-limitation-generic, needs-you-recovery-planned, needs-you-recovery-fatigue, needs-you-re-entry, needs-you-plan-rebuilt, needs-you-nutrition-phase |
| B03 | Next workout states | next-week-complete, next-block-complete, next-re-entry, next-in-progress |
| B04 | Workout options sheet | options-sheet |
| B05 | Weigh-in prompt and sheet: normal, calm, open flag, positive screening score | weighin-normal, weighin-calm, weighin-flag, today-calm, today-flag, today-scoff |
| B06 | Plan rebuild choice and note sheet | plan-rebuild-note, plan-rebuild-choice |
| B07 | Plateau note, friends trained today, offers | offer-plateau, offer-friends, offer-coaching, offer-injuries, offer-see-who |
| B08 | Community unseen dot | community-unseen |
| B09 | Train home: default, empty, long names | train-default, train-empty, train-long-names |
| B10 | Plan detail, routine detail and editor, exercise detail, swap scope | plan-detail, routine-detail, routine-swap, routine-editor, exercise-detail |
| B11 | Manual builder, plan library, plan update (dry run), mesocycle builder, block reflection | manual-builder, plan-library, plan-update, plan-update-dry, mesocycle, block-reflection |
| B12 | Volume heatmap, history (clip delete), summary, build workout | volume-heatmap, workout-history, workout-history-clip, workout-summary, build-workout |
| B13 | Active workout logger states | logger-mid, logger-keyboard, logger-rest, logger-pr, logger-history, logger-clip, logger-skip, logger-finish, logger-nothing |
| B14 | Share card, clip camera | share-card, share-card-withheld, clip-camera |
| B15 | Injuries and limitations | injuries-list, injuries-empty, injuries-add, training-considerations, avoided-movements, avoided-movements-empty |
| B16 | Workout settings | settings-workout |
| C01 | Progress home: default, loading, calm, open flag | progress-default, progress-loading, progress-calm, progress-flag |
| C02 | Lifts, exercise progress | lifts, exercise-progress |
| C03 | Body metrics: normal, calm (with "A gentle pause" before it opens), open flag | body-metrics, body-metrics-calm, body-metrics-calm-pause, body-metrics-flag |
| C04 | Progress photos: normal, hidden | photos, photos-hidden |
| C05 | Recovery | recovery |
| C06 | Consistency, recaps, year of lifts, snapshots, weekly story | consistency, recaps, recap-story, year-of-lifts, snapshots, snapshots-confirm, weekly-story |
| G01 | Welcome and login | welcome, login |
| G02 | Article 9 consent | article9 |
| G03 | Start choice, onboarding 8 steps, setup complete, challenge join | start-choice, setup-complete, challenge-join, onboarding-1, onboarding-2, onboarding-3, onboarding-4, onboarding-5, onboarding-6, onboarding-7, onboarding-8 |

## Limits and what I could not settle

1. **"Training completed" (B03).** The checklist lists it as a next-workout state. The inventory and `HomeScreen.js` have only next workout, Week complete, Block complete and the re-entry prompt, so I drew those four plus workout in progress, and the Block complete frame stands for "training completed". If a separate state was meant, say which.
2. **Safety and consent rows draw today's behaviour only.** Calm, open flag and positive screening frames withhold what the code withholds (weight verdict, weekly change, photos row, weigh-in count). The Body metrics frames keep the trend weight figure and chart under calm and flag because `BodyMetricsScreen.js` withholds direction words, rate, weekly change and measurement change, not the figure (file header, lines 17-21). The weigh-in sheet frames follow the S15 table in the coverage file as the code reads today.
3. **S13 units.** Loads draw in kg only; the lbs variant is not drawn. Body weight stones are not drawn.
4. **Light only,** as piece 1 recorded. Current screens are the live dark default.
5. **Render artefacts, not design faults:** the pink dashed "fold" line at 915 px; sheets and dialogs are drawn inside a 915 px phone with a white 24 px strip above the scrim (page margin of the harness); fixed positions follow the harness converter.
6. **Two defects found and fixed while rendering:** the back chevron pointed the wrong way (it relied on a style transform the converter drops; now its own path), and at 2.0x text two side-by-side figures overlapped (now stacked from font scale 1.3, as the kit does elsewhere). The finish dialog and skip sheet now carry real actions so the journey completes.
7. **Not verified on a device.** Tapping was checked with Jest against a fake navigation, not in the running app.
