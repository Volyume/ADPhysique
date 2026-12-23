# Volyume UX review (started 2026-12-23)

Founder goal, 2026-12-23: every part of the existing experience reviewed in the running app and improved until it
is the best in its class, with the evidence here. No new features, no new screens, no redesign.

Status of this file: LIVE. Sections fill as each cluster lands. A row is only marked "changed" when the commit is
on main and the change was looked at in a frame.

## 1. How it was reviewed, and what "seen working" means here

**No emulator could run in the session that did this work.** The cloud machine has no Android SDK, no Xcode, no
hardware virtualisation and no attached computer (checked 2026-12-23). The founder's ruling the same day: "run what
you can and we can transfer to PC later and an emulator can be run".

So three kinds of evidence are used, and each row below says which one it rests on:

| Kind | What it is | What it can and cannot show |
|---|---|---|
| **Frame** | The render harness (`scripts/paper-render`) mounts the real screen with the real code against a seeded account and photographs it in Chromium, in dark, light and largest text, in nine states: full, empty, loading, error, offline, calm, open flag, paused, first week. 109 registered screens. | Shows layout, hierarchy, wording, truncation, what each state draws. Cannot show gestures, haptics, the keyboard, transitions, speed, safe areas or a screen reader. |
| **Code** | The mechanism read to its end (writer, readers, how a reader learns of a write) by a read-only audit, each finding checked by the lead before a ruling. | Shows what the app does. Cannot show how it feels. |
| **Test** | A test that fails before the change and passes after it, in the suite GitHub runs. | Proves the behaviour, not the feel. |

Nothing in this file was run on a phone. Section 6 lists what needs one.

The map this review works from was built from the code, not from memory or older documents:
109 screen components, 9 areas, 12 journeys, the shared component for each job, and 37 deliberate decisions that a
reviewer could mistake for flaws. It disagrees with `CURRENT-APP-MAP.md` in several places (tab set, counts, door
names); that older file is stale and is not used here.

## 2. Areas, and the app that does each job best today

Every name and claim below comes from research already in this repository (file and date given), not from memory.
Where the repository has no research, that is said. "Closed" means the gap is recorded as built; gaps that would
need a new feature are outside this review ("no new features") and are listed in section 5 as the founder's call.
The collected source table, with line references for every row, is kept beside this review's working files and its
content is summarised here.

