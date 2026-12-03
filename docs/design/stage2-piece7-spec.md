# LOC-864 gap list (piece 7: Train and programme management)

Base: round 1 integration head `cd8fea28f` (LOC-878; carries pieces 1, 3, 4, 5). Branch `LOC-864-...` reset to that head before any edit (no commits of mine were lost: the branch was clean at `541118a9e`). Written before the first code commit.

Sources read: approved `TrainHome.js` (tag `loc742-samples`), owner brief section 3 and 10, piece-map "Piece 7", register rows and `volyume-fixes-register-evidence.md` for each row, production `src/screens/PlansScreen.js` (the Train tab, 2,891 lines) and the screens named in the rows (read by an agent, claims below carry file:line from that read; the PlansScreen lines I read myself).

**Not checked at this point:** the owner's "before" screenshots 09 and 10 (I rely on the brief's description of them); the comparison JPGs `compare-train*.jpg` (the approved code is the source for the frame; the pair sheet at hand-off puts the render beside the approved frame).

## (a) Elements of the approved Train frame (`TrainHome.js`)
1. Tab header "Train".
2. Eyebrow "Active programme" with a 44 dp "Programme options" (...) button that opens a sheet: View full plan, Adjust training plan, Archive plan.
3. Programme name as the subject (two-line clamp, look-alike distinguisher).
4. Week row: "Week N of M" (label) and "N workouts per week" (muted).
5. Segment bar: block progress through the actual block (done segments, current segment).
6. "Workouts" section head with a subordinate "View full plan" link.
7. Workout sequence in one grey panel: each workout a row with a status mark (done, next, to do), name and detail, tap opens the workout.
8. Full-width primary "Start workout" (play icon).
9. One compact "Volume" row ("Weekly sets per muscle") opening the volume screen.
10. "Recent sessions" with "All sessions" link; compact rows: name, date/duration/sets detail; only the newest has a subdued "Repeat".
11. "Saved workouts" section: rows with exercise counts.
12. "Manage programme": one entry per destination, own name each: Adjust training plan, Training blocks, Plan library, Create your own, Previous plans, Archived plans, Injuries & limitations.
13. Empty state (no programme): "Choose your programme" with one action, then Plans (Plan library, Create your own) and Your setup (Injuries & limitations).
14. Loading skeleton; active-session mini bar (shell, not this screen).

