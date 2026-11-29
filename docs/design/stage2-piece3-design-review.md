# Stage 2, piece 3: consolidated design review, round 1

LOC-768. Reviewer: reviewer-opus-1, 2026-11-29. **Verdict: not passed. 41 defects (10 S, 20 M, 11 L).** Round 1 of 3.

Inspected: 2a `8bb23042d6f244bd99cbd0c30ccf3239a1cfed7b` (LOC-766) and 2b `1c8fe4509a196a76bb1ee3c3fe9a432d179b3e29` (LOC-767), both on piece 1 `95628057d`. I looked at their existing renders and made no new ones: 2a in `/tmp/loc766-evidence/final/{w412,w360,w360-fs2}` and `docs/design/stage2-2a/journey-*.jpg`; 2b in `/tmp/loc767/new-{412,360,fs2}` and `/tmp/loc767/sheets-412/journey-*.png`. I compared them against `Approved-All-six-screens.png` (LOC-742 attachment). The standards are the owner's 13-point checklist (LOC-742 brief, section 8), suggestions S2 to S15, and the owner's choices recorded on LOC-768.

Severity: **S** blocks the pass (wrong data, a safety-state error, a checklist failure, or a departure from an approved screen). **M** must be fixed before the pass. **L** must be fixed, but nothing else depends on it. A note "(class)" means the fault comes from shared data or a shared kit part. Fix it there, then check every frame that uses it, not only the one named.

## Whole app (both halves together)

1. **S (class). The two halves show two different people on two different days.** 2a: "Tue, 24 Nov", 3,802 kcal remaining, 92.5 kg, "9 of 18". 2b: "Thu 17 Sept", 2,650 then 1,025 kcal, Trend 82.4 kg, "Strength up on 8 of 8", Conventional Deadlift 140 kg. As a result, Today says 3,802 kcal remaining while Nutrition says 1,025, and Progress says 92.5 kg while Coach says 82.4 kg. The checklist questions on consistency and invented figures cannot pass. Fix: give both halves one sample persona and one date from a single module under `src/preview`, then re-render the frames whose figures change.
2. **S (class). Journeys do not follow from their own steps.**
   - Workout: step 4 shows 3 sets ticked, but step 5's dialog says "2 sets across 1 exercise". The summary then shows 52 min, 21 sets and 7 exercises, and the share card (step 7) is for "Back Width A", not the workout just finished.
   - Food logging: an empty day plus one 264 kcal food produces a full three-meal diary with 1,025 kcal remaining.
   - Weekly check-in: trend 82.4 kg on Coach but 82.3 kg in the check-in. Sessions 2 of 4 in the check-in, 3 of 4 in the decision. Trend +0.09 kg a week, then +0.07. The goal is "Build muscle (lean gain)", but the decision says "Maintenance". The decision covers 7 to 13 Sep for a 14 to 20 Sep check-in. Coach shows "Latest weekly review · 16 Nov" on a 17 Sept day.
   - Coaching review: the review shows 2 sessions, the decision 3 of 4.

   Each step must show the state the previous step left.
3. **M (class). Figures do not grow with text size, so at 2.0x each figure is smaller than its own label.** Examples: the Today and Train rings ("1 of 4", "20"), Nutrition "1,025", water "0.0 of 3.0 litres", and the logger's set, kg and reps cells. This fails S2. Fix the kit's figure and stat parts once.
4. **M. "Sample data" is marked in different ways.** 2b puts it in the header's top-right slot, where Today has the date and people icon. On Community it sits under the title. 2a does not mark it at all. Use one treatment, outside the phone frame, for both halves.
5. **L (class). Number and date formatting is inconsistent.**
   - "34 kg x 8", "32 kg x 9" and "180 kg x 20" use the letter x; the approved screens use "×".
   - Separators mix "·" and " - " ("7 days logged - trend 82.3 kg", "45-Degree Hip Extension - heavier weight").
   - Date ranges use both "–" and "-".
   - "Sept" and "Sep" both appear.
   - "-0.2 kg" uses a hyphen, not a minus sign.

   Put these through one shared formatter.
