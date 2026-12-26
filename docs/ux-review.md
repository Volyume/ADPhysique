# Volyume UX review (started 2026-12-23)

Founder goal, 2026-12-23: every part of the existing experience reviewed in the running app and improved until it
is the best in its class, with the evidence here. No new features, no new screens, no redesign.

Status of this file: every section is filled. A row marked "changed" is on main; each says what its evidence is
(section 1), and section 7 says, per area and angle, what could not be judged without a phone.

**Brought up to date on 25 December 2026** (commit `c923a04af`). After 23 December the founder also approved new
features and safety additions, so the "no new features" line above describes the first passes only. New since the last
update: the benchmark for each area (section 2), the thirteenth pass (3.20), the comparison with other apps (3.21) and
items 51 to 58 in section 5. Where an older line is out of date it now says so.

## 1. How it was reviewed, and what "seen working" means here

**No emulator could run in the session that did this work.** The cloud machine has no Android SDK, no Xcode, no
hardware virtualisation and no attached computer (checked 2026-12-23). The founder's ruling the same day: "run what
you can and we can transfer to PC later and an emulator can be run".

So four kinds of evidence are used, and each row below says which one it rests on:

| Kind | What it is | What it can and cannot show |
|---|---|---|
| **Frame** | The render harness (`scripts/paper-render`) mounts the real screen with the real code against a seeded account and photographs it in Chromium, in dark, light and largest text, in nine states: full, empty, loading, error, offline, calm, open flag, paused, first week. 109 registered screens. | Shows layout, hierarchy, wording, truncation, what each state draws. Cannot show gestures, haptics, the keyboard, transitions, speed, safe areas or a screen reader. |
| **Code** | The mechanism read to its end (writer, readers, how a reader learns of a write) by a read-only audit, each finding checked by the lead before a ruling. | Shows what the app does. Cannot show how it feels. |
| **Test** | A test that fails before the change and passes after it, in the suite GitHub runs. | Proves the behaviour, not the feel. |
| **Journey** | A core flow walked end to end in the harness by pressing the real controls and following the app's own navigation, with assertions at each step (section 4). | Shows that the flow completes and the figures agree across screens. Cannot show how it feels. |

Sections 2 to 3.7 and section 4 were written without a phone. Section 6 lists what needs one.

**A fifth kind was added on 2026-12-23 on the founder's PC: Emulator.** Two Android emulators (Pixel 7 shape,
Android 15; AVDs VolyumeCheck and VolyumeCheck2), a local debug build of 4.5.0 (nothing uploaded), running against
a local copy of the backend built from the repo's own SQL, with test accounts made in the session and no
production data. The app was used as a new person would use it: sign-up by email, consent, both first-run paths,
then daily use. "Seen" in section 3.8 means seen there, on the screen, and where it says so, read back from the
app's own storage or the local database. It shows the keyboard, Android Back, layout as a phone lays it out, and
what survives a restart. It cannot show an iPhone, haptics, real network speed or a slow phone; largest text was
left out on the founder's word ("Nobody is going to use font that big, don't focus on this.").

The map this review works from was built from the code, not from memory or older documents:
109 screen components, 9 areas, 12 journeys, the shared component for each job, and 37 deliberate decisions that a
reviewer could mistake for flaws. It disagrees with `CURRENT-APP-MAP.md` in several places (tab set, counts, door
names); that older file is stale and is not used here.

## 2. Benchmark for each area

Which app does each job best, what it does better, what Volyume does after 25 December, and what gap is left. Each row
says how we know:

- **Used**: the rival was used by hand on an Android emulator on 24 December 2026, with taps counted.
- **Desk**: read from the rival's own help pages, store listings, reviews or videos. Weaker.

"Now" means what is on main. Much of the newest work has not been seen on a device (3.20 and 3.21), and nothing has
been seen on an iPhone.

| Area | Best today, and how we know | What it does better than Volyume | What Volyume does now | Gap that remains |
|---|---|---|---|---|
| First run | Liftosaur and FitNotes (used). Liftosaur also for coming from another app | A first useful screen in 3 to 7 taps with no account and nothing typed | Account and consent first (a locked rule). 22 taps and 5 typed fields on the coaching path. Skip in the header on the injuries step. The reminder request shows what will be sent. Import of another app's history with preview and undo | Still 22 taps. Fewer means cutting questions (section 5 item 52). Import is level |
| Today | Whoop and Hevy (desk, July 2026) | One thing to do; a seven-day glance; iPhone widgets | One door per screen and only what needs you today. A failed read no longer offers "Choose your plan" | iPhone widgets wait for a build |
| Starting a workout | FitNotes (used); Strong for a blank workout (desk) | An empty workout with bench press added in 3 taps | A planned workout opens ready, with the first set one tap away. A blank one with bench press is 4 taps. "Short on time" gives a shorter version of today's workout. An added lift arrives with last time's sets. The clock starts at the first set | A tap or two behind on a blank workout. The "How are you feeling?" step can add a tap |
| Logging a set | Alpha Progression (used); Boostcamp for showing where you are | Next set ready in about 0.1 seconds; correcting a set in 4 taps | The live row is outlined. A record shows while you type. Where plates cannot make a weight, one tap takes the nearest. Last time fills both boxes in one tap | Correcting takes 5 taps. The second quick tick has not been timed since it was changed (about 0.5 s before). No logging from the notification |
| Rest timer | StrengthLog in the app, Strong on the lock screen (used) | Strong logs the set and shows the next one without opening the app | Starts by itself, shows on other screens and sheets, survives a restart, counts past zero, and the small bar now counts the time over. Level inside the app | The lock screen and notification work waits for a build |
| Choosing and swapping exercises | StrengthLog (used); Liftosaur and Gravl for adding (desk) | A second exercise in 2 taps | Swap in 3 taps with logged sets kept. Suggestions refill and include recent lifts. The preview can add or swap. Search forgives a typing slip, lifts you use come first and show how often you have done them | A second exercise takes 4 taps: the exercise list is its one home, by the founder's ruling of 19 December. Ahead on keeping sets and on typing slips |
| Exercise help | Caliber (used) | The video already plays above the sets | One tap to the Guide, a video for every library exercise, muscles shown, never a black box | Video above the sets was declined (3.21) |
| Finishing and summary | FitNotes and Strong (used) | Nothing to finish; Strong asks about new weights and plan shape separately | Finish then Done on a clean workout. Updating the saved workout is one tap. Who will see a shared workout is said. A blank workout names itself. Weights carry over whatever you choose | A tap or two more than the quickest. Ahead on what the summary tells you |
| Plans and programmes | Boostcamp (used) for ready plans; Alpha Progression for building one | Time, days and every week on one page; a builder with a tab for each day and a body figure | Time per workout and every week on a library plan. Plans that do not fit say why. Exercise pictures in place. Set counts and minutes while building | No day tabs, undo or copy-a-week in the builder. Body figures declined. Ahead on progression and weekly balance |
| Coach and weekly check-in | Carbon (desk) for the check-in; Oura for a disrupted week | A short check-in; "I am ill" or "I am away" in 3 taps, with a chosen end | Fills in most answers itself and explains each decision. Extra questions say what they change. Old and new figures show together. An accepted calorie cut can be undone. Past calls say how they turned out. "This week is different" on Train | A diet break has no end date (item 53). Ahead on explaining and on safety |
| Progress and body metrics | MacroFactor for weighing in, Happy Scale for "am I on track" (desk) | A goal date forecast; weigh-ins arriving from a smart scale; a chart for each measurement | A plan verdict in words on Progress and Body metrics. An "All" weight chart, in stones for a stone reader. Last value and date beside each measurement. Lift progress shows a set to aim for | Forecast not proposed (safety). Smart scales wait with health data. No chart for each measurement. Ahead on strength across lifts and on photo privacy |
| Nutrition diary | MacroFactor; Nutracheck for UK food; Cronometer for nutrients (desk; food apps were not measured by hand) | Far more UK products and restaurant dishes; a clear answer on low nutrients; move a food to another day; notices a half-logged day and asks | Free barcode, offline, copy yesterday, Undo. A part day (under 60% of target and under three meals) is left out of the coach's average. Tracker food has its own block. A failed search says so | Product coverage (26,427 UK packaged foods when counted on 24 December), restaurant dishes, nutrient reference amounts, moving to another day, asking about half-logged days. Nutrition was put behind training |
| Community | Hevy (used, the feed only) | Photos on posts; copy a workout you see; edit and reply to comments; finding people you know | Posts now lead with a face, show pictured exercises with their sets, and at most three figures. Adults may add one profile photo. Set counts and photos are not live yet (item 51). Calm, in time order, no weights shared | No photo on a post, no copying, no comment edit, reply or mention, no contact finding |
| Sharing | Hevy (used) for sending to an AI app; Liftosaur and StrengthLog for sharing a workout (desk) | A routine link with a web preview | Cards, stickers, a Muscles card, "Send to AI" in one tap with the coach's reasons, and "Share this week" with a text for a human coach | No web link for a routine. Ahead on what is sent to an AI |
| Settings | MacroFactor (desk) | Settings visible from the first screen; theme changes at once | A plain list with search, separate body and gym units, "Hide numbers" | The way in is the bottom of the Coach tab. Theme change still needs a restart |
| Sync and new phone | StrongLifts and Things (desk) | Short and clear about the one thing that goes wrong | Sign in in about 3 taps, no setup again, your plan arrives first, and history-dependent actions wait for the history | Arrival time not re-timed (1.5 to 4 minutes before the change). The new phone does not name what cannot come back. A failed restore does not say what is missing |
| Notifications | Headspace for reminders (desk, weak); Strong in a workout (used) | Strong's notification names the next weight and reps and logs the set | Nothing is sent unasked. Reminders stand down when the job is done, with quiet hours and a daily cap | Level or better on reminders. In a workout, the gap is the lock screen work |

Limits of this benchmark: the training logger comparison was done by hand, but on an emulator with the on-screen
keyboard not shown, so what hides behind a keyboard was not compared. Food apps, check-in coaches, weight apps,
settings, new phone and reminders rest on desk research. Strong, Fitbod and Gravl could be only partly measured or
not at all on some jobs.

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
figures wrap instead of cutting off on the screens reviewed so far. One frame misleads: the full-account food search shows "Your recent foods will
appear here" because the harness account does not seed the recents table the app writes when food is logged
through the screen. The app is right; the fixture is thin.

### 3.6 The remaining areas: first run, sharing and photos, import and sync, settings, Community read screens

Two further read-only audits covered every screen the first three had not read line by line (59 rows). Evidence:
Code for every row, Test where a test pins it, Frame where the changed state can be drawn.

| Area | Angle | Found | Changed |
|---|---|---|---|
| Sync and backup | Trust | "Sync now" could answer "Everything is backed up and safe." while the row beside it said changes had failed, or when the check itself failed | It says safe only after a good check with nothing waiting and nothing failed; otherwise it says how many changes are waiting or could not be saved, or that it could not check |
| Sync and backup | Feedback | Back up, Restore, Export and Clear history showed nothing while they ran and could be tapped twice | Each shows what it is doing and the four are held while one runs |
| Help | Trust, Words | The help page said a backup leaves photo files out and told people to save photos one by one; the backup now carries photos and videos. It also named Settings rows and a tab by names that are not on screen | The answer matches the Backup row; rows and tabs are named as they are drawn |
| Sign-in methods | Feedback | A failed read showed every method as "Tap to add." | "Could not load your sign-in methods" with one Try again |
| Reminders | Interruptions | Switching on the training reminder before the phone had ever asked for permission said to enable notifications in device settings | It asks at that moment; if refused, the message offers Open Settings |
| Photos, share card | Interruptions | A camera refusal that can no longer be asked again was a message with no way forward | The message offers Open Settings |
| Sign in | Entering, Feedback | An empty email or password was a passing message; "Send again" did nothing for 30 seconds while looking ready | The gap is marked at the field; "Send again" is held and says when it can be used |
| Goal setup | Trust, Words | A changed phase, protein target or show date was dropped on Back; one message asked for a typed date format though the date is picked | Asks before leaving; "Choose the show date again." |
| Import | Words, Finding your way | "Import 1 sessions"; a done card headed "Welcome to Volyume" for a long-standing member; a promise to edit details "in Exercise Library", which is not a place in the app | Singular at one; "Import complete"; the promise is removed |
| Tracker sync, Community | Feedback, Words | Failed reads without the sentence saying what is safe; "Retry now"; four titles not in the "Could not load <thing>" form; a failed group chat with no way to try again | One safe sentence across Community ("Your training is unaffected."); "Try again" everywhere; the chat has its action |
| Account | Words | "Couldn't" in the sign-out, delete and withdraw dialogs | "Could not" |
| Profile, training settings | Feedback | A failed save of biological sex or session length was silent | The same "That was not saved." the other fields use |
| Progress photos | Trust | After "Front saved", cancelling the picker or closing the camera at the back pose deleted the whole set without a word | It asks first: "Discard this set?", with "Keep going" as the default |
| Progress photos | Feedback | Analysing and saving a photo showed nothing; messages raised over the photo viewer and the before-and-after sheet were drawn underneath them; a failed note or date save was only logged and the typed note lost; "Set reference" gave no answer | A working indicator that also blocks a second tap; messages are drawn inside those two; a failed save says so and keeps the editor open; "Set as your reference photo." |
| Onboarding | Entering | With "No reminders" chosen, Continue still demanded a reminder time | The time is neither shown nor required (the check-in day still is); a morning reminder already on is switched off, under the same safety verdict as the offer |
| Onboarding | Finding your way | Android Back on the plan-fit answer went to a different step from the header's Back; after setting up an injury the only ways on were "Yes, set that up" and "Skip for now" | Both Backs close the answer; "Continue" once something is recorded |
| Setup complete | Trust, Feedback | "Coach reminders set" rested on the phone's permission alone and was read once; a failed "Create my first week of meals" said nothing | It needs permission and the saved choice, and is re-read on return; "Could not create your week. Try again." |
| Injuries and limitations | Feedback | Two failed reads with no way to try again, one of them drawn as "Nothing matches that"; six saves that failed silently; "Choose per exercise" opened a card off screen | "Could not load ..." with Try again; "That did not save."; the page scrolls to the card |
| Community hub, appeal | Feedback, Trust | A failed read drew "Train with others" to someone who has groups, and "Nothing on your Community account is restricted" before any status was read; the hub's offline state had lost its Try again (found in its frame); a failed next page ended the list for good | Failed and offline states with Try again; the restriction line only after a real answer; scrolling to the end tries the page again |
| Food history import | Feedback | The sheet could be swiped away mid-write and the result never shown | The result is shown as a message if the sheet has gone |
| Photos, camera, setup | Consistency | Four pill shapes: the clip camera's controls, "Recommended", the pose tag, the goal and phase labels | Camera controls take the button's rounding (dark fill kept); the other three are plain text. A drag handle that could not be dragged is removed |

Left as it is, with the reason: the appearance restart prompt stays on the phone's own dialog (a test
pins that screen to it; the restart itself is founder decision 3); the camera refusal in the clip recorder stays one calm
message (recorded decision); the meal builder's meals-per-day stays separate from the Diary's.

### 3.7 Loading frames (every read held pending), and the open-flag frames

Evidence: Frame, all 79 screens whose loading state differs from their loaded one, and the 25 whose open-flag state
differs; Test for the four claims.

| Angle | Found | Changed |
|---|---|---|
| Feedback, Trust | Four screens stated something as fact before their read had answered: the Coach tab "No weekly review yet", Community privacy "You are not in Community yet", Moderation "Nothing waiting", Your data "Not saved online yet". Manage records did the same for "Nothing has been reset yet" | Each draws the placeholder (or "Checking...") until the read answers; a test holds each read pending and asserts the sentence is absent |
| Consistency | Seven screens showed the word "Loading" where the rest of the app shows the grey placeholder | The shared placeholder, with the spoken "Loading" kept for screen readers |
| Trust | On Manage records, "Reset records" could be confirmed before the saved resets were read, which would have written over the others | Reset and Undo wait for the read |
| Safety | The open-flag frames were looked at, not changed: weight figures, photos, boards and weigh-in reminders are withheld as the safety system intends | None, by rule |

Left as they are: five screens that draw nothing under the header for the instant a local read takes (Body
metrics, Year of lifts, Conversation, Group chat, Start choice); a placeholder that flashes for a few milliseconds
would be worse. Worth a look on a slow phone.

### 3.8 Emulator pass on the founder's PC (2026-12-23)

Evidence kind: Emulator (section 1). Rulings: D257 (founder) and D258 (lead). Phone steps: checklist 135 to 141.

**Changed, and seen working**