| Area | Best today (per the research) | What it does better than Volyume | Where Volyume stands |
|---|---|---|---|
| First run and onboarding | Hevy for time to first value (`docs/hevy-teardown-2026-06-29`, 2026-06-29; no single winner established) | A first workout before anything else; one question per screen; sign in first, profile after | Product made free and first launch rebuilt (D137, D145). The founder ruled the questions stay where they add value. This review: the first log needs a typed weight before the first tick (by design: no history to suggest from), and now the box is focused when the tick is refused. No onboarding research since the rebuild |
| Today | Whoop and Hevy, one hero above everything (`docs/design-usability-audit-2026-07-09/coverage-06`, 2026-07-09) | One thing to do, nothing stacked over it; a seven-day glance; iOS widgets | One door per screen and "only what needs you today" (D191, D231). This review: a failed read no longer offers "Choose your plan" to someone who has one. iOS widgets are parked (feature, founder's call) |
| Session logger | No single winner; Hevy and Strong lead the market, Boostcamp is the design model (`docs/audit/workout-logger-audit-2026-10-06`, 2026-10-06/07) | On 2026-10-06: whole session on one sheet, last time's numbers on every row, a number pad built for lifting, history one tap away, editing a finished session | All recorded as built (D220 and addenda, SessionEdit). Volyume is ahead on myo-reps, warm-up ramps, supersets, offline, resume after a kill. Open and feature-sized: watch logging. This review: Next-key chains, select-on-focus, and refusals marked at the field |
| Plans and plan building | Boostcamp for library and discovery (`docs/community-product-audit-2026-09-07/07-competitors.md`, 2026-09-07) | A very large browsable library with named coaches; a plan as a shareable object; Hevy's web preview of a routine | Volyume is ahead on deterministic progression and live volume balance. Sharing a plan is a feature (founder's call). This review: delete and archive use Undo in place of a confirm, failed loads say so, long names wrap |
| Food logging | MacroFactor (`docs/audit/food-levelup-2026-10-16/02-COMPETITOR-RESEARCH.md`, 2026-10-16) | Recents and time-of-day picks one tap from the add screen, multi-add, copy that keeps times | Built under D230 (R1 to R21). Volyume is ahead on free barcode, no adverts, offline. Database size is exempted by the founder. This review: quick add names the meal, failed reads no longer claim "no recent foods" |
| Nutrition targets, training and rest days | MacroFactor for feedback on targets; Cronometer for nutrient bars; no ranking for training days (D252, 2026-12-23) | A plain reason whenever a number changes; macros by weekday | One stored daily target with this week's training days named by the person (D252). Volyume is ahead on calorie floors and safety, which no rival matches. This review: a failed read no longer draws first-time setup |
| Weigh-in and weight trend | Happy Scale, with MacroFactor closest (web research for this review, 2026-12-23, from each app's own pages and reviews, not hands-on; several details could not be verified) | A smoothed trend as the headline with the raw readings faint behind it; a weekly rate; plain words that one high reading is not a setback; smoothing that tolerates missed days; a goal-date forecast | Volyume already leads with the trend weight, shows week against week and the usual daily swing, tolerates gaps, and takes stone and pounds (D214). A goal-date forecast is a feature, and one that sits against the safety system, so it is not proposed. This review: stone-and-pounds entry moves on by itself, Undo on delete, one failure message in place of three, and Progress no longer prints a signed rate for a reading Body metrics calls steady |
| Progress | No overall winner; Fitbod for the recovery map, Whoop, Oura, Garmin and Apple for readiness in words, Hevy for muscle statistics (`docs/audit/progress-recovery-consistency-audit-2026-10-01`, 2026-10-01) | A number with a plain word, your own baseline, a learning state, weekly not daily streaks; PR points on the lift chart | Adopted in D208, D210, D214; PR markers landed. This review: failed reads no longer show "0 sessions" or "no records" |
| Coaching and the weekly check-in | Carbon for a short check-in, JuggernautAI for readiness questions, MacroFactor for steady adjustment (`docs/ultimate-audit-2026-06-13`, 2026-06; stale) | About three questions; branching on the answers | Volyume fills in training, food and weigh-in answers itself and decides deterministically; ahead on that. The research predates many changes. This review: answers survive leaving the check-in half way |
| Community and sharing | Hevy closest, Strava the benchmark for clubs (`docs/audit/community-level-up-2026-10-08/02-competitors.md`, 2026-10-08) | One-tap reactions, small private groups with chat, plan sharing with a web preview, comment edit, reply and mention | Respect, groups, group chat and challenges exist (D248, D251, D254). Comment edit, reply and mention need a database change, which this review may not make: founder's call. This review: one offline message and one retry control across every Community screen |
| Settings, data and account | No overall winner; MyFitnessPal, Cronometer and Hevy cited for a list-only root and help (`coverage-06`, 2026-07-09) | Display changes without a restart; measurement import and export; first day of week | Root is a list, app lock and in-app help exist. Theme change still needs a restart (section 5). Measurement import and export are features |
| Exercise guidance | Hevy, Strong and Fitbod for media; 10 of 12 loggers ship a moving demonstration (workout-logger audit, 2026-10-06) | A moving demonstration on every exercise; a muscle diagram | Videos for plan exercises with optional narration (D246, D248, D253); coverage is partial. Muscle diagram per exercise is a feature |

Limits the research states about itself: no timed hands-on test against any rival, Android evidence thin, rival
Community screens never seen, MyFitnessPal and Cronometer evidence leans on store reviews.

## 3. Findings and changes

### 3.1 Cluster 1: when something does not load (D255)

Evidence: Frame (every screen rendered with its reads failing) and Code.

| Angle | Found | Where | Ruling |
|---|---|---|---|
| Trust | Three screens stay on the loading placeholder for ever when the read fails or the item is gone | Plan, Workout, Write a post | Show the failure, or "not on this phone any more" |
| Trust | An empty-account sentence drawn on a failed read ("No records yet", "0 sessions", "No weigh-ins logged yet", "Set your targets first") | Progress, All sessions, Personal records, exercise history, Avoided movements, Today, Nutrition, Add food, Your week, Coaching history, Coach | A failed read never draws the empty sentence |
| Words | "Retry" on 8 controls against "Try again" on 43; "Couldn't", "Could not", "did not load" for one thing | listed in D255 | "Try again"; "Could not load ..." |
| Words | "Check your connection" for a read from the phone's own database | Progress, Year of lifts, Train, Training blocks, Nutrition | Say what is safe instead |
| Consistency | Five layouts for one job (plain line and outlined button; card and filled button; strip; three errors for one failure) | Lifts, Post, Exercise, Volume, Weekly check-in, Body metrics | The shared `EmptyState`, compact outlined "Try again" |
| Consistency | A duplicated door and controls with nothing to act on | All sessions with no sessions | One "Log a past session" door; search and filter return with the first session |
| Consistency | A pill-shaped button (pills are banned) | Consistency with no plan | Standard outlined action |
| Finding your way | A page that says "Activate one" and offers no way to | Training blocks with no block | The existing "Choose plan" action |

Status: changed. Every row above is fixed and seen in a frame of the failing state, with these notes: "Write a
post" was not a defect (its profile read cannot fail, it falls back); the Challenge screens never said "You are
offline" because their client reported offline under another name, now fixed; under a failure the Coaching decision
no longer offers "Close" and the Gym challenge no longer offers "Not now", because Back in the header already does
that job. Community's offline and failed-load block is now one sentence and one control on every Community screen.

### 3.2 Cluster 2: entering and correcting things (audit of every field, form, save and prompt)

Evidence: Code (57 rows, each ruled by the lead) and Test. Status: changed, in two lanes.

| Angle | Changed | Where |
|---|---|---|
| Entering data | Number boxes select their contents on focus; the keyboard's Next moves weight to reps to the next set; values are clamped to what the save accepts | Saved-workout builder, session edit, the logger |
| Entering data | Stone moves on to pounds by itself; an unreadable date or an out-of-range value is marked at the box that is wrong, as it is typed | Weigh-in, lift target, sleep hours, recipe, plan name, folder name, quick add |
| Correcting mistakes | Delete uses Undo (8 seconds) in place of an "Are you sure?" for things that can be brought back | Saved workout, plan folder, inactive plan archive, weigh-in, lift target. Ending a running block still asks |
| Trust | Leaving a form with typed changes asks first; a note saves when you tap away | Food plate, custom food, Community profile, add a gym, session note, photo note |
| Feedback | A message no longer hides behind the keyboard; "Save as meal" stays open until the meal is written; saves that failed say so | Shared message strip, saved meals, profile, lift target |
| Feedback | Ticking a set with no weight opens that set's weight box when the prompt is dismissed | The logger |
| Words | "Saved workout" and "workout" in place of "routine"; the logged record is a "session"; a lift "target" not "goal"; "Save changes" when editing; one exercise is "1 Exercise" | Train, summary, structure sheet, exercise page |
| Clarity | Long plan and food names wrap to two lines in place of cutting off | Train, saved meals, recipes |
| Feel | The sheet does not slide when reduce motion is on | Session sheets |
| Trust | Comment and message drafts survive leaving the thread (memory only) | Community |

Checked and found sound, so left alone: decimal commas are accepted wherever a weight or gram is typed; the logger,
sign-in and new-password fields have the right keyboard, autofill and Return behaviour; one-tap food logging, the
plate, quick add, copy yesterday, Today's weigh-in, check-in submit and message send all guard against a double tap
and answer visibly; permissions are asked at the point of use and once.

### 3.3 Cluster 3: joined-up, speed, trust and finding your way (audit that follows each fact from writer to reader)

Evidence: Code (28 rows, each ruled by the lead), Test and the journey walk. Status: changed, except the one row marked.

| Angle | Found | Where | Ruling |
|---|---|---|---|
| Joined-up, Trust | The Nutrition tab stays on yesterday after midnight, and "Log food" writes to yesterday | `DiaryScreen.js` sets the day once at mount | Move to the new today on focus or return to the foreground, unless the person chose the day |
| Joined-up, Trust | The meal builder keeps the plan from before a coaching change, and a swap then saves the old plan over the adjusted one | `MealPlanScreen.js` loads once | Reload quietly on focus |
| Finding your way | Links on the workout summary go to another tab and Back does not return to the summary | `WorkoutSummaryScreen.js` | Back returns to the summary |
| Finding your way | Doors from Today and Nutrition into Coach or Progress come back to the wrong tab | Today, Nutrition, Trends | Return to where the person came from |
| Finding your way | A link opened from cold has no tab root under it | `RootNavigator.js` linking config | Each stack names its root |
| Finding your way | Today's Community row can reopen an old thread | `TodayRedesign.js` | Open Community itself |
| Trust | A half-done weekly check-in is lost if the app is killed | store, memory only | Kept in the phone's secure store (health answers, so not plain storage) |
| Trust | A failed height save looks saved | `SettingsProfileScreen.js` | Say so |
| Joined-up | Height opens in feet and inches every visit whatever the person uses | `SettingsProfileScreen.js` | Open on the person's unit |
| Joined-up | The coach report prints body weight in kg whatever the unit | `lib/coachReport.js` | The person's unit |
| Joined-up | Meals per day asked twice with separate storage | Nutrition targets, Meal builder | NOT changed: a pinned test and the screen's own words ("This is separate from your diary's meal count") show the separation is deliberate |
| Joined-up | The coaching review does not refresh after a session started from it | `CoachReviewScreen.js` | Reload on focus |
| Speed | Lifts and Trends show their loading placeholder on every return | `LiftProgressScreen.js`, `FoodInsightsScreen.js` | Placeholder on first load only |
| Speed | Today reads the whole workout history three or four times per load | `HomeScreen.js` | One read shared within a load |

Checked and found sound, so left alone: today's eaten and remaining calories (Today and the Diary share one
calculation and both refresh); targets, today's weigh-in and finished, edited or deleted sessions refresh on every
screen traced; every ticked set is written at the tick and a session survives the app being killed; the half-typed
set is drafted; sign-out refuses with unsynced changes and asks; the five tabs pop to root and scroll to top on a
second tap; the Android back button closes a sheet before it leaves a screen.

