> **Banner added 2026-12-05 (F-393).** The cascade gate, trial, win-back and subscription rows below (`cascade_gate`, `trial_day3`, `winback`, `subscription_payment_failure`) describe the dormant billing design: the product is fully free since D137 (founder decision 2026-09-03) and none of them is laid. `subscription_expiring` and `coach_trial_ending` were removed from the code (F-042); nothing ever sent them. The rest of this document, the category enum, quiet hours, the push budget and the ED-flag suppression, is live.

# Notifications (locked)

Push, in-app, and email (where applicable) at v1. Locked 2026-05-23.

## Provider stack

- **Push (mobile):** Expo Push at v1 (free, already wired). Migrate
  to FCM/APNs direct if Expo Push hits limits or reliability drops.
- **In-app:** Custom banner/toast component in `src/components/`.
- **Email:** Not at v1 for client-facing flows (see MASTER 11.1).
  AMENDED 2026-10-17 by founder order ("email members advising them of new
  features ... send surveys"; decision "No consent to sign up ... they can
  unsubscribe in settings or link"): member news, offer and survey email
  exists, sent through Resend from the founder's private page, on by default
  with a Settings switch and an unsubscribe in every email, and NEVER sent
  while an ED flag is open or calm mode is on (server-side, fail closed).
  Spec: docs/member-email-2026-10-17/SPEC.md.
  Coach-facing emails from phase 2 launch via Postmark or SendGrid
  free tier.

## Principles

- ED-pattern flag NEVER fires via push or email. Surfaces in-app
  only. Reason: notifying someone about a possible eating disorder
  via push is the harm pattern.
- All push respects a quiet-hours window. Default 22:00 to 07:00
  local; user-configurable in Settings → Notifications and reminders.
- One notification per topic per day max. No drip campaigns.
- Every push has a clear unsubscribe path (single tap to disable
  the category).
- Locale-aware timing: notifications fire in user's local time, not
  server time.

## Categories

| Category | Channel | Default | User can disable |
| --- | --- | --- | --- |
| ~~Daily check-in reminder~~ | ~~Push~~ | ~~On~~ | ~~Yes~~ (struck: no `schedule*` function in `scheduler.js` ever creates this category and no screen offers a control for it; the product's check-in model is weekly, not daily. The only two live references left in the codebase are the enum declaration and its channel-map entry, both removed from `categories.js` in the same pass as this correction. (reconciled Campaign 24, shipped-code citation: `WAVE-F-FINDINGS.md` Documentation-truth finding 2)) |
| Weekly check-in reminder | Push | On | Yes |
| Cascade gate (day 19, 21) | Push + in-app | On | Push only |
| Subscription payment failure | Push + in-app | On | Push only |
| Subscription about to expire | Push + in-app | On | Push only |
| Sync error (persistent) | In-app only | On | No |
| ED-pattern lockout | In-app only | On | No |
| FFM-floor hold | In-app only | On | No |
| Weekly coach output ready | Push | On | Yes |
| Coach trial ending (coach side, v1.1) | Email | On | No |

### The rest of the live enum (recorded 2026-08-10, Campaign 4 docs-truth)

The rows above are the categories the 2026-05-23 lock enumerated (nine
live plus the struck phantom row; reconciled Campaign 24). The live enum in
`src/lib/notifications/categories.js` now holds **22** (reconciled Campaign
24 — was 23 before the phantom `daily_checkin_reminder` declaration was
removed from the enum). The thirteen below shipped after the lock and were never added here, so the
unsubscribe ledger was silent on more than half the product. Channels are
read from `CATEGORY_CHANNELS` in that file. The control column records the
control that actually exists today; it does not grant or remove any control,
and it does not resolve FR-5.

| Category | Channel | Default | User control today |
| --- | --- | --- | --- |
| Morning weigh-in (`morning_weight`) | Push | On (Pro) | Yes. Settings → Coaching reminders has a genuine on/off switch (restored under C14 — the earlier removal turned out to confuse the coaching input with the reminder). (reconciled Campaign 24, shipped-code citation: `CoachingRemindersScreen.js:473-481`, `:104-110`) |
| Evening weigh-in backstop (`evening_weight`) | Push | On (Pro) | None of its own. It rides the morning weigh-in schedule and self-suppresses once the day's weight is logged and under an open ED flag. |
| Training reminder (`training_reminder`) | Push | Off until enabled | Yes. Settings → Notifications and reminders → "Remind me to train", with a time picker. D142: laid as a bounded run of dated one-shots (about eight weeks), no longer an indefinite weekly repeat. |
| Meal-log reminder (`meal_log_reminder`) | Push | Off (opt-in) | Yes. Settings → Notifications and reminders → Meal reminders, one switch per reminder. D228 item 4 (2026-10-15): a bounded run of `MEAL_RUN_DAYS` dated one-shots per slot, re-laid at every launch; cancelled the moment a flag is raised (on the raising device and, by the pull, on any other device) and re-laid when it clears. |
| Year-of-lifts unlock (`year_of_lifts_unlock`) | Push | On | No dedicated control. Event push, budgeted. |
| Monthly recap (`monthly_recap`) | Push | On | No dedicated control. Event push, budgeted. |
| Trial day 3 (`trial_day3`) | Push + in-app | On | No dedicated control. Lifecycle push, budgeted. |
| Win-back (`winback`) | Push + in-app | On | No dedicated control. Lifecycle push, budgeted. Carried as founder question FR-5. |
| Partner cheer (`partner_cheer`) | Push + in-app | On | Yes. Settings → Coaching reminders → partner cheers. Downgrades to in-app only under an open ED/wellbeing flag. |
| Missed check-in follow-up (`checkin_missed`) | Push | On (Pro) | Yes. Settings → Coaching reminders → "Check-in follow-up". |
| Planned-meal confirm (`planned_meal_confirm`) | Push | On (Pro) | Yes. Settings → Coaching reminders → planned-meal reminders. D228 item 4: cancelled when a flag is raised and silent at foreground delivery under an open flag (`handler.js`). |
| Rest timer (`rest_timer`) | Push | On during a session | Not a scheduled push. A silent ongoing local notification presented directly during a workout; it ends with the set. |
| Getting-started nudge (`activation_nudge`) | Push + in-app | On | Yes. Settings → Notifications and reminders → "Getting-started nudges". |
| Welcome-back note (`return_nudge`) | Push | On | Yes. Settings → Notifications and reminders → "Welcome-back note". D142 addendum below. |

Rows reading "No dedicated control" are a record of the live state, not a
ruling that none is needed. Whether the unsubscribe principle at the top of
this document requires one for each is a founder question (FR-5); nothing
here changes that principle or answers it.

## Timing

| Event | Default time | Configurable |
| --- | --- | --- |
| Daily check-in reminder | 19:00 local | Yes |
| Weekly check-in reminder | Sunday 18:00 local | Yes (day + time) |
| Weekly coach output ready | Monday 09:00 local | Time only |
| Cascade day 19 (Pro winding down) | 10:00 local | No |
| Cascade day 21 (auto-downgrade fired) | 10:00 local | No |

Quiet hours always win. If a scheduled push falls inside quiet
hours, it shifts to the next available minute after quiet hours
ends.

## Copy

British English. No jargon-blocklist terms. **Voice (founder direction
2026-06-10): warm, human, welcoming and encouraging — like a good coach, not
a system alert.** No clipped commands or one-word fragments ("Done.", "Do
it."). Greet by first name where we have it (`, {First}` suffix, omitted
cleanly when unknown). Keep within ~80 chars where possible (push truncates),
but a warm, complete sentence beats a terse one that fits.

Source of truth for the shipped strings is `src/lib/notifications/scheduler.js`
+ `trainingReminders.js`; the payment-failure push lives in the
`play-billing-rtdn` / `_shared/appStore.ts` Edge Functions.

### Morning weight (rotates across the week)
```
Title: Good morning{, First}
Body:  Whenever you're ready, hop on the scales and log today's weight.
       (+ gentle variants: "A quiet weigh-in to start the day…", etc.)
```

### Weekly check-in reminder
```
Title: How has your week gone{, First}
Body:  A two-minute check-in is all it takes, and your coach uses it to
       plan your next week.
```

AMENDED 2026-09-26 (founder order, register D207: "We need a sweep and a
correction on any language like this. It needs to be understanding."): the
body read "... and your coach tunes next week around it." "Tunes ... around
it" is coach shorthand a person who has never trained cannot say back. The
meaning is unchanged; the same amendment is recorded in
COACHING_VOICE_SYNTHESIS_LOCKED.md, Surface 6.

### Training day reminder
```
Title: Today's a training day
Body (plan known):  Your {Plan} plan is on today. Enjoy it whenever it
                    suits you.
Body (fallback):    You've got a session on for today. Enjoy it whenever
                    it suits you.
```
The body names the active PLAN by its stored name verbatim (matching
`src/lib/planDisplay.js`), never a specific routine: plans rotate round-robin
(decision D5), so a weekly repeating notification cannot know which routine
will be next on a future date. The plan-agnostic fallback is used when no plan
is active or the name can't be resolved. The named form runs a little over the
~80-char target (a deliberate warmth-over-terseness choice the convention
allows); the WHOLE body is capped at 90 chars, and a plan name long enough to
overrun that falls back rather than truncate in the tray. The name is read back
from the persisted active plan on activation, so it can never diverge from the
Plans tab. The body is (re)resolved whenever reminders are scheduled and
refreshed on plan activation (`buildTrainingReminderBody` /
`scheduleTrainingReminders` in `trainingReminders.js`, hook in
`database.activatePlanWithBlock`). Title unchanged. Added 2026-07-03 (Wave A
C12).

### Cascade day 19 (trial winding down)
```
Title: Your free Pro trial ends in two days
Body:  Hope you've been enjoying it. Have a look at your options whenever
       you're ready.
```

### Cascade day 21 (auto-downgrade fired)
```
Title: You're back on the free plan
Body:  Everything you've logged is safe and waiting. You can go Pro again
       any time.
```

### Subscription payment failure
```
Title: Your payment didn't go through
Body:  No worries, it happens. Update your billing in [the App Store /
       Google Play] to keep your Pro features.
```

### Weekly coach output ready
```
Title: Your coaching for the week is ready
Body:  Have a look at what's changed for you this week, and the thinking
       behind it.
```

### A year of lifts (anniversary)
```
Title: A whole year of lifts
Body:  What a year. Your wrap-up is ready, swipe through it on the
       Coach tab.
```
(AMENDED 2026-10-22, D231 app layout rework batch 4: "Progress tab" became
"Coach tab" because the Progress tab was removed and its rows live on Coach.
The tap still opens Year of lifts directly.)
(APPLIED 2026-11-30, D232, owner-approved on LOC-742, step S3-3: with the redesign's five
tabs Progress is a tab again, and the body names the Progress tab, with the tap opening
Year of lifts in it. The wording is tied to the one redesign flag
(`src/lib/redesign.js`, off as shipped): flag off the body is the one above ("Coach tab")
and the tap opens Year of lifts in the Coach tab; flag on the body reads "swipe through it
on the Progress tab." and the tap opens Year of lifts in the Progress tab. The body is built
in `src/lib/notifications/yearOfLiftsCopy.js` (used by `scheduler.js`) and the route in
`notificationRoute.js`, so the words and the destination always change together.)

## Implementation

Files. The module has grown well past the five this section originally
listed; the list below was corrected on 2026-08-10 and is the live contents
(23 modules plus `__tests__/`):

```
src/lib/notifications/
├── index.js                   -- public API: schedule(), cancel(), getCategories()
├── categories.js              -- the category enum + channels
├── scheduler.js               -- the scheduling helpers
├── quietHours.js              -- the time-shift rule
├── permissions.js             -- request / status helpers
├── budget.js                  -- the push budget (addendum below)
├── channels.js                -- Android notification channels
├── handler.js                 -- foreground presentation + suppression
├── listeners.js               -- receive / response listeners
├── notificationRoute.js       -- tap destination resolution
├── preferences.js             -- per-category SQLite rows (migration 044)
├── pushToken.js               -- Expo push token registration
├── telemetry.js               -- sent / tapped / failed events
├── activeWorkout.js           -- the ongoing workout notification
├── restTimerActions.js        -- rest-timer action buttons
├── restEnd.js                 -- the end-of-rest alert
├── restForeground.js          -- foreground rest handling
├── trainingReminders.js       -- the training reminder schedule
├── trainingHabitSchedule.js   -- learned training days
├── missedCheckin.js           -- missed check-in follow-ups
├── plannedMealConfirm.js      -- planned-meal confirm nudge
├── partnerBeats.js            -- partner cheer delivery
└── winbackContent.js          -- win-back copy
```

Database:
- `notification_preferences(user_id, category, enabled, time_pref)`
  table. RLS scoped to user_id. Synced via the registry.

## Behaviour on tier transitions

When a user transitions to `free`, Pro-tier-only categories
(differential paywall reminders, refeed prescriptions in Complete
context) silently disable. No "you lost this notification" message.

When upgrading, they re-enable to their previous user setting (or
default if never set).

## Permissions

Asked once at onboarding screen 11 (locked in
`ONBOARDING_SEQUENCE_LOCKED.md`). If user denies, the app still
works; notifications just go to in-app only.

If user later wants to enable push, You → Notifications has a
"Open system settings" CTA (we can't re-prompt in-app per platform
rules).

## Telemetry

Every push send and tap emits:

```js
{
  event: 'notification_sent' | 'notification_tapped' | 'notification_failed',
  category: 'daily_checkin' | ...,
  scheduled_for: '2026-05-23T19:00:00+01:00',
  delivered_at: '2026-05-23T19:00:05+01:00',
  tapped_at: '2026-05-23T19:02:11+01:00' | null,
  device: 'ios' | 'android',
  expo_status: 'ok' | 'error' | 'DeviceNotRegistered',
}
```

Aggregated daily in `engine_telemetry_daily`:
- Send rate per category
- Open rate per category
- Failure rate
- Quiet-hours-deferred count

## Acceptance check

- Push permission prompt appears on onboarding screen 11.
- A test push fires at 19:00 local on a test device.
- A scheduled push at 23:00 local shifts to 07:00 next day.
- Disabling "Daily check-in reminder" from You → Notifications
  cancels the schedule on next sync.
- Tapping a cascade day-14 push routes to the cascade gate screen.

---

## ADDENDUM (SHIPPED) — push budget reconciliation (2026-06-12)

**Status: SHIPPED** (corrected 2026-08-10; the heading and status line said
PROPOSED long after the build landed). Live in
`src/lib/notifications/budget.js`, consumed by `scheduler.js`. Original
authority: deep-audit decision 5, `_FOUNDER-DECISIONS-2026-06-12.md`; gap G6
in the competitive audit. The locked body above predates several shipped
push types; this section reconciles the full inventory and adds a
global budget. New pushes ship only within this budget.

### Full push inventory

| Push | Category (code) | Class | Trigger | Frequency cap |
| --- | --- | --- | --- | --- |
| Morning weight | `morning_weight` | Habit | Recurring, every morning at the user's hour (default 07:00) | 1 per day |
| Training day reminder | `training_reminder` | Habit | Recurring on the user's chosen training days (default 08:00) | 1 per day |
| Weekly check-in reminder | `weekly_checkin_reminder` | Habit | One-shot per week on the user's check-in day; skipped when already checked in | 1 per week |
| Trial day-3 moment | `trial_day3` | Event | Trial start + 3 days, 10:00 | Once per trial |
| Cascade gate, trial winding down | `cascade_gate` | Event | Trial end minus 2 days (day 12 of 14), 10:00 | Once per trial |
| Cascade gate, downgrade fired | `cascade_gate` | Event | Trial end day (day 14), 10:00 | Once per trial |
| Weekly coach output ready | `weekly_coach_ready` | Event | Laid at check-in submit; next Monday 09:00 | 1 per week |
| Monthly recap | `monthly_recap` | Event | First qualifying app open of the new month | 1 per month |
| Year of lifts | `year_of_lifts_unlock` | Event | 365 days since first workout | Once ever |
| Win-back | `winback` | Event | Lapse + 30 days (or stated return window); 180-day floor across episodes | 1 per churn episode |
| Partner cheer | `partner_cheer` | Event | Partner sends a cheer; in-app toast when foregrounded | 1 per topic per day (locked principle) |
| Missed check-in, same evening (NEW, OPP-C03) | `checkin_missed` | Event | 20:00 local on a missed check-in day (Pro only) | 1 per missed episode |
| Missed check-in, value follow-up (NEW, OPP-C03) | `checkin_missed` | Event | Check-in time + 48 hours, same episode (Pro only) | 1 per missed episode |
| Payment failure | `subscription_payment_failure` | Transactional | Server push from the Play Billing RTDN webhook | Per store event |
| Subscription expiring | `subscription_expiring` | Transactional | Server push | Per store event |

No streak-milestone push exists at v1 (streaks surface in-app only).
ED-pattern lockout, FFM-floor hold and sync errors remain in-app only,
never push, as locked above. Safety and consent surfaces never use
push, full stop.

### Global cap

- **At most 2 event-class pushes per day, and at most 8 per week.**
- Habit reminders (morning weight, training day, weekly check-in) sit
  outside the event cap: the user schedules them, each is capped at
  one per day (check-in one per week), and each self-suppresses at
  delivery once the action is already done. Counting them inside the
  event cap would mean a user training five days a week could almost
  never receive any event push, including the trial-end gate.
- Transactional pushes (payment failure, expiring) are server-sent
  store-state notices and are exempt; they cannot be locally budgeted.
- The cap is enforced on the pending local schedule by
  `src/lib/notifications/budget.js`; every event push must request a
  slot through it before scheduling.

### Collision priority (highest first)

(reconciled Campaign 24, shipped-code citation: `src/lib/notifications/budget.js:43-58`
`EVENT_PRIORITY` — the list below was 8 items and missed two shipped
additions, `activation_nudge` (S6) and `planned_meal_confirm` (F3), both
already documented as shipped elsewhere in this file but never folded into
this summary table)

1. `cascade_gate`
2. `weekly_coach_ready`
3. `activation_nudge`
4. `checkin_missed`
5. `trial_day3`
6. `winback`
7. `year_of_lifts_unlock`
8. `monthly_recap`
9. `planned_meal_confirm`
10. `partner_cheer`

**Collision rule:** when a day (or week) is at cap, higher priority
wins. An incoming push that outranks the lowest-priority push already
laid for that day takes its slot and the loser is dropped, not queued
to a worse day. An incoming push that does not outrank anything is
itself dropped. Equal priority never evicts. Drops and evictions are
recorded as `notification_failed` with reason `budget_capped` /
`budget_evicted` (existing event name, no new telemetry events).

### Global suppression rules (unchanged, restated)

- An open ED-pattern flag suppresses the weight- and food-adjacent pushes
  at schedule time (weigh-ins, meal reminders, planned-meal confirm, missed
  check-in, activation and return nudges) and at delivery where the app is
  foregrounded (weigh-ins, meal reminders, planned-meal confirm, missed
  check-in, activation). D228 item 4 (2026-10-15): a raise also CANCELS the
  weigh-in sets, the meal run and the planned-meal confirm already in the OS
  queue, on the raising device and on any device that pulls the flag. Calm
  mode is read only by the return nudge, the dormant win-back and the
  monthly recap's copy; it cancels nothing (founder choice, D228). Silence is the respectful
  behaviour. The flag itself never fires via push.
- Quiet hours always win, as locked above.
- One notification per topic per day, as locked above.
- Every user-facing category keeps a disable path. The new
  `checkin_missed` category has a toggle in Settings → Coaching
  reminders (default on, Pro only).

### Missed check-in copy (NEW, OPP-C03)

Shame copy is banned: "you missed" never appears. Both pushes are
single-shot per missed episode, ED-flag suppressed, quiet-hours
shifted and budget-gated.

```
Same evening (20:00 local on the check-in day)
Title: Your check-in is ready when you are{, First}
Body:  Your check-in data is ready to review. It takes about two
       minutes.

+48 hours (value-led, from data the engine already has)
Title: Your weekly trend is ready{, First}
Body:  Tap to see how the week compares, whenever suits you.
```

## Addendum: rest-finished alert (founder decision 2026-07-01, Wave 1 A2)

A new local notification, `rest_end`, fires once when an active rest timer
reaches zero (`src/lib/notifications/restEnd.js`, channel `rest-alerts`,
HIGH + sound on Android; a plain scheduled alert on iOS).

Recorded deviations from the rules above, accepted by the founder:

- **Quiet hours do not apply.** The user started this rest seconds earlier,
  mid-session; shifting or dropping the alert would recreate the silent-rest
  bug it exists to fix. It can only ever fire within a couple of minutes of a
  deliberate user action.
- **The push budget does not apply**, for the same reason: it is session
  feedback, not outreach, and cannot fire outside an active workout.

Rules that DO apply, unchanged:

- Clear disable path: an in-app toggle in Settings → Workout & units
  ("Rest finished alert", default on, takes effect immediately, including
  mid-rest). The Android channel toggle also works.
- Weight-free, calm copy; nothing ED-adjacent rides this surface, so the
  ED-flag suppression rules are not implicated.
- Foreground delivery is suppressed (the in-app timer owns the moment); the
  alert is cancelled on skip, adjust, session end and sign-out.

## ADDENDUM (SHIPPED) — early-activation nudge (S6, 2026-07-03)

**Status: SHIPPED** (corrected 2026-08-10; the heading and status line said
PROPOSED long after the build landed). Live as `CATEGORY.ACTIVATION_NUDGE`
in `src/lib/notifications/categories.js`, budgeted in `budget.js`, scheduled
in `scheduler.js`, with its one-tap disable in Settings → Notifications and
reminders. A re-engagement lever for the
highest-churn moment: a brand-new user who stalls short of the activation
threshold (< 3 completed sessions in their first 14 days = ~3-4x churn). Founder
calls on record: broadest scope (0-session cold-start + the 1->2 and 2->3
stalls), tier-blind, retention-first priority.

- **Category:** `activation_nudge`. Channels: push + in-app.
- **Stages (by completed-session count in the window):** 0 -> cold_start
  (anchor = account creation + 3 days); 1 -> stalled_1 and 2 -> stalled_2
  (anchor = last session + 4 days). At most one pending per user; each fires at
  most once (anchored fire dates make a past slot never re-lay). Hard stop at
  day 14 + 3 grace; an elapsed window is never chased (no lapseDetect hand-off).
- **Reach:** the PUSH covers all three stages (the only channel that reaches a
  gone-quiet user). The in-app Home BANNER covers the two stall stages only
  (welcomeCard already owns the 0-session in-app moment); it slots below the
  coaching/recovery banners but above the free-tier upsell lines.
- **Tier:** tier-blind (free + trial). Activation is a free action. A deliberate
  deviation from other levers' Pro-only gating.
- **Budget priority:** in EVENT_PRIORITY directly above `checkin_missed` (a
  brand-new user's activation outranks an engaged user's missed check-in on a
  rare collision day). Fully budgeted like every event push.
- **ED / quiet hours / one-per-topic:** suppressed under an open ED/wellbeing
  flag at BOTH schedule and delivery time; the banner also fails CLOSED on a
  failed flag read. Quiet hours always win. Budget + one-per-topic-per-day
  apply. No shame copy ("you missed" / "behind" / streaks are banned).
- **Disable:** one-tap toggle in You -> Notifications -> Getting started
  (`activationNudgeEnabled`, default on, all tiers). The Android channel toggle
  (coaching reminders) also works.
- **No migration, no new dependency, no native rebuild.** Reads the existing
  `workouts` table + the account-creation date from the session; telemetry
  rides the existing `notification_sent/_tapped/_failed` events (counts/flags
  only, never a session date, weight or any body value).
- **Timing defaults** (4-day stall gap, 3-day grace) are reasoned first cuts,
  tunable once `notification_sent/_tapped` telemetry accumulates.

### Copy (voice sign-off required)
```
cold_start push:  Ready when you are{, First}
                  Your plan is set up and your first session is waiting. Start
                  whenever it suits you.
stalled_1 push:   One session down{, First}
                  Your next session is ready in your plan whenever you are.
stalled_2 push:   Two sessions in{, First}
                  One more and this starts to feel automatic. Your plan is ready
                  whenever you are.
cold_start banner:Your plan is ready / Your first session is set up and waiting.
                  Start whenever it suits you.
stalled_1 banner: You've made a start / A second session is what turns a first
                  one into a habit. Your next one is ready in your plan whenever
                  you are.
stalled_2 banner: You're nearly there / That's two done. A third is what makes
                  the habit stick.
```

## ADDENDUM (SHIPPED) — bounded training horizon + welcome-back note (D142, 2026-09-04)

**Founder decision.** Asked at the D141 closure how the training reminder
should behave for a user who stops opening the app: A bounded horizon, B a
calm return push after 21 days, C both, D leave it. Founder: **C**.

**The problem this closes.** The training reminder was an OS-level WEEKLY
REPEAT, so it was the only push that still reached a fully lapsed user,
and it could not adapt without the app running (no background execution
exists). A user gone for months kept receiving the days and plan name
baked in at their last session, for ever; and there was no designed return
path at all once billing-based win-back went dormant on the free product.

**Part 1: bounded training horizon (`trainingReminders.js`).**
- Laid as dated one-shot DATE triggers on the habit days across
  `TRAINING_HORIZON_DAYS = 56` (eight weeks), capped at
  `TRAINING_HORIZON_MAX_ONESHOTS = 28` so the run sits inside iOS's
  64-pending ceiling alongside the weigh-in horizon (28) and the event
  pushes. 28 covers eight weeks at three or four days a week and shortens
  gracefully for denser habits.
- Re-laid at launch (`restoreNotifications`), on the weekly foreground
  top-up (`refreshWeighInHorizonIfStale` goes through the same restore),
  on every foreground habit refresh (D17) and at plan activation. An
  active user's experience is unchanged; a genuine return restores the
  cadence at once; a user who never returns stops being pinged after the
  horizon runs out.
- Identifier `volyume_training_day_<jsDay>_<yyyymmdd>`; the group prefix is
  unchanged so `cancelTrainingReminders` clears the whole run.
- Same copy, same toggle, same time picker, same quiet-hours shift.

**Part 2: the welcome-back note (`CATEGORY.RETURN_NUDGE`, `return_nudge`).**
- **Mechanism.** Laid AHEAD for `RETURN_NUDGE_ABSENCE_DAYS = 21` days at
  10:00 local (quiet hours shift it), and re-laid (cancel, then lay) on
  every launch and on every foreground (self-throttled to once per six
  hours). While the user keeps opening the app the fire date keeps moving
  away and it never fires. It fires exactly once, only after three weeks
  without the app being opened. Nothing chases it: the next lay happens
  only when the app runs again.
- **Gates, each fail-closed where a read can fail:** the user's toggle
  (`returnNudgeEnabled`, default on); an established user only (at least
  one completed workout AND an active plan; a brand-new user is the
  getting-started nudge's domain and its window hard-stops on its own);
  never under an open ED/wellbeing flag (unreadable flag = suppressed);
  never under calm mode (unreadable wellbeing value = suppressed); the push
  budget can refuse it; one fixed identifier so it can never stack.
- **Channel:** push only. There is no in-app half: once the user is back,
  the plan card says it all.
- **Budget priority:** in `EVENT_PRIORITY` directly below `checkin_missed`
  and above the lifecycle/recap pushes.
- **Route:** Home (the session hero and "Start workout").
- **Disable:** one-tap toggle in Settings → Notifications and reminders →
  Getting started card → "Welcome-back note".
- **Copy (voice: calm, no shame, no streaks):**
  ```
  Your plan is still here
  Whenever you are ready, your next session is waiting for you. Nothing has been lost.
  ```
- **No migration, no new dependency, no native rebuild.** Reads the
  existing `workouts` and `programmes` tables; telemetry rides the existing
  `notification_sent/_tapped/_failed` events (counts and flags only).
- Tests: `src/lib/notifications/__tests__/returnNudge.test.js`,
  `NotificationSettingsScreen.returnNudge.guard.test.js`,
  `notifications.trainingReminders.test.js` (horizon),
  `trainingHabitSchedule.contract.test.js`, `campaign14.routingTruth`.

## ADDENDUM (SHIPPED) — no repeat prompt once the requirement is met (D215, 2026-10-02)

Founder order 2026-10-02, verbatim: "Also notifications. If I've already
entered my weight in the day we shouldn't be asking for it again as a
notification later in the day ensure there's no repeat notifications when
the requirement has already been satisfied".

**The problem this closes.** The foreground handler stood a prompt down only
while the app was open. A weigh-in prompt laid at launch for 19:30 fired at
19:30 whatever happened in between, so a person who weighed in at 07:30 was
asked again that evening. The same held for the training-day reminder after
a finished session, the meal reminder after the meal was logged, and the
check-in reminder after the week's check-in. Nothing in the app runs in the
background, so the fix acts at the two moments the app IS running: when the
thing is done, and when the prompts are laid.

**Rule.** A reminder never asks for something already done. Every daily or
weekly requirement now has three defences, all SUBTRACTIVE: each can only
cancel or skip a prompt, never add one, so nothing here weakens an ED-safety
suppression, quiet hours or the push budget.

1. **On the deed** (`src/lib/notifications/standDown.js`). The device-truth
   write that satisfies the requirement stands the prompt down: it reads the
   OS's pending requests and cancels the ones that ask for that requirement
   on that day. The hooks are fire-and-forget inside the writes, lazy-required
   and caught, so a notifications failure can never touch the write.
2. **At lay time.** Every scheduler that lays dated prompts asks the one
   "is it done today" read for its requirement first and does not lay
   today's prompt when the answer is yes.
3. **At delivery** (the foreground handler, unchanged for weight, training
   and check-in; the meal branch gains the logged-slot check).

**Per requirement.**
- **Weigh-in.** `database.logMorningWeight`, when a weight is written for
  today, cancels today's morning and evening prompts. A weigh-in entered for
  a past day changes nothing. `scheduleMorningWeightNotification` and
  `scheduleEveningWeightReminder` skip today's one-shot when
  `isWeighInSatisfiedToday` (the canonical morning_weights row for today
  holds a weight, the handler's own rule). The identifiers keep their horizon
  index (`_2` to `_14` when today's is skipped), so the cancel loops still
  clear the run.
- **Training day.** The two completion writes (`updateWorkout` carrying
  `isCompleted`, and `finishWorkoutWithSessionResolution`) cancel the
  reminder for the session's own START day: a session that ran past midnight
  counts for the day it started, the handler's rule, so there is one
  definition. `scheduleTrainingReminders` filters today's date out of the
  horizon when `isTrainingSatisfiedToday` (a completed workout that started
  today).
- **Meal slot.** `food/db.logFoodEntry` (a real row; planned scaffolding
  never counts) and the two planned-meal confirms re-lay the meal reminders
  from the stored preference through `scheduleMealReminders`
  (`relayMealRemindersFromPrefs`, serialised and coalesced so several foods
  logged in quick succession produce one pass). `scheduleMealReminders` lays every
  slot as a bounded run of `MEAL_RUN_DAYS = 7` dated one-shots (D228 item 4,
  2026-10-15; `volyume_meal_reminder_<slot>_d<n>`, each naming its day): a
  slot already logged today, or whose time has passed, starts tomorrow; a
  slot still ahead starts today. There is no daily repeat any more, so a
  phone left closed runs out of meal prompts after the run, and a flag
  raised on this device or pulled from another cancels the run at once
  (with a post-lay re-read in the scheduler, so a flag that opens while the
  run is being laid takes it back down). The dated horizons (weigh-ins 28,
  training up to 28, meals up to 21) can total about 77 against iOS's
  64-pending ceiling; iOS keeps the soonest-firing 64, so the far training
  tail is what a full budget loses, and every launch re-lays the lot. The foreground handler also stands a meal reminder down once its
  slot holds a real entry today (new branch; the ED branch is unchanged and
  still runs first). The planned-meal confirms also re-run
  `schedulePlannedMealConfirm`, so the 20:00 confirm nudge goes when the
  last planned meal of the day is marked eaten.
- **Weekly check-in.** `database.saveWeeklyCheckin`, for a real check-in
  (one carrying an energy score; a workout's sleep-only row is not one),
  cancels THIS week's check-in reminder and every missed-check-in follow-up.
  A reminder already laid for next week is next week's business and stays.
  `scheduleNextCheckinReminder` already skipped the week at lay time.

**Mechanics.** Every dated request now carries `data.dayKey`, the local day
it fires on (dayKey.js), and a meal request carries `data.slot`; the
stand-down matches on type, day and slot, never on the OS's trigger shape. A
request laid by an older build without a dayKey is matched by its date
trigger (the launch re-lay replaces those on the first run of this build). A
repeating trigger carries no day and is never matched. Every "is it done"
read fails OPEN to "not done": a read failure lets a prompt through, never
silences one the person opted into.

**Unchanged.** Copy, times, toggles, quiet hours, the push budget, the
ED-flag and calm-mode suppressions, the tier gate (moot while the product is
free), the 14-day weigh-in and 56-day training horizons, every identifier
prefix.

**Changed under D228 item 4 (2026-10-15).** The meal reminders were unbounded
daily repeats for a person who stopped opening the app; they are now a
bounded dated run (`MEAL_RUN_DAYS`), like the weigh-ins. Deleting today's
weigh-in still does not re-lay that day's prompts until the next launch.

**Tests.** `src/lib/notifications/__tests__/standDown.test.js` (matching,
the scoped stand-downs, the reads and their fail-open posture),
`standDown.schedulers.test.js` (the lay-time skips through the real
schedulers, the meal run, the coalesced re-lay, the day keys),
`standDown.wiring.guard.test.js` (the deed hooks at source),
`src/lib/__tests__/standDown.deedHooks.test.js` (the hooks fired by the
real `database.js` and `food/db.js` writes on an in-memory SQLite), the meal
cases in `notifications.handler.test.js`; re-anchored:
`notifications.scheduler.test.js`, `campaign10h.mealReminderRestore.test.js`.
