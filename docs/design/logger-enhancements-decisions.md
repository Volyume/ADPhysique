# Workout Logger Enhancements: decisions and scope

Owner brief received 14 Dec 2026 ("Volyume – Workout Logger Enhancements", 10 sections). Built on this branch, outside Paperclip, on top of the redesign on main. Nothing merges to main without the owner's approval.

## Decisions (owner delegated these to the operator, 14 Dec 2026)

1. **Section 2, pre-population:** keep the single deterministic engine. It already takes the routine's rep range and set count and the lifter's past performance. No separate "independent" path.
2. **Section 6, saving structural changes:** ask once, at finish. The swap-time "Just this session / From now on" question is removed when the finish prompt is built.
3. **Section 8, keep screen awake:** on by default (today's behaviour), with a switch in Workout Settings to turn it off. This departs from the brief's "disabled by default" so the screen does not start locking mid-workout.
4. **Section 10, explanations:** on demand only, from a labelled control on the exercise; nothing permanent on the card.
5. **Section 7:** never end a workout automatically. A prompt at finish lets the lifter correct the duration after a gap of 3 hours or more. (Owner, 14 Dec: "I agree with the section 7, a prompt will be useful.")

## Already in the app (removed from scope after the code check at 0489d3218)

- "Last" column from completed sets, warm-ups matched separately, tap opens that session.
- Pre-filled values are editable, never auto-log, never overwrite typed values.
- Light haptic on set complete, personal-best haptics, rest-end vibration and sound.
- W / number / D set types by tapping the set number; stored, shown in history, synced.
- Warm-ups excluded from volume, records, set count and progression.
- Keep-awake while the logger is on screen.
- Editing a finished session and logging a past workout: LOC-1091 (approved, landing in integration round 4).

## Stages

**Stage 1 (does not collide with work in flight):** keep-awake switch; haptics, rest-vibration and set-completion-sound settings in Workout Settings; one haptic per interaction.

**Stage 2 (after integration round 4 and LOC-1120 are on main):** empty "Last" cell when there is no matching set; consistent Remove set with a reason; new set inherits the previous working set; individual manual warm-ups and saving them in a routine; drop sets and records; save structural changes at finish; duration correction prompt; duration, swap and reorder in history editing; on-demand "why" for every engine decision.