| Angle | Found | Changed | How it was seen working |
|---|---|---|---|
| Platform, Entering data | Sign-up sheet on Android: the keyboard covered the password box and "Create account", and after Back the sheet stayed high. Cause: the app draws edge to edge, so the window no longer shrinks for the keyboard | The shared sheet rises above the keyboard and comes back down | Email, password and "Create account" above the keyboard; Back drops the sheet to where it opened. The weigh-in sheet on Today does the same with Save in view |
| First impressions, Effort, Interruptions | The health-data consent screen: Continue stayed grey until a tick box at the very bottom of a long page was found and ticked. The founder called it a point of contention | D257: no tick box. The agreement sentence and one button, "Agree and continue", sit in a fixed footer | On screen without scrolling; one tap goes on; the local database holds exactly one consent record for each account; the button's spoken label carries the sentence |
| Platform, Entering data, Real use | Coaching setup on Android: with the keyboard open the age, height and weight boxes and Continue were behind it, and scrolling could not bring them out. Same for the Community username and name boxes and "Join Community". Cause: every typed-in screen used a view that does nothing on Android now the window does not shrink | One shared view, `KeyboardAvoid`; coaching setup's six steps use it. iPhone is left exactly as it was | Age box in view above the number pad with Continue reachable; the keyboard's Next key moves name to age and age is in view; keyboard closed leaves no gap; body fat box; Community username, name and "Join Community" all above the keyboard |
| Clarity | Nutrition, "Any allergies or foods you avoid?": the words were squeezed into a column about 70 dp wide, thirteen lines tall, with the two buttons beside them. Cause: the card relied on a percentage width inside a wrapping row, which a phone does not wrap (the web frames do, which is how it passed) | The card is a real column: words first, buttons under them | The card went from 783 px tall to 327 px, title and line full width, "Set dietary needs" and "No, none" under them |
| Trust, Joined-up | After choosing "Just track food and weight", closing and reopening the app wiped that choice on the phone: the saved profile was replaced by rebuilt defaults and the app showed the coached layout to someone with no coaching set up. Cause: at start-up the account read could finish before the phone's own saved profile was loaded, and then wrote defaults over it | The account read looks on the phone first and never replaces a saved profile | A new account that chose "Finish later": six force-stops and restarts in a row, the saved profile read back from the app's storage unchanged each time, Coach still offering "Set up coaching" |
| Feedback | Thirteen buttons were greyed with nothing saying why (weight strip, save as meal, edit saved meal, new routine, before and after share, report, plan a session, new challenge, group invite, calorie bank, typed-line review, saved meal detail) | Each gives its reason through the shared greyed-button line | Tests only. Not yet looked at one by one on the emulator |
| Effort | Nutrition targets asked for the "I consent to storing this data" tick again on every recalculation, though the tick was stored with the saved targets | The stored tick is shown, so it is asked once | Test only (fails before, passes after). Not yet seen on the emulator |

**Looked at and left alone (it already works well)**

- Tracking-only first run is two taps from consent to Today.
- Weigh-in: typing 12 in stone moves to pounds by itself (checklist step 121, pass); Save closes the sheet and Today shows the weight and "1 of 7" at once.
- Log food from Today: search is focused with the keyboard up, the meal is preselected, results arrive as you type from the bundled library with no signal needed, "+" adds to a tray and "Log 1" returns to Today with the calories counted and an Undo.
- Coaching setup keeps every answer when left with "Finish later" and reopens on the step that was reached.

**Found, not changed yet (open at this landing)**

| Angle | Found | Why it is still open |
|---|---|---|
| Speed, Clarity | Food search for "chicken" lists chicken slices, a branded item, chasseur, fricassee and satay before any plain chicken breast. MacroFactor and Cronometer put the staple first | Needs a measured query set (chicken, rice, egg, oats, banana, milk, bread, mince, salmon, potato) before the ordering is touched; existing tests pin the search |
| Feedback | A food row tapped with "+" still shows "+"; only the tray at the bottom answers | To be judged with the next walk |
| Entering data | The email box accepts an address with no dot in the domain ("name@examplecom") | Small; to fix with a test |
| Platform | Android Back on the consent screen and on "How do you want to start?" leaves the app | To check against the Android convention for a first screen before changing |
| Words | Setup step 1 says "Used for calorie floors and nutrition targets." three times and uses "calorie floors" unexplained; the "Sets:" line under each title reads oddly; "About 2 minutes, 6 short steps" becomes "of 7" once age is entered, and two screens both say "7 of 7"; "Check your email" gives the same instruction three times | Copy pass to do in one go |
| Effort | Plan fit: one tap on a suggested option builds the plan at once, with no way back inside setup | To look at with the plan-fit rulings before changing |
| Feedback | Training focus: with no style chosen, Continue puts the red error below the cards, off screen | To fix (scroll to the error) |
| Finding your way | Training week: Android Back with the experience list open leaves the step instead of closing the list; clearing the equipment error shifts the rows under the finger | To fix |
| Entering data | Going back to step 1 opens the keyboard over a name that is already filled in | To fix |
| Clarity | Reminders step: the "Sat" and "10 am" chips are cut off at the right edge | Left alone: both rows scroll sideways and the cut chip is the hint that they do |
| Clarity | Community step: the "Available." line under the username sits just under the keyboard's edge while typing | To fix with the remaining keyboard work |
| Platform | Twelve other typed-in screens still use the old view on Android (listed with reasons in `src/__tests__/keyboardAvoid.guard.test.js`) | Each moves only after it has been seen on the emulator |
| Clarity | Today after setup: the check-in reads "In 11 days" after choosing Sunday on a Wednesday | May be deliberate (first full week); to check against the check-in rules, which are not to be changed |

### 3.9 Second emulator pass: daily use, every prompt, spacing (2026-12-23, evening)

Evidence kind: Emulator (section 1). Two Pixel 7 emulators, Android 15, local debug build against a local test
backend, new accounts and a lived-in account. Each row was reproduced on the device before the change and seen on
the device after it unless the last column says otherwise. Rulings: D260 (founder) and D261 (lead). Phone steps:
checklist 142 to 169. iPhone was not seen for any row.

**Changed, and seen working**

| Angle | Found | Changed | How it was seen working |
|---|---|---|---|
| Effort, Real use, Platform | The keyboard stayed up. The logger's 5 second close was switched off whenever a typed number was not logged (a 20 Dec change), and no other screen had it. The founder saw it stay up on his iPhone and in exercise swap and add | D260: one clock for the whole app (`lib/keyboardIdle`), run by the house input and by fields inside sheets; the logger's hold is withdrawn. A box of several lines is left alone | Logger weight box with a number typed, exercise search, food search, Today weigh-in, Settings search: each closed at 5 to 6 s and kept what was typed. Ten seconds of typing kept it up. A notes box stayed up 17 s |
| Interruptions, Effort | "How are you feeling today?" asked twice on one sheet: three rows of chips, then three answers. The founder: "It seems duplicated and a waste of questions" | The three answers are the question. Soreness, sleep and energy open from a card under them, drawn as the answers are. With the rows open the answers go compact so the sheet fits | Screenshot looked at by the lead: title, sentence, three answers, the optional card, Start without answering; nothing cut. Rows open above the answers |
| Interruptions | A second workout on the same day asked the question again | Asked once a day; today's answer is carried into a later start (kept on the phone, no schema change) | Second start went straight in |
| Interruptions | A feedback pop-up covered the first workout summary | It opens once, after the summary is left | Summary seen clear; pop-up after leaving |
| Interruptions, Real use | The exact-alarm permission was asked after the first logged set, mid-workout | Asked at the start, before the first set; "Not now" is final | Seen at start; not seen again after Not now |
| Interruptions | Straight after the first food was logged, a reminder card and a water hint both appeared | The reminder waits for the next visit to Nutrition; the water hint stays back while it is due | After a log: neither. After leaving and returning: the reminder |
| Feedback | The feedback sheet closed itself after 12 s with its box in focus | It never closes itself while its box has focus or holds text | Focused: stayed open. With text and no focus: tested, not seen |
| Trust, Platform | Android Back in a running workout opened "Discard workout?" with a red main button | Back closes what is open, then leaves the logger with the workout running in the bar. Discard is only where it is asked for | Seen with nothing logged and with one set logged |
| Trust | After the app was swiped away and reopened mid-workout, the rest timer in the Today bar stood still | The bar ticks the rest itself (wall clock, so two tickers cannot run it fast) | Counting down after reopen |
| Finding your way, Platform | Android Back on a tab's first screen retraced every earlier tab visit | Back goes to Today, then leaves the app; Community still returns to the tab it was opened from | Progress, Back: Today. Back: launcher. Community from Coach: Coach |
| Clarity, Joined-up | After a workout was finished, Today and Train offered the next one as if nothing had been done | Today says "Done today" with the workout's name and offers the next as secondary; Train has no filled Start button that day | Seen on Today and Train, and with the week complete |
| Words | "Workout" and "session" both used for the same thing | Text a person reads says "workout". The coaching engine's messages, locked notification wording and privacy text are unchanged | Seen on Today, Train, Progress, Settings |
| Consistency, Effort | The finish confirm offered "Go back" and "Keep going" | One way back, which goes to the first exercise not done | One button seen; landed on the first exercise not done |
| Feedback, Clarity | Locked "Recaps" and "Year of lifts" rows had a chevron and answered a tap with a toast | Drawn inert until they open something; the line under each says what it waits for | Seen: no chevron, no press |
| Consistency, Clarity | Body weight written two ways ("12st 8.5lb", "12 st 9.5 lb") | One formatter | Stone seen matching on Today and Progress; the check-in in stone was not seen |
| Feedback | Leaving an untouched weekly check-in warned of unsaved changes (a restored draft counted as a change) | Only a change from how the visit opened asks | Seen: no warning untouched |
| Clarity, Joined-up | Progress said the trend appears after 7 weigh-ins while Body metrics already drew one; Coach used a third wording | One sentence: what waits is the direction | Seen on Progress and Coach |
| Feedback | Progress photos said "No photos yet" with a photo saved | "Photos saved" until a full set can be compared | Seen with one photo |
| Platform, Entering data | Settings > Profile: the Age box sat behind the number pad. The logger's Log set bar, the food tray and six forms sat behind the keyboard on Android | The shared settings page, the logger, food search and the six forms use `KeyboardAvoid` | Each box and bar seen above the keyboard |
| Entering data | In the logger, Next closed the keyboard and "Weight needed" then OK sometimes gave none | Focus is retried on Android until the keyboard is up | 3 of 3 each |
| Speed, Clarity | Food search for one word led with branded products ("chicken" gave ready meals) | One-word searches lead with the plain food | chicken, potato, rice, egg, banana, bread |
| Interruptions, Platform | "Remind me to train" said notifications were disabled without ever asking Android | It always asks; a real refusal shows Open Settings | Android prompt seen; after refusal, the alert |
| Clarity | "1 exercises" | Plural helper | Seen on Train |
| First impressions | Welcome: opening the account sheet blanked the screen for a moment and the V restarted when it closed | The sign-in link is hidden in place, never unmounted, so the stage is not re-measured | Recording: V same size and place behind the sheet, pauses, carries on after |
| Consistency (spacing) | Body metrics history: the "Week of ..." line sat against the panel under it (found by the founder) | Room under the line | Seen |

**First-run steps seen on a new account (no change needed):** a bad email is refused with a plain message; consent
is one button; setup shows "Step 1 of 7" before and after the age is typed; the keyboard does not cover the filled
name; Back closes an open list; an error shows above the cards (checklist 142 to 146).

**Checklist 118 to 134 on the emulator.** Passed: 120, 121, 123, 128, 129. Passed in part: 118 (local pages show
content offline; "Try again" was never reached), 119 (saved workout, weigh-in and lift target Undo seen; folder and
plan archive not run), 125, 127. Could not be checked on that account or on an emulator: 122, 124, 126, 130. Not
run: 131, 133, 134. 132 is out of scope (largest text, founder ruling).

**Looked at and left alone (deliberate)**

| What | Why it stays |
|---|---|
| "Finish for today?" and "Start plan again?" confirms, camera permission | Each guards something that cannot be undone or that the phone requires |
| Delete food or workout: Undo, no confirm | Already the better pattern |
| Discard a workout: confirm, no Undo | The confirm is the guard; the workout is gone by design |
| "Log the remaining sets?" at finish | Founder's list |
| "Discard these foods?" on leaving Add food with a pick | Protects a multi-pick |
| Nutrition trends, range chips above the first card | Checked from the screenshot by the lead: spaced as the other sections are |

**Found, not changed (recorded in section 5)**

- The Goal lock page says "You picked a goal that involves an aggressive cut" whatever the goal. Safety-system wording.
- After today's workout is deleted, Train still marks the routine "Completed, ended early". The delete leaves the
  ended-early resolution row and the progression engine keeps honouring it. Coaching engine state.
- With stone chosen the weight chart draws in kilos. There is no existing conversion for the chart.
- Coach setup asks name, sex, age, height again for an account that chose the quick start and already has a plan.
- Signing out on the local test backend timed out on sync; "Sign out anyway" then wiped local data. Looks specific
  to the local backend's address (an invalid secure-store key is built from `localhost:54321`); not proved.
- One restart on the first emulator opened "How do you want to start?" with a running workout gone. Thirteen later
  restarts and three swipe-away kills kept everything and opened on Today. Not reproduced, not explained.

### 3.10 Third emulator pass: Community joined, weekly check-in, kills, chip rows (2026-12-23, night)

Android emulator, local test backend, a test account joined to Community as @sam. iPhone not seen.

| Found | Changed | How it was seen |
|---|---|---|
| The comment box on a post and the group chat box sat wholly behind the keyboard | Both screens use the shared `KeyboardAvoid`; the guard list of exceptions shrank from 4 to 3 | Typed in both on the emulator with the box above the keyboard |
| Disabled chips and buttons looked enabled: `PressableCard` wrote its press opacity over the caller's dimmed style | The press opacity now starts from the caller's own opacity | Seen on Community Join and the training profile; Stepper and outline buttons dim by the same code, not seen |
| Group, Post and Members headings were indented twice | One indent, from the page | Seen |
| After joining, the Hub kept showing the join card | The Hub re-reads quietly on focus | Tests only |
| A screen reader heard "Share share" | One word | Tests only |
| Check-in scale cells: the number sat on the bottom edge under its word | Cells keep air above and below both | Seen |
| Chip rows after the Lifts fix (about a dozen screens, 2 to 7 chips) | Nothing: chips equal within a pixel, 48dp tall, none clipped | Seen on each |
| Force-stop mid-workout: from the logger, with the Leave sheet open, and minimised on Today | Nothing: both sets and both timers correct, relaunch lands on Today with the bar | Seen three times |
| Check-in leave warnings, keyboard, stone format | Nothing | Seen |
| After submitting the check-in, "Got it" warned "Leave this check-in?", saved the draft again and reopened on step 4 | A submitted check-in counts as clean: no warning, no draft saved | Found on the emulator; the fix is tests only (the new test fails without it) |
| Next kept the last step's scroll position | Every step opens at its top | Tests only |
| The quick card's hint asked for energy already rated | The hint names only what is missing | Tests only |
| The direct message box sat behind the keyboard | Shared `KeyboardAvoid`, told about the status bar on Android | Seen with a second local account |
| Write a post: Post sat behind the keyboard until it was closed | Shared `KeyboardAvoid` round the form | Seen: with the keyboard open, scrolling brings Post into view above it; closing leaves no gap |
| After a comment, the "Posted to Community" toast covered the comment box | The toast sits above the box | Seen |
| Avatar badges covered the glyph on list rows and profiles | A shown avatar draws no badge; on the picker and the editable mark the badge hangs off the rim | Seen. Reverses a pinned `size >= 40` rule (section 5 item 33) |
| Edit profile: Bio hidden by the keyboard | Shared `KeyboardAvoid` | Seen |
| Community privacy said "sessions" and "1 followers" | "workouts", and a singular | Tests only |
| Search, Privacy (otherwise), another person's profile | Nothing | Seen |

Looked into and left alone: after a first check-in Coach still says "No weekly review yet" because the coaching
engine holds a review until two weeks of data (engine, not touched); the check-in's "Not yet today" beside Today's
80 kg is most likely the sign-up weight, which the check-in ignores on purpose (D153), not confirmed.

Community screens walked with the joined account: Hub, Feed, People, Groups, a group and its chat, Boards, a post
and its comments, Write a post, own profile, another person's profile, Edit profile, Privacy, Search, Join, training
profile, New group, messages. Not opened with a joined account (covered only by the earlier render pass, 3.6):
Activity, Appeal, Moderation, Add gym, Dimension, Rules, Followers, Connections, Find people, group members.
(Superseded by 3.11: all of these were then walked except Moderation, which is moderator-only.)

