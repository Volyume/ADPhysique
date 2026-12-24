# Coaching engine review, 24 December 2026

Review only. No source file was changed, nothing was committed or built. This file is the only addition to the repo.

**The standard used.** The owner's bar: "It should be the best coach in the world ever." Every section is judged against that, not against "acceptable".

**How findings were proven.** Real engine modules were run through jest from scratch files outside the repo (`C:\Users\Admin\AppData\Local\Temp\claude\s\998096889050\scratchpad\engine\nut\__tests__\e1..e4.test.js` for nutrition and the weekly coach, `...\engine\training\__tests__\p1..p4.test.js` for training). "RAN" means the numbers shown came from the real function. "READ" means code reading only. "OPINION" means a coaching judgement.

**Labels.** "Bug" = behaviour differs from the engine's own stated intent (the comment, test or decision is cited). "Owner decision" = changes a rule, threshold or wording, so nothing moves without the owner.

**What was not verified (be aware).**
- Time zones: jest pins Europe/London (confirmed: offset -60 in July, 0 in December). No other zone was tested.
- **Two areas named in the brief were not reviewed: maintenance estimation (`effectiveMaintenance*.js`, `maintenanceInputs.js`) and the plan builder (`src/lib/plan/*`, `src/lib/structure/*`).** Also not reviewed in depth: `coachPrecedence.js`, `coachIntervention.js`, `coachDecline.js`, `blockAdvisor.js`, `interBlock.js`, `learnedRange.js`, `swapEngine.js`, `recovery/*`.
- Comparisons with MacroFactor, Carbon and RP are from general knowledge of what they publish. No source was fetched. Treat them as opinion.
- The decisions register was searched for each bug's topic (unusual week, off-target count, maintenance and recomp changes, lay-off, the 5% cap, D153, D252), not read whole. A ruling missed by those searches would turn a "bug" into an "owner decision".
- Line numbers from the two delegated passes (training, copy) were spot-checked: 46 quoted strings were matched by script against the cited lines. Other agents are editing the tree, so lines may drift; the quoted text is the anchor.
- The eating-disorder safeguards, calm mode and the SCOFF screener were not reviewed for change. Section 4 only says where the engine leans on them.
- Screens were read, not run. Where a finding depends on what a screen shows, it says so.

---

## 1. How the engine works, in one page

**Weekly coach** (`src/lib/weeklyCoach.js`, `runWeeklyCoach`, line 692). Called by `CoachOutputScreen.js:2172` with the last 60 weigh-in rows, the week's check-in, session counts, PRs, the calorie target and the maintenance figure.

1. **Enough data?** Fewer than 3 different weigh-in days in the last 7 days: hold (`:227`). A note on the check-in plus fewer than 5 weigh-in days: hold as an "unusual week" (`:239`). First week of a phase, or fewer than 4 weigh-in rows in total: "keep logging" (`:1217`, `:1280`).
2. **Sessions.** Under half the planned sessions done: everything is held, "stabilise first" (`:1292`).
3. **Weight trend.** Two trends are computed.
   - A plain smoothed average (alpha 0.1 per reading, `:67`) feeds the safety reads and the "kg this week" label.
   - A trend-following version that clamps upward spikes (`robustTrend.js:182`) feeds the on-target decision.
   - Both compare today with the newest point at least 7 days old, divided by the weeks actually elapsed.
4. **On target?** Goal rates in % of bodyweight a week: steady cut -0.375, fast cut -0.6, recomp -0.125, maintenance 0, lean bulk +0.1875, bulk +0.375 (`:462`, `:500`). The band is 20% of the goal rate plus 0.05, never under 0.15 (`:1174`). In a gain phase the first 4 weeks ignore a fast gain (`:1203`).
5. **Calories.** A change needs: a calorie answer or 5 food-diary days, a count of 2 earlier off-target weeks at high confidence or 3 otherwise (so three or four weeks running including this one, section 3.22), and 2 weeks since the last change (`:1424`, `:1536`). Steps: cut too slow -150 (or -100), cut too fast +125, bulk too slow +150, bulk too fast -125 (`:1656-1680`). With 4 weeks of weigh-ins and a maintenance figure the step is resized from the energy balance at half strength (`nutritionEngine.js:350`). Capped at 5% of the target (`:1727`). Maintenance and recomp never get a change.
6. **Safety on top.** Rapid loss (1.5% a week with energy 2 or less, on a cut) adds calories at once (`:1433`). The fat-free-mass floor, a failed food read, an open or new eating-disorder flag and a positive wellbeing screen each block a cut. The sex floor (1,500 men, 1,200 women) is applied when a change is applied (`coachApply.js:85`).
7. **Training.** Energy, soreness, stress and sleep make a recovery grade 1 to 4; sessions done, PRs and the block trend make a performance grade 1 to 4 (`:327`, `:375`). The pair gives sets per muscle: -2 (with a recovery-week flag), 0, +1, +2 or +3 (`:433`). Joint pain, or illness or injury in the note, blocks any increase (`:1360`). Only one of calories and sets changes in a week (`:1924`).
8. **Recovery week and diet break.** A recovery week is suggested when 2 of 4 signs are present (`:2032`). A diet break is suggested from week 8 of a cut (`:2057`).

**Starting targets** (`nutritionEngine.js:1017`). Mifflin-St Jeor (or Katch-McArdle with a trusted body-fat figure) times an activity factor, moved by the goal (-22% to +14%), then the sex floor, then the 1.5% loss gate. Protein from a table by goal and approach, fat by g per kg with a floor of the larger of 0.5 g per kg and 40 g, carbohydrate takes the rest.

**In the workout** (`livePrescription.js`). Double progression on the last 3 sessions of the exercise: below the rep range twice, drop one step; top of the range with effort 3 or easier, add one step and restart at the bottom of the range; otherwise same weight, one more rep. Steps: 2.5 kg compounds from 60 kg, smaller below, capped at 5% of the load; dumbbell and kettlebell ladders. More than 14 days off eases the weight by 10% or 15%. History older than 45 days is ignored.

**Block.** Six weeks: effort ladder 3, 2, 2, 1, 1 reps in reserve, then a recovery week at about half the sets (`plan/science.js:136-140`). Weekly sets per muscle: growth 10 to 20, focus to 30. Caps of 25 working sets and 8 exercises a session.

**Plateau** (`algorithms.js:1834`): best set unchanged across 4 sessions spanning 3 weeks. **Records** (`algorithms.js:482`): estimated max, heaviest weight, most reps at a weight.

---

## 2. What the best coach in the world would do that Volyume does not yet

Picture an elite strength and nutrition coach with this person's log open every Sunday. Each item below is deterministic, uses data the app already holds, and needs no AI and no new screen unless flagged. All are **owner decisions**. Risk is stated for each.

### 2.1 Judge the last three weeks, not one week at a time
- **Rule.** Inputs: the stored weekly rates. Condition: the average of the last 3 weekly rates is outside the band, and at least 2 of the 3 are on the same side. Then change calories.
- **Why.** RAN (200 seeded simulations, section 5.1 item 1): with maintenance over-estimated by 300 kcal, 28% of runs were still losing slower than the band edge after 14 weeks; and with everything correct, 1 run in 9 still got a calorie change from noise alone.
- **Example.** Weeks read -0.11, -0.24, -0.17%: average -0.17% against a goal of -0.375%. "Over the last three weeks your weight trend is down about 0.14 kg a week. Your plan aims for 0.3 kg. Your calorie target comes down by 100 kcal."
- **Benefit.** Fewer stalled months. **Risk.** Slightly slower first reaction (one extra week at most). **Owner decides:** the window (3 weeks suggested).

### 2.2 Remember what was said last week and follow up
- **Rule.** Inputs: last week's saved output and this week's data. If a change was made, say what happened since. If a hold was promised to be reviewed, review it by name.
- **Example.** "Two weeks ago your calorie target came down by 100 kcal. Since then your trend has gone from 0.1 kg a week to 0.3 kg. That change did its job, so nothing moves this week."
- **Note.** `coachIntervention.js` and `coachStory.js` already compute much of this. Little of it reaches a screen (section 6, finding P3).
- **Benefit.** Trust: the coach is seen to follow through. **Risk.** Low. **Owner decides:** where on the review it sits.

### 2.3 Notice which days go wrong
- **Rule.** Inputs: 4 or more weeks of food diary and sessions by weekday. Condition: the average intake on the same one or two weekdays is 20% or more over target in 3 of 4 weeks; or the same planned weekday session is missed 3 weeks of 4.
- **Example.** "Monday to Thursday you average 2,140 kcal against a 2,150 target. Fridays and Saturdays average 2,900. That is the whole gap between your plan and your trend. Before your coach lowers the target, it is worth trying to bring those two days nearer 2,400." And: "Your Thursday session has been missed 3 weeks out of 4. Would a 3-day week suit you better?"
- **Benefit.** Fixes the cause instead of cutting calories for someone who already eats on target 5 days in 7. **Risk.** Must be withheld under calm mode or an open flag (the safety system decides, not this rule). **Owner decides:** thresholds and wording.

