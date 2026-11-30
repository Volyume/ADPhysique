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

---

# Round 3 (2026-11-29): not passed; escalated to the CEO

**Verdict: not passed.** Items 42 to 45 are fixed. My first round-3 record called this a pass, but I recorded that pass without having opened the 2a frames round 1 left out. They are reviewed below, and they hold 8 defects (46 to 53, 5 M and 3 L). The brief allows three rounds, so these go to the CEO rather than to a fourth round.

Inspected: `4ab754a9486879974e442ff7166dd8cd194e16a1` (LOC-785, 3 commits on the round-2 candidate `45abd8932`).

## Which frames the candidate changed (measured)

I generated the HTML of every frame from base `45abd8932` and from the candidate: 111 2a frames and 126 2b frames, each at 412, at 360, and at 360 with 2.0x text. I then compared base against candidate, ignoring paths. Changed frames:
- **2a at 412 and at 360 (13 each):** the nine logger frames (`logger-mid`, `-pr`, `-keyboard`, `-rest`, `-history`, `-clip`, `-skip`, `-finish`, `-nothing`), plus `train-default`, `mini-bar`, `plan-detail` and `mesocycle`.
- **2a at 360 with 2.0x text (16):** the same nine logger frames, plus `train-default`, `mini-bar`, `plan-detail`, `body-metrics`, `body-metrics-calm`, `body-metrics-flag` and `exercise-progress`.
- **2b (1 in every variant):** `settings-units`.
- **Unchanged:** every other frame, including every Community frame. `ClampedName` (`parts.js:146` subject blocks, `community/common.js:82` person labels) changed only `train-default`, `mini-bar`, `plan-detail`, `mesocycle` and the logger title. No Community name is long enough for the new control to change.

`plan-detail` and `mesocycle` show the long programme name whole, without a link, at 412. That is correct, since the name is not cut there.

## Renders behind the item 42 to 45 checks

- I re-rendered `logger-mid` and `logger-pr` at 360 (normal and 2.0x), and `train-default`, `mini-bar` and `body-metrics` at 360 with 2.0x text, from `4ab754a94`. All are byte-identical to the builder's renders.
- The builder's last commit (`3955dcba1` to `4ab754a94`) changed only `Logger.js` and a test file, so the builder's other renders, made after `3955dcba1`, stand.
- I rendered `settings-units` at 360 with 2.0x text and viewed it: "Stone / kg / lb".

Items 42 to 45 are fixed, with no new defect in those frames.

## Round 1 frames not opened until now

Rendered at 412 from `4ab754a94` and viewed:
- B06, B07, B10 to B12, B14 to B16;
- C02, C04 to C06;
- onboarding steps 2 to 4 and 6 to 8;
- `challenge-join`, `start-choice`, `options-sheet`, `login`, `whats-new`;
- the logger frames round 2 left out (`logger-history`, `-clip`, `-skip`, `-nothing`).

These frames pass, apart from the defects below.

46. **M (class of item 28).** Today's plan-rebuild banners (`plan-rebuild-choice`: an amber fill with an underlined "Update"; `plan-rebuild-note`: an underlined "See") use the banner and link style that round 2 removed from Coach. Its producer was not swept. Use the row or attention-line pattern the kit uses elsewhere.
47. **M (class of item 1).** The same things carry different names on different screens:
    - The active programme is "Men's Physique Off Season – Alex" on Today, Train and the mini bar. It is the long look-alike name ("…Upper Lower Hypertrophy, High Volume Variant A") as the active plan on `plan-detail`, `mesocycle` and `plan-library`.
    - The goal is "Build muscle (lean gain)" on Coach, "Lean gain" on Adjust training plan and onboarding step 7, and "Lean bulk" on the coaching decision.

    One sample world means one name for each, unless the code shows two different things.
48. **M.** Lifts lists "EZ-bar curl · Same as 30 days ago" under "Getting stronger". That is an untrue claim for that group. List only the lifts that improved.
49. **M.** The time-range control on `exercise-progress` ("4 weeks · 12 weeks · 6 months · All") and on `volume-heatmap` uses the same segmented bar as block progress ("Week 3 of 8"). It reads as progress, not a choice, and the selected range is not identifiable. Draw it as a selector with a visible selected state.
50. **M.** `offer-coaching` puts a second full-width dark button ("Set up coaching") straight under "Start workout", so Today has two equal primary actions. Make the offer secondary.
51. **L (class of item 5).** `weekly-story`: "averaging 1625 kcal a day" lacks the thousands separator the shared formatter adds.
52. **L.** The Volume screen says the sets are shown "against the target range", but no row shows a range.
53. **L.** `photos-hidden` lists four rows that each read "Hidden". One line saying the figures are hidden would do.

