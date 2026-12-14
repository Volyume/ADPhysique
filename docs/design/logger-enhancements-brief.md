# Volyume – Workout Logger Enhancements

(Owner brief, received 14 Dec 2026. The owner's words, unchanged. Decisions taken on it are in `logger-enhancements-decisions.md`.)

## Project scheduling and resource management

Register this as a future development project, dependent on completion, integration and product-owner approval of the current design work.

The completed redesign must form the baseline for these enhancements. All changes must use the established Volyume design system, existing components, navigation patterns and application architecture.

Before implementation, assign the lowest-level, lowest-cost capable audit agent to inspect the existing implementation against the requirements below.

This is a focused assessment, not an application-wide audit. Its purpose is to eliminate unnecessary development work.

For each requirement, establish:

- What is already implemented.
- What specific functionality remains missing or deficient.
- The relevant existing components and source files.
- The minimum changes necessary to satisfy the requirement.

Automatically remove fully satisfied requirements from the implementation scope. Where a requirement is partially implemented, enhance the existing implementation rather than replacing it.

Consolidate the findings into a single development plan. Group related changes to minimise repeated codebase inspection, overlapping modifications and AI usage.

Use one implementation agent at a time. Escalate to more expensive models only where the complexity genuinely warrants it.

Implementation must preserve existing functionality, historical data, coaching behaviour, offline operation and synchronisation.

## 1. Previous session performance

### Objective

Give users immediate access to their previous performance during an active workout, without requiring them to navigate away from the exercise they are performing.

### Requirements

Each set row should display the actual weight and repetitions achieved during the corresponding set of the most recent completed session containing that exercise.

For example:

| Set | Last | KG | Reps |
|---|---|---|---|
| 1 | 40 × 12 | 42.5 | 10 |
| 2 | 40 × 11 | 42.5 | 10 |
| 3 | 40 × 10 | 42.5 | 10 |

Historical performance, current prescribed targets and actual entered performance must remain logically distinct.

The previous performance must:

- Reflect actual completed sets rather than previously prescribed targets.
- Follow the exercise's existing identity across routines and programmes.
- Match working sets independently of warm-up sets.
- Display an empty indicator where there is no corresponding historical set.
- Remain visually subordinate to current workout inputs.
- Preserve direct navigation to the corresponding historical session.

Viewing historical performance must not modify current workout inputs or interfere with the active workout and rest timer.

### Acceptance criteria

A user can immediately identify their previous performance for each applicable working set. Warm-up sets, additional sets and changes in prescribed set counts do not result in misleading historical comparisons.

## 2. Intelligent pre-population of workout inputs

### Objective

Reduce repetitive manual entry while maintaining the distinction between coached and independently managed workouts.

### Coached workouts

Where the existing coaching engine provides prescribed weights, repetitions or set counts, those prescriptions must take precedence.

Respect the current training phase, prescribed progression, recovery adjustments and deload requirements.

Do not introduce a separate progression algorithm.

### Independently managed workouts

Pre-populate weight and repetitions using previous completed performance while respecting the saved routine's prescribed set count and explicit targets.

For example, a routine prescribing three working sets must not automatically increase to four simply because the user completed an additional set during their previous workout.

### New exercises

Where no previous performance or explicitly prescribed value exists, leave the relevant inputs empty.

### General requirements

- All pre-populated values must remain editable.
- Pre-population must never mark sets as completed.
- Existing user-entered values must not be overwritten.
- Starting a workout must not modify the underlying routine.
- Actual logged performance must remain separate from prescribed performance.

### Acceptance criteria

Users can begin logging without repeatedly entering familiar weights and repetitions, while coached prescriptions and independently managed routines remain accurate.

## 3. Configurable haptic and audible feedback

### Objective

Improve the responsiveness and perceived quality of the workout logger through subtle feedback.

### Required behaviour

| Interaction | Feedback |
|---|---|
| Set completed | Light haptic feedback |
| Personal record achieved | Distinct success haptic |
| Rest timer completed | Configurable vibration and sound |

Haptic feedback should be enabled by default and configurable within Workout Settings.

Set-completion sounds should be disabled by default but available as an option.

Sound and haptic preferences must be independently configurable.

Reuse existing feedback infrastructure and ensure that a single interaction does not trigger duplicate feedback events.

Audio feedback should not unnecessarily interrupt music playback.

### Acceptance criteria

Feedback is immediate, subtle and consistent. Users can customise or disable it without affecting workout logging, personal-record detection or rest timer functionality.

## 4. Consistent addition and removal of sets

### Objective

Resolve the existing inconsistent availability of the Remove set control and make set management more intuitive.

### Existing issue

The Remove set option is not consistently presented during workouts. Its availability changes without an obvious explanation to the user.

### Required behaviour

Provide a consistent and discoverable method of removing individual sets.

The interaction must work within the approved logger design and remain available in both coached and independently managed workouts, subject to legitimate constraints.

Where a set cannot be removed, communicate the reason rather than unpredictably hiding the control.

When adding a new working set:

- Inherit the preceding applicable working set's weight and repetitions.
- Leave the new set uncompleted.
- Do not inherit recorded effort, personal-record status or other completion-specific information.
- Maintain correct working-set numbering.

Removing a completed set must update its contribution to workout statistics and personal records appropriately.

Provide appropriate protection against accidental deletion of completed performance data.

Adding or removing sets during an active workout must not automatically modify the underlying routine.

### Acceptance criteria

Set management is consistent throughout the application. Additional sets require minimal manual entry, and removing sets does not leave incorrect statistics, historical comparisons or numbering.

## 5. Flexible set classifications and manual warm-ups

### Objective

Replace the restrictive automatic warm-up implementation with a flexible set classification system appropriate for experienced resistance-training users.

### Existing issue

Enabling warm-ups currently introduces three prescribed warm-up sets using a repetition structure of 5, 3 and 1.

This does not accommodate individual exercise requirements, warm-up preferences or different working weights.

### Required set classifications

| Set classification | Display |
|---|---|
| Warm-up | W |
| Working set | Sequential number |
| Drop set | D |

Users should be able to tap an individual set's number or classification indicator to select its type.

The interaction should use the existing set column rather than introducing an additional permanent column.

For example:

| Set | Last | KG | Reps |
|---|---|---|---|
| W | — | 20 | 12 |
| W | — | 30 | 8 |
| 1 | 40 × 12 | 42.5 | 10 |
| 2 | 40 × 11 | 42.5 | 10 |
| 3 | 40 × 10 | 42.5 | 9 |
| D | — | 25 | 15 |

### Warm-up behaviour

Remove compulsory automatic warm-up generation and fixed repetition prescriptions.

Users must be able to:

- Perform workouts without warm-up sets.
- Add as many individual warm-up sets as required.
- Remove unwanted warm-up sets.
- Change a set's classification.
- Enter their preferred warm-up weights and repetitions.
- Save their preferred warm-up structure within a reusable routine.

Warm-up sets must not consume prescribed working-set positions.

A routine prescribing three working sets must retain those three working sets regardless of the number of warm-up sets added.

### Drop-set behaviour

Allow users to classify additional sets as drop sets and record their actual performance.

Drop sets must be identifiable within exercise history and distinguishable from conventional working sets.

Their inclusion in training analytics must use consistent semantics without incorrectly treating every drop set as an additional prescribed working set or introducing misleading progression comparisons.

### Data and coaching requirements

Warm-up sets must be excluded from working-set volume, personal records, prescribed working-set completion and normal progression assessments.

Set classifications must be retained throughout workout history, routine management, persistence and synchronisation.

Any affected calculations must respect the distinction between warm-up, working and drop sets.

### Acceptance criteria

Users have complete control over their warm-up structure. Set classifications remain consistent throughout logging, workout history, programme management and relevant analytics.

## 6. Saving structural workout changes

### Objective

Allow users to decide whether changes made during a workout are temporary or should become part of a reusable routine.

### Required behaviour

Detect meaningful changes to the workout's structure, including:

- Adding or removing exercises.
- Swapping exercises.
- Reordering exercises.
- Increasing or decreasing set counts.
- Changing the warm-up structure.
- Changing saved set classifications.

At workout completion, where structural changes have occurred, present the following choices:

**This workout only**

Save the completed workout without modifying the underlying routine.

**Update existing routine**

Apply the structural changes to the existing routine for future workouts.

**Save as new routine**

Create a separate reusable routine containing the modified workout structure, leaving the original routine unchanged.

The user should be able to name the new routine.

### Interaction requirements

The options must be clearly explained and presented as a single decision during workout completion.

This workout only should be the default.

The prompt must not appear simply because a user performed different weights or repetitions from their previous session.

For blank workouts, allow saving as a new routine without presenting an update option for a nonexistent routine.

The completed workout must be preserved regardless of the user's routine-saving decision.

### Routine integrity

When updating or creating a routine, distinguish between structural prescriptions and actual achieved performance.

For example, a user achieving nine repetitions against a prescribed range of 8–12 must not automatically have their routine changed to prescribe exactly nine repetitions.

Completed historical workouts must not be modified when a routine is updated.

### Coaching integration

Changes to coached routines must follow the existing programme modification pathways and respect established coaching constraints.

Preserve explicit user consent, exercise preferences, movement limitations, planned muscle volume, mesocycle structure and applicable recovery decisions.

A temporary exercise substitution must not automatically become a permanent programme change.

### Acceptance criteria

Users can freely adapt workouts to accommodate equipment availability, personal preferences and training requirements without losing data or accidentally changing future sessions.

Routine updates affect only the intended routine, and newly saved routines remain independent of their originals.

## 7. Workout duration correction and inactivity detection

### Objective

Prevent incorrect workout duration statistics when a user forgets to finish a workout or leaves a session inactive for an extended period.

### Required behaviour

Detect unusually long periods of inactivity within an unfinished workout.

Use an initial inactivity threshold of three hours.

When completing a workout containing an unusually long inactive period, provide an opportunity to review and correct its recorded duration.

The user must be able to retain the original duration or enter a corrected duration.

### Requirements

- Never automatically terminate an active workout.
- Never discard logged sets because of inactivity.
- Avoid interruptions during normal training.
- Do not assume that backgrounding the application means the user has stopped training.
- Preserve all recorded exercise performance.
- Apply the corrected duration consistently throughout workout history, summaries and relevant statistics.

### Acceptance criteria

A forgotten workout can be completed and corrected without producing misleading multi-hour training statistics or losing recorded performance.

Normal workouts complete without an additional prompt.

## 8. Optional keep-screen-awake setting

### Objective

Allow users to prevent their phone screen from automatically locking while actively using the workout logger.

Add the following option within the existing Workout Settings:

**Keep screen awake**

Prevent your screen from locking during an active workout.

### Required behaviour

- Disabled by default.
- Persist the user's preference.
- Apply only while the active workout screen is displayed.
- Release the screen-awake behaviour when leaving the active workout or completing the session.
- Preserve ordinary rest timer operation and system behaviour elsewhere in the application.

### Acceptance criteria

Users can enable continuous screen visibility during workouts without the application unnecessarily preventing screen locking at other times.

## 9. Historical workout editing and backdating

### Objective

Allow users to maintain an accurate and complete training history by correcting completed workouts and retrospectively recording sessions.

Use the existing workout history and workout editing infrastructure.

### Required capabilities

Users must be able to:

- Correct previously recorded weights.
- Correct previously recorded repetitions.
- Add or remove sets.
- Add or remove exercises.
- Correct set classifications.
- Correct workout duration.
- Change the recorded workout date.
- Manually record a workout performed on a previous date.

The editing experience should follow the existing workout logger's interaction patterns wherever appropriate.

### Data integrity

Historical corrections must update affected derived statistics, including:

- Personal records and estimated one-repetition maximum.
- Exercise performance history.
- Weekly workout completion counts.
- Training consistency.
- Muscle-volume calculations.
- Progression evidence.
- Relevant future coaching assessments.

For example, if a user incorrectly records 100 kg rather than 10 kg and subsequently corrects the entry, the incorrectly generated personal record must no longer remain in the application.

Similarly, changing a workout's date must move its contribution to the correct weekly and historical reporting periods.

Preserve existing personal-record reset behaviour.

Historical corrections must not silently rewrite previously applied coaching decisions. Corrected evidence should instead be available to subsequent applicable coaching calculations.

Historical workout edits must not automatically modify saved routines or active programmes.

### Persistence and synchronisation

All changes must persist correctly across application restarts and devices.

Editing and backdating must operate consistently with the existing offline-first architecture and synchronisation mechanisms.

Prevent duplicate workouts, stale personal records and inconsistent derived statistics.

### Acceptance criteria

Users can reliably correct their training history without having to delete and recreate entire workouts.

Corrections propagate to all affected statistics and relevant future coaching calculations.

## 10. Explainable exercise progression recommendations

### Objective

Make Volyume's existing deterministic coaching intelligence more visible and understandable at exercise level.

Users should be able to understand why a particular weight, repetition target or progression decision has been recommended.

### Required behaviour

Provide an optional, clearly labelled explanation accessible from the relevant exercise within an active workout.

An illustrative explanation might be:

**Maintain 40 kg**

Your prescribed repetition range is 8–12.

Your previous completed sets were:

- Set 1: 12 repetitions
- Set 2: 11 repetitions
- Set 3: 10 repetitions

The current progression recommendation is to maintain the weight and improve repetitions before increasing the load.

This example demonstrates the intended presentation only. Actual explanations must reflect the existing coaching engine's real decisions and underlying rules.

### Requirements

- Display the actual recommendation generated by Volyume.
- Explain the genuine evidence responsible for that recommendation.
- Distinguish previous performance from current prescribed targets.
- Account for applicable recovery, deload and training-phase decisions.
- Respect existing recommendation suppression and coaching safeguards.
- Present explanations in concise, understandable language.
- Keep explanations accessible on demand rather than permanently occupying logger space.

The feature must reuse the existing deterministic coaching logic.

Where a recommendation cannot be supported by available evidence, do not fabricate one or invent an explanation.

### Acceptance criteria

Displayed explanations correspond directly to the existing coaching engine's decisions.

The feature improves transparency without changing coaching outcomes or introducing ongoing AI inference costs.

## Implementation and delivery

Following the initial low-cost assessment, consolidate the remaining requirements into related implementation groups:

**Workout logger and set management**

Previous performance, pre-population, interaction feedback, set removal, set classification and manual warm-ups.

**Workout and routine management**

Structural-change detection, routine-saving decisions, inactivity detection, duration correction and screen-awake preferences.

**Historical data management**

Completed workout editing, backdating, statistics recalculation and synchronisation.

**Coaching transparency**

Exercise-level explanations of existing coaching recommendations.

These are suggested work groupings. Combine related work where this reduces unnecessary code changes, repeated testing and agent usage.

All changes must maintain compatibility with the final approved design.

Use existing automated tests and add focused coverage for the functionality actually changed, particularly where changes affect historical data, coaching evidence, exercise semantics or synchronisation.

Provide:

- The concise initial assessment identifying existing functionality and genuine remaining gaps.
- A description of the changes actually implemented.
- Relevant test results.
- Screenshots demonstrating changed user-facing interactions in the approved design.
- Any unresolved implementation defects or limitations.

Product-owner approval is required before final integration and release.

The success of this project is measured by improvements to the existing Volyume experience, not the number of tasks completed, components changed or new features created.
