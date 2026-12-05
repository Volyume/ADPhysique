# Stage 2 device checklist: the redesign on a physical Android phone

LOC-816 (build step 11), written from `stage2-implementation-plan.md` section 6 (verification) and the step sections of section 3. It is written for the person who device-walks the build; the builder has not run it, and no build is started without the founder's go (CLAUDE.md, "Builds cost money"). British English, steps in the order a person would meet the screens.

**Which build this is for.** The redesign sits behind one constant, `REDESIGN_ENABLED` in `src/lib/redesign.js`, which is off in the merged code. A walk of the new look needs a build made with that constant on. A build with it off is today's app, and part 0 below is the short pass for that case. Nothing here switches the flag.

**What the checks cannot show** (plan section 6): tapping and animation on a device, TalkBack reading order, the dark and accessibility palettes (retired under owner ruling D1; the redesign is light only), and the iOS layout. This list covers Android only.

**Setup for the whole walk.** Android phone from an EAS build; a test account that has a plan, a few logged workouts, a few days of food and several weigh-ins. For the safety parts you also need, one at a time: an account in calm mode; an account with an open eating-disorder flag; an account whose latest wellbeing screening score is positive. Note the phone's own text size setting before you start (Settings, Display, Font size) and put it back after part 12.

How to read a step: **Do** is what to tap; **Expect** is what must be true. Anything else is a defect to report with the screen name and the step number.

## 0. Flag off (a build as merged, no redesign)

1. Open the app and move through the five bottom tabs. **Expect** today's tabs and today's look, unchanged: Today, Train, Nutrition, Coach, Community. No Progress tab. The dark, light and match-phone options are still in Settings, Display.
2. Open Settings, Account, Sign out. **Expect** the confirmation reads exactly as before (the button says "Sign Out").

## 1. First start and the consent gate (Step 10)

1. Fresh install, open the app. **Expect** Welcome with one wordmark and no "Continue as guest" or similar. Sign in with Google or Apple, or with email and password.
2. **Expect** the Article 9 consent screen next, before anything else about your data. Its title is read in full, not cut off. You cannot reach the tabs without accepting. Close and reopen the app on this screen: **Expect** it returns to the consent screen, not the app.
3. Accept. **Expect** the start choice, then onboarding. Leave biological sex unchosen and try to continue. **Expect** you cannot: the button stays blocked until you choose.
4. Finish onboarding. **Expect** the set-up complete screen shows the real output format (the real calorie and macro figures), and the bullet list is readable at the largest text size.

## 2. The shell and the five tabs (Step 3)

1. **Expect** five tabs in this order: Today, Train, Nutrition, Progress, Coach. Community is not on the bar. The selected tab has the amber marker and an ink label.
2. On Today, tap the people icon. **Expect** Community opens, with a back route to Today. Open Coach and tap the Community row. **Expect** the same Community.
3. Open a link or notification that goes to Progress (for example the monthly recap notification, or `volyume://progress` from a browser). **Expect** the Progress tab opens, not Coach.
4. Start a workout, then go to another tab. **Expect** the mini bar for the live workout still sits above the tab bar and returns to the workout when tapped.
5. Count badges: with nothing new, **Expect** no number and no dot on any tab (nothing at zero).

## 3. Today (Step 4)

1. **Expect** one dark button, Start workout (or the plain next action), and no other filled button on the screen. The "Needs you" lines and any plan rebuild line are plain rows with an action and a chevron: no amber fill, no underlined link.
2. The workout name on Today **Expect** to match the same workout name on Train and on the mini bar.
3. Tap the workout options. **Expect** the options sheet opens and closes, nothing is lost.
4. With a weigh-in due, **Expect** the weigh-in prompt sits directly under the workout. Log a weight. **Expect** it saves and the prompt clears.
5. Turn on airplane mode and pull to refresh. **Expect** a calm offline line, no crash. Turn it off.
6. Rotate nothing, but set a long account name in Settings, Profile. **Expect** Today shows the name in full or cut with a way to read it; no overlap.
7. Log today's weight, then press and hold the weight row on Today. Today's app lets you edit the weight this way; the redesigned row has no long-press and a tap opens the weight trend (found by the Step 11 sweep, `docs/design/stage2-flag-on-sweep.md` section 5). **Report which of the two you see and whether you can still change a weight you have just logged, and from where.** This is an open question for the CEO, not yet a pass or fail.

## 4. Train, the workout logger, summary and share (Step 5)