## Escalation

Under the brief ("Max 3 rounds, then escalate to the CEO; never lower the bar"), items 46 to 53 go to the CEO. The CEO decides how they are fixed and checked. The samples are not passed while they stand.

Two notes for the implementation plan (LOC-769):
- A name of 24 or more characters that fits can still be tapped open, and then shows "Show fewer lines" under a name that was never cut (QA, LOC-785). Production must show the control only when the name is cut.
- The live weight-reminder question is with the founder on LOC-784.

---

# Round 3b check after the CEO's decision (2026-11-29): failed

**Verdict: the check fails. Items 46 to 53 are fixed, but the changed frames hold 5 defects (54 to 58).** Under the CEO's ruling on LOC-788, any defect fails this check.

Inspected: `50468f1d51898961fa50e7466f384eda5085ed7a` (LOC-789, 1 commit on `4ab754a94`, qa-haiku-1 approved at that SHA).

**Changed frames, measured by me.** I ran the harness's Jest stage myself from base `4ab754a94` (the LOC-785 worktree) and from the candidate (the LOC-789 worktree): 111 2a frames and 126 2b frames, at 412, at 360 and at 360 with 2.0x text. Comparing HTML with paths removed gives 26 2a frames and 5 2b frames, the same in every variant. That matches the builder's list exactly.

**Viewed:** all 31 at 412 and at 360 with 2.0x text, from the builder's PNGs under `/tmp/loc768-round3b/png/`. The 360 normal-text renders were not viewed one by one; at 412 and at 360 with 2.0x text these layouts showed no width problem.

**Items 46 to 53: fixed.**
- **46:** every "needs you" line is a plain row with its action and a chevron, with no fill and no underline.
- **47:** one programme name and one goal label.
- **48:** "Getting stronger" lists only lifts that improved.
- **49:** both time ranges use the kit's selector, with a visible selected range.
- **50:** Start workout is the only dark button on Today.
- **51:** "1,625".
- **52:** each Volume row draws the live range bar.
- **53:** one line in place of the four "Hidden" rows.

## Defects

54. **M (`volume-heatmap`, new in item 52).** The rows draw the live three-tone range bar, but none of the words the live screen uses to explain it. Live `VolumeHeatmapScreen.js` groups the rows under band headings with counts and carries one legend (`:80`, `:748`). It also says each row's band in its spoken label (`:520-524`), because the bar is hidden from screen readers (`RangeBar.js`). As drawn, the bar is an unexplained graphic. Draw the band grouping and the legend the screen has.
55. **M (`lifts`).** The headline reads "9 of 18" exercises getting stronger (`W.STRENGTH`), but the list under "Getting stronger" has 4 lifts (`LIFTS_IMPROVED`). One page, two counts. Derive the figure from the same list, or have the list hold all nine.
56. **M (class of item 1; `nutrition-food-insights`, `-calm`, `weekly-story`, `coach-weekly-story`).** The one logged food day sits on three different days:
    - the Nutrition diary shows it on "Today, 24 Nov" (2,177 kcal remaining, so 1,625 eaten);
    - Trends puts the 1,625 on Monday 23 Nov and draws 0 for today, Tuesday (`KCAL_WEEK`: "Yesterday's three meals were logged; today's food is not logged yet");
    - the weekly story for Mon 16 to Sun 22 Nov says food was logged on 1 of those 7 days, averaging 1,625 kcal.

    One sample world means one day.
57. **L (`exercise-progress` at 2.0x).** The "38 kg" label inside the plot sits where the line starts, so the line runs through it. This comes from the round-3 label change (item 45), which I checked only on Body metrics. Keep the labels clear of the line.
58. **M (`nutrition-food-insights`, `-calm`, at 2.0x).** In Calories, the day labels ("Wed", "Thu"…) are struck through by the bar tracks, because the labels overflow into the bars. The day names must stay readable at the largest text size.

