# Stage 2 coverage checklist

LOC-764 (LOC-742 stage 2, piece 1). Source: `docs/design/volyume-feature-inventory.md` (LOC-753, baseline `a0ddcde28`), with the tab layout chosen by the owner (five tabs; Community from Today and Coach). Every screen, sub-screen, sheet, dialog and state in the inventory is assigned to **2a** (LOC-766, builder-sonnet-1) or **2b** (LOC-767, builder-sonnet-2). Safety flags: **S** safety, **G** privacy or consent, **E** engine output. Rows marked S or G draw today's behaviour only (S15): a builder takes strings and gates from the code and stops on any doubt.

Each cell says what the picture must show. "States" means the standard set where it applies: empty, loading, offline, failed save, calm mode, open ED flag, and the largest text size (2.0x, 360 wide). qa-haiku-1 ticks each row against the pictures.

## A. Shell and global (inventory section 0)

| Item | Piece | Must show |
|---|---|---|
| Five-tab bar, Community off the bar, dots | done in kit | `TabBar`, kit sheet; 2a shows it under every tab screen, 2b under Nutrition and Coach screens |
| Community entry on Today and Coach row | done in kit; 2a Today, 2b Coach | people icon with badge on Today; Coach row |
| Active-session mini bar | 2a | docked above the tab bar mid-workout, exercise and rest countdown |
| Biometric app lock screen | 2b | G; the lock over the app |
| Boot decision chain: splash, retry, "Could not open your data" | 2b | each of the three calm states |
| Deep links and notification routing | none (no picture) | recorded for the build plan: `volyume://progress` moves to the Progress tab |
| What's new sheet | 2a | the sheet over Today |
| Toast, AppAlert, BottomSheet, ScreenBoundary | 2b | calm toast, confirm dialog, error boundary page; sheet is in the kit |
| Sync status and offline | 2b | offline line, pending, failed-save toast on one tab each |
| Home-screen widgets, Live Activity, rest-timer notification | none (outside the app UI) | build plan only |

## B. Today (section 1) and Train (section 2), piece 2a

| Screen or state | Must show |
|---|---|
| Today home: next workout, Start workout, Morning weight, nutrition line, week rings, coaching rows, last workout | default; empty (no programme); loading; offline; large text; long and look-alike workout names |
| "Needs you" line (block finished, plan update, coaching decision, check-in, limitation, recovery week, re-entry, plan rebuilt note, nutrition phase) | S, E: one frame per kind that the code can produce |
| Next workout states: next, Week complete, Block complete, re-entry prompt, workout in progress, training completed | one frame each |
| Workout options sheet (S6) | named options from `HomeChangeWorkoutSheet` |
| Morning weigh-in prompt and sheet | S: normal; calm; open ED flag (S15 table); positive screening score |
| Plan rebuild choice and note sheet | E |
| Plateau note, friends trained today, offers (Set up coaching, injuries question, See who is training) | one frame each |
| Community unseen dot | badge on the Today icon |
| Train home: plan card, week bar, this week, volume strip, block card, Recent sessions, Your setup, Plans, Saved workouts | default; empty; long and look-alike programme names |
| Plan detail, Routine detail and editor, Exercise detail | one frame each; swap scope dialog |
| Manual builder, Plan library, Plan update (with dry run), Mesocycle builder, Block reflection | one frame each |
| Volume heatmap, Workout history (with clip delete), Workout summary, Build workout | one frame each |
| Active workout logger (set table, rest strip, keyboard bar, per-exercise history, notes, record line, finish, clip per set, skip or end early) | mid-session, finish dialog, PR moment, rest timer; large text |
| Share card, Clip camera | G, S: card without name, bodyweight or private notes; progress card withheld under calm or flag |
| Injuries and limitations: How you train, add wizard, Training considerations, Avoided movements (S7: lives on Train) | S, E: list, add, empty |
| Workout settings | one frame |

## C. Progress (inventory section 4, moved to its own tab), piece 2a

