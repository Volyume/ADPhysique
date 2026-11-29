# LOC-794: hold back weight reminders in calm mode and after a high screening score

Source: Paperclip issue LOC-794 (follow-up to LOC-787), authority LOC-784 card
2b4c96cd, answered 2026-11-29 13:25 UTC.

## Founder decision (authority)

Both questions answered "Yes, hold it back in calm mode and after a high screening score":

1. Scheduled morning (and evening) weight reminders are held back in calm mode and with a positive screening score (SCOFF >= 2), as they already are under an open eating-concern flag. The person's own reminder setting is KEPT; reminders are only withheld while those states last and come back when they end.
2. The first-time set-up's morning weight reminder offer is hidden when the person chooses calm mode or their screening answers score high in that set-up.

That is the whole scope. Do not change any threshold, floor or flag logic, and never weaken the existing open-flag suppression.

## Fix at the producer

One shared verdict: extend the producer so the scheduler, the handler and onboarding all read the SAME composition (deriveSafetyState and the LOC-787 helper in src/lib/safetyState.js: suppressed or scoffPositive or unknown means no weight reminder), not three copies of the formula. Fail closed on any read error. When calm turns off or the score clears, the reminders resume from the user's saved setting.

## Done when

- Jest regression tests that fail on the base and pass on the candidate: calm hides, SCOFF >= 2 hides, open flag still hides, failed read hides, clear state schedules/delivers/offers as before, setting kept and reminders resume after calm off.
- A source guard test (fs.readFileSync + regex) pinning scheduler, handler and onboarding to the shared helper.