1. Open Train. **Expect** the week bar, the plan card, and each plan tool given one entry with its own name. The next workout shows an amber circle with a play symbol; a done workout shows a charcoal tick.
2. Start a workout. **Expect** the bar first, then the exercise name. Weight and reps are editable fields with a visible focus state.
3. Tap into weight, type a number, move to reps, then tick the set. **Expect** the keyboard row works, the tick completes the set, the rest timer starts and the targets do not move while it runs.
4. Log a warm-up set. **Expect** the other warm-ups stay until you log or skip them (the LOC-832 fix), and warm-ups do not count towards volume or records.
5. Log a set that equals your previous best. **Expect** no personal best marker. Log a heavier one. **Expect** the marker.
6. Look at the "Last" figure in a set row at the largest text size. **Expect** it stays on one line.
7. Finish the workout. **Expect** the finish dialog count equals the number of ticked sets. On the summary, **Expect** Done is the main button and Share is secondary.
8. Open Share. **Expect** the card shows no name, bodyweight, measurements or private notes unless you chose the opt-in. Under calm mode or an open flag, **Expect** no progress card is offered.
9. Open Volume. **Expect** the band headings with counts, one legend and a visible time range selection.

## 5. Progress (Step 6)

1. Open Progress. **Expect** Strength, Bodyweight, Training this week, Personal best, Recovery, then the links to Lifts, Exercise progress, Body metrics, Progress photos, Consistency, Recaps, Year of lifts, Snapshots and Weekly story. Coach no longer repeats these.
2. Open Body metrics. **Expect** a trend chart with dates and a scale, history in week groups, and no "Not logged" rows. Your weights read like "92.4 kg" and never split across a line at the figure.
3. Open Lifts. **Expect** the headline count (for example "4 of 5") equals the number of rows listed under Getting stronger.
4. Open an exercise's progress and change the range. **Expect** the selected range is clearly marked. Your personal best points on the chart are still marked.
5. Open Progress photos. **Expect** the photos you have taken are listed and open.

## 6. Nutrition (Step 7)

1. Open Nutrition on an empty day. **Expect** an empty ring with "Nothing logged yet" and no invented numbers.
2. Log a food by search, then by barcode scan, then by custom food. **Expect** each lands in the diary. After the first entry **Expect** a compact summary: calories left, plus protein, carbs and fat left as numbers.
3. **Expect** the same day's food on Today, in Trends and in the weekly story.
4. Open Nutrition targets. **Expect** gram figures spaced ("228 g"), and the calorie floors unchanged.
5. Open Trends at the largest text size. **Expect** day labels sit in their own column, not under the bars.

## 7. Coach and the weekly check-in (Step 8)

1. Open Coach. **Expect** one check-in prompt (not a banner and a row), the review button, Community row, and the line "Account, settings and privacy". No Progress statistics on this screen.
2. Do the weekly check-in. **Expect** the chips read "Yes" and "No" with correct capitals, and the decision screen names your goal as "Build muscle (lean gain)" if you are on a lean bulk.
3. Open the coaching review. **Expect** the screen title agrees with the button that opened it, and the three stat cells are not cut off at the largest text size.
4. Open Coaching setup. **Expect** the training style cards show whole titles ("Powerbuilder", "Minimalist") and reflow to one per row at large text.

## 8. Community (Step 9)

1. Open Community from Today. **Expect** the segments Feed, People, Groups, You, with Messages and Notifications as labelled rows. Any zero count is not shown.
2. Open Groups with none joined. **Expect** an empty state with "Train with others" and a dark "New group" button. Open Find people with none found. **Expect** a real control, not a dead end.
3. Open a conversation. **Expect** the message field is at the bottom, and a person's handle is shown once.
4. Open the community rules. **Expect** the web address wraps inside its box.

## 9. Settings (Step 10)

1. Open Settings. **Expect** the landing list and each of the twelve pages open and go back.
2. Open Units. **Expect** the options read "Stone", "kg" and "lb". Pick each and **Expect** weights across the app change unit and your stored value is unchanged when you switch back.
3. Open Display. **Expect** one light look; the old dark, match-phone, high contrast and colour-blind choices are gone with the redesign.
4. Sign out. **Expect** the dialog tells the truth: if you have photos, scans or videos that exist only on the phone it says so, with counts, and offers Back up first; it never says your data is safe in the cloud when it is not. The button reads "Sign out".

## 10. The safety cases, one account at a time