Not changed, and why:
- Train, Today and Progress read every set ever logged on each visit. This grows with use, but narrowing the read
  changes what several figures are computed from, and without a phone there is no measurement to say it is worth
  that risk. On the phone list: time these three tabs on an account with a year of history.
- Personal records runs a query per exercise. Same reasoning; the visible flash is fixed, the query shape is not.
- Seeding the Community display name from the first name in Settings: left alone on purpose. One is private, the
  other is public, and filling a public field with a real name the person gave privately is not a favour.

### 3.4 Found by walking the journeys

| Angle | Found | Changed |
|---|---|---|
| Joined-up, Clarity | For the same weigh-ins, Progress printed a signed rate ("about -0.05 kg a week") while Body metrics said "Holding steady". Cause: Progress never applied the one steady rule | Progress and the weekly Body row now say "Holding steady over the last 2 weeks" for a steady reading; up and down keep the rounded rate the founder confirmed on 15 December. Seen in the Progress frame. The two screens still round the figure differently when it is not steady (section 5) |
| Words | "1 Exercises", "1 Sets" on the workout summary | Singular at one |
| Effort | A new lifter's first tick is refused because no weight is typed (by design: nothing to suggest from) and the box had to be found | Dismissing the prompt opens that weight box |
| Finding your way | Back from Photos, the coaching decision, an exercise page, dietary needs, reminders and privacy did not return to the tab they were opened from, though the opener asked for it | All six honour it now |
| Consistency | A pill-shaped "Browse plans" on the empty block card | The shared outlined action |