| Screen or state | Must show |
|---|---|
| Progress home: Strength (S12 line), Bodyweight, Training this week, Personal best, Recovery | default; calm: bodyweight withheld with calm insight copy, no photos row; open ED flag; large text |
| Lifts (LiftProgress), Exercise progress detail | trending up, bests, strength level; S13 units |
| Body metrics | S, G: normal; withheld under calm or flag |
| Progress photos and scans | S, G: normal; hidden under calm, flag or failed read |
| Recovery | per-muscle list, "4 muscles still recovering" |
| Consistency, Recaps, Year of lifts, Snapshots, Weekly story | one frame each (Snapshots is destructive, two-tap: G) |

## D. Nutrition (section 3), piece 2b

| Screen or state | Must show |
|---|---|
| Diary: date pager, summary, Log food and Scan, meals, Water, tools, offers, Trends and Settings rows | empty day (full panel, "Nothing logged yet"); full diary with several meals and many foods (compact summary, numbers); S4, requirement 1; large text; calm and open flag (S15: no reminder offer, no banking under flag) |
| Food search, Recent, Suggested, Favourites, sources | default; no results; offline |
| Barcode scan, Label scan (OCR), Add custom food | one frame each, including a miss and fallback |
| My recipes, Recipe builder, My meals | one frame each |
| Meal plan | S |
| Food insights (Nutrition trends) | S |
| Nutrition targets, Nutrition education, Dietary needs, Credits | S, E, G: targets with floors as the code shows |

## E. Coach (section 4), Settings (section 5), piece 2b

| Screen or state | Must show |
|---|---|
| Coach home: status, View coaching review, Weekly check-in panel, Community row, profile line (S8 "Account, settings and privacy"), setup rows, safety checks | default; empty (Set up coaching); check-in due; coaching decision; S7 injuries line only if recorded; positive screening score (neutral ledger) |
| Weekly check-in | S, E: the form and the confirm |
| Coaching decision (CoachOutput), Coach review, Weekly story link, Held history | S, E: what the coach saw, change, apply (floors), why |
| Goal and phase setup, Goal change summary | S, E |
| Goal lock consent, Wellbeing check (calm mode, Beat UK) | S, G: today's behaviour only |
| Methodology, Coaching setup | one frame each |
| Notification settings, Coaching reminders, Import, Debug log, Privacy policy | G |
| Settings landing and the 12 pages (Coaching, Display, Units, Your data, Snapshots entry, Privacy and legal, Account, Sign-in methods and new password, Profile, Help and about with FAQ, Community privacy) | G, S: Sign out and Delete account confirms drawn; Display page lists today's options |

## F. Community (section 6), piece 2b

| Screen or state | Must show |
|---|---|
| Community hub: Feed, People, Groups, You segments, gym challenge row, S14 dots | all four segments; new-count variant; empty |
| Join, Rules, Privacy, Training profile, Edit profile | G: consent record, sharing defaults as today |
| Profile of another person, Search, Find people, People list, Followers, Connections | G |
| Activity, Messages (list and conversation) | G |
| Compose post, Post and thread | G |
| Groups: create, browse, group, members, group chat | G |
| Dimension page and Board, Add a gym | G |
| Moderation queue | S, G |
| Gym challenge: join and board | G |
| Presence | "N people you follow trained today" line (also on Today) |

## G. Before the main app (section 7), piece 2a

| Screen | Must show |
|---|---|
| Welcome and Login | no guest mode; Apple, Google, email |
| Article 9 consent | G: blocks until ticked; layout only, order and gate unchanged |
| Start choice, Onboarding (8 steps, sex gate), Setup complete, Challenge join in setup | G, S: required fields block progress, no defaults |

## H. Not designed (inventory section 8)

Dormant billing screens (ProUpgrade, CascadeGate, Subscription, SubscriptionPolicy) and `paywallExcerpts.js` stay unregistered and undrawn: the product is fully free.

## Render rule for every row

Each picture at 412 wide and 360 wide, plus the largest text size (2.0x) at 360, once per screen; a changed screen re-renders only what changed.