### 2.4 Adapt the plan to the life the data shows
- **Rule.** Inputs: planned and completed sessions for 4 weeks. Condition: completed is under 75% of planned for 3 of 4 weeks, and the missed sessions are real misses, not a temporary restriction. Then offer the plan at the frequency actually achieved.
- **Example.** "You have trained 3 times a week for a month on a 5-day plan. A 3-day plan that covers every muscle twice would fit the weeks you are actually having. Rebuild it?"
- **Benefit.** Stops the weekly "sessions were inconsistent" message for someone whose plan is simply too big. **Risk.** Must be an offer, never automatic. **Owner decides:** yes or no.

### 2.5 See trouble coming
- **Deload due.** "Next week is your recovery week. Expect fewer sets and the same weights."
- **Plateau forming.** Inputs: best set per session. Condition: 2 flat sessions (one short of the plateau rule). "Bench Press has matched 80 kg for 9 twice running. One more rep on your first set this week keeps it moving."
- **Calendar.** Inputs: the date. Condition: the week containing 25 December or 1 January, or a week the user marks as away. "Scale weight is usually up for a few days after Christmas. Your coach will not change your target on this week alone." The engine already has the mechanism (the unusual-week hold); it only needs to say so in advance.
- **Diet length.** At week 6 of a cut: "Two more weeks and your coach will suggest a short break at maintenance."
- **Benefit.** No surprises. **Risk.** Low. **Owner decides:** which of the four.

### 2.6 Know when to change nothing, and say why with numbers
- **Rule.** Every hold states the measured rate, the planned rate, the reason for waiting, and the date it will be looked at again.
- **Example.** "Your trend is down 0.2 kg a week, a little under the 0.3 kg your plan aims for. One slow week is normal, so your target stays at 2,150 kcal. If next Sunday looks the same, it comes down."
- **Benefit.** The most common week stops reading like a status code (section 6, findings P4 to P6). **Risk.** None. **Owner decides:** wording.

### 2.7 Read the first two weeks of a cut as water, as it already does for a bulk
- **Rule.** Mirror of `GAIN_SETTLE_WEEKS` (`weeklyCoach.js:690`): in the first 2 to 3 weeks of a cut, a loss faster than planned is read as on target unless the rapid-loss safety gate fires.
- **Why.** RAN (section 5.1 items 3 and 4): a 1 kg first-week water drop made the coach add 19 kcal in week 3.
- **Benefit.** No pointless early change that also uses up the 2-week cooldown. **Risk.** The rapid-loss gate must stay senior and untouched. **Owner decides:** yes or no, and the number of weeks.

### 2.8 Coach maintenance and recomp, not just watch them
- **Rule.** Today these two goals never get a calorie change (`weeklyCoach.js:1656-1680`). A coach would correct a maintenance client who has drifted for 3 weeks.
- **Why.** RAN: maintenance, gaining 0.55 kg a week for 5 weeks: no change, and the reason shown is "Your weight is not moving at the planned rate yet, but your targets stay the same this week."
- **Example.** "Your weight has drifted up about 0.5 kg a week for three weeks. To hold steady your coach lowers your target by 125 kcal."
- **Benefit.** Two of the six goals get real coaching. **Risk.** Recomp was deliberately kept off the cut levers (EN-4); a small symmetric step is a different thing but the owner must rule. **Owner decides:** whether maintenance and recomp may move calories, and the step.

### 2.9 Connect sleep, energy and performance over weeks
- **Rule.** Inputs: sleep hours and energy from check-ins, block trend. Condition: in the last 6 check-ins, the weeks under 6.5 hours of sleep are also the weeks with no PRs or a "struggled" verdict.
- **Example.** "In your last six weeks, the three where you averaged under 6.5 hours of sleep are the three with no progress on your main lifts. Sleep looks like the limiter, not the plan."
- **Benefit.** Stops the coach adjusting training for a sleep problem. **Risk.** Six points is thin; say "looks like", never "is". **Owner decides:** yes or no.

### 2.10 Handle illness, injury and time off as a coach would
- **Illness in the note.** The engine already holds increases (`:1360`). A coach also says what next week looks like: "You mentioned being ill. Your first session back starts about 10% lighter and your coach ignores this week's weight."
- **Time off.** RAN (section 3.9): after more than 45 days away the old weight is offered with no easing at all, while 15 to 45 days gets 10 to 15% off. A coach eases more after a longer break, not less.
- **Pain.** READ: joint pain flagged at the check-in holds sets, but the next workout still adds weight to that lift if the reps were hit. A coach holds the weight on the lifts that load the painful joint until the flag clears.
- **Benefit.** The moments people most often quit. **Risk.** Load easing rules need care. **Owner decides:** the easing table past 45 days; whether pain holds load.

### 2.11 Celebrate the right things at the right size
- **Rule.** One line, with a number, when: a rep or weight record on a main lift; 4 weeks in a row on target; all planned sessions done for 4 weeks; a cut reaching 5% of bodyweight lost. Nothing for cheap records.
- **Example.** "Four weeks in a row at the planned rate. That is 1.3 kg down with every session done."
- **Benefit.** Effort is acknowledged without hype. **Risk.** Weight-loss milestones must be withheld under calm mode or an open flag (existing rule). **Owner decides:** which milestones.

### 2.12 Say how sure it is
- **Rule.** Replace the "Confidence: low" label with the evidence and what would raise it.
- **Example.** "Based on 3 morning weigh-ins and your check-in. With 5 or more, your coach can act a week sooner."
- **Benefit.** Honest about its limits, and tells the user how to help. **Risk.** None. **Owner decides:** wording.

### 2.13 Ask the one question the data cannot answer
- **Rule.** When weight is off plan and the diary says on target for 3 weeks, the missing fact is usually unlogged food or a change in daily movement. A coach asks. One extra check-in question, shown only in that situation: "Has anything changed in your week: fewer steps, more meals out, a new job?" Flagged: this is a new question on an existing screen.
- **Benefit.** Avoids cutting calories for the wrong reason. **Owner decides:** yes or no.

### The ten that would move the engine furthest towards the bar

1. Judge the trailing three weeks (2.1).
2. Every hold and every change carries the person's numbers and the next review date (2.6, with section 6).
3. Follow up on last week's call by name (2.2).
4. Coach maintenance and recomp (2.8).
5. Weekday pattern in intake and missed sessions (2.3).
6. Offer the plan at the frequency actually trained (2.4).
7. Ease properly after long breaks and hold load on reported pain (2.10).
8. Early warnings: recovery week due, plateau forming, holiday weeks (2.5).
9. Settling weeks at the start of a cut (2.7).
10. Evidence line in place of the confidence label (2.12).

---

## 3. Proven bugs

Twenty-two findings. All RAN unless marked. Ordered by severity.