### 3.5 Everyday frames (full account), dark, light and largest text

Evidence: Frame. The 109 full-account frames read as one product: one header pattern, one card surface, one
primary button per screen, section headings and rows aligned. At the largest text size the headings, rows and
figures wrap instead of cutting off on the screens reviewed so far. Detailed per-area notes follow as each area is
walked.

## 4. Journeys

Six core journeys are now walked end to end by the render harness
(`PAPER_RENDER_JOURNEYS=1 bash scripts/paper-render/run.sh`, about a minute). Each step presses the real control
the person would press, follows the app's own navigation call with the params it passed, writes a frame, and
asserts what is and is not on screen; a step that writes data reads the row back. Last run: 37 steps, 116
assertions, all passing. This is the nearest thing to using the app that this session allows: typing goes through
the field's change handler, so keyboards, gestures, animation and timing are not covered (section 6).

| Journey | Steps (taps to done) | What was asserted | Found on the way |
|---|---|---|---|
| First log (new account) | Today, Start workout, "Start without answering", logger, type a weight, tick (5) | The set row is written and the row shows ticked | The first tick is refused until a weight is typed: by design, there is no history to suggest from, and the card says so. Changed: the refusal now puts the cursor in the weight box |
| A session | Today, Start workout, tick three sets, next exercise, Finish, "Finish for today", summary, Done (9) | Summary's set count equals the sets ticked; the completed session row exists; Today then offers the next workout | "1 Exercises" on the summary. Changed to the singular |
| A weigh-in | Today's weight row, type, save, then Progress and Body metrics (5) | The row is saved; Today shows the new weight and the week's weigh-in count rises; Progress and Body metrics show one trend weight | Progress and Body metrics worded the two-week change differently for the same data. Changed (section 3.4) |
| A check-in | Coach, check-in, answers, submit, decision, Apply (6) | A decision is shown; Apply changes next week's planned sets and the decision row records it | With unremarkable answers the decision is "Nothing to change" and offers no Apply, which is right |
| A meal plan | Nutrition, Meal builder, Build today, Add this day, confirm, Diary, mark one eaten, Today (7) | Planned food does not count until marked eaten; remaining calories on the Diary and on Today fall by exactly that meal | None |
| A Community post | Community, Write a post, a note, Post, post page, back to feed (5) | The post page shows the text; the feed shows it | Server writes are stood in for: the assertion is on what the app sent |

