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
