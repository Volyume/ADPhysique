# Numbered improvement suggestions to the approved design

LOC-754 (LOC-742 stage 1, piece 2). Written 2026-11-28 by senior-opus-1. Each first sentence is written so it can be ticked or unticked on a card. "Identity" = keeps white background, amber `#f5a623` as a marker only, charcoal text and buttons, neutral greys, restrained type, no AI-slop conventions. Evidence labels as in the assessment.

### S1. Use five tabs, with Community opened from the Today header.
- Screens: all (tab bar), Today header, Coach list.
- Problem: six tabs (every approved PNG, bottom bar); 58.7 dp per tab on a 360 dp phone, where the prototype shrinks labels to 9 px; "Community" label about 57 px at 10.5 px.
- Change: see `LOC-754-navigation-recommendation.md`.
- Evidence: HIG "Tab bars", M3 "Navigation bar" three to five (from memory); comparators use 3 to 5.
- Identity: yes. Effort: medium. Needs picture: yes. Brief: the navigation recommendation section 6, option 2.

### S2. Make every screen work at the largest phone text size.
- Screens: all.
- Problem: fixed pixel sizes in the prototype (`.tab` 10.5 px, shrunk to 9 px at 360 px or less by the prototype's own `@media(max-width:360px)`, `.detail` 13 px, `white-space: nowrap` on `.logaction`, `.coachrow .side`, `.tab`); at large text "3,802 kcal remaining" and "+ Log weight" on Today's grey panel compete for one row; "Training block on track" beside "Coaching" will collide.
- Change: let rows wrap: action moves under the label when the row is too narrow; section-head links drop under their heading; tab labels may shrink to a floor of 10 sp then hide behind icons only with accessibility labels kept.
- Evidence: WCAG 2.2 SC 1.4.4 Resize text; CLAUDE.md D104-3 one pass at maximum text size.
- Identity: yes. Effort: medium. Needs picture: yes. Brief: render Today and Nutrition at 360 dp with the system font scale at 2.0, showing the grey panel rows stacked (label and detail on top, the "+ Log weight" action on its own line, left-aligned) and the "Coaching" section head with "Training block on track" wrapped under the heading.

### S3. Raise every touch target to 48 points on Android.
- Screens: all.
- Problem: prototype `button{min-height:44px}`, `.coachrow` 44 px, `.textlink` 44 px.
- Change: 48 dp minimum on Android, 44 pt minimum on iOS, via a platform token; visual size unchanged, hit area grows.
- Evidence: M3 accessibility 48 by 48 dp; HIG 44 by 44 pt (from memory).
- Identity: yes. Effort: small. Needs picture: no.

### S4. Shrink the Nutrition summary once food is logged, so the meal diary is visible.
- Screens: Nutrition.
- Problem: the calorie panel and buttons take the top half of the screen (Approved-Nutrition, y 322 to 886 of 1,620 content px); with three logged meals the diary starts below the fold.
- Change: keep the approved panel for an empty day; once anything is logged, collapse it to one line (ring, "1,240 kcal remaining", three thin macro bars inline) that expands on tap. Example values are placeholders.
- Evidence: MyFitnessPal and MacroFactor keep a compact summary above a long log (from memory).
- Identity: yes. Effort: medium. Needs picture: yes. Brief: Nutrition with three meals each holding two foods; collapsed summary 72 pt tall on the grey surface with the ring at 32 px and the three macro bars side by side, the Log food and Scan buttons directly under it, and Meal 1 visible above the fold.

### S5. Give the empty calorie ring and empty macro bars a visible start state.
- Screens: Nutrition, Today rings.
- Problem: Approved-Nutrition ring and bars are all grey at 0 kcal; the ring reads as "broken" rather than "nothing yet".
- Change: show a short charcoal tick at the ring's start and the text "Nothing logged yet" in place of "0 kcal logged".
- Evidence: Nielsen heuristic 1, visibility of system status.
- Identity: yes. Effort: small. Needs picture: no.

### S6. Label the "•••" menus on Today and Train so people know what they hold.
- Screens: Today, Train.
- Problem: the "•••" on Today ("Next workout") and Train ("Active programme") has no label; its contents are unknown from the image.
- Change: keep the icon, give it an accessibility label ("Workout options", "Programme options") and show its options in a bottom sheet with plain text rows (Swap workout, Skip today, Edit plan).
- Evidence: Nielsen heuristic 6, recognition rather than recall; WCAG 4.1.2 name, role, value.
- Identity: yes. Effort: small. Needs picture: no.

### S7. Remove the duplicated "Injuries & limitations" row from Coach.
- Screens: Coach, Train.
- Problem: the same row appears on Approved-Train ("Manage programme") and Approved-Coach ("Your coaching plan").
- Change: keep it on Train next to the plan it changes; on Coach show it only if an injury is recorded, as a status line ("1 limitation applied").
- Evidence: Nielsen heuristic 8, minimalist design; one home per setting reduces "where did I change that?".
- Identity: yes. Effort: small. Needs picture: no.

### S8. Show the username on Coach as the person's name or hide it.
- Screens: Coach.
- Problem: "Your profile / allansdoug" shows a raw, truncated account handle.
- Change: replace it with a neutral detail line, "Account, settings and privacy". A display name would be personal data too, so it is not offered.
- Evidence: Nielsen heuristic 2, match with the real world; data minimisation on a shoulder-surfed screen (CLAUDE.md section 2).
- Identity: yes. Effort: small. Needs picture: no.

### S9. Give the Scan button a stronger outline.
- Screens: Nutrition.
- Problem: the outlined "Scan" (Approved-Nutrition) has a light grey border; `#e7e8e9` on white is 1.23:1.
- Change: border `#8e949a` or darker (at least 3:1 against white).
- Evidence: WCAG 2.2 SC 1.4.11 non-text contrast 3:1.
- Identity: yes. Effort: small. Needs picture: no.

### S10. Handle long programme and workout names without breaking the layout.
- Screens: Train, Today.
- Problem: Approved-Train "Men's Physique Off Season - Allan" already wraps to two lines at 26 px; a longer name pushes Start workout below the fold.
- Change: cap the heading at two lines with an ellipsis and full name on the plan detail; on Today cap the workout name at two lines.
- Evidence: observed wrap in the image; HIG "Typography" on truncation (from memory).
- Identity: yes. Effort: small. Needs picture: no.

### S11. Design the loading, offline and error states with the same calm parts.
- Screens: all.
- Problem: no approved image shows loading, offline or a failed sync.
- Change: grey skeleton blocks shaped like the panel and rows (no shimmer), an inline muted line "Offline. Changes are saved on this phone." under the header, and a calm toast for failures, matching CLAUDE.md conventions.
- Evidence: Nielsen heuristics 1 and 9; the app is offline-first (CLAUDE.md section 1).
- Identity: yes. Effort: medium. Needs picture: yes. Brief: Today in three frames: loading (panel and rows as `#f4f5f5` blocks), offline (muted one-line notice under the title, content shown), and a failed food log (toast at bottom above the tab bar, ink background, white text, "Could not save. We will try again.").

### S12. Explain the Progress "Strength 9 of 18" number in one line.
- Screens: Progress.
- Problem: "Last 30 days · exercises logged more than once" wraps awkwardly ("once" orphaned) and does not say what "stronger" means.
- Change: "Exercises where your best set improved in the last 30 days", with the "View exercises" link listing them.
- Evidence: observed orphan line in Approved-Progress; heuristic 2. No new statistic is introduced.
- Identity: yes. Effort: small. Needs picture: no.

### S13. Show the weight unit consistently with the person's setting.
- Screens: Progress, Today.
- Problem: Approved-Progress shows "204 lb" beside "180 kg × 20 reps" on the same screen, and Approved-Today shows "17,192 kg lifted".
- Change: both follow the unit setting; the image is sample data, so this is a rule for the system, not a picture fix.
- Evidence: observed mismatch; heuristic 4, consistency.
- Identity: yes. Effort: small. Needs picture: no.

### S14. Add a "you" section count to the Community segmented tabs only when there is something new.
- Screens: Community.
- Problem: Feed / People / Groups / You have no way to show new activity; Messages and Notifications are rows lower down with no counts.
- Change: a small ink count after "Messages" and "Notifications" rows, and an ink dot on a segment with new items.
- Evidence: heuristic 1.
- Identity: yes. Effort: small. Needs picture: no.

### S15. Show how the new screens look in calm mode, under an open ED flag and with a positive screening score, exactly as the app behaves today.
- Screens: Today, Nutrition, Progress (and Coach, which holds Progress today).
- Problem: the approved images show bodyweight, weigh-in prompts, progress photos and kcal in the normal state only; no safety-state frames exist.
- Change: render the existing gates, unchanged, in the new components. There is no single rule: each surface has its own gate, listed below (**Observed**, read 2026-11-28). The shared states come from `deriveSafetyState` (`src/lib/safetyState.js:40-46`): `suppressed = calm OR open ED flag OR failed read`; `scoffPositive` (screening score of 2 or more) is carried separately and added only on Today and Coach.

| Surface | Calm mode alone | Open ED flag or failed read | Positive screening score (SCOFF) adds |
|---|---|---|---|
| Today, weigh-in readiness line (the line that prompts for weigh-ins; piece 3 must confirm from code which approved element, the "Morning weight / Not logged today" row or the "Weigh-ins logged" ring, it maps to) | Silent (`HomeScreen.js:755-763`, `edSuppressed = safety.suppressed \|\| safety.scoffPositive`) | Silent (same line) | Silent (same line) |
| Today, last-weight figure carried into the weigh-in box | Shown (`HomeScreen.js:771-775`, `withholdsWeightFigures`, "calm alone leaves them") | Withheld (`safetyState.js:81-101`) | Not added by this verdict |
| Coach readiness ledger | Neutral (`YouScreen.js:287-296`, same `edSuppressed` formula) | Neutral | Neutral |
| Progress, Bodyweight figure (Approved-Progress "204 lb", "Current trend") | **Withheld**: the calm branch returns `ewmaNow: null`, `pillarFigure: false`, calm insight copy (`weightTrend.js:336-351`; `CoachProgress.js:9-10, 145-150`, "withheld ... under calm mode AND an open ED flag") | Withheld (same derivation) | Not part of this derivation |
| Progress photos row | **Hidden** (`useVisualPillar`, `CoachProgress.js:12-14`, fail closed; `safetyState.js:40-44` "exactly the photo hook's law"; CLAUDE.md section 2 before/after card) | Hidden | Not part of this gate |
| Nutrition, meal-reminder offer | Not offered (`DiaryScreen.js:849`, `calmMode` includes a failed read) | Not offered (`DiaryScreen.js:850`) | Not part of this gate |
| Nutrition, calorie banking | Available | Unavailable under an open flag (`DiaryScreen.js:570`) | Not part of this gate |
| Nutrition, kcal remaining and macro figures | No calm or flag gate found in `DiaryScreen.js` (grep for `isCalm`, `edFlagOpen`, 2026-11-28); not exhaustively traced into child components, so piece 3 must confirm from code before drawing | as left | as left |

Note for the code owner, not part of this task: the comment at `safetyState.js:88-90` says the Today prefill follows Home's broader withhold (covering calm and SCOFF), but `HomeScreen.js:2444` passes the narrower `weightFiguresWithheld`. Comment and code disagree; the table above follows the code.

This suggestion makes no change to the ED-safety system. Any frame that shows more than the table allows would be such a change and needs a founder decision (CLAUDE.md section 2).
- Evidence: the files and lines above.
- Identity: yes. Effort: medium. Needs picture: yes. Brief: Today, Nutrition and Progress in three sets, each drawn strictly from the table. Set A, calm mode alone: Today without the weigh-in readiness prompt and counting; Nutrition as approved but with no meal-reminder offer; Progress with the Bodyweight section showing the calm insight copy and no figure, and no Progress photos row. Set B, open ED flag or failed read: as set A, plus no last-weight figure in the weigh-in box and no calorie-banking control, with Beat UK signposting reachable. Set C, positive screening score with no flag and calm off: Today and Coach with the readiness line and ledger neutral, everything else as the approved images. Piece 3 takes every string from the code, not invented text, and confirms the Nutrition kcal row from code before drawing it.

## What I would not change, and why

1. **White background, charcoal primary button, amber only inside the button and as markers.** Passes contrast (17.26:1 and 8.51:1) and is the identity.
2. **One primary button per screen.** The clearest hierarchy improvement over the current app.
3. **The eyebrow, subject, button order.** Learnable across screens.
4. **Train's eight-segment week bar.** Instantly readable, with text carrying the meaning.
5. **Hairline lists for secondary navigation.** Quiet, consistent, no card clutter.
6. **The 600 / 500 / 400 weight system and tabular numbers.** Mature and calm.
7. **Start workout on both Today and Train.** Two intents (daily and programme), one action; the duplication helps.
8. **Coach's plain-language status ("Training on track") above the review button.** States the conclusion first, then offers the reasoning.