The other journeys in the map (plan change, swap an exercise, import, photos, share card, settings changes,
account deletion, sign-in) were read in code and in single-screen frames; they are not walked by the harness.

## 5. Decisions left for the founder

Recorded, not asked mid-work. None blocks anything.

1. **Two "trend weight" figures.** The weekly check-in shows a trend worked out from the last 7 days of weigh-ins;
   Progress and Body metrics show one worked out from 90 days. On the same morning the two can differ, more so while
   weight is moving. The check-in's figure is the one the coaching decision uses, so changing either the sum or which
   one is shown is a coaching-engine and product decision, not a tidy-up. Options: (a) leave both and label the
   check-in's "this week's trend"; (b) show the Progress figure on the check-in and keep the engine's input as it
   is; (c) change the engine's window (not recommended without a review of every decision it feeds).
2. **Body weight on Nutrition targets is typed in kg only**, while the line above it prints stones or pounds. A code
   comment records this as your decision (D94). Flagged because a stone or pound user has to convert by hand.
3. **Changing theme needs an app restart** (five taps and a reload). Most apps switch at once. Doing that means every
   screen reading its colours live, which is a large change across the app, not a fix.
4. **A label can only be scanned after a barcode misses.** There is no direct "scan a label" door. Adding one would
   be a second door to the same job, which you have ruled against elsewhere, so it is left.
5. **Sessions this week is worked out by two different sums** (one counts every finished session, one counts only
   the plan's). No case was found where a person sees them disagree; recorded in case one turns up on a phone.

6. **One rounding for the weekly weight change.** Progress rounds it to what a scale can show ("about 0.9 lb a
   week", your ruling of 15 December); Body metrics prints two decimals ("about 0.88 lb a week") so the figure shown
   is exactly the one judged steady or not. Both are deliberate and they now agree on direction, but not on the last
   digit. Options: (a) leave it; (b) Body metrics adopts the Progress rounding; (c) Progress adopts two decimals.
7. **Half-done check-in answers are now kept in the phone's secure store** (the same encrypted place as the
   database key) so closing the app does not lose them. They were memory-only before, by my own earlier ruling. They
   are deleted on submit, on sign-out, and when the week or the account changes. On an iPhone, secure-store items can
   outlive an uninstall, so a stale draft could sit there until the next install opens the check-in. If you would
   rather keep them memory-only, it is a one-commit revert (D256).
8. **Features the research says rivals have, which this review may not add:** watch logging, iPhone widgets, sharing
   a plan with a web preview, a muscle diagram per exercise, measurement import and export, comment edit, reply and
   mention (needs a database change). Listed so the record is complete, not as recommendations.
9. **Research gaps.** No timed, hands-on comparison against any rival exists, and the weigh-in comparison rests on
   the rivals' own pages. A session on a computer with both apps installed would settle more than further reading.

## 6. What needs a real phone or an emulator

- Every gesture: swipe between exercises, swipe to delete, long-press menus, pull to refresh.
- The keyboard: which keyboard opens, Next and Return, whether a field or a toast is hidden behind it.
- Haptics, transitions, reduce-motion behaviour.
- Speed: launch, scrolling, search as you type.
- Safe areas, notches, the Android back button, small and large screens.
- TalkBack and VoiceOver reading order.
- Notifications, permissions sheets, the share sheet, the camera.

From the changes in this pass (each is correct in code and tests, none has been felt):
- Undo windows (8 seconds): saved workout, folder, plan archive, weigh-in, lift target; and that killing the app
  inside the window leaves the item in place.
- The keyboard rising when the "Weight needed" prompt is dismissed, on both platforms.
- The message strip sitting just above the keyboard, on both platforms (if Android resizes the window for the
  keyboard it could sit too high).
- Stone moving on to pounds; Next through the sets; select-on-focus.
- Back returning to the tab it came from: Photos, coaching decision, exercise page, dietary needs, reminders,
  privacy, the workout summary's links.
- The Nutrition tab moving to the new day after midnight; the meal builder and coaching review reloading on return.
- A half-done check-in surviving a closed app, and being gone after sign-out.
- Leaving a form with typed changes: the confirm, on swipe-back as well as the button.
- Timing of Train, Today and Progress on an account with a year of history.
