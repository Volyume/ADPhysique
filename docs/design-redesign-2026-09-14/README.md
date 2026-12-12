> **SUPERSEDED (banner added 2026-12-05, F-393).** The 2026-09-14 direction below (D165, "Ledger, dark") was reverted (commit `35fbdfeb1`, "Revert the app-wide visual redesign") and replaced by the LOC-742 redesign, live since 4.0.0: one light palette, Inter at three weights, the design system in `docs/design/stage2-design-system.md`. The status line below, "DIRECTION RULED (D165), STAGE 1 BUILDING", is history, not current state.

# Design redesign campaign, 2026-09-14

Founder order in chat, 2026-09-14, in two parts. First: "I'd like you to plan a
complete app look and feel redesign as I don't like what we have and I think it
looks far too much like it's built by ai", naming eight references and asking
for research, a plan and images. Then, correcting it: "And importantly, I
wouldn't make it look like a fitness app", with six 2026 trend claims and the
Dezzayn resource.

STATUS: **DIRECTION RULED (D165), STAGE 1 BUILDING.** The founder chose a
hybrid of the three offered directions -- **D, "Ledger, dark"**: B's visual
language, A's information architecture, C's warmth, dark-first with light as the
alternative theme -- and added their own specification for the Today and
Progress screens plus three corrections to the plan. The six research rulings
behind it are **D164** (lead, under D33); the founder's ruling is **D165**.

ONE thing is held openly for a founder answer: the specified Progress screen
makes bodyweight the single largest element in the product, which is ED-adjacent
and needs an explicit decision rather than an interpretation
(`20-DIRECTION-AND-PLAN.md` section 10.1). Everything else builds meanwhile.
Every CLAUDE.md Section 2 inviolable binds every stage.

Map:
- `10-research-references.md` — the eight named references broken into 42
  nameable, buildable devices; fourteen further products assessed; a 20-item
  checklist of what makes an app read as machine-made, each item testable
  (read-only research lane, Opus, web).
- `11-current-state-audit.md` — what Volyume's visual system actually is
  today, with counts and file:line, what is good and must survive, and the
  blast radius of changing a colour, the type scale, the card or the tab bar
  (read-only audit lane, Opus, tree).
- `12-shipped-patterns.md` — what large products actually shipped in 2025-26,
  dated and attributable rather than concept work, and which of it is reachable
  on RN 0.81 / Expo 54 with no new dependency. Also the finding that Dezzayn's
  screen library is paywalled, so nothing here came from it (read-only research
  lane, Opus, web + tree).
- `13-trends-verified.md` — the founder's six trend claims tested one at a time
  against usability evidence and platform documentation rather than trend
  commentary, each claim marked SOURCE / SHIPPED / EVIDENCE / JUDGEMENT. About
  60% held. Carries a lead correction at the top: the brief wrongly listed
  `expo-blur` as installed (read-only research lane, Opus, web).
- `20-DIRECTION-AND-PLAN.md` — **v3, the live document.** The diagnosis, the
  six research corrections including two of the lead's own, the honest answer
  to "don't make it look like a fitness app", the RULED direction D with the
  founder's palette and their verbatim statement of the design law, their three
  corrections and their specification of the Today and Progress screens, the
  seven laws and two signature devices, the revised reference set, four stages,
  what must survive, the cost facts, the held ED-safety question and the device
  checklist. v1 and v2 are superseded in place, not deleted, so a later stage
  can see what changed and why.

The page that produced the ruling, showing the corrections and the three
directions rendered as the same screen:
https://claude.ai/code/artifact/b97ca3da-d1ad-47ca-9936-38fc00963036