6. **S. Safety states are missing for three surfaces that weight figures or prompts reach.**
   - Coach is not drawn under calm mode or an open flag, yet it shows "Trend 82.4 kg, +0.09 kg a week". S15's table says Coach holds Progress, and the Progress bodyweight figure is withheld in both states.
   - The calm-mode "A gentle pause" interstitial with the helpline (`BodyMetricsScreen.js:925-950`) is not drawn.
   - The check-in's "Daily weight reminders" dialog is not drawn under calm mode, an open flag or a positive screening score.

   Draw what the code does in each of these states.

## Today

7. **L.** The Morning weight and Nutrition rows each carry both "+ Log weight" or "+ Log food" and a chevron, giving two tap targets in one row. The approved screen has the action only. Remove the chevron, or show what tapping the row opens.
8. **L.** In the long-names frames, Today's next workout is "Upper Body Strength A, long variant…" while Train's next workout is "Upper Chest & Arms". It is the same state, so both screens must name the same workout.

## Train

9. **M.** The next-workout marker is lost. The approved screen uses an amber filled circle with a play symbol for next and a filled charcoal tick for done. The sample has bare grey glyphs, so the next workout no longer stands out. Restore the approved markers.
10. **M. Programme management takes over the screen.**
    - Manage programme (4 rows), Plans (4 rows) and Saved workouts follow Recent sessions.
    - Five overlapping names appear: "Training blocks", "Past blocks", "Previous plans", "Archived plans" and "Plan library".
    - "Training block: Block 3 of this programme · Week 3 of 8" repeats the header.
    - "This week" repeats Today and Progress.

    The brief says management should stay "accessible without dominating". Give each destination one entry and a distinct name, removing no destination.
11. **S. Long names stop being distinguishable at 2.0x text on a 360 phone.** The programme title shows "Men's Physique O…" and the logger shows "Incline dumbbell…", and neither frame offers a way to see the full name. This breaks the owner's look-alike-names choice. At large text, allow more lines or keep the distinguishing tail. Make the full name reachable and give it to the screen reader.

## Active workout logger

12. **M.** The header is upside down: the exercise name sits above the close, "Exercise 1 of 7" and Finish bar. Put the bar first and the name under it.
13. **S. The kg and reps cells do not look editable.** They are plain text with no field outline. `logger-keyboard` shows neither a focused field nor a keyboard. This fails "controls clearly identifiable". Draw the field and its focused state.
14. **M.** When rest starts, the rest timer inserts a block of about 76 px above the sets, so every row and tick box moves down mid-set (compare `logger-mid` with `logger-rest`). Pin the timer so no target moves.
15. **S. The personal best is false.** Before set 3 the header already reads "Best set 34 kg x 8". Set 3 at 34 × 8 then shows "New personal best: 34 kg x 8", and the summary repeats it. A tie is not a new best. The standalone `logger-pr` frame also shows no personal-best indicator at all.
16. **L.** The keyboard row's "Same as last" wraps to two lines inside its button at 412.

## Workout complete and share

17. **M.** "Share workout" is the dark primary button and "Done" is bare text. After a workout, most people tap Done, so make sharing secondary. The back link reads "Today" while the Train tab is active.

## Progress, Body metrics

18. **M.** The approved "Personal best" label is missing from the Leg press panel ("Leg press / 180 kg x 20"), so the panel no longer says what it is. The approved screen also has "× 20 reps".
19. **S. Body metrics History invents a "Tue 24 Nov · Not logged" row in the normal, calm and flag frames.** The live History lists weigh-ins only, grouped by week under a week header (`BodyMetricsScreen.js:1477-1530`). Under calm mode or an open flag, `bodyMetricsPolicy.js` withholds even the "weighed N of M mornings" count, so a missed-day row adds weigh-in pressure the code does not have. Draw the week groups exactly as the code does.
20. **M.** The trend chart has no dates and no scale, so it reads as a decoration. Draw the labels the live chart has.

## Nutrition and food logging

