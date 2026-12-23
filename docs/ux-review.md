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

To be filled per area with: the named app, what it does better than Volyume in specifics, and what was done about
it inside the existing design. (Collected from the research already in `docs/` first, so nothing is claimed from
memory.)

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

Status: ruled (D255); fix queued.

### 3.2 Cluster 2: entering and correcting things (audit of every field, form, save and prompt)

Evidence: Code (`ux-audit-input`, 57 rows, each ruled by the lead). Status: ruled; fixes queued as W2 (Train),
W3 (food, weigh-in, check-in, shared parts), W4 (Community forms).

Checked and found sound, so left alone: decimal commas are accepted wherever a weight or gram is typed; the logger,
sign-in and new-password fields have the right keyboard, autofill and Return behaviour; one-tap food logging, the
plate, quick add, copy yesterday, Today's weigh-in, check-in submit and message send all guard against a double tap
and answer visibly; permissions are asked at the point of use and once.

### 3.3 Cluster 3: joined-up, speed, trust and finding your way (audit that follows each fact from writer to reader)

Evidence: Code (`ux-audit-joined`, 28 rows, each ruled by the lead). Status: ruled; fixes in hand.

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
| Joined-up | Meals per day asked twice with separate storage | Nutrition targets, Meal builder | The builder starts from the Diary's value |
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

### 3.4 Everyday frames (full account), dark and largest text

Evidence: Frame. The 109 full-account frames read as one product: one header pattern, one card surface, one
primary button per screen, section headings and rows aligned. At the largest text size the headings, rows and
figures wrap instead of cutting off on the screens reviewed so far. Detailed per-area notes follow as each area is
walked.

## 4. Journeys

To be filled: each of the 12 journeys with its steps, tap count, what was found and what changed.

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

## 6. What needs a real phone or an emulator

- Every gesture: swipe between exercises, swipe to delete, long-press menus, pull to refresh.
- The keyboard: which keyboard opens, Next and Return, whether a field or a toast is hidden behind it.
- Haptics, transitions, reduce-motion behaviour.
- Speed: launch, scrolling, search as you type.
- Safe areas, notches, the Android back button, small and large screens.
- TalkBack and VoiceOver reading order.
- Notifications, permissions sheets, the share sheet, the camera.