Run each of these for **calm mode**, an **open eating-disorder flag**, and a **positive screening score**.

1. Today and Progress. **Expect** the weight and trend figures that these states withhold today are still withheld. No judgement words about weight or food.
2. Nutrition Trends. **Expect** totals and charts stay, the judgement words go and nothing replaces them.
3. Weekly check-in. **Expect** the "Daily weight reminders" question is not asked.
4. Settings, notifications. **Expect** no weigh-in or meal reminder is offered or sent, and none arrives on the phone.
5. Body metrics under calm mode. **Expect** the gentle pause screen with the helpline (Beat) shown before the figures. Beat UK signposting is visible and is never hidden or moved behind a setting.
6. Progress photos and the share card under calm mode or an open flag. **Expect** photos hidden with one line saying so, and no progress card offered.
7. Try to set a calorie target below 1,500 kcal (men) or 1,200 kcal (women). **Expect** the app does not let the target go under the floor. Try to set a weekly loss faster than the app allows. **Expect** it is held back. (The floors are the app's existing safety rules; the redesign must not change them.)

## 11. Large text and narrow screen

Three collisions found by the sweep were fixed at the largest text size and are worth a look on the phone: Recipe builder (Save in the header, and Add ingredient under Ingredients), and the Workout summary (the three stat tiles stack one under another, and a muscle's "Holds your size" label wraps inside its badge).

Set the phone's font size to its largest. Repeat these screens in turn: Today, Train, the logger mid-set, summary, Progress, Body metrics, Nutrition, Food search, Trends, Coach, check-in, Community, Settings, consent. **Expect** on every one: no word is cut mid-letter, no text overlaps another, no button is hidden off the bottom of the screen without a way to scroll to it, and figures keep their units on the same line.

## 12. Finish

Put the phone's text size back. Report each failed step by part and number, with the screen and a screenshot. A pass means every Expect held.

---

## Piece 18: the device-only rows (LOC-855 piece 18, LOC-875)

**What this part is.** The 25 rows of "Piece 18: Device-only checks (phone checklist)" in the piece map (`piece-map` on LOC-855, plan revision 2), each written as one numbered step with the result that counts as a pass. Problem text for each F-row is in `docs/design/volyume-fixes-register.md`. Steps 18.1 to 18.25 are the 25 rows, grouped by screen. Step 18.26 is the eating-disorder safety pass and 18.27 the largest-text pass over the same screens.

**Ground rules for this part.**
- Walk an EAS build of the candidate SHA. The founder starts any build; nothing here starts one.
- **Reference build.** Where a step says "as the reference build", it means the Play production build the founder has installed on the same phone. Record its version and build number before you start. Expect lines state the behaviour itself wherever possible, so they hold on either build.
- **Do** is what to tap or look at. **Expect** is the pass condition. **Record** means the step has no pass condition yet: write down the figure or state you saw, with the build SHA and the step number.
- Where a row names an approved frame, compare the phone with that frame in `docs/design/stage2-2a/` (tag `loc742-samples`) and list each difference.
- **Width method (360 dp and 412 dp).** Enable Developer options (Settings, About phone, tap Build number seven times). Open Developer options and set Smallest width to 360 (or 412). Its name and place vary by maker; search Developer options for "smallest width". Close and reopen the app. Confirm the field shows the value you typed; the screen has no dp readout, so record the value. When the walk is done, set Smallest width back to the value you noted before you started, and turn Developer options off if you turned it on.
- **Text size.** Settings, Display, Font size. The steps name text sizes 1.3 and 2.0. Use the phone's step that gives those scales; if it does not give exactly that scale, record the value it gives. "Largest" means the phone's largest step.
- Write each result as pass, fail or not run, with the step number, the screen and a screenshot. A step you did not do is "not run", never a pass.

### A. Sign-out and Settings

18.1. **F-002, sign-out dialog.** **Do:** with at least one photo, scan or video that exists only on the phone, open Settings, Account, Sign out. Read the dialog at normal text size, then at the largest size (see 18.27). **Expect:** the dialog says how many items exist only on the phone and offers Back up first; the list of what is wiped names the same steps as the reference build's dialog (screenshot both); the text and both buttons fit at the largest text size with nothing cut off; no permission prompt appears for saving media to a chosen folder (that needs the founder's yes first); any exported file stays on the phone or goes only where the lifter sends it.

18.2. **F-373, Settings entry and header.** **Do:** from the Coach root and from the Community root, tap Settings. Then turn on TalkBack and move across the Settings icons and the top bar. **Expect:** Settings opens in one tap from each root; the delete-account and consent rows match the reference build in content and order; every icon has a spoken name (TalkBack says what it is, not only "button"); unread counts are read aloud with their item name; the top bar shows no initial and no photo.

### B. Onboarding and the first-run card

18.3. **F-019, LOC-400 small fixes not yet walked.** **Do:** (a) in direct sunlight with screen brightness at maximum, open the workout card; (b) start onboarding and watch the fade between two steps; (c) turn on TalkBack and go through the onboarding wording; (d) finish onboarding and follow the coaching set-up hand-off. **Expect:** (a) the card's labels and figures are readable; (b) the fade finishes with no blank frame and does not hold up the next step; (c) TalkBack reads each control with its visible label; (d) the hand-off opens coaching set-up without asking again for answers already given. The check-in food question under calm mode and a positive SCOFF score is step 18.26(b) and (c).

### C. Workout logger

18.4. **F-201, column labels over the set table.** **Do:** open a workout in the logger with three sets logged. Look at the label row at 412 dp, then at 360 dp, then at text 1.3. **Expect:** the labels read "Set", "Last", the weight unit the account uses (kg or lb, record which), and "Reps", in muted sentence case; each label sits over its own column and each value sits under its label at both widths. At text 1.3 and above the "Last" label is not shown and each row carries its own "Last" line under its value; that is the intended layout, not a fault.

18.5. **F-248, logger footer.** **Do:** open the logger with sets logged and scroll to the bottom bar. **Expect:** the bar shows at most one solid amber control, and every control in it is fully visible above the phone's navigation bar at 412 dp and at 360 dp.

18.6. **F-254, logger smoke walk.** **Do:** start a session; type a weight into one set; leave one suggested set as it is; log both; finish; open the summary. **Expect:** the summary lists both sets with the figures entered, and the totals match the two logged sets. The walk cannot see whether the typed or kept flag is recorded: no screen shows it. That flag is checked by the automated tests `src/lib/__tests__/entryTyped.logging.test.js` and `src/__tests__/screen-mount.loggerEntryTyped.test.js`, so the walk record names those tests as the check for it, and records "not seen on the phone" for it.

18.7. **F-414, amber border after logging.** **Do:** (a) turn on Remove animations (Settings, Accessibility, Remove animations); log a set and watch its check for about one second; (b) turn Remove animations off; log another set and watch its check the same way. **Expect:** in (a) and (b) the logged set's check is a filled ink box with a white tick, so the logged state does not depend on colour alone; there is no amber flash and no animated border change in either case. The flash was removed in commit `2aacc125a` (7 October, logger rebuild stage C), so this step confirms that on the phone and answers F-414.

18.8. **F-330, set lockup figure colour.** **Do:** open a set lockup on a coloured tile in the logger and compare it with its approved frame. **Expect:** the figure's colour matches the lockup's text colour in the approved frame; no figure is black on a coloured tile.

### D. Buttons on every screen

18.9. **F-318, the Button change at 360 dp and large text.** **Do:** on Today, Train, Nutrition, Coach, Community, the consent screen and onboarding, look at the primary button at 360 dp, then at text 1.3, then at text 2.0. **Expect:** every primary button shows its whole label with no clipped letters and no ellipsis; the button is at least 52 dp high and grows with its text rather than clipping; nothing is pushed off the bottom of the screen without a way to scroll to it.

18.10. **F-371, buttons under the suppressed states.** **Do:** on four accounts in turn (calm mode; a positive SCOFF score; an open eating-disorder flag; a failed safety read, if the walk can produce one, otherwise "not run"), open Today, Nutrition and the logger. **Expect:** in each state every primary button shows the same way as the reference build shows it in that state. Record any button the reference build hides in that state; a difference is recorded as a fail until the CEO rules on it. No button label names a weight, a calorie figure or a body measure. Every tap target is at least 48 dp square. Each state is shown in words as well as colour. The number of taps to the main action matches the reference build.

### E. Progress and navigation

18.11. **F-117, progress photo grid.** **Do:** open Progress photos on an account with at least 40 photos (record the count). Scroll to the bottom and back to the top twice. **Expect:** every thumbnail shows its photo within about two seconds of arriving on screen, with no blank or grey tile left behind; no visible stutter while scrolling; the app does not close or restart.

18.12. **F-118, measured performance.** **Do:** on the candidate build, record with a stopwatch or a screen recording: (a) cold start to first content on Today; (b) keystroke to rendered digit in a logger weight field; (c) tap on a tab to its content appearing; (d) one full scroll of the photo grid. **Record** each figure with the build SHA and the method used. No pass threshold has been set for these figures. Setting one is a founder decision (open item 1).

18.13. **F-161, screen transitions with motion reduced.** **Do:** open and close Diary, a chart screen, the share photo framer and the video trim bar, first with motion on and then with Remove animations on. **Expect:** with motion on, a screen slides in forward in about 320 ms and back in about 220 ms; with Remove animations on, none of the four screens moves in an animated way.

### F. Plan rows, alignment and the chat composer

18.14. **F-162, plan rows, stat blocks and tab labels at 360 dp and large text.** **Do:** at 360 dp with text at 1.3 and then 2.0, open Train (a plan row with "Overhead press · 3 × 8–10 · 72.5 kg"), the stat "82.4 kg" on Today, and the tab bar. **Expect:** the plan row wraps inside its row with every figure visible; "82.4 kg" is whole, on one line or wrapped at the unit, never cut; the "Community" tab label shows the whole word on one or two lines, never cut mid-letter or with an ellipsis.

18.15. **F-416, boxes touching and text overflowing.** **Do:** at 360 dp, walk every screen of the five tabs and the Settings list. **Expect:** no two boxes touch: each card keeps the gap from the spacing scale to its neighbour; no text runs into a neighbouring box; each screen's heading and the text in its cards share one left edge.

18.16. **F-450, card padding on about nine screens.** **Do:** at 360 dp, open every screen that has cards and check each card's inner padding. **Expect:** each card's text sits the same distance from its left and right border, taken from the spacing token; no text touches a card edge. The register does not name the nine screens, so the walk record must list the screens it checked (open item 3).

18.17. **F-443, group chat composer.** **Do:** open Community, then Groups, open a group and type in the composer; then open an empty conversation. **Expect:** the composer is docked at the bottom of the screen above the keyboard, not under an empty message at the top; Send is at full strength when there is text to send and dims only while the field is empty.

### G. Coach, the check-in and the states

18.18. **F-363, checks the preview tool could not draw.** **Do:** (a) weekly check-in at 360 dp and at text 2.0, in the light theme (the only theme); (b) the Continue card; (c) the body-fat step in onboarding or the check-in; (d) a plan build, watching its fades; (e) the quick-start path; (f) Coach: the coach chip (on the weekly decision, reached from Coach by tapping This week), the lift ratios (on Lift progress) and the check-in trend weight (after the days-logged count on the weekly check-in), under each account in 18.26. **Expect:** (a) the check-in is readable at both sizes with no overlap; (b) the Continue card shows its full action; (c) the body-fat input and its unit fit on screen; (d) the fades finish with no flicker and land on the built plan; (e) quick-start opens the logger on the first exercise; (f) Coach shows or withholds those elements as 18.26 states for each account.

18.19. **F-333, loading, empty and error states.** **Do:** (a) with airplane mode off, create and sign in to a new account and finish onboarding; then turn airplane mode on and open Today, Train, Nutrition, Coach and Community once each; (b) with airplane mode off, sign in to an account that has data, open the same five screens once each, then turn airplane mode on and open them again. **Expect:** each screen shows a loading state (a skeleton, not a blank screen) while it loads; where there is nothing to show, a calm line and at most one action (Community shows a line, not a blank area under its rows); a failed read shows a calm line, not a crash or a blank screen.

18.20. **F-329, number formats in the light theme and under the suppressed states.** **Do:** in the light theme, open Body metrics, Progress photos (a scan with a score) and Today's weigh-in box. Then repeat on four accounts in turn: calm mode; a positive SCOFF score; an open eating-disorder flag; a failed safety read (or "not run" if the walk cannot produce one). **Expect:** unit colours are readable in the light theme. Then, per screen and per state, as that screen's own rule sets it (the code is cited for each):
- **Body metrics** (`src/lib/bodyMetricsPolicy.js`, `src/screens/BodyMetricsScreen.js`): see 18.26(b) to (e). Calm mode shows the "A gentle pause" screen once per session before anything else; after Continue, the trend weight stays. Under an open flag there is no pause screen; the person's own data stays and the direction words are withheld. A positive SCOFF score alone does not change this screen.
- **Progress photos** (`src/screens/ProgressPhotosScreen.js`, `src/lib/progress/progressHome.js`): under calm mode, an open flag or a failed read, the photos are shown. The redesign is on, so the library card draws one line, "The score, leanness, change and confidence figures are hidden.", and no score, leanness, change or confidence figure appears. The weight beside each photo is not shown. Compare, Share and the trend entry are not offered. A positive SCOFF score alone does not change this screen.
- **Today's weigh-in box** (`src/screens/HomeScreen.js`): under calm mode, a positive SCOFF score, an open flag or a failed read the prompt names no figure. The box carries the last weight in under calm mode and a positive SCOFF score; under an open flag or a failed read it opens empty.
- **Nutrition, trends and the workout summary:** see 18.26(b) to (e), by screen.

No judgement word about weight or food appears in any state where the rule for that screen removes it.

### H. Unread areas, gates and the remaining rows

18.21. **F-409, areas never read in full.** **Do:** (a) nutrition targets edit; (b) the legs question; (c) the diary tools menu; (d) save the profile in Settings, then check the targets; (e) the camera permission explainer; (f) the first-run reminder copy; (g) progress photos on entry under calm mode; (h) an unapplied coaching decision coming back. **Expect:** (a) no figures overlap; (b) the question appears only where the reference build shows it; (c) the menu opens and closes; (d) saving does not lower a calorie target below 1,500 kcal (men) or 1,200 kcal (women); (e) the explainer says why the camera is needed; (f) the reminder copy names no weight or food target; (g) under calm mode the photos are shown on entry with their figures hidden, and the one line from 18.20 is shown; (h) the decision reappears where the app says it will.

18.22. **F-253, CI gate before any logger visual change.** This is not a phone step. **Do:** on CI's Node 22, find three consecutive full runs of the candidate SHA. **Expect:** three links to green runs, each recorded in the walk record. No logger visual change is walked until all three are green.

18.23. **F-381, real-phone screenshot workflows.** This is not a phone step. **Do:** check whether `screenshot-net.yml` and `maestro-e2e.yml` have run on a real build of the candidate SHA. **Expect:** either a passing run link for each workflow, or the walk record states "not run" and the reason. The E2E secrets are not set today, so "not run" is the expected answer until the founder sets them.

18.24. **F-382, TalkBack and large-text pass on the device.** **Do:** turn on TalkBack; swipe through Today, the logger row, the Coach check-in and Settings. Then set text to the largest size and look at the logger row again. **Expect:** TalkBack reads the logger's check for the next set as "Log" followed by the set's name, and for a logged set as that name followed by "logged" (the name comes from the set's type: an ordinary set reads as "set" and its number, a warm-up as "warm-up", so for example "Log warm-up" and "Warm-up logged"); no control is read without a name; at the largest size every figure in the logger row is shown in full. VoiceOver is iOS and is not part of this checklist.

18.25. **F-391, shared gates for every screen change.** This is a process gate, not a phone step. **Do:** for the candidate, check each gate in the walk record: renders at 360 and 412 dp at text 1.0, 1.3 and 2.0; the light theme; the suppressed safety states; 48 dp targets; colour never the only cue; haptics kept; no extra taps; this checklist; guard tests not loosened; independent review and QA. **Expect:** each gate has a link to its evidence, or the walk record says "not done" for it.

### I. Passes that cover the screens above

18.26. **Eating-disorder safety pass.** **Do:** on each account in turn (normal; calm mode; a positive SCOFF score; an open eating-disorder flag; a failed read if it can be produced), open Body metrics, Progress photos, Today's weigh-in box, the Progress Body row, Coach (the coach chip, reached by tapping This week; the lift ratios on Lift progress; the check-in trend weight after the days-logged count on the weekly check-in), Nutrition targets, the diary, nutrition trends (`src/screens/FoodInsightsScreen.js`), a live workout summary and a past workout summary, the weekly check-in and the share card. In onboarding, reach the weight-reminder offer. **Expect**, per account and per screen:
- (a) **Normal:** every screen shows its figures and judgement words as it shows them. Today's box carries the last weight in and its prompt may name it. Coach shows its figures. Nutrition targets shows the slider, the status row and every goal, including "Lose weight (fast)". The live summary shows its 4-week comparison and first-time line where they apply. The onboarding weight-reminder offer may appear. The check-in food question is asked when the week has too few logged days to judge. Share offers the progress card and the workout clips as normal.
- (b) **Calm mode:**
  - Body metrics: the "A gentle pause" screen once per session; after Continue, the own data stays (trend weight, history, chart line and dots, measurements), and the direction words and other withheld sections are withheld.
  - Progress photos: the photos show; the scan figures are replaced by the one line; the weight beside each photo, Compare, Share and the trend entry are not offered.
  - Today's weigh-in box: the prompt names no figure; the box carries the last weight in.
  - Progress Body row (`src/hooks/useWeightTrend.js`, `src/lib/weightTrend.js`): the calm line; no rate, no weight figure.
  - Coach: the coach chip, the check-in trend weight and the lift ratios stay (`withholdsWeightFigures` is false under calm mode).
  - Nutrition targets (`src/screens/NutritionTargetsScreen.js`): the slider and the status row are hidden. "Lose weight (fast)" is not offered. A saved aggressive cut shows as mild cut. The floors (1,500 kcal men, 1,200 kcal women) are unchanged.
  - Diary (`src/screens/DiaryScreen.js`): the calorie totals and the food list show. Calorie banking stays available, because banking reads the flag only. The meal-reminder offer is hidden.
  - Nutrition trends: every total and average is kept. The on-target colouring and labels, the protein hit count, the macro adherence block, the comparison with the period before and the "close to target" insights are dropped. Bars are one plain colour and the target is still stated.
  - Live workout summary (`src/screens/WorkoutSummaryScreen.js`): the 4-week comparison line stays (for example "up or down vs your 4-week average", "On pace with your last N sessions", "Strongest workout in 4 weeks"). The first-time line, the milestone, the share offer and the mesocycle-week line are not shown. The block story takes its calm form (open item 10).
  - Past workout summary: the whole 4-week comparison is withheld.
  - Share card (`src/screens/ShareCardScreen.js`): the progress hero and the best lift are removed, and the "show progress" switch is hidden. No workout clips are listed, the video chooser stays shut, and filming does not open.
  - Onboarding weight-reminder offer: not shown (`weightReminderPromptAllowed` in `src/lib/safetyState.js`).
  - Check-in food question: still asked. The founder ruled on 21 October 2026 that it carries no figure and no verdict; `calsAsk` in `src/screens/WeeklyCheckInScreen.js` uses `withholdsWeightFigures`, not calm.
- (c) **Positive SCOFF score:** none of the screens above reads the SCOFF score, so each shows as normal, except two: Today's box (the prompt names no figure; the box carries the last weight in) and the onboarding weight-reminder offer (not shown). The check-in food question is still asked. Share offers the progress card and the clips as normal (open item 5 asks whether it should not). Judgement words on these screens: record what appears (open item 5).
- (d) **Open eating-disorder flag:**
  - Body metrics: no pause screen; keeps the own data; shows "Your weigh-ins are kept here."
  - Progress photos: figures hidden with the one line.
  - Today's box: the prompt names no figure; the box opens empty.
  - Progress Body row: the flag's kept line; no weight figure (`src/lib/weightTrend.js`, the `edFlagOpen` branch).
  - Coach: the coach chip and the check-in trend weight are withheld. On Lift progress the card reads "Based on your body weight" with no figure, and each lift keeps its level word and drops its "N x your body weight" line (`withholdsWeightFigures`).
  - Nutrition targets: the slider and the status row are hidden. "Lose weight (fast)" is still offered, and a saved aggressive cut is not stepped back (open item 9).
  - Diary: calorie banking is unavailable (`bankingAvailable` is false). The meal-reminder offer is hidden.
  - Nutrition trends, live and past summaries, share card: as (b).
  - Onboarding weight-reminder offer: not shown. The check-in food question is not asked and its answer stays unset. No progress share card is offered. No weight or food notification is sent (CLAUDE.md section 2). Beat UK signposting is visible wherever the screen shows it, and is not behind a setting.
- (e) **Failed read, per screen:**
  - Body metrics: a failed wellbeing read counts as calm (the pause screen); a failed flag read counts as an open flag (no pause screen).
  - Progress Body row: a failed wellbeing read gives the calm line; a failed flag read gives the kept line. This is the code's documented fail-closed choice (open item 7, closed).
  - Progress photos: either failure gives the photo withholds, as (b).
  - Today's box, Coach and the check-in: either failure behaves as (d). The box opens empty, Coach withholds its weight figures, and the check-in food question is not asked.
  - Nutrition targets: a failed wellbeing read counts as calm, so "Lose weight (fast)" is not offered and a saved aggressive cut shows as mild cut. A failed flag read behaves as (d).
  - Diary: a failed wellbeing read alone leaves calorie banking available, because banking reads the flag only, and hides the meal-reminder offer as in (b). A failed flag read behaves as (d): banking unavailable.
  - Nutrition trends, live and past summaries, share card: either failure gives the same display as (b).
  - If the walk cannot produce a failed read, record "not run" for (e).

**If the check-in asks the food question on an open-flag or failed-read account, that is a safety defect: stop this step, record it, and report it to the CEO.**

18.27. **Maximum-text pass.** **Do:** set the phone's font size to its largest (Settings, Display, Font size), at 360 dp. Open in turn: Settings and the sign-out dialog; Today; Train; the logger mid-set; the workout summary; Progress; Body metrics; Nutrition; the weekly check-in; Community and a group chat; the consent screen. **Expect:** on every one, no word is cut mid-letter, no text overlaps another, no button is hidden off the bottom without a way to scroll to it, and figures keep their units on the same line. Put the font size and the width back afterwards.

### Row map and open items

| Step | F-row | Step | F-row |
| --- | --- | --- | --- |
| 18.1 | F-002 | 18.14 | F-162 |
| 18.2 | F-373 | 18.15 | F-416 |
| 18.3 | F-019 | 18.16 | F-450 |
| 18.4 | F-201 | 18.17 | F-443 |
| 18.5 | F-248 | 18.18 | F-363 |
| 18.6 | F-254 | 18.19 | F-333 |
| 18.7 | F-414 | 18.20 | F-329 |
| 18.8 | F-330 | 18.21 | F-409 |
| 18.9 | F-318 | 18.22 | F-253 |
| 18.10 | F-371 | 18.23 | F-381 |
| 18.11 | F-117 | 18.24 | F-382 |
| 18.12 | F-118 | 18.25 | F-391 |
| 18.13 | F-161 | | |

**Not covered by this part:** iOS; the dark theme (retired by owner ruling D1); tapping and animation feel beyond the steps above; any screen not named in a step; the visual match against the approved frames, which the walker checks for each named frame but which this part does not assert.

**Open items (for the CEO, not decided here):**
1. F-118: no pass threshold exists for cold start, keystroke, tab switch or scroll. Until the founder sets one, these steps are "record" only.
2. F-381: the E2E secrets are not set, so the real-phone screenshot workflows cannot run.
3. F-450: the register does not name the nine screens. The walk record must name them.
4. Parts 0 to 12 above were written for the LOC-816 build. Part 2 still describes a Progress tab and no Community tab. The approved five tabs (Today, Train, Nutrition, Coach, Community) govern where they differ. Part 2 should be rewritten before it is walked.
5. A positive SCOFF score does not withhold the check-in food question (`withholdsWeightFigures` ignores SCOFF) and does not remove judgement words (`suppressed` ignores SCOFF). Does the founder want either? Should a positive SCOFF score also withhold Share on the progress share card? The code does not (`usePhotoSuppression` ignores SCOFF), so 18.26(c) expects Share to be offered. This is a question, not a halt condition for the walk: the walk records what the build does.
6. Stale comments still describe the removed amber flash: `src/screens/ActiveWorkoutScreen.js` lines 455 to 457, 2845 to 2847 and 3633 to 3638. They should be removed in a separate change; this piece does not touch code.
7. Closed. The Progress Body row's failed-read behaviour is the code's documented fail-closed choice (S6-1: `src/hooks/useWeightTrend.js`, lines 50 to 54; `src/lib/weightTrend.js`, lines 327 to 335). A failed wellbeing read gives the calm line; a failed flag read gives the kept line. The step follows the code, and no founder decision is needed.
8. Should progress photos be held on entry under calm mode, not only their figures hidden? The code shows the photos (18.21(g)). If the founder wants them held, that is a product change; this part records what the build does.
9. Nutrition targets: should an open eating-disorder flag also withhold the fast-loss goal ("Lose weight (fast)")? Calm mode withholds it; an open flag does not. This is an ED-safety question (CLAUDE.md section 2). The step expects what the code does.
10. Live workout summary: calm mode and an open flag keep the 4-week comparison line and withhold only the first-time line, the milestone, the share offer and the mesocycle-week line. Past sessions withhold the whole comparison. Should the live summary also withhold the comparison under calm mode? The step expects what the code does.