21. **M.** The date control is drawn as a bordered two-line box. The approved control is a plain row: chevron, calendar icon, "Today, 24 Nov", chevron. Restore it.
22. **L.** "Higher-calorie day" uses the same bar-chart icon as the Progress tab.
23. **M.** The "Want a nudge to log?" card appears on a full diary, between the tools and Trends. Draw it under the condition the code uses (`DiaryScreen.js` around 849). If the code shows it on every day, place it last.
24. **M.** The same offline state is drawn two ways. `shell-sync-offline` has a small outlined "Add custom food" button and a text "Clear search". `nutrition-search-offline` has a dark full-width button and an outlined one. The sheet is also titled "Add to Lunch" in one and "Add to Meal 2" in the other. Use one design and one naming.
25. **L.** The food search has a close X, which says it is a modal, but the tab bar also shows. Choose either a modal or a pushed screen.

## Coach, review, check-in, decision

26. **S. Coach repeats Progress, and the repeated figures disagree with it.** Coach shows "Your progress" (Training, Body, Progress photos, Recovery) and "Looking back". The approved Coach has neither, and Progress is now a tab of its own. The figures conflict with the Progress tab (8 of 8 against 9 of 18, 82.4 kg against 92.5 kg). This is the "duplicated statistics" the brief rules out. Link to Progress instead of repeating it.
27. **M.** The Community row sits under "Safety checks", and it is the only row there with a leading icon. Give it a group that fits.
28. **M.** When a check-in is open, an amber-filled banner with an underlined "Start check-in" link repeats the "Weekly check-in · Check-in is open" row directly below it. The amber fill and the underlined link appear nowhere else in the app, and amber is meant as a marker only. Keep one of the two.
29. **S. The decision screen turns a once-ever note into a permanent lead paragraph.** In code, "Your coach learns most from consistency…" shows once ever, as a small note with a bulb icon (`CoachOutputScreen.js:3183-3190`, `showAdherenceWhy`). In both journeys it is drawn as a lead paragraph that pushes the decision ("Add 1 set to each muscle group", Apply) down. Draw it the way the code shows it.
30. **L.** The "View coaching review" button opens a screen titled "Weekly volume review". Use one name for both.
31. **L.** On the review, every "What went well" item repeats the same line ("Consistent small improvements…", `CoachReviewScreen.js:488`). Show it once, under the heading.

## Community

32. **S. Community departs from the approved screen in two places.**
    - The approved screen has Messages and Notifications as labelled rows. The sample replaces them with three unlabelled header icons, and S14's counts have nowhere visible to go.
    - The approved empty Groups state has the "Train with others" heading and a dark "New group" button. The sample demotes it to a list row.

    Restore both.
33. **M.** The empty Feed ends with "Find people" as bold plain text with no control styling. The brief asks for empty states that encourage genuine participation.
34. **M.** "0 trained today · 1 member" on My groups advertises inactivity. Do not show zero counts.
35. **M.** The group chat's message field is drawn at the top, under "No messages yet". Put it at the bottom.
36. **L.** The person's profile shows the handle three times: "@iron_mara" as the title, then "iron_mara" and "@iron_mara".

## Screens before the app, settings

37. **M.** The Article 9 consent title is cut to "Health and nutrition data..." at 412. Consent wording must be readable in full.
38. **M.** Setup complete shows "Sample rationale: …" as text a user would read. Draw the format of the real output and keep the sample label outside the frame.
39. **L.** On Welcome, "Volyume" appears twice: once in the header and once as the wordmark.
40. **M.** The sign-out confirmation draws today's "Your data is safe in the cloud…" (`useAccountActions.js:78`). LOC-396 is correcting that wording about kept photos, scans and videos, so draw the LOC-396 wording. Its button "Sign Out" is in title case, while the row says "Sign out".
41. **L.** Units shows "Kg". This copies `SettingsUnitsScreen.js:20`; the unit is written "kg".

## Passed (no defect found)

