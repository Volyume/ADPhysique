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

### 3.3 Everyday frames (full account), dark and largest text

Evidence: Frame. The 109 full-account frames read as one product: one header pattern, one card surface, one
primary button per screen, section headings and rows aligned. At the largest text size the headings, rows and
figures wrap instead of cutting off on the screens reviewed so far. Detailed per-area notes follow as each area is
walked.

## 4. Journeys

To be filled: each of the 12 journeys with its steps, tap count, what was found and what changed.

## 5. Decisions left for the founder

None yet. (Anything that would need the coaching engine, safety system, SCOFF, a schema change or a product
decision is recorded here, not asked mid-work.)

## 6. What needs a real phone or an emulator

- Every gesture: swipe between exercises, swipe to delete, long-press menus, pull to refresh.
- The keyboard: which keyboard opens, Next and Return, whether a field or a toast is hidden behind it.
- Haptics, transitions, reduce-motion behaviour.
- Speed: launch, scrolling, search as you type.
- Safe areas, notches, the Android back button, small and large screens.
- TalkBack and VoiceOver reading order.
- Notifications, permissions sheets, the share sheet, the camera.
