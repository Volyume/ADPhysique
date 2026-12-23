# The founder's goal, verbatim (set 2026-12-23; paste after `/goal` in the PC session)

Every part of Volyume's existing user experience has been reviewed in the running app and improved until it is the best in its class, with the evidence in docs/ux-review.md and all project checks passing.

WHAT I WANT
Make the Volyume we already have work brilliantly: every area effortless and enjoyable on its own, and all of it feeling like one modern, joined-up product that beats any other app at the same job. This is about how it works and feels, not what it does. No new features, no new screens, no redesign: same look, same structure, same product decisions, executed far better.

ASSUME NOTHING
I have not described the app here on purpose. Before changing anything, learn it from the source: CLAUDE.md, the docs, the design system, the navigation and every screen. Then use it in the emulators as a real person would, first as a brand new user, then as someone who lives in it daily, through every flow it has. Build your own map of screens, journeys and design rules from the code and the running app. Never work from a guess about what exists.

EVERY ANGLE
Judge every screen and journey on all of these, and add any I have missed. This list is a floor.
- First impressions and onboarding
- Finding your way: navigation, hierarchy, back, never feeling lost
- Effort: taps, typing, repeated input, defaults, remembering what I did last time
- Entering and correcting data: keyboards, pickers, validation, fixing mistakes
- Clarity: what matters is seen first; numbers, units and charts readable at a glance
- Feedback: every action answers; loading, empty, error, offline and success states
- Words: plain British English, one term per thing everywhere, helpful not chatty
- Consistency: one pattern, one component, one behaviour per job across the whole app
- Joined-up: areas share data and state, a change in one shows everywhere, nothing entered twice, journeys that cross areas feel seamless
- Feel: responsiveness, transitions, gestures, haptics; calm and premium, no gimmicks or gamification
- Speed: launch, scrolling, search, perceived wait
- Trust: nothing lost on interruption, backgrounding or bad signal; safe destructive actions; clear sync
- Real use: one hand, mid-session in the gym, in a hurry, poor signal
- Accessibility: screen readers, contrast, text scaling, touch targets, reduced motion
- Platform: iOS and Android conventions, keyboards, safe areas, screen sizes
- Interruptions: permissions, notifications, prompts and dialogs earn their place
- Settings and control

THE BAR
For each area of the app, name the app that does that job best today, say specifically what it does better than Volyume, then close that gap inside Volyume's existing design. Where Volyume is already better, leave it alone. Do not mistake a deliberate decision for a flaw.

HOW
Biggest user impact first. Fix causes in the code with existing components and patterns. See every change working in an emulator before you count it. Work on main and commit as you go, following the repo's normal workflow; do not release to the stores. You lead: the judgement and design calls are yours. Delegate reading, searching, edits and emulator runs to subagents on the lowest model that can do each task properly, moving up only when the work falls short.

NEVER
- Change the deterministic coaching engine, the personal health safety system or the SCOFF screener: logic, thresholds, outputs or wording
- Change database schemas or add migrations
- Add LLM calls or Health Connect
- Weaken or remove tests
If a fix needs any of these or a product decision from me, record it and move on without asking.

DONE WHEN
docs/ux-review.md covers every screen and journey against every angle above, each with what you found, what you changed and how you saw it working, plus the named benchmark for each area and the decisions left for me; and your final message shows that summary and the project's checks passing. Or stop after 60 turns and report what is left.