Today default, loading and offline (apart from items 7 and 8). Nutrition empty: the S5 start tick and "Nothing logged yet" are present. Nutrition compact summary: it keeps the remaining kcal, protein, carbs and fat as numbers, as the owner chose. Nutrition calm and flag: they match S15, with no reminder offer and no higher-calorie day under the flag. Logger finish, skip and nothing-logged dialogs. The check-in form, including the disabled submit with its reason. The error page. Coach empty and set-up. Settings landing, account, privacy and units (apart from item 41). Today calm, flag and positive screening, which match S15 rows 1 and 2.

## Not covered in this round

I did not open these 2a frames one by one: B06, B07, B10 to B12, B14 to B16, C02, C04 to C06, onboarding steps 2 to 4 and 6 to 8, and challenge-join. In 2b I skipped the remaining settings, Community and Coach sub-screens. Two notes on what this means:

- The class items above (1 to 5) apply to these frames too.
- Round 2 will check them only where those fixes change them.

The owner's usage rule limits each re-review to changed screens, so these frames are not re-opened otherwise.

---

# Round 2 (2026-11-29)

**Verdict: not passed. All 10 blocking defects from round 1 are fixed; 4 new defects remain (1 M, 3 L), plus one live-app safety finding that is not a sample defect.** Round 2 of 3.

Inspected: combined candidate `45abd8932160258d6e179ea7b9f22727a3e12494` (LOC-782; B `d7ed3b9be`, C `b71182617`, A `ffc476140`). I re-rendered only what had been wiped, from that tree at concurrency 1: B's 38 changed 2a frames at 412, 13 of them at 360 with 2.0x text, and the 2b check-in form and confirm frames. C's 59 2b renders were used as delivered.

## Round 1 items: all fixed

1 to 41 are fixed in the frames I checked. For each, the round-1 item number, then what I saw:
- **1, 2:** one persona and one date, 24 Nov. The journeys now follow from their own steps: 3 sets and 850 kg through to the share card, 3,802 − 264 = 3,538 kcal, and a check-in and decision for 16 to 22 Nov that agree with Body metrics.
- **3:** figures scale with their labels at 2.0x.
- **4:** the sample marker sits outside the phone.
- **5:** ×, the en-dash date ranges and "Sep" are consistent.
- **6:** Coach under calm mode and the flag (the Progress row drops body and photos), the "A gentle pause" interstitial with the helpline, and the reminder dialog under the gates are all drawn.
- **7 to 20, 21 to 41:** fixed as listed in the round-1 sections.

## New defects

42. **M. The logger at 2.0x text on 360.** The "Last" cell breaks "32 kg × 9" over three lines in every set row (`logger-mid`, `logger-pr`, `logger-keyboard`, `logger-rest`). The reference figure must stay on one line, as the kg and reps fields do. For example, move it under the set number at large text. The logger is the screen used fastest during training.
43. **L.** "Show full name" appears under a programme name that is already shown in full: "Men's Physique Off Season – Alex" on `train-default` and `mini-bar`. Show the link only when the name is cut.
44. **L.** Units reads "Stone / kg / Lbs". Write the unit "lb", lower case like "kg", as the approved Progress screen does ("204 lb").
45. **L.** On Body metrics at 2.0x, the chart's weight labels take about half the chart width and squeeze the line. Fewer labels, or labels inside the plot, at large text.

## Live-app safety finding (not a sample defect; needs a founder decision)

The weekly check-in's "Daily weight reminders" prompt reads: "Logging your weight each morning makes your coaching more accurate… Enable a daily nudge?" In the live app it shows whenever notification permission is still undetermined, with no calm-mode, open-flag or screening gate (`WeeklyCheckInScreen.js:1084-1101`). The sample correctly draws it under an open ED flag (`coach-check-in-confirm-flag`). CLAUDE.md section 2 makes the ED-safety system founder-gated, so the samples must not change this. It goes to the founder as a question.

## Round 3 scope

Only the frames items 42 to 45 change:
- logger frames at 360 with 2.0x text;
- `train-default` and `mini-bar`;
- `settings-units`;
- `body-metrics` at 2.0x.