## (b) Capabilities of the current production screen, and where each lands
| Current capability (file:line) | Destination in the new layout |
|---|---|
| Active badge, plan "..." menu: View plan, Set active, Move to folder, Start this plan again (PlansScreen 1239-1295) | Badge removed (owner brief). "Programme options" sheet from the eyebrow row keeps all four, plus "Adjust training plan" and the new "Switch plan" (F-153). Same handler. |
| Plan name ClampedName with siblings (1502+) | Subject role, same ClampedName |
| Workout count line; Training style line (`active-plan-style`) | One muted detail line under the name: "N workouts per week" and the style, no separate counter |
| Block position with InfoTooltip `BLOCK_DEFINITION`; recovery week and "Block finished" wordings | Week row text kept (all three wordings) with the info control; segment bar below it |
| Peak-week note (FB-04) | Attention line under the bar, same condition |
| PlanWeekCard: seven day cells, "1 of 4", next name | Replaced by the sequence panel (completed, next, upcoming from `resolveProgrammePosition.sessions`) and a "N of M done" detail. Weekday cells are dropped (owner brief: no fixed-day implication). No-plan "N sessions so far this week" shown only above zero (F-156) |
| Start next workout / Do another session (week complete) / View plan | One full-width "Start workout" (week complete: "Do another session", same destination); "View full plan" is the subordinate section link |
| VolumeStrip card with legend and "no muscle with too few sets" line | One Volume row to `VolumeHeatmap {windowWeeks:1}` (detail stays on its own screen; the statement is piece 2's ruling and is not drawn on Train) |
| Block advisor card: headline, body, review heads-up, programme verdict, signal chips, next-block headline/body, ledger story, adjust preview, glossary tooltip, two decision options with Suggested flag, secondary "Change my training setup", "See what this block showed", early-deload Got it, snooze links, heads-up Got it | One compact panel: headline, one-line body, the decision options as two rows with three lines each, and a "See why" sheet holding the verdict, signals, ledger story and adjust preview. Every handler (`handleRestartPlan`, `handleSnoozeBlock`, block review and receipt sheets) is unchanged |
| Recent sessions: RecentSessionCard x3, Repeat on newest, All sessions outlined button | Compact rows (name, date, duration, sets), subdued Repeat on the newest, "All sessions" as the section link; same WorkoutSummary params and Repeat flow |
| Your setup: Adjust training plan, Injuries & limitations (live summary), InjuryLines | Manage programme rows; the live summary stays as the row detail; InjuryLines kept under the rows with the same conditions |
| Plans: Pick from the plan library (only with a plan), Create your own, Past blocks | "Plan library" row in both states (F-155), "Create your own", "Training blocks" (F-152) |
| Previous plans collapsed section, folders (rename, delete, move, expand), Set active, per-row options | Manage row "Previous plans" with count opens the same list in place (folders, Set active, options kept) |
| Archived plans collapsed section, Restore | Manage row "Archived plans" with count, same list and options |
| Saved workouts: Start, Routine options (Edit, Delete) | Saved workouts rows: row opens the options sheet (Start, Edit, Delete), subdued Start action on the row |
| No-plan EmptyState: Start with a plan, Browse plans, block sentence | Approved empty block with the same two actions ("Start with a plan" primary, "Browse plans" is the Plan library row) |
| Load-error EmptyState with Retry | Kept as the approved empty block with Retry |
| Skeleton, pull to refresh, tab-press scroll to top, `postSetupOpen` hand-off, loadData race guards | Kept unchanged |
| Sheets: PlanPreviewSheet, seed receipt, next-block review, folder name, SessionIntentSheet, PeekMenu | Kept; content styles moved to type roles |

## (c) Owner brief section 3 bullets
Open programme overview; restrained type; block progression indicator; visible workout sequence with completed and upcoming; flexible, sequence-based (no fixed weekdays); full-width Start workout; View full plan subordinate; no redundant progress representations; all programme functionality kept; compact Volume row (detail stays on its own screen); the "No muscle with too few sets" statement (piece 2 rules; I do not draw it); compact recent sessions with date, duration, set count; Repeat and All sessions subdued; Saved workouts reachable; compact programme management; plan adjustment, training blocks, plan library, custom programmes, previous plans, archived plans, injuries and limitations all kept; remove explanatory text where the action is self-explanatory.

## (d) Register rows and intended fix
| Row | Fix (producer) |
|---|---|
| F-145 | `ProOnboardingScreen.js` ~2331-2344: the shortfall/clash notes fold into the payoff card instead of a blocking alert before it |
| F-146 | `ProOnboardingScreen.js` ~3454: the plan-fit review header says what it is (not "Step 7 of 7 - Check-in rhythm") |
| F-147 | One shared "add library plan" sheet (bottom sheet): names the plan, names the plan it replaces, lists the week, two choices (Add and start, Save for later); replaces the 3-button alert in PlanLibrary and PlanDetail |
| F-148 | One commit path: card tap previews; commit lives only in the preview (PlanDetail), through the shared sheet; "Preview plan" and "Add to my plans" buttons leave the card; quiz result previews |
| F-149, F-150 | ManualBuilder: no preselected goal or days (button disabled with a stated reason until both chosen); goal labels in one grammatical form; days per week uses the same segmented control as Adjust training plan |
| F-152 | Train row is "Training blocks", the screen title |
| F-153 | "Switch plan" in Programme options, and Previous plans is a Manage row |
| F-154, F-339 | Compact block decision panel plus "See why" sheet |
| F-155 | Plan library row in both states |
| F-156 | Empty block once; no "0 sessions" zero |
| F-157 | Library card: tags in one wrapped row below the title, one meta line, description to three lines, Preview as the whole-card tap |
| F-158 | Training blocks screen: readable split and focus names (no raw enums), one card for the active plan, recovery figures with a scale in words |
| F-340 | One set of counters, "Start workout" wording as Today, status vocabulary from the shared marks, Repeat subdued, no clip at 2.0x (stacked) |
| F-399 | Avoided Movements gets an add path (movement pattern picker) and plain copy; the routine editor entry moves into the row overflow; stale "long-press" comment corrected |
| F-401 | Wording only, piece 2's ruling governs; not drawn on Train. If the ruling is not yet posted I report it, not guess |
| F-412, F-413 | Ungroup/remove and reorder chevrons: 48 dp hit areas (Press hitSlopFor) |
| F-418, F-447 | Edit workout: name in header, primary not "Start this workout" first, actions in one overflow, delete only in overflow, description full width, chips wrap |
| F-427 | Create workout: one verb in header and button, guidance in the empty middle |
| F-428 | Camera: caption/value pairs read as one phrase, "90 s" said once, tab bar hidden over the camera |
| F-456 | Umbrella: covered by F-148, F-149, F-152, F-153, F-145, F-146. The sub-items "email sign-up returns to a sheet in the wrong mode" and "policy link loses a half-typed form" are AuthSheet/WelcomeScreen: the policy link is register row F-027 (another piece's list); I will report both to ceo-fable-1 if they are not owned |
| F-089, F-452 | Start with a plan with an incomplete profile: reason `profile_incomplete` carried from `startWithPlan.js` to Train and Today, which route to the existing coaching set-up with one plain line saying why. NOTE: the register says the old fix is on an unmerged combine branch (7df1225b0); the code on this base has no such branch (`startWithPlan.js:125` returns `dry_run_failed`), so I build it here |

## Limits I already know
- F-145 and F-146 are onboarding screens; they are in this piece's list, so I fix them here and mention the file in the hand-off.
- Tests: targeted suites only (operator order). Source-pin guards on PlansScreen that pin the old layout are re-pinned with a stated reason.

## Owner brief section 3 (verbatim, LOC-855)

3. Train screen

The Train implementation significantly deviates from the approved samples.

Active programme

The current implementation retains an oversized grey programme card containing an Active badge, programme name, workout count, block week, session count, progress bar, weekday indicators, next workout and competing buttons.

The approved design was substantially simpler.

Required corrections:

* Restore the open programme overview.
* Use restrained typography consistent with the approved samples.
* Restore the training block progression indicator showing progression through the actual block.
* Restore the visible workout sequence, including completed and upcoming workouts.
* Keep training flexible and sequence-based rather than implying fixed mandatory training weekdays.
* Restore the approved full-width Start workout action.
* Make View full plan a clearly subordinate action.
* Remove redundant representations of the same progress information.
* Preserve access to all existing programme functionality.

Training volume

* Replace the large multicoloured volume dashboard on Train with the approved compact Volume navigation row.
* Retain the detailed volume analysis within its appropriate screen.
* Investigate statements such as “No muscle with too few sets” during an incomplete training week.
* Ensure muscles that have not yet been trained are not misleadingly represented as having adequate weekly volume.
* Do not change the coaching algorithm without first establishing that a genuine calculation defect exists.

Recent sessions and programme management

* Replace oversized individual recent-session cards with the approved compact list.
* Include the relevant session date, duration and set count.
* Reduce the prominence of Repeat and All sessions.
* Restore or verify access to Saved workouts, as shown in the approved samples.
* Restore the approved compact programme management section.
* Preserve plan adjustment, training blocks, plan library, custom programmes, previous plans, archived plans and injuries and limitations.
* Remove unnecessary explanatory text where the action is already self-explanatory.
