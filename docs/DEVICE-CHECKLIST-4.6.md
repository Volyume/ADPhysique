# Device checklist for the next build (everything since 4.5.0)

Each line: do this, expect that. Run the last section once at the phone's largest text size.

## Today
1. Open Today with a plan. Expect: no Settings icon in the header (Community only); "Next workout" card with Start workout.
2. Tap Morning weight. Expect: the number is selected ready to type; minus and plus move by 0.1; a Today / Yesterday switch. Pick Yesterday and save. Expect: yesterday's weight is saved, today still reads "Not logged today".
3. With no plan chosen, open Today. Expect: "Choose plan" and under it an outlined "Start a blank workout" that opens an empty session.
4. Start a workout, leave the app for over four hours, reopen. Expect: "Resume workout?" once, with Resume, Finish workout, Discard.
5. Nutrition line on Today, coached. Expect: "1,025 kcal and 43 g protein left", breaking after "and", never mid-number.

## Starting without coaching
6. New account, at "How do you want to start?" Expect: four cards, coaching preselected, the fourth "Just track food and weight".
7. Choose "Just track food and weight". Expect: Today shows weight and food rows, "Your week" with Weigh-ins and Days logged out of 7, and "Add a training plan". No workout card.
8. Nutrition tab, no targets. Expect: one prompt "Set a calorie and protein target to log against." with "Set my own targets". No second "Nutrition targets" row yet.
9. Set 2,200 kcal and 150 g. Expect: "kcal remaining" and protein to go appear; a "Nutrition targets, Your own numbers" row now appears under Plan. Meal builder and Higher-calorie day are not shown.
10. Try to save a calorie figure below the floor (under 1,500 for a man, 1,200 for a woman). Expect: refused with a calm line; nothing saved.
11. In "Your targets" tap "Remove targets" (red outlined button). Expect: targets removed, Undo toast.
12. After a first weigh-in with reminders off. Expect: "Get a reminder to weigh in each morning?" with "Turn on reminder"; dismiss it and it stays away for 30 days.

## Setup
13. Finish coaching setup. Expect: "You're all set" with four steps; step 1 has no button; "Show the workouts", "Open Nutrition", "How your coaching works" are full rows with a chevron. "Open Nutrition" lands on the Nutrition tab.
14. In setup from step 4 on. Expect: "Finish later" under Continue is clear text, easy to tap.
15. Training focus step. Expect: a collapsed "Fine-tune (optional)" with a one-line summary of the defaults.