For sections 6.1 and 7.1: this pass moves Community's entering-data, feedback and platform (keyboard) cells to seen
on the Android emulator. iPhone gains keyboard padding on Write a post and Edit profile for the first time and has
not been seen: it is the first iPhone check (checklist 170).

### 3.11 Fourth emulator pass: the rest of Community, and checklist steps 118 to 131 and 133 (2026-12-23, late)

Android emulator, debug build, local backend, test accounts. iPhone, a real phone and screen readers were not available on this PC.

**Community, joined account, every remaining screen walked:** Notifications (Activity), Followers, Connections, Find people, People list, Group members, Rules, Add gym, Dimension (gym and area pages), Appeal. Moderation is moderator-only and was not reachable. This replaces the "not walked" list in 3.10. Offline: Hub People, Groups, a profile, Activity and Messages each say they are offline with Try again and recover when the signal returns; the Feed keeps its cached posts under "You are offline". A cold start shows placeholders and never a false empty state.

| Found | Changed | Seen |
| --- | --- | --- |
| Notifications drew an empty card under waiting follow requests | The empty card is gone when requests are waiting | Emulator |
| Group members showed "Remove" on your own row, and rows did nothing | No Remove on your own row; a row opens that profile | Emulator |
| Add gym and the report sheet left the box behind the keyboard | Both use the shared keyboard wrapper | Emulator |
| A failed "email us" on Rules said nothing | It says so in a toast | Tests |

**Checklist steps:**

| Step | Result |
| --- | --- |
| 118 offline | Pass for the local pages (Plans, a saved workout, Sessions, Records, Progress, Nutrition targets, Coach): content shown, no stuck placeholder. These pages read the phone's own store, so the error and Try again state could not be reached there; it was seen on the Community pages (above). |
| 119 delete and Undo | Saved workout and weigh-in pass. A lift target was deleted at once with Undo re-creating it; now it waits for the Undo window like the others (fixed, seen). Folder could not be checked: nothing in the app creates one now (section 5 item 35). Archive from a plan's page: the Undo message showed but the plan stayed in "Your plans" until the screen was left; fixed, and seen on the emulator (leaves at once, Undo returns it in place, stays gone after the window). Undo passes. |
| 120, 121, 123, 128, 129 | Passed in the earlier passes. |
| 122 check-in kept across a kill | Pass, and "Got it" now leaves with no warning and no step 4 on reopening (seen). |
| 124 message above the keyboard | The toast sat half behind the Android keyboard: fixed (the navigation bar height was missing), seen. |
| 125 Back returns where you came from | Dietary needs opened from another tab went Back to Today: fixed in the tab history trim, seen. Summary to exercise passes. Photos, decision and reminders not checked. |
| 126 midnight | Did not move to the new day at 00:00 with the screen on. Fixed: the diary and Today now notice the new day while open (a chosen past day stays where it is). Seen on both, clock run from 23 to 24 December. |
| 127 Your data | Back up twice gives one backup; Export passes. Sync now offline said "Everything is backed up and safe": fixed, now "Could not sync. It retries automatically." (seen offline and online). It then took about 160 seconds to answer with no signal: fixed, it answers at once (seen). A tap while a round is already running now says "Already syncing. This will finish on its own." (tests only). The "Backing up..." label was too brief to see. |
| 130 fresh install | Pass, including Back on the plan-fit step. |
| 131 calm mode (app switch only) | Check-in answers kept across a force-stop, no praise or pressure wording, "Got it" leaves with no warning; calm mode survives sign-out and sign-in; scan prompt, photos row and weight trend hidden, so the photos half (129) cannot be reached in calm mode, which is the intent. The open-flag half was run later on a throwaway local account through the app's own Wellbeing check, observing only: section 5 item 42. |
| 132 largest text | Skipped by the founder ruling. |
| 133 feel and speed | Cold start 9.2 to 9.5 s on a debug build on an emulator (not a release figure); search about 2 s. Haptics and scrolling feel need a phone. |
| 134 straight after a cold start | Coach, Settings then Your data and Community privacy opened straight after a force-stop and start: real content each time, no false empty claim seen (a flash shorter than a screenshot cannot be ruled out). Not run on a slow phone. |

After the tab history change (step 125) the shell was walked again: Back from Train, Progress and Coach goes to Today and the next Back leaves the app; tapping a tab you are deep in pops to its home; eight quick tab switches, no blank screen. A removed lift target stays gone after the window closes and comes back on Undo.

Also fixed and seen: the Coach block kept a "Loading" label for TalkBack after it had answered. Sign-out misbehaves against a local backend whose address carries a port. That is the test rig only: the live address is unaffected, and the wipe code is pinned byte-for-byte by a guard test, so it was left exactly as it was.

Last small faults from the walk, fixed and seen: a blank workout showed a rest time of 1:30 whatever the rest length was set to (it now shows the real length); its Add exercise button sat off-centre; a toast could sit over the "Return to workout" bar (seen clear with the sync toast, not with Undo).

### 3.12 Fifth emulator pass: screen reader, reduced motion, contrast, and the found-not-fixed list (2026-12-24)

Android emulator with TalkBack switched on and its speech read from the log, so "heard" below means the words TalkBack actually said. VoiceOver and an iPhone were not available.

| Found | Changed | Evidence |
| --- | --- | --- |
| Every sheet stopped a screen reader on "Bottom Sheet, slider" and "handle, slider" before its content | Neither is a control; both are hidden from the reader | Heard |
| Prompt cards and switch rows said their words twice | Grouped once | Heard |
| Deleting a food said nothing, so Undo was unknown | Undo and error toasts are announced | Heard |
| Workout summary figures were read again as "disabled edit box"; rating anchors repeated | Hidden duplicates | Heard |
| A filled text box lost its name ("30, edit box") | The name is given in the hint ("Set 2 weight, in kilograms") | Heard on weight and food amount; reps and other forms not heard |
| Diary summary read twice | Once | Heard |
| Community: post and connection rows read twice; dimmed buttons and a blank avatar had no name; Respect did not say its count | Fixed | Heard |
| "First lift logged" announced with its opening twice | Once | Tests only |
| **Food sheet: "Add to Meal" sat below the screen on a short sheet, with no way to scroll to it** (a sheet with a pinned footer was sized without it; a long one could not be scrolled by touch) | The footer is part of the sheet's height, drawn over the foot of the scroll area, and stays above the keyboard | Seen on add, edit and curated-meal sheets |
| With the phone's animations off a sheet never reported opening, so it did not close (Finish workout left "Leave workout" on top) | Reduced motion is a zero-length animation the sheet still reports; the phone's own setting is followed as well as the app's | Seen |
| Switches were 27 dp targets | The whole row flips the switch | Seen |
| Back link from dietary needs said "Coach" when opened from the diary | It names the tab you came from | Seen |
| Today's weigh-in tile ("4 of 7") read like a requirement beside the 7 a trend needs and the 3 a first review needs | The tile says "Days weighed"; the other numbers each already say what they count towards and are different things, so they stay | Seen |
| Body metrics said the weigh-in shortfall twice | Once | Seen |
| Dropdown placeholder used the disabled-text token (2.6 to 4.0 to 1) | The muted-text token other placeholders use | Seen |
| Check-in intro said "keep your targets the same" twice | Once (screen copy, not engine output) | Tests only |
| Coach after a first check-in with too little data still said the first review "follows your first check-in" | "Your coach needs a bit more data before your first one." The engine's rule and calm-mode copy are unchanged | Seen |
| Blank workout header sat at the screen edges | Page side padding | Seen |
| Messages said "Connect with someone" to a person with a connection | A true line for that case | Seen and heard |

Passed with TalkBack and left alone: Today, Train, Progress, Coach, Settings root, the finish dialog, food search, the weigh-in sheet, the logger's names and states, the rest timer, Appearance, the diary, Community tabs, feed, comment box, profile, group chat and avatar picker.

**Contrast, Graphite (the default), text on background / surface / surface2 / surface3:** primary text 13.9 / 12.2 / 10.6 / 9.2; muted text and placeholders 7.3 / 6.4 / 5.6 / 4.8; accent 8.5 / 7.5 / 6.5 / 5.6. All pass 4.5 to 1. Disabled text is 4.0 down to 2.6, which the standard allows for disabled controls. Light theme (not the default): muted text at least 4.7; the accent is 1.5 to 2.0 on light surfaces, too faint for an icon (section 5 item 41).

**Reduced motion (phone animations off):** tabs, the logger, the rest timer and sheets all draw and close.

Step 125, the remaining halves: Today has no link to Photos and the diary offered no reminders card on the test accounts, so those two routes in the step do not exist as written; dietary needs from the diary and an exercise from the summary both return correctly.

Not reproduced, so not changed: the keyboard covering Password on sign-in, and the Coach tab ignoring taps after a cold start (each tried several times on the second emulator).

