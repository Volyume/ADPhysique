# Stage 2 piece 2a: findings the samples show corrected

LOC-766. Input: the 259 Sample = y rows of stage2-findings-trace.md on the LOC-765 branch (commit `d4c633488`; that file is not on this branch, so its "fixed in samples" column is filled from this list at integration, to avoid two branches editing one 517-line file).

Result: **62 shown by a 2a frame**, 119 not shown (2a drew the area but the sample does not address the point, or it needs a phone, data, engineering or a decision), 78 belong to piece 2b areas.

**How judged, and the limit.** A read-only Sonnet pass read each finding's problem text and the frame code, and answered SHOWN only where the code visibly contains the fix; I spot-checked 2 rows against the code (F-029, F-088). I did not check the other rows, and "shown" means the approved design is drawn that way in the sample, not that the production screen is fixed: every row stays **needs production build** in the trace. Frame ids are in `src/preview/screens2a/frames.js`.

| F | Frames | Basis |
|---|---|---|
| F-022 | welcome | parts.js body in ScrollView; specs.js Get started inside it |
| F-029 | start-choice | specs.js first option radio selected (on:true), Continue enabled, per-option detail lines |
| F-086 | needs-you-nutrition-phase,mesocycle | TodayScreens.js reads "a cut"; specs.js plain "Block 2, Hypertrophy", no raw keys |
| F-087 | settings-workout | specs.js switch labels full width (parts.js flex:1), no one-word lines |
| F-088 | today-empty | TodayScreens.js single "Choose your programme" block, no repeated Set up coaching |
| F-091 | next-in-progress | TodayScreens.js,139 in-progress state is plain ink title, sub line, one button; no green banner or gap |
| F-092 | today-default | TodayScreens.js weigh-in panel directly under Start button |
| F-098 | body-metrics | ProgressScreens.js trend stated once; Title-case labels, one body line |
| F-116 | photos | ProgressScreens.js title once, eyebrow "Latest set · 17 Nov", dates all short form |
| F-125 | progress-default | ProgressScreens.js Strength section with big "9 of 18" on Progress home |
| F-129 | plan-detail,photos | specs.js header "Plan" then programme heading, no repeat; ProgressScreens.js title once |
| F-132 | plan-detail | specs.js one heading, programme name full, no stat tiles, three plain rows |
| F-133 | body-metrics,train-default | ProgressScreens.js one-line hero; TrainHome.js All sessions as section link |
| F-155 | train-default,train-empty | TrainHome.js,262 Plan library and Create your own in both states |
| F-156 | train-empty | TrainHome.js one empty block, no "0 sessions" zero |
| F-157 | plan-library | specs.js plain rows with full one-line meta; no tag pills or truncation |
| F-158 | mesocycle | specs.js "Week 3 of 8", plain block names, no enums or decimals |
| F-184 | logger-mid,logger-keyboard | Logger.js,374-402 top bar plus sets and one Next button; keyboard bar of 4 (396) |
| F-185 | logger-mid | Logger.js only the current exercise drawn; "Exercise 1 of 7" bar, no collapsed cards |
| F-186 | logger-mid | Logger.js labelled Skip or end early, progress, text "Finish"; not five equal glyphs |
| F-187 | logger-mid | Logger.js left-aligned best-set line, single Next exercise; no Add/Remove/Film footer |
| F-188 | logger-mid,logger-rest | Logger.js tick ring uses outline token #8e949a (tokens.js, 3:1 on white) |
| F-189 | logger-mid,logger-rest | Logger.js,423 logged set filled with tick; next set empty ring, row tinted |
| F-196 | logger-mid | Logger.js note shown in full; no More/Less toggle |
| F-202 | logger-mid | Logger.js,420-423 aligned muted Last column, 48x40 filled tick, active row tinted |
| F-206 | offer-injuries,offer-see-who | TodayScreens.js,55-56 offers as light note and row below hero |
| F-211 | workout-summary | specs.js Share workout primary, Post to Community secondary, Done text |
| F-218 | today-calm,today-flag,today-scoff,progress-calm,progress-flag,body-metrics-calm,body-metrics-flag | TodayScreens.js neutral pane; ProgressScreens.js withheld; logger and Coach not drawn |
| F-221 | lifts | specs.js label with detail beneath, full names, no label/value squeeze |
| F-223 | workout-summary | specs.js one Personal bests list, consistent button wording, no Do not ask again chip |
| F-225 | workout-history | specs.js "November" section header over session rows |
| F-229 | exercise-detail,logger-history | specs.js; Logger.js each set printed as own "32 kg x 8" pair |
| F-230 | exercise-detail,logger-history | specs.js History rows with weight x reps above any chart; Logger.js history sheet |
| F-231 | workout-history,train-default | specs.js rows lead with session name; TrainHome.js same row pattern |
| F-236 | exercise-detail | specs.js best set leads, e1RM once, no metadata card |
| F-238 | lifts,progress-default | specs.js and ProgressScreens.js both use 30-day window, 9 of 18 |
| F-239 | lifts | specs.js eyebrow, count, then first lift row; no controls or cards |
| F-241 | offer-plateau | TodayScreens.js neutral note "stayed at 34 kg x 8 for four sessions" |
| F-242 | exercise-detail,exercise-progress | specs.js,275 consistent "17 Nov" dates; 273 range words not "Y"; no enum tags |
| F-243 | lifts | specs.js rows with name, best and trend, no Best badge |
| F-245 | block-reflection | specs.js stats, short list, one primary button; no narrative card |
| F-246 | today-default | TodayScreens.js one kit PrimaryButton for Start; no Not now beside it |
| F-298 | today-default | TodayScreens.js next workout hero first, weigh-in panel after |
| F-299 | offer-injuries | TodayScreens.js quiet note below the workout, no buttons |
| F-302 | needs-you-check-in,needs-you-limitation,needs-you-recovery-planned | TodayScreens.js; States.js full-wrap line, one action, no Not now or ellipsis |
| F-303 | today-default,options-sheet | TodayScreens.js labelled "Workout options" control, 44 plus slop; sheet 77 |
| F-317 | today-default,workout-summary | Buttons.js PrimaryButton solid ink; TodayScreens.js Start workout, specs.js Share workout |
| F-340 | train-default | TrainHome.js,253 week line and one bar; button "Start workout" matches Today |
| F-361 | logger-mid | Logger.js,422 tick 48x40 with hitSlop(40), row min 56 |
| F-362 | exercise-detail,exercise-progress | parts.js stats stack one per row at font scale 1.3+; specs.js,269 tiles |
| F-403 | onboarding-2 | specs.js,359-362 three fields, Continue right after, one note |
| F-407 | exercise-progress | specs.js range written "4 weeks · 12 weeks · 6 months · All" |
| F-408 | consistency | specs.js one bar, two stats, one list; no repeated lifted weight |
| F-418 | routine-detail,routine-editor | specs.js,54 one text action per row, name shown, Start workout |
| F-426 | weekly-story | frames.js shows the 2b Coach lane's one Weekly story (b/coach/Review.js): the app's own sentences, sentence-case chapter titles, no pasted quote |
| F-427 | build-workout | specs.js sub line, option rows, Start workout button matches title |
| F-428 | clip-camera | specs.js no tab bar, one sentence, Record button |
| F-430 | plan-update | specs.js sentence-case fields, Preview changes then Update plan |
| F-431 | volume-heatmap | specs.js one sentence, one "N sets this week" line per muscle |
| F-435 | challenge-join | specs.js,433 header with Not now back, switch beside its label |
| F-445 | snapshots | specs.js plain "safety copies of your data on this phone"; Import and Credits not drawn |
| F-446 | setup-complete | specs.js no numbered steps; one reason, one action, one button |