### 3.1 HIGH. Recovery-week sessions are fed into progression as failed sessions
- **Where.** `src/screens/ActiveWorkoutScreen.js:3213` (history rows are built with `isDeload: false` hard-coded). The rule that should exclude them: `src/lib/livePrescription.js:894`, "deload sessions never enter history at all".
- **Input.** Rep range 8 to 12. Normal session 100 kg for 10, 10, 9. Then two recovery-week sessions at 100 kg for 7, 7 (the engine's own recovery-week reps for a base of 10).
- **Output.** Next session: 97.5 kg for 8, reason `LOAD_DROP_CONSECUTIVE_MISS`, and the explanation reads "Lowered to rebuild. Your last two sessions at 100 kg finished below the rep range". With the sessions stamped as recovery-week: 100 kg for 11.
- **Also.** An earned increase is erased: 100 kg for 12, 12, 12 gives 102.5 kg on its own, but 100 kg again once one recovery-week session follows it.
- **User harm.** The week after every recovery week, the app lowers the weight and tells the lifter they failed twice, for doing exactly what it asked.
- **Fix.** In that loop, read the session's block-week row and set `isDeload` from it. **Bug.**

### 3.2 HIGH. The plateau counter counts from the wrong end
- **Where.** `src/lib/algorithms.js:1868-1881`. The loop runs newest to oldest and resets on progress, so the count that survives is the run at the oldest end. Intent, `:1896`: "The stalled run is the consecutiveStalls + 1 sessions ending at the newest".
- **Input and output.**
  - Best sets, newest first, 110, 100, 100, 100 kg for 10 (a record today): `plateau: true`, "Your best set here has not moved in about 3 weeks", and the Home banner selects it.
  - 100, 100, 100, 90 (three flat sessions now): `plateau: false`.
- **User harm.** "Has not moved" on the day of a personal best; silence during a real stall.
- **Fix.** Stop counting at the first comparison that shows progress. **Bug.**

### 3.3 HIGH. In the hardest weeks, an honest "Hard" rating blocks every weight increase
- **Where.** `src/screens/ActiveWorkoutScreen.js:3202-3211` builds history with no `weekRir` (grep finds none in the file). The rule that needs it: `src/lib/livePrescription.js:306-314`, "the effort rating must not punish the effort the plan asks for".
- **Input.** 100 kg for 12, 12, 12 in an 8 to 12 range, session rated Hard (4), in a block week that asks for 1 rep in reserve.
- **Output.** As production builds it: hold at 100 kg (`HOLD_EFFORT_VERY_HARD`). With `weekRir: 1` supplied: 102.5 kg. Four such sessions in a row still hold at 100.
- **User harm.** Block weeks 4 and 5 ask for hard sets. A lifter who rates them truthfully never gets a weight increase in those weeks.
- **Fix.** Add `weekRir` to the same history rows. **Bug.**

### 3.4 HIGH. Ticking a sore muscle, or writing any note, is read as "you flagged an unusual week"
- **Where.** `src/lib/weeklyCoach.js:952`: `hasUnusualEvent: !!(checkin?.notes?.trim())`. The check-in screen appends its own sentences to the note (`src/screens/WeeklyCheckInScreen.js:1245-1250`: "Joint pain flagged this week." and "Sore: chest, quads."). The engine knows these are not the user's words: `:1359` strips them before reading the note for illness, citing "structured data enters the engine ONCE".
- **Input.** Cut, week 5, weigh-ins on 4 of the last 7 days, calories on target. Case A: no note. Case B: the user ticks chest and quads as sore, types nothing. Case C: the user types "Felt great this week".
- **Output.**
  - A: normal review, confidence medium.
  - B and C: `data_hold`, with the message "You flagged an unusual week and there are only a few weigh-ins. The scale is not a reliable guide right now. Your calorie target stays the same."
- **User harm.** Anyone who weighs in 3 or 4 days a week and ticks a sore muscle (a normal week for most lifters) gets no review, and is told they said something they did not say. With 5 or more weigh-in days the same note only lowers confidence, which adds a week before any change.
- **Fix.** Use `stripAutoNotes(checkin.notes)` at line 952, as line 1359 already does. Whether a plain free-text note should count as "unusual" at all is an **owner decision**; the auto-appended sentences counting is a **bug**.

### 3.5 HIGH. Weeks with no verdict are counted as "off target"
- **Where.** `src/lib/weeklyCoach.js:992` (the data-hold result stores `onTarget: false`), `:2809` and `:2863` (`onTarget ?? false` turns "unknown" into "off target"), read by `src/lib/offTargetChain.js:52`.
- **Input.** Two weeks running with too few weigh-ins (each saved as a data hold), then this week, the first with a real off-target reading.
- **Output.** `consecutiveOffTargetWeeksFor` returns 2 after the second hold week, which is the count that unlocks a change. The engine itself reports the data-hold week as `trend: { onTarget: false, delta: null }`.
- **User harm.** Two weeks of too few weigh-ins followed by one measured off-target week satisfies the gate, so calories move on a single week of evidence. The engine's stated position (`:1272`): "UNKNOWN is the honest answer".
- **Fix.** Store `onTarget: null` when the trend is unknown; `offTargetChain.js:52` already treats anything other than `false` as breaking the run. Check the three screens that read `trend.onTarget` first. **Bug.**

### 3.6 MEDIUM-HIGH. "Off-target weeks in a row" ignores the direction
- **Where.** `src/lib/offTargetChain.js:49-58`. The engine's contract, `src/lib/weeklyCoach.js:665`: "weeks trend has been off-target same direction".
- **Input.** Cut. Two weeks ago off target, last week too fast (count now 1). This week reads too slow (losing 0.05% a week).
- **Output.** Count becomes 2, and the engine cuts calories: `change: -110`, "Your weight trend is coming down more slowly than the rate you chose."
- **User harm.** A too-fast week followed by one slow week (often the same water coming back) triggers a cut on a single slow week of evidence. This is the oscillation on noise the cooldown was meant to stop.
- **Fix.** Save the off-target direction with each output and restart the count when it flips. **Bug.**

### 3.7 MEDIUM-HIGH. After a coach calorie change the macros no longer add up to the calorie target, and fat can fall below its own floor
- **Where.** `src/lib/coachApply.js:82-103`: protein is held, fat and carbohydrate are both multiplied by new kcal / old kcal. That only balances if protein is scaled too. The floor it bypasses: `src/lib/nutritionEngine.js:1166` (fat never under the larger of 0.5 g per kg and 40 g), and `:1173` shows the intent that the target equals the macro sum.
- **Input.** Woman, 60 kg, steady cut: 1,780 kcal, protein 168 g, fat 48 g, carbohydrate 169 g. Eight coach reductions of 5% each.
- **Output.** Target 1,200 kcal, protein 168 g, fat 33 g, carbohydrate 114 g. Those macros add up to 1,425 kcal, 225 over the target shown beside them. Fat is 33 g against the engine's 40 g floor.
- **Caller.** READ: the apply handler saves that object unchanged (`src/screens/CoachOutputScreen.js:1361`, `targets: computed.targets`).
- **User harm.** The diary shows a calorie target and macro targets that contradict each other. Whoever follows the macros eats 225 kcal over the target, the trend reads "too slow", and the coach cuts again.
- **Fix.** Hold protein, set fat to the larger of its scaled value and the engine floor, and give carbohydrate the remaining calories (the same order `calculateNutritionTargets` uses). **Bug.**

### 3.8 HIGH for those affected. Assisted machines are progressed as if the assistance were the load
- **Where.** `src/lib/livePrescription.js:924-934` (the evidence carries no load meaning); `src/screens/ActiveWorkoutScreen.js:6612` uses it for display only. Intent, `src/lib/algorithms.js:493-500`: "every ordinary comparison INVERTS - less is stronger".
- **Input and output** (assisted pull-up, 40 kg of assistance).
  - Top of the range reached: "Increase to 41.25 kg" (more help as the reward).
  - Two missed sessions: "Reduce to 38.75 kg" (less help after failing).
  - 30 days off: "Ease to 34 kg" (15% less help after a break).
- **User harm.** Every "ease" makes the exercise harder. Assisted pull-ups and dips are beginner staples.
- **Fix.** Pass the load meaning into the evidence and invert the step and the easing. **Bug.**

### 3.9 HIGH. After more than 45 days off there is no easing at all, against the ruled table
- **Where.** History older than 45 days is dropped as not comparable (`src/lib/livePrescription.js:898-907`), so the resolver falls back to the last weight (`:1742-1743`), and the lay-off and "ease back in" trims only touch a resolved load (`:1710`). The ruled table (D237 item 17, 20 December 2026, and `:1204-1210`): "10 % after 15 to 28 days, 15 % after 29 to 56, 20 % after 57 or more".
- **Input.** Last session 100 kg for 10, 10, 9.
- **Output.**

| Days off | Ruled | Weight offered |
|---|---|---|
| 14 | 100 | 100 |
| 15 to 28 | 90 | 90 |
| 29 to 45 | 85 | 85 |
| 46 to 56 | 85 | 100 for 8 |
| 57, 90, 200 | 80 | 100 for 8 |

- **With "I haven't trained" answered.** 20 days: 85.5 kg. 40 days: 80.75 kg. 50 days: 100 kg. 90 days: 100 kg.
- **User harm.** The longer the break, the less the easing. A lifter back after three months is handed their old working weight. The 20% tier can never be reached. `eliteRound1.layoffReturn.test.js:10-14` records this as a known limit.
- **Fix.** Apply the lay-off tier and the ease-back trim to the fallback weight as well. **Bug** against D237 item 17. (Easing beyond 20% for very long breaks would be an owner decision.)

### 3.10 MEDIUM. Drops and trims land on dumbbells and kettlebells that do not exist
- **Where.** `src/lib/livePrescription.js:541-543` and `:1240` (drop by the gap to the next bell up), `:297-302` (trims rounded to 0.25 kg). The same fault is described and fixed for the keypad only at `:160-165`.
- **Output.** 12 kg kettlebell after two misses: 8 kg (the shelf has 10). 10 kg dumbbell: 7.5 kg. 20 kg kettlebell with a readiness trim: 18 kg. 22.5 kg dumbbell after 20 days off: 20.25 kg. 48 kg kettlebell at the top of its range: 50.5 kg.
- **Fix.** Use the existing "previous bell" helpers for drops and snap trimmed bell loads down to the ladder. **Bug.**

### 3.11 MEDIUM. Above 20 reps, more reps read as no progress
- **Where.** `src/lib/algorithms.js:127` clamps reps at 20 in the estimated max; the plateau rule compares only that estimate.
- **Input.** 50 kg for 20, 22, 25, 30 over four weeks.
- **Output.** `plateau: true`, "Your best set here has not moved in about 3 weeks", suggestion: swap the exercise.
- **Who.** Calves, abs, and plans that build to 20 reps before adding weight.
- **Fix.** When both best sets are at the same weight and at or beyond the clamp, compare reps. **Bug** (the same class was fixed for records after the owner's 85 kg for 40 report, `:743-747`).

### 3.12 MEDIUM. Personal volume limits can come out upside down
- **Where.** `src/lib/algorithms.js:1353-1355`. Intent, `:26-29`: minimum below target below maximum.
- **Output.** Chest, good pump, 6 sets a week: `mev 8, mav 7, mrv 23`. Chest with pain and missed reps at 24 sets: `mev 2, mav 21, mrv 20`.
- **User harm.** READ: with the minimum above the target, the session rules can neither add nor remove a set for that muscle.
- **Fix.** Clamp to minimum <= target <= maximum after adapting. **Bug.**

### 3.13 MEDIUM. A "recovery week needed" alert fires during a recovery week
- **Where.** `src/lib/algorithms.js:831`; neither caller suppresses it (`src/hooks/useProgressData.js:401-408`, `src/screens/CoachReviewScreen.js:346`). Intent, `:817-825`: "a week off is not a drop".
- **Input.** Three weeks averaging 10 reps, then the planned recovery week at 7.
- **Output.** `deload: true`, "Your average reps per set have dropped over the last 4 weeks". A change of rep range (15 to 5) gives the same.
- **Fix.** Skip recovery-week buckets, or require the same rep range at both ends. **Bug.**

### 3.14 LOW-MEDIUM. Going unassisted for the first time earns no record
- **Where.** `src/lib/algorithms.js:488`. Intent, `:1788`: "Zero assistance is the BEST outcome".
- **Output.** 0 kg assistance for 8 against a history of 10 kg assistance for 8: no record. 20 against 30: "least assistance" record.
- **Fix.** Let the assisted branch run when the new weight is 0. **Bug.**

### 3.15 LOW-MEDIUM. Rest-pause and myo-rep totals set the recovery-week reps
- **Where.** `src/screens/ActiveWorkoutScreen.js:3304-3305` filters warm-ups only. Intent, `src/lib/algorithms.js:434-441`: a cluster row's reps are a sum.
- **Output.** A myo-rep row of 50 kg for 27 gives a recovery-week straight set of 50 kg for 24.
- **Fix.** Exclude cluster rows there. **Bug.**

### 3.16 LOW. The stored adaptation note says "dropping 1 set" while the number goes up
- **Where.** `src/lib/algorithms.js:1279-1280`.
- **Output.** `currentSets: 4, mev: 6`, decision "drop a set": `nextWeekSets: 6`, text "Dropping 1 set to allow recovery". Stored on the event only; it does not change the plan.
- **Fix.** Do not clamp a drop upwards. **Bug.**

### 3.17 LOW. "At least 4 days this week" is not the rule, and three screens disagree on the number
- **Where.** `src/lib/weeklyCoach.js:1217` tests 4 rows in the whole 60-row history, while the message at `:1283` says "Log your morning weight on at least 4 days this week". The weekly gate at `:227` needs 3 different days. `src/lib/trialActivation.js:30` says 3, `src/lib/coachContext.js:95` says 4.
- **User harm.** A user with 3 mornings sees a checklist row "3 of 3" ticked next to "at least 4 days".
- **Fix.** One number, one constant, quoted in every message. **Bug** for the mismatch; the number is an **owner decision**.

### 3.18 LOW. The phase week number uses fixed 168-hour weeks
- **Where.** `src/screens/CoachOutputScreen.js:1901-1903`.
- **Output.** Phase started Monday 23 March 2026 00:00. On Monday 30 March at 00:30 (after the clocks go forward) the week number is still 1. It becomes 2 at 01:00. The autumn change is unaffected.
- **Impact.** One hour a year. Use `civilDayDifference` as `shouldSuggestDietBreak` does. **Bug.**

### 3.19 MEDIUM. The reason can say "your calorie target stays the same" above a calorie increase
- **Where.** `src/lib/weeklyCoach.js`: the reason (`whyThisWeek`) is chosen from the recovery state, the change from the trend, and nothing reconciles them.
- **Input.** Lean bulk, 70 kg, losing 1.37 kg a week, energy 1 of 5, off target for several weeks.
- **Output.** `adjustments.calories.change: +110` together with the reason "Your recovery is down. Your calorie target stays the same until it is back."
- **User harm.** The review contradicts itself on one card. Not traced: which of the two the screen gives more weight.
- **Fix.** When a calorie change survives, the reason must be a calorie reason. **Bug** (the engine's own rule, `:1175`: the evidence shown must be the evidence the decision used).

### 3.20 LOW-MEDIUM. The decision trend counts several weigh-ins on one morning as several days
- **Where.** `src/lib/robustTrend.js:182-216` has no same-day collapse. The plain trend has (`src/lib/weeklyCoach.js:76-88`, "one weight truth per local day").
- **Input.** Twenty days at 82.0 kg, then 84.0 kg this morning, saved once or saved six times.
- **Output.** Plain trend: 82.2 both ways. Decision trend: 82.04 with one row, 82.25 with six. The 0.21 kg difference is about 0.26% of bodyweight, wider than the on-target band.
- **Not verified.** Whether the app can store two rows for one morning (re-weighs, sync, import).
- **Fix.** Collapse to the latest row per local day before smoothing, as the plain trend does. **Bug.**

### 3.21 LOW-MEDIUM. A future-dated weigh-in still reaches the trend and can fire the rapid-loss correction
- **Where.** Future rows are filtered out of the weigh-in count (`src/lib/weeklyCoach.js:943`) and of `computeWeeklyTrendPct` (`:120`, "Future rows are excluded outright"), but not of the two trends the run itself uses (`:1058`, `:1142`).
- **Input.** Twenty days at 82.0 kg plus one row of 60 kg dated three days ahead, energy 2.
- **Output.** `computeWeeklyTrendPct` returns 0. The run shows "losing 2.2 kg/wk", rapid-loss flag true, calories +110.
- **Reachable?** The entry form refuses future dates. A device clock set forward and back, or a synced row, could still produce one. Not verified.
- **Fix.** Apply the same filter once at the top of the run. **Bug.**

### 3.22 LOW. "Two off-target weeks" is three in practice
- **Where.** `src/lib/weeklyCoach.js:1424` and `:1547`; the count comes from `offTargetChain.js:57` and counts earlier weeks only.
- **Output.** Off target this week with a count of 0: no change. Count 1: no change. Count 2: change of -110. So a change needs three off-target weeks running at high confidence and four otherwise.
- **Stated intent.** The decisions register (line 1933) says the gate "needs 2-3 consecutive off-target weeks", and the user is shown "1 more week of the same weight trend" wording (`:2278`).
- **For the owner.** Confirm whether the intent is two weeks (then the gate is one week late) or three (then the wording should say so). **Bug or owner decision, depending on the answer.**

### Checked and clean (RAN)
- **Year boundary.** 24 and 27 December 2026 sit in the week starting Monday 21 December. 28 December to 3 January 2027 is one week. 4 January starts the next. All 168 hours. No ISO week numbers are used, so week 53 does not arise.
- **Clock changes.** Week windows are 167 hours in the spring week and 169 in the autumn week, as they should be. The off-target chain still links across the 169-hour week.
- **Bad rows.** Zero, negative, non-numeric and null weigh-in rows are dropped by both trends (82.0 before and after). Same-day duplicates collapse to one in the plain trend (but not the decision trend, section 3.20).
- **Typo weigh-ins (READ).** 8 kg and 800 kg are outside the accepted range of 20 to 500 kg (`bodyMetricValidate.js:33-34`). Anything more than 5% from the last reading asks "Save it anyway?".
- **A single upward spike** (82 to 92 kg once) moved the decision trend by 0.05% a week. The spike clamp works.
- **Long gaps.** 90 kg, a 190-day gap, then 84.6 kg: the label reads "down 2.21 kg across the gap", no rapid-loss flag, no change.
- **Determinism.** A grep of `weeklyCoach.js`, `nutritionEngine.js`, `robustTrend.js`, `offTargetChain.js` and `livePrescription.js` found `Date.now()` only as an overridable default. `coachApply.js:227` and `:249` stamp the time a change is applied or declined, which is a receipt, not a decision.
- **One-rep-max and records.** No NaN or Infinity from 0 reps, 0 kg, negative weights or strings.

---

## 4. Output-safety observations (report only)

Nothing here proposes a change to the safety system. Each says what the engine did, and where it relies on the safety system.

### 4.1 Three early exits skip the rapid-loss and eating-disorder checks
- **Where.** `src/lib/weeklyCoach.js:955` (the data hold), `:1280` (first week of a phase, or too few weigh-in rows) and `:1292` (under half of sessions done) all return before the rapid-loss correction (`:1433`), the rapid-loss flag (`:2020`) and the detector (`:2104`).
- **RAN.** Woman, 62 kg, 1,400 kcal, losing 1.37 kg a week (about 2.2%), energy 1 of 5, three low-energy under-eating weeks behind her.
  - 4 of 4 sessions done: calories +70, rapid-loss flag true, detector fired, lockout card shown.
  - 1 of 4 sessions done: no change, no flag, detector not run. The message: "Sessions were inconsistent this week, so the plan stays as it is until you are doing your sessions regularly again."
  - First week of a new phase: no change, no flag. "Keep logging. Adjustments start after your second week."
- **RAN, the data-hold exit combined with section 3.4.** The same kind of person (70 kg, losing fast, energy 1, three low-energy under-eating weeks), weigh-ins on 4 of the last 7 days.
  - No note: the detector fires and the lockout card is shown.
  - One sore muscle ticked: data hold, "You flagged an unusual week", detector not run, no card.
  - Weigh-ins on 2 days: data hold, detector not run.
- **Scope.** `detectEdPatternFlag` has one caller in `src` (`weeklyCoach.js:2112`), so on these weeks it does not run anywhere else. `coachingPauseState.js:22` reads the weight trend separately; not traced.
- **Why it matters.** A person under-eating hard is the person most likely to miss sessions. That is the week the protective path is not run, and the message they get is about attendance. Changing the goal also restarts "week 1".
- **For the owner.** Decide whether the safety reads should run before these two exits. That is a change inside the safety system, so it is the owner's call alone.

### 4.2 The rapid-loss increase shrinks for the people on the lowest targets
- **Where.** `src/lib/weeklyCoach.js:1727-1730`. The comment at `:1724` says the 5% cap "can only tighten" the increase. It does.
- **RAN.** Loss of 2.4% a week, energy 1: at a 2,200 kcal target the increase is +110; at 1,400 it is +70; at 1,200 it is +60. The stated design is +125 to +300 (`:1647-1653`).
- **For the owner.** A 60 kcal increase for someone at the calorie floor losing 2.4% a week is the smallest response for the highest-risk case. Owner's call, inside the safety system.

### 4.3 One mistyped weigh-in can open the safety hold
- **Where.** The safety reads use the plain average by design (`:1139-1141`), and the only guard on a typo is the "Save it anyway?" prompt (`src/lib/bodyMetricValidate.js:80`).
- **RAN.** Thirty days at 82.0 kg, then one reading of 68.0 today (confirmed past the prompt), energy 2, two earlier low-energy weeks: plain trend -1.70% a week, rapid-loss flag true, calories +110, detector fired, lockout card shown. The decision trend the same week reads -0.12%.
- **Also.** The screen then shows "losing 1.4 kg/wk" beside a coaching trend of "losing 0.12%/wk".
- **Not verified.** Whether imported or synced weights go through the prompt.
- **For the owner.** Erring towards protection is the right direction. The cost is a false hold and a frightening card from a typo. No change proposed.

### 4.4 Fast loss outside a cut gets no response
- **Where.** `src/lib/weeklyCoach.js:1434` limits the rapid-loss correction to cut phases, and maintenance and recomp have no calorie step at all (`:1656-1680`).
- **RAN.** 70 kg, losing 1.37 kg a week (about 2%), energy 1 of 5, same inputs on each goal:
  - Steady cut: rapid-loss flag true, calories +110, "Weight dropped fast this week with low energy, so calories go up now".
  - Maintenance: flag true, no calorie change, "Your recovery is down. Your calorie target stays the same until it is back."
  - Recomp: the same as maintenance.
  - Lean bulk: flag true, +110 from the ordinary "gaining too slowly" step, under the same "target stays the same" reason (section 3.19).
- **Why it matters.** The flag is raised on every goal, but only a cut gets the protective increase. Someone on maintenance or recomp losing 2% a week with very low energy is told the target stays the same. Not traced: what the screen does with the flag on its own.

### 4.5 No age or low-weight gate in the engine
- **Where.** `src/lib/nutritionEngine.js:1042` clamps age to 13 to 100 and continues. A grep of `src/lib` and `src/screens` found under-18 handling only for Community, gyms and progress photos.
- **RAN.** Girl, 14, 155 cm, 45 kg (BMI 18.7), sedentary, "lose weight (fast)": target 1,200 kcal (the floor), protein 135 g (3.0 g per kg), fat 40 g, carbohydrate 75 g. Woman, 42 kg, BMI 18.7: the same shape.
- **Not verified.** Whether a screen stops an under-18 or a person at a low BMI choosing a cut. No pregnancy field was found anywhere.
- **For the owner.** The engine relies on the sex floor alone here. Whether cuts should be offered under 18 or below a BMI is an owner and safety decision.

### 4.6 For heavy users with no body-fat figure, the starting target sits under the lean-mass floor
- **Where.** `src/lib/nutritionEngine.js:177-180` assumes 78% (men) or 72% (women) of bodyweight is lean when body fat is unknown.
- **RAN.** Man, 150 kg, 180 cm, fast cut: target 3,192 kcal; lean-mass floor 3,510 kcal.
- **Effect (READ).** If he eats to his target, his intake is under the floor, so every later reduction is held with "at or below your safety floor". Protective in direction, but it means this group can never be adjusted downward and is told they are at a safety floor at 3,200 kcal.

### 4.7 Related items proven elsewhere
- Fat below its floor after coach reductions: section 3.7.
- Reported joint pain does not hold the weight on the bar: section 5.2.
- A mistyped 1,000 kg set becomes the next prescription at high confidence, and blocks records until reset: section 5.2.
- After more than 45 days off, the full old weight is offered: sections 3.9 and 5.2.

### Floors and caps: where each is applied
| Guard | Starting targets | Weekly coach proposal | On apply |
|---|---|---|---|
| Sex calorie floor | yes (`nutritionEngine.js:1105`) | no | yes (`coachApply.js:85`) |
| 1.5% loss gate | yes (`:1120`) | rapid-loss path only, cut phases only, needs low energy | no |
| 0.8% caution | warning only (`:1130`) | no | no |
| Lean-mass energy floor | warning only (`:1143`) | holds cuts, needs 5 food-diary days (`weeklyCoach.js:1870`) | no |
| Fat floor | yes (`:1166`) | n/a | **no** (section 3.7) |
| 5% change cap | n/a | yes (`:1727`) | no |

Not verified: whether the user's own manual targets (`ownTargets.js`, `DiaryScreen.js:696`) and the energy-choice path (`energyChoiceEnforce.js:94`) pass through the same floors.

---

## 5. Coaching-quality improvements, ranked by user benefit against risk

All **owner decisions**. Comparisons with other products are opinion.

### 5.1 Nutrition

**1. Single-week verdicts are noisy in both directions (medium to high benefit, low risk).** RAN, 200 seeded simulations each way (82 kg, daily weigh-ins, day-to-day noise of 0.4 kg, calories eaten exactly on target, every change applied).
- **Maintenance over-estimated by 300 kcal** (a 2,350 target gives a real loss of 0.06% a week against a goal of 0.375%), 14 weeks: every run got at least one change, 177 of 200 got two or more. At week 14 the median true rate was -0.30%, and 57 runs (28%) were still slower than the band edge of -0.25%. Six runs received an upward change on the way.
- **Everything correct** (true rate -0.39%), 12 weeks: 23 of 200 runs (1 in 9) still received a calorie change, and 4 received both an increase and a decrease.
- One of the slow runs, to show the mechanism:
```
w3  read +0.05%  off target, 2 in a row -> change -118
w4  target 2232  true -0.19%  read -0.38%  on target
w5  read -0.11% off   w6 read -0.24% on   w7 read -0.17% off
w8  read -0.05% off (count 1)   w9 read -0.28% on
w10 -0.23% on   w11 -0.18% off   w12 -0.31% on   w13 -0.17% off   w14 -0.29% on
```
From week 4 to week 14 this lifter lost at half the planned rate with no further change, because the band edge (-0.25%) sits inside the weekly noise (about plus or minus 0.15% with daily weigh-ins) and the count keeps resetting. Rule now: this week plus 2 earlier off-target weeks in a row (`weeklyCoach.js:1424`). Proposed: section 2.1. Expected effect: fewer noise-driven changes when the plan is right, and a steadier second change when it is not. Not simulated: the proposed rule itself.
(MacroFactor describes updating its expenditure estimate continuously from intake and trend, and Carbon and RP adjust at the weekly check-in from an average. None waits on a run of single-week verdicts. Opinion.)

**2. Maintenance and recomp are never adjusted (high benefit, medium risk).** RAN: gaining 0.55 kg a week on maintenance for 5 weeks: no change. See section 2.8.

**3. No minimum size for a change (medium benefit, no risk).** RAN: a 1 kg water drop in week 1 of a cut led to "+19 kcal" in week 3 (`weeklyCoach.js:1688-1691`, the resized step has no lower bound). A 19 kcal change cannot be eaten to, and it starts the 2-week cooldown. Proposed: ignore changes under 50 kcal and round to the nearest 25.

**4. Early water loss on a cut is read as "too fast" (medium benefit, low risk).** Same run: weeks 2 to 4 read -0.80, -0.68, -0.55% against a true -0.39%. See section 2.7.

**5. Default protein on a cut is above what the evidence supports for most people (medium benefit, low risk, OPINION).** `nutritionEngine.js:108-116`: the default "optimised" approach gives 2.8 g per kg of bodyweight on a steady cut and 3.0 on a fast one. RAN: a 60 kg woman on a steady cut gets 168 g of protein in 1,780 kcal (38% of calories), leaving 169 g of carbohydrate. A 55 kg woman of 70 at the floor gets 154 g of protein and 47 g of carbohydrate. The usual evidence-based range is about 1.6 to 2.2 g per kg of bodyweight, with 2.3 to 3.1 g per kg of lean mass for lean, trained people in a deficit. The table applies the lean-athlete figure to bodyweight for everyone. The owner moved the gaining rates down on 20 December and left cutting "exactly as before", so this was a deliberate choice; it is flagged because it squeezes carbohydrate hardest for the smallest people on the lowest calories.

**6. Sparse weigh-ins slow the trend (low benefit, low risk).** The smoothing is per reading, not per day (`weeklyCoach.js:93`), so someone weighing every second day has twice the memory in days. RAN: with a reading every 2 days the first three weeks of a real 0.39% loss read -0.08, -0.08, -0.34%. Proposed: scale alpha by the days between readings.

**7. Cycle-related swings (READ).** There is a cycle override on the check-in that blocks any calorie change that week (`weeklyCoach.js:1537`), and the decision trend clamps upward spikes for everyone. That is a sound base. A stronger version compares with the same phase four weeks earlier when cycle tracking is on. Not run.

**8. Diet break timing (READ).** Suggested from week 8 of a cut, every week after (`nutritionEngine.js:160`, `weeklyCoach.js:2057`). Reasonable. What is missing is the advance notice (section 2.5) and a clear statement of when the cut resumes.

**What is already sound (RAN).** With a correct maintenance estimate and daily weigh-ins the decision trend settled within about 0.05% of the true rate by week 3 and held on target for cut, maintenance and lean bulk. A single spike is ignored. Gaps are handled. The sizing step is damped and capped. This is a careful, conservative design.

### 5.2 Training

**1. Very long breaks deserve more than 20% (medium benefit, low risk).** Section 3.9 is the bug: past 45 days the ruled easing is not applied at all. Once that is fixed the table stops at 20% from day 57. OPINION: after three months or more, 25 to 30% is the usual coaching call. Expected effect: a lifter back after three months starts at 70 to 75 kg, not 100.

**2. Reported pain does not hold the weight (high benefit, low risk).** READ: the session evidence has no joint field (`livePrescription.js:892`). A session with significant joint discomfort that hits the top of the range still adds weight next time. Proposed: hold the weight on that exercise while its joint flag is set.

**3. One heavy set decides the exercise (medium benefit, low risk).** RAN: a mistyped 1,000 kg for 8 gives a next prescription of 1,000 kg at high confidence and a "New estimated max: 1,000 kg" record that blocks real records until reset. A heavy single followed by volume (120 for 1, then 100 for 12, 12) gives 120 kg for 9 next time. Storage accepts up to 5,000 kg (`database.js:4861`). Proposed: confirm any set more than 1.5 times the recent best, and judge on the weight most working sets used.

**4. A rep-range change carries the old weight across (medium benefit, low risk).** RAN: history 100 kg for 5 in a 4 to 6 range, today's range 12 to 15: offered 100 kg for 12. Proposed: leave blank or scale from the estimated max.

**5. A swap offers the old exercise's weight (medium benefit, low risk).** READ: `workoutHelpers.js:122-130`. A 100 kg barbell lift becomes a 100 kg dumbbell suggestion. History itself is kept per exercise, which is right.

**6. Pain and soreness alone can never trigger the recovery-week alert (medium benefit, low risk).** RAN: joint discomfort 3 of 3 and soreness 3 of 3 for four weeks scores 38 against a threshold of 50 (`algorithms.js:811-875`). The three non-rep signs sum to exactly 50 only with over-volume as well.

**7. Low-volume lifters always look freshly rested (low benefit).** RAN: 12 sets a week for 12 weeks reads as "weeks since a lighter week: 4, 3, 2, 1", because any week under 15 sets counts as a lighter week (`algorithms.js:1106`).

**8. Small steps and authored plans (low benefit).** RAN: the 5% cap gives 20 kg to 21 kg on a bar and 5 to 5.25 on a cable. Authored plans are uncapped: a 6 kg lateral raise goes to 8.5 kg (+42%).

**9. Bodyweight work (low benefit).** RAN: logged at 0 kg it earns no record and no trend; the rep target stops at the top of the range.

**10. "Recovers well" raises the minimum (READ).** In `algorithms.js:1353` a good recovery score moves the minimum effective sets up. That reads like a sign slip; the owner should confirm the intent.

**Sound as designed (OPINION).** Double progression with a per-session effort rating is right for beginners and intermediates. The six-week block with a built-in recovery week, the 3-2-2-1-1 effort ladder, 10 to 20 weekly sets with a focus ceiling of 30, and the session caps are in line with what Helms, Schoenfeld and Israetel publish. Advanced lifters get less: there is no percentage-based or top-set-and-back-off progression beyond a learned back-off ratio.

---

## 6. How the coaching is presented

The owner's question: is it understandable, relatable, like a coach, helpful. Every quote was matched against the source on 24 December; other agents are editing, so line numbers may drift and the quoted text is the anchor.

**SC** = screen copy (not engine output). **EO** = engine output wording: owner decision.

Rules the replacements follow (from `docs/COACHING_VOICE_SYNTHESIS_LOCKED.md`): the actor is "your coach"; "Volyume" names the app only; numbers first; no praise without a number; never "deload".

Coupling to respect: `src/screens/CoachOutputScreen.js:701` must equal `src/lib/weeklyCoach.js:2273`. Reword both or neither.

**Three things matter most.**
1. The lines users see most carry no numbers, while number-led coach copy that already exists is shown on no screen.
2. Two screens can contradict each other (weigh-ins needed; "the plan is working" in a missed week).
3. One event has five names, and "Deload" appears in the workout although the project's own word check bans it.

### Ranked findings

**P1. Weigh-ins needed: 3 on one screen, 4 on another (EO plus a constants decision).**
- Now: `weeklyCoach.js:235` "Need morning weights from at least 3 different days for a reliable trend." and `:1283` "Log your morning weight on at least 4 days this week to get coaching based on your weight trend."
- Weak: see section 3.17. No count of what they have, no date.
- Proposed: "Your coach needs morning weights on 4 different days to read your trend. You have 3 so far this week. Weigh in tomorrow morning and Sunday's check-in can use it. Your calorie target stays at 2,150 kcal until then."

**P2. "The plan is working" above a missed-sessions week (SC).**
- Now: `CoachOutputScreen.js:3446` "Nothing to change. The plan is working." and `coachHomeCopy.js:56` "Training on track".
- Weak: the missed-sessions result has no held decisions, so this title sits above "Sessions were inconsistent this week". Maintenance and recomp off-target weeks probably get it too (inferred, not traced).
- Proposed: "No changes this week." unless the trend is on target. Coach tab in a missed week: "Plan kept as it is".

**P3. The best coach copy is built and never shown (SC, layout decision).**
- Checked: a grep of `src/screens` and `src/components` for the interpretation, acknowledgement, cue, `whatWorking`, `buildFocus` and `buildOffItems` fields found no reader (one comment only, `CoachOutputScreen.js:1892`).
- Now: the review reads only `coachResponse.forward` (`CoachOutputScreen.js:3409`) and `weeklyStory.outcome.text` (`:3241`). Not found on any screen: the interpretation (`coachResponse.js:194`), the cue (`:299` "Stay inside the calorie target this week. One steady week tells your coach more than a week that goes up and down."), the acknowledgement lines, `whatWorking` (`weeklyCoach.js:2377-2422`), most of `coachStory.js`.
- Proposed: no new wording. Show the acknowledgement, then the interpretation, above the decision.
- Example: "All 4 sessions in this week, with 2 new PRs. Your 7-day average is down 0.4 kg on last week. That's the third week running at the right rate."

**P4. A calorie change says the same thing twice, with no numbers (EO).**
- Now: `weeklyCoach.js:559` "Your weight is not moving at the planned rate, so your calorie target comes down." and `:1661` "Your weight trend is coming down more slowly than the rate you chose. Taking a little off your daily calories should bring it back on pace."
- Weak: both on one card; "planned rate" and "the rate you chose" name one thing; "a little" hides the figure.
- Proposed (one line): "Your weight trend is down 0.2 kg a week. Your plan aims for about 0.4 kg. Your calorie target comes down by 100 kcal, to 2,050 kcal a day, to close that gap. Your coach checks how your weight responds at your next two check-ins before changing it again."

**P5. The on-target week, the most common one, has no numbers (EO).**
- Now: `weeklyCoach.js:542` "Your weight is moving at the planned rate. No change needed this week."
- Proposed: "Your weight trend is down 0.4 kg this week, right where your plan aims. Your calorie target stays at 2,150 kcal. Same again this week."

**P6. Waiting weeks do not say which way, how far or until when (EO).**
- Now: `weeklyCoach.js:550` "Your weight is not moving at the planned rate yet, but your targets stay the same this week." and `:2275` "Calorie target stays the same. The last change needs more weeks to show up in your weight trend."
- Proposed: "Your weight trend is down 0.2 kg a week, a little under the 0.4 kg your plan aims for. One slow week is normal, so your calorie target stays at 2,150 kcal. If next week looks the same, your coach lowers it at your Sunday check-in." And: "Your calorie target changed 1 week ago. It takes about 2 weeks to show in your weight trend, so it stays at 2,050 kcal until your next check-in."

**P7. Recovery week: "this week" in one line, "next week" in another, "several signs" never named (EO).**
- Now: `weeklyCoach.js:577` "Several signs show you are not recovering well, so next week is lighter, to set you up for the weeks after it." and `:2046` "A lighter week: fewer sets this week, with the same exercises and weights." The button (`CoachOutputScreen.js:511`) says "Recovery week set for next week".
- Proposed (one sentence everywhere): "Your energy has been low for 2 check-ins and your main lifts have stopped going up, so your coach suggests a recovery week next week: fewer sets, same exercises, same weights. One lighter week now sets up stronger weeks after it."

**P8. Not-enough-data lines are dead ends, and the start date differs by screen (EO).**
- Now: `weeklyCoach.js:568` "Not enough information yet to make a change. Keep logging your weight and sessions until there is enough to go on." and `:1282` "Keep logging. Adjustments start after your second week." Elsewhere: "from week 2" (`coachLedger.js:153`), "about two weeks of weigh-ins" (`CoachOutputScreen.js:936`), "5 days of data" (`earlyCheckin.js:52`).
- Proposed: "This is week 1. Your coach reads everything you log from day one, and makes its first change at your week 3 check-in on 11 January, once there are two weeks of weigh-ins to compare. Until then your targets stay as they are."
- Owner confirms which week the first change can land in.

**P9. The missed-sessions week reads as a telling-off (EO).**
- Now: `weeklyCoach.js:571` "Sessions were inconsistent this week, so the plan stays as it is until you are doing your sessions regularly again." and `:2855` "Get back to your full plan before changing anything."
- Weak: a judgement, no numbers, an order. This is the person most likely to leave.
- Proposed: "You did 1 of your 4 planned sessions this week. That is not enough to judge the plan on, so nothing changes." And: "Your plan is exactly where you left it. Pick it up at your next session and your coach reads the week from there."

**P10. "First coaching review" shown to people who have had many (SC).**
- Now: `coachLedger.js:161` "Keep logging and your first coaching review is ready on", under `CoachOutputScreen.js:914` "Not enough to go on yet."
- Proposed when earlier reviews exist: heading "Waiting on a few more weigh-ins", body "Your next review is on Sunday 4 January. Weigh in on 2 more mornings before then and your coach can read your trend."

**P11. Coach tab waiting states say "a bit more" and "a few more" (SC).**
- Now: `coachHomeCopy.js:65` "Your coach needs a bit more data before your first one." and `YouScreen.js:170` "A few more and there will be enough for your first weekly review".
- Proposed: "2 more morning weights and your first review is ready on Sunday 4 January."

**P12. Training notes say "volume" and give no numbers (EO).**
- Now: `coachingGoals.js:655` "Your performance and recovery are still settling, so your volume stays as it is. Your coach adds nothing until both are steady."; `:670` "there is room for a bigger step up in volume."
- Proposed: hold: "Your sets stay the same this week. Your coach adds more only when your lifts are going up and your recovery is good in the same week." Push: "Energy 4 of 5, soreness mild and your main lifts are going up, so your coach adds 2 sets to each muscle group this week." Reduce: "Energy was 2 of 5 this week, so your coach takes 2 sets off each muscle group for a week to let you recover."

**P13. "Deload" in the workout, and five names for one week (EO).**
- Now: `livePrescription.js:1522` "Deload: ${wt(W)}" and `:1523` "This is a deload week, so this set comes from your deload plan:"; `:1455` "reduction week"; `blockExplain.js:74` "a lighter reduction week"; `plan/explain.js:446` "the easier week."; `weeklyCoach.js:2046` "A lighter week". The glossary (`coachGlossary.js:16`) says recovery week.
- Proposed: "Recovery week: 60 kg" and "This is your recovery week, so this set comes from your recovery week plan: 60 kg for 8 reps."

**P14. In the workout "Volyume" makes the call; everywhere else it is "your coach" (EO).**
- Now: `livePrescription.js:1449` "Volyume keeps the weight and asks for one more rep before it increases the load."
- Proposed: "Your best sets last time were 9 reps at 80 kg, inside your 8 to 12 range. Your coach keeps the weight and asks for one more rep before adding weight."

**P15. In-workout dead end when there is no target (EO).**
- Now: `livePrescription.js:1383` "No recommendation to explain"; `:1421` "Volyume does not have enough recent, comparable sets to recommend a target for this exercise."; `:1407` "...inside a circuit or on a ballistic exercise."
- Proposed: title "No target yet"; body "There are no recent sets on this exercise to build a target from. Pick a weight you can lift for 8 to 12 reps today, log it, and your next session has a target." And "No target is set inside a circuit or for explosive exercises such as swings and jumps."

**P16. "RIR" shown bare (SC).** `src/components/workout/exerciseDetail/parts.js:142` renders "· RIR 2". Proposed: "8 reps · 2 left in the tank".

**P17. Two hold reasons lean towards blame (EO).**
- Now: `weeklyCoach.js:2228` "The sessions already planned were not done consistently enough this week, so adding more is not the answer."
- Proposed: "Training sets stay the same. You did 2 of your 4 planned sessions, so there is room in the plan as it stands before adding to it."
- Now: `:2179` "What you said in your check-in about your eating does not match the target you were given".
- Proposed: "Calorie target stays the same. Your check-in says this week's eating was off the target, so the target has not had a fair run yet. Your coach gives it one before changing the number."

**P18. Diet break wording is vague about why (EO and SC).**
- Now: `weeklyCoach.js:580` "You have been in a calorie deficit for a long stretch. A short break at maintenance will help the next one."
- Proposed: "You have been eating below what your body uses for 9 weeks. One to two weeks at about 2,500 kcal, the amount that holds your weight steady, gives you a rest from dieting and makes the next stretch easier to stick to."

**P19. The weekly story can print a label as a sentence (SC).** `weeklyStory.js:144` uses `trend.deltaLabel || 'Calculating…'` as the body, so it can read "Calculating…." or "Log morning weight.". Proposed: "You weighed in on 2 mornings this week. 4 or more shows which way your weight is going." and "You logged food on 3 days. 5 or more lets your coach compare your eating with your target."

**P20. The confidence line leads with a label (SC).** `coachOutput/viewCopy.js:144` "That is less to go on than usual, so your coach waits an extra week before changing your calorie target." Proposed: "Based on 3 morning weigh-ins and your check-in. With 5 or more, your coach can act a week sooner."

**P21. Two weight rows, three names (SC).** `CoachOutputScreen.js:3383` "7-day trend", `:3398` "Coaching trend", `viewCopy.js:251` "Your smoothed weekly weight change." Section 4.3 shows them disagreeing by a factor of ten after a typo. Proposed: one row, "Weight trend", value "Down 0.4 kg a week", sub "Your morning weights averaged out. This is the figure your coach uses."

**P22. Nutrition targets tell the person to adjust the numbers themselves (SC).** `NutritionTargetsScreen.js:110` "These are estimates. Adjust based on real-world progress over 2 to 4 weeks." Proposed: "These are starting estimates. Your coach checks them against your weigh-ins and food log at each weekly check-in and adjusts them for you."

**P23. An internal message in the nutrition "why" (SC).** `NutritionTargetsScreen.js:1686` ends "a maintenance number will not be invented from the target." Proposed: "Your target is saved, but the calories that hold your weight steady could not be worked out from your profile. Check your age, height and weight, then tap Recalculate."

**P24. Lean mass has three names, one wrong (SC).** `NutritionTargetsScreen.js:1709` "kg of muscle and bone", then "muscle mass" (`:1798`). Proposed: "About 62 kg of you is lean mass, which is everything that is not fat. At 2.3 g per kg of lean mass, your protein target is 143 g."

**P25. "How these numbers are worked out" is written for a nutritionist (SC).** `NutritionTargetsScreen.js:98` "Surplus amounts are scaled to your training experience." and `:101` "Rates rise in deeper deficits to protect muscle." Proposed: "Your target is the calories that hold your weight steady, moved up or down for your goal: about 10% more to build muscle slowly, about 13% less to lose fat steadily. Newer lifters get a slightly bigger increase." and "The harder the cut, the more protein, to protect muscle."

**P26. Carbohydrate explanation makes a claim it cannot support (SC).** `NutritionTargetsScreen.js:1740` "By the fourth or fifth set it is almost exclusively glycogen being used." Proposed: "Carbs are your main training fuel. Your 380 g keeps your muscles stocked between workouts, so you arrive ready to push."

**P27. The plateau banner does not say what the tap gives (SC).** `plateauSurfacing.js:132` "best set hasn't moved across" and `:130` " Your longest current stall." Proposed: "Your best set on Bench Press has stayed the same for 3 weeks, across your last 4 sessions. Tap to see your options." (And fix section 3.2 first, or this banner is wrong half the time.)

**P28. "Your coach learns" (SC).** `CoachOutputScreen.js:216` "Your coach learns most from consistency." The voice document asks that copy does not imply learning. Proposed: "The more workouts and weigh-ins you log, the more your coach has to go on, and the closer its changes fit you."

**P29. Peak-week praise without a number (EO).** `weeklyCoach.js:1398` "Tiredness in the hardest week of your block is part of the plan, not a warning." followed by "Strong work;". Proposed: keep the first sentence, then "You did all 5 sessions in it. Your recovery week comes next."

**P30. The returning-user line is generic (SC).** `homeCoachBrief.js:53` "It's been a while since your last workout." Proposed: "It has been 9 days since your last workout. Your first sets back start a little lighter and build from there." (Only true once sections 3.9 and 5.2 item 1 are fixed for long breaks.)

**P31. Today and Coach can give different verdicts (SC, low).** `readinessSummary.js:82` "Training block on track" while Coach says "Lighter training suggested" (`coachHomeCopy.js:58`). Proposed on Today: "Week 3 of 6 in your block".

**P32. The "unusual week" message puts words in the user's mouth (EO).** `weeklyCoach.js:243` "You flagged an unusual week and there are only a few weigh-ins." Shown to anyone who ticked a sore muscle (section 3.4). After the fix, for a real note: "You left a note about this week and there are only 4 weigh-ins, so your coach is not reading the scale this time. Your calorie target stays at 2,150 kcal."

### One term for one thing

| Concept | Terms in use | Proposed |
|---|---|---|
| The lighter week | recovery week, deload, reduction week, lighter week, easier week | recovery week |
| The weekly output | review, decision, check-in (used for both questions and result) | "check-in" for the questions, "weekly review" for the answer |
| The planned rate | planned rate, the rate you chose, the pace this phase is set for, on target | "the rate your plan aims for", always with the figure |
| Calories that hold weight | maintenance calories, maintenance, maintenance level | "maintenance calories", explained on first use per screen |
| Daily calories | calorie target, food target, daily target | calorie target |
| Smoothed weight | weight trend, 7-day average, 7-day trend, Coaching trend, morning weight trend | weight trend |
| A weigh-in | morning weights, weigh-ins, morning weigh-ins, readings | morning weigh-in |
| Amount of training | volume, sets, work | sets |
| The plan | plan, programme | plan |
| A training day | sessions, workouts | workouts; "planned sessions" for slots in a plan |
| Lean mass | lean mass, muscle mass, muscle and bone | lean mass |
| Who decides | your coach, Volyume | your coach |
| Effort | effort, RIR | effort, or "reps left in the tank" |

### Already good: leave alone
- `weeklyCoach.js:2178` "so this target has not really been tried yet. Your coach gives it a fair run before changing the number."
- `weeklyCoach.js:2220` "changing both at once would make it impossible to tell which change made the difference."
- `weeklyCoach.js:2280` "Your calories stay where they are. Food was not tracked this week, so any change would be a guess."
- `weeklyCoach.js:1383`, the joint pain line: points to a swap and to Injuries and limitations.
- `coachDecline.js:201` "Nothing important has changed since, so your coach is leaving it with you."
- `coachIntervention.js:577` "did what your coach wanted, and it is still working. Your coach is leaving it alone."
- `planRationale.js:70` "You are still adding weight or reps on this, so it stays."
- `recoveryState.js:191` "You have been recovering more slowly lately, so your coach is holding back some of your training."
- `livePrescription.js:1440-1516`, the "why" bodies: they quote last time's reps and kilos and state the rule.
- `coachHomeCopy.js:180` "Add 2 sets to each muscle group" and "Calorie target +100 kcal".
- The check-in question hints in `WeeklyCheckInScreen.js` (1470, 1504, 1557, 1700).

### Safety system: not reviewed, no change proposed
`weeklyCoach.js:596`, `:599`, `:1654`, `:2148`, `:2155`, `:2166`, `:2239`, `:2251`, `:2263`; `whyThisTemplates.js:401-438`; `energyChoiceView.js:17`, `:55-57`; `NutritionTargetsScreen.js:203`, `:1465`, `:1737`, `:1839`, `:1863`; `coachGlossary.js:88`; every suppressed or calm-mode branch; the held-decision cards and the support link.

---

## 7. User-experience improvements that need no rule change

1. **Show the copy that already exists** (P3). The acknowledgement, interpretation and cue are computed every week and discarded.
2. **Put the person's numbers into every reason** (P4 to P6). The engine already returns the rate, the goal rate, the change and the target.
3. **Turn every "not enough data" into "what, how many, by when"** (P1, P8, P10, P11, P19). The count and the check-in day are already known.
4. **One number for weigh-ins needed, one constant** (section 3.17).
5. **Say when a hold will be looked at again.** The cooldown and the off-target count are known: "your coach looks again on Sunday 3 January".
6. **One weight row, one name** (P21). Two rates on one screen, one in kg and one in %, invite the question "which is it?".
7. **A hold title that matches the week** (P2).
8. **Time to first value.** As built: week 1 "keep logging"; week 2 a verdict, but any change needs 2 off-target weeks in a row, so the first change lands at the week 3 check-in at the earliest, week 4 at medium confidence. That is sound coaching. The gap is that weeks 1 and 2 give the user nothing back. Without changing a rule, week 1 can already say: "You weighed in on 5 mornings and trained 3 times. Your average this week is 82.4 kg. That is your starting line."
9. **No silent changes found.** Calorie and set changes are proposed and applied on a tap (READ, `CoachOutputScreen.js:1390`). One exception to confirm: after a coach change the macros move without the review saying so (section 3.7). The apply row should show the new protein, fat and carbohydrate.
10. **In the workout, say why the weight went down** only when it is true (section 3.1 makes it false after every recovery week).

---

## 8. Test coverage gaps

**Weekly coach and nutrition.** How this was checked: test file names in `src/lib/__tests__` and `tests/simulator/scenarios` (12 scenarios, including `noisy_logger`, `straight_cut` and `recomp_steady`) were listed and grepped for each topic. The scenario files were not read line by line, so read "none found" for each item below.
1. No test that a check-in whose note holds only the auto-appended sore or joint sentences is not an "unusual week" (3.4).
2. No test that a data-hold or baseline week does not advance the off-target chain (3.5), or that a change of direction restarts it (3.6).
3. No invariant that after `computeCalorieTargets` protein x 4 + fat x 9 + carbohydrate x 4 equals the target, or that fat stays at or above the engine floor (3.7).
4. A simulator exists (`tests/simulator/runner.js`). None of its scenarios was found to sweep many noise seeds and assert how often a correct plan is changed, or how long a wrong maintenance estimate takes to be corrected (5.1 item 1). `offTargetChain.test.js` (13 tests) covers early repeats and adjacency, not direction or unknown weeks.
5. No test that the safety reads run on the data-hold, missed-sessions and first-week paths (4.1). Owner to decide the intent first.
6. No test of the rapid-loss increase at low targets (4.2).
7. No lower bound test on the resized calorie step (5.1 item 3).
8. No test of maintenance or recomp drift over several weeks (5.1 item 2).
9. No test of `weeksInPhase` across a clock change (3.18).
10. No test with ages under 18 or a low BMI through `calculateNutritionTargets` (4.5).
10a. No test that the reason and the calorie change agree (3.19), that the decision trend collapses same-day rows (3.20), or that a future-dated row cannot reach the run's trends (3.21).

**Training**
11. No test that the screen stamps `isDeload` or `weekRir` on history (3.1, 3.3). The existing tests feed packets that already carry them.
12. `detectPlateau` with progress at the newest end, and flat at the newest end with progress at the oldest (3.2). The existing file pins only a steady rise and an all-flat run.
13. Assisted exercises through `resolveSetPrescription` (3.8).
14. The ruled lay-off tiers past 45 days (3.9). The existing test records the gap as a known limit.
15. Drops and trims on kettlebells and dumbbells (3.10).
16. Sets above 20 reps in plateau detection (3.11).
17. Ordering invariant on adapted volume limits (3.12).
18. `shouldDeload` with a recovery week in the newest bucket (3.13).
19. Cluster rows into `generateDeloadPrescription` (3.15).
20. A typo or outlier-high set in history (5.2 item 3).

---

## 9. The ten changes to make first, in order

| # | Change | Section | What the owner must decide |
|---|---|---|---|
| 1 | Stop recovery-week sessions counting as failures, and pass the week's effort target into progression | 3.1, 3.3 | Nothing: both restore written intent. Approve the fix. |
| 2 | Fix the plateau count so it runs from the newest session | 3.2 | Nothing. Approve the fix. |
| 3 | Stop the auto-appended sore and joint sentences counting as "an unusual week" | 3.4 | Whether a typed note should still count as unusual, or only notes that mention illness, travel and the like. |
| 4 | Unknown weeks do not count as off target; a change of direction restarts the count | 3.5, 3.6 | Nothing for the bug. Confirm "same direction" is the intent as documented. |
| 5 | Make coach calorie changes keep the macros adding up, with fat at or above its floor | 3.7 | Confirm the order: protein held, fat floored, carbohydrate takes the rest. |
| 6 | Decide whether the rapid-loss and wellbeing reads run before the data-hold, missed-sessions and first-week exits; whether the 5% cap should shrink the rapid-loss increase; whether fast loss on maintenance and recomp gets the same increase | 4.1, 4.2, 4.4 | All inside the safety system: owner only. |
| 7 | Apply the ruled lay-off easing past 45 days; invert progression for assisted machines; fix bells that do not exist | 3.9, 3.8, 3.10 | Nothing for the bugs (D237 item 17 already rules the table). Whether to ease more than 20% after three months. |
| 8 | Judge calories on the trailing three weeks, with a minimum change of 50 kcal; confirm whether the gate is two weeks or three; make the reason match the change | 2.1, 5.1 items 1 and 3, 3.22, 3.19 | The window, the minimum, and two weeks or three. |
| 9 | Put the person's numbers and the next review date into every reason, show the acknowledgement and interpretation that are already computed, and use one name for the recovery week | 6 (P1 to P13) | Approve the wording; choose where the two extra lines sit. |
| 10 | Coach maintenance and recomp; add settling weeks at the start of a cut | 2.7, 2.8 | Whether those two goals may move calories and by how much; number of settling weeks. |

**Should a release wait?** Items 1 to 5 are wrong outputs shown to ordinary users in ordinary weeks: the weight lowered after every recovery week with "you finished below the rep range", a plateau banner on the day of a record, a review withheld for ticking a sore muscle, and calorie and macro targets that contradict each other. None is dangerous on its own. Each damages trust in the coach, which is the product. Two have a safety edge and are the ones worth holding a release for: ticking a sore muscle on a 3 or 4 weigh-in week also stops the wellbeing detector running that week (3.4 with 4.1), and a lifter returning after more than 45 days is handed the full old weight (3.9). Item 6 needs the owner's ruling before anyone touches it.