**Sheets, after the shared sheet changed:** fifteen sheets were opened, scrolled and closed by drag, backdrop and Back, five of them again with the phone's animations off and three with the app's Reduce motion on. All passed except one, which was a separate fault already in the app: the workout "More" sheet would not scroll, so the rows under "Workout note" could not be reached (a plain list inside a sheet lost every drag to the sheet). Fixed for every sheet built that way (More, Exercises with drag-reorder, Today's Workout options, shopping list, set type, swap meal and food, repeat day, plate); the first four were seen scrolling to their last row, and drag-reorder still works. A sheet now also puts the keyboard away when it closes.

**Last screen-reader sweep (heard):** weekly check-in (a disabled button's reason read once, muscles as tick boxes), Progress (the bodyweight chart is one stop that says its headline; recovery rows and the sets card say their figures), Train (plan day rows and exercise prescriptions), History and the summary (a set row says exercise, weight and reps), sign-in (an empty-field error is now announced), Appearance, and Welcome with animations off. Left: a sheet's title is read twice; swap picker rows do not say the muscle (pinned by a test); Plan library not heard; focus moves after sheets mostly untested.

### 3.13 Sixth pass, 24 December 2026: bug hunts, coach, logger, sharing, videos

Evidence is what each commit records. iOS build 19 (version 4.7.1, commit `5423e237d`) was submitted to TestFlight
during the day (GitHub Actions run 51537047915). The rows marked "build 19" are in it; the rows marked "main" landed
afterwards and need a new build. Nothing below was seen on an iPhone. "Tests only" means exactly that: not seen on a
device. Phone steps: checklist 198 to 232.

**Three bug hunts (workouts, data, food and weight; build 19)**

| Found | Changed | Evidence |
| --- | --- | --- |
| A set saved while moving exercise could be filed under the wrong one; Finish dropped an open edit; Undo of a shortened workout lost later work; double taps wrote duplicates | Filed by slot; Finish saves the open edit; later work is kept; no duplicates | Tests only (logger paths were being walked on the emulator at the landing, no result recorded) |
| Plan edits lost start weights and notes, and a day added while editing; the remaining-sets dialog did not convert kilograms | Kept; converted to the gym unit | Tests only |
| Clear workout history left the cloud copy; a pull re-inserted rows queued for delete; a queued weigh-in could overwrite a later correction; a restore could land the plan before its sessions; a malformed link threw; Community lists stopped after a failed page | Each fixed; upgraded phones also take the five retagged exercises' muscle tags | Tests only |
| A food weighed raw was remembered as the same grams cooked, so a one-tap repeat logged about a third too many calories; 0,125 was read as 125; a weigh-in saved within eight seconds of deleting that day's old one was removed; a recipe preview ignored 2,5 servings; stone users saw an unrounded kilogram figure; saving an unchanged pounds weigh-in rounded it; a failed diary Undo said nothing | Each fixed | Tests only |

**The bug hunts' leftovers (main)**

| Found | Changed | Evidence |
| --- | --- | --- |
| Restored sessions did not survive sign-out; failed pulls read as synced; pulls stopped at 1,000 rows; deletes did not cross phones; the progression week did not sync; deleting a record did not bring back the earlier one; the chosen next workout did not hold on Today | All seven fixed. The progression week uses migration 211 (`mesocycles.progression_anchor_week`, one nullable column, applied 24 December) | Tests only |

**Exercise videos (build 19)**

| Found | Changed | Evidence |
| --- | --- | --- |
| Seventeen videos were replaced under the same paths, so a phone holding the old file kept it | Each counts as one revision and is fetched again. All 923 library exercises match a manifest entry | Tests only |
| 74 of the 923 carried the founder's own review note and were hidden | Founder ruling 24 December: a review note no longer hides a video. This reverses the "shows no flagged entry" clause of D246 | Tests only; the list is in `exercise-video-review-2026-12-24.md` |

**Smaller fixes (build 19)**

| Found | Changed | Evidence |
| --- | --- | --- |
| The meal builder's Raw and Cooked switch ran off the right edge | It fits | Emulator (checklist 196) |
| Android Back left the logger's step bar over the navigation bar; the leave-out sheet could not scroll | Both fixed | Step bar: not re-seen after the fix (checklist 197) |

**Engine review fixes and the safety gaps (main)**

A review of the coaching engine (`engine-review-2026-12-24.md`) proved 22 bugs; 21 are fixed. The safety changes were
made on the founder's go ("Yes, fix the safety system gaps too") and each only makes the system more protective.

| Found | Changed | Evidence |
| --- | --- | --- |
| A sore-muscle tick silenced the eating-disorder check for a week; no easing after more than 45 days off; recovery weeks counted as failures; the plateau count ran past the last progress; macros did not add up to the calorie target; assisted machines progressed the wrong way; loads did not match real dumbbells and kettlebells; different screens gave different weigh-in counts | All fixed, with fat held at its floor, assisted wording of their own and one count (3) everywhere | Tests only |
| Three early exits skipped the rapid-loss and detector checks; the rapid-loss increase was cut at low targets; one implausible weigh-in could open or close the hold; fast loss on maintenance or recomp got no response; no age or low-weight gate; joint pain did not hold the load; future-dated weigh-ins counted | The checks run on every path; the increase applies in full; a lone implausible weigh-in does neither; maintenance and recomp get the cut's response; no deficit under 18 or under BMI 18.5; the load is held; future dates are ignored | Tests only |
| A proposed lean-mass floor change | Built, measured and removed: it took ordinary deficits away and the gap it claimed did not exist | Simulation and tests |

**Best-coach rules and wording, D265 to D283 (main)**

| Found | Changed | Evidence |
| --- | --- | --- |
| Calories moved on one noisy week; early cut weeks read as too fast; maintenance and recomp were never adjusted; tiny calorie changes were proposed; a weekday pattern, an illness or a changed week still cut calories; a plan bigger than the weeks actually trained; long breaks eased too little | Judged on three weeks; early cut weeks settle; maintenance and recomp move in 100 kcal steps; a change is at least 50 kcal in steps of 25; a reduction is held once for those three; the plan is offered at the frequency trained; longer breaks ease more | Tests and a simulation of 200 fixed seeds: correct plans changed on noise 7 to 1; still slow at week 14, 54 to 10. Not seen on a device |
| Lines carried no figures, no next review, and a confidence label | Every line carries the person's figures and the next review; the label gives way to what the review is based on. All new lines are in `coach-copy-2026-12-24.md` and are withheld wherever figures are withheld | Tests only |

**Logger, Guide, data and speed (main)**

| Found | Changed | Evidence |
| --- | --- | --- |
| The swap sheet's last row on a fixed-list plan added at the end instead of swapping | Swaps in place | Tests only |
| Warm-ups were hard to find | A "Smart warm-up" card with a ramp fitted to the lift and real loads | Tests only |
| The exercise name, actions and headings scrolled away from the sets | They stay put while the sets scroll | Tests only |
| Finish with an open edit could call the set unlogged | The edit is saved and never called unlogged; assisted machines speak of assistance | Tests only |
| The Guide's first-time outline and its video | The outline depends only on the Guide having been opened; the Guide shows the logger's set count, drops the eased-after-a-break card, and the video starts by itself unless Volyume's own reduced motion is on (D284) | Tests only |
| Clear workout history left ended-early marks and removed a workout in progress; a deleted workout left its mark; the chosen next workout was lost on relaunch | Marks go with their workouts, a running workout is kept, the choice survives a relaunch | Tests only |
| A sync round sent every routine row; a plan-folder pull started another sync; the curated meal sheet read a meal after closing | Only changed rows are sent; neither happens | Sync time seen on the emulator: 111 s to about 24 s. The rest tests only |

**Workout sharing (main)**

| Found | Changed | Evidence |
| --- | --- | --- |
| Cards had no wordmark or chosen headline figure, tall formats wasted their height, no muscles or all-records card, stickers came one way, Share and Save scrolled away, choices were forgotten | Graphite cards with the wordmark and a chosen figure; tall formats use their height; a Muscles card and an All PRs card; stickers in light text, dark text or on a panel, transparent; Share and Save stay at the foot beside a small preview; last choices remembered, never weight progress. Calm mode or an open flag shows nothing withheld | Emulator: dark, light, kg and lb |

### 3.14 Seventh pass, 24 December 2026 (evening): logger gaps, the coach after a break, switching, safety holds

Everything here is built in the working tree and lands together; it needs a new build. "Seen" means an agent saw it on
an Android emulator and the lead looked at the screenshots. "Tests only" means exactly that: not seen on a device.
Nothing was seen on an iPhone. Phone steps: checklist 233 onwards.

**Training logger.** Benchmarks, measured hands-on on 24 December 2026: FitNotes starts an empty workout and reaches
bench press in 3 taps with nothing typed; Alpha Progression logs a first set in 5 taps; a repeat set is 1 tap at best;
Boostcamp deletes a set in one swipe with Undo and reopens a killed workout with no taps; StrengthLog swaps an exercise
in 3 taps and keeps logged sets; Hevy and FitNotes show an exercise's history chart in 1 tap, free. Strong (measured
the same evening) is slower than those on most jobs and loses logged sets on a swap, but is the best at completing a
set from the notification without opening the app, one key running the whole session on its number pad, "Update values
only" when a plan changes, lifts you use first in search, best per rep count, and "Perform again" on a past workout.
Where Volyume stands after this pass: level or ahead on swap keeping sets, reopen after a kill, the record shown at the
moment and one-sided logging; behind on tick speed (standard 0.2 s) and on logging from the notification (planned with
the lock-screen work).

| Found | Changed | Evidence |
| --- | --- | --- |
| An unlikely number in a set (600 where 60 was meant) | It is outlined and asked about once before it is logged | Seen |
| Marking a personal best | "PB, was 15 kg" for five seconds, then a small PB mark in the Last column | Seen |
| Filling in last time's figures | One tap fills both boxes of the current row | Seen |
| The rest timer after zero, and in the sheets over the workout | It counts up after zero and stays visible in the exercise picker, the swap sheet and the Guide | Seen |
| Getting back into a workout after the app was killed | Reopening returns to the workout with no taps, the rest still counting | Seen |
| Swap suggestions for today only inside a plan | 8 for bench press and dumbbell row, was 5 | Seen |
| Exercise stills and history | The still stays inside the Guide button; stills show in the picker, swap sheet, routine rows and the saved-workout builder; the About sheet shows last time and best | Seen |
| Logging one-sided lifts | They log per side from the start with no question; the menu switch turns it off and the remembered choice wins. 228 exercises are marked one-sided (was 172). Founder ruling; reverses "suggest, user confirms" | Seen (Dumbbell Row, Kettlebell Suitcase Carry, custom exercise switch) |
| Choosing several exercises at once | Tick boxes and "Add N exercises" | Seen (mid-workout, blank workout, saved workout) |
| Switching theme with a rest sound loaded crashed to a blank screen | No crash | Seen |
| One touch could log two sets: after the first set of a new lift the table moved and put the next row's box under the finger | A repeat touch on the same spot within a second is ignored; a deliberate tick on the next row still logs | Seen (doubles at 0.1 to 0.8 s log one set) |
| "Log remaining" saved other numbers than its dialog stated (it said 11 and saved 11, 12, 12) | It saves exactly the numbers stated | Seen |
| A row could sit under "Add set" after a cold reopen | It no longer does | Seen (10 reopens) |
| Timed one-sided exercises opened at 0:08 | 0:20 for Suitcase Carry and Side Plank, 0:30 for a custom one | Seen |
| A workout of several sets could be recorded as about a minute | "Check workout length" asks once, with the likely time filled in | Seen |
| Tick speed, against a 0.2 s standard | Median of 20 ticks (worst): the row shows done in 173 ms (276); the next set accepts a touch in 173 ms (276; was 661, worst 929), because an early touch is now held and applied, and discarded if the numbers changed. Saving plus the full redraw still takes about 0.66 s (worst 1.04 s), so a second quick tick shows done after about 0.5 s. The standard is met for accepting the next touch and NOT yet met for showing a second quick tick | Measured in the app's own code on the test build with the PC busy |
| The guide video card vanished when sound was pressed | A failed player is replaced muted with the still underneath and "The video could not load. Tap to try again." | Android only; the iPhone trigger was not reproduced |
| The current set's tick box | It takes the amber accent (founder ruling) | Seen in the previous pass; already on main |
| A crash on Back from "Keep these changes?" | Fixed from the trace: Android was creating and destroying the app-wide sheet wrapper on every sheet open and close; it is now kept. The same pattern exists on Welcome, onboarding and the two scanner screens and was not changed | Never reproduced (72 closes on the old build, 72 on the fixed one, six real Backs); on the combined build three sheets in the logger and seven outside it closed by Back, swipe or button with no crash |
| A workout shorter than a minute | Time reads "Under 1 min" | Seen in history and on the summary ("Under 1 min", "6 min", and "9 min" after answering the length question with 9); share card tests only |
| Edit plan rows | Each exercise row shows its still | Seen |
| "Keep these changes?" with 14 changes | The sheet is readable | Seen |
| Four more "1 set" plurals | Read "1 set" | No sight of them is recorded |

Not done: "Short on time" from Train (shortening exists only inside a running workout); a custom exercise's per-side
setting is lost on a cloud pull (it needs a cloud column). *25 December: both now done: "Short on time" is offered
when a planned workout is started (3.20), and your own per-side choice survives a pull (3.21).*

**Coach.** No rival measured explains each weight; the bar here was a good human coach. What a coach did better than
the engine: a returning lifter is stepped back up instead of jumping. The engine now does that.

| Found | Changed | Evidence |
| --- | --- | --- |
| After a break, the eased first session back was thrown away as an off day, so the next ask jumped past the old weight (100 kg, a month off, 85, then 102.5) | The first session more than 14 days after the previous one always counts; each step up after that is half the gap to the old weight, at most 10% of it, at least one normal step, on a weight the bar can make, never past the old weight until it has been matched (100 kg, 30 days: 85, 92.5, 95, 97.5, 100). A step up needs what any step up needs: an effort rating that supports it, or two sessions running at the top of the range with no rating. New line "Stepping back up after your break" | Seen in the real logger (32 days away: 85 kg on every set; four days later, the session rated, 92.5 kg on every set). Also tests: old against new over 80,000 ordinary-day cases, no differences, checked twice by an independent reviewer; 1,327 engine tests pass (the condition for an unrated session changed on 25 December: section 3.15) |
| A readiness or "ease back in" cut was applied more than once (100 kg gave 90, 81, 81) | Applied once per session, on every set (90, 90, 90) | Seen in the real logger (a below-par answer: 95 kg on every set, and it stayed there as sets were logged) |
| An eased weight could be one the bar or stack cannot make | Always one it can make, never under the existing 80% floor; pounds carried exactly; back-off sets rounded; the reason names the weight ("eased this to 35 kg") | Seen in the real logger; pounds and back-off sets tests only |
| Asking another assistant about a workout | "Ask for feedback" on the workout summary, under Share workout: the exact text that will leave (the workout, what it was for, the coach's reason for each lift, a request for honest feedback), an "Include body weight" switch (off; absent when weight is withheld), a first-time notice that the text leaves Volyume, and the phone's share sheet. Absent under an open flag, a concerning score, calm mode or a failed safety read. No model runs in the app (superseded on 25 December by "Send to AI", section 3.15) |
| Plain numbers got a correct recovery week called "clearly below last week" | With the coach's reasoning the same week was called "carried out exactly as planned", and a poor session was still called poor (of the "Ask for feedback" message; the later tuning is in section 3.15) |
| The block review | "What got stronger" with start, end and change per lift, "Did not move", "Ended lower than they started", "What your coach changed, and why", "You did 10 of the 12 workouts planned", "Your next block" | Seen (seeded block) |
| Injuries and limitations in the Coach handover report (Settings, and now How you train) | An "Injuries and limitations" section: what is kept out of training now, what ended in the period, weekly joint or tendon pain answers, and how many exercises were swapped or left out. Left out while figures are withheld. Units follow the person's own | Seen (PDF read in the print preview) |
| On a below-par day with a step up due, the reason read "supported a step up of -5 kg" | It names the step that was decided (2.5 kg), then "Your readiness answer today eased this to 95 kg." | Tests only, not re-seen |
| Ask for feedback when a readiness answer had lowered the weights | The purpose line says "normal training, a little lighter on purpose, after my answer about how I felt before starting"; the answer itself is never named (the sheet is superseded by "Send to AI", section 3.15; the purpose line stays in the message) |
| The summary said "First time on this workout" for a workout last done 32 days ago (it looked back four weeks only) | It says that only when the workout has never been done, and claims nothing when the four weeks hold nothing to compare with | Tests only, not re-seen |
| The new row on How you train | It is named "Coach handover report", as in Settings, with "Your training and recorded injuries in one document, for a coach, GP or clinician" (the app's medical wording rule bans the word the first label used) | Tests only, not re-seen |
| One word for a workout: the coach's own text said sessions in about 90 places | Now workouts | Seen on the review header and block review |
| Page size of the coach report | A4 for non-US regions | Measured 595 x 841 with the app set to en-GB |
| The report file after use | Removed at sign-out. On Android the file stays until the next export or sign-out, because the app cannot know when the receiving app has finished reading it | Tests only |
| Figures and four coach faults under a concerning Wellbeing score | Review "Your week" rows, Nutrition trends labels and the live summary comparison are withheld; the Today nudge clears, "your next weekly review", a real set count, a calorie change followed up on weight alone | Seen |

**Plan and progress.** Benchmark: MacroFactor, whose weight trend answers "am I on track" in its first line. Volyume
gives real pace and planned pace one under the other (behind, narrowly; on 25 December Progress and Body metrics gained
one plan verdict in words, 3.21, not yet seen). Gravl needed an account and about 47 taps of
onboarding with two paywalls before any workout: Volyume is ahead there. Measured hands-on on 24 December 2026.

| Found | Changed | Evidence |
| --- | --- | --- |
| A week that is different | "This week is different" on Train, under "Adjust training plan": Away from your gym, Ill or on holiday, Something hurts. A choice that does not apply is left out; fewer than two and the row is absent | Seen; the no-plan case is tests only |
| Changing goal | Saves only on "Save changes": review first, "Nothing is saved yet", Back leaves everything as it was | Seen |
| Entering body measurements | The form opens where tapped, first site focused, last value beside each, Next moves on; inches honoured | Seen (40 in saved) |
| A new phone could say "Choose your plan" while the plan was still arriving | Today says what is arriving and what has; Today and Train never say "Choose your plan" during a restore; retry on failure | Seen; the plan itself still landed after 1.5 to 4 minutes on the test build (on 25 December the plan was made to restore first, 3.21, not yet re-timed) |
| The page jumped after adding a body measurement | It stays at Measurements with the new value showing | Seen |
| Back from Block review | Returns to where it was opened | Seen |
| The "Worth rebuilding" reason | It gives the true reason | Seen |

**First run and switching.** Benchmark: Liftosaur, which reaches its first useful screen in 5 to 6 taps with nothing
typed, and imports another app's history in about 5 taps with a preview and undo (measured hands-on on 24 December
2026). Where Volyume stands after this pass: import is level (preview, undo, a real Hevy file) and now also tells the
switcher what their history says; first run is 29 taps against a standard of 20 for a coaching app and stays behind
until the founder's choices.

| Found | Changed | Evidence |
| --- | --- | --- |
| First run took 35 taps | 29: the cursor moves on by itself, and "Full gym" ticks four pieces of equipment in one. The standard of 20 needs founder choices (section 5, item 44) | Seen (superseded by 3.15: now 22) |
| Hevy's real export file was refused for its date format | It imports; dates, odd sets and new names are shown before; undo; common names matched; offered in first run | Seen |
| Imported warm-ups and working sets were numbered together, so the first working set of a lift had no "last time" and no starting weight; bodyweight sets were stored blank and ignored | Both fixed | Seen (first working set fills in) |
| The import result | "What your history says": where you are strong, what has been moving, what has stalled, and how the starting weights use it. Done stays docked. Strength lines are withheld under a flag or a concerning score | Seen |
| Email confirmation gate | Ready on the app side (Settings row, Community draft check, account sheet); the server setting is unchanged | Seen on the local stack |
| An expired sign-in while offline | Today opens and logs; it signs in by itself on reconnect; a refused sign-in goes to Welcome | Seen |

**Safety.** No rival measured withholds figures, or holds a deficit for under-18s or a low BMI: Volyume is ahead, and
this pass only made it more protective. Founder-approved.

| Found | Changed | Evidence |
| --- | --- | --- |
| A target below maintenance when a profile becomes under 18 or under BMI 18.5 | It is raised at once, upwards only (age 17: 2,603 to 2,938; low BMI: 2,827 to 3,174; a weigh-in of 76 kg at 205 cm: 2,403 to 2,908; a normal adult unchanged) | Seen |
| Goals while that hold applies | They and "Hold muscle, lose fat" are withheld from every goal list; the goal reads "Maintain weight" on Today, Coach, the review, history, Nutrition targets, Body metrics, plan update, the change summary and the PDF; the calorie slider cannot go below the raised figure | Seen |
| A target the person typed themselves | It is raised too, including for people who use only the food side (1,500 to 2,105) | Seen |
| The typed-targets sheet promised "Volyume will not change them" | "Volyume leaves them alone, unless calories fall below the minimum your body needs." | Wording change, not re-seen |
| "Could not sign out safely" on the test rig | A rig fault: its address has a colon, which the phone's secure store refuses as a key name; production's address is valid. With a colon-free address sign-out, offline sign-out, a fresh account and an expired session all behaved | Seen |
| A report PDF in the app's cache after sign-out | The report PDF is removed by the sign-out clean-up | Tests only |
| The header of a weekly review the coach has not judged yet, while the deficit hold applies | It never names a lose-weight goal | Tests only |

**Seen on the combined build (Android, late evening).** The day's tabs toured with no error screen, raw key or clipped
text. Not seen on it: the weekly review and the Coach "why" sheet (the test account had no review).

**Found, not fixed**, in the order to take them:

(Partly superseded by 3.15: items 1, 2 and 5 are fixed, and item 4 is fixed for the case it describes. Items 3 and 6 are
still open. "Lifts you use first in search", named under the logger benchmarks above, is built.)

1. Engine: a session eased by a readiness answer becomes the base for the next one. Measured: 100 kg topped twice,
   102.5 kg due; a below-par day gives 95; the next normal day then asks 97.5, not 102.5, and a second below-par day
   92.5. One tired day costs two sessions of progress. Older than today. The next engine job, with an old-against-new
   proof.
2. Engine: after a break, a session done at the top of the range with no effort rating holds once before stepping up
   (the general unrated rule). Proposed: below the weight from before the break, step up unless the effort was rated
   very hard.
3. Engine: ordinary steps can leave the loadable grid, and pounds are rounded on the kilogram grid.
4. "Keep these changes?" counts an added set against the routine's own count when a readiness answer served one set
   fewer: it said "3 sets to 4" with 3 done, and "Update existing workout" would save 4. Proposed fix: when the app
   served fewer sets than the routine holds, an added set first restores the routine's count
   (`src/lib/workoutStructure.js`, `finishedStructure`).
5. A set is marked PB for "most reps at that weight" when it only beats an earlier set of the same workout, or when a
   heavier weight has already been lifted for as many reps (95 kg x 7 marked with 100 kg x 8 on record). Proposed: no
   mark in either case.
6. The sheet-wrapper pattern on Welcome, onboarding and the scanner screens.

*25 December: pound targets are now loadable (3.20), your plan is restored first and per-side choices survive a pull
(3.21). The kilogram steps in the next paragraph are unchanged.*

**Known and not fixed.** The tick speed standard (0.2 s) is not yet met for showing a second quick tick (about 0.5 s). Ordinary progression can ask
for a weight the bar cannot make (a 20 kg lift asked for 21; a 5 kg cable stack asked for 42.75) and pound lifters are
rounded on the kilogram grid (a held 225 lb shows 224.9); both are older than today and need their own engine pass with
an old-against-new proof. The new-phone restore does not fetch the person's own plan first. Sign-out sometimes hit its
20 second sync limit on the busy test PC. A custom exercise's per-side setting is lost on a cloud pull. Imports made
before the numbering fix are not repaired (undo and import again).

### 3.15 Eighth pass, 25 December 2026: Send to AI, eased days, logger batch two

Built in the working tree on top of the 24 December evening landing. It adds two native modules, so a new store build is
needed before a phone outside the emulator has them; none was started. "Seen" means seen on an Android emulator with
ChatGPT, Gemini and Claude installed and not signed in: nothing was tapped inside them and nothing was sent. Nothing was
seen on an iPhone. Phone steps: checklist 292 onwards.

**Sharing a workout to an AI.** Benchmark: Hevy's "Send to AI", seen hands-on in Hevy 3.6.2. A sparkle button in its
share row copies the workout and offers ChatGPT or Claude only, each opening a web link with the text filled in, two
taps after finishing. The text is 154 characters for a one-exercise workout (title, date, one line per set, its handle,
a link), with no question, no reasons and no context. In Volyume one tap on the summary opens the sheet and one tap on a row sends; it offers ChatGPT, Gemini,
Claude and another app, and sends the workout with the coach's reasons and context. Nothing was recorded that Hevy does
better.

| Found | Changed | Evidence |
| --- | --- | --- |
| The name "Ask for feedback" was long and the lead's own | "Send to AI" with a sparkle, on the workout summary under Share workout, under the same conditions as before (closed while figures are withheld: unknown state, calm mode, open flag, failed safety read, a screener score of 2 or more; or no working sets) | Seen (the button); no check of the conditions is recorded for this pass |
| The old sheet showed the whole message, with a switch and a Share button | A short sheet: "Your workout with your coach's reasons, so the answer fits your plan.", "It is copied as well. If it doesn't appear, paste it.", once only the line that this leaves Volyume, and four rows: ChatGPT, Gemini, Claude, Another app. No message text, no switch, no Share button | Seen, nothing clipped; the one-time line was gone on the second open |
| Getting the message into the chosen app | One tap reads the safety state again, copies the message, then on Android hands it straight to the app (falling back to the web link, then the phone's share sheet). On iPhone the web link opens: ChatGPT and Claude fill the message in; Gemini has no fill-in link, so it opens with the message copied. "Another app" copies and opens the share sheet. A web link carries the message only when it holds no body weight and the address is at most 8,000 characters | Seen on Android after the fix below (ChatGPT about 3 seconds, Gemini's entry screen under 1, after which Gemini itself showed "Update your Google app", Claude about 1); "Another app" showed the share sheet with a preview, ChatGPT and Claude listed and Gemini after scrolling; the message pasted into a field; a double tap started one hand-off; Back and swipe-down sent nothing. The web link on a phone and iPhone not seen |
| First check on the emulator failed: tapping ChatGPT, Gemini or Claude brought up Android's "Just once / Always" chooser | Each target now carries its screen class as well as its package; if an app renames it the launch fails and the sheet falls back | Seen: no chooser, no browser |
| The body weight switch sat in the sheet | It is in Settings, data screen: "Include body weight in Send to AI", off unless turned on, stored on the phone only, hidden while figures are withheld, and never put in a web address | Seen (off by default, aligned, turned on for one send and back off) |
| The message could be read as inviting fault-finding, and undersold a long stall | Context added, nothing cut: the return-after-break line now explains the half-gap steps; "My best set has been the same for two sessions or more."; the closing rule now asks for a plain disagreement naming the numbers | Read by Claude Haiku (seven made-up workouts) and Claude Sonnet (three); the three changed ones read again. ChatGPT and Gemini not tested |

**Coach: eased days and unrated returns.** No rival is named for this.

| Found | Changed | Evidence |
| --- | --- | --- |
| A session eased on purpose by a "below par" answer became the base for the next one | It is set aside and the decision is made from the session before it. It still counts if the due weight was lifted anyway, reps were missed or joint pain was reported; the first session back after a break is never set aside. The engine never reaches past its 45-day limit to find an earlier one | Seen (below par opened at 95 after 100 kg with 102.5 due; the next normal day, and the day after two eased days, asked 102.5; a second below-par day gave 95 again) |
| Set-aside sessions could use up the three sessions read | Older ones refill the three; the logger and the Send to AI history read up to six and do not count an eased day or a recovery week | Tests only |
| An unrated session at the top of the range held once during the climb back | It steps up only if every working set was at the top weight and the top of the range; a very hard rating still holds | Tests only |
| Sentences could become untrue once a session was set aside | Rewritten, for example "Last time was eased on purpose, so your coach works from the session before it: 100 kg." | Seen on the emulator for that sentence |
| "Use planned targets instead" left the workout counted as eased | It restores the planned weights and clears the readiness answer on that workout (one field in the existing update; no schema change) | Tests only |

An independent reviewer found three weight faults and several untrue sentences in the first build of these rules; all
were fixed and proved again. Old engine against new: 60,000 ordinary cases, no difference, text included; 120,000
marked or after-break cases, every difference in one of four explained classes; 68 test suites, 1,307 passed, 3
skipped.

**Training logger.**

| Found | Changed | Evidence |
| --- | --- | --- |
| "Keep these changes?" counted sets wrongly after a readiness cut (routine 3, served 2, one added, three done read "3 sets to 4") | The served count goes into the comparison: that case now shows no sheet | Tests only |
| A "most reps at this weight" best was celebrated when a heavier weight already had as many reps, or when it only beat a set of the same workout | Not celebrated; the Records tab agrees | Tests only |
| Exercise search did not put your own lifts first | Lifts you use come first; the empty list is unchanged | Tests only; opening the picker was measured at about 2 to 3 seconds before and after |

The logger batch's test run was 10,571 of 10,572; the one failure came from another lane's navigator edit.

**First run.** Benchmark: the shortest honest set-up among the coaching loggers measured hands-on. Volyume asked more
than it needed before showing a plan: 29 taps before, 22 after, with the same 5 typed fields, and set-up steps down from
7 to 5. Counted on the emulator on a fresh account with the same made-up person before and after. The founder approved
all four cuts.

| Found | Changed | Evidence |
| --- | --- | --- |
| The check-in day had to be picked and reminders answered (3 taps on that screen, now 1) | Sunday is pre-chosen; reminders stay off unless turned on, and the phone's permission prompt appears only after "Yes, remind me" then "Build my plan". The hint begins "Reminders are off unless you turn them on." In Settings, reminders, the check-in day picker is now always shown | Taps counted; changing the day in Settings saved and synced |
| Body fat was a step of its own | A closed "Body fat (optional)" row on the details step; stored as before (18% with the source "visual", blank as nothing); the help text ends "Not sure? Leave it blank."; still changeable in Body metrics | Taps counted |
| Community was a step before the plan existed | No longer part of first run. Opening Community shows the existing page (Join Community or Browse first), then the existing Join screen with the first name filled in; no wording added to it (lead's ruling, D306) | Taps counted; a finished workout with no join made no profile and no post. Under-18 behaviour checked by tests and code, not on the device |
| Workout length and focus had to be chosen | 60 minutes and Maintain are pre-chosen, from the constants the plan builder uses; both can be changed in set-up and in Settings | Taps counted |

For the same made-up person (body fat blank) the programme, routines, exercises, sets, reps, rest and targets (2,755
kcal, 168 g protein) were identical before and after. The building lane's full suite run was 786 suites, 13,281 tests,
all passing, before the later Send to AI hand-off fix, whose three test files were re-run on their own. An independent
review of this change was still running when this was written.

Left as they are: training style (a separate question from focus: needs the founder), experience (a wrong guess sets
wrong loads), injuries (close to safety), plan fit (it flags a tight week), height and weight units (the founder ruled
against pre-selecting them), start choice and "See my plan" (not in the approved four); sex, consent and training days
must stay

**Found, not fixed.**

- A body fat figure outside the allowed range is still silently ignored while the closed row shows the typed number.
- The first-run Community join helpers are now unused code.
- Changing the check-in day with reminders off shows "Reminder schedule saved" (read from code, not seen).
- The "ease back in" choice is not stored, so those sessions are not marked as eased.
- Recovery-week targets are built from the last session even when it was eased.
- In-session drops and ordinary days can ask weights that cannot be loaded (26.25 kg on a machine, 200.1 lb).
- A reps-only lift with logged weights can be given a weight.
- "Keep these changes?" still offers "3 sets to 4" when the coach served 4 against a routine of 3 and all 4 were logged.
- Sign-out clears the phone before it can fail (seen on the local test setup, where it always fails; to check against a
  real bad-signal sign-out).
- A set row's screen reader label says kilograms when the unit is pounds; unlogged rows can show 200.1 lb; the save
  sheet's Cancel is misaligned.

*25 December, later: fixed: the out-of-range body fat figure now shows an error, set rows are read in your own unit,
pound targets are loadable, and the save sheet uses the usual button pair (3.20). Not yet seen on a device.*

**Seen with no AI app installed** (a second Android emulator): ChatGPT and Claude open the browser with the message in the
address (about 4,300 characters), Gemini opens its plain address, the wait before the browser is about a second, and with
body weight turned on the address is plain and the message is only copied. No error was shown.

**Not seen or not tested.** The message inside ChatGPT, Gemini or Claude (none signed in), so whether the message box
really fills is unverified on both kinds of phone; a web page actually receiving the text; ChatGPT and Gemini reading the
message; Gemini past its "Update your Google app" screen; anything on iPhone.

### 3.16 Ninth pass, 25 December 2026: the Coach tab's decision line, Send to AI on an older workout

Two commits, `31bc83df7` and `d41514ba5`. "Seen" means seen on the Android emulator, on a clean build of exactly these
commits. Nothing was sent to any app and nothing was seen on an iPhone. Phone steps: checklist 325 onwards. A cold
start of that build loads Today.

**The Coach tab's decision line.** No rival is named for this.

| Found | Changed | Evidence |
| --- | --- | --- |
| Before the decision screen had been opened, and always in Manual mode, the Coach tab could say "Add N sets to each muscle group" when the decision screen offered no such change (a recovery week that wins, or a plan that climbs by itself) | One shared pure helper decides what the training card shows, used by both the screen and the tab. Words and display only: no engine condition, threshold or figure changed | Seen, in "Ask me first" and in Manual (which adds its own "these are suggestions" note): the card reads "Plan kept as it is", "Latest weekly review · 24 Dec", "Targets unchanged", and the decision it opens reads "Sets stay the same" and "Calorie target stays the same". The two cases with added sets: 15 mounted tests only |
| "To each muscle group" was not exact where sets were added | "N more sets for each muscle that can take them" on the decision screen and Coach tab (led by "Next week:"), Coaching history and Block review | Coaching history seen: rows read "1 more set for each muscle that can take it" and no row says "muscle group". The rest not seen with sets added |
| Three explanations said "your lifts are going up" or "recovery is excellent", though they show whenever neither training nor recovery points to holding back | Reworded to say that | No sighting is recorded for this pass |

**Send to AI on a workout that was not done today.** No rival is named for this.

| Found | Changed | Evidence |
| --- | --- | --- |
| Send to AI is offered on every past workout, but the message called each one "today" and gave no age | Three cases. Done today: the text is unchanged. Another day, nothing trained since: "this workout" throughout and one line with its age | Seen, read from the text copied from Android's share sheet: a Legs workout from 18 December read "This workout was 7 days ago." and did not say "today" |
| The next session was worked out as if it always came a week later, so a month on it could name a weight the coach would no longer give | It comes from the engine's own function with the real gap. The engine is read, not changed | Tests: proven against a direct engine call from 7 to 100 days. The same Legs workout read "What comes next: full training returns after this lighter spell. This session does not lower my targets." |
| An old recovery week still promised that full training returns although later workouts were done | Trained since: no forward-looking lines, one line saying what came next has already happened, and the closing question asks only how well the workout did what it was meant to do | Seen: a Pull workout from 25 November read "This workout was 30 days ago.", had no Next lines, said "I have trained since this workout, so what came next has already happened." and did not say "today" |

**Found, not fixed.**

- Coaching history showed one week (two check-ins recorded in it) with a ticked "More sets" row, a reason about training
  carrying on as planned, and a "Training sets stay the same" row together (being fixed next).
- The take-sets-out explanation still says "each muscle group".
- The block copy and the Methodology screen still say "Recovery is excellent" or "recovery is strong".
- The tab's one line "Targets unchanged" sums up the screen's two lines. Kept on purpose.
- The hand-off to the share sheet took over six seconds on the emulator with no busy state on the row. A tap elsewhere
  meanwhile let the sheet appear over another tab.
  *25 December, later: the row now shows it is busy and cannot be tapped twice (3.20). The Methodology wording was also
  changed.*
- A weight lifted lighter than the plan is only noted as the person's choice when the first set was typed by hand.
- A change of plan since the workout is not detected.

**Not seen or not tested.** A week where sets are added with a recovery week next, and a plan that climbs by itself (15
mounted tests only); anything on iPhone.

### 3.17 Tenth pass, 25 December 2026: Coaching history, and the lowest volume band

Two commits, `71c8102a0` and `3d7f5ddd2`. "Seen" means seen on the Android emulator, on a clean build of exactly these
commits. Nothing was seen on an iPhone. Phone steps: checklist 338 onwards.

**Coaching history.** No rival is named for this.

- Found: one check-in could show three rows for the same week: a ticked "More sets", a reason saying training carries
  on as planned, and a paused "Training sets stay the same". The engine had held the step back and left its signal
  as it was, and both history surfaces read the raw signal.
- Changed: the training and calorie rows come from one shared rule that reads what the decision screen itself showed.
  A held step has no row; an applied change uses its receipt's own number; this week is drawn as the Coach tab draws
  it; an older unapplied week carries a number only when a kept offer proves the step was drawn.
- Seen: five week cards, each with one change row and one "stayed" row and no contradiction. The week of 14 December
  shows the calorie change and "Training sets stay the same" with its reason, and no added-sets row.
- Not seen on a device: a change applied before a later check-in replaced its decision (the line "You applied this
  earlier that week. Your coach's decision changed after that."), and an older week labelled "Training next week".

**The lowest volume band.** Founder ruling (D311): a row reading "Too few to hold size" tells someone they will shrink
and invites questions a line cannot settle.

- Changed: a muscle in the lowest weekly band has no row and no group in any per-muscle list (the workout summary's
  volume card, the Volume screen, the check-in review, the muscle detail). One filter decides it for all of them. The
  band's words are gone from labels, the glossary and the range explanations. Nothing is recounted or re-judged, and
  the figure keeps its "Low" shade. A planned muscle with no sets yet sits under "No sets".
- Seen: three workout summaries list Back, Hamstrings, Quads and the rest with no Traps row and no such phrase. The
  Volume screen has no such group over two and four weeks; Traps and Side delts are shaded Low on the figure and have
  no row; Forearms, Adductors, Neck and Tibialis sit under "No sets". The legend still reads "Low, Steady, Growing,
  Very high, No sets, You". The latest review shows no volume lists on the test account.
- Also landed with this pass (D312, founder approved): a concerning Wellbeing check score can no longer be lost to a
  restore, a second phone, a profile edit, a restart or a sign-out. Proved by tests and on the local database, with the
  released build's writes replayed against the new cloud rule. Not seen on a device: it needs two phones.
- Found, not fixed: the Volume screen says "1 workout left" in a week with none logged, and the range bars carry an
  unexplained tick at the far right. *25 December, later: both fixed (3.20), not yet seen on a device.*

### 3.18 Eleventh pass, 25 December 2026: the coach's words

Founder rulings D313 and lead's rulings D314: a language model puts some of the coach's notes into sentences; the
engine still makes every decision and figure.

- Built: answers to ready-made questions in Ask your coach, a coach's note on a finished workout, an opening paragraph
  on the weekly review and a line explaining a plan change, in the chosen Coach's voice. No chat box and no AI look;
  checking lines name what the coach really did. A one-time notice and a "Coach's words" switch.
- Device evidence: the emulator has only shown a stand-in in place of the live service, so no real answer from the
  model has been seen or checked. Nothing seen on an iPhone (checklist 344 onwards). A day-by-day usage count with
  warnings is built but not switched on (section 5 item 57).

### 3.19 Twelfth pass, 25 December 2026: tracker food, restore version, tracker setup

Founder rulings D315 and lead's rulings D316. "Seen" means seen on the Android emulator on 25 December 2026 with seeded
food. No real sync from Cronometer or MyFitnessPal has been run, and nothing was seen on an iPhone. Phone steps:
checklist 355 onwards.

For bringing in food from another tracker, MacroFactor and Cronometer's own importers set the bar on clarity of what
came from where; Volyume now names the source and shows what was and was not sent.

**Food synced from a tracker.**

- Found: a finished synced day needed three meals or 60% of the calorie target to count as logged; the check-in's
  pre-filled food answer counted today's unfinished day; food sent with calories and no macros saved protein as 0 g.
- Changed: a finished synced day always counts; the pre-fill and its "N of 7 days" count use finished days only; macros
  that were not sent say so, never 0 g. Synced food has its own block per tracker above Meal 1, and the numbered meals
  hold only food logged in Volyume. Copy yesterday and Copy to today skip it. Today refreshes its Nutrition row when
  food is written while it is on screen. The eating-disorder detector's input is never less cautious than before.
- Seen: the Cronometer block above Meal 1 with its calories and macros and empty meals beneath; a calories-only day
  reading "Calories only" and "Protein, carbs and fat not sent by Cronometer"; Today saying protein was not sent by
  Cronometer.
- Not seen on a device: real sync and its "Synced from ... · time" line, Copy yesterday hidden for tracker-only days,
  and the check-in with synced days.

**Restore previous version.**

- Found: the restore line and button sat on Today; the founder asked for them to be in Train and in the workout only.
- Changed: the Train row says "Updated last time"; restore is on the workout's own screen; the logger shows a one-off
  notice that goes for good on dismiss, a logged set or restore. Restoring inside a started workout changes the saved
  workout only, and finishing does not offer to update it again.
- Seen: Today has no restore line or button.
- Not seen on a device: the logger notice and restore inside a started workout. The Train row ("Updated last time")
  was seen in a later pass (3.20).

**Tracker setup.**

- Changed: the Tracker sync screen asks which tracker first, then gives numbered steps for that tracker and phone, a
  waiting state, a checklist of likely causes when nothing arrives, and when Volyume checks. No button opens the other
  app.
- Seen: the choice and the numbered steps; declining Health Connect permission says nothing is connected.
- Not seen on a device: each tracker's steps on a real phone. The other apps' menu names came from their public help.

### 3.20 Thirteenth pass, 25 December 2026: small faults, new helps, safety additions, engine corrections

Lead ruling D319, founder ruling D320, and founder-approved work D321 to D323. "Seen" means seen on the Android emulator. Nothing was seen
on an iPhone. Phone steps: checklist 361 to 428.

| Found or asked | Changed | Seen working |
| --- | --- | --- |
| Small faults: Volume read "1 workout left" against the wrong week; an unexplained mark on its bars; an applied calorie change vanished from the coach's history; set rows read aloud in kilograms; no busy state on "Send to AI"; body fat out of range ignored silently | Each fixed | Not seen |
| Tapping a point on a chart closed the app (in the code since 11 December) | Fixed | Seen fixed |
| A sharp rise on the scales had no explanation (D317) | Two short sentences: the rise and at most one reason. Never about food. Silent wherever weight is held back | Seen (the line and the chart sheet) |
| No way to mark a set taken to failure (D318) | A mark on the set; the coach decides exactly as before | Not seen |
| The coach never said what came of its own calls (D319) | One sentence under a past decision in Coaching history, misses included | Seen in an emulator pass; its checklist steps (395 to 401) are not yet walked |
| No quick answer for a short day (D320) | "Short on time" on the sheet a planned workout opens with, and under "Shorten workout" | Seen in an emulator pass; checklist steps 402 to 411 are not yet walked, and one path to the summary and one later fix are not seen |
| No answer for pregnancy or weight-loss medicine; a cut did not say how long (D321) | Two optional answers that only add protection; the cut states its planned length | Not seen |
| Nothing to hide body and food figures (D321) | "Hide numbers" in Settings, Display | Not seen |
| No weekly share (D322) | "Share this week": an image and a text for a human coach, training only | Seen |
| Poor recovery read the wrong way round in a follow-up line; pound targets such as 200.1 and 248 lb (D323) | Both fixed; kilogram targets unchanged | Not seen |
| Motion: a logged set, a swapped exercise and a new food row had none | Three calm movements, off with reduced motion | Not seen |
| A way to send a fix without a store review | Built, nothing sent; works from the next store build | Not proven on any phone |

The same emulator passes found and fixed: "Choose next block" opening nothing, "Short on time" missing with a held
limitation or on a second start, two time estimates that disagreed, the plate line hidden behind the rest panel, a
blank wait on the summary and titles under the status bar. Of these, only the plate line and "Short on time" from the
feeling sheet have been seen again.

Still open here: in pounds, a protective hold can take an empty 20 kg bar to 40 lb, below a real bar; a 24 kg
kettlebell reads 53 lb; "each muscle group" remains in one or two places; once, "Start workout" stopped responding
until the app was reopened (not repeated).

Also still open from the task board:

- **Safety and privacy:** the website privacy page does not name the pregnancy and medicine answers yet; a sign-up
  confirmed late, with the cloud check failing, sees no weight-loss goals until it succeeds; deleting the account signs
  out before wiping the phone.
- **Workouts:** "Short on time" outside a training block records nothing, and a muscle planned below its minimum can
  still rise to it; a coaching pause hides the next-block choice; the summary's coach note can leave blank lines; on a
  long history its comparison card may only show on the next open; on the emulator, a volume count and muscle figures
  that did not agree, a pound target beside a different plate line, and small display slips on the Finish dialog.
- **Food and tracker:** the check-in's pre-filled answer can differ from the saved one on a low part day; rows kept
  with "Stop and keep it" lose the synced-day rules; tracker menu names are unchecked on real phones; the Health
  Connect row shows on data synced from an iPhone; tracker sync on a locked iPhone is not run; a flicker on closing
  "Add food" had no cause in the code.
- **Speed and releases:** the Body metrics chart takes 2 to 4 seconds to redraw on a slow emulator; crash reports
  should be readable from the next build (not proven); the released build's crash on closing a scaled meal sheet is
  fixed on main only; the over-the-air fix has not been proven to reach a phone.

**An earlier landing not recorded above (24 December, afternoon).** Training jobs held to the best rival's taps; a
raised wellbeing state applies without reopening the app; the Goal lock row shows only for an aggressive cut; a
concerning Wellbeing score holds figures back on more screens; a day of food counts for the coach only when it is over
and has 60% of target or three meals; a failed food search says so; inches for tape measurements; a fuller export;
exercise pictures on every row. Evidence: seven coach states were seen on a test account; no other sighting is recorded
here.

### 3.21 The comparison with other training apps, 25 December 2026

**What was done.** About 700 findings from the comparison were checked against the app one by one (two lists of 307 and
287 checks, and 107 ideas taken from using rivals by hand). Many repeat each other. Roughly half were already met:
296 of the 594 checks in the two lists. Most of the rest were partly met or missing. Each was then sorted: build,
decline, or not now. The sorting was the lead's, and the founder can reverse any of it. The aim was to build what improves the product and decline what bloats it.

A limit: about 60 of the standards were never measured on a device (nothing lost on a kill, alerts over music, tap
counts, speed). That pass is still to do.

**What was built** (D324 and D325). **None of it has been seen on a device yet** (checklist 429 to 449).

| Area | Built |
| --- | --- |
| Logger | The live set's row is outlined; an added lift opens with its last workout's sets and its own rest; a record shows while you type; one tap takes the nearest weight the plates can make; a superset tick moves you to the partner; the small bar counts past zero; the clock starts at the first set; the progress line fills; "saved on the phone" when offline; warm-up sets show their share of the working weight |
| Choosing exercises | The preview can add or swap; swap suggestions refill and include recent lifts; search shows times done and keeps your typed letters clear; other names shown where they read as names |
| Plans, first run, finish | Time and weeks on a library plan; unfit plans shown muted with the reason; Skip in the header on injuries; the reminder request previews the reminders; the finish page says who will see it; updating the saved workout is one tap; a blank workout names itself |
| Coach | Extra check-in questions say what they change; a late check-in says what it can still change; old and new figures together before accepting; Undo only for an accepted calorie cut, so undoing can only raise calories; a hold says what would change it; "Ill or on holiday" pauses nothing until tapped |
| Progress | One plan verdict on Progress and Body metrics; the next strength level as a set to aim for; "All" on the weight chart, in stones for a stone reader; change the unit beside the weight box; last value and date on measurements |
| Pictures and help | Exercise pictures on summary, history, library workouts, records and lift progress; muscles on the Guide; "Email us" in Help |
| New phone | Your plan first; anything that needs history waits for it; your per-side and energy choices survive |
| Safety | With the pregnancy or postnatal answer, nothing asks for a weigh-in |
| Community | New feed post (face, at most three figures, three pictured exercises with set counts); adults may add a profile photo, never under-18s. Not live until three database changes are applied (item 51) |

**Deliberately declined, and why.**

| Declined | Why |
| --- | --- |
| Video above the sets; body figures on the summary and plans; a strip of exercise pictures; history under the sets; a very large rest timer; a giant best-lift figure | Busier screens. Each is one tap away already or adds looking, not answers |
| A colour when rest is over; "Recommended" on workout length and focus; opening the keyboard on the superset partner | A second signal for one thing; a nudge where the choice is yours; the founder ruled that the keyboard stays down (13 July) |
| Choosing which sets move in a swap; moving unfinished sets; copying sets to other exercises; typing a set as a line; effort on every set; editing start time or pausing; naming your gym; choosing how much lighter after a break; record tags on old sets | Niche controls. Each adds a decision for little use |
| An "undo last set" button; a "what your coach knows" page; a "Not feeling right?" line; a photo back-up reminder | Covered already (swipe with Undo, the history lines, "This week is different", the sign-out warning) |
| "What if" trials, a test week, a richer year review, photo timeline, plans from a paste or photo, shopping list, dietitian report, food widget | New features with little daily use, or nutrition work put behind training |
| Watch app, speaking a set, a connector into AI apps, hiring coaches | The founder's earlier rulings |

**Not now.** Log a set from the lock screen or notification, and widgets (needs a build to prove). Reading and writing
health data: sleep, smart scales, steps (needs a build). Importing weight history or any workout file. A maintenance
range forming in the first weeks. A bigger UK food list and the other nutrition gaps.

**Small things still open from that build:** a blank workout's new name does not show on the Train and Today rows; the
unit cannot be tapped on Today's weigh-in or in first run; goal set-up wording and one nutrition article still mention
weighing in when the pregnancy answer is set; set changes and recovery weeks have no Undo; after a restore, a row
that can never be written keeps its exercise held.

**Sorted to build, but not named as built. Not checked.** What was built above is what the decision record names.
These were also sorted to build and are not in it, so do not take them as done: one key running the whole session;
supersets drawn as one card; a half-built plan surviving a closed app; set-up never asking a known fact again; a failed
restore saying what is missing; a reminder for a workout left open; a forgotten finish timed to the last set; timed
sets counting themselves; a diet break with an end date. Some may have been met already.

### 3.22 Fourth emulator pass and its defects, 26 December 2026

**Seen working on the emulator (pass four, on the 25 December build):** checklist steps 429 (outline), 431 to 436, 438,
443 to 445, 448, and 441 in part. **Not seen:** 437 and 446 (need a fresh install or a second phone), 439 and 440
(nothing was pending), 447 (needs a profile with that answer), the second tick's timing (not measurable on an emulator).

**Found wrong, and changed (D326). None of the changes has been seen on a device yet (checklist 450 to 460).**
- The coach asked for 104 kg beside a plate line saying the plates make 102.5 or 105. Every suggested weight is now one
  the kit loads, and the coach reads the person's bar. Three independent reviews; the first two failed it. What they
  caught: large unearned jumps, holds rounding up after a missed session, a sore joint going heavier, the founder's
  authored plans changing. All closed; steps more than 10 percent heavier now have to be earned on reps.
- 90 lb read back as 89.9 lb. It reads 90, and totals agree between history and lift progress.
- Weights, best and last arrived late in the logger. The reads now run together and draw once. The cause is inferred.
- An added lift showed three rows with two empty. It keeps last workout's count.
- The routine saved different reps from the logger. Both use the exercise's own range.
- The finish dialog and the summary disagreed about the recovery week. One source now.
- Body metrics and Progress gave different weight verdicts. One function now.
- A past calorie change read as if it were live. It carries its review date.
- The week card and Community disagreed on the count. Extras are said beside the planned count.
- The Community feed was blank for a member sharing with followers only. Their own posts always show.

**Also built from the comparison:** a diet break with a length and a question at its end (two reviews; the first
failed it, on a return that could apply twice); the picker opening on your equipment; plan library filters; a plan
builder draft that survives a closed app; set-up that does not ask what it knows.

**Still unexplained:** the routine saved as two sets after one was logged; the week card refreshing late.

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

Recorded, not asked mid-work. Only item 51 blocks anything: the profile photos cannot go live without your go.

On 24 December the founder ruled that the lead makes these decisions and builds them (the standing delegation
of D260 and D261, "the lead decides", and his go of the same day quoted in `TASKBOARD.md`). Each item below now ends
with where it stands after that day's commits: "decided by the lead" where a commit carried it out, "still open"
where none did.

1. **Two "trend weight" figures.** The weekly check-in shows a trend worked out from the last 7 days of weigh-ins;
   Progress and Body metrics show one worked out from 90 days. On the same morning the two can differ, more so while
   weight is moving. The check-in's figure is the one the coaching decision uses, so changing either the sum or which
   one is shown is a coaching-engine and product decision, not a tidy-up. Options: (a) leave both and label the
   check-in's "this week's trend"; (b) show the Progress figure on the check-in and keep the engine's input as it
   is; (c) change the engine's window (not recommended without a review of every decision it feeds).
   *24 December: still open. The two rows on the coaching decision became one "Weight trend" row (engine review P21, D283); the check-in and Progress figures are unchanged.*
2. **Body weight on Nutrition targets is typed in kg only**, while the line above it prints stones or pounds. A code
   comment records this as your decision (D94). Flagged because a stone or pound user has to convert by hand.
   *24 December: still open.*
3. **Changing theme needs an app restart** (five taps and a reload). Most apps switch at once. Doing that means every
   screen reading its colours live, which is a large change across the app, not a fix.
   *24 December: still open.*
4. **A label can only be scanned after a barcode misses.** There is no direct "scan a label" door. Adding one would
   be a second door to the same job, which you have ruled against elsewhere, so it is left.
   *24 December: still open.*
5. **Sessions this week is worked out by two different sums** (one counts every finished session, one counts only
   the plan's). No case was found where a person sees them disagree; recorded in case one turns up on a phone.
   *24 December: still open.*

6. **One rounding for the weekly weight change.** Progress rounds it to what a scale can show ("about 0.9 lb a
   week", your ruling of 15 December); Body metrics prints two decimals ("about 0.88 lb a week") so the figure shown
   is exactly the one judged steady or not. Both are deliberate and they now agree on direction, but not on the last
   digit. Options: (a) leave it; (b) Body metrics adopts the Progress rounding; (c) Progress adopts two decimals.
   *24 December: still open.*
7. **Half-done check-in answers are now kept in the phone's secure store** (the same encrypted place as the
   database key) so closing the app does not lose them. They were memory-only before, by my own earlier ruling. They
   are deleted on submit, on sign-out, and when the week or the account changes. On an iPhone, secure-store items can
   outlive an uninstall, so a stale draft could sit there until the next install opens the check-in. If you would
   rather keep them memory-only, it is a one-commit revert (D256).
   *24 December: still open for reversal; the earlier lead ruling (D256) stands.*
8. **Features the research says rivals have, which this review may not add:** watch logging, iPhone widgets, sharing
   a plan with a web preview, a muscle diagram per exercise, measurement import and export, comment edit, reply and
   mention (needs a database change). Listed so the record is complete, not as recommendations.
   *24 December: still open.*
   *25 December: muscles now show on the Guide and measurements are in the export; watch logging was ruled out for now;
   iPhone widgets wait for a build; the rest are still open.*
9. **Research gaps.** No timed, hands-on comparison against any rival exists, and the weigh-in comparison rests on
   the rivals' own pages. A session on a computer with both apps installed would settle more than further reading.
   *24 December: still open.*
   *25 December: partly closed. Nine training loggers were used by hand on 24 December (section 2). Food apps and weight
   apps were not.*

**Added on the emulator pass (2026-12-23). Recorded, not asked.**

10. **The consent button says "Agree and continue", not "Continue".** You asked for a Continue with no tick box. The
    tick box is gone and it is one tap. The word "Agree" stays on the button because, for health data, the tap has
    to be the statement of agreement itself; a bare "Continue" under a paragraph is the pattern regulators reject.
    If you want different words, they must still say the person agrees (D257).
    *24 December: still open for reversal; the ruling (D257) stands.*
11. **Email must be confirmed before the app can be used.** A new person leaves the app for their inbox before
    seeing anything. Letting people in first and confirming later would be quicker; it is an account and security
    decision.
    *24 December: still open.*
12. **"How do you feel?" before every workout start.** One extra sheet each session. It can be switched off in
    Settings; whether it should start off is yours.
    *24 December: still open.*
13. **The Nutrition targets consent box.** It is now asked once instead of on every recalculation. Whether it is
    needed at all, given the health-data consent at sign-up, is yours (and worth a privacy read).
    *24 December: still open.*
14. **Setup asks everything with nothing preselected** (experience, session length, days, equipment, style, check-in
    day), by earlier rulings. A new person made 35 taps before this pass and makes 29 after it, against a standard of
    20, and types 4 fields before Today. Equipment now has a "Full gym" answer that ticks four pieces in one. Sensible
    defaults would cut it further; the rulings chose honesty over speed.
    *24 December: still open.*
    *24 December, evening: first run is now 29 taps (was 35) and "Full gym" ticks four pieces of equipment in one (section 3.14). The rest is still open: see item 44.*
    *25 December: now 22 taps and 5 steps; Sunday, 60 minutes and Maintain are pre-chosen (section 3.15).*
15. **Building the plan waits at least 3.7 seconds** by design, even when the plan is ready sooner.
    *24 December: still open.*
16. **Prompts that open by themselves:** the feedback sheet after workouts 1 and 10, the store rating prompt, "tell
    us why" on discard, the returning-after-a-break sheet, "one side at a time?", "Log the remaining sets?", the
    scan-within-a-week advice, and the 18+ tick on joining a challenge. Each was a decision; none was removed.
    *24 December: still open.*
    *24 December, evening: "one side at a time?" is gone: one-sided lifts log per side with no question (founder ruling, D286).*
17. **People who choose "Just track food and weight" are never asked their units.** Weigh-ins start in stone and
    pounds (the UK default) and the switch is in Settings, not in the weigh-in sheet.
    *24 December: still open.*
    *25 December: the unit can now be changed beside the weight box on Body metrics. Not on Today's weigh-in or first run.*
18. **The consent text names "Supabase", "row-level security" and "purged".** Accurate, but not plain English. The
    wording is locked, so it was left.
    *24 December: still open.*
19. **Community is step 4 of setup,** before the plan exists, with a long scroll to "Skip for now". Moving or
    shortening it changes the first-run structure.
    *24 December: still open.*
    *24 December, evening: still open: see item 44.*
    *25 December: closed. Community is no longer part of first run (D297).*

20. **The Goal lock page tells everyone they picked an aggressive cut.** "You picked a goal that involves an
    aggressive cut" shows whatever the goal is (seen with a lean-gain goal). It is safety-system wording, so it was
    not edited. Options: show the page only when the goal is a cut, or reword the first line.
    *24 December: still open.*
    *24 December, later: closed: the Goal lock row now shows only for an aggressive cut (3.20). Not recorded as seen.*
21. **Deleting today's workout leaves the routine "Completed, ended early".** The delete removes the workout and its
    sets but leaves the ended-early resolution, which the progression engine keeps honouring (`database.js`
    `deleteWorkoutAndSets`; `blockProgression.js` 276 to 285). Coaching-engine state, so not changed.
    *24 December: decided by the lead and built (main, tests only): deleting a workout, or clearing history, now removes its ended-early mark.*
22. **With stone chosen, the weight chart draws in kilos.** There is no existing conversion for the chart's axis.
    *24 December: still open. An unrounded kilogram figure for stone users was fixed (build 19); the chart still draws in kilos.*
    *25 December: built: the chart reads in stones and pounds for a stone reader (3.21). Not yet seen on a device.*
23. **The X on an empty workout discards it in one tap,** no prompt, message or Undo, planned workouts included. The
    code comment calls it deliberate. Android Back no longer does this (it leaves the workout running).
    *24 December: still open.*
24. **Coach setup asks name, sex, age and height again** of someone who chose the quick start and already has a
    plan. Skipping what is known changes the setup's structure.
    *24 December: still open.*
25. **A new recipe shows the web import above the Name box.** Order of a screen's parts.
    *24 December: still open.*
26. **The exercise guide's "new demonstration" outline (D246)** is square on the tabs and rounded in the logger.
    *24 December: still open.*
27. **With the week complete, a workout picked through "Do another workout" returns to "Week complete"** after a few
    seconds. Seen once on the emulator; the cause is not confirmed (Today's reload around `HomeScreen.js` 1520).
    *24 December: still open. The chosen workout now holds on Today and survives a relaunch (main, tests only); this symptom has not been re-seen and its cause was never confirmed.*
28. **Signing out on the local test backend lost local data.** Sync timed out, "Sign out anyway" wiped local data,
    and the token wipe then failed on a key built from `localhost:54321`. Likely specific to a localhost address;
    not proved against production, where this review may not sign in.
    *24 December: still open.*
    *24 December, evening: explained. A fault of the test rig (an address with a colon, refused as a key name); production's address is valid and a colon-free address behaved (section 3.14). The 20 second sync limit is still to be checked on a real phone.*
29. **One unexplained restart.** Once, the app reopened on "How do you want to start?" with a running workout gone.
    Thirteen later restarts, three swipe-away kills and the force-stop runs kept everything.
    *24 December: still open.*
30. **Lead rulings made on the founder's instruction to decide (D261)** that he may wish to reverse: Back on a tab
    goes to Today; "Done today" on Today; "workout" as the one word; the readiness question once a day; no question
    after a discard; the feedback pop-up after the summary, not over it; the alarm permission at the start.
    *24 December: still open for reversal; the rulings stand.*
31. **Your own followers-only post is missing from the default "Everyone" feed**, so the feed looks empty straight
    after posting. The feed's server query decides this; changing it is a database change, so it is recorded only.
    *24 December: still open.*
32. **Joining Community asks many optional questions** before the join button. Product shape, left as it is.
    *24 December: still open.*
33. **Avatar badges** (lead ruling, reversible): a shown avatar no longer draws the small category badge, because it
    covered the glyph at every size; the picker and the editable mark keep it, off the rim. This replaces an older
    rule that drew the badge at 40 dp and above.
    *24 December: still open for reversal; the ruling stands.*
34. **"No weekly review yet" after a first check-in.** True by the engine's rule (two weeks of data). A line saying
    when the first review arrives would be clearer; it is coach wording, so it is left for the founder.
    *24 December: decided by the lead and built (D283 item 3, main, tests only): Coach home says "You have checked in this week" with the date the first review is due.*

35. **Folders.** Nothing in the app creates a workout folder any more (since 58e179381), yet folder screens and the
    delete-folder path remain. Decide: bring back a way to make one, or retire the leftovers.
    *24 December: still open.*
36. (Closed: Nutrition and Today now roll over at midnight with the screen on, section 3.11.)
    *24 December: closed (section 3.11).*
37. (Closed: Sync now answers at once with no signal, section 3.11.)
    *24 December: closed (section 3.11).*
38. **Community wording left alone:** the versioned rules text says "session" twice (changing it means a new rules
    version everyone re-accepts); "Confirm it" shows on a gym you added yourself; Messages says "Connect with
    someone" when you already have a connection.
    *24 December: the Messages line was fixed (section 3.12, `f62102ca2`); the rules text and "Confirm it" are still
    open.*
39. **Calm mode still shows the check-in weight question and Morning weight.** Safety system, not touched.
    *24 December: still open.*

40. **Found, not fixed** (not decisions; small, none blocks a release): a never-run plan cannot be told from a used
    one (no stamp is stored, so "Previous" stays); "Confirm it" shows on a gym you added yourself (the server does not
    say who added it); in calm mode Body metrics titles a group "Photos and units" with only units in it (safety
    system); a sheet's name is read and then its heading; Community hub's back button says only "Go back";
    on the workout summary the volume row is three screen reader stops; chip rows say a stray "not checked";
    swap picker rows do not say the muscle (pinned by a test); a disabled button's reason is said as its hint and
    again as the line under it.
    *24 December: still open.*
41. **Light theme accent** is 1.5 to 2.0 to 1 on light surfaces. Dark is the default and passes; a darker accent for
    the light theme is a colour decision, so it is yours.
    *24 December: still open.*
42. **Open wellbeing flag (checklist 131, the half not run before), observed on a throwaway local account through the
    app's own Wellbeing check. Safety system: nothing was changed; these are for you.**
    The end screen is calm and suggests a GP or registered dietitian; it gives no helpline or link.
    Working as intended: the weekly check-in keeps its answers across a force-stop; the flag survives a restart and a
    fresh sign-in; Nutrition sets the day's numbers aside; Progress replaces the weight trend.
    Faults seen: (a) the flag is not applied at once: after "Got it", Today still showed body weight, calories,
    protein and Days weighed until the app was restarted, and the same again for over a minute after a fresh sign-in;
    (b) with the numbers hidden, Today's week card has an empty right half; (c) Coach still shows "Lose fat (cut)" and
    the goal lock's cut line, Nutrition targets still shows the calorie figure with "Lose weight (steady)", the
    check-in's second step still shows the weight trend figure and asks about the calorie target, and Body metrics
    still shows the weight. Whether (c) is intended is your call; (a) reads as a defect in a safety feature.
    *24 December: still open. The engine safety gaps built today (section 3.13) are separate and do not address these three faults.*
    *24 December, later: the commit record says a raised state now applies without reopening the app (the first half of
    (a)). It has not been seen with an open flag. The sign-in half of (a), and all of (b) and (c), are not shown to be
    fixed.*

**Added on the seventh pass (24 December 2026, evening). Recorded, not asked.**

43. **The Coach handover report while figures are withheld.** Should it keep its "Injuries and limitations" section?
    Built the cautious way: left out.
    *24 December: still open.*
    *25 December: ruled by the founder: left out, as built (D296).*
44. **First run from 29 taps towards 20.** The choices: pre-select the check-in day, fold the optional body fat screen
    into starting details, move the Community choice off first run.
    *24 December: still open.*
    *25 December: all of these were ruled by the founder and built (D297): 22 taps, against the standard of 20 (section 3.15).*
45. **ChatGPT and Gemini have not been tested with the "Send to AI" message** (it was "Ask for feedback" when this was written). The founder chose on 25 December 2026 not to have test workouts sent to them, so this needs his own signed-in phone; the message was read by Claude models only.
    *24 December: still open.*
    *25 December: the sheet is superseded by "Send to AI" (3.15). ChatGPT and Gemini are still untested: the founder chose not to have test workouts sent to them.*
46. **A dozen exercises that could be one-sided or two-sided.** Which way each is marked.
    *24 December: still open.*

47. **For you to confirm (lead's call, D295):** when the safety raise applies to someone who uses only the food side and
    has no training days set, maintenance is worked out at the engine's lowest activity band, light (as for anyone
    training 0 to 2 days a week). A sedentary assumption would raise the target less.
    *24 December: built this way; open for reversal.*
    *25 December: confirmed by the founder: yes (D298).*

**Added on the eighth pass (25 December 2026). Recorded, not asked.**

48. **The model service and key for questions inside the app.** Approved (D303), not built. Which service, and its key,
    are yours when it is built.
    *25 December: still open.*
    *25 December, later: the service is chosen (the free Cloudflare one, D313) and the feature is built (3.18). The key
    and the deploy are not shown to be done (item 57).*
49. **The exact rewording of the "No AI" rule in `CLAUDE.md`.** It changes only in the landing that ships questions
    inside the app, with your wording agreed first.
    *25 December: still open.*
    *25 December, later: closed: the wording is "No AI decisions" and "not AI-driven" (D313).*

50. **Training style in first run.** Still asked, because it is a separate question from focus. Whether it gets a
    default is yours.
    *25 December: still open.*

**Added on 25 December 2026, after the comparison work. Recorded, not asked.**

51. **Before Community photos go live.** *Decided 25 December, for you to override.* The lead re-rates the two
    Community assessments before photos go live, with one new safeguard built: a single report on a profile hides its
    photo from everyone until a moderator removes it or closes the report. The three database changes, the
    account-deletion update and the privacy pages go live with the build that carries the feature, and version 4 of the
    Community rules only once that build is in the stores. None of it is live today. There is no export of a person's
    Community data yet.
52. **First run is 22 taps**, against a standard of 20. *Decided: it stays.* Each remaining question changes the plan.
53. **A diet break has a length.** *Decided and built (D326):* one or two weeks, cuts held throughout, and at the end
    the coach asks before going back; nothing changes until the person answers.
54. **The exercise picker opens on your equipment.** *Decided and built (D326):* one tap clears it; search always
    covers everything.
55. **Two phones and settings.** *Decided: accepted.* An older unsent change on one phone can replace a newer one from
    the other. Fixing it means changing how settings are stored, for a case few people meet.
56. **The moment a record is set.** *Decided, not built yet:* the set number becomes the record mark and settles in
    about a second, with no banner and no sound.
57. **Closed.** The coach's words count, its warning address and its service key are all in place.
58. **Older choices from July.** *Decided:* retire the square share card if nothing uses it, and correct the sentence in
    `CLAUDE.md` about body weight on the weekly recap card; neither is done yet. Stopping signed-out callers from
    running the billing database functions is the one item left with you, because billing is yours: the lead's advice is
    to close it with the next database changes.
59. **Who sees a new member's posts.** The decision record said "everyone by default". In the code a new member's
    default is followers only, and it has been left there. Say if it should be everyone.

## 6. What needs a real phone or an emulator

The same list as numbered steps with the expected result for each is in
[`DEVICE-CHECKLIST-4.6.md`](DEVICE-CHECKLIST-4.6.md), steps 118 to 134. That file also carries every earlier unbuilt
change's steps (1 to 117).

To run it: a Claude Code session on a computer that has an Android emulator, in a clone of `main`, with the
Supabase URL and publishable key in `.env`, makes a local debug build (`npx expo run:android`; free, never
uploaded, and it still needs the founder's go under the build rule) and walks the steps, first as a new account,
then as a daily user. When this was written nothing in this section had been done; 6.1 says what the emulator has
since settled.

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
- Messages drawn inside the photo viewer, the before-and-after sheet and the note editor; the photo details sheet
  still draws one failure message underneath itself (left: its layout cannot be judged without a phone).
- "Discard this set?" appearing straight after the camera or picker closes (an iPhone can refuse to show a dialog
  while another screen is closing).
- The photo working indicator: how long it shows, and that it does not flash before the picker opens.
- The capture and route sheets in Progress photos are still the app's older modal, not the shared bottom sheet:
  moving them changes gestures, so it waits for a phone.
- Camera refused for good, then "Open Settings" (Progress photos, share card); the notification prompt from "Remind
  me to train", and its refused path.
- Back up, Restore, Export and Clear history under a double tap; "Send again" coming back after 30 seconds.
- Android Back on the plan-fit answer in onboarding; "No reminders" then Continue.
- The clip camera's controls over a bright scene after the change of shape.
- Placeholders on a slow phone: that the Coach tab, Edit session and sign-in methods do not jump when the content
  arrives, and that a screen reader says "Loading" once.

From the seventh pass (3.14), none seen on an iPhone (checklist 233 onwards):
- **iPhone:** everything in 3.14, and first of all the guide video when sound is pressed (the trigger was only handled
  on Android; it was not reproduced on iPhone).
- **Tick speed** on a real phone with a release build, against the 0.2 s standard: met on the test build for accepting the
  next touch (173 ms median), not yet for showing a second quick tick (about 0.5 s).
- Sign-out on a real phone, against its 20 second sync limit.
- How long a new phone takes to show the person's own plan (1.5 to 4 minutes on the test build, before the change
  that restores the plan first).

From the eighth pass (3.15), not yet run on a device (checklist 292 onwards):
- **iPhone:** all of "Send to AI": ChatGPT and Claude filling the message in, Gemini opening with it copied.
- **Signed-in ChatGPT, Gemini and Claude** on both kinds of phone: that the message box really fills.
- A new store build before any phone outside the emulator has the two new modules.

From the thirteenth pass and the comparison work (3.20, 3.21):
- **Everything built from the comparison** (checklist 429 to 449): not yet seen on any device.
- From 361 to 428: the steps marked "Not yet run", including "Hide numbers", the pregnancy and medicine answers,
  "to failure" and the pound targets.
- iPhone: none of it.

### 6.1 What the emulator passes settled, and what still needs a phone (2026-12-23)

Settled on the Android emulator (sections 3.8 and 3.9): every row in those two tables, checklist 135 to 169, and
of 118 to 134 the steps listed in 3.9. Each has a checklist step so it can be repeated on a phone.

Still open, because an Android emulator on a PC cannot show it:

- **iPhone, all of it.** Nothing in this review was seen on iOS. The keyboard staying up was reported by the founder
  on his iPhone; the fix is shared code and is seen only on Android. Checklist 154 says to check there first.
- **A real phone:** haptics, one-handed reach, real launch and scrolling speed, a real poor signal, a release build
  (the Welcome V's file has only been served by the development server).
- **Screen readers.** TalkBack was then run on the emulator with its real speech read back (section 3.12).
  VoiceOver was not run: no iPhone.
- **Out of scope by founder ruling (D260):** the largest text size and very small screens.
- **Checklist 118 to 134 were then run on the emulator (section 3.11).** Left from them: the folder part of 119
  (nothing creates a folder), the open-flag half of 131, 132 (out of scope), the feel half of 133, a slow phone for
  134. Also not reached: the widget; Health Connect (not in the app's scope).

## 7. Coverage: every area against every angle

The screen-by-screen matrix, its gaps and the device walks that would close them are in
[`ux-review-coverage-2026-12-24.md`](ux-review-coverage-2026-12-24.md). It is stricter than the tables below: a cell
counts only where a named screen was used on a device.

Every one of the 109 screens is listed with its area and the states it has a frame for in
[`ux-review-screens.md`](ux-review-screens.md). The table below says, for each area and each of the founder's 17
angles, what kind of evidence the judgement rests on and whether something was changed. It is deliberately blunt
about what could not be judged without a phone.

Key: **F** frames looked at (nine states, three appearances). **C** code read to the end of the mechanism by an
audit and checked by the lead. **J** walked as a journey with assertions. **T** a test pins it. **P** can only be
judged on a phone or emulator: not judged here. A trailing **+** means a defect was found and fixed (sections 3.1
to 3.6); no **+** means nothing was found that this review may change.

| Area | First impression | Finding your way | Effort | Entering and correcting | Clarity | Feedback and states | Words | Consistency | Joined-up | Feel | Speed | Trust | Real use | Accessibility | Platform | Interruptions | Settings and control |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| First run and sign-in | F J C+ | C+ | J C+ | C+ | F | F C+ | C+ | F C | C | P | P | C+ | P | F C, P | C+, P | C | C+ |
| Today | F J | C+ | J | C | F | F C+ | F C | F | J C+ | P | C+, P | C | P | F, P | P | C | C |
| Session logger | F J | C | J C+ | C+ T | F J | F C+ | C+ | F C+ | J | P | P | C T | C+, P | F C, P | C, P | C+ | C |
| Plans and plan building | F | C+ | C+ | C+ | F | F C+ | C+ | F C+ | C | P | P | C+ | P | F+, P | P | C+ | C |
| Food logging | F | C+ | C+ | C+ | F | F C+ | C+ | F | J C+ | P | P | C+ | P | F, P | C+, P | C | C |
| Nutrition targets, training days | F | C | C | C+ | F | F C+ | C | F | J C | P | P | C | P | F, P | P | C | C+ |
| Weigh-in and weight trend | F J | C | J C+ | C+ | F J+ | F C+ | C+ T | F C+ | J+ T | P | P | C+ | P | F, P | P | C+ | C |
| Progress | F | C+ | C | C+ | F+ | F C+ | C+ | F+ | J C+ | P | C, P | C+ | P | F C+, P | P | C | C |
| Coach and the weekly check-in | F J | C+ | J C | C+ | F | F C+ | C+ | F C+ | J C+ | P | P | C+ T | P | F, P | P | C | C |
| Community and sharing | F J | C+ | J C | C+ | F | F C+ | C+ | F C+ | C | P | P | C+ | P | F C+, P | C, P | C+ | C |
| Settings, data and account | F | C+ | C | C+ | F | F C+ | C+ | F C | C | P | P | C+ | P | F, P | P | C+ | C+ |
| Exercise guidance | F | C+ | C | n/a | F | F C+ | C | F | C | P | P | C | P | F, P | P | C | C |

What each angle rests on, and its honest limit:

- **First impression.** First-week and empty-account frames of every screen, and the first-log journey from a new
  account. The sign-up and onboarding screens were read in code; their step-by-step feel is a phone job.
- **Finding your way.** Every cross-tab door and every Back handler was traced in code. Thirteen screens return to
  the tab they were opened from, seven of them added in this pass; links opened from cold have their tab root under them.
- **Effort.** Taps to done were counted on the six journeys (5 to 9). Defaults and "remember last time" were read in
  code. No timed comparison against a rival existed then (section 5, item 9; rivals have since been used by hand, section 2).
- **Entering and correcting.** Every field, picker and save in the app was audited in code: keyboard type, Next
  chain, where a refusal is shown, what Back does with typed text. Which keyboard actually opens is a phone job.
- **Clarity.** Full-account frames of all 109 screens in dark, light and largest text.
- **Feedback and states.** All 109 screens were drawn loading, empty, failed, offline, calm, flagged, paused and in
  the first week, and a guard test fails if a screen or state loses its frame.
- **Words.** Frames and a code read for the terms that differed between screens; one term per thing in sections 3.2
  and 3.6. The coaching, safety and screener wording was not touched.
- **Consistency.** One failed-read pattern, one retry word, one Undo pattern, one outlined secondary action; pills
  replaced where found.
- **Joined-up.** Each fact (weight, targets, the plan, a logged session, meals) was followed from the screen that
  writes it to every screen that reads it; three journeys assert the same figure on two or three screens.
- **Feel and Real use.** Not judged. Reduce-motion handling and haptic calls were read in code where a change
  touched them; nothing about feel is claimed.
- **Speed.** One duplicated read on Today was removed and quiet reloads replaced blanking on three screens. Launch,
  scrolling and search speed are not measured.
- **Trust.** Typed work kept across leaving and a closed app, Undo on deletes, honest sync and backup messages, all
  with tests or a code trace. Behaviour under a real kill, a real lost signal and backgrounding is a phone job.
- **Accessibility.** Largest-text frames of every screen; labels and roles checked in code where a control was
  touched. Contrast was not measured in this pass, and no screen reader has read these screens.
- **Platform.** Keyboard handling and Android Back were read in code. Safe areas and screen sizes are a phone job.
- **Interruptions.** Every alert, permission request and prompt on the audited screens was read: five logger alerts
  became messages, permission is asked at the point of use, and a permanent refusal now offers Open Settings.
- **Settings and control.** Every Settings page and each "can I change or undo this" was read in code.

### 7.1 The same table after the emulator passes (2026-12-23)

Key: **E** used on the Android emulator as a person would. **E+** a defect was found there, fixed, and seen fixed.
**P** still needs a real phone or an iPhone (section 6.1). A cell keeps its earlier evidence from the table above;
this table shows only what the emulator added.

| Area | First impression | Finding your way | Effort | Entering and correcting | Clarity | Feedback and states | Words | Consistency | Joined-up | Feel | Speed | Trust | Real use | Accessibility | Platform | Interruptions | Settings and control |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| First run and sign-in | E+ | E+ | E+ | E+ | E | E+ | E | E | E | E, P | P | E+ | P | E (reduce motion), P | E+ | E+ | E |
| Today | E | E+ | E | E+ | E+ | E | E+ | E+ | E+ | E, P | P | E+ | P | P | E+ | E | E |
| Workout logger | E | E+ | E+ | E+ | E | E+ | E+ | E+ | E+ | E, P | P | E+ | E+, P | P | E+ | E+ | E |
| Plans and plan building | E | E+ | E | E+ | E+ | E | E+ | E+ | E | E, P | P | E | P | P | E+ | E | E |
| Food logging | E | E | E+ | E+ | E+ | E+ | E+ | E+ | E | E, P | E+, P | E | P | P | E+ | E+ | E |
| Nutrition targets, training days | E | E | E | E+ | E+ | E | E | E+ | E | P | P | E | P | P | E+ | E | E |
| Weigh-in and weight trend | E | E | E+ | E+ | E+ | E | E+ | E+ | E+ | P | P | E | P | P | E+ | E | E |
| Progress | E | E+ | E | E | E+ | E+ | E+ | E+ | E+ | P | P | E | P | P | E+ | E | E |
| Coach and the weekly check-in | E | E+ | E | E+ | E+ | E+ | E+ | E | E | P | P | E+ | P | P | E | E | E |
| Community and sharing | E | E+ | E | E+ | E | E | E | E | E | P | P | E | P | P | E+ | E | E |
| Settings | E | E | E | E+ | E | E+ | E+ | E+ | E | P | P | E | P | P | E+ | E+ | E+ |

After the fifth pass (3.12): the Accessibility column is **E+** for every area for the screen reader (TalkBack heard, faults fixed and re-heard), reduced motion and contrast; it stays **P** for VoiceOver. Largest text is out of scope by ruling. "Entering and correcting" is **E+** again for Food and the Workout logger (the food sheet's Add button, the More sheet that would not scroll).

After the fourth pass (3.11): Community "Feedback and states" and "Trust" are **E+** (offline and cold-start states seen on every Community list; Notifications, Members, Add gym fixed and seen); Plans "Trust" and "Feedback" are **E+** (archive and lift-target Undo); Settings "Trust" is **E+** (Sync now no longer says safe after a failed round); "Finding your way" for the shell is **E+** again (Back after a cross-tab open).

After the sixth pass (3.13): no cell in these tables changes on the strength of it, except that the share screen was
seen on the emulator in both palettes and both units. The rest of that day's changes are tests only or were not seen;
the screen-by-screen position is in [`ux-review-coverage-2026-12-24.md`](ux-review-coverage-2026-12-24.md).

After the seventh pass (3.14), on the Android emulator: Coach "Joined-up" is **E+** (the Today nudge clears; a calorie
change is followed up); First run and sign-in "Joined-up" is **E+** (imported history now gives "last time" and a
starting weight). Workout logger "Speed" stays **P**: the tick speed was measured and the standard is not yet met for a second quick tick. No
iPhone cell changes.

After the eighth pass (3.15): no cell changes on the strength of it.

After the ninth pass (3.16): no cell changes on the strength of it.

After the thirteenth pass and the comparison work (3.20, 3.21): no cell changes on the strength of them. Most of it has
not been seen on a device.

What the E cells rest on: a new account taken from Welcome through consent, setup and the first workout, food and
weigh-in; a lived-in account used across all five tabs for a day's worth of logging; an audit of every prompt,
sheet, confirmation and question the app raises; screenshots of every reachable screen looked at for spacing; and
restarts, swipe-away kills and force-stops with a workout running.

### 3.23 Fifth emulator pass and its defects, 26 December 2026

Pass five ran on the build of 3.22. Seen working: barbell targets matching their plate lines, an added lift on one row, both recovery lines agreeing, the picker opening on equipment, the builder draft, own posts in Community, a typed set surviving a force stop, planned start in one tap.

Found wrong, and changed (D327): the logger opening with empty weights; "40.823" in the box and "not 40.82" on the plate line after a unit change; "0 of 3" after a rebuild; an earlier proposal reading as made; archived plans that could not be told apart; "22 to swap" on a full gym; Back closing the picker with the keyboard up; two confirmations for one rebuild; Add set half hidden; "-55%" beside a best; a heart-rate glyph on Dumbbells. From the founder's phone: Progress featured a weeks-old record and its row did not say it opened all records; both changed.

How it was checked: an independent review of the logger and weight changes (first verdict: fix first, four findings, all fixed), lint, typecheck, import and token checks, and the related tests. The logger timings were measured on the emulator by the builder. Nothing in D327 has been seen by me on a device yet.

Not seen in pass five: the finish dialog's recovery words, the diet break (needs eight weeks in deficit), true offline sync (the rig's backend is on the same machine). Still unexplained: the week card that stayed stale after an offline workout.

### 3.24 The food diary against MyFitnessPal and Cronometer, 26 December 2026

What this rests on. MyFitnessPal: a thirteen-step walk on the emulator (signed in with Google), with screenshots. Cronometer: ONE screenshot of the founder's own diary, and nothing else; the app could not be entered on the emulator (email and password only), so nothing is claimed about how Cronometer adds, edits, deletes or copies. Volyume: the same thirteen steps on the emulator, but split across the old layout and a rebuild in progress, so it is not a clean "before".

An earlier statement in this session that both apps group the day by meal was wrong and was not checked. The rebuild that followed it (numbered meal cards for everyone) was briefed before this comparison was written. This section replaces that brief.

| On the diary | MyFitnessPal (seen) | Cronometer (founder's screenshot) | Volyume before | Decision |
| --- | --- | --- | --- | --- |
| Grouping | Four everyday meals (Breakfast, Lunch, Dinner, Snacks). More only by typing names into blank slots in settings | None. One list for the day | Numbered Meal 1 to 4 for everyone, empty ones shown | One list by default. Grouping by meal is a switch, off by default |
| Food row, left | Name; serving size under it | Name; serving size under it | Name; amount and calories joined on the right with tags | Name; serving size under it. Nothing else |
| Food row, right | Calories, number only | Calories with unit | Amount, calories, chevron | Calories only, one right edge |
| Extra facts on the row | A "verified" tick | A food or supplement icon | Planned, Raw or Cooked, brand, note | Moved into the sheet the row opens |
| Row height and rules | Tall, no rules | Tall, ruled | About half the height, no rules | Tall, ruled |
| Empty meals | One row each with "Log food" | Not applicable | A block each | Not shown when grouping is off |
| Day totals | Calories ring, macros | Energy, protein, carbs, fat as bars with remaining | Calories remaining, three macro bars | Kept |
| Delete a food | Long press, confirm, no undo | Not checked | Swipe (unreliable, clipped), or the edit sheet | Swipe at full row height, with Undo |
| Copy pressed twice | Adds twice | Not checked | Added twice for quick adds and tracker food | Adds nothing the second time |
| Day-level menu | None on the diary | "+" and "..." at the top; contents not checked | "Day tools" sheet | Removed |
| Meal names | Settings, four taps deep | Not checked | A sheet on the diary | Removed |

Tap counts, emulator, same jobs: 200 g of rice, Volyume 6 taps and typing, MyFitnessPal 9 and typing; delete a food, Volyume one swipe and one tap with Undo, MyFitnessPal two taps without; copy a meal to tomorrow, 2 against 3. Speed is not compared: the PC was heavily loaded and Volyume's online search ran through a local stand-in.

Not done: any walk of Cronometer; the built result has not yet been seen on an emulator against the two screenshots.

**Update, 26 December 2026, after the founder's rulings (D330).** The diary was rebuilt as one list in the order added, with no meals shown, hold-and-drag reorder, calories and amount only on each row, one-tap add with Undo, swipe delete with Undo and "Copy yesterday" on an empty day. Grouping by numbered meal is a switch, off by default. Seen on the emulator in Dark: the list with five foods, the Undo toast after "+", the Delete panel on swipe, and a food moved by hold and drag. Not seen in Light after the last pass. Left open: long formal food names (the data holds no shorter name), the look of the lifted row while dragging, and a hold on the date that does nothing.

**Update, 26 December 2026, the day card (D331).** Benchmark: Cronometer's day summary, from the founder's own screens. What it does better: the day's energy and the macro targets are two tidy pages of the same size that you swipe between, with dots, where ours was a short card that opened into a taller one with two buttons, a percentage line and a fibre line. Changed: the card is two swiped pages (three rings, then four rows with bars), with arrows and dots, a colour for each macro shared by the Eaten ring and the bars, and nothing else on it; the allergies question is off the top of the tab and the date row reads Today alone. Seen on the emulator in Dark and Light: both pages, the swipe turning the page every time (fast, slow and short, each way) without changing the day, and the day still changing from a swipe beside the card. Not seen: an iPhone, an empty day, a day over target. Later the same day (D331 items 7 to 10): an empty day shows the same two pages; Find foods that fit what is left moved out of the card to a full-width button under Scan and Saved meals; the Today button under the date row was removed; the Training days row lost its last sentence. Seen on the Android emulator in Light.

### 3.25 The workout logger, 26 December 2026

Found: a thick amber outline around the live set row, added on 25 December from a misread comparison; an outline around the Guide tile; a prefilled weight of 40.823 kg (90 lb copied unrounded from last time). Changed: the live set is marked by the amber tick box only, as the founder approved; an unopened guide carries a small amber dot; prefilled and suggested weights are snapped to a loadable weight and history shows two decimals. Seen on the emulator in Dark: the tick box and the Guide dot. The weight change is tested but not seen on a device.

**Update, 26 December 2026, the weekly decision and the recovery week (D332).** Found, from the founder's own phone: after a good week the decision said to push and add sets while the same card said next week was his recovery week; it called week 7 of 8 "Week 4" (a count of weeks on the nutrition goal); and Train showed a fatigue notice from two lifts down while 25 of 34 were up. Benchmark: RP Hypertrophy for a block and its deload told as one account (named from the earlier rival walk; not looked at again for this change). Changed: the decision now knows the block and holds rather than pushes when recovery is next; it shows the block's week; the fatigue notice needs at least two main lifts down and more down than up and says how many of each; and the recovery week can be put off with Keep building on Train, taken back with Take recovery week, with the coach suggesting one when signs agree or after four added weeks. Seen on the Android emulator in Light with the clock moved to the last build week: the Train line, both buttons, the block going from 6 weeks to 7 and back, and the choice surviving a restart. Not seen: the decision screen and the fatigue notice with the new rules (tests only), Consistency with the choice on, Dark, an iPhone.

**Update, 26 December 2026, the exercise picker's filters (D333).** Found, from the founder's phone: two rows of muscle and equipment chips under the search box, most of each hidden off the right edge. Benchmark: Hevy and Strong, from the earlier walk's screenshots; both keep the choices off the list (a list behind a button per filter, and one filter page behind a header control). Changed: the rows are gone; a filter glyph in the header opens a Filters page with every muscle and equipment choice in view, and applied filters sit above the list with their own way off, as on the Community people list. Seen on the Android emulator in Light. Not seen: Dark, an iPhone, "Your equipment", a screen reader.