## Logger and plans
16. In a session, add exercises. Expect: a titled picker ("Add exercises") with one X; tick several exercises, keep ticks while searching; a pinned "Add 3 exercises" button adds them all in order.
17. Swap an exercise. Expect: title "Swap exercise", single pick.
18. Routine detail, add exercises. Expect: the same multi-pick; all chosen exercises appear after one reload.
19. Build a plan at 2 days and at 3 days (general goal, no style). Expect: Full body A/B, and Full body A/B/C, with the line "Leave at least one rest day between sessions."
20. Build as a beginner at 3 days. Expect: three short full-body sessions of five exercises.
21. Open a library plan you already had installed (for example Men's Bodybuilding). Expect: no session over 24 working sets or 8 exercises; your own edited plans are untouched.
22. Recovery (deload) week on a lift you did for 8 reps. Expect: half the sets, the same weight as last session, 5 reps (not 4), and the words on screen say the same.
22a. In a week where the plan asks for 1 rep in reserve (weeks 4 to 5), finish a session, hit your reps and rate it "Hard". Expect: next session still progresses; "Brutal" holds.
22b. Weekly check-in with soreness High or Severe but energy, stress and performance fine. Expect: volume is held, not cut. Add poor energy or a struggling week and it cuts as before.
22c. Open a session after about six weeks away. Expect: a note that today starts lighter with one set fewer; weights 15 % lower. After more than eight weeks: 20 % lower.
22d. Nutrition targets on a lean gain. Expect: a surplus of about 14 % (was 17 %) and protein shown as a range that matches the number.
22e. On a fast cut losing about 0.6 % a week. Expect: the coach reads it as on target and does not add calories.

## Nutrition
23. Nutrition, dietary prompt. Expect: buttons "Set dietary needs" and "No, none".
24. With milk set as an allergen, scan or search a chocolate bar. Expect: an amber callout: "Pack data lists: milk." and, where the pack says so, "Pack data says it may contain: tree nuts." Close the app fully, reopen, find the same food. Expect: the same callout without a new lookup.
25. Add custom food. Expect: "The label gives values per" 100 g or Serving, one serving-size field, then "You ate" with Servings or Grams.
26. Nutrition targets, coached. Expect: under the big number only the slider with "Lowest" and "Highest"; no second range line.
27. Scan barcode with camera access refused. Expect: "Camera access needed", full-width "Open Settings" and "Type it in instead".
28. Scan a barcode that is not in the library. Expect: one message, then "Search by name" and "Type it in" as two outlined buttons.

## Coach
29. Weekly check-in. Expect: the trend line explains itself ("Trend is your weight with the daily ups and downs smoothed out."); the fifth soreness chip reads "Severe"; all chips the same height.
30. Half-fill the check-in, leave, come back. Expect: your answers are still there.
31. Coaching decision that changes calories. Expect: the note "You can adjust your calories at any time in Nutrition targets."
32. Settings, Coaching, turn on Pause coaching. Expect: toast "Coaching paused." with Undo. Today's Coaching section becomes one row "Coaching is paused"; the Coach tab shows "Coaching is paused" with Resume coaching; no coach dot on the tab bar; no check-in reminders.
33. Finish a workout while paused. Expect: no coach link on the summary.
34. Resume coaching. Expect: everything returns as it was.

## Safety cases (must hold)
35. With calm mode on: no calorie slider, no weight on share cards, own-targets door hidden where figures are withheld.
36. With an open wellbeing flag: pause does not apply (coaching runs and shows as normal); no weigh-in reminder offer; no weight or food notifications.
37. Losing faster than 1.5 % a week while paused: the pause stands down and the coach shows.
38. Paused for more than 28 days into a cut: the pause stands down so the diet-break check can run.
39. A cut never drops below 1,500 kcal (men) or 1,200 kcal (women) anywhere: coach decision, slider, own targets.

## Buttons and links (nothing tappable is bare text any more, except a quiet "Not now")
41. Add custom food with a valid form. Expect: "Save and add to diary" over a full-width outlined "Save the food".
42. Workout history, pick a day on the calendar. Expect: an outlined "Show all this month". With a search scope: an outlined "Search all sessions".
43. In a workout with a temporary change. Expect: the notice's "Swap" carries a chevron; a per-side set shows an outlined "Cancel set"; a long coach note ends in "More" with a down chevron.
44. Exercise picker with something set aside. Expect: "Show what you have set aside" with a chevron; each set-aside row has an outlined "Allow again".
45. Settings, Avoided movements. Expect: each row ends in an outlined "Remove".
46. Food trends with no calorie target. Expect: a plain sentence, then "Nutrition targets" with a chevron.
47. Sign up with email. Expect: on "Check your email", "Open mail" and "Send again" are two equal outlined buttons.
48. Community, Edit profile, with a place already saved. Expect: "In <your place>" with outlined "Change" and "Clear place" (the field used to open empty).
49. Community, Join, after choosing a gym. Expect: an outlined "Change gym" at the row's end; at the largest text it drops under the gym name.

## Second usability round (audit ten)
51. Add food, open a packaged food that lists an allergen you have set, in light AND dark. Expect: a yellow caution box with a warning icon in both.
52. In a workout, open the exercise list. Expect: each divider runs under the arrows and the handle; up, down and drag all reorder; "Add exercise" sits below the list and never over a row. Repeat at the largest text: the list scrolls and the button stays clear.
53. In a workout past the first exercise. Expect: "Previous exercise" and "Next exercise" the same width, lined up with "Add set" and "Log remaining" above.
54. Start a superset for the first time. Expect: "Unlink" and "Swap exercise" as two matching outlined buttons.
55. A coach note in the logger. Expect: an outlined "Got it" that removes the note; it does not come back.
56. Nutrition, Learn. Expect: each "Show more" has a down chevron, opens in place and turns to an up chevron; the short text ends at a full sentence.
57. Community, Find people, Filters. Expect: Mon to Sun in one even row; the times in an even grid.
58. Progress photos. Expect: Front, Side and Back columns equal and reaching the right edge.
59. Progress, Consistency. Expect: the grid of days has the same space left and right.
60. Sign up with email. Expect: "Check your email" appears first, right under the title; scroll the sheet and the privacy line is fully readable.
61. Settings, Workout, at the largest text. Expect: "Bar weight" and "Default rest timer" each sit above their stepper, nothing cut.
62. Community rules and Credits at the largest text. Expect: the support email is whole, or splits only after the @.

## Largest text size (one pass)
50. Today, weigh-in sheet, Nutrition, own targets sheet, exercise picker, check-in, coaching decision, setup complete, Settings (Coaching, Display, Data, Privacy, Reminders: each switch sits beside its title), clip camera (two pills above the shutter), Community appeal (the email address on one line). Expect: nothing cut off, nothing off the right edge, every button reachable.

## Search keyboard and personal best
63. Start a workout, add an exercise, type a name in the search box, then tick an exercise. Expect: the keyboard goes away and the "Add" button can be pressed.
64. Search again and press the Search key on the keyboard; then search again and drag the list. Expect: the keyboard closes both times. Try the same on food search, workout history and the plan library.
65. In one workout, on one exercise, do a heavier-than-usual set for 25 reps, then the same weight for 30 reps (use a light weight so that both beat your record). Finish. Expect: the summary names the 30-rep set as the personal best, and so does the same session opened from history.

## Tracker sync (do 66 to 77 on an iPhone AND on an Android phone, once with MyFitnessPal and once with Cronometer)
Before you start: in the tracker's own settings, connect Apple Health (iPhone) or Health Connect (Android) and allow it to share nutrition. On Android, Cronometer can share with only one health app at a time.
66. In Volyume: Coach, Settings, Your data, Tracker sync. Press Connect and allow everything asked. Expect: "Connected", with a note that nothing has arrived yet (or figures, if you have already logged today).
67. Log one food in the tracker. Then open Volyume and look at today's diary. Expect: the meal is there, marked as from the tracker, with the same calories. It can take a minute; "Check again" on the Tracker sync screen forces a look.
68. MyFitnessPal on Android only: compare protein, carbs and fat with the tracker. Write down whether they arrived, or only calories. If only calories, the Tracker sync screen should say so.
69. In the tracker, change the amount of that food. Open Volyume. Expect: the figures change and there is no second copy.
70. In the tracker, delete that food. Open Volyume. Expect: it is gone from the diary.
71. In the tracker, add a food to yesterday. Open Volyume. Expect: it appears on yesterday, not today.
72. Tap a synced meal in Volyume's diary. Expect: "From MyFitnessPal" (or Cronometer), no editing, a way to Tracker sync, and "Remove from this day". Remove one, then press "Check again". Expect: it stays removed.
73. Tracker sync, "Stop syncing", "Stop and keep it". Expect: the meals stay and can now be edited. Log more in the tracker. Expect: nothing new arrives.
74. Connect again. Expect: days that kept their meals get nothing new and nothing is doubled.
75. Log food in the tracker on a new day (or today, if today kept no meals), let it arrive, then "Stop and remove it". Expect: the synced meals go; food you typed into Volyume stays. Connect again. Expect: the removed meals come back once.
76. While connected, sign out of Volyume and sign in again (with a connection). Expect: syncing carries on and nothing is doubled.
77. Sign in to the same account on a second phone, open Tracker sync. Expect: "Syncing was set up on another phone or an earlier install." with "Sync from this phone instead", and the synced meals already in the diary. Press the button and allow access. Expect: nothing doubled, and the first phone now shows the same card.

## Meals
78. Add food, Recipes, make a recipe and type a Method with one step on each line. Save, then open its View button. Expect: numbered steps.
79. In a new recipe, paste a recipe web link under Import and press "Import recipe". Expect: ingredients and the method are filled in; check the amounts before saving.
80. Recipes, Ideas, open a meal, press "Save to my recipes". Expect: it appears under "My recipes".
81. From Ideas, add a meal to the diary. Expect: a message with Undo; Undo removes every item it added.
82. Saved meals, open one, set Portions to 0.5 and then to 2. Expect: grams and totals follow. Add it, then reopen it. Expect: the saved meal itself is unchanged.
83. Turn calm mode on, then open Add food. Expect: the tab reads "Meal ideas"; no sizes, ordering or wording based on calories left. Turn calm mode off afterwards.

## Largest text and light mode
84. Set the phone's text to its largest size and open: Tracker sync (before and after connecting), the "Stop syncing?" sheet, a synced meal's sheet, the diary's tracker offer card, Recipes (My recipes and Ideas), an idea's sheet, a recipe's steps, the Method box in a new recipe, a saved meal with Portions. Expect: nothing cut off, nothing off the right edge, every button reachable.
85. Set Volyume to light mode and open the same screens. Expect: all text readable, no dark panels left behind.

## Demonstration videos (do on an iPhone AND on an Android phone)
Use an exercise that has a video (a plan exercise), with a connection the first time.
86. Start music in another app, then open the exercise's Guide. Expect: the video plays by itself, muted, and the music carries on at full volume. The step being shown has a thin amber line beside Setup, Execution or Watch.
87. Press the speaker button in the video's bottom corner. Expect: the video starts again from the beginning with the narration, and the music drops or pauses. Press it again. Expect: narration stops and the music comes back to full volume. Repeat, leaving the screen instead (back, another tab, home screen). Expect: music comes back, and on return the video is muted.
88. Leave the narration on for at least five loops. Expect: the words and the amber line stay in step with the movement, with no stutter or echo at the restart.
89. With narration on, start a rest timer (rest sounds on) and go back to the Guide. Expect: the rest pips still sound, during narration as well.
90. Turn on airplane mode. Open a Guide whose video has been seen but never unmuted, press the speaker. Expect: "Could not load the narration. Try again.", still muted. A video already unmuted once plays with sound offline.
91. Turn on Reduce Motion. Expect: a still first frame with a play button and no amber line. Press the speaker: nothing is heard until you press play. Pause: the narration pauses; play: it carries on in step.
92. Largest text size. Expect: the video, both buttons and the amber line are not cut off or overlapping the text.
93. Light theme, then dark. Expect: the matching video, the speaker button readable on both, no visible edge around the picture.

## A planned bigger day, everywhere (Android phone)
94. In the Diary, use "Plan a bigger day" for today. Open Nutrition, add food to lunch, Suggested. Expect: the "Fits what is left today" line uses the bigger day's figures, the same as the Diary's remaining.
95. Open the meal builder on that day. Expect: the header reads the bigger total "of" the bigger target, with "Higher-calorie day. These portions are sized for it." under it (or "as close to it as they go" / "These meals stay as planned" where portions cannot move). The Add button shows the same total.
96. Add the day. Expect: the Diary's planned food matches what the builder showed, gram for gram.
97. Mark one planned meal as eaten, then clear the bigger day. Expect: the eaten meal is unchanged and not duplicated; the other planned meals return to their usual size.
98. Turn on calm mode (Settings, Coaching) and open the meal builder and food search again. Expect: no bigger-day line and no banked figures anywhere.
99. Repeat 94 and 95 at the largest text size. Expect: the lines wrap, nothing cut off.

## Community for a calm viewer, and session posts (Android phone)
100. Calm mode on. Open a Board. Expect: the Beat row and "This page is resting just now.", no rankings, no controls.
101. Calm mode on. Open a group and a gym or cohort page. Expect: members as plain names A to Z; no ranks, session counts, day dots, "together this week", "Respect everyone" or door to the board.
102. Calm mode on. Open a profile and the Community Hub. Expect: no consistency strip, no "weeks in a row", no "trained today" figures, no "training now" band.
103. Calm mode off, then return to each page. Expect: ranks and counters come back; a board with fewer than eight people shows no rank numbers.
104. Open a session post in the feed and then its own page. Expect: "Top lift: ..." and the exercise names under the totals (three and "and N more" in the feed, all of them on the post's page). A gym or cohort page lists Recent posts.
105. With an open ED flag and calm mode off, repeat 100 to 102. Expect: the same quiet pages.
106. Largest text size on the resting Board and on a session post. Expect: lines wrap, nothing cut off.

## Training days (D252)
107. Nutrition, scroll to Plan, tap "Training days". Expect: a sheet titled "Plan this week" on "Training days", no day ticked, "Pick the days you are training." and a greyed "Set training days".
108. Tick two days. Expect: "Training days: X kcal. Rest days: about Y kcal. Your weekly total stays the same." Tap plus and minus: both figures move and the button stays live.
109. Tick every day. Expect: "Leave at least one day as a rest day, so there is a day to make room." and the button greyed.
110. Set two days. Expect: an alert naming the days and the calories added; the Plan row reads "Training days this week: ..."; today's card says "Training day" or "Rest day" above the calories.
111. Step to a ticked day and an unticked day. Expect: "Training day" on one, "Rest day" on the other, and the meal plan's line for each day uses the same words.
112. Reopen the sheet. Expect: the same days ticked and "Training days are set for ...". Tap Clear. Expect: every day back to the same target and no label.
113. Set training days, wait for a ticked day to pass (or change the phone's date forward one day), then set different days. Expect: the day already gone still reads "Training day" with the target it had.
114. Switch the sheet to "One bigger day" and plan one. Expect: it works as before and replaces the training days.
115. Safety: turn calm mode on. Expect: no "Training days" row and no day label. Turn it off. With an open ED flag: the same, no row and no label.
116. Largest text size on the sheet with two days ticked. Expect: the two choices stack, every line wraps, nothing cut off.

## Lift targets (Sentry fix)
117. Set two lift targets and reach one. Set a third and remove it. Sync. Sign in on a second phone. Expect: exactly the two, the reached one still marked reached.

## UX review (D255, D256): what could only be checked on a phone
118. Aeroplane mode, then open Plans, a saved workout, Sessions, Records, Progress, Nutrition targets, Coach and each Community screen. Expect: "Could not load ..." or "You are offline", one sentence saying what is safe, one outlined "Try again"; never an empty-account sentence, never a stuck grey placeholder. Turn the signal back on and tap Try again. Expect: the page loads.
119. Delete a saved workout, a folder, a weigh-in and a lift target; archive a plan that is not running. Expect: each goes at once with an Undo message for about 8 seconds; Undo brings it back exactly. Close the app inside the 8 seconds and reopen. Expect: the item is still there.
120. In a workout, tap the tick on a set with no weight typed. Expect: "Weight needed"; on OK the keyboard opens on that weight box. Then use Next on the keyboard. Expect: weight to reps to the next set.
121. Log a weigh-in in stone and pounds. Expect: after the stone figure the cursor moves to pounds by itself.
122. Start the weekly check-in, answer three questions, close the app from the app switcher, reopen and go back in. Expect: the three answers are still there. Sign out and in again. Expect: they are gone.
123. Type in any form (custom food, recipe, profile, goal setup) and go back with the button, the gesture and (Android) the Back key. Expect: asked before the typed changes are dropped, each way.
124. With the keyboard open, cause a message (save a custom food). Expect: the message sits just above the keyboard on iPhone and Android, not behind it and not far above it.
125. From the workout summary open an exercise; from Today open Photos; from the Diary open reminders and dietary needs; from Today open the coaching decision. Press Back in each. Expect: back on the tab you came from.
126. Leave the Nutrition tab open across midnight. Expect: it is on the new day when you look again.
127. Settings, Your data: tap Back up twice quickly; then Export; then Sync now with the signal off. Expect: one backup, a "Backing up..." label, and Sync now never says "safe" when it could not check.
128. Refuse the camera twice in Progress photos, then tap the camera again. Expect: a message with "Open Settings". Same for "Remind me to train" with notifications refused.
129. Progress photos: take the front photo, then close the camera at the back pose. Expect: "Discard this set?" with "Keep going" first. Also expect a working indicator while a photo is analysed, and messages visible over the photo viewer.
130. Fresh install, onboarding: choose "No reminders" on the reminders step. Expect: no time is asked, the check-in day still is, Continue works. On Android press Back on the plan-fit answer. Expect: it closes and stays on the same step.
131. Safety: with calm mode on and then with an open ED flag, repeat 122 and 129. Expect: nothing about weight or photos appears that was withheld before; the onboarding weight reminder row stays hidden when it was hidden before.
132. Largest text size on: a failed-read page, the Undo message, the check-in, Your data, and the clip camera's controls. Expect: everything wraps, nothing is cut off.
133. Feel, which no test here can judge: swipe between exercises, swipe to delete, the rest timer, scrolling Sessions with a year of history, search as you type in food, launch time, VoiceOver and TalkBack reading order on Today and the logger.
134. On a slow phone or straight after a cold start, open Coach, Settings then Your data, Community privacy, and an exercise's Manage records. Expect: grey placeholders (or "Checking...") for a moment, never "No weekly review yet", "You are not in Community yet" or "Not saved online yet" flashing before the real content.

## Emulator pass on the founder's PC (2026-12-23): what changed, to be confirmed on real phones

135. Fresh install, create an account with email on Android. Expect: with the keyboard open, the email box, the password box and "Create account" are all above the keyboard; pressing Back closes the keyboard and the sheet drops back to where it opened; nothing sits behind the clock. Then the same on iPhone. Expect: the sheet behaves as it did before (it rises with the keyboard and comes back down).
136. Health and nutrition data consent (D257). Expect: no tick box anywhere. The sentence "I agree to Volyume using my health and nutrition data to coach me." and the button "Agree and continue" are at the bottom of the screen without scrolling, on iPhone and Android. One tap goes on into setup. "Back" and "What if I do not agree?" still only offer sign out or delete. With VoiceOver or TalkBack on, the button reads "Agree and continue" followed by the sentence.
137. Coaching setup on Android, "Your starting details". Tap the age box. Expect: the box is in view above the number pad and you can scroll to Continue without closing the keyboard; from the name box, the keyboard's Next key moves to age and age is in view; closing the keyboard leaves no gap at the bottom. Same on the height and weight boxes, the body fat box, and on the Community step the username and name boxes with "Join Community" reachable above the keyboard. On iPhone: unchanged from 4.5.0 (the iPhone side was not touched and has not been seen since).
138. Nutrition tab on a new account, the card "Any allergies or foods you avoid?". Expect: the title and its line run the full width of the card, with "Set dietary needs" and "No, none" under them, on iPhone and Android. Same shape for "Set a calorie and protein target to log against." with "Set my own targets" under it (an account that chose "Just track food and weight").
139. Choose "Just track food and weight" at first run (or "Finish later" inside setup), then close the app from the recents screen and open it again, five times. Expect: every time the Coach tab still says "Coaching isn't set up yet" with "Set up coaching", and Nutrition still offers "Set my own targets". It must never switch to the coached layout on its own.
140. Greyed buttons say why. Check each with nothing entered and a screen reader on (or read the line under the button): weight strip on Today ("Enter a weight to save"); Save as meal and edit saved meal ("Add a name to save", "Add a food to save"); new routine name ("Add a name to save"); before and after share ("Choose two photos first"); report ("Choose a reason first."); plan a session ("Choose a day first.", "Choose a time first."); new challenge ("Add a name to start"); invite to a group ("Enter a username to invite"); calorie bank; review foods from a typed line; saved meal with every food removed.
141. Nutrition targets, an account that has saved targets before. Open it and tap Recalculate. Expect: the "I consent to storing this data" box is already ticked, so Save is not greyed and nothing has to be ticked again. A brand new account still starts with the box clear.
142. Coaching setup as an adult, first step. Expect: the header says "Step 1 of 7" before an age is typed and still says 7 after it (it used to say 6, then grow). Seen on the Android emulator on a new account, 23 Dec 2026.
143. Coaching setup: type a name, go on two steps, then come back to "Your starting details". Expect: the keyboard does not come up over the name already typed. With the name empty the name box still takes the cursor. Seen on the Android emulator on a new account, 23 Dec 2026.
144. Coaching setup, the training style step: press Continue with no style chosen. Expect: the red line is above the four cards and in view, not under them. Seen on the Android emulator on a new account, 23 Dec 2026.
145. Android only. Coaching setup: open the experience list, then press the phone's Back. Expect: the list closes and you are still on the same step. Seen on the Android emulator on a new account, 23 Dec 2026.
146. Create an account with the address "name@examplecom". Expect: it is refused on the Email box before anything is sent. Signing in to an existing account is not checked this way. Seen on the Android emulator on a new account, 23 Dec 2026.
147. Food search: type "chicken", "potato", "rice", "egg" and "banana" in turn. Expect: the plain food (for example "Chicken, breast, grilled...", "Potatoes, old, boiled...") comes before dishes and branded items made with it. Seen on the Android emulator on a new account, 23 Dec 2026.

## The new first screen (D259, founder order 23 Dec 2026)

148. Fresh install, signed out, dark. Expect, in this order and all inside about 2.3 seconds: a light comes on; the V rises out of it from its point, still and square on; "Build your physique." arrives; the four squares open one after another; Get started opens. The V starts to turn at about 1.2 seconds. There is no Volyume wordmark on this screen. Seen on the Android emulator; iPhone not seen.
149. Leave the screen for three full turns of the V. Expect: one turn takes about 7 seconds, and it comes round with no jump, flash or pause; the squares light one at a time, four to a turn; nothing stutters. The emulator showed no jump, flash or pause but cannot show a real phone's speed: judge this on real phones, both platforms.
150. Look closely at the V's edge on the dark palette, then on the light one (Settings > Display, then sign out). Expect: a clean edge, no box or halo around the V; on the light palette there is no light under the V. Seen on the Android emulator, both palettes.
151. Tap Get started. Expect: the sheet opens on "Create your account". Close it, tap "Already have an account? Sign in". Expect: the sheet opens on "Welcome back". While either sheet is open the V is still; after closing it turns again. Seen on the Android emulator.
152. Turn on Reduce Motion (iPhone: Settings > Accessibility > Motion; Android: Settings > Accessibility > Remove animations), then open the app signed out. Expect: the finished screen at once, the V square on, nothing moving and no square lighting. Seen on the Android emulator.
153. Screen reader on. Expect: the V is read as "Volyume"; the four squares are read as one sentence, "Training, nutrition, progress and coaching, connected in one app."; Get started and the sign-in are reached in that order. Not checked with a screen reader running.

## Evening of 23 Dec 2026: keyboard, prompts, Back and wording (D260, D261)
154. In a workout, tap a weight box, type a number, then leave the phone alone. Expect: the keyboard goes down by itself after about 5 seconds and the number is still in the box, not logged. Do the same in exercise search (add or swap), food search, the Today weigh-in box and Settings search. Type steadily for 10 seconds: it stays up. A notes or message box of several lines never closes itself. Seen on the Android emulator, 23 Dec 2026; iPhone not seen. The founder reported it staying up on iPhone: check there first.
155. In the logger tap Next on the keyboard bar, and "Weight needed" then OK. Expect: the keyboard stays or comes up each time; Log set and the rest timer are above it. Open food search and tick one food: the "1 to log" bar is above the keyboard. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
156. Open Settings > Profile and tap Age; open Nutrition targets, Body metrics, the weekly check-in, Build workout and the manual builder and tap a box near the bottom. Expect: the box is above the keyboard on Android; on iPhone nothing has moved for the worse. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
157. Start a workout from Today. Expect: "How are you feeling today?" with three answers, then a card "Add soreness, sleep and energy / Optional", then "Start without answering". One tap on an answer starts the workout. Tap the card: three rows of chips open above the answers. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
158. Search food for chicken, potato, rice, egg, banana, bread. Expect: plain foods lead each list, branded ones follow. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
159. With a workout running and a rest counting, swipe the app away and reopen it. Expect: Today shows the workout bar and its rest timer is still counting down. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
160. Finish a workout with one exercise not started. Expect: the confirm names it and has one way back, which takes you to that exercise. The single button was seen on the emulator; the jump to the exercise is tested and not yet seen.
161. On Progress with nothing unlocked, look at Recaps and Year of lifts. Expect: no chevron, no press; the line under each says what it waits for. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
162. Set body weight to stone. Expect: the weight is written the same way on Today, Progress, Body metrics and the check-in ("12 st 9.5 lb"). The weight chart still draws in kilos (known, founder list). Seen on the Android emulator, 23 Dec 2026; iPhone not seen. The check-in in stone was not seen.
163. Open the weekly check-in and leave without touching anything. Expect: no unsaved-changes warning. Change one answer and leave: the warning appears. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
164. Progress > Body metrics > History. Expect: a clear gap between each "Week of ..." line and the panel under it. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
165. Android only: on Train, Nutrition, Progress and Coach press Back. Expect: Today. Press Back on Today: the app closes. Open Community from Coach and press Back: Coach. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
166. Finish a workout and return to Today. Expect: "Done today" with the workout's name, and the next workout offered as a secondary action. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
167. Read Today, Train, Progress and Settings. Expect: the word is "workout", not "session", in buttons, titles and sentences. The weekly review, check-in, block review and coach story say "workout" too; notifications, plan-building text and the privacy policy still say "session", owed a later sweep (updated 24 December 2026). Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
168. Save one progress photo without finishing a full set and open Progress. Expect: "Photos saved", not "No photos yet". Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
169. Android only: Settings > Notifications, turn on "Remind me to train" on a phone that has never been asked. Expect: Android's own permission prompt; if refused for good, an alert with Open Settings. Seen on the Android emulator, 23 Dec 2026; iPhone not seen.
170. Community, joined account: open a post and tap the comment box; open a group chat and a direct message and tap the message box; open Write a post and Edit profile (Bio). Expect: every box sits above the keyboard, and Post / Send can be reached without closing it. Comment, group chat, direct message and Bio seen on the Android emulator, 23 Dec 2026; On Write a post, Post comes into view by scrolling with the keyboard still open (seen on the emulator). iPhone not seen. CHECK FIRST ON iPhone: Write a post and Edit profile had no keyboard handling before, so iPhone gets padding there for the first time; look for a gap or a jump when the keyboard opens and closes.
171. Post a comment. Expect: the toast does not cover the comment box and the new comment shows.
172. Community lists and profiles. Expect: avatars show their glyph with no small badge over it; in the avatar picker the tick badge sits on the rim. Seen on the Android emulator; iPhone not seen.
173. Any disabled chip, card button, stepper or outline button (for example Join before the required answers). Expect: it looks dimmed. Seen on Community Join; elsewhere not seen.
174. Weekly check-in: submit, then press "Got it". Expect: straight back with no "Leave this check-in?" warning; reopening does not land on step 4 of a finished check-in. Each step opens at its top. Seen on the Android emulator; iPhone not seen.
175. Start a workout, log two sets, then force-stop the app from Android's app info and reopen. Expect: Today with the running-workout bar, both sets and the timer right. Seen three times on the Android emulator; iPhone not seen.
176. About screen. Expect: version 4.6.0.
177. Exercise page, Records: remove a lift target, then tap Undo. Expect: it comes back. Remove again and close the app inside eight seconds: the target is still there on reopening. Seen on the Android emulator; iPhone not seen.
178. Android, any form with the keyboard open, cause a message (save a custom food). Expect: the whole message sits above the keyboard. Seen on the Android emulator.
179. From Today open dietary needs (or any screen that lives in another tab), then Back. Expect: back to the screen you came from, not the home of that tab. Seen on the Android emulator; iPhone not seen.
180. Settings, Your data, signal off, Sync now. Expect: "Could not sync. It retries automatically.", never "backed up and safe". Seen on the Android emulator.
181. Community Notifications with a follow request waiting. Expect: no empty card under it. Group members: no Remove on your own row; tapping a member opens their profile. Seen on the Android emulator.
182. Community, Add gym and the report sheet. Expect: the box stays above the keyboard. Seen on the Android emulator; iPhone not seen.
183. Coach with TalkBack or VoiceOver. Expect: once loaded, the status block is not read as "Loading". Label checked on the emulator; not heard with a screen reader.
184. Plan library: open a plan that is not the running one and archive it. Expect: back on the library the plan has already left "Your plans", with Undo; Undo puts it back without leaving the screen. Android emulator: fixed, and seen on the emulator (leaves at once, Undo returns it in place, stays gone after the window); iPhone not seen.

Steps 118 to 134 on the Android emulator, 2026-12-23 (detail in docs/ux-review.md 3.11): 118 pass for local pages; 119 pass for a saved workout, weigh-in, lift target and archive, folder not possible; 120 to 124 pass (124 after a fix); 125 pass after a fix for the cross-tab case and the summary, photos, decision and reminders halves not checked; 126 pass after a fix; 127 pass after a fix; 128 to 130 pass; 131 calm mode pass, open flag not run; 132 skipped by ruling; 133 timings only (debug build), feel needs a phone; 134 pass, not on a slow phone. None of 118 to 134 has been run on an iPhone or a real phone.
185. Leave the Nutrition tab, and then Today, open with the screen on across midnight. Expect: each is on the new day without touching it; a past day you chose stays put. Seen on the Android emulator; iPhone not seen.
186. Settings, Your data, aeroplane mode, Sync now. Expect: the answer comes at once, not after minutes. Seen on the Android emulator.
187. Start a blank workout with the rest length set to 2:00. Expect: the rest card reads 2:00 before any set, and Add exercise is centred. Cause a toast while "Return to workout" shows: it sits above the bar. Seen on the Android emulator; iPhone not seen.
188. Nutrition, add food, search, open a food. Expect: "Add to Meal" is on screen without scrolling, above the navigation bar; with the keyboard up for the amount or the note it is still reachable. CHECK FIRST ON iPhone: the shared sheet changed. Seen on the Android emulator.
189. Open and close ten different sheets (workout options, swap, rest length, weigh-in, a filter, a plan's three dots, target weight, a Settings picker, food, finish workout). Expect: each opens at a sensible height, scrolls if long, closes by drag, backdrop and Back, and the screen under it responds. CHECK ON iPhone. Android emulator: see docs/ux-review.md 3.12.
190. Phone setting "Remove animations" on (Android) or Reduce Motion (iPhone), then finish a workout. Expect: the "Leave workout" sheet is gone and the summary is usable. Seen on the Android emulator; iPhone not seen.
191. TalkBack or VoiceOver: open any sheet. Expect: no "Bottom Sheet, slider" stop. Delete a food: "Undo is available" is spoken. A filled weight box says its name. Heard with TalkBack on the emulator; VoiceOver not heard.
192. Settings, any switch row. Expect: touching anywhere on the row flips it once. Seen on the Android emulator.
193. Today, the week tiles. Expect: the weigh-in tile reads "Days weighed". Coach after a first check-in with little data: "Your coach needs a bit more data before your first one." Seen on the Android emulator.
194. In a running workout tap More on an exercise. Expect: the list scrolls to its last row ("This workout" rows included). Open the Exercises list: it scrolls, and holding a handle still drags a row to a new place. Today, Workout options: scrolls if long. CHECK ON iPhone. Seen on the Android emulator.
195. Type in a sheet (workout note, weigh-in, target weight, food amount), then close it by the backdrop. Expect: the keyboard stays up while typing and goes away when the sheet closes. CHECK ON iPhone.
196. Meal plan, a day's builder: the Raw / Cooked switch and its help line. Expect: both fit on screen. Seen on the Android emulator.
197. Logger on Android: tap a weight box, then press Back to put the keyboard away. Expect: the step bar (minus, plus, Next, OK, Log set) sits above the navigation bar, not over it. Fixed; not re-seen on the emulator after the fix.

## 24 December 2026: iOS build 19 (version 4.7.1, on TestFlight)

198. Food added raw, then logged again from Recents with one tap. Expect: the same raw amount and the same calories as the first time.
199. Type 0,125 and 2,5 in gram and serving boxes, and preview a recipe at 2,5 servings. Expect: read as 0.125 and 2.5, never 125.
200. Body metrics: delete today's weigh-in and save a new one within 8 seconds. Expect: the new one stays.
201. Body weight in pounds: open a weigh-in and save it unchanged; in stone, tap a point on the chart. Expect: the figure does not move and no long decimal appears.
202. In a workout, delete a set and Undo, shorten and Undo, and double tap Log set. Expect: later work is kept and no set appears twice.
203. Edit a plan that has start weights and notes, adding a day. Expect: weights, notes and the new day are all there after saving.
204. Settings, Your data: Clear workout history, then Sync now and reopen the app. Expect: the workouts do not come back.
205. Open the Guide for Face Pull (Rope) and for two other exercises listed in docs/exercise-video-review-2026-12-24.md. Expect: each video plays.
206. Settings, About. Expect: version 4.7.1 (this replaces step 176, which names 4.6.0).

## 24 December 2026: on main after build 19, needs a new build

207. Sign out and sign in again, then use a second phone: delete a set, a workout and a food on one. Expect: gone on the other; the plan is on the same progression week.
208. Delete the workout that set a record. Expect: the earlier record comes back.
209. On an assisted machine exercise, finish a good session and open the next. Expect: the advice speaks of less assistance, never of adding weight.
210. Open a workout on dumbbells and on kettlebells. Expect: every suggested load is one the rack really has.
211. Nutrition targets: add up protein, carbs and fat. Expect: they match the calorie target within rounding.
212. With a test profile under 18, or under a BMI of 18.5, choose to lose fat. Expect: no calorie deficit is set.
213. Read a weekly coaching decision. Expect: your own figures, what changes or stays, and when the next review is; no "Confidence: low" label.
214. The same with calm mode on. Expect: no weight, calorie or rate figure anywhere in the decision.
215. Coach tab after a check-in with too little data. Expect: "You have checked in this week" with the date your first review is due, or that it needs more morning weigh-ins. This replaces the second half of step 193.
216. On a plan with a fixed exercise list, swap an exercise from the last row of the swap sheet. Expect: swapped in place, nothing added at the end.
217. Open an exercise with no sets yet. Expect: a "Smart warm-up" card above the table; one tap adds warm-up rows with real loads; the card goes.
218. Log sets until the table scrolls. Expect: exercise name, actions, Best and Today and the column headings stay put.
219. Edit a logged set and press Finish with the edit still open. Expect: the edit is saved and the set is not listed as unlogged.
220. Turn the phone's Reduce Motion on and open an exercise Guide. Expect: the video starts by itself, muted. Turn Volyume's own reduced motion on: a play button instead (this replaces step 91).
221. Open the Guide from the logger. Expect: the same set count as the logger and no eased-after-a-break card; the outline on the Guide button does not return.
222. End a workout early, then delete it (and separately try Clear workout history with a workout running). Expect: no "ended early" mark left; the running workout is kept.
223. On Today choose a different workout, close the app and reopen the same day. Expect: your choice is still shown.
224. Settings, Your data, Sync now with a year of history. Expect: much faster than in build 19 (on the emulator a round went from 111 seconds to about 24).
225. Finish a workout and share it: try each card, including Muscles and All PRs, in a square and a tall format. Expect: the wordmark and your chosen headline figure; nothing clipped or under the story interface.
226. On the share screen scroll the choices, choose each sticker style, then save one. Expect: Share and Save stay at the foot; the saved sticker is transparent.
227. Leave the share screen and come back; then turn calm mode on. Expect: your last choices are remembered (never weight progress), and calm mode shows nothing withheld.
228. Weekly check-in. Expect: "Has anything changed in your week?" appears only rarely, is optional, and never in calm mode.
229. After three weeks of missing more than a quarter of a plan's workouts, read the decision. Expect: an offer of a smaller plan; nothing changes unless you choose it.
230. Log a set with a joint-pain answer after a workout, then open that exercise next time. Expect: the weight is held, not raised.
231. Come back to an exercise after more than 45 days away. Expect: a lighter starting weight, not the old one.
232. Clear workout history on one phone, then open a second phone on the same account. Expect: the workouts and their "ended early" marks are gone there too.

## 24 December 2026, evening: needs a new build

233. In a workout, type 600 into a weight box where 60 was meant, then tick the set. Expect: the box is outlined and you are asked about the number once before it is logged.
234. Log a set that beats your best for that exercise. Expect: "PB, was" and the old figure on the set for about five seconds, then a small PB mark in the Last column.
235. On a set row with a last time, tap last time's figures. Expect: both boxes of the current row fill in one tap.
236. Start a rest and let it pass zero, then open the exercise picker, the swap sheet and the Guide. Expect: the timer counts up after zero and stays visible on all of them.
237. With a workout running and a rest counting, kill the app and reopen it. Expect: you are back in the workout with no taps and the rest is still counting (this replaces step 159).
238. On a plan workout, open Swap for bench press and for dumbbell row, today only. Expect: 8 suggestions each.
239. Open the exercise picker, the swap sheet, a routine and the saved-workout builder, and look at the Guide button. Expect: exercise stills in each, and the still inside the Guide button.
240. Add Dumbbell Row and a Suitcase Carry to a workout. Expect: each logs per side from the start with no question; turn per side off in the exercise menu, start again another day, and your choice is kept.
241. Add several exercises at once, mid-workout, to a blank workout and to a saved workout. Expect: tick boxes and a button reading "Add" with the number of exercises.
242. With rest sounds on and a rest started, change the theme. Expect: the app carries on; no blank screen.
243. Add a lift you have never done, tick its first set and touch the same spot again at once. Expect: only one set is logged; a deliberate tick on the next row still logs.
244. With sets left to do, press "Log remaining", note the numbers in the dialog and confirm. Expect: exactly those numbers are saved.
245. With a workout running, close the app completely and reopen it, several times. Expect: no set row ever sits under "Add set".
246. Add Suitcase Carry, Side Plank and a custom timed one-sided exercise. Expect: they open at 0:20, 0:20 and 0:30, not 0:08.
247. Log several sets very quickly and finish, so the workout records as about a minute. Expect: "Check workout length" asks once, with the likely time filled in.
248. On a real phone with a release build, tick sets one after another, then two quickly. Expect: the row shows done at once and the next set takes a touch without a wait (standard 0.2 s; on the test build the next touch is accepted in 173 ms, but a second quick tick shows done only after about 0.5 s).
249. Open an exercise Guide and press the speaker, on iPhone too. Expect: the video card does not vanish; if the video fails it shows the still and "The video could not load. Tap to try again."
250. Look at the tick box of the set you are on. Expect: it takes the amber accent; the other rows do not.
251. Come back to a lift more than 14 days after you last did it (for example 100 kg, 30 days off) and complete each session at the top of the range, rating the effort (with no rating it takes two sessions running). Expect: an eased first session back, then steps up towards the old weight (85, 92.5, 95, 97.5, 100), "Stepping back up after your break", and never past the old weight before you have matched it. (For sessions with no effort rating, step 308 replaces the "two sessions running" part.)
252. On a day the app eases you (a low readiness answer, or easing back in), look at every set and reopen the workout. Expect: the cut is applied once: from 100 kg, 90, 90, 90, not 90, 81, 81.
253. On an eased day, try a barbell, a dumbbell and a stack exercise, in kilos and in pounds. Expect: every weight is one the bar or stack can make, never under the 80% floor, and the reason names the weight.
254. At the end of a training block, read the block review. Expect: what got stronger (start, end, change), what did not move, what ended lower, what your coach changed and why, how many planned workouts you did, and your next block.
255. With an injury or limitation recorded, make the Coach handover report from Settings, and again from How you train, in your own units. Expect: an "Injuries and limitations" section; while figures are withheld it is left out.
256. With a concerning Wellbeing score on a test account, open the review, Nutrition trends and a finished workout; then check the Today nudge after acting on it. Expect: the "Your week" rows, trend labels and summary comparison are withheld; the nudge clears.
257. Finish a workout and, under Share workout, press "Ask for feedback". Expect: the exact text that will leave, "Include body weight" off, a first-time notice that the text leaves Volyume, and the phone's share sheet. Repeat from History.
258. Turn calm mode on and open a finished workout. Expect: no "Ask for feedback".
259. Train, "This week is different" (under "Adjust training plan"): try Away from your gym, Ill or on holiday, and Something hurts. Expect: the quick full-body sheet; Pause coaching, with Back returning to Train; adding an injury or limitation. With fewer than two choices the row is absent.
260. Change your goal and press Back on the review. Expect: "Nothing is saved yet" and nothing changed; only "Save changes" saves.
261. Add body measurements from a chosen site, in inches. Expect: the form opens there with that box focused, the last value beside each, Next moves on, and the figures are saved in inches.
262. Sign in on a new phone with an existing account. Expect: Today says what is arriving and what has arrived; neither Today nor Train says "Choose your plan"; a failure offers a retry. Note how long your own plan takes.
263. As a new account, count the taps from Welcome to Today. Expect: about 29; the cursor moves on by itself and "Full gym" ticks four pieces of equipment at once.
264. Import a real Hevy export file, from first run, then use undo. Expect: it imports; dates, unusual sets and new exercise names are shown first; undo removes it.
265. After an import that had warm-ups and bodyweight sets, start one of those lifts and a bodyweight one. Expect: the first working set shows last time and a starting weight; bodyweight sets count.
266. Read the import result. Expect: "What your history says" with where you are strong, what is moving and what has stalled, and Done docked at the foot. Under a flag or a concerning score there are no strength lines.
267. Settings, account, and a Community draft, with an unconfirmed email. Expect: nothing asks you to confirm your email (D336, 26 Dec 2026): no row in Settings, and the post goes straight out.
268. Let a sign-in expire, go offline and open the app; then reconnect. Expect: Today opens and you can log; it signs in by itself; a refused sign-in goes to Welcome.
269. On a test profile, set the age to 17, or a height and weigh-in giving a BMI under 18.5, while on a lose-fat target. Expect: the calorie target is raised at once; a normal adult's target is unchanged.
270. While that holds, open every goal list, Today, Coach, the review, History, Nutrition targets, Body metrics, plan update, the change summary and the PDF. Expect: no lose-weight goal and no "Hold muscle, lose fat"; the goal reads "Maintain weight"; the calorie slider will not go below the raised figure (this replaces step 212).
271. While that holds, type your own calorie target below the minimum, also on a food-only account. Expect: it is raised.
272. Open the typed-targets sheet. Expect: "Volyume leaves them alone, unless calories fall below the minimum your body needs."
273. On a real phone, sign out with a connection and without one. Expect: sign-out completes each time; note any that reaches the 20 second sync limit.
274. Open an exercise's About sheet. Expect: your last time and your best for that exercise.
275. Export the Coach handover report from How you train on a UK phone. Expect: A4 pages, and the goal named in the week headers and the Phase row the same way the Coach tab names it.
276. Add a body measurement. Expect: the page stays at Measurements with the new value showing.
277. Open Training blocks, then View block summary, then Back. Expect: Training blocks.
278. Finish a block in which several lifts stalled and open Block review. Expect: Worth rebuilding says exercises have stopped progressing, not that your goal or equipment changed.
279. Open a workout that has an exercise with one set. Expect: 1 set.
280. Create a report, then sign out. Expect: no report PDF is left in the app's storage (tests only so far).
281. Open and close six different sheets around the app with Back and by swiping down. Expect: no crash, the page behind intact.
282. Finish a workout with 14 or more changes to a plan workout. Expect: Keep these changes? lists every change and its button stays reachable.
283. Finish a workout shorter than a minute. Expect: Time reads Under 1 min on the summary, in history and on the share card, never 0 min.
284. Open Edit plan on a routine. Expect: each exercise row shows its still.
285. On an account under 18 or with a BMI under 18.5, open a weekly review the coach has not judged yet. Expect: the header never names a lose-weight goal.
286. Open Privacy and Training profile. Expect: every switch row lines up with its label.
287. Add a warm-up before the first set's boxes have filled. Expect: set 1 still fills with its target.
288. With a step up due on a lift, give a below-par readiness answer and read the reason. Expect: it names the step that was decided (for example 2.5 kg), never a minus step, then says your readiness answer eased the weight.
289. After a readiness answer lowered the weights, finish and press "Ask for feedback". Expect: the purpose says "normal training, a little lighter on purpose, after my answer about how I felt before starting"; your answer is not named.
290. Finish a workout you last did more than four weeks ago. Expect: the summary does not say "First time on this workout"; that line appears only for a workout never done.
291. Open How you train. Expect: a row "Coach handover report", with "Your training and recorded injuries in one document, for a coach, GP or clinician".

## 25 December 2026: needs a new build

292. Finish a workout with working sets. Expect: "Send to AI" with a sparkle under Done and "Share workout"; no "Ask for feedback" (this replaces step 257).
293. Turn calm mode on and open a finished workout. Expect: no "Send to AI" (this replaces step 258).
294. Press "Send to AI". Expect: two short lines, the "This leaves Volyume" line the first time only, and rows ChatGPT, Gemini, Claude and Another app; no message text, no switch, no Share button.
295. On Android with the three apps installed, tap ChatGPT; go back and repeat with Gemini, then Claude. Expect: the app opens directly with the message, with no "Just once / Always" chooser and no browser. Not yet seen with a signed-in app.
296. Paste into any text box after sending. Expect: the message, starting "Please give me honest feedback on a workout".
297. Tap "Another app". Expect: the phone's share sheet with the message.
298. Open the sheet and close it with Back, then by swiping down; then double tap a row. Expect: nothing sent on closing; one hand-off only on the double tap.
299. Settings, data screen: look for "Include body weight in Send to AI". Expect: off by default; turned on, the message includes body weight and it never appears in a web address; hidden while figures are withheld.
300. After a readiness answer lowered the weights, send the workout and read the pasted message. Expect: "normal training, a little lighter on purpose, after my answer about how I felt before starting"; your answer is not named (this replaces step 289).
301. Send a workout from a return after a break, and one with a stalled lift, and read the pasted messages. Expect: the return line explains the half-gap steps; the stall says "for two sessions or more"; the closing line asks for a plain disagreement naming the numbers.
302. iPhone, not yet run on a device: "Send to AI", ChatGPT. Expect: ChatGPT opens with the message filled in.
303. iPhone, not yet run on a device: "Send to AI", Claude. Expect: Claude opens with the message filled in.
304. iPhone, not yet run on a device: "Send to AI", Gemini. Expect: Gemini opens with the message copied, ready to paste.
305. With 100 kg topped and 102.5 kg due, answer "below par" and train; next time answer normally. Expect: 95 kg on the eased day, then 102.5 kg with "Last time was eased on purpose, so your coach works from the session before it: 100 kg."
306. Do two below-par days in a row, then a normal one. Expect: the second eased day is 95 kg again, not lower; the normal day asks 102.5 kg.
307. On a below-par day, miss reps or report joint pain (or lift the due weight anyway). Expect: that session is not set aside; the next one is decided from it.
308. During the climb back after a break, finish every working set at the top weight and top of the range with no effort rating. Expect: it steps up next time; a very hard rating holds (this replaces step 251 for unrated sessions).
309. On a lift with several eased or recovery sessions lately, send the workout and read the history in it. Expect: three ordinary sessions where there are that many, not fewer because of the eased ones.
310. After a readiness answer, choose "Use planned targets instead". Expect: the planned weights come back and the next decision treats the workout as an ordinary one.
311. On a day served one set fewer than the routine, add one set and finish. Expect: no "Keep these changes?" sheet for that.
312. Beat a rep count only against another set of the same workout, or at a weight where a heavier one already has as many reps. Expect: no PB mark, and the Records tab shows the same.
313. Open exercise search in a workout. Expect: lifts you use come first.
314. After a break of more than 14 days, answer "below par" on the first session back and complete it. Expect: that session still counts; the next one is decided from it.
315. On a lift whose only session before an eased one is more than 45 days older, open it again. Expect: the eased session is used as an ordinary one; the coach does not reach back past 45 days.
316. New account, coaching set-up, the check-in step. Expect: Sunday already chosen, reminders off with "Reminders are off unless you turn them on."; the phone's permission prompt appears only after "Yes, remind me" then "Build my plan" (this replaces step 130 for the reminders step).
317. Settings, reminders, with the check-in reminder off. Expect: the check-in day picker is shown; change the day, and it is kept after a restart and on a second phone.
318. On "Your starting details", open "Body fat (optional)". Expect: closed until tapped, "Not sure? Leave it blank."; a value entered shows later in Body metrics, and blank stores nothing.
319. Finish first run, then open Community. Expect: no Community step during set-up; the Community page with "Join Community" or "Browse first", then Join with your first name filled in. A workout finished without joining posts nothing.
320. In set-up, look at workout length and focus. Expect: 60 minutes and Maintain already chosen; both can be changed there and later in Settings.
321. As a new account, count the taps from Welcome to Today and read the step header. Expect: about 22 with 5 typed fields, and set-up shows 5 steps, for example "Step 2 of 5" (this replaces steps 142 and 263).
322. With a check-in reminder already on (and a morning reminder at a time you chose), run coaching set-up again and leave the reminders question unanswered, tapping a different morning hour on the way. Expect: both reminders still on at their old times afterwards; only a changed check-in day is taken, and the phone does not ask for notification permission. Not yet run on a device (covered by tests).
323. On Android with none of ChatGPT, Gemini or Claude installed, tap each in "Send to AI". Expect: the browser opens within about a second, at chatgpt.com and claude.ai with the message already in the box and at gemini.google.com with the message copied for pasting; with "Include body weight in Send to AI" on, the browser opens the plain address and the message is only copied. No error is shown.
324. Start a workout, answer below par, then tap "Use planned targets instead" and finish. Expect: the planned weights are back, and the next workout treats this one as an ordinary session, not an eased one. Not yet run on a device since the save was fixed (covered by a test).

## 25 December 2026, later: needs a new build

325. With "Ask me first" on and a weekly decision that changes nothing, read the decision card on the Coach tab before opening it, then open it. Expect: the card reads "Plan kept as it is", "Latest weekly review" with its date and "Targets unchanged"; the decision reads "Sets stay the same" and "Calorie target stays the same".
326. Switch coaching to Manual and repeat step 325. Expect: the same lines, and the decision adds its "these are suggestions" note.
327. Open Coaching history with a week that added sets. Expect: "1 more set for each muscle that can take it" (or "N more sets for each muscle that can take them"); no added-sets row says "muscle group".
328. With a decision that adds sets, read the Coach tab before opening the decision, then the decision screen, then Block review. Expect: each words the added sets as "N more sets for each muscle that can take them" ("1 more set for each muscle that can take it"), with the same number on the tab and the decision. Not yet seen on a device.
329. With a step up in sets due and a recovery week next, read the Coach tab before and after opening the decision. Expect: both say "No sets are added in your recovery week". Not yet seen on a device (covered by tests).
330. On a plan that climbs by itself, with a small step up in sets, read the Coach tab before and after opening the decision. Expect: the decision says "Your plan's planned climb goes ahead." and the tab names no added sets. Not yet seen on a device (covered by tests).
331. Finish a workout and send it with "Send to AI" the same day; read the text. Expect: it still says "today" and reads as it did before.
332. Send a workout from another day with nothing trained since. Expect: "this workout" throughout, never "today"; "This workout was N days ago."; what comes next reflects the real gap, or, if the training block has moved on since, one line saying the coach will set the next weights when you next train.
333. Send a workout that you have trained since. Expect: its age, no lines about what comes next, "I have trained since this workout, so what came next has already happened.", and a closing question only about how well the workout did what it was meant to do.
334. On a real phone, tap a row in "Send to AI" and time the hand-off; do not touch anything else. Then try again and tap another tab while waiting. Expect: a prompt hand-off and nothing appearing over another tab. Known fault on the emulator: over six seconds with no busy state, and the sheet could appear over another tab.
335. iPhone, not yet run on a device: repeat steps 325, 326 and 328. Expect: the same words.
336. iPhone, not yet run on a device: repeat steps 331 to 333. Expect: the same text in each case.
337. Read the explanations on a weekly decision where sets stay the same, and on one where sets are added. Expect: they speak of neither your training nor your recovery pointing to holding back (or recovery good and training not pointing to holding back), and never say "your lifts are going up" or "recovery is excellent". Not yet run on a device.
338. Coach tab, Coaching history. Expect: no week shows both a row saying sets were added and a row or reason saying training stays the same. Seen on the Android emulator.
339. Finish a workout in a week where one muscle has only a set or two, and open its summary. Expect: the volume card has no row for that muscle and nowhere says "Too few to hold size". Seen on the Android emulator.
340. Open the Volume screen over two and four weeks. Expect: no "Too few to hold size" group; a muscle shaded Low on the figure has no row; a planned muscle with no sets is under "No sets"; the legend still includes "Low". Seen on the Android emulator.
341. iPhone, not yet run on a device: repeat steps 338 to 340. Expect: the same.
342. Two phones on one account. On phone A, offline, finish the Wellbeing check with a concerning result. On phone B change your height. Bring A online and sign out, then sign in. Expect: the concerning result is still in force and B's height is kept. Not yet run on a device (proved by tests and on the local database).
343. With a concerning result in force, edit height or goal, restart the app, and restore from a backup. Expect: the result stays in force each time. Finish the check again with a lower result. Expect: the lower result takes effect. Not yet run on a device.

## 25 December 2026: the coach's words (needs a new build and the service's key set)

344. With the notice never answered, finish a workout. Expect: before anything is sent, a sheet "Your coach, in words" with "OK" and "Turn this off"; closing it with neither sends nothing and it is asked again another time. Not yet run on a device.
345. On that notice tap "Turn this off". Expect: no note, no review opening, no plan-change words and no "Ask your coach" row; the "Coach's words" switch in coaching settings is off. Not yet run on a device.
346. With the notice accepted, finish a workout and stay on the summary, reduced motion off. Expect: checking lines one at a time, then the coach's note above the total weight lifted, with the rest of the summary unchanged. A note slower than about four seconds is not added then and shows the next time the summary is opened. Not yet run on a device.
347. Open an older workout that never had a note. Expect: no checking lines and no note. Not yet run on a device.
348. Open "Ask your coach" from the latest finished workout, then from the Coach tab. Expect: up to four listed questions and no text box; tapping one shows the answer with "From your coach" and the coach's own sentences beneath. Not yet run on a device.
349. Open a new weekly decision with enough data. Expect: a short opening paragraph above the decision; the decision and its figures are unchanged. Not yet run on a device.
350. Apply a training change or recovery week, and separately see a "plan updated" note. Expect: a line in words explaining the change, beside the coach's own lines. Not yet run on a device.
351. In coaching settings choose each Coach's voice in turn (Straight, Encouraging, Strict), tapping a question after each. Expect: the tone of the wording changes and the coach's own sentences beneath do not. A note already on screen is not reworded. Not yet run on a device.
352. Turn on Calmer coaching and open coaching settings. Expect: "Strict" is not offered; no note, review opening, plan-change words or "Ask your coach" row appears. Not yet run on a device.
353. Turn the "Coach's words" switch off, then on again. Expect: off removes the words and the "Ask your coach" row; on brings them back without repeating an answered notice. Not yet run on a device.
354. In airplane mode, finish a workout and open the weekly review. Expect: nothing new and no error. Tapping a question in "Ask your coach" says "You are offline. Try again when you have a connection." Not yet run on a device.

## 25 December 2026: tracker food, restore version, tracker setup

355. With Cronometer food synced for today, open the Nutrition tab. Expect: a "Cronometer" block above Meal 1 with its calories and macros, and empty meals beneath. Seen on the Android emulator 25 Dec 2026 with seeded food.
356. Open a day where Cronometer sent calories but no macros. Expect: "Calories only" and "Protein, carbs and fat not sent by Cronometer", with no 0 g figure. Seen on the Android emulator 25 Dec 2026 with seeded food.
357. Open Today on that calories-only day. Expect: "... kcal left. Protein not sent by Cronometer". Seen on the Android emulator 25 Dec 2026 with seeded food.
358. After a workout has been updated, open Today. Expect: no restore line or button. Seen on the Android emulator 25 Dec 2026 with seeded food.
359. Open Tracker sync. Expect: it asks which tracker first, then gives numbered steps for that tracker and phone. Seen on the Android emulator 25 Dec 2026 with seeded food.
360. On the Tracker sync screen, decline the Health Connect permission. Expect: "Volyume was not allowed to read nutrition, so nothing is connected." Seen on the Android emulator 25 Dec 2026 with seeded food.
361. On an iPhone, sync food from Cronometer. Expect: it arrives in its own block with "Synced from Apple Health · time". Not yet run on a device.
362. On an iPhone, sync food from MyFitnessPal. Expect: the same, under "MyFitnessPal". Not yet run on a device.
363. On Android, sync food from Cronometer. Expect: it arrives in its own block with "Synced from Health Connect · time". Not yet run on a device.
364. On Android, sync food from MyFitnessPal. Expect: the same, under "MyFitnessPal". Not yet run on a device.
365. With only tracker food yesterday, open the Nutrition tab today. Expect: Copy yesterday is not offered. Not yet run on a device.
366. Have a finished synced day well under 60% of the calorie target, then open the weekly check-in. Expect: that day counts as logged. Not yet run on a device.
367. Open the check-in on day five with four finished days logged and today part-logged. Expect: the food answer pre-fills from the four finished days. Not yet run on a device.
368. Finish a workout that updates it, then open Train. Expect: the row says "Updated last time". Not yet run on a device.
369. Start that updated workout. Expect: a one-off notice under the logger header. Not yet run on a device.
370. Dismiss the notice, leave and start the workout again. Expect: it does not return. Not yet run on a device.
371. With the notice showing, log a set. Expect: it goes for good. Not yet run on a device.
372. With the notice showing, restore the previous version from it or from the workout's own screen. Expect: it goes for good. Not yet run on a device.
373. Restore from inside a started workout, then finish it. Expect: the saved workout holds the restored version and there is no offer to update it again. Not yet run on a device.
374. On a real phone, follow the Cronometer setup steps. Expect: every menu name in them matches the other app. Not yet run on a device.
375. On a real phone, follow the MyFitnessPal setup steps. Expect: every menu name in them matches the other app. Not yet run on a device.
376. Open a past workout from Train. After the holding state lifts, nothing is inserted above "Your sets" and "Done" does not move. Not yet run on a device.
377. Weekly check-in in a week where only today's part-day is low: the food answer shown first is the one that is saved, and reopening shows the same. Not yet run on a device.
378. With TalkBack on, add exercises to a workout and to a saved workout. Expect: each row is read as a tick box, ticked or not ticked, the button reads the number to be added, and About opens the guide without ticking. Not yet run on a device.
379. With a maintain or lose-fat goal, age and height saved, a weekly review saved, calmer coaching off and four or more weigh-ins, save one on Today at least 0.6 kg above yesterday's. Expect: "Weight saved.", then the size of the rise and one more short sentence. Nothing on the page moves, and it stays about eight seconds. Save the same weight again. Expect: "Weight saved." only. Not yet run on a device.
380. Save one level with or below yesterday's. Expect: "Weight saved." only. Then change the goal to Build muscle and save a jump. Expect: "Weight saved." only. Not yet run on a device.
381. Set the goal back. Save a jump the day after a hard leg workout. Expect: the leg session is the one reason. Save a jump after three or more days with no weigh-in. Expect: "The two weigh-ins are days apart." and no other reason. Food, salt, meals, water and periods are never mentioned. Not yet run on a device.
382. On Body metrics, save a jump from the form. Expect: the same line. Delete that entry straight away. Expect: the line goes and Undo is there at once and works. Edit that weigh-in. Expect: no line. Tap its dot on the chart. Expect: a sheet with the weight, its day and the line. Tap an ordinary dot. Expect: nothing opens. With TalkBack on, the saved message is read once, and the weigh-in's row in History reads the line after its weight. Not yet run on a device.
383. Turn on calmer coaching and repeat the save on Today and on Body metrics, the tap and the History row. Expect: no explanation anywhere. Not yet run on a device.
384. Repeat with a positive Wellbeing check score, then with an age under 18, then with a height and weights whose BMI is under 18.5 before the rise. Expect: no explanation anywhere. Not yet run on a device.
385. In a workout, tap the number of the set you are on, then "To failure". Expect: the sheet closes and the number becomes F. Do the same again. Expect: the number is back. Not yet run on a device.
386. Mark a set to failure and log it. Expect: the logged row shows F, the next row shows its own number with no mark, and the suggested weight and reps for it are what they would have been without the mark. Not yet run on a device.
387. Tap F on a logged set and take "To failure" off, then put it on again. Expect: each is one tap, and the weight, reps and any PB stay as they were. Not yet run on a device.
388. Open the sheet on a warm-up, a drop set and an AMRAP set. Expect: "To failure" is not offered. Change a marked set to Drop set, then back to Working. Expect: the mark is gone. Not yet run on a device.
389. Finish a workout with a marked set. Expect: "To failure" beside that set on the summary, on the same workout opened later, and "to failure" in the exercise's history. Not yet run on a device.
390. On a finished workout choose Edit workout and tap a set's name. Expect: "Mark to failure" on a working set; after Save changes the summary shows it, and "Remove the to failure mark" takes it off. Not yet run on a device.
391. Send a workout with a marked set to an AI app, and export workouts as CSV. Expect: "(to failure)" beside its reps in the text, and 1 in the last column, to_failure, of the file. Not yet run on a device.
392. Sign in on a second phone after a marked set has synced. Expect: the mark is there. Not yet run on a device.
393. Import a Hevy file that holds a failure set, and a Strong file that holds a set tagged F. Expect: each is a working set marked to failure, not AMRAP. Not yet run on a device.
394. With TalkBack on, move to a marked row. Expect: it is read as "Set 2 to failure options", and the sheet's row as a tick box, ticked or not ticked. Repeat at the phone's largest text size. Expect: nothing is cut off. Not yet run on a device.
395. Apply a change of sets from the weekly review, train the next week in full, then open Coaching history. Expect: under that decision, "Applied. The added sets were all done the week after." Not yet run on a device.
396. Two weeks after an applied change of sets, make the check-in and open Coaching history. Expect: one sentence naming how your lifts and your recovery were, and nothing about body weight. Not yet run on a device.
397. Two weeks after an applied calorie change, make the check-in and open Coaching history. Expect: one sentence about your weight trend and the planned rate, with no figure. Not yet run on a device.
398. Open Coaching history the day after applying a change. Expect: no outcome sentence under it. Not yet run on a device.
399. Watch Coaching history open. Expect: the list appears once and nothing moves afterwards. Not yet run on a device.
400. Turn on calmer coaching and open Coaching history. Expect: the decisions are listed with no outcome sentence. Repeat with a positive Wellbeing check. Expect: no outcome sentence about weight or calories and no count above the list. Not yet run on a device.
401. With TalkBack on, move to a decision that has an outcome. Expect: the outcome is read after the decision, in one go. Not yet run on a device.
402. Start a planned workout in a training block and tap Short on time. Expect: it opens in place with the full workout and one or two shorter versions, each naming its length, the lifts and sets it keeps and what it leaves out. Not yet run on a device.
403. Pick a shorter version, then tap how you feel. Expect: the logger opens with those sets, lifts left out say "Left out for time" in Exercises, and "Shorter workout" shows under the exercise name. Not yet run on a device.
404. Close the app part-way through a shortened workout and reopen it. Expect: it is still shortened and "Shorter workout" still shows. Not yet run on a device.
405. Tap Shorter workout, then Full workout. Expect: every lift and set comes back and the sets already logged stay. Use Add set before Full workout as well. Expect: the lift shows the plan's own number of sets, and finishing offers no change to the saved workout. Not yet run on a device.
406. Finish a shortened workout. Expect: no "ended early" question, no offer to update the saved workout, and the summary says it was a choice. Reopen it from history: the same line shows. Before finishing, open a lift that was left out and log nothing on it. Expect: it still says "Left out for time" and the finish is the same. Not yet run on a device.
407. Open the same planned workout next time. Expect: the full plan is there, unchanged. A lift that did fewer sets, all at the top of its rep range, asks for the same weight, and "Why this target" says it is because of the fewer sets. Not yet run on a device.
408. With TalkBack on, open Short on time. Expect: each version is read as one choice with its length and what it keeps, and says whether it is chosen. Not yet run on a device.
409. Start a shortened workout, open a lift that was left out, and log one set on it. Expect: "Left out for time" goes and the lift has its full number of sets. Delete that set. Expect: it is left out again. Not yet run on a device.
410. In a training block, leave out most of one muscle's sets by choice for the whole block, then open the block review. Expect: that muscle's line says too many of its sets were left out by choice to judge the dose, and the next block starts it where it was. Not yet run on a device.
411. Finish the latest workout with the coach's words service off or slow. Expect: the space under "Nice work" is held while waiting, then slides once to fit the sentence shown, with no large gap above the figures. With Reduce Motion on it closes at once. Not yet run on a device.
412. Log a set, swap an exercise (before and after logging a set), add a food: the tick settles, the new exercise's header fades in, the row arrives; all calm, none delays a tap. Repeat with Reduce motion on: each snaps.
413. Finish a block, choose "Not quite ready. Remind me later.", then tap "Choose next block" on Today. Expect: the chooser opens.
414. With a limitation on hold, start a planned workout. Expect: "Short on time" is offered.
415. Compare the minutes on "Short on time" with "Shorten workout" in the logger. Expect: a shorter workout never reads longer than a fuller one.
416. Rest after a set on a barbell lift whose load the plates cannot make. Expect: the plate caption reads whole above the rest panel.
417. Settings, Coaching: save a cut, then answer "Pregnant". Expect: a note before saving, the target rises to maintenance, weight-loss goals are not offered, weigh-in prompts stop, the midwife or GP line shows. Answer "Neither". Expect: the goal is maintenance, prompts return, the old cut does not resume.
418. Answer the weight-loss medicine question. Expect: one protein and strength line on Nutrition targets and the weekly review, nothing else changes.
419. On a cut, open the goal summary. Expect: "This cut is planned for 10 to 12 weeks."; not shown in calm mode.
420. Sign in on a second device with the pregnancy answer set. Expect: no weight-loss goal can be saved before the profile has downloaded.
421. Weekly review: "Share this week". Expect: an image and a text digest, training only, no weight, calories or food by any option. Repeat in calm mode: lift loads leave the image. On a great week the recap has its own row, with no "Weight progress" switch.
422. Settings, Display: turn on "Hide numbers". Expect: Today, Diary, Progress, Coach, Nutrition targets, recipes and saved meals show no body weight, measurement, calorie or macro figure, and TalkBack speaks none; the body chart is gone; gym weights stay. Log a weigh-in ("Logged today") and a food. Close and reopen the app: no figure flashes at launch.
423. Start a second workout the same day (no readiness sheet). Expect: More > "Shorten workout" offers the same timed options as "Short on time"; "Full workout" restores; the top bar's segments match the lifts in the workout.
424. On a barbell lift the plates cannot make, before logging a set and while resting. Expect: the plate line reads whole both times.
425. Finish a workout with the wording service slow. Expect: no blank under the heading for longer than 2.5 seconds; a late note slides in.
426. Open the summary and the Swap picker. Expect: titles never overlap the status bar. Add a food and close: the screen closes once.
427. In pounds: hold a lift at 225 lb, then earn a step. Expect: 230 lb, never 200.1 or 248. A lift under 25 lb steps by 2.5 lb. In kilograms: targets as before.
428. In a recovery week on a load the plates cannot make. Expect: the plate line names a weight at or below the target, never above.
429. Tick two sets quickly. Expect: both show at once. The live set's whole row is outlined; later rows are quiet.
430. Add a lift you have done before, mid-workout. Expect: last workout's sets, one tick each; rest suited to the lift.
431. Type a record weight and reps before ticking. Expect: the record mark on that set. Type 61 kg on a barbell: "Use 60 kg" appears and works.
432. Tick one half of a superset. Expect: the partner's row is outlined and in view; the keyboard stays down.
433. Minimise the workout past the end of rest. Expect: the bar counts the time over. In aeroplane mode the header says sets are saved on the phone.
434. Open a workout, wait two minutes, log a set, finish. Expect: the duration counts from the first set.
435. Open a picker row's preview. Expect: "Add exercise" (or "Swap to this") at the bottom. Search "ben": typed letters stand out and lifts you have done show their count.
436. Open a library plan. Expect: time per workout and every week listed. A plan that needs more days is muted with the reason.
437. First run: the injuries step has Skip in the header; the notification step previews the notifications.
438. Finish a workout shared to Community. Expect: one line saying who will see it. Change a routine mid-workout: updating it is one tap. A blank workout has a name in All sessions.
439. Weekly check-in: extra questions say what they change; a late check-in says what it can still change. Write "away next week" in the note: the choices from Train are offered.
440. Accept a calorie cut. Expect: old and new figures together before accepting, then Undo on the same screen. Accept a rise: no Undo.
441. Under a hold. Expect: one line saying what would change it. "Ill or on holiday" opens the pause switch and pauses nothing until tapped.
442. Body metrics with no coach verdict. Expect: the first line says whether the weight is on plan, in the same words as Progress. Not shown with numbers hidden.
443. Weight chart: "All" shows the whole history. With stone chosen the axis and the dot read in stones and pounds. Tap the unit beside the weight box to change it.
444. Lift progress: the next level reads as a set to aim for. Measurements show each last value with its date. Delete a weigh-in: the trend moves at once.
445. Summary, history, records, lift progress and library workouts show exercise pictures with no jump as they load. The Guide shows the muscles. Help and about has "Email us".
446. Sign in on a second phone. Expect: your plan is usable first, with "Your data is still arriving" where history is not yet in; nothing prescribes until its history has landed. Time it.
447. With the pregnancy or postnatal answer set. Expect: Today shows no weigh-in prompt; Body metrics still logs one.
448. Community feed. Expect: avatar at the left, three figures at most, three pictured exercises with their sets, "See N more exercises"; the post page shows the muscle split.
449. Community profile: add, change and remove a photo. View as a follower, a stranger and a blocked member. As an under-18 member: no photo control and no photos anywhere.
450. Barbell, 20 kg bar: log 104 kg below target reps. Expect: next time the coach says a weight the plate line also shows, with the reason. Change the bar in Settings and repeat.
451. A light lift whose next loadable weight is more than 10 percent heavier. Expect: the weight holds and the coach names the reps to reach first; reach them and it steps, with reps back at the bottom of the range.
452. In pounds: log 90 lb. Expect: 90 lb everywhere, and history and lift progress totals agree.
453. Start a one or two week diet break. Expect: no cut offered during it; at its end "Your break has finished. Go back to your plan?" with the old and new figures; nothing changes until answered; a past week shows no live buttons.
454. Open a workout on a settled account in aeroplane mode. Expect: weights, best and last appear together at once.
455. Add a lift mid-workout whose last workout had one set. Expect: one row, none empty. Save the routine: sets and reps match the logger.
456. Finish a workout mid-block. Expect: the finish dialog and the summary agree on when the recovery week is.
457. Progress and Body metrics. Expect: the same weight verdict. Coach tab: a past change carries its review date. Today after an extra workout: "Plus 1 extra".
458. Exercise picker with equipment set. Expect: it opens on your equipment; one tap clears it; search finds everything.
459. Kill the app in the plan builder. Expect: carry on or discard offered on return.
460. Community with fewer than five follows: your own posts show; an empty feed says what shows there. Report a profile: its photo is hidden for everyone until reviewed.

461. Start a planned workout from Today and from Train, five times. Expect: weights, Last and Best are there when the logger appears; note the seconds from tap to logger.
462. Double tap Start; tap Start then at once "Start a blank workout". Expect: one workout, never two, never a dead tap after.
463. Log 90 lb, change the gym unit to kilograms. Expect: the box reads 40.82, the plate line has no "not 40.82", and every other line for that set agrees.
464. Type a weight quickly (9 then 0). Expect: 90. Type a distance on a timed lift, open a weighted lift. Expect: the lift's own weight.
465. A lift with four sets, keyboard up. Expect: Add set whole, plate line above the keyboard bar; the header counts the rows.
466. Rebuild the plan mid-week after two workouts. Expect: Today reads "0 of 3" with "Plus 2 extra", one confirmation in week one.
467. Finish a workout with no signal. Expect: Today's week card counts it straight away.
468. Coach tab with an unanswered proposal from an earlier review. Expect: "Proposed at your 17 Dec review, waiting for your answer".
469. Archived plans with one name. Expect: each says when it was trained or created. A full-gym plan shows no "to swap".
470. Exercise picker, keyboard up, Android Back. Expect: keyboard goes, picker stays. Equipment list: Dumbbells shows a dumbbell.
471. Lifts list. Expect: "+12% since first"; no figure where the latest workout was far lighter than the best.
472. Progress with several recent records. Expect: "Latest personal best" names the newest with its date, and the row says "All records".
473. Fresh install. Expect: Light. A phone that already had the app: what it showed before.
474. Welcome screen. Expect: a Light / Dark switch top right; one tap changes the look after a short restart and returns to Welcome.
475. Settings. Expect: Appearance is the first row; one tap changes the look and returns to Settings. Search "dark" finds it.
476. Open a library meal from food search. Expect: calories and macros in a card, ingredients in a ruled panel, Portions as one row, "Save recipe" and "Close" equal under "Add to Meal 1".
477. Nutrition, add three foods with "+" in Add food. Expect: each logs at once with an Undo toast; the diary is one "Food" list in the order added, name, amount and calories per row, no meal names.
478. Nutrition, hold a food and drag it. Expect: it moves and stays there after leaving and returning. Swipe a food left. Expect: Delete, then an Undo toast that restores it.
479. Nutrition targets. Expect: "Group diary by meal" is off; turning it on splits the day into numbered meals.
480. Logger, any exercise. Expect: the current set is marked by an amber tick box only, no outline around the row.
481. Logger, an exercise whose guide has not been opened. Expect: a small amber dot on the Guide picture, gone after opening it.
482. Logger, add a lift last done at 90 lb with gym weights in kilos. Expect: 40 in the weight box, Last shows 40.82, no weight offered that cannot be loaded.
483. Nutrition, tap a logged food. Expect: a boxed amount with its unit between minus and plus; one card with the energy large and Protein, Carbs, Fat, Fibre in a row beneath, as the recipe sheet; Select and Delete as ruled rows above Cancel and Save changes.
484. Nutrition, the day card with food logged. Expect: no Show more, Show less, Breakdown or By meal control, no percentage line and no Fibre line (superseded on 26 December 2026 by step 485).
485. Nutrition, the day card with food logged. Expect: three rings, Eaten, Target and Remaining, each with its figure inside; arrows and two dots beneath. Swipe the card left, or tap the right arrow: Calories, Protein, Carbs and Fat each on a row with eaten / target, the remaining amount at the right and a bar, in a box the same size as the rings. Calories and the Remaining ring are amber; Protein, Carbs and Fat each have their own colour, the same on the Eaten ring.
486. Nutrition, swipe sideways on the day card. Expect: the card's page turns and the day does not change. Swipe sideways on the buttons below the card: the day changes.
487. Nutrition, top of the tab. Expect: no allergies question. The date row reads Today with no calendar picture and sits centred between the arrows; on another day it reads the date alone. Tapping it opens the calendar.
488. Nutrition, under Log food. Expect: Scan and Saved meals side by side, then Find foods that fit what is left on its own full-width line; it is not inside the day card. On another day there is no Today button under the date row.
489. Nutrition, a day with nothing logged. Expect: the same two-page card, Eaten 0 and Remaining equal to the target.
490. Nutrition, Plan, the Training days row. Expect: "Eat more on the days you train, or plan one higher-calorie day." and nothing after it.
491. Train, in the last build week of a block. Expect: under the week bar, "Push week, with your recovery week next. You can take it as planned or keep building." and a Keep building button. No button in any earlier week.
492. Tap Keep building. Expect: "Your block keeps building", the block one week longer (Week 5 of 6 becomes Week 5 of 7), the line "Building on until you take a recovery week." and a Take recovery week button. Close the app and open it again: the same.
493. Tap Take recovery week. Expect: "Next week is your recovery week", the block one week shorter, and the Keep building line back.
494. With Keep building on, let a week pass. Expect: another build week is added without asking, and the recovery week is still the last week of the block.
495. Weekly check-in in the last build week, after a good week. Expect: the decision does not say to push or add sets; it says the plan carries on, with the recovery week next. Its top line shows the block's week ("Week 7 of 8"), never a count of weeks on the nutrition goal.
496. Train, a block where two main lifts fell and more rose. Expect: no fatigue notice. A notice appears only when at least two main lifts fell and more fell than rose, and it gives both counts.
497. Add exercises (from a workout or a plan). Expect: no rows of muscle and equipment chips under the search box; a filter picture beside the close in the header. Tap it: a Filters page with Muscle and Equipment, every choice in view with no sideways scrolling, Clear all and Show results at the foot.
498. On Filters pick Chest and Dumbbell, then Show results. Expect: the list narrowed, Chest and Dumbbell shown above it, and the header picture filled. Tap Chest above the list: that filter comes off. In a swap there is no filter picture.
499. Community, as an adult member: add a profile photo, then open your profile from a second account that can see it. Expect: the photo shows on the profile and beside your posts. Report the profile from the second account: the photo is hidden from everyone and your own card says it is being reviewed.
500. Nutrition, two phones on one account: drag a food to a new place on one phone, then sync the other. Expect: the same order on both.
501. Community, as a member who joined before this build: open Community, connect with someone and send a message. Expect: no screen asking you to accept the rules again. Open the Community rules: the last lines read "Community rules, updated 25 December 2026." and "If these rules change, the new text is shown here."
502. Start a workout, log two sets, force-stop the app, open it again. Expect: Today offers the workout in progress with both sets. If Today says "Could not load your workout in progress.", tap Try again: the workout returns and nothing is lost.
503. Add a food, edit its amount, then tap Undo on the first message if it is still showing. Expect: the edited food stays in the diary.
504. As a person eating under their estimated lean-mass need on a cut, do a stalled weekly check-in. Expect: the calorie target is held with the reason given, and no lower figure is offered on Coach, the decision screen or Apply. Recalculate in Nutrition targets: the target does not go down.
505. With a workout from last week still to do, open Today, Train, Coach, the plan page and the widget. Expect: the same week number on every one, and no screen calling this a recovery week while a full workout is served.
506. Nutrition, plan your days: the sheet says "Days you train" and "Other days", never training day or rest day.
507. Nutrition targets set-up with body weight in stone: the weight boxes are stone and pounds. On Today's weigh-in tap the unit: kg, lb and st are offered and the figure converts.
508. Scan a barcode on a real phone: the picture starts slightly zoomed, pinch changes zoom smoothly, a tap focuses, the frame fills with a tick when read. In aeroplane mode scan an unknown code: an offline message with "Type it in", and the scanner stays open.
509. Open a gym challenge link (volyume.app/c/CODE) with the app installed. Expect: the app opens normally, no challenge screen. Community shows no challenge or gym invite row.
510. Sign-up sheet: the legal line links to Terms and to the Privacy Policy, both open. Settings shows no purchase, restore or subscription row anywhere.
511. Edit a past workout and type 900 kg or 500 reps. Expect: "Check the weight" or "Check the reps", nothing saved. Exercise detail, Guide tab, tap a similar exercise from Today's stack: it opens.
512. On a library plan with Overhead Press, finish a block with every set done, then start the next block (Adjust, then again with Run this plan again). Open each week's shoulder workout. Expect: Overhead Press and Dumbbell Shoulder Press show the plan's usual 3 or 4 sets every week, never more than 10 sets of any exercise.
513. Open volyume.app/get on an iPhone and on an Android phone, also from inside Instagram. Expect: "This year, have a plan.", both store badges open the right store, the exercise demonstrations play silently on their own, nothing runs off the side, and the "Get Volyume free" bar appears once the badges scroll away.
514. Fresh install, open the app and watch the first screen. Expect: the light comes on, the V rises and turns as before. Tap Get started so the account sheet opens: the V stops; close the sheet: it turns again. With Reduce Motion on, the V is still. (Sentry VOLYUME-3F, the 4.7.3 event: no change a person can see; the check is that the turning still works.)
515. On an iPhone AND on an Android phone: open Nutrition and search for a food (any word), then go to Settings and switch the appearance (light to dark), and switch back. Do it three times, once straight after logging a food. Expect: Volyume restarts in the new appearance every time and never closes itself or shows a crash report. (Sentry VOLYUME-3V: the restart crashed after the food search had been used.)
516. After a food search in the same run, Settings, Your data, Snapshots: restore a snapshot. Expect: "Snapshot restored" and no crash. Close and reopen Volyume: the restored data is there.
517. New account, setup step 3: "Any injuries or limitations to train around?" with a Yes button and a No button and nothing else. Expect: No goes to the training focus; Back returns; Yes opens Injuries and limitations, and after adding one the step shows Continue and "Change what you set".
518. iPhone, a throwaway account: Settings, Account, Delete account, Continue. "Are you sure?" appears straight after the first message closes; Delete forever deletes the account and lands on the first screen, signed out. Then on another account tap Cancel on the second message and check Sign out still asks and works.