## Notes for the implementation plan (LOC-769)
- The decision screen now draws the goal label "Build muscle (lean gain)" where the live screen prints the engine's phase label "Lean bulk" (`weeklyCoach.js:433`). Production must make that change in the screen, without changing the coaching engine's output, which is a hard bound.
- From round 3: show the full-name control only when the name is cut.

---

# Round 3c check (2026-11-29): failed on two small defects

**Verdict: the check fails. Items 54 to 58 are fixed, but the changed frames hold 2 defects (59 and 60, both L).** Under the CEO's ruling, any defect fails this check.

Inspected: `61e5548117680c3290d6e744e302d6ba63e5be97` (LOC-793, 1 commit on `50468f1d5`, qa-haiku-1 approved; item 56 per the CEO's ruling on LOC-796).

**Changed frames, measured by me.** I ran the harness's Jest stage from base `50468f1d5` (the LOC-789 worktree) and the candidate (the LOC-793 worktree), for all 237 frames at 412, at 360 and at 360 with 2.0x text. That gives 46 2a frames and 3 2b frames in every variant, matching the builder's list exactly. For the 36 Today-family frames, the only text change at every size is "3,802 kcal remaining" becoming "2,177 kcal remaining", which I verified by diffing the extracted text.

**Viewed:** at 412 and at 360 with 2.0x text: `volume-heatmap`, `lifts`, `progress-default`, `exercise-progress`, `body-metrics`, `weekly-story`, `coach-weekly-story`, `nutrition-food-insights` and `-calm`. At 412 only: `today-default`, `today-flag`, `weighin-normal`, `community-entry` and `options-sheet`. The other Today-family frames were checked through the text diff above.

**Items 54 to 58: fixed.**
- **54:** Volume has the legend, band headings with counts, each row's band in its spoken label, and the footer line, all in the live wording.
- **55:** "4 of 5" on both Lifts and Progress, with 4 lifts listed.
- **56:** one food log. Today and the diary show 2,177 kcal remaining. Trends shows Fri 2,358 and Tue 1,625, averaging 1,992. The story for 16 to 22 Nov counts the Friday. The calm frame keeps totals and charts and drops the judgement words, as live `FoodInsightsScreen.js:19-26` does.
- **57:** chart labels sit in a gutter beside the plot.
- **58:** day names have their own column at 2.0x.

## Defects

59. **L (`nutrition-food-insights`, `-calm`; producer `LineChart` in `screens2a/ProgressScreens.js:82`).** The new calorie and protein trend charts mark only the latest day. The live charts mark every logged day when there are six or fewer (`FoodInsightsScreen.js:501` and the protein chart's `showDots`). The caption also says "Each point is a logged day", so with only the end marked, the Friday point isn't visible as a point. Draw a dot on each point under the same rule.
60. **L (`body-metrics` and `-calm`/`-flag` at 2.0x).** History rows split the weight from its unit across lines ("Mon 23 Nov · 92.4 / kg"). Keep each figure and its unit together. This wrap has been there since round 2, and I missed it in rounds 2 and 3. The frames are on this check's list because of their chart.

---

# Round 3d check (2026-11-29): failed

**Verdict: the check fails. Items 59 and 60 are fixed, but the changed frames hold 2 defects (61 and 62, both M).** One of them was caused by the item 60 fix.

Inspected: `a13a16dd7dedaa906815628f24769f0a1a7ec215` (LOC-798, 1 commit on `61e554811`, approved by qa-haiku-1).

**Changed frames, measured by me.** I ran the Jest stage from base `61e554811` (the LOC-793 worktree) and the candidate (the LOC-798 worktree), for all 237 frames at three sizes. Results:
- 102 frames differ in their HTML (71 2a, 31 2b), in every variant.
- With the no-break space read as a space, only the 6 chart frames still differ: `body-metrics`, `-calm`, `-flag`, `exercise-progress`, `nutrition-food-insights` and `-calm`.

Both counts match the builder's. The builder's pixel list (53 frames whose picture changes) was not re-measured by me.

**Viewed:**
- At 412: `nutrition-food-insights`, `-calm`, `body-metrics` and `exercise-progress`, with the base beside them.
- At 360 with 2.0x text: every 2b frame on the pixel list, and 2a `today-default`, `body-metrics`, `logger-history`, `exercise-detail`, `logger-finish`, `mini-bar`, `routine-detail`, `routine-swap`, `share-card`, `train-default` and `workout-history`. `today-default`, `body-metrics` and `logger-history` were viewed beside the base.

**Items 59 and 60: fixed.**
- **59:** each Trends chart dots both logged days. The seven-point Body metrics and exercise charts show the line alone, as the live charts do; the live charts have no "latest" mark.
- **60:** at 2.0x the History rows break at the "·" ("Mon 23 Nov · / 92.4 kg"). Today's last-workout line and the logger history sheet now break between items, not inside them.

## Defects

61. **M (`nutrition-food-insights`, `-calm`, at 2.0x; caused by the item 60 fix in `T`/`joinFigureUnit`, `kit/Type.js`).** The "This week" figure is clipped at the card edge: "1,992 kcal/d". The base wrapped it to "1,992 / kcal/day". Joining "1,992 kcal/day" made a run wider than its line, and a run that cannot break is cut off. The join must never make text clip, at any size. For example, let a figure that cannot fit wrap or step down a size, rather than hold it on one line. Sweep every large figure for the same effect.
62. **M (`coach-setup` at 360 and at 2.0x).** In the training-style cards, the titles do not fit: "Powerbuil" is cut off, and "Minimalist" runs past the card's border. The base is the same, so this predates LOC-798. The frame is in this check because its "3 to 6 reps" wrap changed. Card titles must stay whole and inside their card at the largest text size.

## Note for the implementation plan (LOC-769)
The live Body metrics chart also draws each weigh-in as a faint dot (`BodyMetricsScreen.js:1325`, `dots2`), and the live exercise chart marks personal bests in gold (`ExerciseDetailScreen.js:1128`). The preview draws neither. Production keeps them.

---

# Round 3e check (2026-11-29): failed on two small defects

**Verdict: the check fails. Items 61 and 62 are fixed, and the four classes the new clip check found are fixed, but 2 small defects remain (63 and 64, both L).**

Inspected: `506985f964a694da6a7a9b93e73c83fa69e6d3fe` (LOC-800, 2 commits on `a13a16dd7`, approved by qa-haiku-1, which also reran the clip check: 0 hits).

**Changed frames, measured by me.** I ran the Jest stage from base `a13a16dd7` (the LOC-798 worktree) and the candidate (the LOC-800 worktree), for all 237 frames at three sizes. Comparing HTML gives 32 frames (11 2a, 21 2b): 28 at 412 and at 360, and 32 at 360 with 2.0x text. That matches the builder's list.

**Viewed**, from the builder's PNGs under `/tmp/loc768-round3e/`:
- Every frame whose picture changed, at 360 with 2.0x text: `article9`, `setup-complete`, `exercise-detail`, `progress-default`, `body-metrics`, `exercise-progress`, `coach-review`, `coach-setup`, `community-rules`, `nutrition-credits`, `nutrition-targets` and `-calm`, `recipe-builder`, and `food-insights` and `-calm`.
- At 412: `weighin-normal`, `progress-default`, `exercise-detail`, `article9`, `coach-review` and `recipe-builder`.
- Beside the base: `food-insights` and `coach-setup` (at 2.0x), `community-rules` (contact box) and `coach-review` (at 412 and at 360).

The frames whose HTML changed only by a break character render byte-identical (builder's comparison).

**Items 61 and 62: fixed.**
- **61:** at 2.0x, "1,992" sits over "kcal/day", both whole and inside the card, with no overlap below. At 412, "92.4 kg" stays on one line.
- **62:** at 2.0x on 360, the training-style cards go one per row, with every title whole.
- **The four other classes:** day names, macro figures, the web address and the bullets all now stay inside their boxes. The Community rules address now wraps after "volyume." where the base ran into the box's padding.

## Defects

63. **L (`nutrition-targets`, `-calm`; class of item 5).** Gram figures are written without a space: "228g", "547g", "78g", "57g". The rest of the samples write "228 g" (the Trends protein line "your 228 g target", the recipe "0 g P"). The live screen writes `{grams}g` (`NutritionTargetsScreen.js:256`), but item 5 holds the samples to one formatter. Write them the same way everywhere.
64. **L (`coach-review` at 412; introduced by LOC-800's sweep of the `Review.js` stat cells).** The three stats ("3 sessions", "58 total sets", "Triceps most trained") fitted on one row at 412 in the base. Now every cell takes the width of the widest content, so the row breaks into an uneven two-plus-one with "Triceps" alone underneath. Size each cell by its own content, or keep three across where they fit. At 360 the wrap is right, since the base clipped "Triceps" there.

---

# Round 3f check (2026-11-29): failed on one defect

**Verdict: the check fails. Items 63 and 64 are fixed, but one defect remains in a changed frame (65, M).**

Inspected: `c9cb44b58b8d105d8c0abef6027d16ffa62460f5` (LOC-802, 2 commits on `506985f96`, approved by qa-haiku-1).

**Changed frames, measured by me.** I ran the Jest stage from base `506985f96` (the LOC-800 worktree) and the candidate (the LOC-802 worktree), for all 237 frames at three sizes. 5 frames differ, all 2b and in every variant: `coach-review`, `nutrition-targets`, `-calm`, `coach-goal-change-summary` and `nutrition-education`. No 2a frame differs. This matches the builder's list.

**Viewed:** all 5 at 412 and at 360 with 2.0x text, from the builder's PNGs under `/tmp/loc768-round3f/`.

**Items 63 and 64: fixed.**
- **63:** gram figures read "228 g", "57 g", and "519 g (−28 g)" on the goal summary. The summary's arithmetic holds: −28 g carbs and −5 g fat make −157 kcal.
- **64:** at 412 the three review stats sit in one row. At 2.0x "Triceps most trained" drops whole to the next row.

## Defect

65. **M (`nutrition-education`, at every size; older than LOC-802, in scope because its gram copy changed).** In "4. How to actually track", each tip's lead-in is drawn as a small muted caption above the rest of its sentence: "A Log it in the app.", then "B Weigh the protein source dry/raw," over "eyeball the rest.", then "C Or repeat meals.". In the live screen each tip is one paragraph that opens in bold (`NutritionEducationScreen.js:122-136`, `<Strong>Weigh the protein source dry/raw,</Strong> eyeball the rest.`). So the sample inverts the emphasis: the bold lead-in becomes the faintest text. It also breaks tip B mid-sentence, which at 2.0x reads "B", then "Weigh the protein source dry/raw,", then "eyeball the rest." Draw each tip as one paragraph with a bold lead-in.

---

# Round 3g check (2026-11-29): passed. The review is complete

**Verdict: passed.** Item 65 is fixed and no defect remains. Every defect raised since round 1 (1 to 65) is fixed.

Inspected: `2191512818872a9f519495cdc09e945950402f77` (LOC-804, 1 commit on `c9cb44b58`, approved by qa-haiku-1).

**Changed frames.** The diff touches one preview source file, `b/nutrition/Info.js`, plus a test and a spec. Within it, only `NutritionEducation` changes: the section-4 data and two new row parts, `Tip` and `TipMark`. The file's other screens, Dietary and Credits, are untouched. So `nutrition-education` is the only frame that can change, which agrees with the builder's measured list of 1 frame in every variant.

**Viewed:** `nutrition-education` section 4 at 412 beside the base, and at 360 with 2.0x text.

- **65:** each tip is one paragraph with a bold lead-in that runs into the sentence ("**Weigh the protein source dry/raw,** eyeball the rest. ..."), beside a filled letter circle. Tip B is whole. At 2.0x the circle stays round and the paragraph wraps beside it.

## The samples that passed
The approved samples are the tree at `2191512818872a9f519495cdc09e945950402f77`: the 2a and 2b frames, preview code only, with no production file changed.

## Notes for the implementation plan (LOC-769)
1. Show the full-name control only when a name is actually cut. A fitting name of 24 or more characters must not offer "Show fewer lines" (from round 3).
2. The decision screen shows the goal label "Build muscle (lean gain)". Production makes that change in the screen and never changes the coaching engine's "Lean bulk" output (`weeklyCoach.js:433`).
3. Keep the live Body metrics weigh-in dots (`dots2`) and the gold personal-best marks on the exercise chart. The preview draws neither.
4. Keep the samples' formatting rules: one figure-and-unit formatter (no-break space for inline text; display figures as a wrapping row of whole pieces), spaced units ("228 g"), and the width-only clip check run over every screen.
