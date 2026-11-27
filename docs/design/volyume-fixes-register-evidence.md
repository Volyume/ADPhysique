# Fixes register: full evidence by F-number
Companion to [fixes-register](#document-fixes-register). One block per register row with the untruncated problem text from every merged source row and the full evidence.

## F-001 (b) Notifications / calm mode

**Problem:** Calm mode does not stop weigh-in, meal-log, planned-meal or weekly check-in notifications, so someone who chose calmer coaching can still be prompted to weigh in each morning, and the calm copy only says it "Stops reminders to come back".

**Sources:** LOC-353__technical-assessment.md A-17; LOC-353__baseline-inventory.md Part B 4 Calm mode vs notifications; LOC-353__baseline-inventory.md Part B 6 Settings gaps (calm copy part); LOC-353__baseline-inventory.md 4 Notifications row (calm mode cancels nothing); LOC-361__independent-review.md 4 Spot-check 19 A-17; LOC-362__transformation-roadmap.md P1-25 (calm mode reminders); LOC-362__transformation-roadmap.md F-8

**Severity:** LOC-353 A-17 P2 (confidence medium; PROTECTED ED-safety notifications); LOC-362 P1-25 P1; LOC-361 and F-8 none given

**Full evidence:** Only calm reads are win-back and return nudges (src/lib/notifications/scheduler.js:1071-1080, 1451-1463); SettingsCoachingScreen.js:74-82, :147 copy. Ledger says "calm mode cancels nothing (founder choice D228)", so intent is an open founder decision (F-8, recommendation (a): calm stops all four reminder types, failing closed). The approved PNGs show no calm mode, notification or settings screen, so nothing is solved; carried over as a fix pending F-8. R0121 other parts (Display "Show nutrition on Home" dead toggle already removed in Campaign 24 Wave F; WellbeingCheck being a Coach-stack screen) need no fix.

**State in the code:** none

## F-002 (b) Sign-out fix / acceptance conditions

**Problem:** The sign-out fix has four open conditions: whether installed packages can save media to a chosen place (a new package needs founder approval), that the unsynced-rows guard and wipe step list stay unchanged, that the longer dialog still fits at maximum text size, and that any media export stays on the device or goes only where the lifter sends it.

**Sources:** LOC-396__description.md Lead note "Back up first" mechanism and new dependency; LOC-396__description.md P0-1 Risks (functional: signOutGuard) and acceptance criterion 3; LOC-396__description.md P0-1 Risks (Accessibility); LOC-396__description.md P0-1 Risks (Data)

**Severity:** none given

**Full evidence:** Rule "a new dependency needs the founder's yes"; AC 3 "wipe step list stays byte-identical and signOutGuard behaviour is unchanged" needs a pinning test; roadmap risk "dialog length at 2.0 text size", validate with two photos, one scan, one clip at max text; EU residency and Article 9. No answer or device result recorded in sources. Not visible in any approved PNG.

**State in the code:** combine branch ef2f99dc8 / candidate 03fda3515 (conditions unconfirmed)

## F-003 (b) Settings / delete account, withdraw consent and shared media count

**Problem:** Delete account and withdraw consent are two rows doing the same wipe, neither offers "export my data first", and there is no single shared count of device-only media, so each sign-out or delete route could describe the loss differently or not at all.

**Sources:** LOC-354__journey-audit.md B-J12-2; LOC-362__transformation-roadmap.md P0-1 (B-J12-2, P-8); LOC-362__transformation-roadmap.md P2-11; LOC-396__description.md P0-1 acceptance criterion 5 and lead note "Counts come from one shared helper"

**Severity:** LOC-354 B-J12-2 P2; LOC-362 P0-1 related to P0 A-10; P2-11 none given (bundle of B-J12-2, B-J12-3, B-J12-5, B-J12-6, B-J14-1, B-J14-3, B-J14-4, B-J14-5); LOC-396 part of P0-1 P0

**Full evidence:** SettingsAccountScreen.js:51-56; SettingsPrivacyScreen.js:233-247; useAccountActions.js:164-200, 446-471 (delete 6 taps, withdraw 7). Fix: shared count helper plus conditional dialog (S), optional media export (M); do not weaken withdrawal. R0825 is a roadmap bundle whose other items are in the rows for settings list, reminders split, export completeness, preset times. Settings screens are not in the approved PNGs.

**State in the code:** combine branch ef2f99dc8 may cover the sign-out path only; delete-account and withdraw paths unconfirmed; none otherwise

## F-004 (b) Account / delete account fallback

**Problem:** If the delete-account edge function fails, a fallback deletes data but leaves credentials pending with a retry on next launch, so account deletion may be incomplete for a time.

**Sources:** LOC-353__baseline-inventory.md Part B 7 Delete account fallback

**Severity:** none given

**Full evidence:** useAccountActions.js:130-230; src/lib/deletionRetry.js (automatic retry exists); delete_user_data RPC. Carried over as a verify item (no user-facing state shown while pending). Not in the approved PNGs.

**State in the code:** none

## F-005 (b) Settings > Your data / export completeness

**Problem:** Export is split and partial: CSV import from Hevy or Strong exists but export-to-CSV was not verified, the settings export is workout sets only, food and weight exports live elsewhere, and there is no single "download everything" including photos, scans and videos or a device-to-device photo path.

**Sources:** LOC-353__baseline-inventory.md Part A 1.3 Export and import; LOC-353__baseline-inventory.md Part B 7 Backup and export gaps; LOC-354__journey-audit.md B-J12-6

**Severity:** B-J12-6 P3 (confidence low)

**Full evidence:** ImportScreen.js:1-12, RootNavigator.js:728; SettingsDataScreen.js:449-600, 511, 528; DiaryScreen.js:1857; src/lib/dataBackup.js:1-50 (capped 25 MB / 250k rows; backup excludes images by design). Approved Progress PNG shows no export; not solved.

**State in the code:** none

## F-006 (b) Settings > Privacy / analytics default

**Problem:** "Share usage data" is opt-out (on until switched off) and the choice is stored on the device only, never synced.

**Sources:** LOC-353__baseline-inventory.md Part B 7 Share usage data default on

**Severity:** none given

**Full evidence:** SettingsPrivacyScreen.js:110-139; src/lib/privacyPrefs.js:1-10 (analyticsOptOut). Needs a founder decision on default; not in the approved PNGs.

**State in the code:** none

## F-007 (b) History editing / sync and records

**Problem:** Correcting a finished session must re-run record detection and push through the sync layer idempotently, otherwise records and a second device go out of step.

**Sources:** LOC-362__transformation-roadmap.md P2-14 (data risks)

**Severity:** none given

**Full evidence:** "an edit must re-run record detection and push through the sync layer (components never query Supabase directly)". A constraint on the history-edit feature; not in the approved PNGs.

**State in the code:** none

## F-008 (b) Design system / secondary greys and container edges

**Problem:** The two secondary greys are effectively one grey and the default container edge is a visible mid-grey line, so every card reads as a boxed outline and every caption has the same weight.

**Sources:** LOC-353__baseline-inventory.md 3.4 Two near-identical secondary greys; LOC-353__baseline-inventory.md 3.4 Boxed mid-grey container edges; LOC-353__baseline-inventory.md A-02

**Severity:** LOC-353 A-02 P2 (confidence medium); others none given (A-02)

**Full evidence:** textSecondary #9E9E9E vs textMuted #9C9C9C (2,467 references); colors.border #6E6E6E (528 uses, 3.81:1, WCAG 1.4.11) vs borderSubtle #2E2E2C (285); theme.js:120-123. Proposed distinct ~#B5B5B0 / ~#8A8A85 re-verified in theme.test.js. Approved-Coach.png and Approved-Nutrition.png show filled pale-grey surface cards (Weekly check-in, nutrition summary), hairline dividers and muted grey sub-text instead of outlined boxes, so tab roots in light theme show the intent; dark theme and controls' 3:1 edges are not shown. Partial, not (a).

**State in the code:** none

## F-009 (b) Design system / style architecture (frozen StyleSheet plus buildLiveStyles)

**Problem:** 157 files carry two parallel style layers, so every restyle is a double edit and a missed twin silently shows the old style because the live layer wins at runtime.

**Same problem also stated as:** Two style layers exist in 157 files and 184 files still import static colours, so a missed twin silently shows the old style and every restyle costs double.

**Sources:** LOC-353__baseline-inventory.md 3.1 Two parallel style layers; LOC-353__baseline-inventory.md A-03; LOC-362__technical-improvement-assessment.md T-5

**Severity:** LOC-353 A-03 P1 (enabler; confidence high); P1 enabler (A-03)

**Full evidence:** HomeScreen.js:198-215 vs :3149; 184 files import static colors, 292 use useTheme(); CP-10-restart-free-theming-plan.md; 889 source-regex tests pin frozen style names. Proposal: collapse to one layer as touched plus a CI guard. Implementation concern with no PNG equivalent. // [F-009] Pattern: frozen StyleSheet plus buildLiveStyles(t) twin in 157 files; 184 files import static colors. Plan: collapse per touched file (AC-0.13), never as a standalone 157-file churn, plus P1-01 guard. Carried because the new design touches every tab root.

**State in the code:** none

## F-010 (b) Design system / cards

**Problem:** Local card blocks exist alongside Card (postCard, continueCard, heroCard, quickStartCard and others) and 184 Card uses may add to the founder's "card soup" complaint.

**Sources:** LOC-353__baseline-inventory.md 3.6 Card variants and card density

**Severity:** none given

**Full evidence:** Card imported by 33 screens and 22 components; 9 screens define their own card key; card density complaint D193. Approved-Coach.png and Approved-Nutrition.png use one grouped filled surface plus flat dividered rows rather than stacked outlined cards, so the direction is shown on tab roots only; partial.

**State in the code:** none

## F-011 (b) Design system / duplicate shared components

**Problem:** Near-duplicate components exist (three sparkline implementations, GradientCard over Card, Card versus PressableCard, NavRow versus SettingRow, three switch-row implementations, OptionCard versus Chip versus SegmentedControl, local empty-state variants), so the same pattern is built several ways.

**Sources:** LOC-353__baseline-inventory.md 3.5 Component duplicates in charts, cards and rows; LOC-353__baseline-inventory.md 3.6 List row variants; LOC-353__baseline-inventory.md 3.6 Toggle row variants; LOC-353__baseline-inventory.md 3.6 Empty state variants; LOC-353__baseline-inventory.md 3.6 Duplicate components list

**Severity:** none given

**Full evidence:** Sparkline (1 importer), SvgBarSparkline (2), GradientCard (1), NavRow/NavGroup (9), OptionCard (1); SettingRow, community/SwitchRow, ShareCardScreen ToggleRow; local row keys in 21 screens; EmptyState in 45 screens, D164 recorded 99 identical empty states. Consolidation list is a code-health recommendation with no PNG equivalent; approved PNGs show consistent chevron rows on tab roots only.

**State in the code:** none

## F-012 (b) Design system / text inputs

**Problem:** Inputs are built by TextField plus several local variants, and the shared TextField well is 44 high, below the 48 floor.

**Sources:** LOC-353__baseline-inventory.md 3.6 Text input variants

**Severity:** none given

**Full evidence:** TextField.js:44; local Field/NumField (AddCustomFoodScreen), NumericField (NutritionTargetsScreen), AnimatedTextInput, ComposerInput; 27 screens import TextField/TextInput. No input is shown in the approved PNGs.

**State in the code:** none

## F-013 (b) Design system / off-token literals

**Problem:** Colours, font sizes, radii, spacing, layout widths and animation durations bypass the design tokens in a number of places (about 180 off-token spacing values, 31 hex literals, 421 literal icon sizes, 239 deprecated caption roles, 110 full-radius uses, 75 duration literals), and drift will return without a guard.

**Sources:** LOC-353__baseline-inventory.md 3.2 Off-token hex, rgba, named colours; LOC-353__baseline-inventory.md 3.2 Off-token font sizes, radii, weights, families; LOC-353__baseline-inventory.md 3.2 Off-token spacing literals and inline styles; LOC-353__baseline-inventory.md 3.2 Layout literals can hide misalignment; LOC-353__baseline-inventory.md 3.2 Animation duration literals; LOC-362__technical-improvement-assessment.md T-20

**Severity:** R0736 P2; others none given (none user-visible on its own)

**Full evidence:** Only about 1.1% of values are off-token (about 180 of 16,100); concentrated in drawShareCard.js, widgets/widgets.js, ProGate.js, MealPlanScreen.js; 53 of 75 durations are 5000 ms toast holds; 129 colors.warning in 29 files, 24 warningBg. Lint already forbids hard-coded colours in screens. Token hygiene with no PNG equivalent.

**State in the code:** none

## F-014 (b) Design system / spacing scale

**Problem:** The spacing scale is not a clean 4-point grid, with xs2 (6) and md (12) off an 8-point rhythm.

**Sources:** LOC-353__baseline-inventory.md 3.1 Spacing scale off an 8-point rhythm

**Severity:** none given

**Full evidence:** theme.js:421-432 (hair 1, xxs 2, xs 4, xs2 6, sm 8, md 12, lg 16, xl 24, xxl 32, xxxl 48). Decision for the theme re-cut; spacing cannot be measured from the PNGs.

**State in the code:** none

## F-015 (b) Design system / theme tokens versus styling.md

**Problem:** styling.md says the gold/silver/bronze, celebration and glow tokens were deleted and must not come back, but theme.js still defines them and the guard test it cites does not exist.

**Sources:** LOC-353__baseline-inventory.md 4 Section 11 item 6 Medal colours and glow still in theme

**Severity:** none given

**Full evidence:** STY 46-58; theme.js:132-134, 161, 265-266, 528-530; src/lib/__tests__/rewardProps.guard.test.js missing; gold referenced 25 times; D173 deletions did not survive the revert. Approved PNGs show no medal or glow colour, but nothing shows the tokens removed from code.

**State in the code:** none

## F-016 (b) Design system / theme and shared primitives refresh

**Problem:** Re-cutting the colour ladder, ink steps and type roles in theme.js and refreshing shared primitives is the cheap, wide first step, but contrast pins and token-name guard tests must be re-verified.

**Sources:** LOC-353__technical-assessment.md 7.1 Tier 1 (theme.js and shared primitives)

**Severity:** none given

**Full evidence:** theme.js 948 lines read by 292 files via useTheme() and 184 static imports; gate is D53 founder visual approval, theme.test.js and a paper-render diff of all 104 screens. The approved PNGs (white paper, ink #191b1e, amber accent) are now the target for this re-cut, which is not yet implemented.

**State in the code:** none

## F-017 (b) Design direction / Volyume identity and signature

**Problem:** With the logo covered nothing says "this is Volyume": the app reads as a template fitness app (same-height pill actions, repeated offer cards, equal-weight card stacks) and lacks two or three signature primitives (a numeral style, a set-state language, one progress shape).

**Same problem also stated as:** A dark theme of near-black cards with uniform corner radius, pill chips and equal-weight stacking is the generic output of UI kits and is not a brand, and Volyume's renders show this pattern.

**Sources:** LOC-355__competitive-benchmark.md C-9; LOC-356__visual-craft-audit.md 5 Reads as generated or kit-default; LOC-361__independent-review.md R-16; LOC-361__independent-review.md 2 Doubt 2 no signature; LOC-362__executive-assessment.md How far from world-class (Identity); LOC-362__comments.md L7; LOC-362__transformation-roadmap.md R-16; LOC-355__competitive-benchmark.md Section 6 Generic dark card stack

**Severity:** C-9 P2; R-16 Medium; others none given

**Full evidence:** BodyDiagramHeatmap.js (62 muscle paths) used on only five screens; SessionToolbar.js:10-11 (2 dp amber line). Approved PNGs show amber progress arcs and an 8-segment bar as a progress shape, a thin amber tab indicator and bold numerals with smaller units, but no body figure on Today, Coach, Progress or Train (APPROVED_SCREENS plus Approved-Coach.png and Approved-Nutrition.png opened). Whether the new design passes a covered-wordmark test is not established, so carried over. The old-draft traits in R0514 (avatar, five-tab bar, dark cards, full-width amber button) are not in the new design (six tabs, ink button, light paper). // [F-017] INFERRED from S10, S18, S28 and stale renders (2026-10-20, before the D231 rework). The approved light PNGs move away from it (white paper, hairline-divided list rows, one solid ink button per screen) but no dark-theme view is approved, so the finding stays live for dark. Differentiators suggested: consistent numeral style, purposeful state colours, a small set of custom shapes.

**State in the code:** combine branch 75e03cedd (numerals, LOC-399/493) may cover the numeral-style part only; not verified; unmerged

## F-018 (b) Onboarding animations / motion tokens

**Problem:** Four onboarding animations reference a motion speed (motion.fast) that does not exist, so they run at React Native's slow 500 ms default instead of a quick fade, and nothing guards against such typos.

**Sources:** LOC-353__baseline-inventory.md 3.1 motion.fast does not exist; LOC-353__baseline-inventory.md A-07; LOC-362__technical-improvement-assessment.md T-11; LOC-362__transformation-roadmap.md P1-02 (A-07); LOC-400__description.md A-07 motion.fast

**Severity:** LOC-353 A-07 P2 (confidence high missing key, medium visible duration); T-11 P2; P1-02 P2; LOC-400 P2

**Full evidence:** ProOnboardingScreen.js:425-426, 1589-1590; theme.js:908-948 has no fast. Fixed in LOC-400 6e16d601f (motion.state 200 ms and motion.exit 220 ms; guard test motionTokens.guard.test.js; reviewer and QA approved) but only on the unmerged combine branch, nothing on main. Onboarding is not in the approved PNGs.

**State in the code:** combine branch 7df1225b0 (six small faults); candidate 6e16d601f. Built but unmerged.

## F-019 (b) LOC-400 verification / device checks and check-in food question

**Problem:** Nothing from the LOC-400 small fixes was run on a phone (card in bright light, onboarding fade feel, TalkBack wording, coaching set-up hand-off), and whether calm mode or a positive SCOFF withholds the check-in's food question was not traced.

**Sources:** LOC-400__candidate-report.md Not checked

**Severity:** none given

**Full evidence:** Device checklist revision 4 (34 steps, Android only) covers them; ED-safety steps 19 to 23 and 34; withholdsWeightFigures gate read, not changed; no device result recorded. Check-in and calm states are not in the approved PNGs.

**State in the code:** combine branch 7df1225b0; candidate 6e16d601f

## F-020 (b) First open / boot

**Problem:** While the app starts or checks consent, the user sees a blank charcoal screen with no spinner or text for up to 15 seconds, and passes through two more blank holding frames after sign-in, so it looks frozen.

**Same problem also stated as:** A returning user on poor signal sees a blank frame with no feedback while the app waits.

**Sources:** LOC-354__journey-audit.md B-J1-1; LOC-354__journey-audit.md J1 flow table, step 7 (RootNavigator.renderNavigator); LOC-362__transformation-roadmap.md P1-18 (B-J1-1)

**Severity:** B-J1-1 P1 (confidence medium-high); R0191 none given (covered by B-J1-1); P1 (B-J1-1)

**Full evidence:** RootNavigator.js:2785-2787, 2709-2711, 2731; CONSENT_LATCH_FAILSAFE_MS 15 s (1109), stall report 30 s (1112). Fix: after about 2 s show "Setting things up..." (spinner under reduced motion). Boot and splash are not in the approved PNGs. // [F-020] RootNavigator.js:2709-2731 holding frames and SplashScreen; target visible feedback within 2 s on a throttled connection while keeping D149 no-animated-splash and the fail-closed consent latch. No splash or loading state is in the approved PNGs.

**State in the code:** none

## F-021 (b) Article 9 consent screen

**Problem:** The consent page is a long wall of text with no summary at the top and no back arrow, Continue is disabled with no hint, the checkbox sits above its label, and the way out sits below Continue, so people tick and continue without reading.

**Sources:** LOC-354__journey-audit.md B-J1-2; LOC-354__journey-audit.md J1 flow table, step 5 (Article 9 consent exit); LOC-739__visual-sweep.md 101 Article9Consent; LOC-362__transformation-roadmap.md Section 10 row 9 (B-J1-2)

**Severity:** B-J1-2 P2; others none given

**Full evidence:** Article9ConsentScreen.js:206-336 (6 headings, 13 bullets; exits at 294-333). Gate order and text are LOCKED (docs/PRIVACY_CONSENT_LOCKED.md, CLAUDE.md section 2; L19 "recorded as found, untouched"). Fix only additively: one-line summary, sticky Continue footer, collapsible headings. The sweep also notes amber hyphen bullets, inverted type scale, mixed path separators and tech jargon ("Supabase ... row-level security"), which sit in locked copy. Not in the approved PNGs.

**State in the code:** none

## F-022 (b) Welcome screen / large text

**Problem:** The Welcome page has no scroll container, so at large text sizes the Get started button can be pushed off screen, locking out low-vision users on the first screen.

**Sources:** LOC-354__journey-audit.md B-J1-3; LOC-362__transformation-roadmap.md P1-18 (B-J1-3)

**Severity:** B-J1-3 P1; P1-18 P1

**Full evidence:** WelcomeScreen.js:99-205 (hero floored at 160 at line 90); fails CLAUDE.md "one pass at max accessibility text size". CTA must be reachable at 360 dp and 2.0, sign-in link visible. INFERRED, needs device check. Welcome is not in the approved PNGs.

**State in the code:** none

## F-023 (b) Welcome / privacy wording

**Problem:** Welcome says "Your progress photos and workout videos stay on this phone" while Article 9 says anonymous measurement numbers from photo analysis leave the phone, so the wording could be read as covering the anonymous rows too.

**Sources:** LOC-353__baseline-inventory.md Part B 2.5 Contradictions in privacy copy

**Severity:** none given

**Full evidence:** WelcomeScreen.js:147; ProgressPhotosScreen.js:1416 ("Private on this device"); Article9ConsentScreen.js; scan tables absent from sync/registry.js. Privacy copy is locked, so a change needs the founder.

**State in the code:** none

## F-024 (b) Welcome and Login / stale mock-ups

**Problem:** The Welcome hero and the signup backdrop show phone mock-ups of the old UI (old tab bar, "Community" pill on Today, hyphen separators), and Login carries an odd line about signing in with Apple.

**Sources:** LOC-739__visual-sweep.md 099 Welcome; LOC-739__visual-sweep.md 100 Login (+signup)

**Severity:** R0686 minor

**Full evidence:** Mock-ups show "Progress", "Community" pill on Today, "51m - 12 sets"; "If you signed up with Apple, use Apple to sign in." The approved six-tab light design differs from those mock-ups, so they must be re-captured once the new design lands.

**State in the code:** none

## F-025 (b) Email sign-up with email confirmation (AuthSheet)

**Problem:** After creating an account that needs email confirmation, the user goes to their mail app and returns to a sign-in form with no "open mail" or "resend email" action and no automatic sign-in.

**Sources:** LOC-354__journey-audit.md B-J1-4

**Severity:** P2 (confidence medium)

**Full evidence:** AuthSheet.js:235-249, authErrorCopy.js:31. Whether production requires confirmation is NOT DETERMINED. Not in the approved PNGs.

**State in the code:** none

## F-026 (b) Sign-up sheet (AuthSheet)

**Problem:** The sign-up sheet gives Apple, Google and email equal weight with several policy notices, so there is no clear primary route.

**Sources:** LOC-354__journey-audit.md B-J1-5

**Severity:** P3 (confidence low-medium)

**Full evidence:** AuthSheet.js:357-517; may be deliberate (founder 2026-07-21: email is "the second, equal way in", AuthSheet.js:403-405), so needs a founder call. Not in the approved PNGs.

**State in the code:** none

## F-027 (b) Sign-up sheet / privacy policy link

**Problem:** Tapping the Privacy policy link closes the sign-up sheet first, so a half-typed email and password are lost.

**Sources:** LOC-354__journey-audit.md B-J1-6

**Severity:** P3 (confidence high)

**Full evidence:** AuthSheet.js:310-315 (comment "Close first, then navigate..."). Fix: nested sheet or keep typed values in the parent. Not in the approved PNGs.

**State in the code:** none

## F-028 (b) Compact Stepper (+/-) in BuildWorkout, SettingsWorkout, ManualBuilder

**Problem:** The compact stepper buttons are 46 x 50 effective, meeting 44 points but not the 48 point target.

**Sources:** LOC-354__accessibility-findings.md Appendix 2a Stepper compact

**Severity:** none given

**Full evidence:** Stepper.js:41, 219-220 (30 x 34 inside an 8 dp padded pill, hitSlop 8); used by BuildWorkoutScreen.js:365,413, SettingsWorkoutScreen.js:132, ManualBuilderScreen.js:302. Not in the approved PNGs.

**State in the code:** none

## F-029 (b) Onboarding start choice (StartChoice)

**Problem:** Three equal outlined option cards show no visible selected state, nothing is pre-selected, and Continue looks grey or enabled misleadingly.

**Sources:** LOC-356__visual-craft-audit.md 4 Onboarding start choice; LOC-739__visual-sweep.md 102 StartChoice

**Severity:** LOC-356 P2 (VC-01); LOC-739 minor

**Full evidence:** 11-onboarding-start-choice.png (2026-10-20); 102 render. The solid main-button piece (LOC-398) may touch the grey Continue but this is not confirmed. Onboarding is not in the approved PNGs.

**State in the code:** none (combine 60e99d6a4 solid main button possibly related, unconfirmed)

## F-030 (b) Onboarding / length and early commitment

**Problem:** Choosing "Set up coaching" commits the user to a long wizard (about 21 taps, 11 decisions, varying "of 7" and "of 5" counts, 4,264 lines of code) with no way back to the 5-tap library route, before they see any app value.

**Sources:** LOC-353__baseline-inventory.md Part B 5 Onboarding length; LOC-354__journey-audit.md B-J2-1

**Severity:** B-J2-1 P1 (confidence medium-high); R0120 none given (INFERRED concern)

**Full evidence:** StartChoiceScreen.js:116 (navigation.replace removes StartChoice); ProOnboardingScreen.js:125 (TOTAL_STEPS = 8), :329-334, :362, :1131; about 26 taps with sign-in before the plan is seen. Fix: "About 2 minutes, 7 short steps", back to StartChoice on step 2, "finish later" after step 4 via coachingDeferred. Not in the approved PNGs.

**State in the code:** none

## F-031 (b) Onboarding / pre-selected defaults

**Problem:** Session length (60 min), reminder hour (7), check-in day (Sunday) and units (imperial, stone) are pre-selected, which may contradict the "no defaults" onboarding rule while days per week is deliberately blank, and metric users pay extra taps for four unit switches.

**Sources:** LOC-354__journey-audit.md B-J2-6; LOC-354__journey-audit.md J2 flow table, step 3 (Training week) and steps 1/7b

**Severity:** B-J2-6 P3 (confidence low); R0203 none given

**Full evidence:** ProOnboardingScreen.js:763, 766, 882, 898, 3743, 739, 721; founder law at 182-186; validateStep4 at 1385-1389. Founder decision on rule scope needed. Not in the approved PNGs.

**State in the code:** none

## F-032 (b) Onboarding / jargon in wizard copy

**Problem:** Jargon in the wizard (Baseline, Body composition, volume, phase, weak points, V-taper, X-frame, Powerbuilder, protein tier, check-in rhythm, block, recovery week) may confuse new users, although most have tooltips.

**Sources:** LOC-354__journey-audit.md J2 jargon list

**Severity:** none given

**Full evidence:** ProOnboardingScreen.js:198-203, 237-240, 2608, GLOSSARY.volume; tooltips exist (U-E-1). Not in the approved PNGs.

**State in the code:** none

## F-033 (b) Onboarding / account step comment

**Problem:** A code comment says step 1 is "OAuth only (Apple/Google)" although the sheet also offers email and password, and step 1 never renders for a signed-in user.

**Sources:** LOC-353__baseline-inventory.md Part B 5 Onboarding stale comment and email sign-in

**Severity:** P3

**Full evidence:** ProOnboardingScreen.js:900, 954-976; AuthSheet.js:1-50. Comment-only correction. Not in the approved PNGs.

**State in the code:** none

## F-034 (b) Onboarding step 6 (training style / targets) form rhythm

**Problem:** An orphan 48 dp amber icon tile sits at the top of the form, label-to-field gaps vary from 5 dp to 50 dp, drop-downs are amber-outlined, chips are button-sized and the step label uses a hyphen.

**Sources:** LOC-356__visual-craft-audit.md VC-26 Step 6 form rhythm

**Severity:** P2 (confidence high; complexity M)

**Full evidence:** 12-onboarding-training-style, "Step 6 of 7 - Targets". Not in the approved PNGs.

**State in the code:** none

## F-035 (b) Pro onboarding / labels and wording consistency

**Problem:** Labels and wording differ from the Settings screens for the same fields, chips look tappable but are labels, the step label duplicates the title, and body-fat guidance contradicts itself.

**Sources:** LOC-739__visual-sweep.md 103 ProOnboarding (+coaching, bodyfat)

**Severity:** none given

**Full evidence:** Sentence case vs CAPS; "Anything to bring up? (optional, up to 3)" vs "WEAK POINTS (OPTIONAL, MAX 3)"; "This step sets" chips; "Skip this if you are not sure" vs "Leave it blank only if you genuinely do not know". Not in the approved PNGs.

**State in the code:** none

## F-036 (b) Notification tap and deep link handling

**Problem:** A notification tap is retried 20 times at 150 ms then silently dropped, and a deep link opened before sign-in or mid-onboarding is dropped, so the user lands on Today with no explanation.

**Sources:** LOC-354__journey-audit.md B-J11-4; LOC-354__journey-audit.md J11 deep links

**Severity:** B-J11-4 P2 (confidence medium); R0317 none given

**Full evidence:** RootNavigator.js:1368-1390, 982-994 (stashChallengePath pattern), 1001-1102. Fix: store the target and replay when MainTabs mounts. Not in the approved PNGs.

**State in the code:** none

## F-037 (b) Settings / list length, depth and wording

**Problem:** A 14-row settings list has no search, long comma-list subtitles and technical wording ("Show the science", "Cycle tracking", "Restore a snapshot", "Back up app data (JSON)"), common tasks sit 4 taps deep, and Settings highlights the Coach tab.

**Sources:** LOC-354__journey-audit.md B-J12-3; LOC-354__journey-audit.md B-J12-5; LOC-354__journey-audit.md J12 task counts; LOC-739__visual-sweep.md 077 Settings

**Severity:** B-J12-3 P2 (confidence medium-high); B-J12-5 P3 (confidence low); others none given

**Full evidence:** SettingsScreen.js:26-147, 58-70; SettingsCoachingScreen.js; SettingsWorkoutScreen.js:218; SettingsDataScreen.js:454-455, 510-522. Fix: client-side search, sub lines, exclusive subtitles. Settings is not in the approved PNGs.

**State in the code:** none

## F-038 (b) Settings > Profile / target-changing fields

**Problem:** Settings Profile lets the user edit sex, height and age (which feed calorie and safety floors) with no warning that targets will change, whereas the wizard gives the same fields a sensitive note.

**Sources:** LOC-354__journey-audit.md B-J12-4; LOC-362__transformation-roadmap.md Section 10 row 7 (B-J12-4)

**Severity:** B-J12-4 P2 (flag, confidence low); R0873 none given

**Full evidence:** SettingsScreen.js:134-139; SettingsProfileScreen save logic not read. Safety-adjacent: excluded from P2-11 by L19 and needs the founder and ED-safety owner before any change. Approved-Coach.png shows only a "Your profile / allansdoug" row, not the profile editor.

**State in the code:** none

## F-039 (b) Notification settings / structure

**Problem:** Two settings screens (Notifications and Coaching reminders) split one reminders mental model, each admitting the other exists, so a lifter wanting to stop the 7 a.m. buzz must guess where it lives.

**Sources:** LOC-354__journey-audit.md B-J14-1; LOC-354__journey-audit.md B-J14-1 (severity from summary table)

**Severity:** P2 (summary table; confidence high)

**Full evidence:** SettingsScreen.js:58-70; NotificationSettingsScreen.js ~745; CoachingRemindersScreen.js:429-436. Fix: one Reminders screen with sections (Weigh-in, Check-in, Training, Meals, Community, Quiet hours). Not in the approved PNGs.

**State in the code:** none

## F-040 (b) Notification settings / time selection

**Problem:** Reminder times are chosen from preset lists, not a time picker, so a shift worker training at 05:30 or 21:30 cannot set it.

**Sources:** LOC-354__journey-audit.md B-J14-3

**Severity:** P3 (confidence high)

**Full evidence:** NotificationSettingsScreen.js:49-67 (training 06:00-20:00 in 9 presets; meal 07:00-21:00 in 12; quiet 20:00-00:00 in 7). Not in the approved PNGs.

**State in the code:** none

## F-041 (b) Notification settings / visual

**Problem:** Descriptions sit under dividers so they read as belonging to the next item, "off" toggles show an amber thumb unlike other settings, labels are in capitals, and the screen conflicts with Privacy about marketing.

**Sources:** LOC-739__visual-sweep.md 093 NotificationSettings

**Severity:** none given

**Full evidence:** Amber off toggles vs grey on 078/084/090; "Volyume uses local notifications only, never marketing." vs 090 "News by email ... short surveys". Not in the approved PNGs.

**State in the code:** none

## F-042 (b) Notifications / retired billing categories

**Problem:** Retired billing and trial notification categories (cascade_gate, subscription_payment_failure, subscription_expiring, coach_trial_ending, trial_day3, partner_cheer) and their channel rows remain in a product with no trial.

**Sources:** LOC-353__baseline-inventory.md Part B 4 Stale billing notification categories

**Severity:** P3

**Full evidence:** categories.js:26-30, 130-140; behaviour-neutral clean-up. Not in the approved PNGs.

**State in the code:** none

## F-043 (b) Settings and Settings > Profile

**Problem:** Settings rows use amber icon tiles where the same rows elsewhere use grey, and Profile repeats its privacy footnote under three fields, has an unlabelled name input and uses ft/in for height.

**Sources:** LOC-356__visual-craft-audit.md 4 Settings; LOC-739__visual-sweep.md 083 SettingsProfile

**Severity:** none given

**Full evidence:** 13-settings, 083-SettingsProfileScreen; footnote "Saved to your Volyume account so it comes back if you change phone. No other Volyume user can see it." 085-SettingsDisplayScreen not opened in LOC-356. Not in the approved PNGs.

**State in the code:** none

## F-044 (b) Settings > Display and Units

**Problem:** Section text and segmented controls sit flush against the card border with no inner padding, unit labels are wrongly capitalised ("Kg", "Lbs"), a row title is inconsistent, and the unit setting is not honoured on screen 049 (Kg selected yet "12st 13.5lb" shown).

**Sources:** LOC-739__visual-sweep.md 085 SettingsDisplay; LOC-739__visual-sweep.md 086 SettingsUnits

**Severity:** none given

**Full evidence:** "Appearance" and "Nutrients shown" cards; "Show salt" vs "Fibre"/"Sugars"; more obvious in light theme. The unit-not-honoured part is the more serious defect. Approved-Today.png and Approved-Progress.png show "204 lb" while Today shows kg ("17,192 kg") so units appear inconsistent in the samples, but these are sample values and not evidence either way; not (a).

**State in the code:** none

## F-045 (b) Settings > Your data / wording and wrapping

**Problem:** Developer jargon ("Back up app data (JSON)", "Coach handover report (PDF)"), a "Keep videos for" segmented control that wraps unevenly and ignores text scale, duplicate "No videos on this phone." subtitles and hard-to-parse instructions.

**Sources:** LOC-739__visual-sweep.md 087 SettingsData

**Severity:** none given

**Full evidence:** "7 days" one line, "30 / days" two, "Until I / delete / them" three; at 200% segmented options keep 1x text; "Tap Keep on a video, in Your videos under the exercise's three dots...". Not in the approved PNGs.

**State in the code:** none

## F-046 (b) Settings > Dietary

**Problem:** Voice switches to "we/us", empty text is bigger than the section title subtitle, allergen chips wrap unevenly, and diet chips are duplicated on Profile with a different layout.

**Sources:** LOC-739__visual-sweep.md 088 SettingsDietary

**Severity:** none given

**Full evidence:** "Foods we will not suggest", "tell us"; "Cereals containing / gluten", "Sulphur dioxide / and sulphites". Not in the approved PNGs.

**State in the code:** none

## F-047 (b) Settings / status sentences and voice

**Problem:** Status subtitles use "Off." as a sentence and an "Off by default." prefix, with "Helps us" voice and a title that wraps at a slash.

**Sources:** LOC-739__visual-sweep.md 081 SettingsSignInMethods; LOC-739__visual-sweep.md 090 SettingsPrivacy

**Severity:** minor

**Full evidence:** "Off. Tap to add."; 084 "Off. Everything stays in plain English."; "App lock (Face ID / / fingerprint)". Not in the approved PNGs.

**State in the code:** none

## F-048 (b) Settings > About

**Problem:** About uses jargon and symbols in text and inconsistent "&" versus "and".

**Sources:** LOC-739__visual-sweep.md 091 SettingsAbout

**Severity:** minor

**Full evidence:** "Quick sentiment + optional note"; "Help & FAQ" vs "Privacy and legal"; "Injuries & limitations". Note Approved-Coach.png itself uses "Injuries & limitations", so the new design needs a single convention. Settings About is not shown.

**State in the code:** none

## F-049 (b) Privacy policy screen

**Problem:** Internal tech terms are shown to users ("Supabase's EU region", "row-level security", "Auth tokens", "leanness band").

**Sources:** LOC-739__visual-sweep.md 096 PrivacyPolicy

**Severity:** minor

**Full evidence:** Privacy copy is locked, so rewording needs the founder. Not in the approved PNGs.

**State in the code:** none

## F-050 (b) Settings > About / Debug log

**Problem:** A developer-facing debug log screen is reachable by ordinary users from Settings > About, with lowercase raw enums as chips and developer copy.

**Sources:** LOC-353__baseline-inventory.md 1.4 DebugLog row; LOC-739__visual-sweep.md 097 DebugLog

**Severity:** R0683 minor

**Full evidence:** DebugLogScreen (260 lines) from SettingsAboutScreen, "live but developer-facing"; chips "all · 0", "error · 0", "Sync diag", "No entries."; fontFamily 'monospace'. Not in the approved PNGs.

**State in the code:** none

## F-051 (b) Community / gym challenge copy and calm-mode transmission

**Problem:** Challenge screens say "Volyume is free. Completing a challenge with a final score of 50 or more earns free for life", which contradicts a fully free product, and consent text says the server learns whether calm mode is on.

**Sources:** LOC-353__baseline-inventory.md Surprise 8 Free-for-life challenge copy and calm-mode transmission

**Severity:** none given

**Full evidence:** src/lib/challenges/copy.js:8-13, 39, 40. Approved-Community shows Feed, People, Groups, You with no challenge screen, but that does not prove the challenge feature is gone, so not (c).

**State in the code:** none

## F-052 (b) Community / edit profile

**Problem:** The overline duplicates the field label, a third goal vocabulary is used, no chip shows as selected, the link looks like plain text, and every field in its own card makes the page long.

**Sources:** LOC-739__visual-sweep.md 057 CommunityEditProfile

**Severity:** none given

**Full evidence:** "PLACE" above "Place"; goal chips (Build muscle/Get stronger/General fitness/Returning to training) vs 020 and Coach; "Add another gym". Edit-profile screen not shown in the approved PNGs.

**State in the code:** none

## F-053 (b) Community / other person's profile

**Problem:** A person's profile is a blank page with only a "Follow to see their training posts." pill and no name, avatar or error, so it looks broken.

**Sources:** LOC-739__visual-sweep.md 058 CommunityProfile

**Severity:** none given

**Full evidence:** 058 render; may be a harness artefact, needs a real-data check. Not in the approved PNGs.

**State in the code:** none

## F-054 (b) Community / training profile and privacy screens

**Problem:** Overlines or headers duplicate row titles or the tab name, with jargon wording, an orphan word wrap and a long capitals label.

**Sources:** LOC-739__visual-sweep.md 071 CommunityTrainingProfile; LOC-739__visual-sweep.md 079 CommunityPrivacy

**Severity:** minor

**Full evidence:** "TRAINING TOGETHER" + "Open to training together"; "never anything more detailed than a band"; header "Community"; "Nobody" orphan; "WHO CAN SEND YOU CONNECTION REQUESTS"; "What is shared" appears a third time. Not in the approved PNGs.

**State in the code:** none

## F-055 (b) Account / sign-out / progress photos, scans and clips

**Problem:** Signing out deletes progress photos, scans and video clips that exist only on the phone, while the confirmation dialog tells the user their data is safe in the cloud.

**Same problem also stated as:** Signing out deletes progress photos, body scans and workout videos that exist only on the phone while the dialog says "Your data is safe in the cloud", so a lifter can lose their physique record after being told the opposite, and the dialog offers no "back up first" and cannot name counts.

**Sources:** LOC-353__technical-assessment.md A-10; LOC-353__baseline-inventory.md Part B 7 Sign-out wipe and misleading dialog; LOC-362__executive-assessment.md How far from world-class (Trust, sign-out); LOC-362__technical-improvement-assessment.md T-1; LOC-362__transformation-roadmap.md P0-1 (what and why); LOC-362__transformation-roadmap.md F-5; LOC-396__description.md P0-1 / A-10; LOC-396__description.md B-J12-2 (related finding in P0-1); LOC-396__description.md P0-1 acceptance criteria 1 and 2 and lead notes

**Severity:** LOC-353 A-10 P0 (confidence high; PROTECTED: account/data); LOC-353 A-10 P0; LOC-362 T-1 P0 (A-10); roadmap P0-1 P0 (confidence high); F-5 A-10 P0; LOC-396 P0 (part of P0-1); R0707 and R0880 none given

**Full evidence:** Carried over. useAccountActions.js:74-80 (dialog text at :78), deviceWipe.js photo_files and snapshots, scan tables absent from sync registry. The sign-out truth fix (LOC-396/425) is built on the combine branch but unmerged. Not (a): the approved PNGs show no sign-out dialog or settings. I did not inspect the commit, so whether the export or optional sync before wipe (M) is included, or only the honest copy (S), is unconfirmed. // [F-055] Dialog text at src/hooks/useAccountActions.js:74-80 (:78); wipe in src/lib/deviceWipe.js and src/lib/database.js:8584-8612 (photo_files, snapshots); media absent from sync/registry.js; backup excludes images. Also "Sign out anyway" after a failed push loses unsynced changes (R0122). F-5 recommendation (a): honest warning with counts and a "Back up first" action ("Your 14 progress photos, 3 scans and 2 workout videos are only on this phone..."); mechanism does not wait for F-5, wording does. No sign-out screen is in the approved PNGs, so not (a). Built but unmerged.

**State in the code:** combine branch ef2f99dc8 (sign-out truth; also b85940495 profile picture counted, ef56c6e17 clear workout history deletes videos); candidate 03fda3515 (LOC-396); built but unmerged, nothing on main; combine branch ef2f99dc8 (sign-out truth) and b85940495 (profile picture counted); LOC-396 candidate 03fda3515 (never reviewed). Not on main.

## F-056 (b) Data backup and sync of photos, scans and clips

**Problem:** Photos, scan scores and clips are never synced to the cloud and the existing backup leaves images out, so device-only media have no copy anywhere else.

**Same problem also stated as:** Sync can fail quietly (best-effort paths swallow errors, and the user sees nothing when pushes fail beyond the retry window) and progress photos, scans and clips are not synced, so a user can believe data is in the cloud when it is not.

**Sources:** LOC-396__description.md P-8 (related finding in P0-1); LOC-353__technical-assessment.md P-8; LOC-362__technical-improvement-assessment.md T-18; LOC-362__transformation-roadmap.md P3-06

**Severity:** consequence is A-10 P0); roadmap P3-06 none given (P0-1 for media)

**Full evidence:** Carried over as a deferred founder decision: F-5 option (d) optional cloud sync (Dublin region, Article 9 data, schema and storage cost) was not chosen; option (a) was chosen for LOC-396. Not (a): no sync or settings screen in the approved PNGs. Not (c): deferred, not dropped. // [F-056] .catch(() => {}) house convention; src/lib/sync.js, src/lib/sync/*, src/lib/syncQueue.js, sync/telemetry.js (dashboards not inspected); 18 table modules plus legacy sync.js. Sync and error states are not in the approved PNGs. Depends on P0-1.

**State in the code:** none for sync (ef2f99dc8 only makes the sign-out warning truthful)

## F-057 (b) Progress photos / storage

**Problem:** Progress photos are stored as plain JPEG files in the app's private folder, not encrypted by the app (the database key does not protect them), and are never uploaded.

**Same problem also stated as:** Progress photos are plain JPEGs with no application-layer encryption while other health data is encrypted, and the backup JSON of health data is unencrypted when handed to the share sheet.

**Sources:** LOC-353__baseline-inventory.md Part B 2.2 Progress photos unencrypted; LOC-353__baseline-inventory.md Surprise 12 Photos and backup unencrypted

**Severity:** none given

**Full evidence:** progressPhotos.js:1-30, 264-268; EXIF/GPS stripped on save; iOS backup exclusion via native module. INFERRED: no encryption code seen. Needs a founder or privacy decision whether this is acceptable. Not (a): no storage views in the PNGs. // [F-057] progressPhotos.js:1-30; src/lib/dbCrypto.js (SQLCipher for the rest); dataBackup.js. INFERRED for the unencrypted share. Needs a founder/privacy decision; carried over as an open item. Approved Progress PNG shows "Progress photos / Add your first set of photos" row only, nothing on storage.

**State in the code:** none

## F-058 (b) Programme creation / legacy engine and file size

**Problem:** The old planEngine (3,714 lines) is still the path for kettlebell and circuit templates and planAutoGen.js (2,793 lines) holds all three engine paths, so programme-creation code is hard to reason about.

**Sources:** LOC-353__baseline-inventory.md Part A 3.3 Legacy planEngine and large planAutoGen

**Severity:** none given

**Full evidence:** planEngine.js; poolGenerator.js (211 lines); planAutoGen.js. Maintainability item, low priority. Not (a): code only.

**State in the code:** none

## F-059 (b) Plan library / programme creation, personal-to-product coupling

**Problem:** The founder's own plan ("Mens Physique Off Season - Allan") ships in the public plan library and a hard-coded programme ID tied to it is protected from every automatic path, which couples a personal set-up to the product.

**Sources:** LOC-353__baseline-inventory.md Part A 3.1 Plan library personal plan; LOC-353__baseline-inventory.md Part A 3.3 Protected programme coupling

**Severity:** none given

**Full evidence:** lib/library/offseasonAllan.js; seedRoutines.js:45 (seed key v18, about 58 seeded plans); structure/release.js:26-29 PROTECTED_PROGRAMME_IDS. Source hint: the founder's personal configuration is not a limit of normal programme creation. Approved-Train.png shows the active programme titled "Men's Physique Off Season - Allan", but that is the founder's own sample data and does not remove the library coupling for other users.

**State in the code:** none

## F-060 (b) Weekly check-in / authored-plan legs question

**Problem:** The check-in asks "Do your legs look flat in your shorts?" only on the founder's authored plan, which is a personal coupling and a body-image-sensitive self-assessment that changes training volume.

**Sources:** LOC-353__baseline-inventory.md Part A 5.2 Authored-plan-only check-in question; LOC-354__journey-audit.md B-J10-9

**Severity:** R0304 P2; R0079 none given

**Full evidence:** WeeklyCheckInScreen.js:1442-1452, 474-483 (authoredLegsQuestionDue), :1444; legsQuestionDue not read in full. Fix proposed: phrase as a training outcome ("Do you want more quad and hamstring work next block?"). Check-in form is not in the approved PNGs.

**State in the code:** none

## F-061 (b) Programme creation / equipment

**Problem:** Equipment is a single choice of 8 kits with no per-item checklist, and choosing Kettlebells or Bands does not rebuild the plan but only offers a library plan.

**Sources:** LOC-353__baseline-inventory.md Part A 2.5 Equipment is coarse

**Severity:** none given

**Full evidence:** lib/equipmentOptions.js:22-31; PlanUpdateScreen.js:740-757; planAutoGen.js:442 equipmentReachable. Per-item gap INFERRED. Approved-Train.png only shows a row "Adjust training plan / Schedule, equipment and focus", not the equipment screen, so the finding is not fixed by it.

**State in the code:** none

## F-062 (b) Programme creation / exercise and set caps

**Problem:** Hard caps of 8 exercises and 25 working sets per session conflict with the rule of not cutting exercises to fit time, and it is unverified whether the caps still bind the structure engine.

**Sources:** LOC-353__baseline-inventory.md Section 11 item 17 D45 caps vs D219

**Severity:** none given

**Full evidence:** MAX_EXERCISES_PER_SESSION = 8 planEngine.js:1075; structure rulebook limits 8 exercises and 24 working sets. Unverified, flagged to the engineering audit; needs verification before a fix.

**State in the code:** none

## F-063 (b) Progression / load suggestion without effort rating

**Problem:** If a lifter never rates a session, a topped rep range gives HOLD_EFFORT_UNKNOWN and the weight never advances, with no rep-based fallback and no clear nudge to rate.

**Same problem also stated as:** The weight on the bar only goes up if the lifter opens an optional, folded-away "how hard was that" rating on the summary, so anyone who skips it is held at the same load for weeks and nothing explains why.

**Sources:** LOC-353__baseline-inventory.md Part A 4.1 Progression rule needs rating; LOC-353__baseline-inventory.md Part A 4.1 Consequence (rating nudge not traced); LOC-362__transformation-roadmap.md Section 10 row 1 (A-11b); LOC-353__technical-assessment.md A-11; LOC-353__baseline-inventory.md Part A 1.3 WorkoutSummary session rating collapsed; LOC-361__independent-review.md 4 Spot-check 16 A-11 and 7.1 A-11 printed as a visible broken promise; LOC-362__executive-assessment.md How far from world-class (Trust, progression) and The four changes that matter most (4); LOC-362__technical-improvement-assessment.md T-4; LOC-362__transformation-roadmap.md P1-12 (rating card)

**Severity:** LOC-353 A-11 P1 (R0073, R0074); R0867 none given; LOC-353 A-11 P1 (confidence high for rule, medium for prevalence; protected deterministic engine); LOC-362 T-4 P1; LOC-362 roadmap P1-12 A-11a P1; LOC-361 and LOC-362 exec summary none given

**Full evidence:** livePrescription.js:447-511 (nextSessionOpeningLoad), :490-506; WorkoutSummaryScreen.js:313, 364-370 (allowRating). Changing it alters deterministic engine output, so per LOC-362 L19 it goes to the founder as a finding. P1-12 builds part (a) only. Not (a): no logger or summary in the PNGs. // [F-063] livePrescription.js:487-509 (HOLD_EFFORT_UNKNOWN when no rating, hold on 4-5, advance only on 1-3); WorkoutSummaryScreen.js:313 feedbackExpanded starts false and is pinned by a test. Plan: part (a) single inline one-tap "How hard was that?" on the summary and a visible reason on Today/Train when a hold exists because no rating was given (UI, can proceed); part (b) rep-based engine fallback is an engine change that goes to the founder as a finding (L19). R0714 also names charts and records, which are carried in rows F-163 and F-237. The approved PNGs show no summary screen, so not (a).

**State in the code:** none

## F-064 (b) Today hero (planned exercise loads)

**Problem:** The proposed Today hero would print planned loads that the logger may later lower after the readiness check, and the load can stay the same for weeks for users who skip rating.

**Same problem also stated as:** Showing loads on the Today hero could disagree with the weights the logger seeds, because readiness can lower the load after Start; the draft printed loads the app does not have.

**Sources:** LOC-361__independent-review.md R-11 Medium; LOC-362__comments.md L4; LOC-362__transformation-roadmap.md P2-01 (loads on Today); LOC-362__transformation-roadmap.md R-11

**Severity:** Medium (R-11); LOC-362 L4 none given; P2-01 none given (R-11 option b, A-11); R-11 Medium

**Full evidence:** Approved-Today.png: the Next workout card shows only "Upper Chest & Arms" and "7 exercises" with a solid dark "Start workout" button, no per-exercise loads, so the feature the finding is about (loads printed on the hero) does not exist in the new design. The "load never advances without rating" half is carried in row F-063. // [F-064] Ruled L4: sets x reps only until loads come from the same pure function the logger seeds from, with an agreement test, and after the A-11a rating lands. livePrescription.js readiness/re-entry trim :289-296; HomeScreen.js:1746-1759. Approved-Today.png shows "7 exercises" only, no loads, consistent with the ruling; the agreement test remains a to-do.

**State in the code:** none

## F-065 (b) Training blocks / deload timing

**Problem:** Block weeks (RIR, volume, deload) advance by calendar days while the next workout is chosen by session order, so someone training fewer sessions still reaches the deload week and the two clocks can disagree.

**Sources:** LOC-353__baseline-inventory.md Part A 4.2 Deload calendar versus session sequencing

**Severity:** none given

**Full evidence:** blockProgression.js:11-17; getCurrentBlockWeekIndex database.js:6560-6565; mesocycle.js:164-171. INFERRED; the release-week mechanism at database.js:11042-11059 was not traced. Needs owner ruling. Approved-Train.png shows "Week 3 of 8" but nothing about how the week is counted.

**State in the code:** none

## F-066 (b) Weekly check-in gates and billing-era gating

**Problem:** Up to six gate screens (come back on Sunday, thin weights and so on, driven by trial-era minimum-days rules) stand between the user and their own check-in, "Check in anyway" exists on only two, and a new user is not told why check-in is unavailable.

**Sources:** LOC-353__baseline-inventory.md Part A 5.1 trialActivation naming and gating; LOC-354__journey-audit.md B-J13-2; LOC-354__journey-audit.md J13 flow row 1 (This week card meaning); LOC-362__transformation-roadmap.md P2-15

**Severity:** R0342 P2 (B-J13-2); others none given (R0830 roll-up covers B-J13-2, B-J13-3, B-J13-4, B-J13-6, B-J7-7, B-J7-8, B-J7-9, B-J11-5, B-J11-6)

**Full evidence:** WeeklyCheckInScreen.js:80, 212-217, 1730-1960, 868-874; lib/trialActivation.js (FIRST_CHECKIN_MIN_DAYS, MIN_WEIGH_INS). Fix proposed: allow an early submit stored as "early check-in" without a gate page. R0830 is a roadmap roll-up whose other items are in rows F-067, F-068, F-071 and in rows owned by other buckets (heatmap and recap reach, plateau verdict on three sessions). Approved-Coach.png shows only "Weekly check-in / Due in 5 days", no gate states.

**State in the code:** none

## F-067 (b) Weekly check-in wizard versus fast path

**Problem:** A week with a thin diary and no target yet falls into the 7-tap wizard instead of the one-card fast path.

**Sources:** LOC-354__journey-audit.md B-J13-3

**Severity:** P3

**Full evidence:** WeeklyCheckInScreen.js:856-861. Confidence medium. Check-in form not in the PNGs.

**State in the code:** none

## F-068 (b) Weekly check-in submit

**Problem:** A notification-permission alert ("Daily weight reminders ... Enable a daily nudge?") interrupts the moment just before the coaching result is shown.

**Sources:** LOC-354__journey-audit.md B-J13-4

**Severity:** P3

**Full evidence:** WeeklyCheckInScreen.js:1076-1099. Fix: ask earlier, once, with context. Not in the PNGs.

**State in the code:** none

## F-069 (b) Coach tab "This week" card and decision explanation

**Problem:** The Coach "This week" card is one line that is both status and action ("First check-in 19 July", "This week's decision, See why"), does not say whether the plan changed, and the reason for the decision is only visible after opening it.

**Sources:** LOC-354__journey-audit.md B-J13-1; LOC-354__journey-audit.md B-J13-5; LOC-362__transformation-roadmap.md P1-14

**Severity:** B-J13-1 P1; B-J13-5 P2; R0799 P1 (B-J13-1), P2 (B-J13-5, B-J2-5), VC-16 layout

**Full evidence:** YouScreen.js:60-66, 100-162, 405-440. Fix: add a sub line with the verdict ("Calories adjusted to 2,550 kcal" or "No changes"). Approved-Coach.png shows part of this: a "Current training status / Training on track / Latest weekly review 16 Nov" card with a solid "View coaching review" button, plus a separate "Weekly check-in / Due in 5 days" row, so status and action are separated. It does not show the verdict (whether the plan changed), so partial cover only. R0799 also bundles the scale-chip layout (F-074) and the deferred-user card (F-070).

**State in the code:** none

## F-070 (b) Coach tab "This week" card (user who has not enabled coaching)

**Problem:** A user who has not enabled coaching sees a "First check-in not open yet" countdown card that opens a check-in screen which then asks them to set up coaching.

**Sources:** LOC-354__journey-audit.md B-J2-5

**Severity:** P2

**Full evidence:** SOURCE-ONLY plus INFERRED. YouScreen.js:406-431 (not gated by coachingSetUp), WeeklyCheckInScreen.js:1706. Fix: gate the card or show the setup card in its place. Approved-Coach.png shows only the coaching-enabled state ("Weekly check-in / Due in 5 days"), so this is not shown fixed.

**State in the code:** none

## F-071 (b) Coach output Apply action

**Problem:** Apply is a second action after reading the decision, so a user who leaves without pressing it leaves targets unchanged with no persistent reminder.

**Sources:** LOC-354__journey-audit.md B-J13-6

**Severity:** P2

**Full evidence:** CoachOutputScreen.js:200-320; DiaryScreen.js:2005. Confidence low; re-surfacing on the Today line not traced (NOT DETERMINED). Coach decision screen not in the PNGs.

**State in the code:** none

## F-072 (b) Weekly decision, coach apply

**Problem:** Training and nutrition decisions are applied separately, so the combined coach does not read as one weekly decision.

**Same problem also stated as:** The coaching for training and nutrition together is not shown as one thing, so the product's main selling point is not clear to the user.

**Sources:** LOC-362__transformation-roadmap.md P3-02; LOC-355__competitive-benchmark.md C-7

**Severity:** P3 strategic

**Full evidence:** Check-in output and coachApply.js. Proposal: apply actions from 2 to 1; calorie floors and ED gates unchanged. Not in the PNGs. // [F-072] MacroFactor Workouts has no shared coaching at launch (S15, claim); Volyume check-in reads both (01-today.png stale; CURRENT-APP-MAP.md). Proposal: one weekly decision card naming training and nutrition decisions with one apply action (complexity M to L). Risks: floors in coachApply.js must be re-enforced; no change to ED gates. Approved-Coach.png (opened) shows "Training on track" and "Weekly summary / Training, nutrition and weigh-ins >" but no combined decision card, so it is only hinted at. Confidence medium-low.

**State in the code:** none

## F-073 (b) Weekly check-in answer buttons (text)

**Problem:** Answer buttons print their name and then the stored value beneath it, so food answers read "Yes yes", "No no", "Didn't track untracked", and screen readers say "Yes, yes of 5".

**Sources:** LOC-739__findings.md Check-in table row 1; LOC-362__transformation-roadmap.md P1-02 (VC-16 value-line); LOC-400__description.md VC-16 value-line bug

**Severity:** P1 (VC-16 value-line bug; LOC-362 P1-02, LOC-400); R0546 none given

**Full evidence:** ChipRow prints `${opt.label}\n${opt.value}` (WeeklyCheckInScreen.js:130-133). Fix 6e16d601f adds src/lib/checkInChipText.js (stored value unchanged; after render shows "Yes", "No", "Didn't track"; scales still word then number); reviewer and QA approved. It exists only on the unmerged combine branch (LOC-400 six small faults); LOC-739 notes it was waiting on a publish question on LOC-303. Not (a): check-in form not in the PNGs, and the fix is not on main.

**State in the code:** combine branch 7df1225b0 (six small faults); candidate 6e16d601f (approved); built but unmerged

## F-074 (b) Weekly check-in scale chips (layout)

**Problem:** The 1-to-5 scale buttons ("Low 1", "Below normal 2") are uneven, wrap onto several lines and at small widths or large text are cut off ("Moderat", "Norma").

**Sources:** LOC-356__visual-craft-audit.md VC-16 Check-in scale chips; LOC-739__findings.md Check-in table row 2

**Severity:** P1 (VC-16, confidence high)

**Full evidence:** Number is pasted into the button text because Chip.js has no second line (ChipRow WeeklyCheckInScreen.js:120-140). Text half of VC-16 is F-073 (built). Layout half deferred to roadmap P1-14 with no task; LOC-739 plan piece 1 (shared ScalePicker, sub-label slot in Chip.js) was cancelled as superseded by LOC-742. Fix: number as small eyebrow above the word, fixed-width cells. Not in the PNGs.

**State in the code:** none

## F-075 (b) Weekly check-in at large text and light theme

**Problem:** At 200% text the check-in labels and values truncate ("Trainir", "Weigh", "7 days logge...") while chips and segmented text do not scale, so hierarchy inverts, and in light theme the disabled main button becomes pale peach with a low-contrast label.

**Sources:** LOC-739__visual-sweep.md 043 WeeklyCheckIn (baseline)

**Severity:** none given

**Full evidence:** Same screenshot also lists the duplicate "Quick check-in" header (F-076), clipped chips (F-074), hint under the wrong button (F-077) and the jargon footnote (F-078); those are carried in their own rows. Partly covered by LOC-739 plan piece 1 (cancelled). Not in the PNGs (no check-in, no large-text view).

**State in the code:** none

## F-076 (b) Weekly check-in header

**Problem:** The header reads "Weekly check-in / Quick check-in" and then "Quick check-in" again as the heading, because the check-in builds its own header.

**Sources:** LOC-739__findings.md Check-in table row 6

**Severity:** none given

**Full evidence:** WeeklyCheckInScreen.js:2005 (header) and :1595 (heading). Not fixed; waits in parked LOC-405 (P1-09), which as written may not catch it (check-in builds its own header). See also F-129 for the same pattern on other stack screens.

**State in the code:** none

## F-077 (b) Weekly check-in main action

**Problem:** A disabled main button "See this week's coaching" sits above an equal-size "Add more detail", so there is no clear main action, and the reason it is disabled is printed under the second button instead of under the disabled one.

**Sources:** LOC-356__visual-craft-audit.md 4 Weekly check-in disabled primary; LOC-739__findings.md Check-in table row 9

**Severity:** none given

**Full evidence:** WeeklyCheckInScreen.js:2124. Plan: reason directly under the button. Approved-Today.png and Approved-Coach.png show a single solid ink main button per screen, which is the same principle, but the check-in form itself is not shown, so not (a).

**State in the code:** none

## F-078 (b) Weekly check-in footnote

**Problem:** The footnote "From your logged sessions: 3 of 4, from your diary: 0 of 7 days logged" is two fragments joined by a comma, "3 of 4" has no noun, and the diary count is repeated in the question below.

**Sources:** LOC-739__findings.md Check-in table row 5

**Severity:** none given

**Full evidence:** Diary Mon-Sun WeeklyCheckInScreen.js:560-565; hint :1664. Not in any audit finding. Plan: rewritten footnote saying which days are covered.

**State in the code:** none

## F-079 (b) Check-in vocabulary (check-in, coaching result, Today cards)

**Problem:** The same answer is worded three ways ("Yes" / "Hit it" / "Hit your target") because the words are written out separately in each place.

**Sources:** LOC-739__findings.md Check-in table row 10

**Severity:** none given

**Full evidence:** WeeklyCheckInScreen.js:1334-1336, :1553, :1670-1672; viewCopy.js:166-170; ReadinessCards.js:423-425. Plan: one vocabulary module imported by viewCopy.js and ReadinessCards.js.

**State in the code:** none

## F-080 (b) Weekly check-in (plan piece 1 items not recorded elsewhere)

**Problem:** The check-in offers the photo scan before the week's answers, shows unexplained dots, repeats weight trends and words the training answer as a guess rather than a plain sentence.

**Same problem also stated as:** The progress-scan offer is the first thing on the check-in page and comes back on every visit because "Not now" only lasts for that visit. Grey dots mean "filled in from your logs" but nothing says so, and screen readers get nothing.

**Sources:** LOC-739__plan.md Piece 1 check-in wording, layout and honest labels; LOC-739__findings.md Check-in table row 7 "scan offer first and returns every visit"; LOC-739__findings.md Check-in table row 8 unexplained grey dots

**Severity:** none given

**Full evidence:** Plan piece 1 (proposed, not built, cancelled as superseded by LOC-742) also covers answer words (F-079), footnote (F-078), "Quick check-in" once (F-076), disabled-button reason (F-077) and even 1-to-5 layout (F-074); this row holds the remaining items: scan offer moved below the week with a weekly "Not now", no unexplained dots, one shared weight count/trend helper, plain training sentence. Files: checkinDerive.js, Chip.js, new ScalePicker. Scan card position on LOC-402 recorded. // [F-080] WeeklyCheckInScreen.js:2025-2030, dismissal :261-263. Not fixed; parked task LOC-402 (P1-05) restyles it but not placement or memory. Plan: move it below the week and remember "Not now" for the week. Check-in form not in the approved PNGs (Approved-Coach.png shows only "Weekly check-in / Due in 5 days >" as a row). // [F-080] WeeklyCheckInScreen.js:1606-1609. Not fixed. Plan: unexplained dots removed (or explained and given an accessible label).

**State in the code:** none

## F-081 (b) Weekly check-in and coach output (Calories line, thin-diary cut)

**Problem:** The Calories line can vanish from the coaching decision, and a cut scaled by adherence can be applied when the diary has fewer than 5 days logged.

**Same problem also stated as:** Answering "Yes" to the food question makes the Calories line silently vanish from the coaching result, because the label table does not recognise the converted word. Answering "Yes, I ate to target" with an empty or sparse diary still counts as on target, so a stalled cut gets a bigger calorie step (150 instead of 100).

**Sources:** LOC-739__plan.md Piece 2 check-in coaching logic; LOC-739__findings.md Coaching logic 2 "'Yes' disappears from the result"; LOC-739__findings.md Coaching logic 3 "'Yes' with no diary evidence"; LOC-739__plan.md Decision B "'Yes' with fewer than 5 diary days"

**Severity:** high; medium (founder decision); R0580 none given

**Full evidence:** viewCopy.js CALORIE_VALUES plus hit/under/over mapping; decision B: cap the adherence-scaled cut when daysLogged < 5 and self-report. Proposed, not built, superseded by LOC-742. The joint-pain question, back behaviour and decisions A and D are carried in F-082 to F-085. Calorie floors and RED-S gates untouched. // [F-081] CoachOutputScreen.js:1776-1785 stores the mapCalsAdherence output ("hit"); viewCopy.js:170 CALORIE_VALUES has no "hit"; coachOutputWeekRows.test.js:28 feeds raw "yes" so it passes. Confirmed by the CEO in code. Not fixed. Plan piece 2: add hit/under/over mapping to CALORIE_VALUES with a test on the mapped value. // [F-081] weeklyCoach.js:885 (hit = adherent), :1579 (-150 against -100), :1472 untracked hold, :956 default, :586-588 "no" with no average gives "no". Plan decision B (pending founder decision, recommended as stated): still counts as on target but cannot trigger the larger cut when there are fewer than 5 diary days, and the question says so. Not fixed.

**State in the code:** none

## F-082 (b) Weekly check-in training answer and coach scoring

**Problem:** The app guesses "lighter week" from the session count and saves it as if the user chose it, so the coach scores training worse and can turn "+2 sets" into "hold".

**Sources:** LOC-739__findings.md Coaching logic 1; LOC-739__plan.md Decision A

**Severity:** high (R0556); R0579 none given

**Full evidence:** checkinDerive.js:94; pre-selected at WeeklyCheckInScreen.js:680 and stored at :957; weeklyCoach.js:352 getPerformanceScore (struggled 3 vs 0.75 alone 2). Plan decision A (recommended yes, pending founder): store the derived verdict separately (derivedTrainingPerformance), engine uses sessionAdherence unless the user picks. Changes some weeks' decisions, so founder-gated.

**State in the code:** none

## F-083 (b) Weekly check-in quick form (safety hold)

**Problem:** The quick check-in does not ask about joint pain, so the joint-pain safety hold cannot fire from it.

**Sources:** LOC-739__findings.md Coaching logic 5a

**Severity:** medium

**Full evidence:** Plan piece 2: quick check-in asks the joint-pain question. Not fixed. Check-in not in the PNGs.

**State in the code:** none

## F-084 (b) Weekly check-in navigation

**Problem:** Going back from the full form ("Add more detail") leaves the check-in instead of returning to it.

**Sources:** LOC-739__findings.md Coaching logic 5b

**Severity:** medium

**Full evidence:** Plan piece 2: back returns to the check-in. Not fixed.

**State in the code:** none

## F-085 (b) Weekly check-in full form under open eating-disorder flag

**Problem:** Under an open eating-disorder flag the full check-in form still shows the calorie average and the food question while the quick form hides them.

**Sources:** LOC-739__findings.md Coaching logic 5c; LOC-739__plan.md Decision D

**Severity:** medium (safety rules, founder decision)

**Full evidence:** Plan decision D (recommended yes, pending founder): full form follows the quick form's suppression; calorie floors and RED-S gates untouched. Touches safety rules, so ask before changing.

**State in the code:** none

## F-086 (b) Today, training blocks, goal screens, muscle names (about 30 places)

**Problem:** Internal names reach users ("upper_lower", "hypertrophy", "lean gain" heading, "aggressive_cut" on Today, "JSON", "Supabase", raw muscle keys).

**Same problem also stated as:** About 12 screens show raw internal values or codes to the user.

**Sources:** LOC-739__findings.md Elsewhere: internal names on screen (~12); LOC-739__visual-sweep.md Pattern C raw enums and codes

**Severity:** none given

**Full evidence:** HomeScreen.js:970 `savedPhaseEntry?.label ?? savedNutritionKey` feeding todayLineArbiter.js:187; `MUSCLE_DISPLAY_NAMES[m] // m` at about 30 sites while safe muscleDisplayName exists (algorithms.js:95). Plan piece 3: label lookups, guards and a lint rule. Approved-Coach.png still shows "Build muscle (lean gain)" as a plan title, so that wording is not resolved by the design. // [F-086] Pattern C (for example the lowercase "maintenance" on What changed).

**State in the code:** none

## F-087 (b) Workout settings and Coaching settings

**Problem:** Workout settings shows one word per line (about 30 lines at large text) and the "Calmer coaching" explainer in coaching settings is a bulleted list flattened into one paragraph beside the toggle, with a missing full stop, a wrapping title and jargon option names.

**Same problem also stated as:** The "Session length" description is crushed to one word per line beside the selector (about 30 lines at 200%), the selector has no unit, three components exist for the same setting, and "Default rest / timer" wraps beside a stepper.

**Sources:** LOC-739__findings.md Elsewhere: text squeezed into a column; LOC-739__visual-sweep.md 084 SettingsCoaching; LOC-739__visual-sweep.md 078 SettingsWorkout

**Severity:** R0671 high (top 10); R0567 none given; high (worst cramped-row case; top 10)

**Full evidence:** Inline "•" bullets, 20 lines; "Quietens Home's comparison prompts The safety limits..."; "Session readiness / check"; "Coached / Collaborative / Manual", "Automatic / Supportive / Precise". Plan piece 4. Settings screens are not in the PNGs. // [F-087] 14 lines at 1x; selector "30 45 60 75 90" vs 016 "60 min" vs 022 none; plan piece 4 (never started, cancelled 26 Nov as superseded; fix carried here). Not in the approved PNGs.

**State in the code:** none

## F-088 (b) Today for users without a plan or with coaching deferred

**Problem:** Several setup-flavoured items compete on Today (full offer card, compact coaching row, "Start your first workout" card; "Set up coaching" said three times; "Your current plan stays in place" shown when there is no plan).

**Same problem also stated as:** The rule "Today shows only what needs you today" is mostly but not fully met: a deferred user can see two setup-flavoured items together, and the whole "Your coaching setup" group is hidden for them without the spec saying so.

**Sources:** LOC-354__journey-audit.md B-TAB-TODAY-2; LOC-739__visual-sweep.md 001 Home-quickstart; LOC-354__journey-audit.md J11 SPEC verification (Today up to six items, deferred user two setup items)

**Severity:** R0327 P2; R0590 none given

**Full evidence:** HomeScreen.js:2835, 2912; four actions: Start with a plan [primary], Browse plans, Start your first workout card, Set up coaching; "Not now" clipped by the fold. Approved-Today.png shows only the planned, coached state (one Next workout card), not the no-plan or deferred states, so not (a). // [F-088] HomeScreen.js:2407-2987, 2912-2917 vs 2835, 2428, 2918; YouScreen.js:467; SPEC.md rules 2 and 3; Train "Plans" library row renders only with an active plan (PlansScreen.js:2015-2022). Deferred-user state is not shown in any approved PNG.

**State in the code:** none

## F-089 (b) Today empty state, "Start with a plan" (quick-start user with no profile)

**Problem:** A quick-start user's "Start with a plan" button is a dead end that reports a misleading error.

**Same problem also stated as:** A user who chose the library or builder route and then backed out sees a "Start with a plan" button that can never succeed and a misleading "Could not start your plan. Please try again." message.

**Sources:** LOC-354__journey-audit.md B-TAB-TODAY-3; LOC-362__transformation-roadmap.md P1-02 (B-J2-3); LOC-354__journey-audit.md B-J2-3; LOC-400__description.md B-J2-3 "Start with a plan" dead end

**Severity:** P1 (B-J2-3, INFERRED in LOC-354, reproduce first); LOC-354 B-J2-3 P1; LOC-400 P1

**Full evidence:** PlansScreen.js:1602-1613, startWithPlan.js:125; replacement must not bypass onboarding gates (proOnboarding.sexGate.test.js). B-J2-3 itself belongs to the onboarding bucket if split; this row keeps both references seen here. // [F-089] HomeScreen.js:2776-2797, PlansScreen.js:1602-1613 and 600-603, planAutoGen.js:119 and 2352-2354, startWithPlan.js:125-127, StartChoiceScreen.js:101, coachingSetup.js:30-40. LOC-400 reproduced it at baseline and fixed it in 6e16d601f: a profile with no training goal now returns profile_incomplete and opens the existing coaching set-up route. Built but unmerged on the combine branch (7df1225b0 six small faults); nothing on main.

**State in the code:** 7df1225b0 (combine branch, unmerged); candidate 6e16d601f

## F-090 (b) Today screen, "Workout in progress" (Continue) card

**Problem:** The text on the green resume-workout card is too faint to read, especially in bright light, and this is the path back into a workout after a phone call.

**Same problem also stated as:** The green "Continue workout" card is hard to read: the small "Tap to return to your workout" line is too faint in dark theme, and both lines are too faint in light theme. The Continue-workout card on Home, and the pending set ring in the logger, are too faint against their backgrounds mid-workout.

**Sources:** LOC-400__description.md B-A1 (P1-02 item 1, Continue card contrast); LOC-354__accessibility-findings.md B-A1 (and C1, C2); LOC-362__transformation-roadmap.md P1-02 (B-A1); LOC-354__journey-audit.md Findings register: B-A1 / B-A2 (accessibility doc) row

**Severity:** P1; LOC-354 B-A1 P1; LOC-362 P1-02 P1; LOC-354 P1

**Full evidence:** Sub-line 2.74:1 in dark; title 3.79:1 and sub-line 2.13:1 in light (HomeScreen.js:207-210, 3162-3174). Fix: new ink token onSuccess (#0D0D0D dark, #FFFFFF light), 6.99, 8.42, 5.13 and 5.19:1 across eight palettes, pinned by continueCardContrast.test.js. Reviewer and QA approved 6e16d601f; built but unmerged. Not (a): the in-progress card is not in the approved PNGs. // [F-090] HomeScreen.js:2538-2548, styles :207-210, :3162-3174. onPrimary #0D0D0D at 50% on success #4CAF50 = 2.74:1 (dark, 11 px sub-line); light sub-line 2.13:1, title 3.79:1; bar 4.5:1. Fix: full-strength ink and a darker fill or white ink in light, pinned by a test (continueCardContrast.test.js). Built in LOC-400 (6e16d601f, approved by reviewer and QA) and present in the combine branch commit 7df1225b0, unmerged. The Continue card appears in no approved PNG, and the new design is light-only in samples, so (b). // [F-090] HomeScreen.js:207-210, 3162-3174; SetRow.js:243; complexity S. Validate with computed ratios of at least 4.5 (text) and 3 (non-text) in a pinned test. Approved-Today shows a "Next workout" card with a solid ink "Start workout" button, but no Continue (mid-workout) card and no set ring, so this is not (a). The LOC-400 report lists the Continue card among states it could not render (see F-363), which suggests contrast work on it may exist in 7df1225b0, but this is not confirmed here.

**State in the code:** combine branch 7df1225b0 (six small faults); candidate 6e16d601f; built but unmerged; 7df1225b0 (combine branch, unmerged); candidate 6e16d601f; possibly 7df1225b0 / candidate 6e16d601f (unconfirmed)

## F-091 (b) Today, "Workout in progress" banner

**Problem:** The green "Workout in progress" banner is off-brand (green, not amber) and leaves a big empty gap above the mini player.

**Sources:** LOC-739__visual-sweep.md 001 Home-continue

**Severity:** none given

**Full evidence:** 001 Home-continue render. Contrast part is F-090; this is colour and spacing. Not in the approved PNGs.

**State in the code:** none

## F-092 (b) Today, morning weigh-in row visibility

**Problem:** The weigh-in row sits below the hero so it may need a scroll, is hidden entirely until coaching is set up, and so quick-start users have no Today weigh-in control although Body metrics works for them.

**Sources:** LOC-354__journey-audit.md J9 Flow A, weigh-in strip; LOC-354__journey-audit.md B-J9-2

**Severity:** R0285 P2; R0281 none given

**Full evidence:** HomeScreen.js:2428-2445, 2518-2535; TodayStrip.js:171-208, 287. Approved-Today.png shows "Morning weight / Not logged today / + Log weight" in a grouped card directly under the hero without a scroll, but for a coached user in the not-logged state only; whether it shows for a quick-start user is not shown. Fix: show for anyone who has logged a weight once, or offer it in the setup card.

**State in the code:** none

## F-093 (b) Weigh-in correction (Today and Body metrics)

**Problem:** After a weight is logged the Today weigh-in row disappears, so a fat-fingered weight (for example "182" stone) can only be fixed four or more taps away on Body metrics.

**Sources:** LOC-354__journey-audit.md J9 Flow B, correct a weigh-in; LOC-354__journey-audit.md B-J9-1; LOC-362__transformation-roadmap.md P2-09

**Severity:** B-J9-1 P2; R0282, R0823 none given (R0823 roadmap roll-up also covers B-J9-2 (F-092), B-J9-3 (F-094), B-J9-4 (F-099) and B-J9-9 (F-097))

**Full evidence:** HomeScreen.js:2420-2428; TodayStrip.js:227-250 (logged state exists but Home never renders it); CoachProgress.js:331-337; BodyMetricsScreen.js:1485-1488, 1244. Fix: keep a quiet "Morning weight 82.4 kg, edit" row. Approved-Today.png shows only the not-logged state, so the logged and edit state is unshown.

**State in the code:** none

## F-094 (b) Weigh-in entry, stone and pounds

**Problem:** A stone plus pounds weigh-in is two separate fields on a phone keypad.

**Sources:** LOC-354__journey-audit.md B-J9-3

**Severity:** P3

**Full evidence:** TodayStrip.js:171-208 (placeholders "12st", "7lb"). Fix: single "12.7" with a unit switch or auto-advance. The entry sheet is not in the PNGs.

**State in the code:** none

## F-095 (a) Today, weigh-in row placement (founder decision F-1)

**Problem:** The founder had to decide whether the weigh-in row sits below or above the workout card, since above puts two rows before the hero.

**Sources:** LOC-362__transformation-roadmap.md F-1

**Severity:** none given

**Full evidence:** Approved-Today.png: the "Next workout" card with its solid dark "Start workout" button is first, and the "Morning weight / Not logged today / + Log weight" row sits below it in a grouped grey card, which is the recommended option (a) hero first, weigh-in compact row below. The 48 dp size is not measurable from the PNG.

**State in the code:** none

## F-096 (b) Today, weigh-in count wording

**Problem:** The "4 of 7 weigh-ins" wording invents a daily weigh-in target.

**Same problem also stated as:** A "4 of 7 weigh-ins" wording implies seven daily weigh-ins are expected, which is a new weight-related nudge the app does not make.

**Sources:** LOC-362__transformation-roadmap.md R-03; LOC-361__independent-review.md R-03 High: "4 of 7 weigh-ins" invents a daily-weighing target

**Severity:** High (R-03); High

**Full evidence:** Approved-Today.png "Your week" shows an amber arc "1 of 3 Weigh-ins logged", the weekly "x of 3" form the ruling (L3) recommended instead of "4 of 7". Approved-Progress.png says "5 of 7 weigh-ins logged in the last 2 weeks", which is a two-week count, not a daily target. Check that the 1-of-3 target is the engine's real target when built. // [F-096] trialActivation.js:24 MIN_WEIGH_INS = 3; evidencePanel.js:33, 143-150. Required: "4 weigh-ins this week" or "2 of 3"; no /7 denominator; review other denominators on weight or food. Live in the new design: Approved-Progress.png says "5 of 7 weigh-ins logged in the last 2 weeks. Log two more to assess your weight trend." and Approved-Today.png "1 of 3 Weigh-ins logged"; the first uses a /7 style denominator and nudge, so it needs a founder or safety ruling before build.

**State in the code:** none

## F-097 (b) Body metrics screen order

**Problem:** Estimated Maintenance and Recomposition cards sit above the user's own History log.

**Sources:** LOC-354__journey-audit.md B-J9-9

**Severity:** P3

**Full evidence:** BodyMetricsScreen.js:1573-1580. Fix: History above estimates or collapse. Confidence low-medium. Body metrics screen not in the PNGs.

**State in the code:** none

## F-098 (b) Body metrics wording and chart axes

**Problem:** Body metrics uses lowercase labels and fragments, states the same trend three or four times, shows dual units only here, has orphan wraps and y-axis labels of differing precision ("82 kg" vs "82.2 kg").

**Sources:** LOC-739__visual-sweep.md 037 BodyMetrics

**Severity:** none given

**Full evidence:** "trend weight", "weighed 4 of 4 mornings so far this week"; "Holding steady ... about 0.09 kg a week." in hero, chart caption, Recomposition card and Coach tab; "(4 weigh-ins against 7)"; "up 20 kg (44 lbs)". Not in the PNGs.

**State in the code:** none

## F-099 (b) Progress photo capture flow

**Problem:** Capturing a front, back and side set takes about 12 taps with three non-cancelable alerts (two of which, "Front saved" and "Back saved", only say "turn around"), and no in-flow "analyse this photo?" prompt appears at first capture.

**Sources:** LOC-354__journey-audit.md J9 Flow D, progress photo capture; LOC-354__journey-audit.md B-J9-4

**Severity:** B-J9-4 P2; R0283 none given

**Full evidence:** ProgressPhotosScreen.js:686-725, 690-698, 712-718, 640-670, 602-609. Fix: inline pose banner in the camera instead of alerts; auto-advance after approve. Timing not measured. Camera pre-permission copy NOT DETERMINED. Approved-Progress.png shows only the "Progress photos / Add your first set of photos" row, not the capture flow.

**State in the code:** none

## F-100 (b) Progress photo consent and disclosure

**Problem:** Photo-analysis consent is bundled into the global Article 9 consent and the "Before your first score" explainer arrives after the first capture and can never be re-read, so there is no point-of-use disclosure before the first photo.

**Sources:** LOC-353__baseline-inventory.md Part B 2.5 No scan-specific consent; LOC-354__journey-audit.md B-J9-5; LOC-354__journey-audit.md B-J10-11

**Severity:** P1 (B-J9-5, B-J10-11, LOC-353 A-15 P1)

**Full evidence:** Article9ConsentScreen.js:222-228; progressScanResultsContract.js:303-307; coachGlossary.js:108-113 ("shown once ever and never reachable again"); ProgressPhotosScreen.js:1054. Fix: show the meaning-moment text before the first capture. Not about weakening the Article 9 gate. Consent screens are not in the PNGs.

**State in the code:** none

## F-101 (b) Progress photos / minors

**Problem:** There is no age gate in photo capture or scoring, so a 13 to 17 year old can take body photos and receive a leanness band and score.

**Same problem also stated as:** Age 13 is accepted at sign-up but nothing in the calorie targets or photo scoring treats under-18s differently, so a 13 to 17 year old can be given a calorie deficit and a leanness band. There is no under-18 parental or adolescent safeguard beyond hiding the gym step and Community defaults, no hard age gate (13 is only a floor, copy must not promise a block), and a single binary sex field feeds the engine and photo-scan curves. Onboarding accepts self-reported ages 13 to 100 and gives under-18s nutrition targets, deficits and photo scoring with no special handling.

**Sources:** LOC-353__baseline-inventory.md Part B 2.2 No age gate on photo capture and scoring; LOC-353__technical-assessment.md A-16; LOC-353__baseline-inventory.md Part B 1.7 "No under-18 handling in nutrition targets"; LOC-362__transformation-roadmap.md P1-24 (under 18); LOC-353__baseline-inventory.md Part B 5 Onboarding gaps (minors, binary sex); LOC-353__baseline-inventory.md 4 Children policy; LOC-362__transformation-roadmap.md F-7

**Severity:** P1 (A-16); LOC-353 A-16 P1 (PROTECTED: ED-safety and minors); LOC-353 inventory P1 (A-16); LOC-362 P1-24 P1 (A-16); P1 (A-16) in both

**Full evidence:** No minor/age/dateOfBirth reference found in ProgressPhotosScreen.js, progressScanStore.js, progressPhotosController.js, usePhotoSuppression.js; onboarding allows 13+. INFERRED. Safety-adjacent, founder decision. // [F-101] ProOnboardingScreen.js:632 (age validated 13-100); nutritionEngine.js:630-645; no minor/under-18/adolescent logic in nutritionEngine.js, coachingGoals.js, weeklyCoach.js or the scan path; only Community has minor logic (treats unknown age as minor). Adult 1,200/1,500 kcal floors apply. Founder decision F-7 (raise minimum age or add adolescent path); existing 13 to 17 users need a migration. No onboarding or targets screen appears in the approved PNGs. // [F-101] ProOnboardingScreen.js:632, 2544-2560 (sex required, never defaulted), :329-334; progressScanAnalysis.js:595-610; PRIVACY 300-309 (2026-06-08). Needs founder/safety-owner decision. Not in the approved PNGs. // [F-101] Open founder decision. Options (a) minimum 18, (b) keep training but withhold nutrition targets, cuts and photo scoring for 13 to 17 (recommended), (c) minimum 16, (d) unchanged; existing profiles migrate with a calm explanation. GC-D12. Onboarding is not in the approved PNGs.

**State in the code:** none

## F-102 (b) Progress photos under calm mode or open eating-disorder flag

**Problem:** Under calm mode or an ED flag the user can still take photos and a score is silently computed and stored while cells say "Hidden" without explaining why, which reveals a number exists, and calm-mode copy promises photo prompts are switched off.

**Sources:** LOC-353__baseline-inventory.md Part B 2.5 Scan still runs under suppression; LOC-354__journey-audit.md B-J9-6; LOC-354__journey-audit.md J10 ED-safety gating gaps; LOC-354__journey-audit.md B-J10-8; LOC-362__transformation-roadmap.md Section 10 row 3 (B-J9-6, B-J10-8)

**Severity:** P1 (B-J9-6, B-J10-8); others none given

**Full evidence:** progressScanStore.js:~420-444 (no gate in analysis path); usePhotoSuppression.js:21-26, 50-75; ProgressPhotosScreen.js:659-665, 1166-1179 ("Hidden" x4); SettingsCoachingScreen.js:147. Fix: replace "Hidden" with "Scores are off while you have calmer mode on" and do not compute or store a score while suppressed. ED-safety adjacent: LOC-362 L19 recorded it as found, untouched; needs lead sign-off before change (CLAUDE.md stop-and-ask).

**State in the code:** none

## F-103 (b) Progress photos door from Body metrics under suppression

**Problem:** Progress photos stay reachable from Body metrics even when the Coach row is hidden, and it is not known whether the screen shows a calm interstitial.

**Sources:** LOC-354__journey-audit.md B-J9-7; LOC-362__transformation-roadmap.md Section 10 row 4 (B-J9-7)

**Severity:** P2 (B-J9-7; confidence low)

**Full evidence:** BodyMetricsScreen.js:1549 vs CoachProgress.js:339; usePhotoSuppression.js:21-23. May be intended; flag for the safety owner. LOC-362 L19: recorded as found, untouched. Approved-Progress.png lists "Progress photos" as a row on the Progress tab with no suppression state shown.

**State in the code:** none

## F-104 (b) Weight-adjacent body block suppression (founder decision F-4)

**Problem:** A new weight-adjacent body block needs a decision on whether it is hidden under the wider chain (calm, positive SCOFF, open flag, failed read) or only under an open flag, and under suppression it should be absent rather than shown as "Hidden".

**Sources:** LOC-362__transformation-roadmap.md F-4; LOC-362__transformation-roadmap.md F-4 (option c and Hidden cells)

**Severity:** none given

**Full evidence:** Lead's conservative default is the wider chain; recommendation (a). The Coach-tab body block was never built, and Approved-Coach.png has none; the weight surface in the new design is the Progress tab "Bodyweight / 204 lb / Current trend" card (Approved-Progress.png), so the same suppression decision must be applied there. Carried, relocated; the PNGs show no calm or ED state.

**State in the code:** none

## F-105 (b) Photo analysis, Volyume Score and band ladder

**Problem:** A 0-100 "Volyume Score" with a ranked ladder from "Foundation" to "Peak Condition" (Very Lean, Peak Condition) is a leaderboard-shaped, aspirational target for anyone at risk of disordered eating, on by default for every consented user.

**Sources:** LOC-353__baseline-inventory.md Part B 2.4 Aspirational band names; LOC-354__journey-audit.md B-J10-1; LOC-354__journey-audit.md B-J10-7; LOC-361__independent-review.md Spot-check 18 A-15; LOC-362__transformation-roadmap.md F-6

**Severity:** B-J10-1 P1 (rated P0 in first walk-through, downgraded); LOC-353 A-15 P1; B-J10-7 P2; others none given

**Full evidence:** progressScanAnalysis.js:50-58 (Foundation 0-49 ... Peak Condition 97-100), 551-648; ProgressPhotosScreen.js:1163-1197; rulesSummary.js:14-19. Founder decision F-6 open, recommendation (c) remove score and band ladder; LOC-361 spot-check 18 says holds. Founder/ED-safety gate: stop and ask. Approved-Progress.png shows no photo score, only "Progress photos / Add your first set of photos", so it does not settle the decision.

**State in the code:** none

## F-106 (b) Photo score display floor

**Problem:** The score has a display floor of 40, so the Foundation band (0-49) only ever shows as 40-49 and low scores are never shown as lower.

**Sources:** LOC-353__baseline-inventory.md Part B 2.3 Display floor of 40

**Severity:** none given

**Full evidence:** progressScanAnalysis.js:638-651 (calibrateVolyumeScore), :645 first curve point [0,40]. Calm floor is well meant; revisit together with F-105.

**State in the code:** none

## F-107 (b) Photo analysis progress signal (not goal or phase aware)

**Problem:** A "positive" trend only means the leanness score rose, so a planned bulk or lean-gain user whose silhouette thickens reads "Slight drift" or "drift to watch", rewarding cutting and warning on growth.

**Sources:** LOC-353__baseline-inventory.md Part B 2.4 Progress signal not goal-aware; LOC-354__journey-audit.md B-J10-2

**Severity:** P1 (LOC-353 A-15; B-J10-2)

**Full evidence:** progressScanAnalysis.js:60-69, 262-270, 870-886, 1439-1442 (progressSignalFromDelta takes only the delta). Fix: phase-aware wording or hide direction words unless goal is a cut. Confidence high on code, medium on frequency.

**State in the code:** none

## F-108 (b) Photo score precision

**Problem:** Whole-number "N/100" scores and "up 3 points" deltas imply more precision than the engine has (margin 4.5 points; rangeLow and rangeHigh are hard-coded null), while the compare copy itself says "broad change, not an exact number".

**Same problem also stated as:** The photo scan shows a single whole number out of 100 with a named band such as Very Lean or Peak Condition, with no word "estimate" and no range, so it reads as a measurement of the body when it is partly driven by an unvalidated body-fat model. The score is shown without any "experimental" label although it comes from an unvalidated provisional estimator, and competition-category users are flagged very_muscular and stage_lean_or_prep in code with no user-facing note.

**Sources:** LOC-353__baseline-inventory.md Part B 2.4 Ranges designed out; LOC-354__journey-audit.md B-J10-4; LOC-354__journey-audit.md J10 uncertainty presentation; LOC-353__technical-assessment.md A-15; LOC-353__baseline-inventory.md Part B 2.4 "Score wording not an estimate"; LOC-362__transformation-roadmap.md P1-23 (photo analysis); LOC-354__journey-audit.md J10 B-J10-5 validation labelling; LOC-354__journey-audit.md B-J10-5 (fix line)

**Severity:** P1 (LOC-353 A-15; B-J10-4); R0308 none given; LOC-353 A-15 P1 (PROTECTED: ED-safety and claims); LOC-353 inventory P1 (A-15); LOC-362 P1-23 P1 (A-15, B-J10-1 to B-J10-7, B-J9-5, B-J10-11, B-J9-8, B-J10-9, B-J10-10); P1 (B-J10-5 per R0300); R0298 none given

**Full evidence:** progressScanCoachResolver.js:143-144; progressScanDisplay.js:19-28; progressScanAnalysis.js:272-279, 870-886; progressPhotosController.js:199. Fix: bands or range ("about 60-66"), change arrow only above a clear threshold, no point deltas at Moderate confidence. Part of founder decision F-6 option (b). // [F-108] progressScanAnalysis.js:50-58, 551-651 (body-fat regressor marked provisional_validation_pending, 4.5-point base margin, clamp +/-8 at :624-625); progressScanDisplay.js:12-29 formatVolyumeScore; progressScanResultsContract.js; progressScanCoachResolver.js:143-144 (rangeLow/rangeHigh null); ProgressPhotosScreen.js:1163-1197; coachGlossary.js:121. "Positive" trend means leanness rose whatever the goal, so a planned gain reads as drift. Waits on founder decision F-6. Approved-Progress.png shows "Progress photos / Add your first set of photos >" only as a row; no scoring screen appears in any approved PNG, so nothing is fixed by the design. Carry over as a wording and range fix (protected area, founder and safety review). // [F-108] progress_scan_bf_estimator_v1.json ("provisional_validation_pending", "physique_athlete_validation_pending"); progressScanAnalysis.js:272-279; founder law GC-D12 (truth fields stay honest). Proposed persistent "Estimate, not validated" chip. Founder decision F-6 option (a).

**State in the code:** none

## F-109 (b) Photo analysis, body-fat model blended into score

**Problem:** A provisional body-fat model (not DEXA equivalent, margin 4.5 points) anchors the score by up to 8 points although the tooltip says it is "worked out from your own photos" and assets/ml/README.md says the model is "not a body-fat model".

**Sources:** LOC-353__baseline-inventory.md Part B 2.3 Body-fat regressor blended into visible score; LOC-354__journey-audit.md B-J10-3

**Severity:** P1 (LOC-353 A-15; B-J10-3)

**Full evidence:** progress_scan_bf_estimator_v1.json (status provisional_validation_pending; limitations not_dexa_equivalent etc.); progressScanAnalysis.js:595-610, 624-625, 900-935 (PROVISIONAL_ANCHOR_MAX_POINTS 8). Fix: add clause "combined with your height and weight".

**State in the code:** none

## F-110 (b) Photo score low-confidence handling

**Problem:** Low-confidence scores are hidden behind "Show score anyway" but can be revealed, and wording differs between the library cell and compare panel ("Show anyway"), so users can still act on unreliable numbers.

**Sources:** LOC-353__baseline-inventory.md Part B 2.4 Low-confidence scores revealable

**Severity:** none given

**Full evidence:** progressScanResultsContract.js:24-36, 55-135; ProgressPhotosScreen.js:1167; ProgressScanCompare.js:56-76.

**State in the code:** none

## F-111 (b) Photo analysis and the "no AI, ever" rule

**Problem:** The photo score uses a pretrained on-device TFLite segmentation neural network, and no documented founder ruling was found on whether this is consistent with the "no AI, ever" rule.

**Same problem also stated as:** There is no recorded ruling on whether the on-device photo segmentation model is allowed under the founder's "no AI", deterministic-engine rule.

**Sources:** LOC-354__journey-audit.md J10 AI-rule ruling; LOC-354__journey-audit.md B-J10-12; LOC-362__transformation-roadmap.md Section 10 row 5 (B-J10-12)

**Severity:** P3 (B-J10-12); R0293 none given

**Full evidence:** assets/ml/README.md; progressScanVision.js:1-30; CLAUDE.md section 2; progressScanCoachEvidence.js affectsTargets false. DECISIONS-2026-07-09.md not searched (NOT DETERMINED). Fix: record an explicit founder ruling. This is a decision item, not code. // [F-111] L19: touches the engine rule, so recorded as found and left untouched; founder decision needed. Approved-Progress.png shows only a "Progress photos / Add your first set of photos" row, so does not settle it.

**State in the code:** none

## F-112 (b) Photo capture guidance

**Problem:** Capture guidance asks for fitted clothing and a visible waistline because the score is clothing-sensitive, with no "wear what you like, results less comparable" option, which affects privacy and body-image comfort.

**Sources:** LOC-354__journey-audit.md B-J10-10

**Severity:** P2

**Full evidence:** progressCaptureGuide.js:60-66; progressScanVision.js:925; progressScanAnalysis.js:417-428. Confidence medium.

**State in the code:** none

## F-113 (b) Photo retake and quality copy

**Problem:** Retake prompts speak in first person ("I could not find one clear person...") while every other string says "Volyume".

**Sources:** LOC-354__journey-audit.md B-J10-6

**Severity:** P3

**Full evidence:** progressScanVision.js:916-929. Fix: "Volyume could not find...". Confidence high.

**State in the code:** none

## F-114 (b) Progress photos empty state copy

**Problem:** The empty state says "The scale cannot tell muscle from water. Photos can.", which is untrue (a silhouette ratio cannot) and pits photos against the scale in an ED-sensitive area.

**Sources:** LOC-354__journey-audit.md B-J9-8

**Severity:** P2

**Full evidence:** ProgressPhotosScreen.js:1621-1627 (1625). Fix: "Photos show change the scale cannot." Confidence high. Approved-Progress.png shows the different empty-state text "Add your first set of photos" on the row only; the in-screen empty state with this claim is not shown.

**State in the code:** none

## F-115 (b) Progress photos / founder-only diagnostic

**Problem:** A founder-only diagnostic (long-press on the privacy pill exports scan signals) is gated by SHA-256 digests of three email addresses compiled into the app bundle.

**Sources:** LOC-353__baseline-inventory.md Part B 2.5 Founder-only diagnostic gated by hashed emails in bundle

**Severity:** none given

**Full evidence:** progressScanCalibrationAccess.js:1-30; ProgressPhotosScreen.js:1410-1417. Needs a decision whether to keep, move server-side or remove for release.

**State in the code:** none

## F-116 (b) Progress photos screen titles and copy

**Problem:** The Progress photos title appears three times (header, overline and "Physique progress"), the month format is mixed on one screen ("17 Sept 2026" next to "27 Aug 2026"), and two explanatory cards are stacked with jargon and templated copy.

**Sources:** LOC-739__visual-sweep.md 038 ProgressPhotos; LOC-356__visual-craft-audit.md 4 Photos

**Severity:** none given

**Full evidence:** "0/2 scoring photos"; "Add front photo, back photo for this date to score it."; "Add Front photo"; Front/Back/Side chips on every card. Screen not in the PNGs.

**State in the code:** none

## F-117 (b) Progress photo grid memory and long lists

**Problem:** How progress photos are decoded, down-sampled and cached for the thumbnail grid was not checked (images split between expo-image and React Native Image), and several large screens build rows eagerly in a ScrollView, so memory pressure and slow scrolling are possible.

**Sources:** LOC-353__technical-assessment.md P-6; LOC-362__technical-improvement-assessment.md T-17; LOC-362__transformation-roadmap.md P3-05

**Severity:** roadmap P3-05

**Full evidence:** expo-image in 8 files, RN Image in 5; ProgressPhotosScreen.js 2,582 lines; DiaryScreen, HomeScreen, PlansScreen, ExerciseDetailScreen. SOURCE-ONLY counts. Do after measurement (F-118).

**State in the code:** none

## F-118 (b) Performance measurement

**Problem:** No performance has been measured (cold start, logger keystroke render cost, navigation frame timing, photo-grid memory, long Diary), so every performance claim is structural and a mid-range Android baseline is needed.

**Sources:** LOC-353__technical-assessment.md 5.4 Measurement plan; LOC-362__technical-improvement-assessment.md 6 Measurement plan / 7 Limits; LOC-362__transformation-roadmap.md P1-01 (criterion 4)

**Severity:** P1 (P-1 to P-9 measurement; LOC-362 P1-01); others none given

**Full evidence:** Cold start on mid-range Android release build with and without pending migration; React Profiler on a seeded six-exercise session; Plans to PlanDetail to RoutineDetail to logger frame timing; photo grid 100+; Diary 40+; 12-exercise session. Nothing has been run.

**State in the code:** none

## F-119 (b) LiftProgress / strength standing (ED-adjacent)

**Problem:** Strength verdicts (standing Beginner to Elite and distance to the next level) use bodyweight ratios that are hidden only under an open ED flag, so calm-mode users still see them unless handled separately.

**Sources:** LOC-353__baseline-inventory.md Part A 7 item 12 Strength standing and ED

**Severity:** none given

**Full evidence:** LiftProgressScreen.js:36-37, 45-60, 69-90 (withholdsWeightFigures). Approved-Progress.png shows "9 of 18 Exercises getting stronger" and a "Personal best" card, but not the standing ladder, so not (a). Founder look needed.

**State in the code:** none

## F-120 (b) Goals / Goal lock (ED-safety)

**Problem:** Goal Lock lets a user self-attest prior experience or a coach, which raises the ED-pattern detector threshold from 2 signals to 3, so a self-raised threshold may weaken ED protection.

**Sources:** LOC-353__baseline-inventory.md Part A 5.6 Goal lock self-attested

**Severity:** none given

**Full evidence:** GoalLockConsentScreen.js:1-40; YouScreen.js:504; FFM floor still applies. Reported for the founder to confirm against the CLAUDE.md ED-safety rule. Do not change without sign-off.

**State in the code:** none

## F-121 (b) Coaching / autonomy modes (ED-adjacent)

**Problem:** Coached autonomy mode can apply calorie and training changes without a tap, which sits at odds with the comment in coachApply.js that nothing is silently auto-applied.

**Sources:** LOC-353__baseline-inventory.md Part A 5.3 Coached autonomy auto-applies decisions

**Severity:** none given

**Full evidence:** CoachOutputScreen.js:988-991, 2608-2687; SettingsCoachingScreen.js:49; coachApply.js:1-8 vs :17-60 (floors 1,500 men / 1,200 women); decisions at most 7 days old; floors and holds still apply in both modes. Founder look before any redesign touches it.

**State in the code:** none

## F-122 (b) Coaching / Methodology and WeeklyStory discoverability

**Problem:** Methodology ("How Precision Coaching works", with a "FOUNDER COPY GATE" header) has only two entry points and WeeklyStory has a single entry, so key explanatory screens are hard to find.

**Sources:** LOC-353__baseline-inventory.md Part A 5.4 Methodology and WeeklyStory entry points

**Severity:** none given

**Full evidence:** MethodologyScreen.js:10, 124-141; ProSetupCompleteScreen.js:626; CoachOutputScreen.js:3004; WeeklyStoryScreen.js:1-17; YouScreen.js:437. Approved-Coach.png has a "Weekly summary / Training, nutrition and weigh-ins" row under "Your week", which may be the WeeklyStory entry, but it is not stated; Methodology is not shown.

**State in the code:** none

## F-123 (b) Coach tab, Goal lock and Wellbeing check (ED-safety controls)

**Problem:** "Goal lock" and "Wellbeing check", the only user-visible controls for the eating-disorder safety system, sit last in a long scroll, which may hurt discoverability.

**Sources:** LOC-354__journey-audit.md B-TAB-COACH-4; LOC-362__transformation-roadmap.md Section 10 row 10 (B-TAB-COACH-4)

**Severity:** P2 (confidence low)

**Full evidence:** YouScreen.js:499-517. Do not move or gate them (CLAUDE.md section 2); flag for the safety owner; LOC-362 L19 recorded untouched. Approved-Coach.png shows no Goal lock or Wellbeing check row at all (only Injuries & limitations, Your profile and a Settings link), so the new design must still say where these controls live. Not (c): the controls must remain.

**State in the code:** none

## F-124 (a) Navigation to strength and progress analytics

**Problem:** There was no Progress tab, so "am I getting stronger?" was answered only under the Coach tab (3 taps and a scroll, below three cards about this week), and nothing in the tab bar said progress or lifts.

**Sources:** LOC-354__journey-audit.md B-J7-3; LOC-354__journey-audit.md J11 Where Progress lives (summary); LOC-354__journey-audit.md B-J11-1; LOC-362__executive-assessment.md How far from world-class (Progress); LOC-362__transformation-roadmap.md F-2

**Severity:** B-J7-3 P1; B-J11-1 P1; others none given

**Full evidence:** Approved-Progress.png: Progress is its own bottom tab (six tabs: Today, Train, Nutrition, Progress, Community, Coach) opening on "Strength / View exercises", "9 of 18 Exercises getting stronger" with an amber arc and a "Personal best / Leg press / 180 kg x 20 reps" card, so strength progress is one tap from the tab bar and answers "am I getting stronger". Approved-Coach.png keeps the tab named Coach with no progress rows, which settles F-2 (Coach kept, Progress separate). The old five-tab IA constraint in B-J7-3 is superseded by the founder's six tabs.

**State in the code:** none

## F-125 (b) Today strength number and home for progression

**Problem:** Today has no strength number or home for progression, and the strength rows lived under a coaching-decision hub where the first block is check-in logic.

**Sources:** LOC-354__journey-audit.md J7 flow A steps 1-5 (Today and Coach placement)

**Severity:** none given

**Full evidence:** HomeScreen.js plateau banner; YouScreen.js:71, 407-454; CoachProgress.js:71, 309-369. Partial cover: Approved-Today.png has "Your week / View progress >" and the Progress tab holds strength (see F-124), but Today itself still shows no strength number, so not (a).

**State in the code:** none

## F-126 (b) Weight trend presentation and volume landmarks

**Problem:** Weight is shown as raw readings rather than a calm smoothed trend headline with raw readings as quiet dots, and volume landmarks are not shown as a banded gauge with printed band names.

**Sources:** LOC-355__competitive-benchmark.md C-5; LOC-362__transformation-roadmap.md P2-08

**Severity:** P2 (C-5); R0822 none given (C-5, C-8)

**Full evidence:** Volyume has src/lib/weightTrend.js and a "Your trend" card; presentation change only, any new weight chart must be withheld under calm mode and open ED flag (AC-0.5), never coloured good or bad (D69), never red. Approved-Progress.png shows "Bodyweight / 204 lb / Current trend / View trend >", so the trend is the headline there, but the chart with dots and the volume gauge are not shown, so partial only.

**State in the code:** none

## F-127 (b) Logging entry point and weekly check-in entry

**Problem:** Logging, the core loop, should have one persistent entry point not buried in a scroll, and the weekly check-in entry should be unmistakable rather than "a banner among banners".

**Sources:** LOC-355__competitive-benchmark.md Principle 3 and 5 (Section 5)

**Severity:** none given

**Full evidence:** MacroFactor search bar, centre "+" and large "Check In" circle (S18). Approved-Today.png has "+ Log weight" and "+ Log food" rows and Approved-Nutrition has a solid "+ Log food" button; check-in appears only as plain list rows ("Next check-in In 5 days" on Today, "Weekly check-in Due in 5 days" on Coach), which is less prominent than "unmistakable". Partial, not (a).

**State in the code:** none

## F-128 (b) Design system / headers, buttons, cards

**Problem:** There are six header families and two SectionHeaders, 27 screens use none of the shared headers, and Today and five Community screens use local button and card blocks, causing drift and misalignment at header, row and column-label boundaries.

**Same problem also stated as:** Six header families plus Community and group variants exist and 27 screens use none of the shared headers, so titles and back affordances may be misaligned or inconsistent.

**Sources:** LOC-353__baseline-inventory.md A-06; LOC-362__transformation-roadmap.md P2-07; LOC-353__baseline-inventory.md 3.6 Header families

**Severity:** P2 (A-06, confidence medium)

**Full evidence:** BackHeader.js, ModalHeader.js, ScreenHeader.js, SettingsPrimitives.js, components/community/*; HomeScreen local blocks (primaryBtn, startBtnSplit, workoutOptionsBtn, continueCard, heroCard, quickStartCard); postCard in 5 Community screens. Proposal: one ScreenHeader with variants, shared PostCard, Button variants; complexity M; BackHeader is source-pinned in many tests. The approved tab roots look consistent (large title, ink button, list rows), but that is the design, not the code, so the implementation work remains. // [F-128] BackHeader 67 screens, ModalHeader 13, ScreenHeader 5, SettingsPage 23, SessionHeader, ProOnboardingHeader; unheadered screens include ActiveWorkout, Article9Consent, Login, ProOnboarding, Settings and ten Settings sub-screens. Approved PNGs show plain large titles with no header buttons on the six tab roots only; sub-screen headers are not shown.

**State in the code:** none

## F-129 (b) Stack-screen headers (Plan detail, weekly check-in, progress photos, Community title)

**Problem:** Several screens print their title twice (header and body heading) and each tab used a different control at the top right, and on a 360 dp phone the Community title does not fit beside its four doors at the large title size.

**Sources:** LOC-356__visual-craft-audit.md VC-10 Header chrome and duplicate titles; LOC-362__transformation-roadmap.md P1-09 (duplicate titles); LOC-405__description.md Stack-screen header duplicates and L20 (360 dp)

**Severity:** VC-10 P2 (confidence high); others none given

**Full evidence:** PlanDetailScreen.js:542-559 prints "Upper Lower 4-Day" twice; 043 header subtitle "Quick check-in" then H1 (F-076); ProgressPhotosScreen eyebrow repeats the header. Parked as P1-09 / LOC-405, never started, cancelled 26 Nov 2026. Partly shown fixed: all six approved PNGs show tab roots with a large title and no header buttons or gear, and Approved-Community.png has only "Community" with four text tabs (Feed, People, Groups, You), so the top-right idiom and the Community 360 dp crowding no longer apply (360 dp itself not shown). The duplicate-title part is on stack screens that are not in the PNGs, so partial, not (a). LOC-361 note: the "three squares" on Community were working doors (Search, Activity, Messages), so their functions must be kept somewhere.

**State in the code:** none

## F-130 (b) NavRow, Coach home, Train, Settings, Today offer cards

**Problem:** The same kind of row (for example "Injuries & limitations") is drawn with a grey 36 dp tile in one place, an amber tile in another and a 48 dp tile elsewhere.

**Sources:** LOC-356__visual-craft-audit.md VC-09

**Severity:** P2 (confidence high)

**Full evidence:** NavRow.js:108-111 (36 dp, surface2); 06-coach-home, 015-PlansScreen-day0, 13-settings, Today offer. Approved-Coach.png and Approved-Train.png show "Injuries & limitations" as a plain list row with chevron and no tile, and Today and Progress rows use bare line icons, so it is consistent on those screens; Settings and Today offer cards are not shown, so partial only.

**State in the code:** none

## F-131 (a) Train tab, active plan hero and plan tools list

**Problem:** The active-plan hero carried a three-line paragraph and the "PLAN TOOLS" list drew its first two rows with 38 dp grey tiles and the last three with 45 dp bordered tiles, so rows were uneven.

**Sources:** LOC-356__visual-craft-audit.md 4 Train (VC-09 and VC-12 in older render)

**Severity:** none given

**Full evidence:** Approved-Train.png: the active programme block is a title, one line "Week 3 of 8 / 4 workouts per week" and an 8-segment bar, with no paragraph, and "Manage programme" is four uniform text rows (Adjust training plan, Training blocks, Injuries & limitations, Plan library) with hairline dividers, chevrons and no tiles, so both the paragraph and the uneven tiles are gone on this screen.

**State in the code:** none

## F-132 (b) Plan detail (017-PlanDetailScreen)

**Problem:** The title is shown three ways (header, H1 and stat), the three stats "4 / ~60 / Intermediate" sit at 16, 90 and 190 dp rather than on a grid, and there is a trailing-off "...and more.", abbreviations and three edit affordances.

**Sources:** LOC-739__visual-sweep.md 017 PlanDetail; LOC-356__visual-craft-audit.md 4 Programme screens, Plan detail stats grid

**Severity:** none given

**Full evidence:** Header "Upper Lower 4-Day" = H1 + subtitle "Upper/Lower split, four sessions a week." + stat "4 Workouts"; "~60 Est. sets/week"; row pencils, "Reorder", "Edit plan". Approved-Train.png "View full plan >" opens this screen but the screen itself is not shown.

**State in the code:** none

## F-133 (b) Progress (old layout) and Body metrics hero

**Problem:** The older Progress layout had equal-weight two-line section rows, recent sessions as separate cards under a grouped list and an "All sessions" pill at button size beside an overline, and the Body metrics hero had three paragraphs of prose and white-outline range chips.

**Sources:** LOC-356__visual-craft-audit.md 4 Progress and charts

**Severity:** none given

**Full evidence:** 05-progress.png (2026-10-20), 037-BodyMetricsScreen. Approved-Progress.png shows the Progress tab redesigned (Strength arc, Personal best card, Bodyweight, Training this week, plain rows), so the Progress-tab half is replaced, but the Body metrics hero is not shown, so partial only.

**State in the code:** none

## F-134 (a) Coach home (YouScreen)

**Problem:** Coach home read as a Settings list: every row was tile, title, two-line description and chevron at identical weight, and "Community" floated as an unlabelled orphan card.

**Sources:** LOC-356__visual-craft-audit.md VC-23 Coach home reads as Settings

**Severity:** P1 (confidence medium, pre-D231 render)

**Full evidence:** Approved-Coach.png: two weighted objects at the top, a "Current training status / Training on track" block with a solid ink "View coaching review" button and a grey "Weekly check-in / Due in 5 days" surface row, then plain rows with at most one-line descriptions and hairline dividers (Weekly summary, Injuries & limitations, Your profile); Community is its own bottom tab so no orphan card remains. This is exactly the fix proposed (decision card and check-in as the two weighted objects, other rows plain).

**State in the code:** none

## F-135 (b) Coach decision screen (CoachOutput, 044 and 08-coach-output)

**Problem:** A tip paragraph sits above the decision, three info glyphs share one card, "YOUR WEEK" units are inconsistent, "PLAN AHEAD" rows use amber tiles, row labels truncate ("Coachin..."), the value column is ragged, the overline is shouty, a title is crushed by the Apply pill and the same reason is stated twice with a contradiction.

**Sources:** LOC-356__visual-craft-audit.md 4 Coach decision card; LOC-739__visual-sweep.md 044 CoachOutput (Coaching decision)

**Severity:** R0633 high (top 10); R0474 none given (VC-05, VC-06, VC-09)

**Full evidence:** "WEEK 1 · MAINTENANCE · 7 SEP TO 13 SEP 2026"; "Add 1 set to each muscle group" 3 lines; "Your recovery is solid..." vs "Recovery is good and your lifts are going up..."; "Training next week" vs "this week"; "7.5 h a night". At 200% text labels become "M..." and "C...". Calories row also vanishes (F-081). The solid "Apply" is right and to be kept. The decision screen is not in the PNGs.

**State in the code:** none

## F-136 (b) Weekly volume review (008 CoachReview)

**Problem:** The date range format differs from the check-in, labels and values duplicate, badges repeat (11 times "Holds your size"), sub-lines are robotic and repeated, and there is a comma splice.

**Sources:** LOC-739__visual-sweep.md 008 CoachReview (Weekly volume review)

**Severity:** none given

**Full evidence:** "14 Sep to 20 Sep 2026" vs "Mon 14 Sep – Sun 20 Sep"; "SESSIONS THIS WEEK" box also holds sets and muscle; "Consistent small improvements are the foundation of long-term progress." x3. At 200%: header truncated, "9 / sets" stacks, badges clipped. Approved-Coach.png shows a "View coaching review" button but not the review screen.

**State in the code:** none

## F-137 (b) Coach tab wording

**Problem:** Status wording differs between Home and Coach ("Check-in is open" vs "Check-in is today"), card titles are long robotic sentences, trends are repeated and over-precise, and enums and jargon appear in parentheses.

**Sources:** LOC-739__visual-sweep.md 034 You (Coach tab)

**Severity:** none given

**Full evidence:** "Strength up on 8 of 8 exercises done more than once in the last 30 days"; "Holding steady over the last 2 weeks" + "Trend 82.4 kg, +0.09 kg a week"; "Build muscle (lean gain) · 4 days a week"; "Set the conservative limit for cutting goals". Approved PNGs shorten many of these, but still show differing check-in wording ("Next check-in In 5 days" on Today vs "Weekly check-in Due in 5 days" on Coach) and "Build muscle (lean gain)", so partial at best.

**State in the code:** none

## F-138 (b) Methodology screen

**Problem:** The header is truncated with two dots ("How Precision Coaching.."), the intro duplicates the first accordion, and the brand term "Precision Coaching" appears only here.

**Sources:** LOC-739__visual-sweep.md 046 Methodology

**Severity:** none given

**Full evidence:** "What Precision Coaching reads"; elsewhere "your coach". Not in the PNGs.

**State in the code:** none

## F-139 (b) Coaching history

**Problem:** The screen title ("Coaching history") differs from the Coach tab row ("Past decisions") and the headline wording differs from the decision screen for the same event.

**Sources:** LOC-739__visual-sweep.md 047 CoachHeldHistory

**Severity:** minor

**Full evidence:** "1 decision across 1 week"; "More work added this week" vs "Add 1 set to each muscle group". Not in the PNGs.

**State in the code:** none

## F-140 (b) Update goal and phase (049 ProGoalSetup)

**Problem:** The screen shows a parenthetical enum ("Build muscle (lean gain)"), shouty caps, a cramped range and badge, weight in stone and pounds on a kg set-up, and sends users to the Train tab while the other path sends to Coach, plus a big secondary button mid-form.

**Sources:** LOC-739__visual-sweep.md 049 ProGoalSetup (Update goal and phase)

**Severity:** none given

**Full evidence:** "WHAT ARE YOU FOCUSED ON RIGHT NOW?"; "Optimised 2.2–3.0 / g/kg" beside "Suggested"; "your last logged weight, 12st 13.5lb"; intro sends to Train tab while 016 sends to Coach tab. Approved-Coach.png still shows "Build muscle (lean gain)" and a "Settings" link, with no goal-setup screen shown.

**State in the code:** none

## F-141 (b) Changing plan (Train Adjust training plan, Coach Goal and phase, Injuries)

**Problem:** Changing days and changing phase are split over separate screens in two tabs with two previews, so "switch to 5 days and cut" takes two flows.

**Sources:** LOC-354__journey-audit.md B-J3-5; LOC-362__transformation-roadmap.md Section 10 row 8 (B-J3-5)

**Severity:** P1 (B-J3-5)

**Full evidence:** PlanUpdateScreen.js:629-768 (copy admits "set on the Coach tab"); YouScreen.js:471-476. Engine separation may be deliberate (founder fork); LOC-362 L19 keeps it out of P1-16; LOC-354 marks it founder-gated. Approved-Train.png has "Adjust training plan / Schedule, equipment and focus" and Approved-Coach.png "Your coaching plan / Settings", so the split across two tabs still appears to exist; not (a).

**State in the code:** none

## F-142 (b) Goal lock consent screen

**Problem:** The radio button sits above its label, the intro is a wall of text with internal-sounding wording, the screen says "You → Goal lock" although the tab is now "Coach", and it uses the brand term "Precision Coaching".

**Sources:** LOC-739__visual-sweep.md 051 GoalLockConsent

**Severity:** none given

**Full evidence:** "the at-risk users that calorie-tracking apps have historically harmed"; "change this any time from You → Goal lock". Shared radio-control defect with 055 and 101. ED-safety screen: wording changes need safety-owner sign-off. Not in the PNGs.

**State in the code:** none

## F-143 (b) Coaching reminders settings

**Problem:** Overline and title repeat on every card, time formats differ ("7 AM" vs "7.30 pm"), selection is echoed three times, chip rows run off the edge, titles wrap and the voice switches between "we'll" and "Volyume".

**Sources:** LOC-739__visual-sweep.md 095 CoachingReminders

**Severity:** none given

**Full evidence:** "MORNING WEIGHT / Morning weight reminder"; "Reminder every Thu at 6 PM", "Your next check-in will be Thursday 24 Sep at 6 PM"; "Fri", "9 AM" clipped. Not in the PNGs.

**State in the code:** none

## F-144 (b) Notification defaults (weigh-in, evening backstop, check-in)

**Problem:** Morning weigh-in, a 19:30 evening backstop and weekly check-in reminders are on by default (opt-out), which sits awkwardly with an eating-disorder-sensitive area, and the backstop was undisclosed until D96 added a helper line.

**Same problem also stated as:** Weigh-in, evening backstop and check-in reminders default on for people who asked for none.

**Sources:** LOC-354__journey-audit.md B-J14-2; LOC-362__transformation-roadmap.md Section 10 row 6 (B-J14-2)

**Severity:** P2

**Full evidence:** CoachingRemindersScreen.js:96-97 (!== false), 476-490; ProOnboardingScreen.js:1697-1712. Fix: default weigh-in reminders OFF or ask with an equal-weight "No reminders". ED-adjacent defaults need a lead ruling. // [F-144] docs/NOTIFICATIONS_LOCKED.md; L19: not scheduled, goes to the founder as a finding; P2-11 excludes it. Carried as an open founder decision.

**State in the code:** none

## F-145 (b) Onboarding plan build sequence

**Problem:** A blocking "Plan ready" alert can appear for equipment shortfall or clashes while the build screen is still running, giving two success messages and an extra tap before the real payoff card.

**Sources:** LOC-354__journey-audit.md B-J2-9

**Severity:** P2

**Full evidence:** ProOnboardingScreen.js:2331-2344. Fix: fold shortfall and clash notes into the payoff card. Onboarding is not in the PNGs.

**State in the code:** none

## F-146 (b) Onboarding fit review and gym step

**Problem:** The plan-fit review still shows the "Step 7 of 7 - Check-in rhythm" header though it asks a different question.

**Same problem also stated as:** Step labels disagree with screen titles (Check-in rhythm vs Your reminders; Your gym vs Where you train, and Community), the visible count skips, and the plan-fit and build screens reuse "Step 7 of 7" so it reads as more than seven steps.

**Sources:** LOC-354__journey-audit.md J2 flow table, fit review (7b) and step 4 (gym); LOC-354__journey-audit.md B-J2-7

**Severity:** P2 (confidence high)

**Full evidence:** ProOnboardingScreen.js:3425-3605, 3454. Onboarding is not in the PNGs. // [F-146] ProOnboardingScreen.js:125, 133, 330-334, 385-389, 2997, 3452, 3691. Fix: title equals label, no count on fit review, final "Building" state. Not in the approved PNGs.

**State in the code:** none

## F-147 (b) Plan library, Add plan (replace programme) and plan preview

**Problem:** Adding a library plan, the heaviest decision (replace my programme), is a three-button system alert with no week preview and no mention of which plan is replaced, and the first-run build and manual build have no preview either, so only coached rebuilds get a proper before/after.

**Sources:** LOC-354__journey-audit.md B-J3-1; LOC-354__journey-audit.md J3 Preview before replace (gaps); LOC-362__transformation-roadmap.md P1-16 (plan set-up)

**Severity:** B-J3-1 P1; R0801 P1 (B-J2-1, B-J2-2, B-J3-1, B-J3-3, VC-20); R0216 none given

**Full evidence:** PlanLibraryScreen.js:474-550; planSwitch.js:48-83; ProOnboardingScreen.js:2410-2441; PlanPreviewSheet.js already shows currentPlanName and otherPlansCount. Fix: use PlanPreviewSheet. The roadmap P1-16 roll-up (R0801) also covers no back on the first onboarding screen, about two taps per exercise in the manual builder with no multi-add, and edit-workout cards squeezing the description beside four icons with a red delete (ExercisePickerModal.js:487, 892; RoutineDetailScreen.js); those sub-items are carried here with it. Approved-Train.png shows a "Plan library" row only.

**State in the code:** none

## F-148 (b) Plan library routes and choice load

**Problem:** There are three ways to reach the same plan preview and then two commit paths with further dialogs, previewing first costs an extra confirm in week 1 of an existing block, and the library adds 15 collection chips plus search and a quiz sheet.

**Sources:** LOC-354__journey-audit.md B-J3-2; LOC-354__journey-audit.md J3 taps from no plan (library route)

**Severity:** B-J3-2 P2; R0218 none given

**Full evidence:** PlanLibraryScreen.js:809, 878; PlanDetailScreen.js:673-675; planSwitch.js:71-82. Fix: card tap = preview, commit only in the preview. Not in the PNGs.

**State in the code:** none

## F-149 (b) Manual plan builder page 1

**Problem:** The builder preselects a goal ("Build muscle") and four training days, quietly creating four empty days, which contradicts the no-default-days rule.

**Sources:** LOC-354__journey-audit.md B-J3-4

**Severity:** P3

**Full evidence:** ManualBuilderScreen.js:332-333; ProOnboardingScreen.js:182-186. Fix: no default or an explicit "4 (usual)". Confidence medium.

**State in the code:** none

## F-150 (b) Create a plan (020 ManualBuilder) copy and controls

**Problem:** Goal chips mix grammatical forms and wrap, days per week uses circles here but a segmented bar on 016, and "We'll" contraction differs from "You do not".

**Sources:** LOC-739__visual-sweep.md 020 ManualBuilder (Create a plan)

**Severity:** none given

**Full evidence:** "Build muscle / Balanced bodybuilding / Aesthetic focus / Strength-biased / Lose fat, keep muscle". Not in the PNGs.

**State in the code:** none

## F-151 (b) Plan update screen, Recovery dropdown

**Problem:** A separate "Recovery" dropdown exists only in PlanUpdate although onboarding stopped asking it, an inconsistency in where set-up choices live.

**Sources:** LOC-354__journey-audit.md J3 choices and Recovery dropdown

**Severity:** none given

**Full evidence:** PlanUpdateScreen.js:758-768; ProOnboardingScreen.js:282-291. Low priority, may be deliberate.

**State in the code:** none

## F-152 (b) Train tab, Past blocks label

**Problem:** The "Past blocks" row opens a screen titled "Training blocks", a label mismatch.

**Sources:** LOC-354__journey-audit.md B-J3-7

**Severity:** P3

**Full evidence:** PlansScreen.js:2029-2034; MesocycleBuilderScreen.js:201. Fix: one name. Approved-Train.png labels the row "Training blocks / Previous blocks and long-term progress", which matches the screen title, but whether the screen title was kept the same is not shown, so partial; confirm on build.

**State in the code:** none

## F-153 (b) Train tab, switching back to a previous plan

**Problem:** Switching back to a previous plan is buried in a collapsed "Previous plans" section in the third collapsed group from the bottom.

**Sources:** LOC-354__journey-audit.md B-J3-8; LOC-354__journey-audit.md B-TAB-TRAIN-1

**Severity:** P2 (B-J3-8, B-TAB-TRAIN-1)

**Full evidence:** PlansScreen.js:1479-2255, 2044-2062, options menu 1486. Fix: "Switch plan" in the active-plan card overflow. Approved-Train.png has a "..." overflow on "Active programme" and a "Training blocks / Previous blocks" row, so a place exists, but no "Switch plan" is shown; partial, not (a).

**State in the code:** none

## F-154 (b) Train tab, block decision card

**Problem:** The Repeat vs Adjust block decision card is the most text-dense surface in the app, a wall of text for the one decision the coach asks every six weeks.

**Sources:** LOC-354__journey-audit.md B-J3-9

**Severity:** P2

**Full evidence:** PlansScreen.js:1637-1919. Fix: two cards, three lines each, "See why" link. Approved-Train.png shows no decision card (the state with a decision due is not shown).

**State in the code:** none

## F-155 (b) Train tab, plan library door

**Problem:** The plan library row shows only with an active plan, while without one a different door ("Browse plans") is used and "Create your own" shows in both states, which is inconsistent.

**Sources:** LOC-354__journey-audit.md B-TAB-TRAIN-2

**Severity:** P3

**Full evidence:** PlansScreen.js:2015-2028. Approved-Train.png shows "Plan library" for the active-plan state only.

**State in the code:** none

## F-156 (b) Train tab with no plan

**Problem:** The same "No active plan yet" block is duplicated from Home and a big "0 sessions so far this week" zero is shown.

**Sources:** LOC-739__visual-sweep.md 015 Plans-quickstart

**Severity:** minor

**Full evidence:** 015 Plans-quickstart. No-plan state not in the PNGs.

**State in the code:** none

## F-157 (b) Plan library cards (021 PlanLibrary)

**Problem:** Tag pills stack in a left column giving ragged card tops, meta is ambiguous, descriptions truncate mid-word ("get stronge..."), "Preview plan" looks disabled and cards touch.

**Sources:** LOC-739__visual-sweep.md 021 PlanLibrary

**Severity:** none given

**Full evidence:** "Featured/For women/Beginner/Full gym"; "3 days a week · 2 workouts · ~39 min"; "Beginner Push / Pull / Legs". Not in the PNGs.

**State in the code:** none

## F-158 (b) Training blocks screen (022 MesocycleBuilder)

**Problem:** Raw code and lowercase enums show on screen ("upper_lower · 4 workouts", "Week 2 of 6 · hypertrophy"), two cards say the same thing, recovery numbers are unitless decimals ("1.4 Soreness 3.0 Fatigue 0.2 Joints") and half the screen is empty.

**Sources:** LOC-739__visual-sweep.md 022 MesocycleBuilder (Training blocks)

**Severity:** high (top 10)

**Full evidence:** "Your active plan" and "Active" both read Upper Lower 4-Day Week 2 of 6. Plan pieces 3 and 4. Approved-Train.png shows only the "Training blocks" row, not the screen. See also F-086 (internal names elsewhere).

**State in the code:** none

## F-159 (b) Today hero, body figure, Options and day-dot strip

**Problem:** The proposed Today body figure adds render cost at app open and needs a text alternative, the Options control must stay a labelled 48 dp control, and the day-dot strip needs a label and a defined data source.

**Sources:** LOC-362__transformation-roadmap.md P1-10 (body figure and Options)

**Severity:** none given

**Full evidence:** BodyDiagramHeatmap.js (two views, 62 paths, 17 muscle keys); alt text "Today: chest, shoulders, triceps"; Start 2 taps with readiness sheet, 0 scrolls at 360 dp. Approved-Today.png has no body figure and no day-dot strip, so those two parts fall away with the design, but it does show a "..." menu on the Next workout card, which must still carry an accessible label and 48 dp target. Carried for the "..." control.

**State in the code:** none

## F-160 (b) Dismiss controls (Home, CoachBriefCard, TodayLine, AuthSheet)

**Problem:** Several dismiss crosses are smaller than 48 dp, making them hard to hit.

**Same problem also stated as:** The small cross that dismisses prompts and sheets is smaller than the 48 dp touch target, so it is hard to hit. Several tap targets are smaller than the 48-point rule: Today dismiss crosses at 30 to 34 points, empty-exercise-view tabs at 36 points, and header action glyphs at 44. The message dismiss X on the sign-in sheet is only about 32 points, too small to hit reliably.

**Sources:** LOC-362__transformation-roadmap.md P1-05 (B-A8 dismiss crosses); LOC-402__description.md B-A8 and R-08, L11 (48 dp dismiss); LOC-354__accessibility-findings.md T1-T3 (Appendix 2b); LOC-354__accessibility-findings.md T14; LOC-405__description.md A-08 (HeaderAction 44 dp); LOC-354__accessibility-findings.md T13

**Severity:** R-08, L11); P1 (band); LOC-354 T1-T3 and T14 none given (rolled into B-A8, P2); LOC-405 none given

**Full evidence:** HomeScreen.js:2705-2711, 2891-2897, 2978-2984; CoachBriefCard.js:60; TodayLine.js:60; AuthSheet.js:392. Proposal: shared 48 dp dismiss control. The approved PNGs show no dismiss crosses. // [F-160] Producers HomeScreen.js:2705-2711, 2891-2897, 2978-2984; CoachBriefCard.js:60; TodayLine.js:60; AuthSheet.js:392; roadmap says 44 dp is not enough and wants a shared 48 dp control. Build 7 (LOC-402) never started. The approved PNGs show no dismiss cross. // [F-160] T1 HomeScreen.js:2705-2711, 2891-2897, 2978-2984 (30/32/32 dp, hitSlop 8); T2 CoachBriefCard.js:60 (34, hitSlop 10); T3 TodayLine.js:60 (32, hitSlop 8); EmptyExerciseView.js:137 layout.js exerciseTabMinHeight 36; HeaderAction.js:26 should bind to touchTarget.minimum. All meet 24 and 44 only with slop. Approved PNGs show no header action buttons or dismiss crosses on tab roots, but pushed screens still use them, so carry over. LOC-405 cancelled. // [F-160] AuthSheet.js:392; icon 16, hitSlop 8. Not in the approved PNGs.

**State in the code:** none

## F-161 (b) Reduced motion, navigation transitions and unreviewed animation files

**Problem:** The default screen open/close transition timing is gated only through a hook whose per-stack wiring was not determined, and a few animated files have no reduceMotion reference.

**Sources:** LOC-354__accessibility-findings.md Appendix 5 reduced motion gaps

**Severity:** none given

**Full evidence:** RootNavigator.js:325-326 (320/220 ms) vs :408-409 animationEnabled false; files without reduceMotion reference: DiaryScreen.js, VolyumeChart.js, SharePhotoFramer.js, share/VideoTrimBar.js, share/useFramingGestures.js. No Home Start glow found despite the materials-policy note.

**State in the code:** none

## F-162 (b) All concept boards, Today plan rows, stat blocks, tab labels (360 dp and large text)

**Problem:** Concepts were only drawn at 412 dp and text scale 1.0, so plan rows, number blocks and tab labels would overflow or truncate at 360 dp or large text.

**Same problem also stated as:** The proposed design concepts were drawn only at a 412 dp phone width and normal text size, so nobody has seen how they hold up on small phones or with large text.

**Sources:** LOC-361__independent-review.md R-22 Medium; LOC-362__transformation-roadmap.md R-22

**Severity:** Medium (R-22); LOC-362 R-22 Medium

**Full evidence:** "Overhead press · 3 × 8–10 · 72.5 kg" needs 341 dp at 1.3x vs 296 available and 443 dp at 2.0x; stat "82.4 kg" at numeral 1.5x needs 102 dp vs 88 dp third; "Community" label 80 dp at 1.3x in a 72 dp cell (confirms B-A7). The approved PNGs are one size and text scale only, and the six-tab bar has a "Community" label that is the widest, so the issue is carried. Required: render at 360 dp and at 1.3x and 2.0x and specify stacking. // [F-162] Lead ruling L13: anchors to be drawn at 360 dp and at text scales 1.3 and 2.0 (AC-0.3; P1-10 criterion 8; P1-11 criterion 4). The six approved PNGs are single light screens with no 360 dp or large-text variants, so the carry-over stands for the new design.

**State in the code:** none

## F-163 (b) Charts (LiftProgress, ExerciseDetail, VolumeHeatmap)

**Problem:** Lift charts have no axes; three of six call sites pass sections={3}, the others do not.

**Same problem also stated as:** The main progression chart has no axis values or dates, points are spaced by count so a training gap looks continuous, reading a value needs an undisclosed 300 ms long-press, and the charts sit three taps and a scroll deep under a tab named Coach.

**Sources:** LOC-361__independent-review.md Spot-check 13 B-J7-2 chart has no axes; LOC-354__journey-audit.md B-J7-2; LOC-362__transformation-roadmap.md P1-13 (progress charts)

**Severity:** LOC-354 B-J7-2 P1 (confidence high on props, medium on look); roadmap P1-13 P1 (B-J7-1, B-J7-2, B-J7-3, B-J7-4, B-J11-1)

**Full evidence:** VolyumeChart.js:113 sections = 0; BodyMetrics and FoodInsights (x2) pass 3. Holds for lift charts, not every chart. Approved-Progress.png shows arcs and number cards, not line charts. // [F-163] VolyumeChart.js:113 (sections default 0), 331, 403, 25-33; ExerciseDetailScreen.js:1117-1145; YouScreen.js:406-458; CoachProgress.js. Fix: pass yTicks/sections and t timestamps, label first and last point values, "Hold to read" caption for the first N views, a text alternative for TalkBack; six call sites, three already pass 3 sections. Target 3 taps and 0 scrolls (R-14, L12; effort L; F-2, F-4 pending). Approved-Progress.png puts "Strength / View exercises >" and a "Personal best" card at the Progress tab root, which removes the Coach-tab depth, but no chart, axis or date is drawn, so partial only.

**State in the code:** none

## F-164 (b) Text field placeholder contrast (onboarding body-fat field)

**Problem:** The hint text in the onboarding body-fat field is too faint to read because it uses the disabled-text colour (2.99:1 dark, 2.85:1 light against a 4.5:1 bar).

**Same problem also stated as:** One text field overrides the placeholder colour with a disabled grey, giving poor contrast (2.99:1).

**Sources:** LOC-354__accessibility-findings.md B-A5 (and C4); LOC-361__independent-review.md Spot-check 7 B-A5; LOC-400__description.md B-A5 placeholder contrast; LOC-362__transformation-roadmap.md P1-02 (B-A5)

**Severity:** P3 (B-A5); P3 (B-A5; one site per L12)

**Full evidence:** ProOnboardingScreen.js:2823 overrides the placeholder with textDisabled. The accessibility audit claimed the shared TextField default was wrong; LOC-361 found the default is textMuted and only this one call site overrides it (TextField.js:51-54, 117), so it is a one-site fix. LOC-400 fix 6e16d601f removes the override so the shared default applies, with a guard test; reviewer and QA approved; unmerged. // [F-164] ProOnboardingScreen.js:2823; shared TextField default is textMuted and passes. Not in the approved PNGs.

**State in the code:** combine branch 7df1225b0 (six small faults); candidate 6e16d601f; built but unmerged

## F-165 (b) Coaching engine strings and Coach weight chip (weight format)

**Problem:** The coaching engine still writes weights in the old format ("80kg × 5 reps", "+0.5kg", "0.4kg/wk") and the Coach weight chip still draws "+0.5kg", so the one-format numerals fix is incomplete wherever these strings show.

**Sources:** LOC-399__candidate-report.md Not changed, engine output (for the lead's next plan); LOC-399__candidate-report.md CoachOutputScreen.js:2859 Coach weight chip

**Severity:** none given

**Full evidence:** algorithms.js:508, 521, 557, 571; weeklyCoach.js:1154, 1169-1172; CoachOutputScreen.js:2859 `trend.deltaLabel.replace(/ this week$/, '')`; moving the chip means re-pointing two guard tests (campaign6.longTerm.test.js R-14 and CoachOutputScreen.weightFigures.guard.test.js); weeklyStory.js:122 and viewCopy.js:89 depend on the string. Left unchanged by the lead's ruling; the numerals fix (LOC-399/493) covers other screens. Not (a): not in the PNGs.

**State in the code:** combine branch 75e03cedd (numerals) leaves these strings unchanged; candidate e830ac4f3 (LOC-399); built but unmerged

## F-166 (b) startWithPlan / buildPlanInputs

**Problem:** missingCoachingFields treats a non-string goal as missing while buildPlanInputs only checks the goal is truthy, so the two disagree for a non-string goal (believed unreachable).

**Sources:** LOC-400__comments.md Reviewer round 1 "For the lead" minor

**Severity:** Minor

**Full evidence:** Not changed; builder believes it is unreachable. Low priority consistency fix, only if cheap.

**State in the code:** combine branch 7df1225b0 (six small faults, code unchanged here); candidate 6e16d601f

## F-167 (b) Workout logger (ActiveWorkoutScreen) render performance and test cost

**Problem:** The workout logger is one giant component with 84 state variables and no memoised rows, so typing a weight between sets may re-render the whole screen and drop frames on a mid-range Android phone, and it is also slow to test.

**Sources:** LOC-353__technical-assessment.md A-13 and P-1; LOC-362__technical-improvement-assessment.md T-3; LOC-362__transformation-roadmap.md P1-26 (logger responsiveness); LOC-397__candidate-report.md Added 16 Nov: stack-capture cost; roadmap risk

**Severity:** LOC-353 A-13 P1 (confidence medium, cost unmeasured); P-1 none given (linked to A-13); LOC-362 T-3 P1; roadmap P1-26 P1; LOC-397 none given

**Full evidence:** ActiveWorkoutScreen.js:311-7432: 84 useState, 45 useEffect, 9 useMemo, 9 useCallback; no React.memo in the screen or components/workout/session/* (SetRow, SetTable, ExerciseSection, SessionSheets); React.memo in only 6 files app-wide; 74 test files read its source. INFERRED, not measured. Plan: measure first with React Profiler (P1-01), fix only if confirmed (P1-26, complexity L, risks stale closures, autosave and rest-timer ordering), else close. LOC-397 measured the dev build at about 66 ms per commit (180 commits per 100 taps, 422-node tree), stack capture at most about 30 percent, a figure the rebuild must bring down. Not shown in approved PNGs.

**State in the code:** none

## F-168 (b) Large screens (Diary, Home, Plans, ExerciseDetail, logger) list rendering

**Problem:** Several large screens build all their rows at once inside a plain scroll view instead of a virtualised list, which could make first paint slow on a very long day or session.

**Same problem also stated as:** Large screens build all rows eagerly inside a ScrollView, which may slow first paint of a very long day or session (bounded today and unmeasured).

**Sources:** LOC-353__technical-assessment.md P-4; LOC-362__technical-improvement-assessment.md T-16

**Severity:** roadmap P1-01 measure, P3-05

**Full evidence:** DiaryScreen 22 .map(, HomeScreen 10, PlansScreen 20, ExerciseDetailScreen 18, ActiveWorkoutScreen 48; 69 of 81 ScrollView files also call .map(. Source says probably harmless today and not measured, so carry as "measure before changing" alongside F-167. // [F-168] Diary 22 .map(, Plans 20, ExerciseDetail 18, logger 48; 69 of 81 ScrollView files also map.

**State in the code:** none

## F-169 (b) Workout logger set data quality (target RIR stored as performed)

**Problem:** In deload and reduction weeks the plan's prescribed target RIR is saved onto every logged set as if the lifter had performed it, so history, exports and coach reads treat a prescription as a measurement.

**Same problem also stated as:** In deload and reduction weeks the prescribed reps-in-reserve is stored as if the lifter performed it, so exports, history and any future learning treat prescribed effort as measured.

**Sources:** LOC-353__technical-assessment.md A-14; LOC-353__baseline-inventory.md Part A 1.4 Prescribed RIR stored as performed; LOC-361__independent-review.md 4 Spot-check 17 A-14; LOC-362__technical-improvement-assessment.md T-9; LOC-362__transformation-roadmap.md P2-16

**Severity:** LOC-353 A-14 P2 (confidence high; protected engine inputs); LOC-361 holds; P2 (A-14)

**Full evidence:** ActiveWorkoutScreen.js:3240-3249 (seeded.rir = deloadRirSeed / localAuthored.rirTarget), :3446 (rir: parseInt(currentSet.rir)); the code's own comment at :155-163 says per-set effort is unknown unless genuinely known; the logger has no RIR input (D14/D19) and nothing in livePrescription.js reads set RIR. Plan: store the prescription in a separate target_rir column or write null for performed RIR (additive migration, S-M). Not shown in approved PNGs. // [F-169] ActiveWorkoutScreen.js:3240-3249, 3446; the logger has no RIR input. Fix may need a target_rir column and cloud migration; test: deload-week logs persist performed rir: null. After the P0-2 test fix.

**State in the code:** none

## F-170 (b) Rest timer, iOS Live Activity lock-screen surfaces

**Problem:** The iOS lock-screen surfaces (Live Activity extension and widget plugin) are parked and unfinished, so iPhone users lack the rest-timer lock-screen experience that Android has.

**Sources:** LOC-353__baseline-inventory.md Part A 0 Orientation (iOS lock-screen surfaces)

**Severity:** none given

**Full evidence:** modules/live-activity exists; Android uses a native chronometer notification with foreground service (RestTimer.js:20-47; modules/rest-timer-live/android). INFERRED from CLAUDE.md section 1 only, not re-verified. Carried as a parked backlog item, not a regression. Not shown in approved PNGs (no widgets or lock-screen views).

**State in the code:** none

## F-171 (b) Workout logger unilateral (left/right) logging and schema

**Problem:** left_reps and right_reps columns exist but the live save writes null, and the per-side flow logs sides as separate set rows, so the schema and the behaviour disagree.

**Sources:** LOC-353__baseline-inventory.md Part A 1.1 left/right reps columns unused

**Severity:** none given

**Full evidence:** database.js:1357-1358; ActiveWorkoutScreen.js:3445-3446; startPerSide/finishPerSide :4509-4541 (not traced to the write, INFERRED from perSideRestPlan and "Other side" label :5985-5990). Low priority tidy-up: either use the columns or drop them.

**State in the code:** none

## F-172 (b) Logger and exercise detail feature gaps (backdated workout, watch companion)

**Problem:** There is no way to log a workout after the fact (a backdated "log a past workout" flow) and no verified watch companion.

**Sources:** LOC-353__baseline-inventory.md Part A 1.4 Feature gaps for a strength-app designer

**Severity:** none given

**Full evidence:** Backdate gap found by grep of History, Summary, Home and Plans; watch comment at ActiveWorkoutScreen.js:281 not verified. Both are INFERRED gaps. The other items in this source (tempo, per-set effort, exercise demo images or video, manual bar weight, plate breakdown) are founder-rejected or founder-removed (D14/D19, D57, plate calculator deleted) and must not be re-proposed; they are not carried. Approved PNGs show no logger or history entry flow.

**State in the code:** none

## F-173 (b) Workout logger plate caption beside the weight field

**Problem:** Competitors show a plate caption beside the weight (for example "20 kg bar + 2 x 25 kg each side"); Volyume deliberately has none, so a founder decision is needed on whether a read-only caption is acceptable.

**Sources:** LOC-355__competitive-benchmark.md C-2

**Severity:** P3

**Full evidence:** Fitbod "Bar + Plates" (S10), Hevy and Boostcamp calculators (S6, S20); Volyume warm-up chip and the founder decision of 2026-10-19 plus the test pinning absence of a plate calculator at src/__tests__/gymBasics.guard.test.js:110. Carried as an open founder question, not a build item; plate calculator itself stays out. Complexity S in SetRow.js, confidence low.

**State in the code:** none

## F-174 (b) Units, workout logger and Settings > Units

**Problem:** Gym weights are kilograms only, because Settings > Units changes body weight alone, so there is no pound logging, a gap for US users, and every pound branch for gym loads is unreachable dead code.

**Sources:** LOC-353__baseline-inventory.md Part A 1.4 Gym weights kg only

**Severity:** none given

**Full evidence:** store/useAppStore.js:2246-2252, :1216; SettingsUnitsScreen.js:10-40; lbs branches in algorithms.js:395-402, livePrescription.js:260-295, WorkoutSummaryScreen.js:2392. Settings states "Gym weights stay in kg". Approved-Progress.png shows "204 lb" for bodyweight beside "180 kg x 20 reps" for the personal best, so the new design keeps the same split and does not add pound gym loads; carried as a gap for a founder call, not solved by the design.

**State in the code:** none

## F-175 (b) Settings, warm-up bar weight

**Problem:** The bar weight is synced and used by the warm-up ramp, but no screen lets the lifter set it, so it is fixed at 20 kg.

**Sources:** LOC-353__baseline-inventory.md Part A 1.4 bar_weight never written

**Severity:** none given

**Full evidence:** ActiveWorkoutScreen.js:346, 5965; SessionSheets.js:541; grep of src/screens and src/components finds only readers of profiles.bar_weight. Manual bar weight is also listed as a founder-rejected item in LOC-353 R0063's hint ("manual bar weight" gap), so confirm with the founder before building.

**State in the code:** none

## F-176 (b) Workout logger warm-up sets

**Problem:** Warm-ups are pull-only behind an overflow sheet with a fixed ramp and appear only when the exercise is compound, no sets are logged and a working weight is typed, so many lifters may never discover them.

**Sources:** LOC-353__baseline-inventory.md Part A 1.1 Warm-up sets

**Severity:** none given

**Full evidence:** SessionSheets.js:520-600; lib/warmupRamp.js:1-60 (bar x10, 40% x5, 60% x3, 80% x2); ActiveWorkoutScreen.js:5954-5962. INFERRED discoverability concern. Warm-up chip is a founder decision (2026-10-19), so improve discoverability only.

**State in the code:** none

## F-177 (b) Workout logger personal-record detection

**Problem:** The "heaviest weight" record fires on any weight above the previous heaviest regardless of reps, and with no history a first-ever set can read as "New heaviest weight", which could produce meaningless record celebrations.

**Sources:** LOC-353__baseline-inventory.md Part A 4.3 PR detection oddity

**Severity:** none given

**Full evidence:** algorithms.js:560-574 (detectPR); RecordLine; SetRow.js record. Record wording itself is pinned (see F-217). Not shown in approved PNGs.

**State in the code:** none

## F-178 (b) Manual plan builder, exercise picker

**Problem:** Building a plan by hand costs about two taps per exercise because the picker closes after each choice, so a 4-day, 5-exercise split takes about 47 taps.

**Sources:** LOC-354__journey-audit.md B-J3-3

**Severity:** P1

**Full evidence:** SOURCE-ONLY. ExercisePickerModal.js:487, 892; ManualBuilderScreen.js:908-912; set/rep editing step not walked (NOT DETERMINED). Fix: multi-select "Add 5", recents/favourites on top, copy-day. Confidence high. Approved Train PNG shows "Adjust training plan" and "Plan library" rows but not the builder or picker.

**State in the code:** none

## F-179 (b) Workout logger, Swap exercise mid-session

**Problem:** Swapping an exercise mid-session clears the weight and the on-screen record of sets already logged, so the lifter retypes every weight and loses the session story.

**Sources:** LOC-354__journey-audit.md B-L1; LOC-362__transformation-roadmap.md P1-19 (B-L1)

**Severity:** LOC-354 P1 (confidence medium); roadmap P1-19 P1

**Full evidence:** ActiveWorkoutScreen.js:2128-2300 (rebuildRoutineExerciseFor "the load is cleared", setLoggedSets([]) at 2278, DEFAULT_SET.weight '' at 163/2290); history re-seed not traced. Fix: carry the slot's served weight as a ghost suggestion or seed from the replacement's last session, keep logged sets as a read-only line; carried values must show as suggestions, not entered (a wrongly carried weight could be logged with one tap). Roadmap order: after P0-2, and must not land with P1-16 picker work. Complexity M. Not shown in approved PNGs.

**State in the code:** none

## F-180 (b) Workout logger one-tap matching-prescription tick (data integrity)

**Problem:** Ticking an untouched suggested set logs reps the lifter may not have done, and the weekly coach reads them as real evidence.

**Sources:** LOC-354__journey-audit.md B-L3; LOC-362__transformation-roadmap.md P3-08

**Severity:** LOC-354 P3 (confidence low-medium); roadmap P3-08 none given (B-L3, B-L7)

**Full evidence:** SetRow.js header; deriveEntryTyped ActiveWorkoutScreen.js:3459-3470 (typed = 0 when untouched); D219 entry-typed path workout_sets.entry_typed already pushed. Fix: keep it one tap, mark untouched logs "as suggested" in history and summary and weight them lower in the progression read (weeklyCoach.js). Touches the deterministic engine so founder decision needed; the one-tap log must stay one tap. R0840 also names the hold-then-sheet delete (B-L7), carried in F-181. P1-06 and L5 address part of this.

**State in the code:** none

## F-181 (b) Workout logger, deleting and correcting a set

**Problem:** Deleting a set needs a 300 ms hold then a sheet, discoverable only through a small hint, and editing a number costs two taps per field with a keyboard each time.

**Sources:** LOC-354__journey-audit.md B-L7; LOC-354__journey-audit.md Interaction counts, task (iv) correct a mistaken set

**Severity:** LOC-354 B-L7 P3 (confidence low); task (iv) none given (DERIVED)

**Full evidence:** SetRow.js:404-419; handleDeleteSetWithUndo ActiveWorkoutScreen.js:4268-4300 (Undo toast already exists); openWellNow :5576-5603; handleInputDone :5724. Fix: swipe-to-delete or a visible per-row action on logged rows, complexity M. Counts are derived, not measured. Roadmap P3-08 (R0840) lists B-L7 too.

**State in the code:** none

## F-182 (b) Workout logger interaction cost (log a differing set, start, finish) and tap budget

**Problem:** A set that differs from the prescription costs 3 taps, 2 entries and a keyboard, starting a session takes 2 taps and finishing can take 2 taps plus an alert, and any accessibility or ring change must not add taps.

**Sources:** LOC-354__journey-audit.md Interaction counts, task (iii) weight and reps differ; LOC-354__journey-audit.md Interaction counts, task (i) start session / (vi) finish; LOC-361__independent-review.md 5 Unverified logging count (weight-only logging); LOC-403__description.md P1-06 acceptance criterion 6 (logging counts)

**Severity:** R0533 UNVERIFIED)

**Full evidence:** openWell :5569, handleInputNext :5700, handleInputLog :5712, scrollRowAboveBar :5604; HomeScreen.js:1708-1790, 2407-2536; SessionIntentSheet.js; shouldConfirmBeforeFinish :5144-5154; promptAfterFinalExercise :4723-4750; KeyboardBar.js header (2-tap weight-only count not traced). Whole 6x3 session as prescribed about 22 taps. Acceptance constraint carried: matching set 1 tap, different weight and reps 3 taps, no haptic removed. Approved-Today.png shows a single solid "Start workout" button on the hero card, but whether it still opens a readiness sheet is not visible, so not (a).

**State in the code:** none

## F-183 (b) Workout logger auto-advance

**Problem:** After a set completes an exercise, a 1.8 second countdown moves the screen to the next exercise, so a lifter who wants one more set must act inside that window or reopen the exercise.

**Sources:** LOC-354__journey-audit.md Auto-advance

**Severity:** none given

**Full evidence:** SOURCE-ONLY. ActiveWorkoutScreen.js:3877-3881; cancelAutoAdvance.

**State in the code:** none

## F-184 (b) Workout logger, elements competing with the weight, reps, tick loop

**Problem:** Many elements compete with the core loop: five toolbar glyphs, the tick-all "ALL" link, a four-verb footer plus Help, the PR line, several full-height collapsed cards, status strips, a keyboard bar of up to six actions that wraps at large text, and five system alerts for confirmations.

**Sources:** LOC-354__journey-audit.md Everything competing with the core loop

**Severity:** none given

**Full evidence:** SOURCE-ONLY plus render-003. handleLogRemaining :1605; ExerciseSection.js:276-283; KeyboardBar.js:183-196; alerts "That is everything", "Something left", "Finish workout?", "Log the remaining sets?", "Nothing logged yet" (appAlert). Umbrella finding; specific parts are carried in F-185, F-186 and F-187.

**State in the code:** none

## F-185 (b) Workout logger, collapsed exercise cards

**Problem:** Four to five collapsed exercise cards at full card height fill the scroll area with headers instead of the sets of the exercise being done.

**Sources:** LOC-354__journey-audit.md Logger render (render-003) set 3

**Severity:** none given

**Full evidence:** OBSERVED render-003-ActiveWorkoutScreen.png (exercise 2 of 6 open; exercises 3-6 full-height collapsed). Not shown in approved PNGs.

**State in the code:** none

## F-186 (b) Workout logger top bar (SessionToolbar, SessionHeader) and tab-header trailing controls

**Problem:** The logger's top bar is five equal, caption-less icons (Cancel, Rest, Notes, History, Finish), so Finish and Close look as important as timer and notes, Cancel is destructive at the same weight, the elapsed time sits in the title at the size of the workout name, and tab headers use four different trailing-control idioms.

**Sources:** LOC-354__journey-audit.md B-L4; LOC-356__visual-craft-audit.md 2.7 Tab bar and navigation chrome; LOC-356__visual-craft-audit.md VC-15 Top bar is a toolbar from a kit; LOC-362__transformation-roadmap.md P1-11 (logger top bar); LOC-362__transformation-roadmap.md F-3

**Severity:** LOC-354 B-L4 P3 (confidence low); LOC-356 VC-15 P1 (confidence high, complexity M); LOC-356 2.7 none given (REPLACE logger top bar); roadmap P1-11 P1 (VC-15, B-L4, B-L5); F-3 none given (open founder decision)

**Full evidence:** SessionToolbar.js:74-110; SessionHeader.js; confirmDiscard ActiveWorkoutScreen.js:2497; VolyumeTabBar.js:90-93, 142, 208-238. Target: Finish the only filled control, Close as chevron, timer tabular and secondary, notes and stats in one overflow; captions stay off (Finish glyph deliberately icon-only by founder orders 2026-07-27 and 2026-10-08; even spacing ordered 2026-10-09). Grouping is open founder decision F-3 (recommendation: close alone at left, tools beside a filled Finish). The tab-header half is shown in the approved PNGs: no tab root has a header gear or button (only a date on Today and a "..." overflow on the hero and programme block), which removes the four trailing idioms on those screens; but the logger is not shown, so the row stays (b).

**State in the code:** none

## F-187 (b) Workout logger exercise card footer (Add set, Remove set, Swap, Film, Help, More) and PR line

**Problem:** The footer verbs crowd the space under the last set (Add set and Remove set can touch, an orphan "More" line wastes space, uneven rows, Film appears twice), the PR line is centred in a left-aligned card and adds a second call to action before the set is logged, and the border flash under reduced motion is undetermined.

**Sources:** LOC-354__journey-audit.md B-L5; LOC-356__visual-craft-audit.md 4 Workout logger, PR line and footer; LOC-361__independent-review.md R-10; LOC-361__independent-review.md 4 Spot-check 4 VC section 4 / B-L5; LOC-739__visual-sweep.md 003 ActiveWorkout; LOC-362__transformation-roadmap.md P1-11 (footer, record gate, flash); LOC-362__transformation-roadmap.md R-10

**Severity:** LOC-354 B-L5 P2 (confidence medium); LOC-356 P2 (confidence high, complexity S); LOC-361 R-10 Medium; roadmap P1-11 none given (B-A13 check, R-10, R-01, L11); R-10 Medium; LOC-739 none given

**Full evidence:** ExerciseSection.js:226-284, 316-327 (flexWrap); SessionSheets.js:631-915 (overflow sheet already 15 rows). Review correction: the second "More" line is partly a first-use hint (ActiveWorkoutScreen.js:2715-2722, 1537-1541), so the fix is spacing, not moving More. Width needed 399 dp at 1.0 and 453 dp at 1.3 against a 380 dp card on a 412 dp phone and 328 dp on 360 dp. Ruling L11: keep 48 dp targets, at least 8 dp between verbs, never zero between Add set and Remove set, specify wrap at 360 dp and large text. Film promoted by founder D229, so folding Film/Remove/Help into overflow needs a founder call. Sweep also noted the "ALL" header is unclear (carried in F-193) and a "6-10" range appears in the reps box. Not shown in approved PNGs.

**State in the code:** none

## F-188 (b) Workout logger set row, unticked check ring

**Problem:** The empty tick ring on a set not yet logged, the control pressed most in the app, is almost invisible against the card (contrast 1.29:1 against a 3:1 bar).

**Sources:** LOC-354__journey-audit.md B-L2; LOC-354__accessibility-findings.md B-A2 (and C5, K1); LOC-361__independent-review.md 4 Spot-check 5 B-A2 pending ring contrast; LOC-362__transformation-roadmap.md P1-06 (pending ring); LOC-403__description.md P1-06 / B-A2, B-L2 (tick ring contrast)

**Severity:** LOC-354 B-L2 P1 (confidence high); LOC-354 B-A2 P1; LOC-361 holds; roadmap P1-06 none given (3:1 bar); LOC-403 P1

**Full evidence:** SetRow.js:243 (checkPending borderColor borderSubtle), drawn :424; ratio 1.29:1 dark, 1.28:1 light (WCAG 1.4.11 needs 3:1); render 003 set 3 OBSERVED barely visible. Fix: borderLight (4.10:1 on surface, 3.29 on the next-row tint) or border (3.45:1), keep the amber next-set ring distinct; pin a >=3:1 test; complexity S. Roadmap hard dependency on P0-2 (logger test net, F-251). Build 8 (LOC-403) never started, cancelled 26 Nov 2026. The approved PNGs show no logger so not (a).

**State in the code:** none

## F-189 (b) Workout logger, logged versus next set markers

**Problem:** Logged and next set both show a tick, so the difference between them is only fill, not glyph.

**Sources:** LOC-354__accessibility-findings.md Appendix 6 K1

**Severity:** none given

**Full evidence:** SetRow.js:408-428; shape differs (filled disc vs ring) and the spoken label carries state; the pending ring is nearly invisible (C5, see F-188). OBSERVED in screenshots/current/02-workout-logger.png. Likely closed by F-188 plus the amber next-set ring ruling (L14); keep as a check after that lands.

**State in the code:** none

## F-190 (b) Workout logger weight and reps input wells while typing

**Problem:** The edge of the well being edited is dimmer than the idle edge, so the active field differs only by hue, not brightness, and is harder to see than the others.

**Sources:** LOC-354__accessibility-findings.md B-A3 (and C6, K3); LOC-361__independent-review.md 4 Spot-check 6 B-A3; LOC-362__transformation-roadmap.md P1-06 (B-A3 focus edge); LOC-403__description.md B-A3 (focus edge)

**Severity:** LOC-354 B-A3 P2 (confidence medium); LOC-361 confirmed real; roadmap none given; LOC-403 P1

**Full evidence:** SetRow.js:233 withAlpha(primary, alpha.strong), amber at 40% (theme.js:825); composited about 2.85:1 vs well fill, 2.43 vs surface (review figure), lower than the idle 3.45; bar 3:1. LOC-361 upgrades INFERRED to COMPUTED. Fix: full-strength amber edge (8.69:1 on surface), idle edge unchanged; complexity S. LOC-403 never started, cancelled 26 Nov 2026. Not shown in approved PNGs.

**State in the code:** none

## F-191 (b) Workout logger numerals and text scaling (weight, reps, Last, set number, headings, rest readout, clock)

**Problem:** The numbers a lifter reads most in the logger stop growing at 1.15 times normal size however large the phone's text setting is, so low-vision lifters get the least help where they need it most, and nothing has been checked on narrow phones.

**Same problem also stated as:** Fixed sizes fight large text: logger numbers stop growing at 1.15 times, input boxes stay 44 dp tall, and the "Community" tab label is wider than its tab cell at 1.3 text size.

**Sources:** LOC-354__accessibility-findings.md B-A6 (and D1); LOC-361__independent-review.md 4 Spot-check 8 B-A6; LOC-362__executive-assessment.md How far from world-class (Reading); LOC-362__transformation-roadmap.md P1-11 (numerals and text scale); LOC-362__technical-improvement-assessment.md T-22

**Severity:** LOC-354 B-A6 P1 for low-vision lifters, P3 for everyone else; LOC-361 holds; LOC-362 exec none given; roadmap P1-11 P1 (B-A6, B-A7); LOC-362 T-22 P1 (B-A6), P2 (A-08, B-A7)

**Full evidence:** theme.js:798-817 fontScaleCaps.numeral 1.15, consumed SetRow.js:257,263,305,368,392 and SetTable.js:132-136; footer, keypad, tab labels, chips and buttons cap at 1.3. Fails WCAG 1.4.4 (200%) if judged strictly; effect at OS scale 2.0 INFERRED, nothing run on device. Plan: raise numeral cap to about 1.5, let ROW_MIN_HEIGHT and well height track fontScale, use the existing 2-line "Last" compact form (theme.js:490-496), stacked wells above 1.3; risk that larger rows push the active row under the keyboard bar (re-check scrollRowAboveBar); validate at Android 1.3 and 2.0, iOS AX3 on 360 dp, plus a Jest render at fontScale 2. Complexity M to L. The approved PNGs are at default text size and show no logger. // [F-191] Logger numerals capped at 1.15 (theme.js:817); wells 44 dp (TextField.js:44); "Community" label 80 dp at 1.3 in a 72 dp cell (computed in the review). Roadmap P1-11, P1-20. Approved PNGs still show a six-tab bar with "Community" in it, so the label problem carries into the new design and cannot be called solved; the PNGs are single light sample screens at normal text size with no large-text views. Numerals piece LOC-399 (75e03cedd on combine branch) concerns number display; it is not shown here to lift the 1.15 cap, so treated as not covered.

**State in the code:** none (LOC-399 numerals 75e03cedd / candidate e830ac4f3 on combine branch is related but not confirmed to fix this)

## F-192 (b) Workout logger set table, tab bar and history calendar at large text

**Problem:** At large text sizes labels and values in fixed-width columns will probably be cut off: "SET" in a 24 dp column, the "Last" value, the "Community" tab label, and two-digit calendar dates.

**Sources:** LOC-354__accessibility-findings.md B-A7 (and D4, D5, D6, D7); LOC-361__independent-review.md 4 Spot-check 9 B-A7

**Severity:** LOC-354 B-A7 P2 (confidence medium-low); LOC-361 holds, now computed

**Full evidence:** SetTable.js:132,194 (SET 11 px uppercase about 24 dp at 1.0, 25.7 dp at 1.15 cap, numberOfLines={1}); "Last" cell 80 dp, longest fact about 88 dp at 1.15x (SetRow.js:92-103,305); "Community" 80 dp at 1.3x in a 72 dp tab cell (VolyumeTabBar.js:57-66,196); calendar two-digit dates about 25 dp in a 30 dp circle (WorkoutHistoryScreen.js:1195-1201,1459). Fix: "#" for SET, let Last column flex, shrink tab label on overflow. Complexity S to M. Approved PNGs show the six-tab bar at default size with "Community" fitting, but not at large text, so not (a).

**State in the code:** none

## F-193 (b) Workout logger SET header and "ALL" tick-all control

**Problem:** The "ALL" tick-all link in the set table header is only about 36 dp (its extra tap area is probably clipped by a narrow parent), below the 48 dp minimum, its meaning is unclear, and the SET header may clip in its 24 dp column.

**Sources:** LOC-354__accessibility-findings.md T9 (and 2a "ALL" row); LOC-362__transformation-roadmap.md P1-06 (B-A7, B-A8 header and ALL); LOC-403__description.md B-A7, B-A8, C-1, C-10, VC-13, B-L6

**Severity:** LOC-354 T9 none given (rolled into B-A8 P2); roadmap none given (B-A7, B-A8); LOC-403 P1

**Full evidence:** SetTable.js:55,132-153,194-204 (36 x 36 with hitSlop 6, slop probably clipped by the 36 wide column parent; INFERRED clip); Stepper.js:200-208 (hitSlop does not extend past the parent). Fix: widen the column to 44 to 48 dp, header "#" or another label proven not to clip at the 1.15 cap and the new P1-11 cap. LOC-403 never started, cancelled 26 Nov 2026. The wider text-scale truncation is F-192; header alignment is F-201.

**State in the code:** none

## F-194 (b) Workout history calendar and month navigation touch targets

**Problem:** Calendar day cells (about 34 x 47) and the previous/next month and list/calendar toggle icons (34 to 36 points) are under the 44 to 48 point size.

**Sources:** LOC-354__accessibility-findings.md T7, T8

**Severity:** none given

**Full evidence:** T7 WorkoutHistoryScreen.js:1186-1201 (circle 30 + 4 padding, no slop); T8 WorkoutHistoryScreen.js:854,866,959 (icon 20/18, hitSlop 8, effective 36/34). Not shown in approved PNGs.

**State in the code:** none

## F-195 (b) Nutrition Targets info icons and Exercise Detail "Edit target" icon touch targets

**Problem:** The info icons on Nutrition Targets (34 to 36 points) and the "Edit target" icon on Exercise Detail (30 points) are under the 44 to 48 point size.

**Sources:** LOC-354__accessibility-findings.md T10, T11

**Severity:** none given

**Full evidence:** T10 NutritionTargetsScreen.js:1332,1591 (icon 16/14, hitSlop 10); T11 ExerciseDetailScreen.js:1032 (icon 14, hitSlop 8, 30). Two screens in one source; the Nutrition half may be matched by the nutrition bucket. Not shown in approved PNGs.

**State in the code:** none

## F-196 (b) Active workout screen, "More / Less" note toggle

**Problem:** The "More / Less" note toggle is a bare text link only about 34 points tall.

**Sources:** LOC-354__accessibility-findings.md Appendix 2a "More / Less" note toggle

**Severity:** none given

**Full evidence:** ActiveWorkoutScreen.js:6567-6580; about 18 + 16 = 34 tall, below 44/48, meets the 24 minimum (line height INFERRED from the label role).

**State in the code:** none

## F-197 (b) Workout logger weight well screen-reader label

**Problem:** A screen reader never says the unit (kilograms or pounds) when reading a weight, although duration and distance are spoken in words.

**Same problem also stated as:** Whether a weight is the coach's untouched suggestion or the lifter's own entry is shown by brightness only, which fails in glare or for colour-blind lifters and is never spoken to screen-reader users; the first design draft also proposed swapping the inks, which would make a done set and a planned set look alike. A screen-reader user cannot hear the weight's unit, cannot tell the coach's pre-filled suggestion from a weight they typed (and one tap logs it), and the set tick does not announce whether it is checked.

**Sources:** LOC-354__accessibility-findings.md B-A9(a); LOC-354__accessibility-findings.md B-A11; LOC-361__independent-review.md R-09; LOC-362__comments.md L5; LOC-362__transformation-roadmap.md R-09; LOC-403__description.md B-A11, R-09, L5 (inks unchanged); LOC-354__accessibility-findings.md B-A9(b) (and K2, Appendix 4b ghost value); LOC-354__accessibility-findings.md B-A9(c) (and 4b Set check); LOC-362__transformation-roadmap.md P1-06 (B-A9 spoken state); LOC-403__description.md B-A9 (a), (b), (c)

**Severity:** P2 (P1 for a TalkBack user); LOC-354 B-A11 P2 (confidence medium); LOC-361 R-09 Medium; roadmap R-09 Medium; LOC-403 P1 (constraint); LOC-354 B-A9(b) P2 (P1 for a TalkBack user); LOC-354 B-A9(c) P2 (low per section 4 gap 3); LOC-362 P1-06 none given; LOC-403 P1

**Full evidence:** SetRow.js:187-206,374-384 (label "Set 2 weight", no unit); typing state has no unit or hint (SetRow.js:351-370). SOURCE-ONLY. Fix: "Set 2 weight, 72.5 kilograms"; complexity S; update the 52 SetRow a11y assertions. Confidence high on code, low on how it sounds (not run). Approved PNGs do not show TalkBack labels or the logger. // [F-197] SetRow.js:234-235,239,387-389; textSecondary vs textPrimary about 2.7:1 luminance ratio (6.57 vs 17.61 on surface); logged value 6.57:1 so not a contrast failure. Ruling L5: inks unchanged (entered or logged white, untouched suggestion grey, on every row including the next); add spoken "suggested" (B-A9b, P1-06) and consider italic or a tiny "suggested" caption on the next row only (complexity S); the next row keeps its amber ring distinct from the grey pending ring (L14, 2 dp line, no tint). Criterion 4 of LOC-403 pins both inks. LOC-403 never started, cancelled 26 Nov 2026. // [F-197] SetRow.js:142-147, 235, 387-389, 400-420; label plus {disabled, busy} only, no state distinguishes the ghost value. Fix: spoken "suggested" when untouched, target label "Set 2 weight, 72.5 kilograms", accessibilityState.checked on the tick, keep the hold-for-options action "More options"; 52 SetRow accessibility assertions to update; SetTable.js:55, 132-153, 194-204. Lead ruling L5 keeps inks and adds spoken "suggested". Links to audit-trail question B-L3. LOC-403 never started and was cancelled as superseded, so no fix exists. The logger is not shown in the approved PNGs, so not (a).

**State in the code:** none

## F-198 (b) Workout logger exercise name header

**Problem:** The exercise name is shrunk by fit-to-width scaling, so at 1.3x text size the user's larger setting is partly undone (to about 0.97x of base) on the most prominent logger heading.

**Sources:** LOC-354__accessibility-findings.md D3

**Severity:** none given

**Full evidence:** ExerciseSection.js:72-74,190-195 numberOfLines 1 + adjustsFontSizeToFit, floor 0.75; repo records iOS fit-scaling collapsing far below the declared floor elsewhere (SetRow.js:96-101, D220 add. 22). INFERRED, no device run.

**State in the code:** none

## F-199 (b) Workout logger "Last" cell screen-reader value

**Problem:** The "Last" cell value "72.5 x 8, from an earlier session" has the multiplication sign read as a symbol rather than "by" or "times".

**Sources:** LOC-354__accessibility-findings.md Appendix 4b "Last" cell

**Severity:** none given

**Full evidence:** SetRow.js:313-322. Spoken output not run on a device.

**State in the code:** none

## F-200 (b) Rest timer strip +15/-15 buttons

**Problem:** Long-press repeat on the rest-timer +15/-15 buttons has no accessibility action, though the single press works.

**Sources:** LOC-354__accessibility-findings.md Appendix 4b Rest +15/-15

**Severity:** none given

**Full evidence:** RestTimer.js:525-551.

**State in the code:** none

## F-201 (b) Workout logger SetTable column header alignment (device check)

**Problem:** In the render the SET / LAST / KG / REPS header labels bunch to the left instead of sitting over their columns, but the source suggests this is a rendering-tool artefact, so it needs confirming on a real phone.

**Same problem also stated as:** The "SET" label may clip at larger text on a phone, and the header looked left-bunched in renders because of the harness fault above.

**Sources:** LOC-355__competitive-benchmark.md C-1; LOC-356__visual-craft-audit.md VC-13; LOC-362__comments.md L14 to L20, corrections; LOC-362__transformation-roadmap.md P1-06 (L14, header alignment device check); LOC-354__journey-audit.md B-L6

**Severity:** LOC-355 C-1 P1 (stale evidence, confidence medium); LOC-356 VC-13 unrated pending device check; LOC-362 none given; roadmap ruled L14, device confirmation pending; P3 for app, P2 for harness

**Full evidence:** Render shows header 29 to 150 dp while KG centres at 195 and REPS at 296; SetTable.js:132-139,194-197 uses the same SET_COLUMNS widths as SetRow.js:102,547-572 (confidence source aligns: high; device matches: medium, not observed). Lead ruling 15 Nov 2026: this is a flaw in the rendering tool, not in the app, but stays a "check on a phone" item (criterion 1a). R0754 also records other rulings (next set keeps amber ring, 2 dp line, no tint; record hue candidate #E6D6AC; prompt order; Diary ring neutral; Community title at h2 on 360 dp; section 10 items not design work) which are covered in F-197, F-204, F-206. Kept (b) as a device-verification item, not dropped as (c) because it has not been confirmed on a device. // [F-201] SetTable.js:192-196 (marker 24, last 80, wells flex 1, check 36); "SET" 11 px uppercase in a 24 dp column at numeral cap 1.15 (accessibility B-A7); treeToHtml.js:184-220, 637-651. Fix: label row uses the same measured widths, "SET" becomes "#"; fix harness. Confidence high on harness cause, low on phone. The logger is not in any approved PNG.

**State in the code:** none

## F-202 (b) Workout logger completed-set state and previous-value column

**Problem:** A finished set shows only as a small 28 dp tick circle rather than a whole-row state, so completion is not visible at arm's length, and previous-session values should sit as an aligned ghost column beside the input.

**Sources:** LOC-355__competitive-benchmark.md Principle 1 and 2 (Section 5)

**Severity:** none given

**Full evidence:** Hevy "40kg x 7" per row and whole-row fill (S7); Volyume already has a LAST column (SetTable.js:133) and 28 dp tick (SetRow.js:108). Benchmark proposal, not a ruled item: row-level tint must keep 4.5:1 text contrast and keep the tick and spoken state; the next row must not be tinted (L14). Overlaps C-1 (F-201). Not shown in approved PNGs.

**State in the code:** none

## F-203 (b) Explaining the coaching rule behind a target (logger, check-in, Today)

**Problem:** The coaching engine's rule for each target is not shown at the point of use, which misses the app's main differentiator (trust and learning); but the founder ordered the logger to stay numbers-only.

**Same problem also stated as:** The reason behind a coaching target cannot be asked for anywhere a lifter can reach, because explanation is kept off the logger by founder order.

**Sources:** LOC-355__competitive-benchmark.md C-6; LOC-361__independent-review.md R-17; LOC-362__comments.md L8; LOC-362__transformation-roadmap.md R-17; LOC-362__transformation-roadmap.md P3-01

**Severity:** LOC-355 C-6 P1 strategic; LOC-361 R-17 Medium; roadmap R-17 Medium; L8 ruled P3

**Full evidence:** Founder order 2026-08-17 (ActiveWorkoutScreen.js:176-184: "the weight and reps prescription IS the intelligence; explanation is on-demand only"). Ruling L8: do not add a "why" line in the logger (that part is dropped as contradicted by the founder order); carry the explanation on demand behind an info control, in the weekly check-in output and on Today (roadmap P1-11, P1-14, P3-01). Risks: copy calm with no guilt, must not alter engine outputs, must fit at max font scale; same inputs must give the same reason text (reason-code function). Approved PNGs show no logger or check-in output, so not (a). // [F-203] Founder order 2026-08-17; ActiveWorkoutScreen.js:176-184. Proposal: on demand behind the exercise info control and in the weekly check-in, deterministic reason codes, no generated text. Neither is in the approved PNGs.

**State in the code:** none

## F-204 (b) Record colour (logger record line, workout summary, Year of lifts, theme)

**Problem:** Personal records are drawn in the warning yellow, so one colour means two things, and the first draft's replacement gold sat too close to the brand amber and the warning yellow for colour-blind lifters (in the light theme the three were effectively one colour).

**Sources:** LOC-356__visual-craft-audit.md VC-03; LOC-361__independent-review.md R-06; LOC-361__independent-review.md 2 Doubt 1 position and rest timer; LOC-362__executive-assessment.md The first design draft failed review (Colour); LOC-362__comments.md L2; LOC-362__transformation-roadmap.md P1-08 (record drawn as warning); LOC-404__description.md P1-08 / VC-03, L2

**Severity:** LOC-356 VC-03 P1 (confidence high); LOC-361 R-06 High; roadmap P1-08 P1 (VC-03, VC-02, R-05, R-06); LOC-404 P1; R0513 and R0710 none given

**Full evidence:** WorkoutSummaryScreen.js:1932 (trophy in colors.warning), :2782-2785 (PR row warningBg/warning); theme.js warning #F0E442; RecordLine.js:185-190, 10-19; 128 warning references in 29 files (LOC-361 correction). Gold #F0C75E is 6.0 deltaE00 from amber under deuteranopia in dark and 0.5 to 0.8 in light; rejected (L2). Rulings L2/L15: carry records by shape and text first; champagne candidate #E6D6AC in dark only if a theme test proves every pair among action, record and warning keeps deltaE00 of at least 15 (normal, protanopia, deuteranopia); light theme uses ink plus glyph; #E8D7A8 not used. Colour-blind palette variants (theme.js:305-340) must get the token. Approved-Progress.png draws the "Personal best / Leg press / 180 kg x 20 reps" card on a neutral grey surface with ink text and no yellow, consistent with the form-first ruling, but it shows no logger, summary or Year of lifts and is light only, so not (a). LOC-404 build 9 never started, cancelled 26 Nov 2026.

**State in the code:** none

## F-205 (b) Rest timer end-state colour and deprecated colour aliases

**Problem:** The rest timer's amber-to-yellow end state is only about 9 deltaE00 apart under deuteranopia (carried by the readout as well as colour), up to three yellows can show on the logger at once, and deprecated colour aliases (gold, silver, bronze, celebrationEmber, celebrationViolet) linger.

**Sources:** LOC-362__transformation-roadmap.md P1-08 (rest timer, deprecated aliases, textMuted); LOC-404__description.md P1-08 Risks (visual) and RestTimer

**Severity:** LOC-404 P2 (rest timer check)

**Full evidence:** RestTimer.js:102-109 (warning yellow near end); theme tables theme.js:291-340; theme.test.js new separation test. The rest timer is a P2 check, not part of the P1-08 proposal; aliases removed only when no reference remains. LOC-404 never started, cancelled 26 Nov 2026.

**State in the code:** none

## F-206 (b) Prompts and offers on Today, Diary, check-in, summary, coach decision, meal plan

**Problem:** Set-up offers, nudges and tips are drawn as heavy cards (icon, heading, paragraph, two buttons) above or beside the main content, so the app feels like it is selling to the lifter, nags, and buries the thing they came for.

**Sources:** LOC-356__visual-craft-audit.md VC-05; LOC-362__transformation-roadmap.md P1-05 (prompt cards); LOC-402__description.md P1-05 PromptRow

**Severity:** LOC-356 VC-05 P1 (confidence high); roadmap P1-05 P1 (VC-05, VC-18, C-3, B-TAB-TODAY-2, B-J2-4); LOC-402 P1

**Full evidence:** HomeScreen.js:2851-2861, CoachingSetupCard.js, HomeHowYouTrainOfferCard.js, HomeCommunityIntroCard.js; offers seen on 001-HomeScreen, 03-nutrition-diary, 043-WeeklyCheckInScreen, 08-coach-output, 004-WorkoutSummaryScreen, 04-meal-plan-weights. Plan: a PromptRow component, at most one offer per screen, always after the primary object (L17 ordering), quiet single-line row with dismiss, safety rows (Goal lock, Wellbeing check, Beat) untouched; founder rulings on injuries set-up visibility and community sharing default must be respected. Approved-Today.png shows no offer or set-up card (workout first, then plain rows), which fits the direction, but it is a sample state with no first-run, summary, check-in or diary-reminder views, so partial only. Build 7 (LOC-402) never started, cancelled 26 Nov 2026 (needed the Button change first).

**State in the code:** none

## F-207 (b) Cross-app formatting of separators, units, thousands separators and weight strings

**Problem:** Separators switch between hyphen, dot and en dash, and units and thousands separators are written several ways ("75kg x 8" beside "70 × 8", "1625" beside "1,625"), with some weight strings still built by hand, which looks careless.

**Same problem also stated as:** Weights, sets and counts are written by hand in different ways ("75kg x 8" beside "70 × 8", "1625" beside "1,625 kcal/day") and columns do not use tabular figures, so details a lifter reads daily look careless.

**Sources:** LOC-356__visual-craft-audit.md VC-06; LOC-399__comments.md Reviewer round 0, finding 2 (AC-2 not met); LOC-399__comments.md Reviewer round 1, finding 2; LOC-362__transformation-roadmap.md P1-07 (number formatting); LOC-399__description.md P1-07 / VC-06, VC-07; LOC-399__comments.md Reviewer round 0, finding 1; LOC-399__comments.md Reviewer round 0, finding 4; LOC-399__comments.md Reviewer round 1, finding 4; LOC-399__candidate-report.md What was not checked; LOC-399__candidate-report.md AC-2 logger "Last" column

**Severity:** LOC-356 VC-06 P1 (confidence high); LOC-399 round 0 finding 2 Blocking; round 1 finding 2 Blocking; LOC-399 P1; LOC-399 reviewer findings Blocking; LOC-362 P1-07 none given (VC-06, VC-07)

**Full evidence:** 12 template hyphen joins and 8 literal ' - ' vs 114 middle-dot joins; WorkoutSummaryScreen.js:1919 builds "kg x"; ActiveWorkoutScreen.js:6758 "8 reps @ 20kg" and :6785; PostCard.js:78, PostRow.js:92, HistorySheet.js:275 moved to kgByReps/kg() in a65855a9b (detectPR labels in algorithms.js:508,521,557,571 left as engine output); still open at cancellation: HistorySheet.js:140,146; ExerciseDetailScreen.js:1157,1159; BlockReflectionScreen.js:70,271; LiftProgressScreen.js:83. Hyphen part built (LOC-493, per LOC-739 findings); remaining items parked to LOC-493. Approved-Today.png shows the target style on one line, "50 min · 20 sets · 17,192 kg lifted" (dot separators, thousands separator), but only for Today's last-workout row, so partial, not (a). Snapshot and copy tests pin strings. // [F-207] 12 template-literal hyphen joins and 8 literal ' - ' against 114 middle-dot joins; 764 of 8,874 text nodes use tabular figures; WorkoutSummaryScreen.js:1919 builds "kg x"; at least 3 set formats. Reviewer open items: visual half of the lockup (unit smaller and softer, SetLockup component), break behaviour (thin spaces U+2009 each side of the multiplication sign, weight and unit glued), light-theme renders for Coach and progress screens (paper-render.test.js:939-953), the logger "Last" column omitting the unit word, and unchecked line breaking on Android, other locales and billing display strings (ProUpgradeScreen.js, SubscriptionScreen.js display strings only). Approved-Today.png ("17,192 kg lifted") and Approved-Progress.png ("180 kg × 20 reps") show the target look on two roots only; the logger, summary and history are not shown, so not (a). Built, last candidate 96a9507d3 rejected (changes requested), work continued as LOC-493.

**State in the code:** combine-branch 75e03cedd (numerals, built, unmerged); LOC-399 candidate e830ac4f3 (changes requested then continued); combine branch LOC-407 75e03cedd (numerals, built but unmerged); candidates e830ac4f3 (LOC-399), 96a9507d3 (rejected)

## F-208 (b) Section labels (SectionLabel, workout summary, Challenge)

**Problem:** Section labels are uppercase overlines in most places but Title-case headings elsewhere, and overlines appear both inside and outside cards.

**Sources:** LOC-356__visual-craft-audit.md VC-11

**Severity:** P3 (confidence high)

**Full evidence:** SectionLabel.js:42; "This week's volume" Title-case heading in 004-WorkoutSummaryScreen; "YOUR POINTS", "CHALLENGE" inside cards on 10-gym-challenge. Proposal: overline outside cards only, title inside. Approved PNGs use Title-case headings ("Your week", "Coaching") with no overlines on the six sampled screens, but summary and challenge are not shown.

**State in the code:** none

## F-209 (b) Workout logger set markers (warm-up "W" circle)

**Problem:** The warm-up marker "W" sits in a grey circle inside the table while set numbers 1, 2, 3 do not, so the marker styling is inconsistent.

**Sources:** LOC-356__visual-craft-audit.md 4 Workout logger, number circle inconsistency

**Severity:** P3

**Full evidence:** 003-ActiveWorkoutScreen render. Not shown in approved PNGs.

**State in the code:** none

## F-210 (b) Weekly check-in summary rows

**Problem:** Summary values start at three different x positions, ticks trail the text, and the date range is amber although it is not interactive.

**Sources:** LOC-356__visual-craft-audit.md 4 Weekly check-in summary rows and amber date

**Severity:** P2

**Full evidence:** 043-WeeklyCheckInScreen. No source line numbers given. Check-in is not shown in approved PNGs (Coach PNG shows only the "Weekly check-in / Due in 5 days" entry row). May be matched by the check-in bucket.

**State in the code:** none

## F-211 (b) Workout summary prompt cards (share prompt, "Mark the moment")

**Problem:** The share prompt has its decline in an amber tint and its accept in grey, and "Mark the moment" has three pill tiers of different styles.

**Sources:** LOC-356__visual-craft-audit.md VC-18

**Severity:** P1 (confidence high)

**Full evidence:** 004-WorkoutSummaryScreen. Fix per VC-05 and VC-01 (one primary, consistent button order), complexity M; ties to F-206 and F-223. Summary is not shown in approved PNGs.

**State in the code:** none

## F-212 (b) Repeated text on summary and history rows and about 30 screens

**Problem:** The same thing is said twice: twelve identical "Holds your size" chips on the summary, a badge repeated in its own subtitle on all history rows (running off the card at 200% text), a "Why this status?" pill on every row, and similar repeats on about 30 screens ("This conversation has ended." twice).

**Same problem also stated as:** About 30 screens repeat the same fact twice in one view.

**Sources:** LOC-356__visual-craft-audit.md 4 Workout summary, repeated "Holds your size" chips; LOC-739__findings.md Elsewhere: saying the same thing twice (~30 screens); LOC-739__visual-sweep.md 004 WorkoutSummary-history; LOC-739__visual-sweep.md Pattern A Same fact twice in one view (~30 screens)

**Severity:** LOC-356 none given; LOC-739 findings none given; LOC-739 sweep high (listed in top 10)

**Full evidence:** 004-WorkoutSummaryScreen; sweep pattern A; "6 sets · Holds your size" under badge "Holds your size" on all 12 rows; at 200% "Holds your s" runs off the card and "Front / delts" wraps. Plan: piece 3 adds a render-text guard for repeated words (/\b(\w+)\s+\1\b/i); piece 4 fixes the ten worst screens; show the chip only when it differs. Not shown in approved PNGs. // [F-212] Pattern grouping list; aggregates several per-screen rows (for example Consistency, Recovery, VolumeHeatmap, PeopleList). The approved roots show each fact once but are six samples.

**State in the code:** none

## F-213 (b) Information hierarchy on Today, logger, summary, Nutrition, Coach home, check-in, meal plan

**Problem:** On key screens the eye lands on the wrong thing first (banner, toolbar, yellow milestone card, promo, equal rows, scan offer, five blocks of prose) instead of the main object.

**Sources:** LOC-356__visual-craft-audit.md 6 Information hierarchy table

**Severity:** none given

**Full evidence:** Table promotes Start and the evidence panel on Today, Finish on the logger, "6,120 kg" and PR on the summary, next-meal add row, decision card and check-in on Coach, questions and submit on check-in, meals and "Add this day" on meal plan; removes duplicate Community pill, twelve "Holds your size" chips, per-meal pills, orphan Community card, duplicate "Quick check-in" title, four of five "not enough history" sentences. Approved-Today.png leads with Start workout and Approved-Coach/Nutrition PNGs lead with one solid ink action, which covers Today, Coach home and the Nutrition top, but logger, summary, check-in and meal plan are not shown, so partial only.

**State in the code:** none

## F-214 (b) Logger record line and its "Film it" video offer (constraint)

**Problem:** The first draft's record-line redesign printed a predicted record number, removed the founder-ordered "Film it" video offer and dropped the rule that hides it in calm mode or with an open safety flag.

**Sources:** LOC-361__independent-review.md R-01; LOC-362__comments.md L1; LOC-362__transformation-roadmap.md R-01

**Severity:** LOC-361 R-01 High; roadmap R-01 High

**Full evidence:** Ruling L1: the gold numbered prediction and fork L-3 are withdrawn; the record line stays as today (quiet "Film it" video offer, no number, hidden when clipsSuppressed). Carried as a build constraint on P1-11 (criterion 1), not a new feature: keep the D229 offer and its fail-closed gate. clips/rules.js:123-124; ActiveWorkoutScreen.js:6142-6144 (nextSetWouldBePR && clipsSuppressed === false && !isFull), :369, :6139-6141; RecordLine.js:185-190. A numbered prediction would need the founder as a new feature with fail-closed gating. The draft itself is gone, so no live defect; marked (b) because the constraint must survive the rebuild.

**State in the code:** none

## F-215 (b) Theme textMuted contrast (constraint)

**Problem:** The first draft proposed a darker muted text colour (#8C8C88) that would fall below readable contrast on mid-grey surfaces, and the rule limiting where it appears cannot be enforced across 1,318 uses.

**Sources:** LOC-361__independent-review.md R-07

**Severity:** High

**Full evidence:** Proposed #8C8C88 is 4.26:1 on surface2 and 3.70 on surface3; current #9C9C9C has 4.55 minimum. TextField.js:51-54, 117; SetRow.js:238, 232. Ruling: keep #9C9C9C and build the third tier with size and role; if changed anyway, only behind a guard test proving no textMuted sits on surface2 or surface3 (roadmap P1-08 states textMuted stays #9C9C9C). Carried as a "do not change" constraint; no live defect.

**State in the code:** none

## F-216 (b) Chips, prompt-row dismiss, Today options, record row touch targets (constraint)

**Problem:** The first draft's 36 dp chips and 44 dp dismiss targets are smaller than the app's 48 dp minimum and would undo an accessibility guard.

**Same problem also stated as:** The app promises every tap target is at least 48 dp, but the text input box, header actions and several other controls are built at 44 dp (and the design draft proposed 36 dp chips and 44 dp dismiss buttons), so they are smaller than the app's own rule.

**Sources:** LOC-361__independent-review.md R-08; LOC-353__baseline-inventory.md 3.2 Touch targets of 44 versus the 48 floor; LOC-353__baseline-inventory.md A-08; LOC-362__transformation-roadmap.md P1-09 (A-08 HeaderAction 44 dp); LOC-362__comments.md L10, L11 (lead rulings); LOC-362__transformation-roadmap.md R-08

**Severity:** High; LOC-353 A-08 P2 (confidence high); LOC-362 P1-09 P2 (A-08); LOC-362 R-08 High; LOC-362 L10/L11 none given

**Full evidence:** Chip.js:126 minHeight 48/44; Chip.a11y.guard.test.js:38-39 (AX-05); layout.js:12-15 touchTarget.minimum 48; RecordLine.js:248 (48); the kit drew needs-you and record rows at 44 px and the Today "···" glyph at 20 px with no target. Required: 48 dp targets everywhere (visual may be smaller if hit area is stated); do not touch the chip guard. Approved-Today.png shows a "..." overflow on the hero card, but its hit area cannot be seen, so not (a). // [F-216] WELL_HEIGHT 44 in TextField.js:44, CommentRow.js:37, CommunityHubScreen.js:121, HeaderAction.js:26 (MIN_HEIGHT 44); minWidth/minHeight 44 in RestTimer.js:595, WorkoutSummaryScreen.js:2885, ManualBuilderScreen.js:1771, SettingsProfileScreen.js:396, ProgressPhotoViewer.js:820; touchTarget.minimum = 48 in layout.js is used 211 times. Proposed fix: bind to touchTarget.minimum, let fields grow, add a guard against any WELL_HEIGHT below the minimum; risk is dense-form layout and Larger text. Lead rulings L10/L11: 48 dp everywhere, dismisses and header glyphs included, chip guard (Chip.js:126) untouched, footer verbs at least 8 dp apart with a 360 dp wrap specified. Not (a): the approved PNGs are light sample screens with no text fields, logger or dismiss buttons, and show no header buttons at all, so no 48 dp evidence can be read from them. Header glyph portion is partly moot because the PNGs show no header actions on tab roots, but wells, rows and dismisses remain. Nothing landed on main.

**State in the code:** none (LOC-400 six small faults 7df1225b0 on combine branch is not stated to touch these; unconfirmed)

## F-217 (b) Record wording and tab-title sizes (constraint)

**Problem:** The concepts wrote "new best" in two phrasings and dropped which record it is (heaviest weight, estimated max, most reps), and copy and snapshot tests pin the typed wording.

**Sources:** LOC-361__independent-review.md R-23; LOC-399__description.md P1-07 Risks and acceptance criteria 4 and 5

**Severity:** LOC-361 R-23 Low; LOC-399 none given

**Full evidence:** RecordLine.js:79-101 ("New heaviest weight", "New estimated max", "Most reps at"); tests RecordLine.test.js, RecordLine.prMoment.test.js, workoutRecordLine.test.js. Required: keep the typed wording, do not normalise to "new best"; tab-root titles stay h1 32 except Community at 360 dp (L20, step-down is P1-09); titles already passed on baseline so nothing to fix there. Carried as a constraint.

**State in the code:** none

## F-218 (b) Today, logger, Coach under calm mode, positive SCOFF or open safety flag

**Problem:** None of the audits or the design direction draw the suppressed states (calm mode, positive SCOFF, open flag), where a careless redraw does the most harm.

**Sources:** LOC-361__independent-review.md 7.2 Suppressed states not designed

**Severity:** none given

**Full evidence:** Relates to R-01, R-02, R-03 (record offer gate, PR rows calmSuppressed). Approved PNGs show none of calm mode or ED-safety states, so not (a). Carry as a design requirement.

**State in the code:** none

## F-219 (b) Weekly check-in training summary line

**Problem:** The line reads "Training: a lighter week than planned or last week" because the code does not record which comparison was made, and it is cut off on narrow phones and unreadable at large text.

**Sources:** LOC-739__findings.md Check-in table row 3 training summary line

**Severity:** none given

**Full evidence:** PERF_VERDICT_TEXT checkinDerive.js:150-155; row numberOfLines={1}; group 1 set it to numSm numeral style (:2523). Large text: "Trainir a lighter wee...". Not fixed and not in any audit finding. Plan: plain sentence with real numbers ("3 of 4 sessions done"). May be matched by the check-in bucket.

**State in the code:** none

## F-220 (b) Weekly check-in weight summary line

**Problem:** The "4 days logged - trend 204 lbs" line is built by hand, counts the last 7 days rather than the Mon-Sun week shown above it, and the trend differs from the one on the coaching result.

**Same problem also stated as:** The weight count covers the last 7 days while the diary count covers Monday to Sunday, yet both say "of 7" and the diary hint says "last 7 days", so the two numbers are not comparable.

**Sources:** LOC-739__findings.md Check-in table row 4 "4 days logged - trend 204 lbs"; LOC-739__findings.md Coaching logic 4 "Counts over different windows"

**Severity:** medium

**Full evidence:** WeeklyCheckInScreen.js:509-524 (last 7 d), weeklyCoach.js:84-88 trend. Partly fixed: the hyphen becomes a dot (VC-06, LOC-493); nothing else changes, so the window and trend mismatch remain. // [F-220] WeeklyCheckInScreen.js:509-524, :560-565, :1664. Not fixed. Plan: counts say which days they cover; one shared weight count/trend helper. Approved-Progress.png wording "5 of 7 weigh-ins logged in the last 2 weeks" suggests windows are stated there, but the check-in form is not shown.

**State in the code:** combine-branch 75e03cedd (hyphen part only, built, unmerged)

## F-221 (b) Label/value rows on coaching decision, Lifts and the ten worst screens

**Problem:** Label/value rows cut off words, much worse at large text ("Coachin…", "45-Degree Hip…"), and ten screens carry the worst repeated-text, cut-off and layout faults.

**Same problem also stated as:** About 12 summary rows truncate and show lowercase fragments, far worse at 200% text. Repeated and cut-off text on ten screens, and the other two hand-built scale pickers, need fixing.

**Sources:** LOC-739__findings.md Elsewhere: cut-off text in label/value rows (~12); LOC-739__findings.md Ten worst screens; LOC-739__visual-sweep.md Pattern B label/value summary rows truncate; LOC-739__plan.md Piece 4 ten worst screens

**Severity:** none given

**Full evidence:** Sweep pattern B; top 10: 078 workout settings, 044 coaching decision, 022 training blocks, 004 workout summary (history), 084 coaching settings, 050 what changed, 035 nutrition targets, 039 lifts, 104 setup complete, 023 volume heatmap. Plan: piece 3 guard for cut-off values; piece 4 fixes coaching decision and lifts and the rest of the ten. // [F-221] Pattern B; large-text view is not in the approved PNGs. // [F-221] Plan item 4; proposed, starts after pieces 1 and 3; marked superseded by LOC-742, so the fixes are carried into the new design's fix list rather than built as a separate piece.

**State in the code:** none

## F-222 (b) Scale and choice pickers (check-in ChipRow, WorkoutSummary RatingRow, SessionIntentSheet, training-days inputs)

**Problem:** Scale pickers are hand-built three times with uneven wrapping on about 16 screens, so the same setting looks and behaves differently in different places.

**Same problem also stated as:** About 16 screens have label-plus-number chips with ragged wraps, clipping and no text scaling, and three components exist for one input.

**Sources:** LOC-739__findings.md Elsewhere: scale and choice buttons built three ways; LOC-739__visual-sweep.md Pattern D chip and segment rows

**Severity:** none given

**Full evidence:** Check-in ChipRow (:120), WorkoutSummaryScreen RatingRow (136-170), SessionIntentSheet (46-66). Plan: one shared ScalePicker; the other two hand-built pickers move onto it in piece 4. Pairs naturally with the inline rating in F-063. // [F-222] Chips and segmented text stay about 1x at 200% text while body text doubles.

**State in the code:** none

## F-223 (b) Workout summary copy and consistency

**Problem:** The summary says the milestone twice, consent and button wording is inconsistent (button order flips, a third "Do not ask again" chip), copy is lowercase, robotic or uncontracted, and the same sets/badge text repeats across rows.

**Sources:** LOC-739__visual-sweep.md 004 WorkoutSummary

**Severity:** none given

**Full evidence:** "Fifty sessions" card AND "Mark the moment: You have just hit a milestone"; "Top of 4 sessions logged for this routine" jargon; "Working sets" tile wraps with a floating info icon; consent "Show people who follow you which days you trained? Never your weight, food or photos." is a fragment; "Not now / Show them" vs "Add a photo / Not now"; "Week 2 of 6 · Build · recovery week in 4 weeks" lowercase; "Next up: Upper A."; "You have just", "The scale cannot tell"; "9 sets so far this week" x12; "Holds size, some growth" vs "Holds your size"; "Workout feedback optional" lowercase tag. Summary 13 to 16 px change not built; LOC-739 piece 4 targets the summary. Not shown in approved PNGs.

**State in the code:** none

## F-224 (b) Past sessions navigation (Train, Exercise Detail, Coach, deep links)

**Problem:** Workout history is reachable from only one button (Train "All sessions") and Train shows only three recent sessions; Exercise Detail history cards cannot open their session, Coach Consistency looks like a history door but is not, and no deep link or notification opens a session.

**Same problem also stated as:** A past session cannot be deep-linked or reached from a notification, and Coach Consistency is not a door to sessions even though Full history left Coach for Train.

**Sources:** LOC-354__journey-audit.md J6.1 WorkoutHistory single door and Exercise Detail history; LOC-354__journey-audit.md B-J6-12; LOC-354__journey-audit.md J6.1 Doors into past sessions (deep links)

**Severity:** LOC-354 J6.1 none given; B-J6-12 P2 (confidence medium)

**Full evidence:** PlansScreen.js:1932-1973, 1938-1945; useProgressData.js:446-452; RootNavigator.js:493, 616, 704; ExerciseDetailScreen.js:1161-1197 (Card without onPress at :1175); ConsistencyScreen.js:262; CoachProgress.js:399-403. Fix: Exercise Detail history cards open the session summary; a "Sessions" row under Coach > Looking back (a second door conflicts with the one-door rule, SPEC.md rule 3). Approved-Train.png shows a "Workouts / View full plan >" card and a completed-session row, and Approved-Today.png a "Last workout" row with chevron, but not the history screen or Exercise Detail, so partial only. // [F-224] SOURCE-ONLY/OBSERVED grep. RootNavigator.js:1001-1102; notificationRoute.js; ConsistencyScreen.js:262; CoachProgress.js:399-403, 408. Approved-Today.png shows "Last workout" as a tappable row, which is a door in-app, but deep link and notification routes are not shown.

**State in the code:** none

## F-225 (b) Workout history screen, finding an older session

**Problem:** History is a flat list with no section headers, so reaching an older session needs a long scroll or a date guess; the calendar day tap only filters, untrained days do nothing and say nothing, and no per-day count is shown.

**Same problem also stated as:** Reaching a past session takes several taps and scrolls (3 taps and 3 to 5 scrolls for a 3-week-old session) and the first tap with the keyboard up may only dismiss the keyboard.

**Sources:** LOC-354__journey-audit.md J6.2 WorkoutHistoryScreen; LOC-354__journey-audit.md B-J6-7; LOC-354__journey-audit.md J6.5 step table (a), (b) taps

**Severity:** J6.2 none given; B-J6-7 P2 (confidence medium)

**Full evidence:** SOURCE-ONLY. WorkoutHistoryScreen.js:189-193, 223-231, 912-915, 617-653, 985-1006, 543-545. Fix: a single-session day opens the summary, a count for multi-session days, a "No session" message, section headers. Sort and filter by routine, date range, exercise or PR is not offered; the other J6.2 items are carried in F-231, F-232 and F-235. // [F-225] HomeScreen.js:2926-2927; PlansScreen.js:1546, 1626, 1638; WorkoutHistoryScreen.js:952-1116 (FlashList without keyboardShouldPersistTaps, INFERRED). Partial cover only: Approved-Today.png shows a "Last workout . Yesterday / Back Width A / 50 min . 20 sets . 17,192 kg lifted >" row with a chevron, which fixes the "Today shows no last session" part for the latest session, but the PNG shows nothing about older sessions, history or the keyboard case.

**State in the code:** none

## F-226 (b) Workout summary of a past session (read-only), PR and 4-week comparison

**Problem:** A past session's summary never shows whether it was a record or how it compared with the 4-week average, although the app computes both and uses them only for the share image, and it hides notes, ratings and the video row.

**Sources:** LOC-354__journey-audit.md J6.3 WorkoutSummaryScreen read-only; LOC-354__journey-audit.md B-J6-1; LOC-362__transformation-roadmap.md P1-17 (history); LOC-362__transformation-roadmap.md P1-17 (acceptance, record flags)

**Severity:** LOC-354 B-J6-1 P1 (confidence high); J6.3 none given; roadmap P1-17 P1 (B-J6-1, B-J6-3, B-J6-4)

**Full evidence:** WorkoutSummaryScreen.js:184, 346, 1677, 1929-1946, 1257-1262, historyPRs 1061-1083, shareComparison 707-719; the comment at :339 says "the history summary itself shows neither"; the PR row never renders for past sessions. Fix: render the PR row and a "vs your 4-week average" line, suppressed under calm mode or the ED flag (calmSuppressed). Acceptance: history must flag records with the same detection as the logger so a past session cannot disagree with what was shown live. Header and notes are F-227. Not shown in approved PNGs.

**State in the code:** none

## F-227 (b) Workout summary (read-only) header and session notes

**Problem:** Reopening an old session headlines it "Workout complete" with a success tick as for a fresh finish and omits the session notes that the History row shows.

**Sources:** LOC-354__journey-audit.md B-J6-10

**Severity:** P2 (confidence high on omission, medium on tone)

**Full evidence:** WorkoutSummaryScreen.js:1613-1618, 760; WorkoutHistoryScreen.js:707-713. Fix: title with session name and date, drop the tick, show notes.

**State in the code:** none

## F-228 (b) Workout history and summary, correcting a finished session

**Problem:** A finished session cannot be corrected (no edit of weight, reps, type, date, no add or remove set, no note), only deleted whole with no undo, so a typo permanently writes false records and volume.

**Same problem also stated as:** Deleting a whole past session has no undo, and session notes cannot be added or changed after finishing. A finished session cannot be edited, so a mis-keyed 100 kg for 80 kg can only be fixed by deleting the whole session and re-entering it, or by leaving the wrong number in place.

**Sources:** LOC-354__journey-audit.md B-J6-2; LOC-362__transformation-roadmap.md P2-14; LOC-354__journey-audit.md J6.4 Delete whole session / notes after finish; LOC-354__journey-audit.md J6.4 What a user can do with a past session (editing)

**Severity:** LOC-354 B-J6-2 P1 (confidence high on path, medium on effort); roadmap P2-14 none given (B-J6-2 P1 in LOC-354; B-J6-5 to B-J6-11, B-J6-13)

**Full evidence:** WorkoutSummaryScreen.js:2299-2305, 2365; WorkoutHistoryScreen.js:794-812, 435-482; ActiveWorkoutScreen.js:4054, 3993. Fix: "Edit" reusing the logger set editor with PR and volume recompute and a session note; 5-second Undo toast for delete. Effort L (changes saved data, record detection and sync; 6,000-line screen). Roadmap moved this from P1-17 to P2-14; P2-14 also bundles the other history items (F-225, F-229 to F-235) and two differing Repeat paths. Not shown in approved PNGs. // [F-228] WorkoutHistoryScreen.js:435-482, 448-455, 462-465; WorkoutSummaryScreen.js:2365, 2299-2305. Not in the approved PNGs (no history or summary view). Related build commit ef56c6e17 only concerns clear-history deleting videos, not this. // [F-228] SOURCE-ONLY. updateWorkoutSet/createWorkoutSet/deleteWorkoutSet are called only from ActiveWorkoutScreen.js:4054, sync.js, database.js, exercise/lookup.js, useAppStore.js; database.js:4291-4302. Import repair NOT DETERMINED. Approved-Today.png "Last workout" card opens a session but no edit view is shown.

**State in the code:** none

## F-229 (b) Workout history expanded row set line

**Problem:** The history line joins unique weights with "/" and lists reps separately, so a top set plus back-offs reads "3 x 100kg/80kg x 5, 8, 8" and the reader cannot tell which reps went with which weight.

**Sources:** LOC-354__journey-audit.md B-J6-3

**Severity:** P1 (confidence high)

**Full evidence:** SOURCE-ONLY. WorkoutHistoryScreen.js:134-144; WorkoutSummaryScreen.js:1905-1909 (shows it differently). Fix: one chip per set or group equal consecutive weights.

**State in the code:** none

## F-230 (b) "What did I lift last time" (History search, Lift Progress, Exercise Detail)

**Problem:** The most common history question takes 4 to 5 taps, typing and a hunt, because History is session-first, Lift Progress shows weight but no reps, and Exercise Detail's set list sits below the chart.

**Sources:** LOC-354__journey-audit.md B-J6-4

**Severity:** P1 (confidence medium)

**Full evidence:** SOURCE-ONLY. LiftProgressScreen.js:619-628; ExerciseDetailScreen.js:1164; WorkoutHistoryScreen.js:676-695. Fix: last-session set line on Lift Progress cards, move Exercise Detail History above the chart, scroll the expanded card to the matching row; roadmap acceptance is 2 taps or fewer from Exercise Detail. Approved-Progress.png offers "Strength / View exercises >" and a "Personal best" card, but no last-session line is shown, so not (a).

**State in the code:** none

## F-231 (b) Workout history rows (title, tonnage, notes, separators, orphan chips, buttons)

**Problem:** History rows omit the session title although it is searched (searching "Push" returns cards that do not say Push), Train and History show the same object in two designs, tonnage, PR and notes only show after expanding, the separator is a dash not a dot, filter chips leave an orphan, cards touch, "View summary" looks disabled and three buttons including delete appear on all 50 cards.

**Sources:** LOC-354__journey-audit.md B-J6-5; LOC-739__visual-sweep.md 005 WorkoutHistory

**Severity:** LOC-354 B-J6-5 P2 (confidence high); LOC-739 none given

**Full evidence:** WorkoutHistoryScreen.js:617-653, 535-539, 189-193, 537; RecentSessionCard.js:39-63; sweep: "54 min – 12 sets" vs "·" elsewhere, "Full body" orphan on a second line, date plus exercise list only. Fix: show routine title, quiet tonnage, note icon, one shared row component. Approved-Today.png and Approved-Train.png show the target row style for the latest session ("50 min · 20 sets · 17,192 kg lifted", routine name as title), but the History screen is not shown.

**State in the code:** none

## F-232 (b) Workout history search

**Problem:** Search covers only the loaded 50 sessions but the empty state says "No matches" without saying so, giving a false "not found"; there is also no sort or routine/date filter and the search scrolls away with the list header.

**Sources:** LOC-354__journey-audit.md B-J6-6

**Severity:** P2 (confidence medium; footer behaviour INFERRED)

**Full evidence:** WorkoutHistoryScreen.js:189-193, 533-540, 821-842 (832-834), 1041-1055, 952-1037, 1065. Fix: SQL search or auto-page, or "Searching the latest 50 of N. Search all".

**State in the code:** none

## F-233 (b) Workout summary set chips and set formatting

**Problem:** Summary chips mis-print non-weight sets (a 45-second plank may print "BW x 45"), hide set types, drop warm-ups, and three screens describe the same set three different ways.

**Sources:** LOC-354__journey-audit.md B-J6-8

**Severity:** P2 (confidence medium; outcome INFERRED)

**Full evidence:** WorkoutSummaryScreen.js:1897-1909; ActiveWorkoutScreen.js:5819; ExerciseDetailScreen.js:1181-1186; WorkoutHistoryScreen.js:127-133 (formatLoggedSet). Fix: one shared formatter, label set types, collapse warm-ups.

**State in the code:** none

## F-234 (b) Workout history and summary, failure states

**Problem:** If loading a session's sets fails, skeleton rows stay forever or the exercise card never appears with no message or retry, and a zero-set session shows nothing and no explanation.

**Sources:** LOC-354__journey-audit.md B-J6-11

**Severity:** P2 (confidence medium; partly INFERRED)

**Full evidence:** WorkoutHistoryScreen.js:514-516, 696-705; WorkoutSummaryScreen.js:1084, 1893. Fix: calm "Could not load this session's sets. Try again" with retry and a "No sets logged" line. Approved PNGs show no error or empty states of this kind.

**State in the code:** none

## F-235 (b) Workout history empty state

**Problem:** The empty History says "Your workouts will appear here" with no button, whereas Exercise Detail's empty state offers "Start workout".

**Sources:** LOC-354__journey-audit.md B-J6-13

**Severity:** P3 (confidence high)

**Full evidence:** WorkoutHistoryScreen.js:1107-1112; ExerciseDetailScreen.js:1199-1210.

**State in the code:** none

## F-236 (b) Exercise Detail screen layout (strength chart placement)

**Problem:** The lift's own numbers are buried: a metadata card (muscle tags, quality, fatigue, rep range) leads, the chart is fourth, and "Estimated max" appears twice with different framings.

**Sources:** LOC-354__journey-audit.md B-J7-1

**Severity:** P1 (confidence high)

**Full evidence:** ExerciseDetailScreen.js:826-1157, estimated max at :900 and :948. Fix: lead with PR hero, takeaway and chart; collapse metadata into "About this exercise"; drop the duplicate line. Exercise Detail is not shown in approved PNGs.

**State in the code:** none

## F-237 (b) Personal records (missing all-time list)

**Problem:** There is no all-time list of personal records; records are scattered across per-exercise screens, a "Best" tag, recap decks and celebrations.

**Sources:** LOC-354__journey-audit.md B-J7-4; LOC-362__transformation-roadmap.md P1-13 (records list)

**Severity:** LOC-354 B-J7-4 P1 (confidence high); roadmap P1-13 P1 (related B-J7-5, B-J7-6, B-J7-10 P2)

**Full evidence:** ExerciseDetailScreen.js:931-996; LiftProgressScreen.js:498-509; YearOfLiftsScreen.js:177, 279, 370; data already in liftProgress.js. Fix: a new Records screen or "Records" section over existing PR detection sorted by recency; a record must be identifiable without colour. Approved-Progress.png shows a single "Personal best / Leg press / 180 kg x 20 reps >" card with a chevron, which may be the entry point, but one record is not an all-time list and the destination is not drawn, so partial only.

**State in the code:** none

## F-238 (b) Coach Training verdict row versus the Lifts list

**Problem:** The Training row says "Strength up on 5 of 7 exercises" over 30 days, but the Lifts list it opens sorts by recency and shows percentage since first log, with no bridge between the two windows.

**Sources:** LOC-354__journey-audit.md B-J7-5

**Severity:** P2 (confidence medium)

**Full evidence:** pillars.js:231-236; LiftProgressScreen.js:647-657. Fix: mark which exercises count in the verdict or show the 30-day change per row. Approved-Progress.png shows "9 of 18 Exercises getting stronger / Last 30 days · exercises logged more than once" above "View exercises >", which names the window and the counting rule, but the Lifts list it opens is not shown, so partial only.

**State in the code:** none

## F-239 (b) Lift Progress (Lifts) screen controls before the first lift

**Problem:** Five controls and three cards (hero chart, search, standing card, All/Best chips, four metric chips) sit before the first lift row, pushing it several screens down at large text.

**Sources:** LOC-354__journey-audit.md B-J7-6

**Severity:** P2 (confidence medium; heights INFERRED)

**Full evidence:** LiftProgressScreen.js:395-545. Fix: sticky filter row; move the standing card below the list or behind a disclosure.

**State in the code:** none

## F-240 (b) Coach Progress rows for Recaps and Year of lifts

**Problem:** Recaps shows only a toast refusal until 10 sessions and Year of lifts is invisible for the first year, so both read as dead taps or do not exist for the user.

**Sources:** LOC-354__journey-audit.md B-J7-8

**Severity:** P3 (confidence high)

**Full evidence:** CoachProgress.js:63 (RECAP_GATE 10), 247, 301, 426-438. Fix: a locked row with "N sessions to go" and an "Opens on <date>" sub line.

**State in the code:** none

## F-241 (b) Plateau banner on Exercise Detail

**Problem:** The title "Progress has stalled" is a verdict word triggered by only 3 eligible sessions and could just be a deload or illness, though the body copy is calm.

**Sources:** LOC-354__journey-audit.md B-J7-9

**Severity:** P3 (confidence medium)

**Full evidence:** ExerciseDetailScreen.js:1073; algorithms.js:1680-1689. Fix: title "No new best in about N weeks".

**State in the code:** none

## F-242 (b) Exercise detail copy and formatting

**Problem:** Estimated max is rounded two ways, date formats are mixed, tags are enum-like, scores are raw ("3/5 Quality"), the range chip "Y" is inconsistent, and several sentences are awkward.

**Sources:** LOC-739__visual-sweep.md 019 ExerciseDetail

**Severity:** none given

**Full evidence:** "Estimated max: ~101 kg" vs PR card "100.5 kg Est. max"; "Achieved Sep 14 2026" vs "Sep 14" vs "14 Sep"; tags Flat, Compound, Intermediate; "1M 3M 6M Y"; "All 3 months: best 82.5 kg, up 17.5 kg."; "Best-set lifted" orphan; "Strength trend" sentence case vs "PERSONAL RECORDS"/"HISTORY (LAST 8 SESSIONS)" caps.

**State in the code:** none

## F-243 (b) Lifts (Lift Progress) screen text

**Problem:** Exercise titles truncate beside a meaningless "Best" badge on every card, level copy is robotic, estimated max repeats, wraps leave orphans, multiplier styles are mixed, and the chart area is empty.

**Sources:** LOC-739__visual-sweep.md 039 LiftProgress (Lifts)

**Severity:** high (top 10)

**Full evidence:** "45-Degree Hip...", "Conventional..."; "Best" on every card; "Novice / overall across 5 main lifts / 2.1 kg from Intermediate on Barbell Overhead Press"; "1.95x your body weight · 24.4 kg to / Advanced" vs "72% of your body weight"; "Last time: 25 kg · Est. max 33.3 kg" then "33.3 kg Est. max +32%"; at 200%: "Recent bests" spills outside its pill, "Est. / max" wraps. The empty chart may be a web artefact.

**State in the code:** none

## F-244 (b) Year of lifts story screen

**Problem:** The story card fills half the screen with the rest empty, a date line wraps to an orphan, the tab bar shows under a full-screen story, and month names differ from elsewhere.

**Sources:** LOC-739__visual-sweep.md 042 YearOfLifts

**Severity:** minor

**Full evidence:** "2026"/"October 2026" orphan; full month names vs "Sep". Year of lifts is not shown in approved PNGs.

**State in the code:** none

## F-245 (b) Block summary (BlockReflection)

**Problem:** The narrative card restates the stat tiles above, unit formats differ, an article is missing, sub-labels repeat, and two large buttons compete.

**Sources:** LOC-739__visual-sweep.md 048 BlockReflection (Block summary)

**Severity:** none given

**Full evidence:** "5 sessions, 72 sets, 23,251 kg, 55 minutes" repeated; "55m" vs "55 min"/"58 min"; "across 6-week block"; "Est. max ⓘ" x5; "Choose your next block" + "Done". Approved-Train.png has a "Training blocks / Previous blocks and long-term progress" row, but the summary is not shown.

**State in the code:** none

## F-246 (b) Today and other screens, main button versus secondary actions

**Problem:** Secondary actions such as "Not now" compete with "Start", and Today builds its own local button blocks (primaryBtn, startBtnSplit, workoutOptionsBtn) outside the shared Button, so the main action does not stand out consistently.

**Same problem also stated as:** The third-level button is tinted, the pill button levels are inconsistent, and Today draws its own button styles instead of using the shared button.

**Sources:** LOC-362__transformation-roadmap.md P1-03 (Today local buttons, "Not now" competing); LOC-398__description.md VC-02, VC-18, C-3, A-06 (findings folded into P1-03)

**Severity:** P1 (VC-01, A-06); LOC-398 P1 band

**Full evidence:** HomeScreen.js local button blocks; success tick pinned on primary (Button.js:30-31); onPrimary on primaryFill 7.34:1. Affects Today, Train, Edit workout, Summary, Meal plan, Check-in, Goal set-up, Onboarding, Body metrics. Approved-Today.png: "Start workout" is a solid ink button with an amber play icon, with a quiet "..." menu and no competing "Not now", so the Today hero is covered; but only Today (plus Train, Nutrition, Coach and Community per APPROVED_SCREENS) are shown and Edit workout, Summary, Meal plan, Check-in, Goal set-up, Onboarding and Body metrics are not, so partial, not (a). Solid main button (piece 3, LOC-398/427) is built on the unmerged combine branch. // [F-246] HomeScreen.js local primaryBtn, startBtnSplit, workoutOptionsBtn; HomeScreen.js:3206-3216 per reviewer. Candidate f8361eb3 made tertiary text-only, removed emphatic and outline; Home local blocks were read (primaryBtn and startBtnSplit hold layout only, workoutOptionsBtn removed). Partial cover only by the design: Approved-Today.png shows "Start workout" as a solid ink button, and Approved-Train, Approved-Nutrition, Approved-Coach and Approved-Community show the same solid ink main button, but the PNGs cannot show the tertiary variant, pill tiers or the code structure, so not (a). Built but unmerged on the combine branch (solid main button 60e99d6a4; LOC-398 candidate 89678ce10).

**State in the code:** combine-branch 60e99d6a4 (solid main button, built, unmerged, head b85940495); LOC-398 candidate 89678ce10; 60e99d6a4 (combine branch, built but unmerged); candidate 89678ce10

## F-247 (b) Review follow-ups on the solid-button build (WorkoutSummaryScreen, CoachOutputScreen, sweep record)

**Problem:** A line has trailing whitespace, the logic that picks the "Done" button variant on the coach output screen has no test and is unconfirmed under calm mode or an open ED flag, and the sweep wrongly says Home's local blocks were "not swept".

**Sources:** LOC-398__comments.md Reviewer round 1, non-blocking items

**Severity:** Non-blocking (reviewer, to fix in the same pass)

**Full evidence:** WorkoutSummaryScreen.js:3032 `borderRadius: radius.md, ` trailing space; `heroApplyPending` in CoachOutputScreen.js:3393 needs tests for pending, applied, declined and disabled, and a check that Done is not left as the only way out that reads as the main action when the hero card is suppressed (AC-0.5). Outcome of these items is in later rounds on LOC-427 (not in this bucket), so state unconfirmed.

**State in the code:** combine-branch 60e99d6a4 (solid main button, built, unmerged); LOC-398 candidate 89678ce10

## F-248 (b) Logger footer buttons, render check of solid amber controls

**Problem:** The render check could not see the logger's bottom bar, so it is not verified that the logger footer has at most one solid amber control.

**Sources:** LOC-398__candidate-report.md AC 2 limits (logger footer and 0-solid screens)

**Severity:** none given

**Full evidence:** "The logger render has no bottom bar in its captured tree (text runs set rows then sheets, no 'Log set'/'Finish')"; solidCount.js reports 0 on Nutrition, Coach, Community and the logger. Stated as unverified; the lead's note says the logger rows and footer are owned by later work (P1-11). Needs a device or fuller render check.

**State in the code:** LOC-398 candidate 89678ce10 (combine-branch 60e99d6a4)

## F-249 (b) Numbers in columns (Diary, leaderboard, Coach "YOUR WEEK", summary tiles)

**Problem:** Columns that should line up are not drawn with even-width (tabular) figures, and there is no single numeral style with a smaller unit.

**Same problem also stated as:** Columns of numbers do not line up because equal-width (tabular) figures are not used.

**Sources:** LOC-399__description.md VC-07, A-01 (numeral and headline tier), C-9 trait 3, L7; LOC-356__visual-craft-audit.md VC-07 "Numerals that should align are not tabular"

**Severity:** P1; P2 (confidence medium)

**Full evidence:** 764 of 8,874 text nodes use tabular figures; theme.js buildTypeRoles (:640-780), type.num() at :786. Candidate added numHero 40, numLg 24, numMd 20, numBody 16, numSm 13, unit roles and a SetLockup component. Built but unmerged. Approved PNGs use large ink numerals ("1 of 4", "9 of 18") but tabular alignment in columns cannot be judged, so not (a). // [F-249] 03-nutrition-diary "9 P · 47 C · 5 F" over "15 P · 1 C · 11 F"; 10-gym-challenge scores; 08-coach-output "YOUR WEEK". Only 764 of 8,874 rendered text nodes use tabular figures; theme.js:786 exports a num() helper. Proposal: type.num role with fontVariant tabular-nums and right alignment. The numerals build piece (LOC-399/493) is built but unmerged on the combine branch (commit 75e03cedd); this bucket does not show whether it applied tabular figures to diary rows, so treat as carried over until checked. Approved-Nutrition.png shows right-aligned "0 / 228 g" values but all zeros, which cannot prove tabular figures.

**State in the code:** combine-branch 75e03cedd (numerals, built, unmerged); LOC-399 candidate e830ac4f3; 75e03cedd on unmerged branch LOC-407-volyume-build-combine-group-1-pieces-1-to-5-on-one-branch-tested-together (numerals; tabular scope unverified); LOC-399 candidate e830ac4f3

## F-250 (b) SetLockup unit size on the summary and exercise history

**Problem:** On the session summary the unit ("kg") is drawn larger than the figure (13 px against 11 px), the reverse of the design rule, and on the exercise history the unit is the same size and colour as the figure.

**Sources:** LOC-399__comments.md Reviewer round 1 on 96a9507d3355242099b5b2ac38129760012b70a7, finding 1

**Severity:** Blocking (reviewer)

**Full evidence:** SetLockup.js sets the unit to a fixed t.type.unit.fontSize (13 px); WorkoutSummaryScreen.js:1907 exerciseSetChip = type.num('caption') = fontSizeTable.xs = 11 px; ExerciseDetailScreen.js:1198 historySetText 13 px already textSecondary; the test only compared type.unit with numBody (16). Reviewer asked for the unit to scale relative to the figure's resolved size and a test across each real call-site style. Open at cancellation (LOC-399 cancelled 26 Nov, work parked to LOC-493); whether the combine-branch numerals commit includes the fix is not stated, so unverified.

**State in the code:** combine-branch 75e03cedd (numerals, built, unmerged; fix state unverified); LOC-399 candidate e830ac4f3

## F-251 (b) Workout logger test net (screen-mount and D219 tests)

**Problem:** The workout screen's tests fail unpredictably (the five D219 tests failed every run because of how the test file loads and the act cascade, not the app), so a red, noisy test suite hides real regressions in the screen about to be redesigned.

**Same problem also stated as:** The 604-test screen-mount file fails a different number of tests on identical runs because one timed-out test leaves React's act scope stuck and every later screen renders blank, so the red test suite hides real regressions.

**Sources:** LOC-397__description.md P0-2 / A-22; LOC-397__candidate-report.md The D219 failure (criterion 1); LOC-353__technical-assessment.md A-22; LOC-362__technical-improvement-assessment.md T-2; LOC-362__transformation-roadmap.md P0-2 (what and why); LOC-397__description.md P0-2 What and why; LOC-397__candidate-report.md Cause 2: the cascade; LOC-397__candidate-report.md Cause 1: the mount timeouts

**Severity:** P0 (A-22 was P1 in LOC-353, banded P0 by the lead because it gates all logger work); LOC-353 A-22 P1 (confidence medium); LOC-362 T-2 P1 (A-22), P0 by the lead; LOC-362 P0-2 P0; LOC-397 P0

**Full evidence:** At baseline npm test ran about 40 minutes and ended red: 2 suites, 79 tests (screen-mount.test.js 32, PlansScreen.d231Train.test.js 46); the logger is referenced by 82 test files, 74 of which read its source. D219 fixed in test files only (5/5 pass with an empty cache; first test 1,151 ms against 79,829 ms timeout at baseline); the seam ActiveWorkoutScreen.js:3468 deriveEntryTyped was not at fault; no app code changed. LOC-397 status blocked, checkpoint 25f591af8e, no candidate SHA at the time; mount tests exist on the unmerged combine branch. No logger in approved PNGs. // [F-251] Failures 28, 8 and 33 on identical runs; D219 "learner data path" group (5 tests) failed in all four runs; 15 s timeouts then "Can't access .root on unmounted test renderer". Root causes found by LOC-397: first-load of heavy screens counted inside the test timer (ActiveWorkoutScreen require 58.9 s, PlansScreen 81.2 s on a cold cache) and act() depth stuck at 1 after a timeout (React 19.1.0 react.development.js:781). Fix: preload module graph at module scope plus act-scope guard (src/__tests__/mountGuards.js), file split into 26 group files plus harness, no time limits raised. Built and tested but NOT on main.

**State in the code:** combine-branch 29f0dad8a / 1f2f1814a / 049b1a848 (mount tests, built, unmerged); LOC-397 25f591af8 / 4cad36a7e; combine branch LOC-407 (head b85940495) commits 29f0dad8a, 1f2f1814a, 049b1a848 (mount tests, built but unmerged); individual candidates 25f591af8 / 4cad36a7e (LOC-397)

## F-252 (b) Slow logger chain tests, two-level tap tests, MealPlan fuzz test

**Problem:** Seven tests were passing on blank screens and now that they really render each needs far more than the 15 s limit, so they would fail the gate unless given their own measured time budgets.

**Same problem also stated as:** A raised per-test time budget could hide a real hang or endless re-render loop, so each budget needs a render-count assertion, written evidence, a guard against other budgets above 15 s, and proof of stability over three runs.

**Sources:** LOC-397__candidate-report.md Open: seven tests that only did their work once the fix landed; LOC-397__comments.md Lead ruling conditions 1 to 3 (16 Nov 22:34 UTC)

**Severity:** none given

**Full evidence:** Lead ruled option A (16 Nov 22:34 UTC): own budgets (logger chunks 120 s, two-level 60 s, MealPlan fuzz 45 s), 15 s elsewhere, with three conditions; not yet applied or handed over when LOC-397 was blocked. Measured wall times: seeds 1-5 77.7 s, 6-10 51.9 s, 11-15 38.2 s, 16-20 54.2 s; two-level CoachingRemindersScreen 28.3 s and NutritionTargetsScreen 28.9 s; MealPlanScreen fuzz 25.2 s. Chunks cut to 5 seeds in July (86b1e9be1) before the D220 logger rebuild. Whether the combine branch applied the budgets is not stated. // [F-252] Conditions: (1) assert render or commit count with a stated bound (measured 1.8 renders per tap); (2) budget plus measured CPU and wall times written in the test and a source-level guard failing for any other budget above 15 s; (3) three runs of affected suites, one during another heavy Jest run. Not shown as done in the sources, so carry it.

**State in the code:** LOC-397 25f591af8 / 4cad36a7e; combine-branch 29f0dad8a / 1f2f1814a / 049b1a848 (state of budgets unverified); unknown whether conditions are met on LOC-407 mount-test commits (29f0dad8a / 1f2f1814a / 049b1a848); candidate 4cad36a7e

## F-253 (b) Test gate before any visual change to the logger

**Problem:** Three consecutive green full runs on CI's Node 22 are required before any visual change to the logger lands, but none can be recorded yet and CI on main has not run this commit.

**Same problem also stated as:** There is no trustworthy record that the full test suite is green on CI: the CI status file is months stale, recent main runs were cancelled or hit the 6-hour cap, the baseline commit has no run, and the required three consecutive green runs on Node 22 have not been recorded.

**Sources:** LOC-397__description.md P0-2 acceptance criterion 5 and 6; LOC-362__technical-improvement-assessment.md 5 Test health; LOC-362__transformation-roadmap.md P0-2 (criteria 3 and 5); LOC-397__candidate-report.md Latest CI on main

**Severity:** P0; LOC-362 P0-2 P0 (hard gate for P1-06, P1-11, P1-19, P1-26); others none given

**Full evidence:** "No visual change to the logger lands before criteria 1 to 5 hold"; outcome "from 79 failing tests to 0 across three runs". Open; builds 8 and 9 (LOC-403, LOC-404) depended on it and were cancelled 26 Nov 2026. The gate carries to any new logger redesign work. // [F-253] .ci-status/latest.md dated 2026-05-26 and unusable; npm test about 40 min, exit 1, 2 suites and 79 tests failed. Last green Main CI run 36909032052 on 2026-10-01 (15 min Jest job); runs 2026-10-22/23 cancelled after 0.5 to 5.8 h; run 39955040085 failed at 6h0m0s with log gone (HTTP 410); no Main CI run for 942a44e0d. Cause of CI runs exceeding 6 hours is unknown. Carry: read latest CI, diagnose the over-long runs, record three consecutive green runs on Node 22 before any logger visual change.

**State in the code:** none (nothing pushed to CI)

## F-254 (b) Logger smoke walk on a phone

**Problem:** If the D219 test fix had changed app code, the next founder build would need a logger smoke walk; the fix so far is test-only and the device-checklist document is still owed.

**Sources:** LOC-397__description.md P0-2 Validation (device)

**Severity:** none given

**Full evidence:** Walk: start a session, type a weight, keep a suggested set, log both, finish, confirm the summary records which entries were typed. No app code changed in the checkpoint. Carried as a checklist item for the next device build of the logger.

**State in the code:** none

## F-255 (b) Privacy, photo scan calibration telemetry

**Problem:** Every completed photo scan quietly sends an anonymous calibration record to the cloud even if the user has switched usage data sharing off or is in calm or ED-safe mode, while the Welcome screen says photos stay on the phone.

**Sources:** LOC-353__technical-assessment.md A-18; LOC-353__baseline-inventory.md Part B 2.5 "Calibration telemetry under suppression"; LOC-362__technical-improvement-assessment.md T-19; LOC-362__transformation-roadmap.md Section 10 row 2 (A-18)

**Severity:** LOC-353 A-18 P1 (PROTECTED: privacy); LOC-353 inventory P1 (A-18); LOC-362 T-19 P1 (A-18); LOC-362 Section 10 P1 (A-18)

**Full evidence:** progressScanStore.js:427-444; progressScanCalibrationTelemetry.js:167-183 submitScanCalibrationRow inserts into scan_calibration_events (banded height and weight, sex, app version, ratios, abstention reasons; no user id, no photo) with no opt-out check; analyticsOptOut read only in privacyPrefs.js; disclosed on Article9ConsentScreen.js:233-236. Server retention and RLS not inspected. LOC-362 L19 says it goes to the founder as a finding with no change proposed until asked, so the fix (gate on the usage-data preference or add a separate switch) needs a founder decision. Not visible in any approved PNG.

**State in the code:** none

## F-256 (b) Nutrition diary, calorie banking and calm mode

**Problem:** The "Higher-calorie day" banking offer checks the open eating-disorder flag but calm mode is not part of the check that decides if banking is available, so banking may be offered in calm mode.

**Sources:** LOC-353__baseline-inventory.md Part B 1.1 "Calorie banking and calm mode"

**Severity:** none given

**Full evidence:** calorieBank.js:1-30; DiaryScreen.js:570 (bankingAvailable = ... && !edFlagOpen); calm read only at :849 for the offer card. INFERRED by the source, so verify in code before changing. Protected ED-safety area. Calm and ED states are not shown in any approved PNG.

**State in the code:** none

## F-257 (b) Nutrition diary rings and numbers under calm or ED mode

**Problem:** The diary always shows calorie numbers and rings, and no suppression check was found on the rings themselves, so numbers may be exposed to someone in calm or ED-safe mode.

**Sources:** LOC-353__baseline-inventory.md Part B 1.1 "Diary shows raw calorie numbers"

**Severity:** none given

**Full evidence:** DiaryScreen.js (grep found no suppress gate on the rings; only the bank and one offer card read the flag). INFERRED, protected ED-safety area. Approved-Nutrition.png shows "3,802 kcal remaining", "0 kcal logged" and macro totals prominently with no calm or ED variant, so the new design does not answer this; the calm state still has to be designed and gated. Ring must stay colour-neutral (D75, see LOC-354 risk note R0355).

**State in the code:** none

## F-258 (b) Food search and barcode lookup privacy

**Problem:** Live food searches and barcode scans send the search text or barcode to Open Food Facts and the US USDA service, which sit outside the EU-Dublin data boundary, and this needs checking against what the privacy copy promises.

**Sources:** LOC-353__baseline-inventory.md Part B 1.2 "Third-party food lookups"

**Severity:** none given

**Full evidence:** src/lib/food/sources/liveOff.js:1-30, usda.js:1-30; waterfall.js:1-22. Queries are not user-identified in the code read. A copy and disclosure check rather than a code defect. No privacy screen in the approved PNGs.

**State in the code:** none

## F-259 (b) Food search, USDA lookup key

**Problem:** The USDA lookup key is stored in a public build setting so it ends up inside the shipped app where anyone can extract it, and if the setting is missing USDA lookups silently never run.

**Sources:** LOC-353__baseline-inventory.md Part B 1.2 "USDA API key in the bundle"

**Severity:** none given

**Full evidence:** src/lib/food/sources/usda.js:20-33 (process.env.EXPO_PUBLIC_USDA_API_KEY). Fix options: proxy through the server or add a visible failure when unset. Not visible in any PNG.

**State in the code:** none

## F-260 (b) Dietary preferences and allergens versus food search and logging

**Problem:** Dietary and allergen preferences steer the meal planner, but nothing shows that they filter food search or warn when a user logs a food that contains an allergen they excluded.

**Sources:** LOC-353__baseline-inventory.md Part B 1.9 "Dietary preferences gap"

**Severity:** none given

**Full evidence:** SettingsDietaryScreen.js; components/food/DietaryPreferencesEditor.js:1-50. INFERRED; the source notes the grep of FoodSearch for allergen handling was not done, so confirm first. Food search is not in the approved PNGs.

**State in the code:** none

## F-261 (b) Progress scan display on Coach screen versus Progress photos (hide-exact-numbers preference)

**Problem:** A "hide exact numbers" preference defaults on but has no setting anywhere in the app, so the Coach screen always hides scan numbers while the Progress photos screens always show them, with no user control.

**Sources:** LOC-353__baseline-inventory.md Part B 2.4 "Hide-exact preference has no UI writer"

**Severity:** none given

**Full evidence:** @volyume_progress_scan_hide_exact_numbers; getter used only by CoachOutputScreen.js:1693; setter has no caller in src; progressScanCoachResolver.js:111-118; ProgressPhotosScreen.js:1698 (hideExact={false}). Relates to the score-wording issue (F-108). No scan screen or settings in the approved PNGs.

**State in the code:** none

## F-262 (b) Coaching-setup offer (Today, Coach, Nutrition and deeper screens)

**Problem:** A user who chose the library route on purpose is shown the "Set up coaching" offer on about ten screens, including a full card on Today once a day for the first week.

**Sources:** LOC-354__journey-audit.md B-J2-4

**Severity:** P2

**Full evidence:** coachingSetup.js:66-75, 87-93; HomeScreen.js:2211-2225, 2835-2841, 2912-2917; YouScreen.js:361, 467; DiaryScreen.js:1865-1869; also WeeklyCheckIn, NutritionTargets, ProGoalSetup, CoachOutput, MealPlan, Challenge. Fix proposed: one persistent Coach-tab entry plus one Today line after three completed sessions; drop from six deeper screens. Approved-Nutrition.png shows no coaching-setup card on the Nutrition root, but the PNGs are empty-day samples and do not show the deeper screens or a library-route user, so only part is visible: carry over. Confidence medium.

**State in the code:** none

## F-263 (a) Nutrition tab first screen (DiaryScreen top)

**Problem:** The Nutrition tab opened on a very large calorie ring card, with the first "Add food" button near the bottom of the first screen and the amber barcode floating button as the only always-visible way to log, while text search was a secondary button inside each meal.

**Sources:** LOC-354__journey-audit.md J8 "what the user sees first (Nutrition tab)"; LOC-354__journey-audit.md B-J8-1; LOC-354__journey-audit.md Tab root walk, "Nutrition large rings card"

**Severity:** B-J8-1 P1; others none given

**Full evidence:** Approved-Nutrition.png (opened): the summary card is compact (small empty ring beside "3,802 kcal remaining / 0 kcal logged", three macro rows with thin bars) and directly under it, still inside the first screen, sit a wide solid ink "+ Log food" button with amber plus and an outlined "Scan" button beside it; there is no floating barcode button. That gives the search-first, scan-secondary entry the audit's fix asked for, and the ring is kept. Not shown by the PNG: the Water row placement (see F-278), sticky or scrolled behaviour, auto-scroll to the likely meal slot (DiaryScreen.js:960-966), populated days. Original evidence: DiaryScreen.js:1840-2060, 1921, 1971-1976, 2290-2312; stale 03-nutrition-diary.png (ring about 13 percent of page, next Add food at y about 945). Constraint to keep: ring stays colour-neutral for ED safety (D75, MacroRings.js:28-44). Roadmap item R0800 (P1-15) also covers this and is listed under F-279. Still has to be built; nothing is on main.

**State in the code:** none

## F-264 (b) Nutrition tab, floating scan button and diary tools menu

**Problem:** A floating scan button sat in addition to each meal's Add button, and the diary tools icon opened a menu whose contents were never reviewed.

**Sources:** LOC-354__journey-audit.md B-TAB-NUT-1

**Severity:** P3 (NOT DETERMINED)

**Full evidence:** DiaryScreen.js:1916-1924, 2291-2310. Approved-Nutrition.png shows no floating button (Scan is an inline outlined button beside "+ Log food") and no tools icon, so the duplicate floating control is gone, but where the tools menu contents (including whole-day copy, see F-279) now live is not visible. Partial cover, so carry over and review the tools contents.

**State in the code:** none

## F-265 (b) Nutrition diary meal sections (Add food buttons)

**Problem:** Every meal ended in a full-width outlined "Add food" pill, empty numbered meals each had one and "Add another meal" was a ninth, so the page was a long stack of identical buttons with repeated "Optional extras" lines.

**Sources:** LOC-355__competitive-benchmark.md C-4; LOC-355__competitive-benchmark.md Section 6 "Dated interaction habits"; LOC-356__visual-craft-audit.md VC-14 "Eight identical full-width outlined pills"

**Severity:** C-4 P1; VC-14 P1 (confidence high); Section 6 none given

**Full evidence:** Approved-Nutrition.png (opened): the Meals list shows "Meal 1 / 0 kcal", "Meal 2", "Meal 3" as one-line rows with hairline dividers, each with a quiet text "+ Add food" at the right and no outlined pill, no "Add another meal" button, and one solid "+ Log food" at the top. That is the VC-14 fix ("quiet + Add food row per meal") and the C-4 outcome of a short page with one-line empty meals; the single entry is at the top rather than a bottom bar (LOC-362 L18 had already rejected the persistent bar and adopted the per-meal row). Not shown: planned meals with the "Optional extras" paragraph (see F-266) and how extra meals are added. Evidence was stale PNG 03-nutrition-diary / 024-DiaryScreen-day0; MealSection.js:363-366. Still has to be built. // BUILDER CHECK: downgraded from (a) to (b). Approved-Nutrition.png does show the quiet text "+ Add food" per meal and no outlined pill, but it does not show how a fourth or extra meal is added or planned meals with the "Optional extras" paragraph, so the problem is only partly covered.

**State in the code:** none

## F-266 (b) Nutrition diary promo and planned-meal paragraphs

**Problem:** A "Want a nudge to log?" promo sits between the ring and the meals, and bold "Optional extras, add any you fancy:" paragraphs sit inside planned meals, adding clutter.

**Sources:** LOC-356__visual-craft-audit.md 4 Nutrition diary, "nudge promo and extras paragraphs"

**Severity:** none given

**Full evidence:** 03-nutrition-diary (stale). Approved-Nutrition.png shows no promo and no paragraphs on an empty day, but it does not show a user without reminders or a planned-meal day, so the PNG cannot prove either is removed. Carry over.

**State in the code:** none

## F-267 (a) Nutrition diary ring card and macro rows

**Problem:** The "0 / of 2,100 kcal" line had a chevron sitting below the text baseline, and each macro row took three lines with Protein bold and Carbs and Fat regular.

**Sources:** LOC-356__visual-craft-audit.md 4 Nutrition diary, "ring card and macro rows"

**Severity:** P2

**Full evidence:** Approved-Nutrition.png (opened): the card reads "3,802 kcal remaining / 0 kcal logged" with no chevron, and Protein, Carbs and Fat are identical rows (label left, "0 / 228 g" style value right on one line, thin bar beneath) in the same weight and colour. So both the misaligned chevron and the bold-versus-regular mismatch are gone on this screen. Original evidence: 024-DiaryScreen-day0; 03-nutrition-diary (2026-10-20). Still has to be built.

**State in the code:** none

## F-268 (b) Nutrition diary, date, macro and unit formats

**Problem:** The diary writes dates, macro summaries, meal headers, water amounts and the nudge dismiss button differently from other screens, for example "Thu 17 Sept" against "17 Sep", "9 P · 47 C · 5 F" against "P 45 g · C 52 g · F 19 g", "Meal 1 / Includes Breakfast" and "0.0 of 3.0 litres".

**Sources:** LOC-739__visual-sweep.md 024 Diary (Nutrition)

**Severity:** none given

**Full evidence:** Also "31% protein · 45% carbs · 24% fat of calories", Protein bold white against Carbs and Fat grey, Meal 4 button amber while others grey (the grey-and-amber button part is covered by F-265 and F-293), and "Want a nudge to log?" with a "Not now" that looks disabled. Approved-Nutrition.png shows "Today, 24 Nov", "0 / 228 g" macro format, equal-weight macros and plain "Meal 1 / 0 kcal" headers, which covers the date, macro, weight and meal-header items. It does not show the water row or the nudge card, so partial cover: carry over water decimals and the nudge dismiss styling.

**State in the code:** none

## F-269 (b) Food search, text search and tap count (also roadmap P2-12 umbrella)

**Problem:** Logging a common food costs three taps plus a query, and when recent foods exist the search box is not focused so the user must tap it first and the keyboard may stay up behind the detail sheet.

**Same problem also stated as:** When the user has recent foods, the search box does not take focus, so someone who wants to type needs an extra tap, and the keyboard hand-off in the sheet is unverified.

**Sources:** LOC-354__journey-audit.md J8 task (a) log from search; LOC-362__transformation-roadmap.md P2-12; LOC-354__journey-audit.md B-J8-2

**Severity:** R0266 none given; P2-12 none given (B-J8-2, B-J8-4 to B-J8-9, B-J8-10, B-J8-11, B-TAB-NUT-1); LOC-354 P3

**Full evidence:** FoodSearchScreen.js:1384 (autoFocus only when no recents), 512-516, 1134-1180, 1528, 529-540, 840-880; FoodDetailSheet.js:733-740. Tap budget pinned by DiaryScreen.foodLogTapCount.guard.test.js (TAP_BUDGET 3). R0826 is the roadmap umbrella for the whole food-logging cluster; its parts are tracked as F-270 (quick add), F-271 (tab names), F-272 (portion), F-273 (delete), F-274 (custom food), F-276 (meal builder), F-277 (legacy slots), F-278 (water) and F-264 (scan button). B-TAB-NUT-2 unchanged by design (ED gate). Food search is not shown in the approved PNGs. // [F-269] FoodSearchScreen.js:1384. Source says it is intentional (recents are the shortcut). Fix: focus when the Recent list is long, or a search glyph that focuses and expands. Confidence medium. Food search is not in the approved PNGs (Approved-Nutrition shows only "+ Log food" and "Scan" buttons), so not (a).

**State in the code:** none

## F-270 (b) Quick add calories

**Problem:** Quick add takes four taps and hides under a tab unhelpfully called "More", and the Diary does not signpost it, so someone wanting "about 600 kcal, no detail" cannot find it by name.

**Sources:** LOC-354__journey-audit.md B-J8-4; LOC-354__journey-audit.md J8 task (c)(d) "custom food, fix portion, stale doc"

**Severity:** B-J8-4 P2; R0279 none given

**Full evidence:** FoodSearchScreen.js:1090-1096; searchTabs.js:25; QuickAddSheet.js:126-134; DiaryScreen.js unused onQuickAdd/onScan props. Fix proposed: Quick add on the add-screen top bar, rename the tab "Create" or "Other". R0279 also notes a 40 g portion fix by stepper costs four extra taps (FoodDetailSheet.js:515), tracked in F-272. Approved-Nutrition.png shows only "+ Log food" and "Scan" and does not show the add screen. Confidence high.

**State in the code:** none

## F-271 (b) Food search tabs naming

**Problem:** The tab names "Often", "Recent" and "Favourites" overlap in meaning and "More" is a drawer that does not say what it holds.

**Sources:** LOC-354__journey-audit.md B-J8-5

**Severity:** P3

**Full evidence:** searchTabs.js:20-26. Fix proposed: rename and show counts. Food search not in the approved PNGs. Confidence medium.

**State in the code:** none

## F-272 (b) Food detail sheet, portion editing

**Problem:** Fixing a portion is stepper-first in 10 g steps and only foods with defined portions show unit chips, so changing 150 g to 180 g takes three taps or typing.

**Sources:** LOC-354__journey-audit.md B-J8-6

**Severity:** P3

**Full evidence:** FoodDetailSheet.js:486-535, 515, 528. Food detail sheet not in the approved PNGs. Confidence medium.

**State in the code:** none

## F-273 (b) Diary entry deletion

**Problem:** Swipe-delete removes an entry with no confirmation while delete from the food sheet asks for confirmation, so the app has two different safety models.

**Sources:** LOC-354__journey-audit.md B-J8-7

**Severity:** P3

**Full evidence:** DiaryScreen.js:1693-1722, 1628-1650; FoodDetailSheet.js:376-401; EntryRow.js:186-198; Toast.js:179-183. Fix proposed: one model, drop the sheet confirm because Undo covers it. Confidence high. No logged entries are shown in the approved PNGs.

**State in the code:** none

## F-274 (b) Custom food form, nutrition entry basis

**Problem:** The custom food form asks for values per 100 g in six required text fields, while UK labels often print per serving, so users must do sums for home-made or restaurant items.

**Sources:** LOC-354__journey-audit.md B-J8-8

**Severity:** P2

**Full evidence:** AddCustomFoodScreen.js:716, 310-314, 713-773, 743-748. Fix proposed: allow "per serving" entry with a serving weight; ScanLabelScreen already reads labels. Visual faults of the same form are in F-275. Confidence medium.

**State in the code:** none

## F-275 (b) Add custom food screen (visual and copy)

**Problem:** The custom food form forces the unit into capitals ("PER 100 G"), zero placeholders look like entered values, two save buttons are both disabled with no reason, a bold line shouts zeros, the copy is jargon, and "Add another portion" looks like plain text.

**Sources:** LOC-739__visual-sweep.md 027 AddCustomFood

**Severity:** none given

**Full evidence:** "Save and add to diary" (primary) and "Save the food" disabled; "100 g works out to 0 kcal · 0 g protein..."; "The first portion is this food's usual portion, saved for next time. Eaten is how much you had today, logged now." Screen not in the approved PNGs.

**State in the code:** none

## F-276 (b) Meal builder and meal plan review (MealPlanScreen)

**Problem:** The meal plan review is overloaded: a wall of stacked instructions (the "not enough history" disclaimer repeated up to five times), a Raw/Cooked switch that shows neither option selected plus uneven per-ingredient chips, inconsistent macro lines and casing, many competing buttons at the foot, and the builder itself sits two scrolls down the diary.

**Sources:** LOC-354__journey-audit.md B-J8-9; LOC-354__journey-audit.md J8 Other surfaces "custom food, targets"; LOC-356__visual-craft-audit.md 4 Meal plan review (04-meal-plan-weights); LOC-739__visual-sweep.md 025 MealPlan (Review day meals)

**Severity:** B-J8-9 P2; LOC-356 P1 overall; R0280 and R0616 none given

**Full evidence:** DiaryScreen.js:2130-2138; MealPlanScreen.js:1332, 1693; stack of not enough history / Show weights / Dietary needs tip plus Got it / Meal preferences / Review meals paragraph / Optional extras paragraph; "Weighed Raw/Cooked" on some rows, "Weigh as listed" on one, none on others; "MEAL 1" against Diary "Meal 1"; "P 41 g - C 23.9 g - F 19.5 g" and "F 21 g" beside "F 18.7 g"; leaf icon touching its label; "Add this day" grey among four pills; controls Refresh meals, Shopping list, Create week, per-meal Swap/Keep, Season to taste. Fix proposed: say the disclaimer once, one global Raw/Cooked switch with per-food override behind a tap. The privacy and ED-safety disclosures must remain once (see F-286). Approved-Nutrition.png has no meal plan or builder entry point, so nothing is solved. Confidence medium-high.

**State in the code:** none

## F-277 (b) Nutrition diary legacy meal slots

**Problem:** A screenshot showed Breakfast, Lunch and Dinner cards beside empty Meal 1 to 4 cards; the baseline folds them, but snack and peri-workout slots keep their own cards so duplicate meal cards may still appear for some users.

**Sources:** LOC-354__journey-audit.md B-J8-10

**Severity:** P3 (confidence low; flag for device check)

**Full evidence:** stale PNG plus DiaryScreen.js:926-965; mealSlots.js:158-169. Approved-Nutrition.png shows only "Meal 1/2/3" for a fresh empty day, which does not test legacy-slot users. Check on a device first, per LOC-362 P2-12.

**State in the code:** none

## F-278 (b) Nutrition diary water row

**Problem:** The one-tap 250 ml water control sits below every meal and the tools, so on a four-meal day the user needs a long scroll to reach it.

**Sources:** LOC-354__journey-audit.md B-J8-11

**Severity:** P3

**Full evidence:** DiaryScreen.js:2099; WaterRow.js:28-29, 72-75. Fix proposed: pin a compact water chip in the day card. Approved-Nutrition.png (opened) shows no water control anywhere on screen (summary card, Log food, Meals, Nutrition trends, Nutrition settings), so where water lives in the new design is unknown; carry over until placed.

**State in the code:** none

## F-279 (b) Nutrition diary, re-logging yesterday's meals (also roadmap P1-15 umbrella)

**Problem:** The "Yesterday's meal" chip disappears once a meal slot has any entry, and copying a whole day is three taps behind an icon with no text label, so repeating yesterday's food is hard.

**Sources:** LOC-354__journey-audit.md B-J8-3; LOC-362__transformation-roadmap.md P1-15 (Nutrition entry)

**Severity:** B-J8-3 P1; P1-15 P1 (B-J8-1, B-J8-3, VC-14)

**Full evidence:** MealSection.js:157-163 (showYesterdayCopy requires !hasEntries), 292-304; DayToolsSheet.js:30-41; DiaryScreen.js:1921, 2118-2122, 1131-1163, 1737-1790; CopyFromDaySheet.js:40-64. The Copy yesterday door was removed in D231. Fix proposed: keep the chip while entries come from the chip or are under N; label the icon "Day tools" or show a "Copy yesterday" text chip on the empty-day state. R0800 is the roadmap umbrella (proposal only; L18: ring neutral, persistent entry bar not adopted, per-meal row adopted) covering the ring/log-control cluster (F-263) and the pills cluster (F-265) as well. Approved-Nutrition.png shows neither a yesterday chip nor a day-tools icon, so this remains open. Confidence high.

**State in the code:** none

## F-280 (b) Nutrition targets screen structure

**Problem:** For an established user the very long targets screen is a calculator form (sex, age, height, consent) rather than a read-only "why these numbers" page, and "Targets updated. See why" only shows after a recent coach change.

**Sources:** LOC-354__journey-audit.md B-J8-12

**Severity:** P2

**Full evidence:** DiaryScreen.js:2005-2018; NutritionTargetsScreen.js:1000-1182, 1184-1329 (about 3,000 lines). INFERRED from the first-time layout; edit-mode layout not read in full. Approved-Nutrition.png only shows a "Nutrition settings >" row, not the targets screen. Confidence low-medium. Repetition on this screen is also counted in F-286 (LOC-362 P1-22 lists B-J8-12).

**State in the code:** none

## F-281 (b) Nutrition targets screen copy and formats

**Problem:** The targets screen has a lowercase raw label as a heading ("lean gain"), mixed imperial height with metric weight, inconsistent unit spacing, a range that disagrees with the slider, over-precise figures, three links to the same explanation, a subtitle that reads wrongly and a "Recalculate" button that looks disabled.

**Sources:** LOC-739__visual-sweep.md 035 NutritionTargets

**Severity:** high (top 10)

**Full evidence:** "Why these targets" heading "lean gain"; "Male · 31 · 5 ft 11 in · 82.4 kg · lean gain"; "170g", "43g" against "170 g"; "Estimated range: 2,385 to 2,915 kcal" against slider "2,400 / 2,900"; "2.06 g/kg"; links "How these numbers are worked out", "Open the full calculation", "How was this calculated?"; "Across [3..8] meals per day"; "Calculate your personalised..." subtitle on the results screen. Screen not in the approved PNGs.

**State in the code:** none

## F-282 (b) Meal-log reminder setup from Nutrition tab

**Problem:** "Set up reminders" on the Nutrition tab opens the whole Notifications screen rather than the meal reminders section, so the user has to scroll to find Meal reminders.

**Sources:** LOC-354__journey-audit.md B-J14-4

**Severity:** P3

**Full evidence:** DiaryScreen.js:2168-2200; NotificationSettingsScreen.js:979. Fix proposed: deep-link to the meal section and pre-enable on tap. Approved-Nutrition.png shows no reminder prompt (only "Nutrition trends" and "Nutrition settings" rows), so the entry point may have moved, but the deep link is not visible. Confidence medium.

**State in the code:** none

## F-283 (b) Shared small touch controls (dismiss crosses, search clear, info icons, segmented control, history calendar, tab label)

**Problem:** About fifteen small controls, including the search-box clear button, are smaller than the 44 to 48 point touch size, so a sweaty or chalked thumb will miss them, and the "Community" tab label overflows its cell at larger text size.

**Sources:** LOC-354__accessibility-findings.md B-A8 (T1-T15); LOC-354__accessibility-findings.md T4; LOC-362__transformation-roadmap.md P1-20 (touch targets)

**Severity:** B-A8 P2; T4 none given (rolled into B-A8, P2); P1-20 P1 (L11); B-A8 P2, A-08 P2, B-A7

**Full evidence:** Repo rule 48 dp at layout.js:12-15. Dismiss X on Today banners 30-34 dp (HomeScreen.js:2705-2711, 2891-2897, 2978-2984; CoachBriefCard.js:60; TodayLine.js:60; AuthSheet.js:392); SearchBar.js:62-70 (icon 16, effective 36, hitSlop 10); InfoTooltip 40-45 across 41 call sites (InfoTooltip.js:13, 55); SegmentedControl about 38 tall in 9 files (SegmentedControl.js:55-57); history calendar (WorkoutHistoryScreen.js:854, 866, 959, 1186-1201); ALL header; EmptyExerciseView tabs 36; ManualBuilder remove icons 32x40; TextField.js:44; CommentRow.js:37; CommunityHubScreen.js:121; VolyumeTabBar.js:57-66, 196 (Community label 80 dp at 1.3x in 72 dp cell). hitSlop rescue is INFERRED (RN hitSlop does not extend past the parent, Stepper.js:200-208). Proposal: shared IconDismiss 48 dp box, minHeight 44 on SegmentedControl, 44 dp InfoTooltip hit area, 44 dp calendar cells, a guard test for icon-only Pressables (complexity M, about 5 shared components). Approved PNGs show six tabs with "Community" fitting at default text size only; no 1.3x view, no search box, no calendar.

**State in the code:** none

## F-284 (b) Screen-reader path for the body heatmap

**Problem:** A screen-reader user is given the muscle list instead of the body shapes, which is only acceptable if that list is complete, and nobody checked that it is.

**Sources:** LOC-354__accessibility-findings.md Appendix 4 gap 5

**Severity:** none given

**Full evidence:** BodyDiagramHeatmap.js:54-59; deliberate decision AX-04. Not verified; a verification task. TalkBack views are not in the approved PNGs.

**State in the code:** none

## F-285 (b) Colour-only information and contrast (volume bands, set states, macro bars, row tints, ghost values, chart lines)

**Problem:** The redesign should not rely on colour alone and should meet 4.5:1 text and 3:1 component contrast, especially for grey ghost values, row tints, macro bars and chart lines.

**Sources:** LOC-355__competitive-benchmark.md Section 10 "Colour alone and Contrast"

**Severity:** none given

**Full evidence:** Apple (S25), WCAG 1.4.3 and 1.4.11 (S27). A design requirement rather than a single defect. Approved-Nutrition.png shows thin grey macro bars on a light grey card and muted grey sub-text, but contrast ratios cannot be measured from the image and dark theme is not shown, so carry the requirement into implementation.

**State in the code:** none

## F-286 (b) Repeated and over-long explanatory text (Meal plan, Settings Profile, Train hero, Body metrics, Coach decision, block decision card)

**Problem:** The same explanatory sentence is repeated several times on one screen and hero cards run to three or four sentences, so the copy reads as machine-generated.

**Sources:** LOC-356__visual-craft-audit.md VC-12 "Repeated and over-long explanatory prose"; LOC-362__transformation-roadmap.md P1-22 (repetition)

**Severity:** VC-12 P1 (confidence high); P1-22 P1 (VC-12); B-J3-9, B-J2-8, B-J8-12 P2

**Full evidence:** "There is not enough history yet..." five times on 04-meal-plan-weights; privacy sentence three times on 083-SettingsProfileScreen; injuries description on four surfaces; three to four sentence heroes on 14-train-plans, 037-BodyMetricsScreen, 08-coach-output. Proposal: one explanation per screen, move "why" into info sheets, cap hero at one line; target repeated sentences to 0. Risk: privacy and ED-safety disclosures must remain once. The Meal plan instance is also tracked in F-276 and the targets screen in F-280. Approved-Coach.png and Approved-Nutrition.png use short one-line subtitles, so the heroes look tighter, but the screens where the repetition lives (Meal plan, Profile settings, Body metrics) are not shown.

**State in the code:** none

## F-287 (b) Nutrition trends (Food Insights) numerals and chips

**Problem:** Numbers on the trends screen are written inconsistently ("1625", "1,625" and "2650") and selected chips use a white outline unlike the rest of the app; bar origins look ragged but that is probably a render artefact.

**Sources:** LOC-356__visual-craft-audit.md 4 Nutrition trends (Food Insights)

**Severity:** none given

**Full evidence:** 030-FoodInsightsScreen; FoodInsightsScreen.js:818 sets width 48. Bar origins: device check, not a defect. Thousands separators are the remit of the numerals piece (LOC-399/493, built but unmerged, 75e03cedd); whether it reached this screen is not shown here. The chip outline is part of F-322. Approved PNGs show "Nutrition trends >" only as a row, not the screen.

**State in the code:** 75e03cedd on unmerged combine branch (numerals; coverage of this screen unverified)

## F-288 (b) Barcode and label scan screens

**Problem:** The two scan screens title themselves inconsistently ("Scan barcode" against "Scan the label") and the label screen offers only "Type it in" without guidance.

**Sources:** LOC-739__visual-sweep.md 028/029 Scan screens

**Severity:** minor

**Full evidence:** 028, 029. Black viewfinder and permission variants are web artefacts. Approved-Nutrition.png shows a "Scan" button only, not the scan screens.

**State in the code:** none

## F-289 (b) Nutrition trends (Food Insights) empty state

**Problem:** With only one logged day the trends screen shows five near-empty cards of raw fractions and zeros, so the empty state looks broken, and two export buttons sit on an almost empty report.

**Sources:** LOC-739__visual-sweep.md 030 FoodInsights (Trends)

**Severity:** none given

**Full evidence:** "0/1" on 5 bars; seven "0" values; "You hit your protein on 0 of 1 day you logged."; "Average over 1 day logged" twice; CSV primary. Screen not in the approved PNGs.

**State in the code:** none

## F-290 (b) Recipe builder

**Problem:** On the recipe builder the "Total servings" field is indented, "Import" is not lined up with its input, the header "Save" is dim with no hint why, and the macro format differs again.

**Sources:** LOC-739__visual-sweep.md 033 RecipeBuilder

**Severity:** none given

**Full evidence:** "P 0 g · C 0 g" against Diary "9 P · 47 C" against tiles "0 g / P"; zeros everywhere. Screen not in the approved PNGs.

**State in the code:** none

## F-291 (b) Saved meals empty state

**Problem:** The saved-meals empty card is vertically centred unlike the other empty cards, and its copy names a button without quotes so it reads as broken grammar.

**Sources:** LOC-739__visual-sweep.md 032 MyMeals (Saved meals)

**Severity:** minor

**Full evidence:** "choose Select entries, or press and hold one". Screen not in the approved PNGs.

**State in the code:** none

## F-292 (b) Nutrition education screen typography

**Problem:** The nutrition education screen uses a full stop as a number separator and a ">" symbol inside sentences.

**Sources:** LOC-739__visual-sweep.md 036 NutritionEducation

**Severity:** minor

**Full evidence:** "1. Calories. Your energy budget"; "Trend over weeks > perfection on any day." Screen not in the approved PNGs.

**State in the code:** none

## F-293 (a) Nutrition, Coach and Community tab roots (one solid main button)

**Problem:** After the solid-main-button change, the Nutrition, Coach and Community tab roots still showed no solid main button, so the one-main-action-per-screen outcome was not met there (the Diary's "Add food" stayed secondary).

**Sources:** LOC-398__comments.md Reviewer round 1, Blocking 4 (outcome on three tab roots)

**Severity:** Blocking (reviewer)

**Full evidence:** All three approved screens (opened) now have the single main action as a solid near-black button: Approved-Nutrition.png "+ Log food" (white text, amber plus, with an outlined "Scan" beside it), Approved-Coach.png "View coaching review", Approved-Community.png "+ New group" (amber plus). So the reviewer's blocking point is answered by the design on these roots. Old evidence: render showed 0 solid controls on all three, MealSection.js:363-366 "Add food" secondary, Community on every tab variant (feed, people, groups, you). The logger footer stays at 0 (owned by P1-11). The general solid-button piece is built but unmerged on the combine branch (60e99d6a4, from LOC-398 candidate 89678ce10); that branch did not add solid buttons on these three roots at round 1, and later rounds on LOC-427 are not in this bucket, so the three roots have to be built to the PNGs. Not on main.

**State in the code:** 60e99d6a4 on unmerged branch LOC-407-volyume-build-combine-group-1-pieces-1-to-5-on-one-branch-tested-together (solid main button, general); LOC-398 candidate 89678ce10

## F-294 (b) Count-times-length strings (plan fit, custom food)

**Problem:** A few "N x label" strings, such as "4 x 60 min" and "(N x label)", still use the letter x instead of the shared multiplication sign.

**Sources:** LOC-399__candidate-report.md Sweep of sibling paths

**Severity:** none given

**Full evidence:** planFit.js:257, 265, 270, 287; AddCustomFoodScreen.js:333; BodyMetricsScreen.js:1435 writes `%` and ` cm` (not a weight, so out of scope). Left out of the numerals piece on purpose (they multiply counts, not load by reps); suggested as a follow-up onto the TIMES constant, so not covered by e830ac4f3 or 75e03cedd.

**State in the code:** none

## F-295 (b) Navigation / Train tab / ActiveWorkout entry

**Problem:** Pressing Start on a workout from the Train tab switches the user to the Today tab, so Back does not return them to the plan they started from.

**Same problem also stated as:** Starting from Train moves the lifter to the Today tab and Back does not return to the plan, Start behaves differently by tab, back from a cross-tab jump lands on the root, and duplicate one-way doors exist. Back from a cross-tab jump (for example Train "Update now" to Coach goal setup) lands on the destination tab's root, so the user ends in a different tab and loses their place.

**Sources:** LOC-353__technical-assessment.md A-12; LOC-353__baseline-inventory.md 1.3 item 1 "Starting a workout moves user to Today tab"; LOC-362__technical-improvement-assessment.md T-10; LOC-362__transformation-roadmap.md P2-10; LOC-354__journey-audit.md B-J11-3

**Severity:** LOC-353 A-12 P2 (confidence medium); LOC-353 inventory P2 (A-12); LOC-362 T-10 P2 (roadmap P2-10); P2

**Full evidence:** ActiveWorkout and BuildWorkout are registered only in HomeStack (RootNavigator.js:490-491, 600-640); callers use navigate('HomeTab', {screen:'ActiveWorkout'}) at PlansScreen.js:571, 1030, 1358, PlanDetailScreen.js:394, RoutineDetailScreen.js:1264. Proposal: full-screen modal route above the tabs (about 10 callers, complexity M; risks to mini-bar, deep links, routeForNotificationType, restoreActiveWorkout). Approved-Train.png shows the solid ink "Start workout" button but a still image cannot show which tab the user lands in, so the behaviour is not covered by the design; carry over as an implementation fix. // [F-295] RootNavigator.js:490-491, 600-640; Start callers PlansScreen.js:571, 1030, 1358, PlanDetailScreen.js:394, RoutineDetailScreen.js:1264. Approved-Train.png and Approved-Today.png each show a solid "Start workout" button but do not show navigation result, so not (a). The notification-tap part is in the notification tap row. // [F-295] navigateCrossTab.js:6-23, 31-49 (deliberate fix for ghost screens). Fix: pass an origin param and navigate back on done or back. Confidence medium.

**State in the code:** none

## F-296 (b) Starting a workout (Today versus Train)

**Problem:** Starting the same session from Train skips the readiness sheet and apparently the session-adjustment calculation, so coaching input differs depending on which door is used.

**Sources:** LOC-354__journey-audit.md B-J3-6; LOC-354__journey-audit.md B-TAB-TRAIN-3

**Severity:** LOC-354 B-J3-6 P2; B-TAB-TRAIN-3 P2

**Full evidence:** Difference is SOURCE-ONLY; missing adjustments INFERRED from grep. HomeScreen.js:1737-1759; PlansScreen.js:1005-1033, 567-590 (computeAndLogSessionAdjustments). Fix: one shared start function. Confidence medium. Approved-Today.png and Approved-Train.png both show a "Start workout" button but say nothing about the flow behind it, so not (a).

**State in the code:** none

## F-297 (b) Today, Start workout readiness sheet

**Problem:** Start gives a readiness sheet every time, an extra decision per session unless the user finds the "Session readiness check" toggle four taps deep in Settings.

**Sources:** LOC-354__journey-audit.md B-TAB-TODAY-4; LOC-361__independent-review.md 4 Spot-check 15 B-TAB-TODAY-4

**Severity:** LOC-354 B-TAB-TODAY-4 P2; LOC-361 none given (holds)

**Full evidence:** HomeScreen.js:1737-1759, 1746-1759. Founder decision D2 (2026-07-03) made it a choice, so the fix is discoverability of the toggle, not removal. Settings and the sheet are not shown in any approved PNG.

**State in the code:** none

## F-298 (b) Today tab order and card stacking

**Problem:** The "start today's session" card is not first on Today: a weigh-in strip and a status line sit above it, and a busy day can stack up to seven near-equal-weight blocks, so a lifter passes other items before reaching Start.

**Sources:** LOC-354__journey-audit.md Tab root walk, Today; LOC-354__journey-audit.md B-TAB-TODAY-1; LOC-355__competitive-benchmark.md C-3; LOC-361__independent-review.md 4 Spot-check 14 B-TAB-TODAY-1; LOC-362__transformation-roadmap.md P1-10 (Today hierarchy)

**Severity:** LOC-354 B-TAB-TODAY-1 P2; LOC-355 C-3 P1; LOC-362 P1-10 P1; LOC-361 hold with correction (hero is 3rd or 4th element, line above it should stay)

**Full evidence:** HomeScreen.js:2380-3117, 2407-2987, 2428-2453, 2464; safety tier :762-776; 3,390 lines, referenced by 100 test files. Fix: hero first, strip compact below, at most one primary card per state, weight by state, keep ED and calm-mode suppression. Approved-Today.png shows, in its one sample state, the "Upper Chest & Arms" card with solid ink "Start workout" as the first block under the title, with morning weight and nutrition below, so the ordering direction is carried. But the PNG has none of the busy states (injuries offer, community row, plateau note, check-in banner, deferred set-up) so the stacking problem is only partly shown: (b), not (a).

**State in the code:** none

## F-299 (b) Today, injuries set-up card

**Problem:** The injuries set-up card is the same size and weight as the workout card, and the older render showed four different button styles on one screen.

**Sources:** LOC-356__visual-craft-audit.md 4 Today, set-up card weight and four button styles

**Severity:** none given

**Full evidence:** 001-HomeScreen.png fresh; 01-today.png older showed grey fill, outline, amber tint ("Repeat") and a labelled header pill. Card order was fixed after D231; weight problem remains. Approved-Today.png does not show the injuries set-up card, so cannot confirm it is lighter.

**State in the code:** none

## F-300 (b) Today, copy and wrapping in the check-in block

**Problem:** The "Since your check-in" block repeats itself, bullets mix dots and ticks, text wraps to orphan words, banner copy is robotic and a prompt card title dominates at large text size.

**Same problem also stated as:** The evidence panel uses its own padding, a brighter border and mixed bullet glyphs (grey dot plus one green tick) instead of the standard card padding, and the summary stat tiles drift the same way.

**Sources:** LOC-739__visual-sweep.md 001 Home; LOC-356__visual-craft-audit.md 4 Today, evidence panel (VC-17); LOC-362__transformation-roadmap.md P1-04 (evidence panel); LOC-401__description.md VC-17 (evidence panel)

**Severity:** LOC-356 VC-17 P2 (confidence high); LOC-362 P1-04 P1 (VC-17); LOC-401 P1

**Full evidence:** "Since your check-in" label plus "Check-in is today" redundant; grey dot versus green tick bullets; "(1 of the last 7 days)" wraps to orphan "days)"; banner "Your plan can be updated. It needs a choice from you."; chip "On track for this block." has trailing period; considerations prompt title wraps three lines at large size. Approved-Today.png does not contain this block, so no cover; carry the copy and wrap fixes into whatever replaces it. // [F-300] src/components/home/EvidencePanel.js, src/lib/home/evidencePanel.js; text at 29 dp from edge vs 33 dp elsewhere; target card padding 16, no mixed bullets; WorkoutSummaryScreen.js stat tiles in scope. Build 6 (LOC-401) was never started. Approved-Today.png shows no "Since your check-in" panel (it has "Coaching / Latest review / Next check-in" rows), but the panel is conditional and the PNG is one sample, so not (c) by assumption; decide whether the panel survives. Summary tiles are not in any PNG.

**State in the code:** none

## F-301 (b) Today error state

**Problem:** Today has no load-error state: when a loader fails the error is logged and the sections simply disappear.

**Sources:** LOC-354__journey-audit.md Tab root walk, Today empty/loading/error

**Severity:** none given

**Full evidence:** HomeScreen.js:2412-2427, 2505-2513, 2770-2826, 1700-1706; loaders not read (NOT DETERMINED). No error state appears in any approved PNG.

**State in the code:** none

## F-302 (b) Today "needs you" line (todayLineArbiter)

**Problem:** The earlier concept removed the "Not now" dismiss on the top Today line and cut long text with an ellipsis, though the line is meant to wrap in full.

**Sources:** LOC-361__independent-review.md R-12 Medium: the Today line loses its dismiss and its wrap

**Severity:** Medium

**Full evidence:** todayLineArbiter.js:1-55, :205-217 (onDismiss); wrap: true under D104; today.html class ellip. Required change: keep position above hero, 48 dp dismiss target, wrap at every text size. Approved-Today.png has no "needs you" line at all, so the rule must be re-applied wherever the line returns.

**State in the code:** none

## F-303 (b) Today workout card options control

**Problem:** The change-workout and one-time skip control is a tiny unlabelled glyph, which hides a function the founder ordered moved there; the roadmap also records the line-dismiss and wrap ruling from the same review.

**Sources:** LOC-361__independent-review.md R-13 Medium: Today "Options" is demoted to an unlabelled glyph; LOC-362__transformation-roadmap.md R-12, R-13 (rulings L10, L11)

**Severity:** LOC-361 R-13 Medium; LOC-362 R-12, R-13 Medium

**Full evidence:** HomeScreen.js:2729-2744 (founder order 2026-09-08). Ruled: line stays above hero with 48 dp dismiss; Options labelled "Workout options" (P1-10 criteria 4, 5). Approved-Today.png shows exactly a bare "..." on the right of the "Next workout" card with no label, so the new design reproduces the problem: the accessible name and 48 dp target are still needed. Not (a).

**State in the code:** none

## F-304 (b) Today safety tier

**Problem:** The first draft cited Today's safety tier too narrowly, so weight figures would have shown in states where they are meant to be hidden.

**Same problem also stated as:** The first design draft hid weight figures in fewer situations than today's Today screen, invented a "4 of 7 weigh-ins" target and dropped the safety rule from the record line. New number blocks (weigh-in counts, today's weight) would show in calm mode or with a positive eating-disorder screen where today's code hides them, and the first Today draft also printed loads Today does not have, dropped the line's dismiss and demoted Options.

**Sources:** LOC-362__transformation-roadmap.md R-02; LOC-362__executive-assessment.md The first design draft failed review (Safety states); LOC-361__independent-review.md R-02 High: the Today safety tier is cited too narrowly; LOC-362__comments.md L3; LOC-362__transformation-roadmap.md P1-10 (safety regressions in first draft)

**Severity:** High (R-02); LOC-361 R-02 High; LOC-362 P1-10 R-02, R-03, R-11, R-12, R-13, L3, L4, L10, L11

**Full evidence:** HomeScreen.js:762-776 wider suppression chain; ruled L3; P1-10 criterion 1; AC-0.5. Suppressed states (calm mode, ED flag) are not shown in any approved PNG, so the suppression must be kept and tested in the new Today. // [F-304] Corrected in the direction doc by L1 and L3 (every existing safety rule stays, hidden states designed first). Carried over as a requirement for the new design: Approved-Today.png shows a "1 of 3 Weigh-ins logged" arc and Approved-Progress.png "5 of 7 weigh-ins" with "Log two more to assess your weight trend", but no suppressed or hidden-weight state is shown, so the safety rules cannot be confirmed from the PNGs. // [F-304] HomeScreen.js:762-776 (edSuppressed = safety.suppressed // safety.scoffPositive); evidencePanel.js:26-31, 103-110; safetyState.callSites.guard.test.js:77 (withholdsWeightFigures). Ruling L3: keep the wider suppression chain, draw the suppressed state, show only a date-only countdown, Coach body block is a founder decision (F-4); needs stop-and-ask per CLAUDE.md section 2. Live in the new design: Approved-Today.png shows "Morning weight / Not logged today / + Log weight" and a "1 of 3 Weigh-ins logged" arc, Approved-Progress.png shows "204 lb Current trend", and Approved-Coach.png "Weekly summary: Training, nutrition and weigh-ins". All must have drawn and tested suppressed states, which no PNG shows.

**State in the code:** none (build pending; first draft never merged)

## F-305 (c) Today hero day-dot strip

**Problem:** The direction called the day-dot strip "existing" on Today, but it does not exist there (DayDots lives in Community), so its data source was undefined.

**Sources:** LOC-361__independent-review.md R-21 Low: the Today "existing day-dot strip" is new to Today

**Severity:** Low

**Full evidence:** Dropped because the earlier concept it criticised is superseded. Approved-Today.png has no day-dot strip on the hero; the week is shown as two progress arcs ("1 of 4 Workouts done", "1 of 3 Weigh-ins logged") under "Your week". The wrong "existing" claim is moot in the new design.

**State in the code:** none

## F-306 (b) src/styles/theme.js comment

**Problem:** A new comment wrongly said the onSuccess contrast is pinned in theme.test.js, repeating the class of stale comment the build was meant to remove.

**Sources:** LOC-400__comments.md Reviewer-opus-1 round 1 (8c8a7af3179035fb5f4265629661b003b29d7c02), Blocking 2

**Severity:** Blocking (reviewer)

**Full evidence:** theme.test.js never mentions onSuccess (only onSuccessBg); theme.js:88. Fixed in amended candidate 6e16d601f (comment names continueCardContrast.test.js, guard test added); built but unmerged on the combine branch.

**State in the code:** 7df1225b0 (combine branch, unmerged); candidate 6e16d601f

## F-307 (b) Community unread badge (light theme)

**Problem:** The digits inside the Community, Activity and Messages unread badge are too faint in the light theme (3.04:1).

**Sources:** LOC-354__accessibility-findings.md B-A4 (and C3); LOC-362__transformation-roadmap.md P1-09 (B-A4 badge); LOC-405__description.md B-A4 (unread badge contrast)

**Severity:** LOC-354 B-A4 P2; LOC-362 none given (B-A4); LOC-405 none given

**Full evidence:** CommunityHubScreen.js:821-823, #0D0D0D on #8A5200 = 3.04:1, 11 px captionStrong; target 4.5:1 or better via a light-theme onPrimary pair or white ink; the unread dot and count must remain shown and spoken. LOC-405 never started (cancelled 26 Nov 2026). Approved-Community.png shows no badge at all, so no cover.

**State in the code:** none

## F-308 (b) Bottom tab bar item size

**Problem:** Tab bar items meet the 44-point size but clear the 48-point rule by only one point in height.

**Sources:** LOC-354__accessibility-findings.md Appendix 2a Tab bar items

**Severity:** none given

**Full evidence:** VolyumeTabBar.js:142, 177-187, 222; 72 x 49+ at 360 dp. The approved design has six tabs (Today, Train, Nutrition, Progress, Community, Coach) so the bar is rebuilt and the size must be re-checked at 360 dp with six items.

**State in the code:** none

## F-309 (b) Tab bar unread dot and history calendar

**Problem:** The unread dot on tabs is amber with no other visible cue for sighted users, and trained days on the history calendar differ mainly by hue at 11 px.

**Sources:** LOC-354__accessibility-findings.md Appendix 6 K9, K11

**Severity:** none given

**Full evidence:** VolyumeTabBar.js:155-186, 227-237 (label adds ", new coaching update" for assistive tech only); WorkoutHistoryScreen.js:1195-1224, 1456-1461, 918. No unread dot or calendar appears in the approved PNGs.

**State in the code:** none

## F-310 (b) Chrome text capped at 1.3x (tab labels, Button, Chip, section labels, keypad bar)

**Problem:** Navigation and button text is capped at 1.3 times size, so it falls short of 200% text enlargement, and a stale comment in Chip.js misdescribes the cap.

**Sources:** LOC-354__accessibility-findings.md D2

**Severity:** none given

**Full evidence:** Chip.js:45; Button.js:212, 226; VolyumeTabBar.js:196; ExerciseSection.js:97; Settings copy is honest about caps (accessibilityDesign.guard.test.js:65-69). D104-1 re-set the cap to fontScaleCaps.chrome. Large-text behaviour cannot be seen in static PNGs.

**State in the code:** none

## F-311 (b) Unlabelled touchables and inputs

**Problem:** Two touchables (FeedbackSheet backdrop, PeekMenu) were not opened so it is unknown whether they speak, and two text inputs lack a label.

**Sources:** LOC-354__accessibility-findings.md Appendix 4a unlabelled touchables and inputs

**Severity:** none given

**Full evidence:** FeedbackSheet.js:276 and PeekMenu.js:17 NOT DETERMINED; unlabelled inputs NutritionTargetsScreen.js:229 and community/ComposerInput.js:8; 21 of 488 raw touchables lack a label. Screen-reader labels are not visible in PNGs.

**State in the code:** none

## F-312 (b) Theme, latent text-colour contrast on grey surface steps

**Problem:** Dark-theme error text on elevated surfaces and light-theme green success text on the grey surface steps fall just under 4.5:1, a latent risk.

**Sources:** LOC-354__accessibility-findings.md C7; LOC-354__accessibility-findings.md C8

**Severity:** none given

**Full evidence:** Dark error on surfaceElevated/surface2/surface3 = 4.33/3.91/3.39 (checked sites sit on surface 4.78: SessionSheets.js:1544, 1620; DietaryPreferencesEditor.js:66, 251 host NOT DETERMINED). Light success 4.44 on surface2, 4.13 on surface3; no in-use small-text site confirmed. Pin in a theme test. PNGs are light-only samples with no error text.

**State in the code:** none

## F-313 (b) Theme border tokens

**Problem:** Several border tokens fall below the 3:1 guideline for component edges on common surfaces (for example 2.82:1 on surface2 in dark and 2.81 in light).

**Sources:** LOC-354__accessibility-findings.md Appendix 1 token table (non-text boundaries); LOC-361__independent-review.md 6 Contrast: border on surface2

**Severity:** none given

**Full evidence:** Dark border #6E6E6E: 3.81 background, 3.45 surface, 3.13 elevated, 2.82 surface2, 2.45 surface3; light border #8F8F8B 2.81 on surface2; borderSubtle 1.43/1.29/1.06 dark, 1.22/1.28/1.11 light; light primaryFill #F5A623 on background 1.94 (label carries control). Approved PNGs use hairline dividers and flat surface cards on white, so control-edge contrast (wells, secondary buttons, unselected chips) still needs the 3:1 check; the PNGs do not settle it.

**State in the code:** none

## F-314 (b) Theme, red and green status colours

**Problem:** Success green and error red are almost the same brightness (1.32:1 dark, 1.10:1 light), so colour-blind users cannot tell them apart unless they switch on the opt-in colour-blind-safe palette.

**Sources:** LOC-354__accessibility-findings.md Appendix 1 and K16 (success vs error hue)

**Severity:** none given

**Full evidence:** theme.js palette at :300-324 swaps to blue/magenta; only on if the user enables it in Settings display. Pair meaning with glyph or words.

**State in the code:** none

## F-315 (b) Theme colours, light theme (action, record, warning inks)

**Problem:** In the light theme, amber, celebration and warning inks are nearly the same colour to a colour-blind user (and in dark the gold sits close to amber and the rest-timer yellow), and the light theme was never rendered or tested.

**Sources:** LOC-361__independent-review.md R-05 High; LOC-361__independent-review.md 7.4 Light theme not rendered; LOC-362__transformation-roadmap.md R-05, R-06

**Severity:** LOC-361 R-05 High; 7.4 none given; LOC-362 R-05, R-06 High

**Full evidence:** L* 40.3, 41.4, 41.6; deltaE00 amber ink vs celebration ink 10.1 normal, 2.3 protan, 0.5 deutan; celebration vs warning 6.1 normal, 0.6 deutan; amber vs warning 16.2/3.4/0.8; dark 6.0 under deuteranopia. Required: theme test with CIEDE2000 at least 15 (a proposal) for normal, protan and deutan in both themes, or carry "record" by glyph and words. Ruled L2, L15; P1-08. The approved PNGs are light-theme samples that use only amber and ink, no celebration or warning colours, so the pairs are untested by them.

**State in the code:** none

## F-316 (b) Warning colour references

**Problem:** The warning colour is used far more widely than first stated (158 references, not 28), so the sweep to separate warnings from other meanings is about five times bigger and could weaken safety signals if recoloured carelessly.

**Same problem also stated as:** The planned app-wide colour, button and typography sweeps touch many more places than stated, including safety-adjacent screens, and two (muted text change, radius change) give little benefit to the lifter. The colour, radius and press-feel sweeps are larger than first stated (128 references to colors.warning in 29 files, not 28), and a sweep could touch safety surfaces or lower contrast.

**Sources:** LOC-362__transformation-roadmap.md P1-08 (warning sweep size); LOC-404__description.md R-18 (warning sweep size) and Effort; LOC-361__independent-review.md R-18 Medium: the sweeps are larger than stated, and two buy little; LOC-361__independent-review.md 4 Spot-check 2 VC-03 count correction; LOC-362__comments.md L9; LOC-362__transformation-roadmap.md R-18

**Severity:** LOC-362 P1-08 P1; LOC-404 P1; Medium; LOC-361 hold with correction; LOC-362 R-18 Medium

**Full evidence:** 158 references in 31 files (129 colors.warning on 128 lines in 29 files, 24 colors.warningBg, 5 via c.warning at ManualBuilderScreen.js:164, CoachBriefCard.js:28, 35, Toast.js:60, 65); the check's 139 not reproduced; safety-adjacent on WeeklyCheckIn, GoalChangeSummary, NutritionEducation, ProgressPhotos, NotificationSettings. Lead required a warning-sites document and a confirmation before recolouring (L9); not produced; LOC-404 cancelled. // [F-316] colors.warning 128 refs in 29 files; colors.textMuted 1,318; <Button 449; <TouchableOpacity 389; captionTight/captionStrong 239; radius.full 110; literal icon sizes 421. Required: phase it (producer level first), drop the textMuted change, treat radius and press-feel as optional lanes, list warning sites on safety surfaces first. Planning constraint carried into the implementation plan. // [F-316] WorkoutSummaryScreen.js:1932. Ruling L9: textMuted stays #9C9C9C; producers first; radius and press feel are separate P2 lanes; every warning site on a safety surface stays warning and is listed before triage; effort bases P1-08, P2-03 to P2-06.

**State in the code:** none

## F-317 (b) Shared Button component, every screen with an action

**Problem:** The main button on most screens is a grey pill and only a rarely used style is solid amber, so "Start workout", "Done" and "Add this day" look no more important than "No thanks".

**Same problem also stated as:** Beside the shared Button there are about 20 local button implementations and 404 of 445 Button uses take the default variant, so emphasis is rarely differentiated; the tier names should also be verified before relying on them.

**Sources:** LOC-356__visual-craft-audit.md VC-01; LOC-362__transformation-roadmap.md P1-03 (Button hierarchy); LOC-398__description.md P1-03 / VC-01; LOC-353__baseline-inventory.md 3.6 Button variants; LOC-353__baseline-inventory.md 4 D148 verify Button tier names

**Severity:** LOC-356 VC-01 P0; LOC-362 P1-03 P1; LOC-398 P1 (VC-01 rated P0 by LOC-356, banded P1); LOC-353 A-05; R0171 none given

**Full evidence:** Button.js:57-70 buildVariants: primary = surface2 fill, border border, amber icon only; only emphatic is solid amber; about 28 of about 420 buttons solid; 449 <Button uses, 27 emphatic refs in 22 files, 66 no-variant sites, 40 test files reference Button. Built in LOC-398/LOC-427 (candidate 89678ce10 approved round 3, passed QA) and in combine commit 60e99d6a4, unmerged. Approved-Today.png ("Start workout"), Approved-Train.png ("Start workout"), Approved-Community.png ("+ New group") show a solid near-black ink button with white text and amber icon as the single main action, so the direction is confirmed and differs from the amber fill the combine branch built; but the audit finding is about the shared component on every screen (summary, check-in, goal set-up, meal plan, onboarding) and none of those is in the PNGs, so only partial cover: (b), not (a). // [F-317] Button variants emphatic 12, secondary 20, tertiary 9; 63 of 109 screens import Button. Approved-Coach.png ("View coaching review") and Approved-Nutrition.png ("+ Log food" solid ink with amber icon, "Scan" outlined) show one solid main button plus an outlined secondary on tab roots, which covers the main-action part there only; the local button duplicates on other screens are not shown.

**State in the code:** 60e99d6a4 (combine branch, unmerged); candidate 89678ce10 (earlier rejected f8361eb37); combine branch 60e99d6a4 (solid main button, LOC-398/427; candidate 89678ce10), built but unmerged; covers the main button, not the 20 local variants

## F-318 (b) Screens touched by the Button change (narrow phones and large text)

**Problem:** The Button change was not rendered at 360 dp width or at text scales 1.3 and 2.0, so narrow-phone and large-text layout is unchecked.

**Sources:** LOC-398__candidate-report.md AC-0.3 narrow phones and large text

**Severity:** none given

**Full evidence:** Only 412 dp at text scale 1.0, dark and light, in the existing harness; harness extension is LOC-406; lead accepted 412 dp only. Verification gap to close in the new build.

**State in the code:** 60e99d6a4 (combine branch, unmerged); candidate 89678ce10

## F-319 (b) Accent colour grammar (amber meaning)

**Problem:** Amber marks a selected chip, a drop-down, a highlighted card, a decline button, a selected tab and a badge, and outlines cards that are not actions, so colour no longer tells the lifter where the action is.

**Same problem also stated as:** Amber is referenced 1,203 times (84 of 109 screens) against the written rule that amber marks the one action per screen, which dilutes emphasis.

**Sources:** LOC-356__visual-craft-audit.md VC-02 Amber is asked to mean six things; LOC-401__description.md VC-02 (amber-outlined cards), C-9 and L7; LOC-353__baseline-inventory.md 3.4 Amber overused against one-action rule

**Severity:** LOC-356 VC-02 P1; LOC-401 P1

**Full evidence:** Chip.js:77, Card.js:107, Button.js:62; seen on onboarding training style, goal set-up, coach home, coach output, train plans, settings profile, community feed, summary. Proposal: amber fill = action, amber outline = selected only. Highlight's 3 dp left rule to be replaced by a 2 dp amber line; outcome "amber outlines on non-action containers: to zero". Approved PNGs use amber only for the tab indicator, play triangle, progress arcs and "+" icons, with no amber-outlined cards, so the direction is shown on six tab roots but not chips, drop-downs, onboarding, or the other listed screens. Partial: (b). LOC-401 cancelled. // [F-319] colors.primary 919, primaryBg 191, primaryFill 82; rule from D148, D174, D214. Approved-Coach.png and Approved-Nutrition.png use a solid ink main button with only a small amber "+" icon and a thin amber tab indicator, so tab roots show the restraint; the other ~100 screens are not shown, so partial and not (a).

**State in the code:** none

## F-320 (b) Secondary text size and cool accent colours

**Problem:** Reading copy is set in 13 px grey which is legal but tiring, and the blue and purple macro and chip colours appear nowhere else so look imported.

**Sources:** LOC-356__visual-craft-audit.md 2.3 Colour and surface (system diagnosis)

**Severity:** none given

**Full evidence:** theme.js:37-123; textSecondary #9E9E9E 7.25:1; blue "holds your size" chips (004) and purple fat macro (03-nutrition-diary). Approved-Nutrition.png (per the approved-screens note) shows protein, carbs and fat as thin bars, but I did not confirm the bar colours, and sub-text size is not verifiable by eye, so not (a).

**State in the code:** none

## F-321 (b) Card component and card treatments

**Problem:** Card styling drifts from screen to screen (padding, border weight and brightness, outlined stat tiles, icon-tile versus grouped list versus separate cards), making screens heavier and inconsistent.

**Same problem also stated as:** Cards use different padding, border brightness and layout from screen to screen, so the app lacks one consistent card language.

**Sources:** LOC-356__visual-craft-audit.md 2.4 Card and border language; LOC-362__transformation-roadmap.md P1-04 (cards); LOC-401__description.md P1-04 VC-08, VC-17; LOC-401__description.md P1-04 Risks (Accessibility); LOC-356__visual-craft-audit.md VC-08 Card treatment drifts per screen

**Severity:** LOC-356 none given (KEEP Card, REFINE); LOC-362 P1-04 P1; LOC-401 P1; P2 (confidence high)

**Full evidence:** Border widths 1 px 325 sites, 1.5 22, 2 12, hairline 4; nine literal radii; Card.js:84-107; 184 <Card> uses in 54 files; border 528 refs, borderSubtle 285. Fix: three treatments (quiet, group, highlight). Risk (R0965): removing edges could blur cards against the page in glare; control edges must keep 3:1; background-to-surface step 1.10 judged sufficient on renders only. Approved-Today.png and Approved-Train.png show one grey grouped surface card with hairline dividers and no per-card borders, which matches the "group" direction on those screens only; other screens and the contrast risk are not covered. LOC-401 cancelled. // [F-321] 001-HomeScreen evidence panel 12 dp padding and brighter border; 004 stat tiles outlined brighter; 03-nutrition-diary meal cards wrap full-width pills; Card.js:84-107. Proposal: three named treatments (quiet, group, highlight), complexity M. The approved PNGs use one borderless light-grey surface card (Approved-Today.png "Morning weight / Nutrition" card, Approved-Coach.png "Weekly check-in") plus hairline rows, which is consistent on the six roots only; sub-screens and dark theme are not shown.

**State in the code:** none

## F-322 (b) Selected state in chips, option cards, segmented control, history dot

**Problem:** There are three different ways of showing "selected" (amber tint and border, ink border, tint plus outline plus tick), and colour alone carries the state for colour-blind lifters.

**Same problem also stated as:** A selected item looks different on different screens (amber tint, white outline, or tint plus outline plus tick), so the lifter has to relearn what "selected" means. Selected chips and trained calendar days are shown by hue and a faint tint only, with no tick or dot for sighted users.

**Sources:** LOC-362__transformation-roadmap.md P2-02; LOC-356__visual-craft-audit.md VC-04 "Three grammars for selected"; LOC-354__accessibility-findings.md B-A12 (and K6, K11); LOC-361__independent-review.md 4 Spot-check 11 B-A12 selected chip has no tick

**Severity:** P2 (confidence high); LOC-354 B-A12 P3; LOC-361 spot-check "Holds"

**Full evidence:** Chip.js:74-80, 96-97; WindowChips.js:7-11; OptionCard.js; SegmentedControl.js; WorkoutHistoryScreen.js:1195-1224; 52 Chip importer files; grammars 3 to 1. Approved-Community.png shows one grammar for tab selection (bold label plus amber underline) but no chips or option cards, so only partial cover. // [F-322] Chip.js:77, WindowChips.js:7-11 (inkSelected), OptionCard on Goal setup. Seen on 037-BodyMetricsScreen, 030-FoodInsightsScreen (white outline), 083-SettingsProfileScreen, 04-meal-plan-weights (amber outline), 049-ProGoalSetupScreen. Proposal: one ink border plus tick (complexity S). No chips appear in the approved PNGs. // [F-322] Chip.js:74-80, 96-97 (amber fill, border and text, no tick; 1.32:1 text luminance contrast vs grey); WorkoutHistoryScreen.js:1195-1224 (tint 1.20:1, amber number, semibold 11 px). Colour-blind palette exists (theme.js:300-324) but is opt-in. Fix: leading tick on selected chips (one change in Chip.js), dot under trained days. Chip.js:126 and Chip.a11y.guard.test.js:38-39 must not be touched without a plan. No chips or calendar in the approved PNGs.

**State in the code:** none

## F-323 (b) Button and chip shapes

**Problem:** Buttons and chips are full pills, so a 48 dp button reads as a pill rather than a button (template look).

**Sources:** LOC-362__transformation-roadmap.md P2-04

**Severity:** none given

**Full evidence:** Button.js radius.lg 16 to md 10; chips full to md; 110 radius.full references; circles excluded; founder must see it (D53). Approved-Today.png, Approved-Train.png and Approved-Community.png show main buttons as rounded rectangles rather than full pills, but no chips are shown, so partial.

**State in the code:** none

## F-324 (b) Spacing tokens and layout rhythm

**Problem:** About 150 spacing values bypass the tokens, card padding is inconsistent, and vertical rhythm in forms is uneven with dead space in places.

**Sources:** LOC-356__visual-craft-audit.md 2.2 Spacing (system diagnosis)

**Severity:** none given

**Full evidence:** ~150 literal padding/margin/gap sites (outliers 14, 18, 20, 30, 38, 44, 90, 180); EvidencePanel 12 dp padding vs 16 elsewhere; label-to-field 5 dp vs field-to-label 50 dp (onboarding training style); hero-to-summary 5 dp vs 30 dp (043); 30 dp dead space below "More" (003); 40 dp gap on summary. Fix: one card padding (lg), a vertical-stack rule, sweep literal sites. Forms and summary are not in the PNGs.

**State in the code:** none

## F-325 (b) Icons across the app

**Problem:** Icons have no consistent size or tile style (635 icons, 421 with a literal size, four tile sizes and three tints for the same row type) and sit too close to labels or float against multi-line blocks.

**Same problem also stated as:** Icons are one stock family at ad hoc off-scale sizes (421 literal sizes versus 148 via tokens; 18, 15, 14, 13, 22 sit on no step of the 16/20/24/32 scale), which looks templated.

**Sources:** LOC-356__visual-craft-audit.md 2.5 Iconography; LOC-362__transformation-roadmap.md P2-05; LOC-353__baseline-inventory.md 3.2 Icon sizes off scale; LOC-353__baseline-inventory.md A-04

**Severity:** LOC-356 none given (KEEP set, REFINE); LOC-362 none given (A-04, VC-09); LOC-353 A-04 P2 (confidence high count, medium visual effect)

**Full evidence:** "Goal phase" chip icon touching label (onboarding training style), "Dietary needs" leaf (meal plan weights); sizes 22 (728 nodes), 16, 18, 14, 20, 24, 28; NavRow.js:108-111 tile; proposed Icon component with size roles. Approved PNGs use plain line icons in rows and tab bar but do not cover chips or multi-line blocks. // [F-325] 635 Ionicons uses in 163 files; sizes 18 x120, 16 x81, 14 x57. Approved PNGs show a consistent outline icon set on the tab bar and rows, but icon sizing and family across 100+ screens cannot be judged from six images; a family change needs D53 founder gate. Partial, not (a).

**State in the code:** none

## F-326 (b) Numeral lockup (sets, weights, figures)

**Problem:** There is no single numeral lockup (for example "72.5 kg x 8" in tabular SemiBold with a smaller grey unit) and the numeral and headline tiers are inconsistent.

**Sources:** LOC-362__transformation-roadmap.md P1-07 (numeral lockup, A-01)

**Severity:** none given

**Full evidence:** type.num() at :786; new roles numHero, numLg, numMd, numBody, numSm, unit; record wording must not be normalised (RecordLine.js:79-101). Built in LOC-399/LOC-493 (candidate e830ac4f3; changes requested then continued) and in combine commit 75e03cedd, unmerged. Approved PNGs show thousands separators ("17,192 kg lifted") and "180 kg x 20 reps" but not the logger or summary, so partial.

**State in the code:** 75e03cedd (combine branch, unmerged); candidate e830ac4f3

## F-327 (b) Typography roles

**Problem:** 72% of role references are 11 or 13 px, there is no real headline tier and deprecated caption roles are widely used, so the number or sentence that matters is not visibly first.

**Same problem also stated as:** Text is compressed into 11 to 13 px with almost nothing large, so key numbers and sentences are not visibly first and screens read as flat and "stale"; the tab-title size (32 px h1 versus the 40 px the direction doc labelled "kept") was also mislabelled. Over half of all text is 11 or 13 px grey, so the app reads small and tiring and the hierarchy flattens between card titles, row labels and descriptions.

**Sources:** LOC-362__transformation-roadmap.md P2-06; LOC-353__comments.md 2026-11-14T14:08 headline findings; LOC-353__baseline-inventory.md 3.3 Type hierarchy dominated by small text; LOC-353__baseline-inventory.md A-01; LOC-361__independent-review.md R-19; LOC-356__visual-craft-audit.md 2.1 Type (system diagnosis)

**Severity:** LOC-353 A-01 P1 (confidence medium); R-19 Low; others none given (R0037 also rolls up A-01 to A-06, which have their own rows)

**Full evidence:** theme.js:640-780; 239 captionTight and captionStrong references; 1,708 small-role sites to audit; fixed-width columns in logger and Diary; text-size law D103, D104; effort L, after P1-07. Approved PNGs show large heavy headings on six tab roots but not the rest of the app. // [F-327] 72% of role references at 11 or 13 px (1,708 of 2,360), 1.4% at 24 px or more; ScreenHeader.js:57 renders h1 32; BackHeader.js:66 title 17 px. Approved-Coach.png and Approved-Nutrition.png show large heavy ink titles ("Coach", "Nutrition"), bold section headings ("Your week", "Meals") and a very large "3,802" on the tab roots, so the new tab roots address this partly. Sub-screens, logger, dark theme and large-text behaviour are not shown, so partial and not (a). The R-19 labelling error was about the superseded LOC-360 direction; the new title size must simply be re-measured. // [F-327] Rendered census of 8,874 text nodes: 11 px 2,662; 13 px 1,878; 16 px 1,988; bodySm used 637 times vs body 167; eleven literal font sizes bypass tokens; hand-assembled weights beside roles. Fix: reading copy to 16 px, 11 px only for overlines and chart axes, type.num with tabular figures. The approved PNGs show larger body text on the six roots but are samples only.

**State in the code:** none (numerals LOC-399 piece 75e03cedd on combine branch does not cover type roles)

## F-328 (b) SetLockup test header comment

**Problem:** A test file header still describes the multiplication sign as having thin no-break spaces though the code now uses breaking spaces.

**Sources:** LOC-399__comments.md Reviewer round 1, finding 5 (nit)

**Severity:** Nit

**Full evidence:** SetLockup.test.js header versus U+2009 spaces in code. Open at cancellation; trivial comment fix.

**State in the code:** 75e03cedd (combine branch, unmerged); candidate e830ac4f3

## F-329 (b) Light theme and suppressed states for number formats

**Problem:** Light-theme renders and calm-mode, SCOFF, ED-flag and failed-read renders of the number changes were not made, and two baseline renders (WorkoutHistory 412 dp, LiftProgress 1.3) were missing.

**Sources:** LOC-399__candidate-report.md AC-0.4 and AC-0.5 (not rendered) and not-checked list

**Severity:** none given

**Full evidence:** Unit-colour contrast computed instead (dark 7.25, 6.57, 5.37; light 7.15, 7.47, 6.48); device-checklist steps 13 to 15 cover them; reviewer later said the light claim exceeded the evidence. Harness light pass covers only Today, Coach, Nutrition, Recovery, Consistency and VolumeHeatmap.

**State in the code:** 75e03cedd (combine branch, unmerged); candidate e830ac4f3

## F-330 (b) SetLockup colour inheritance

**Problem:** In renders the figure in the lockup paints black inside coloured tiles, suspected to be a render-tool artefact but not confirmed on a phone.

**Sources:** LOC-399__candidate-report.md AC-0.3 render note on black figures

**Severity:** none given

**Full evidence:** Converter writes #000 for exactly one node, the lockup figure, in the exercise page HTML and none at baseline; React Native normally inherits parent colour; device-checklist step 17 checks it. Needs a device confirmation.

**State in the code:** 75e03cedd (combine branch, unmerged); candidate e830ac4f3

## F-331 (b) Press feedback and animation systems

**Problem:** Taps feel different across the app (spring-scale on Button and PressableCard, plain opacity dip on 389 TouchableOpacity uses, 66 raw Pressables), and two animation libraries coexist.

**Same problem also stated as:** Taps feel inconsistent because one card springs while the next fades: 389 opacity-dip TouchableOpacity and 66 raw Pressable uses beside spring-scale PressableCard and Button.

**Sources:** LOC-353__technical-assessment.md P-5; LOC-362__technical-improvement-assessment.md T-15; LOC-362__transformation-roadmap.md P2-03; LOC-353__baseline-inventory.md 3.6 Two press feedback models; LOC-353__baseline-inventory.md A-05

**Severity:** LOC-353 P-5 none given (see A-05); LOC-362 T-15 P2 (A-05, P-5); P2-03 none given; LOC-353 A-05 P2 (confidence medium)

**Full evidence:** Reanimated 4.1 in 19 files, RN Animated in 20 files; useNativeDriver true at 23 sites versus 3 false (YearOfLiftsScreen.js:678, ExerciseSection.js:109, RestTimer.js:457); 389 TouchableOpacity in 44 screens and 72 components; risks around hitSlop, nested gestures, Reanimated inside FlashList. Separate P2 lane (L9), effort L. Feel is not visible in static PNGs. // [F-331] PressableCard.js header (D65 canonical physics); 44 screens and 72 components import TouchableOpacity; 12 screens import Pressable. Proposal: one Tappable primitive with reduce-motion and 48 dp target. Interaction behaviour cannot be seen in a static PNG.

**State in the code:** none

## F-332 (b) Navigation transitions

**Problem:** The app uses a JavaScript-driven card stack with custom transitions on several screens, which may drop frames on mid-range phones and feel less native.

**Sources:** LOC-353__technical-assessment.md A-19; LOC-353__technical-assessment.md P-3; LOC-362__technical-improvement-assessment.md T-14; LOC-362__transformation-roadmap.md P3-03

**Severity:** LOC-353 A-19 P3 (confidence low); P-3 none given; LOC-362 T-14 P3; P3-03 none given

**Full evidence:** RootNavigator.js:237-238, 320-405; @react-navigation/stack not native-stack; custom opacity+scale interpolator on ActiveWorkout, WorkoutSummary, Plan/Routine/Exercise detail and three Community screens; native driver unverified; native-stack needs founder dependency approval and the D23 checklist; do only if the P1-01 measurement shows dropped frames. Unmeasured.

**State in the code:** none

## F-333 (b) Loading, empty and error states (all screens)

**Problem:** It is not known whether each screen has distinct loading, empty and error states; only counts were taken.

**Sources:** LOC-353__technical-assessment.md 5.3 Error and loading coverage

**Severity:** none given

**Full evidence:** logError in 56 screen files; ScreenBoundary on every route; Toast 86 importers, AppAlert 63; Skeleton in 61 files; per-screen quality not audited and left for visual lanes. No error, empty or offline state appears in the approved PNGs (Community shows only a blank area under its rows).

**State in the code:** none

## F-334 (b) Navigation / duplicate route registration

**Problem:** 23 routes are registered in two to four stacks (38 extra registrations), so any new outbound link from a shared screen must be added to every hosting stack, which is an upkeep and bug risk.

**Sources:** LOC-353__baseline-inventory.md 1.3 item 2 Duplicate route registrations; LOC-353__baseline-inventory.md Part B navigation frame duplicate registration

**Severity:** none given

**Full evidence:** RootNavigator.js:510-513, 586-599, 629-636, 660-669, 690-696; five injuries-and-limitations routes (HowYouTrain, HowYouTrainAdd, TrainingConsiderations, SettingsWorkout, AvoidedMovements) sit in four stacks each. Tests sweep the closure (capabilityRoutesReachable.test.js, coachStackBatch4.test.js). Deliberate so Back returns to the originating tab, so the fix is to centralise registration in the rebuilt six-tab navigator.

**State in the code:** none

## F-335 (b) Navigation, duplicate doors to the same destination

**Problem:** Many destinations have several doors (plan library, nutrition targets, injuries, start workout, weekly check-in, community privacy), which breaks the "one door per screen" rule and gives the same place different back stacks.

**Sources:** LOC-354__journey-audit.md B-J11-2

**Severity:** P2

**Full evidence:** Plan library: PlansScreen.js:2020, 1611; HomeScreen.js:2767, 2796; PlanUpdateScreen.js:614; ConsistencyScreen.js:149. Nutrition targets: YouScreen.js:481; DiaryScreen.js:1795, 1977; HomeScreen.js:2340; FoodSearchScreen.js:1242; MealPlanScreen.js:485; FoodInsightsScreen.js:152; WeeklyCheckInScreen.js:1345; CoachOutputScreen.js:3091. Injuries: PlansScreen.js:1999; HomeScreen.js:2319; WorkoutSummaryScreen.js:2023, 2068. Fix: keep contextual doors, make destination and back behaviour identical. The new design shows "Injuries & limitations" on both Train and Coach, so duplicate doors persist.

**State in the code:** none

## F-336 (b) Navigation / tab naming (Coach tab internal ids)

**Problem:** The tab labelled Coach has route ProfileTab and root YouScreen (internal ids kept for deep links), and the removed Progress tab's rows now sit inside Coach and Train, which is confusing for designers and maintainers.

**Sources:** LOC-353__baseline-inventory.md 1.3 item 5 Coach tab internal naming

**Severity:** none given

**Full evidence:** The premise (Progress tab removed and its rows folded into Coach and Train, decision D231) is overtaken by the founder's new direction: all six approved PNGs show six tabs Today, Train, Nutrition, Progress, Community, Coach, with a dedicated Progress screen (Strength, Personal best, Bodyweight, Photos, Recovery). The tab map is rebuilt, so this naming note is dropped. Reviewer should still keep deep-link id compatibility in the rebuild. // BUILDER CHECK: downgraded from (c) to (b). The six-tab design does replace the five-tab map, but the tab labelled Coach still has an internal route and screen name (ProfileTab, YouScreen) that do not match its label, so the naming and deep-link compatibility must be dealt with when the tabs are rebuilt.

**State in the code:** none

## F-337 (b) Tab root headers, Settings door and gear

**Problem:** Settings has exactly one door (on Coach), so it is two taps from four of five tabs and trailing header controls differ per tab; the proposed fixes were a gear on every root or an initial or photo circle, which was criticised as an account idiom and as removing working doors.

**Same problem also stated as:** Settings had a single entry point (on Coach, two taps from the other tabs) and the right-hand header buttons differed on every tab; the proposed one-door fix would also have removed Nutrition Trends, Community Search, Activity and Messages (with their unread dots) without saying where they move. Settings has exactly one door, reachable only from the Coach tab, so a user on Nutrition who wants kJ, an allergy or the meal reminder time must go to Coach, then Settings, then the row (3 to 4 taps). The first draft removed three working buttons (Trends, Activity, Messages) and would have passed for a template app with the logo covered.

**Sources:** LOC-361__independent-review.md R-15 Medium: an initial circle as the Settings door; LOC-362__comments.md L6; LOC-362__transformation-roadmap.md P1-09 (Settings door and trailing controls); LOC-362__transformation-roadmap.md R-04, R-15; LOC-361__independent-review.md R-04 High "one door to Settings removes three working doors"; LOC-405__description.md P1-09 / L6, L16, L20, R-04, R-15, VC-10, B-J12-1, B-J11-6 (one header idiom); LOC-354__journey-audit.md B-J12-1; LOC-361__independent-review.md 4 Spot-check 12 B-J12-1 Settings has one door; LOC-362__executive-assessment.md The first design draft failed review (Identity, removed buttons)

**Severity:** LOC-361 R-15 Medium; LOC-362 L6 none given; P1-09 none given (B-J12-1, B-J11-6, VC-10); R-04 High, R-15 Medium; R-04 High; P1-09 P1; B-J12-1 P1 (confidence medium-high); R0525 none given (holds)

**Full evidence:** Contradicted by the founder's new direction: the approved-screens note records "No header buttons or settings gear on any tab root" and "The only Settings entry is a text link on the coaching plan heading (no gear)" (Approved-Coach.png per that note). I opened Approved-Today.png, Approved-Train.png and Approved-Community.png and each shows only a bold title (and date on Today) with no gear, initial circle or trailing icon. Ruling L6 (gear on every root) is therefore not carried. The working doors the review wanted kept (Trends, Activity, Messages) are present as rows ("Messages >", "Notifications >" on Community, "View trend" on Progress). The underlying "Settings is deep" discoverability concern is dropped by founder choice. // [F-337] Dropped because the founder's new direction removes the surface being fixed. Approved-Nutrition.png, Approved-Coach.png and Approved-Community.png (opened) have no header buttons or gear on any tab root; Trends is now a "Nutrition trends >" row and Nutrition has a "Nutrition settings >" row; Coach has a text "Settings >" link on the coaching plan heading; Community has "Messages >" and "Notifications >" rows. Build 10 (LOC-405) was cancelled on 26 Nov 2026, never started. Old evidence: DiaryScreen.js:1849-1859, CommunityHubScreen.js:794-830, ScreenHeader.js, HeaderAction.js:26, YouScreen.js:346-358. Residual to keep from R-04: the unread dot and badge on Messages and Notifications must still appear on the new rows, and Community Search is not visible in the PNG (Browse open groups has a search icon only). // [F-337] YouScreen.js:346-358; SettingsScreen.js:26-147. Approved-Coach.png shows the only "Settings >" entry as a text link on the "Your coaching plan" heading (no gear) and Approved-Nutrition.png shows a "Nutrition settings >" row, so nutrition settings get a door on Nutrition. What those rows open, and the other tab roots, are not shown, so partial and not (a). // [F-337] Corrected by L6 and L7 in the direction doc (every working button stays). Approved PNGs have no header buttons; Approved-Nutrition.png has a "Nutrition trends >" row and APPROVED_SCREENS lists "Messages >" and "Notifications >" rows on Community and "View trend" links, so the doors appear to exist as rows, but whether Activity has an equivalent is not shown. Carried over to check that no working door is lost.

**State in the code:** none

## F-338 (c) ScreenHeader on Today and Train (V mark with gear)

**Problem:** ScreenHeader draws the V logo only when no right-hand control is given, so adding a gear naively would drop the V from Today and Train.

**Sources:** LOC-405__description.md P1-09 What and why (V mark and gear), Depends on

**Severity:** none given

**Full evidence:** ScreenHeader.js:64-65; L16 required the V and gear drawn together. Dropped: the feature this guards (a header gear) does not exist in the new design; Approved-Today.png and Approved-Train.png show plain "Today" and "Train" titles with no V mark and no gear. LOC-405 cancelled.

**State in the code:** none

## F-339 (b) Train tab, block advisor card

**Problem:** The long block advisor card can sit between the plan card and Recent sessions and dominate the screen when a block decision is active.

**Sources:** LOC-354__journey-audit.md Tab root walk, Train block advisor

**Severity:** none given

**Full evidence:** PlansScreen.js:1637-1919. Approved-Train.png shows no advisor card (active programme, 8-segment week bar, workouts card, Start workout, Manage programme rows), but its sample is a no-decision state, so the active-decision layout is unshown.

**State in the code:** none

## F-340 (b) Train tab, plan card and recent sessions

**Problem:** The plan card stacks four near-redundant counters, copy is a lowercase fragment, status words differ from other screens, only the first recent-session card has "Repeat", and "Start next workout" is named differently from Home's "Start workout"; at 200% text the main button clips.

**Sources:** LOC-739__visual-sweep.md 015 Plans (Train)

**Severity:** none given

**Full evidence:** "4 workouts / Week 2 of 6 / 1 of 4 sessions / Upper A is next"; "30 sets logged across 12 muscles · no muscle with too few sets"; legend "Low/Steady/Growing/Very high" vs "Holds your size"; "Active" vs "Active plan"; at 200% text primary clipped to "Start next worko" with the icon outside. Approved-Train.png shows "Week 3 of 8" with "4 workouts per week" and a segment bar, and a button labelled "Start workout" (same as Today), which covers the counters and naming parts; recent sessions, status vocabulary and 200% text clipping are not shown, so partial: (b).

**State in the code:** none

## F-341 (b) Community tab (non-members and members)

**Problem:** Non-members see two join doors on the same screen (hero plus join row) and a pitch and privacy receipt before an empty feed; members see notices stacked above the feed.

**Sources:** LOC-354__journey-audit.md B-TAB-COMM-1

**Severity:** P3

**Full evidence:** CommunityHubScreen.js:946, 966, 1067, 851-896, 901-931. Approved-Community.png shows the Groups sub-tab only (a "Train with others" pitch, "+ New group", "Browse open groups", Messages, Notifications), not the non-member Feed state, so not (a).

**State in the code:** none

## F-342 (b) Community tab, remembered segment

**Problem:** The Community segment is remembered per device, so a notification tap may land on a remembered segment rather than the feed.

**Sources:** LOC-354__journey-audit.md B-TAB-COMM-2

**Severity:** P3

**Full evidence:** CommunityHubScreen.js:100-101 (HUB_SEGMENT_KEY), 273-302; INFERRED, NOT DETERMINED for notification arrivals. Approved-Community.png shows four sub-tabs (Feed, People, Groups, You) so the remembered-segment rule must be re-specified for them.

**State in the code:** none

## F-343 (a) Community hub (053-CommunityHubScreen-feed)

**Problem:** The solid amber segmented control competes with the primary action and the header has three square icon buttons.

**Sources:** LOC-356__visual-craft-audit.md 4 Community hub

**Severity:** none given

**Full evidence:** Approved-Community.png: the sub-navigation is four plain text tabs (Feed, People, Groups, You) with a thin amber underline under the selected one ("Groups") and no filled amber control, and the title row "Community" has no icon buttons at all; the one main action is a solid ink "+ New group" button. So both halves of this finding (solid amber control, three square header icons) are gone on that screen.

**State in the code:** none

## F-344 (b) Community hub, styling and links

**Problem:** The segmented control has three different styles across screens, links look like plain text, the Groups tab looks unfinished, and the filter row and profile card are inconsistent.

**Sources:** LOC-739__visual-sweep.md 053 CommunityHub

**Severity:** none given

**Full evidence:** amber fill here, grey fill on 006/038, outlined chips on 005; "Find people" plain bold; "MY GROUPS" caption card; "Following / Newest first" looks like a list item; "My profile" card has no chevron; default and feed renders identical. Approved-Community.png shows one tab style and chevron rows ("Browse open groups >", "Messages >") on the Groups tab, but the other tabs (Feed, People, You) and the other screens that used segmented controls (006, 038, 005) are not shown, so partial.

**State in the code:** none

## F-345 (b) Community join

**Problem:** The disabled "Create profile" button gives no hint which field is missing, section title style differs, chips wrap raggedly, and copy sounds AI-written.

**Sources:** LOC-739__visual-sweep.md 054 CommunityJoin

**Severity:** none given

**Full evidence:** "Where do you train?" big sentence title vs caps overlines; "Not now" bare text inside gym card; "What do you train for?" chips one per line; "discover relevant local connections"; "What is shared" plain-bold link. Join flow is not in the PNGs.

**State in the code:** none

## F-346 (b) Community compose

**Problem:** Compose uses all-caps labels, wraps the Post button in its own card, styles "What is shared" as plain bold text, and stacks two explanations under the audience chips.

**Sources:** LOC-739__visual-sweep.md 013 CommunityCompose

**Severity:** none given

**Full evidence:** PREVIEW, CAPTION, WHO CAN SEE IT; counters "0 of 280". Compose is not in the PNGs.

**State in the code:** none

## F-347 (b) Share card

**Problem:** Share-card section labels are all caps unlike elsewhere, "Full screen" wraps in a segmented control, a row shows raw "None", template tiles are small grey placeholders, and two full-width main buttons plus social glyphs make "Share image" look dim.

**Sources:** LOC-739__visual-sweep.md 006 ShareCard

**Severity:** none given

**Full evidence:** BACKGROUND, FORMAT, "QUOTE OR CAPTION" row shows "None"; "Share image" and "Post to Community" both full-width; "Could not build the preview" likely a web-render artefact. Share card is not in the PNGs.

**State in the code:** none

## F-348 (b) Community error copy (post offline, moderation permission)

**Problem:** Error messages are repetitive or misleading: the offline post says "now / just now / moment" three times, and a moderators-only block says "This is not available right now", which sounds temporary.

**Sources:** LOC-739__visual-sweep.md 014 CommunityPost (offline); LOC-739__visual-sweep.md 067 CommunityModeration

**Severity:** minor (both)

**Full evidence:** "This is not available right now" + "could not open this post just now. Try again in a moment."; same "not available right now" string for "only open to moderators". Offline state is harness-expected. No error copy appears in the PNGs.

**State in the code:** none

## F-349 (b) Community empty states (activity, conversations, followers, connections)

**Problem:** The empty-state card runs to the left screen edge on these Community screens (the same misaligned card is shared by 10 screens).

**Same problem also stated as:** The empty-state card on several screens runs edge to edge with no side margin, and on Food search the tab labels may also render as a tall vertical list. The shared empty-state card runs to the screen edge and empty states look broken.

**Sources:** LOC-739__visual-sweep.md 060 CommunityActivity; LOC-739__visual-sweep.md 072 CommunityConversations, 075 CommunityFollowers, 076 CommunityConnections; LOC-356__visual-craft-audit.md 4 Sampled sweep "Add to lunch and Goal setup"; LOC-739__visual-sweep.md 026 FoodSearch (Add to Lunch); LOC-739__visual-sweep.md 031 MyRecipes; LOC-739__visual-sweep.md 059 CommunitySearch; LOC-739__visual-sweep.md Pattern H empty-state card full-bleed and broken-looking empty states

**Severity:** none given

**Full evidence:** Pattern H (fourth: 026/031/059/060); harness-empty. Approved-Community.png shows a blank area under the rows rather than an empty-state card, so the shared card is not shown; fix the shared component. // [F-349] Same defect on 026, 031, 059; LOC-739 sweep reports the full-bleed empty card on 11 screens as a real defect (LOC-356 source gives a 12 dp margin, verify on device). Food search tab labels as a vertical stacked list (Recent/Suggested/Favourites/Often/More) is UNSURE and likely a web artefact. R0483 also records a full-width outlined "Adjust training plan" pill in the middle of the Goal setup form (049-ProGoalSetupScreen), a separate small defect for the Goal setup owner. Community search also has its field nested inside another card. None of these screens is in the approved PNGs. // [F-349] 11 plus 6 screens; 026, 031, 059, 060, 065, 070, 072, 075, 076. Approved-Community.png has a large empty area below its rows with no empty-state card, but it is not an empty state of the same kind.

**State in the code:** none

## F-350 (b) Community gym or dimension page

**Problem:** The header name is repeated as the card title, an overline sits alone in its own card with the empty state separate, copy says a vague "this", and it shows "0 lifters".

**Sources:** LOC-739__visual-sweep.md 061 CommunityDimension

**Severity:** none given

**Full evidence:** "Ironworks Gym, Leeds"; "PEOPLE"; "When other people choose this"; harness-empty; also shows the full-bleed empty card pattern. Not in the PNGs.

**State in the code:** none

## F-351 (b) Community board

**Problem:** The board repeats its header as an overline, stacks six filter chips from three groups one per line without group labels, and shows a full-bleed empty card.

**Sources:** LOC-739__visual-sweep.md 062 CommunityBoard

**Severity:** none given

**Full evidence:** "Ironworks Gym, Leeds" + "IRONWORKS GYM, LEEDS"; harness-empty; chip stacking may be a web artefact (UNSURE, likely real). Not in the PNGs.

**State in the code:** none

## F-352 (b) Community group page

**Problem:** The group page has no group name, shows "0 members · open" with a lowercase enum, and a lone Join button.

**Sources:** LOC-739__visual-sweep.md 063 CommunityGroup

**Severity:** none given

**Full evidence:** 063 render; harness cannot fetch the group. Approved-Community.png shows the Groups list entry only, not a group page.

**State in the code:** none

## F-353 (b) About 10 screens plus 11 empty states (sweep patterns F, G, H)

**Problem:** Disabled main buttons give no reason or a far-away one (about 10 screens), competing main actions sit side by side (about 10), and empty-state cards run to the screen edge (11).

**Sources:** LOC-739__findings.md Elsewhere: greyed-out main button, competing actions, empty states to screen edge

**Severity:** none given

**Full evidence:** Findings bullet 6; sweep patterns F, G, H; rest of sweep written into parked pieces (header, prompts, cards). The approved PNGs show one main action per screen, which supports the direction, but the screens affected are not shown.

**State in the code:** none

## F-354 (b) Shared label lookups and automated guards

**Problem:** Internal names (stored values, muscle keys, goal keys) can reach the screen, and no automated test fails the build when they do.

**Same problem also stated as:** No automatic test checks user-visible words for internal names, repeated text or cut-off text, and each fix was checked against its own claim rather than the whole screen, so defects such as "Moderat" cut off slipped through.

**Sources:** LOC-739__plan.md Piece 3 same faults across the app at source; LOC-739__findings.md Why our own checks let this through

**Severity:** none given

**Full evidence:** Nutrition-key label lookup (nutritionEngine.js PHASE_LABELS) at HomeScreen.js:970; muscleDisplayName at every `MUSCLE_DISPLAY_NAMES[m] // m` site; split labels for training-style and goal keys. Guards: label-table completeness for VALID_CALS, VALID_PERF_AT_LOAD, VALID_GOALS and muscle keys; render-text guard; lint rule on `X[k] // k` / `?? k`. Proposed, not built. // [F-354] Only the text half of audit VC-16 was scheduled; fate list: VC-16 text built (LOC-400), VC-16 layout to P1-14 (stage 3, no task), VC-06 hyphen built (LOC-493), VC-10 heading to P1-09 / LOC-405 parked, VC-05 scan card to P1-05 / LOC-402 parked, summary 13 to 16 px not built, B-J13-* to P1-14 / P2-15. Plan adds render-text guards and independent visual QA.

**State in the code:** VC-16 text in combine branch LOC-407 7df1225b0 (six small faults, built but unmerged); the guard itself none

## F-355 (b) Community / automatic session posts

**Problem:** Automatic session posts are on by default for everyone (after one confirmation), a privacy-default risk for a community that includes minors and ED-sensitive users.

**Sources:** LOC-353__baseline-inventory.md Part B 3 Community automatic posts default on

**Severity:** none given

**Full evidence:** src/lib/community/firstPost.js:1-22; SettingsCoachingScreen.js:147; D194 addendum 2: the first post waits for a "Share this session?" confirmation (fail-closed) and calm mode stops automatic posts. INFERRED framing. Consent and settings screens are not in the PNGs.

**State in the code:** none

## F-356 (b) Community / automatic posts under ED flag

**Problem:** The server-side migration that withholds automatic Community posts under an open ED flag is written but held, so the safeguard is not yet in force on the server.

**Sources:** LOC-353__baseline-inventory.md 4 D228 Q1-C automatic posts withheld migration HELD

**Severity:** none given

**Full evidence:** REG 12308-12335 (D228 Q1-C / Q3-A); highest written migrate_203, 202 written not applied, 049 HELD; CM banner on cloud migrations. Server-side, outside the visual design.

**State in the code:** none

## F-357 (b) Community / messages and group chat

**Problem:** Direct messages are polled on focus and group chat every 20 seconds with no realtime, so conversations feel laggy.

**Sources:** LOC-353__baseline-inventory.md Part B 3 Community messaging polled, no realtime

**Severity:** none given

**Full evidence:** CommunityConversationScreen.js:1-25; CommunityGroupChatScreen.js:1-20; by design ("No realtime anywhere in this campaign"); INFERRED effect. Kept as a low-priority fix; the Messages row in Approved-Community.png shows no change to the mechanism.

**State in the code:** none

## F-358 (b) Community / retired Partners feature

**Problem:** The Partners feature is retired but invite links still land on the Community tab with the code ignored, and the PARTNER_CHEER category is retained, leaving dead paths.

**Sources:** LOC-353__baseline-inventory.md Part B 3 Dormant Partners

**Severity:** none given

**Full evidence:** RootNavigator.js deep-link block; CommunityHubScreen.js:57-59. Cleanup item; approved Community screen has no Partners surface.

**State in the code:** none

## F-359 (b) Community / moderation appeals and gyms data

**Problem:** No in-app appeal or statement-of-reasons surface was seen for moderation, and a large offline UK gyms dataset (8.5 MB) sits in the repo while the client only calls server functions.

**Sources:** LOC-353__baseline-inventory.md Part B 3 Community gaps (appeals, gym dataset)

**Severity:** none given

**Full evidence:** CommunityModerationScreen.js:1-20; data/gyms/uk-gyms.v1.jsonl.gz, ATTRIBUTION.md; src/lib/gyms/index.js:1-30; expo-location package.json:106. INFERRED; not searched exhaustively. Moderation is not in the PNGs.

**State in the code:** none

## F-360 (b) HomeScreen.d231Today tests

**Problem:** This 41-test suite failed 29 tests under load and also when run alone on the baseline for an unexplained reason, so it is a flaky test that makes the declared test set exit non-zero.

**Sources:** LOC-400__comments.md Lead ruling 4 and QA round 1 and 2 notes, HomeScreen.d231Today

**Severity:** none given

**Full evidence:** Alone at candidate 41 of 41; alone at baseline 942a44e0d 29 of 41; in the declared set 14 to 19 under load (29 failed of 144); failure `REGION.todayLineText(tree)` received null at HomeScreen.d231Today.test.js:1179; 20 s timeouts in the builder's full run. Lead carries the unexplained baseline failure to LOC-303 as a test-stability item. The Today layout is being redesigned, so the suite is rewritten anyway, but the flake cause must be understood.

**State in the code:** none

## F-361 (b) Workout logger, set well and tick pressable area

**Problem:** Nobody confirmed that the 44 dp weight box and the small 28 dp visible tick really give a 48 dp tappable area, so a lifter with large fingers may miss.

**Sources:** LOC-355__competitive-benchmark.md C-10

**Severity:** LOC-355 C-10 P2

**Full evidence:** touchTarget.minimum = 48 (layout.js:12); well 44 dp (SetRow.js:107), tick column 48 dp (SetRow.js:575), visible tick 28 dp (SetRow.js:108). The source itself notes that the accessibility audit (B-A6, Appendix 2a) later computed well and tick at 48 effective, so this may be a verification gap rather than a defect. Proposal: source-level guard test plus device pass at maximum text; confidence low to medium. Logger is not shown in any approved PNG so not (a).

**State in the code:** none

## F-362 (b) Exercise page records tiles and records list at 360 dp and 2.0x text

**Problem:** At the smallest phone width and double text size, a record tile's text could not wrap and spilled out of its box, and the icon, set and date in a records row overlapped.

**Sources:** LOC-399__candidate-report.md AC-0.3 renders: findings in earlier candidate

**Severity:** none given

**Full evidence:** Fixed in LOC-399 candidate commit 96a9507d (breaking thin spaces; ExerciseDetailScreen.js records-list row stacks from 1.3x text); overflow count equal or lower than baseline on all 72 render pairs; at 360 dp and 2.0 the candidate had 2 overflows versus baseline 3; remaining overflows are harness artefacts or existing (Year of Lifts story-card strips, one exercise name, a Community label). Built but unmerged: LOC-399 numerals is on the combine branch as 75e03cedd, but this register cannot confirm 96a9507d is inside it. Exercise detail screen not shown in the approved PNGs (Progress shows only a Personal best card), so not (a).

**State in the code:** 75e03cedd (combine branch, LOC-399 numerals, built but unmerged); candidate 96a9507d / e830ac4f3 (unconfirmed inclusion)

## F-363 (b) Render and device verification coverage (check-in light theme, 360 dp, large text, Continue card, body-fat step, plan-build fades, quick-start path)

**Problem:** Several screens and states touched by the small fixes cannot be drawn by the preview tool, so they were checked only by calculated contrast and still need a real-phone and integrated-tree check.

**Sources:** LOC-400__candidate-report.md "Still unrendered, stated plainly" (AC-0.3 and AC-0.4)

**Severity:** none given

**Full evidence:** Harness fixed at 412 by 915 window and font scale 1 (treeToHtml.js:829, :833; mockPreamble.js:477); LIGHT_SCREENS at scripts/paper-render/paper-render.test.js:940 excludes WeeklyCheckInScreen. Lead ruling 1: not waived; carried to LOC-406 to render on the integrated tree before the founder's visual gate and kept on the device checklist (steps 1 to 5, 11 to 18, 25 to 34). Check-in, onboarding and quick start are not in the approved PNGs. LOC-400 candidate 6e16d601f approved by reviewer and QA; combine 7df1225b0.

**State in the code:** 7df1225b0 (combine branch, LOC-400 six small faults, built but unmerged); candidate 6e16d601f

## F-364 (b) Code comments (Chip.js, haptics.js)

**Problem:** Two code comments about accessibility settings say the opposite of what the code does, which could mislead the next engineer.

**Sources:** LOC-354__accessibility-findings.md B-A14; LOC-362__transformation-roadmap.md P1-02 (B-A14); LOC-400__description.md B-A14 stale comments

**Severity:** P3 (LOC-354 B-A14, LOC-362 P1-02, LOC-400)

**Full evidence:** Chip.js:36-45 says AX-05 removed the 1.3 cap but Chip.js:45 re-applies fontScaleCaps.chrome (1.3); haptics.js:14-19 describes an old coupling between haptics and reduced motion while code at :27-30 keeps them separate. Fixed in LOC-400 candidate 6e16d601f (comments rewritten; pinned by placeholderAndCommentFacts.guard.test.js); LOC-400 is part of combine commit 7df1225b0 (six small faults). Built but unmerged. Source code, not a screen, so the PNGs are irrelevant.

**State in the code:** 7df1225b0 (combine branch, built but unmerged); candidate 6e16d601f

## F-365 (b) TextField "well" variant border (Community moderation, group create)

**Problem:** The outline of the well-style text box is almost invisible against the background, so users cannot see where to tap.

**Sources:** LOC-354__accessibility-findings.md C9

**Severity:** none given

**Full evidence:** TextField.js:154 borderSubtle on background = 1.43 / 1.22 (bar 3.0); used by CommunityModerationScreen.js:546 and CommunityGroupCreateScreen.js:113. Computed. Approved-Community shows no text field, so not (a).

**State in the code:** none

## F-366 (b) Test coverage, contrast guards

**Problem:** The automatic contrast checks only cover text on five dark backgrounds, not the brand, success, error and warning colours, border colours or any real in-use combination, which is why contrast failures got through.

**Sources:** LOC-354__accessibility-findings.md Appendix 1a note on tests

**Severity:** none given

**Full evidence:** src/styles/__tests__/theme.test.js:141-180 (textPrimary/Secondary/Muted on five dark surfaces) and :242-458 (AY-2 on-tint inks, light blocks). Not pinned: C1-C6, C9. New design is light theme, so the guard must be extended to light surfaces too.

**State in the code:** none

## F-367 (b) Test coverage, touch target and large-text guards

**Problem:** No automatic test checks that icon-only dismiss buttons, calendar cells or segmented controls reach the minimum size, or that the logger row survives double text size, and there is no on-device evidence.

**Sources:** LOC-354__accessibility-findings.md Appendix 7 (unpinned items)

**Severity:** none given

**Full evidence:** Chip and Stepper guards cover two components only; no test renders the row at fontScale 2 (inferred from greps of test names). Proposal in B-A8: guard test for icon-only Pressables.

**State in the code:** none

## F-368 (b) Accessibility, colour-blind palette

**Problem:** The colour-blind-safe palette is switched off by default, so most colour-blind users see the standard palette where amber and gold are hard to tell apart.

**Sources:** LOC-361__independent-review.md 6 Colour-vision table is opt-in

**Severity:** none given

**Full evidence:** B-A12, K16; theme.js:305-340. The approved PNGs use ink plus amber on white; amber and any gold-like record colour appear, but no palette setting or colour-blind view is shown, so this is not (a).

**State in the code:** none

## F-369 (b) Colour-blind simulation coverage (tritanopia, record colour)

**Problem:** The test for telling colours apart does not cover tritanopia, and the earlier record colour was only barely distinct from warning under it, so the new record colour's tritanopia result is unknown.

**Sources:** LOC-404__description.md P1-08 Risks (tritanopia)

**Severity:** none given

**Full evidence:** Earlier candidate #E8D7A8 was 4.5 deltaE00 from warning under tritanopia; proposed colour's figure "not computed here"; review section 6; Machado 2009 severity 1.0 simulation required in theme.test.js. Lead note: record the tritanopia figure in the test notes; a record is always carried by the flag or ring as well as any hue. LOC-404 never started and was cancelled as superseded.

**State in the code:** none

## F-370 (b) Button selection haptic tied to the primary variant (PlansScreen "Got it" and 21 other buttons)

**Problem:** Demoting buttons from the main style to secondary silently dropped their tap vibration, against the rule that no existing haptic is removed, and a nearby code comment now says the opposite of what happens; recolouring primary could also move or lose the success tick and haptic.

**Sources:** LOC-398__description.md P1-03 Risks (functional); LOC-398__comments.md Reviewer round 1, Blocking 1 (AC-0.8)

**Severity:** Blocking (reviewer round 1)

**Full evidence:** Button.js:30-31 ties the success tick and selection haptic to variant primary; report said "none removed" while 11 primary-to-secondary and 11 none-to-secondary buttons no longer tick; PlansScreen.js:1878-1890 "Got it"; comment at PlansScreen.js:1883-1884 says Button primary fires its own selection() tick while the button is now secondary. onPrimary on primaryFill is 7.34:1. Reviewer asked for a producer fix making the tick independent of tier (without adding ticks to previously silent buttons), a failing test and the comment correction, or a recorded lead ruling; the outcome in later rounds is on LOC-427 and not in these files, so whether the combine commit 60e99d6a4 resolves it is unconfirmed. Haptics cannot be seen in a PNG.

**State in the code:** 60e99d6a4 (combine branch, built but unmerged; resolution of the blocking item unconfirmed); candidate 89678ce10

## F-371 (b) Suppressed states, target sizes, colour-only cues, interaction counts (LOC-398 solid main button)

**Problem:** The button change was not checked under calm mode, positive SCOFF, an open eating-disorder flag or a failed safety read, and 48 dp targets, colour-not-the-only-cue and tap counts were not re-measured.

**Sources:** LOC-398__candidate-report.md AC-0.5, AC-0.6, AC-0.7, AC-0.9 and "what was not checked"

**Severity:** none given

**Full evidence:** "Which buttons stay visible under those states was not re-checked per screen"; AC-0.6 "no size or padding changed; not re-measured"; AC-0.7 relies on fill versus edge and position; not checked on iOS or any phone. ED gates themselves untouched. Safety states are not in the approved PNGs, so this verification must be redone on the new design.

**State in the code:** 60e99d6a4 (combine branch, built but unmerged); candidate 89678ce10

## F-372 (b) Onboarding training-focus step, provisional calorie line

**Problem:** A "Provisionally about N kcal a day" figure shows on the focus step before full targets exist, and nobody checked whether the eating-disorder safety gate hides it.

**Sources:** LOC-354__journey-audit.md B-J2-10

**Severity:** LOC-354 P2 (flag for a safety-aware reviewer, do not change)

**Full evidence:** ProOnboardingScreen.js:3273-3277; provisionalKcal not traced. Confidence low. Source-only. Onboarding is not in the approved PNGs, so not (a); the step should be traced and verified, not edited blind.

**State in the code:** none

## F-373 (b) Settings entry and header glyph accessibility (Coach, Community roots)

**Problem:** The new Settings entry must not alter what is inside Settings (delete-account and consent rows), every icon needs a spoken name, unread counts must be read aloud, and no initial or photo may appear in the top bar.

**Sources:** LOC-405__description.md P1-09 Risks

**Severity:** none given

**Full evidence:** Tab-root popToTop listeners untouched; tap counts Settings 2 to 1 from each root, Coach 1 to 1; Trends, Activity, Messages each 1 to 1. Lead note: L6, L16 and L20 bind. LOC-405 never started and was cancelled as superseded. The header-glyph part is largely moot: the PNGs show no header buttons or gear on any tab root and the only Settings entry is a text link "Settings >" on the Coach "Your coaching plan" heading (Approved-Coach.png). What carries over: that text link and the Messages and Notifications rows in Approved-Community.png need accessible names and spoken unread counts, and Settings contents must stay unchanged. Partial, so not (c) or (a).

**State in the code:** none

## F-374 (b) Tooling / install / CI / Node and environment

**Problem:** A clean install (npm ci) fails on a current Node, supported Node versions disagree between files, and a production NODE_ENV on a machine silently skips dev tools or breaks the tests, so nobody can reliably reproduce the build and test setup.

**Sources:** LOC-353__technical-assessment.md A-20; LOC-353__technical-assessment.md 6 Health checks (Install and environment); LOC-354__runtime-evidence.md 1 Step 2 (npm ci); LOC-362__technical-improvement-assessment.md T-8; LOC-362__transformation-roadmap.md P2-17; LOC-397__candidate-report.md Environment (observed); LOC-398__candidate-report.md Lint and tests, environment note

**Severity:** LOC-353 A-20 P3 (confidence high); LOC-362 T-8 P3 (A-20); LOC-362 P2-17 P3 (A-20); others none given

**Full evidence:** npm ci exit 1 "Missing: fsevents@2.3.3 from lock file" on Node 24.22.2 / npm 11.19.1. CI pins Node 22.22.2 with --legacy-peer-deps (main-ci.yml:52-56), .nvmrc says 20.19.4, engines allows >=20.19.4. Server default NODE_ENV=production skips devDependencies (exit 127) and, under Jest, loads React's production build so act is undefined (ShareCardScreen.cleanupAndPolish failed 24 of 24); workaround was Node 22.22.2 plus NODE_ENV=test. Fix to carry: regenerate lockfile with npm 11, pick and document one supported Node, make test scripts set NODE_ENV=test. Tooling only; no approved PNG is relevant, so not (a).

**State in the code:** none

## F-375 (b) Test infrastructure / component renderer and visual safety net

**Problem:** Component tests use a deprecated test renderer that cannot see real layout, and the only pixel-level check does not draw images or charts faithfully, so a misaligned screen can pass every test.

**Sources:** LOC-353__technical-assessment.md P-9; LOC-362__technical-improvement-assessment.md T-7

**Severity:** roadmap P1-01 render rails, P2-17 migration plan

**Full evidence:** 4,340 "react-test-renderer is deprecated" warnings under React 19; scripts/paper-render/ is Jest plus headless Chromium and does not draw images or chart canvases faithfully. Carry as a plan item: layout-geometry assertions plus a migration plan off react-test-renderer. Not covered by any approved PNG.

**State in the code:** none

## F-376 (b) Test suite / heavy-screen suites other than screen-mount

**Problem:** Other test files (Train screen, Today screen and about nineteen more) load heavy screens inside a timed test and fail only when the whole suite runs under load, so they are timing-sensitive and can cascade like the mount file.

**Same problem also stated as:** This test suite fails only under full-suite load because its first cold test times out loading PlansScreen and the other 52 then fail in a cascade.

**Sources:** LOC-353__technical-assessment.md 6 Health checks (PlansScreen.d231Train); LOC-397__candidate-report.md Sweep (class: a screen first loaded inside a timed test body); LOC-398__comments.md Reviewer round 1, Blocking 2; LOC-397__candidate-report.md Cause 2 (PlansScreen.d231Train) and criterion 4

**Severity:** LOC-398 reviewer Blocking (test gate); others none given

**Full evidence:** PlansScreen.d231Train failed in full run (32.9 s) but passed alone in 47 s; HomeScreen.d231Today 35 failures on a full run (first test hit 20,000 ms, passes alone 41 of 41 in 8 s). LOC-397 listed 19 more files with the same cold-load pattern (HomeScreen.d218Reporting, HomeScreen.stateMatrix, YouScreen.d231Coach, CoachProgress.stateMatrix, tier-screens-mount etc.) reported but not changed. Fix to carry: apply preloadModuleGraph and installActScopeGuard to them. The d231Train file already got the guard in the LOC-397 checkpoint. // [F-376] Fixed in the LOC-397 checkpoint: 53/53 pass with --no-cache; baseline first test timed out at 93,426 ms, next 52 failed in 7 to 62 ms. Warm and alone it passes 53/53 in 12.9 s; test budget 20,000 ms unchanged. Built but unmerged.

**State in the code:** combine branch LOC-407 049b1a848 / 1f2f1814a / 29f0dad8a covers PlansScreen.d231Train only; the other suites none; combine branch mount-test commits 29f0dad8a / 1f2f1814a / 049b1a848; candidates 25f591af8 / 4cad36a7e (LOC-397); unmerged

## F-377 (b) Test suite / time- and clock-dependent assertions

**Problem:** Some tests fail for timing reasons rather than logic: a 30 ms search-speed bound missed by milliseconds, 15 s logger 100-tap timeouts under load, and a test that crossed midnight UTC during a long run.

**Sources:** LOC-399__candidate-report.md Test and lint output (6 failures); LOC-400__comments.md Builder full run and rulings 3 (flaky tests)

**Severity:** none given

**Full evidence:** exerciseFuzzySearch "completes well under 30ms" took 574 and 704 ms on baseline, 158 and 196 ms on candidate; CoachProgress.stateMatrix expected "Last session today" and got "yesterday" after crossing midnight UTC; screen-mount 100-tap seeds timed out at 15 s. Full runs: 113 failed of 32,598 at 8c8a7af31; 6 failed of 32,599 at 6e16d601f (2,426 s). All argued as load flakes by isolated reruns; no limit raised and no retry added. Needs a real fix (inject a clock, measure work not wall time).

**State in the code:** none

## F-378 (b) Test suite / screen-mount "mount-and-bash" tests

**Problem:** Some mount tests pass without checking anything when a screen renders nothing, so a blank screen looks green.

**Sources:** LOC-397__candidate-report.md Cause 2: tests that pass on an empty tree

**Severity:** none given

**Full evidence:** `if (!tree) return;` plus zero tappables gives zero failures; seven tests "passed" in 3 to 10 ms on blank screens at baseline. Mitigated by the act-scope guard and assertPreloaded, but the vacuous-pass pattern itself is not described as removed. Fix: fail when the tree is empty.

**State in the code:** mitigated in combine branch LOC-407 mount-test commits (29f0dad8a / 1f2f1814a / 049b1a848); pattern not removed

## F-379 (b) Dependency advisory test (nanoid)

**Problem:** A test checking that the random-ID library rejects negative byte counts fails on every run, so the suite is red for a reason unrelated to the work being built.

**Sources:** LOC-400__comments.md Lead ruling 2, nanoidAdvisory.guard

**Severity:** none given

**Full evidence:** Test reads installed node_modules/nanoid source and expects wording the installed version phrases differently; fails 1 of 10 at baseline and candidate. Added to the known baseline set; fix is a dependency matter needing the founder's yes (routed from LOC-303).

**State in the code:** none

## F-380 (b) Test suite design / redesign cost

**Problem:** About 890 tests read source files as text and 436 are guard tests, and the biggest screens are thousands of lines long, so restructuring a screen breaks many tests that must be re-pointed deliberately (never loosened) and makes redesign slow and risky.

**Sources:** LOC-353__technical-assessment.md 7 Test contracts that read source text; LOC-362__technical-improvement-assessment.md T-6; LOC-353__technical-assessment.md 7.1 Tier 2 (screen restructuring)

**Severity:** none given

**Full evidence:** 1,814 test files; 889 use readFileSync; 436 *.guard.test.js. Logger referenced by 82 test files (74 read source), Today 100 (86), Plans 54 (46), Diary 57 (43), WorkoutSummary 49 (45). Logger 7,503 lines plus 4,689 of session components. ED-safety hide rules must survive any restructure (D231 rule 5). Carry as an implementation constraint for the new design builds; the approved PNGs restructure the six tab roots, so these tests will need re-pointing. Not (c): D231 only restructured some roots in Oct 2026 and the new design changes them again.

**State in the code:** none

## F-381 (b) Test infrastructure / real-phone screenshot checks

**Problem:** The app's real-phone screenshot workflows have never run (limited to main, need unset E2E secrets and an APK), so visual QA relies on browser renders plus the founder's phone.

**Sources:** LOC-739__findings.md Technical: screenshot net has never run; LOC-739__plan.md Decision C real phone screenshots

**Severity:** none given

**Full evidence:** .github/workflows/screenshot-net.yml and maestro-e2e.yml; E2E_* secrets not set (SUPABASE_TEST_* exist); x86_64 APK from build-android.yml. Renders are react-native-web in Chromium, not a device. Proposed: reviewed workflow change allowing a review branch and dispatching only those two workflows; pending founder decision, recommended yes.

**State in the code:** none

## F-382 (b) Accessibility testing on devices (process gap)

**Problem:** No completed TalkBack, VoiceOver or large-text pass on a real device is on record, so every behavioural accessibility claim comes from reading code.

**Sources:** LOC-354__accessibility-findings.md B-A10 (and Appendix 4 gap 4); LOC-362__transformation-roadmap.md P1-21 (B-A10)

**Severity:** LOC-354 B-A10 P1 (process gap); LOC-362 P1-21 P1

**Full evidence:** A11Y-CRITICAL-JOURNEY-AUDIT.md marks labels CODE-VERIFIED and large-size Dynamic Type DEVICE-PENDING; PHYSICAL-VALIDATION-BACKLOG.md section F is a checklist not a result; no test renders the logger row at fontScale 2; MARKETING-READINESS-MATRIX REAL-DISABLED-USER-VALIDATED = NO. Proposal: scripted pass for logger, Today and Nutrition at Android font scale 2.0 and iOS AX3 on a 360 dp phone, at baseline and after changes; needs a founder build. The approved PNGs contain no a11y views, so not (a).

**State in the code:** none

## F-383 (b) Developer tooling / text-scale testing

**Problem:** No developer toggle or test mode for large text exists, so large-text layouts cannot easily be checked.

**Sources:** LOC-354__accessibility-findings.md Appendix 3a text-scale test mode

**Severity:** none given

**Full evidence:** fontScale is only read from useWindowDimensions (useTheme.js:56, ArchetypePicker.js:24); NOT DETERMINED that a mode exists. Would support the 1.3x and 2.0x render and device checks required by the shared acceptance gates.

**State in the code:** none

## F-384 (b) Lint configuration (accessibility labels)

**Problem:** The lint rule that requires accessibility labels is an error only for HomeScreen.js and a warning elsewhere, so unlabelled controls can be added to other screens.

**Sources:** LOC-354__accessibility-findings.md Appendix 4a Lint

**Severity:** none given

**Full evidence:** eslint.config.js:139, 159-166, 279-310. Fix: widen the error scope as screens are rebuilt for the new design.

**State in the code:** none

## F-385 (b) Process / before-and-after render reference and render harness coverage

**Problem:** There is no stored before-and-after render reference or performance baseline, and the render harness only draws 412 dp, scale 1.0, mostly dark, with first-use flags unstated, so narrow-phone, large-text and light-theme changes cannot be verified.

**Sources:** LOC-353__technical-assessment.md 7.2 step 2 Before/after rails; LOC-361__independent-review.md 7.3 Narrow phones not rendered; LOC-361__independent-review.md 7.6 First-use and transient states in renders; LOC-362__transformation-roadmap.md P1-01 (what and why)

**Severity:** LOC-362 P1-01 P1 (enabler); others none given

**Full evidence:** Proposal: store paper-render PNGs of all 104 screens at default and maximum text size, dark and light; layout-geometry assertion for known misalignments; persona seeding with width, scale and theme parameters and four suppressed personas (calm mode, positive SCOFF, open flag, failed read); harness to report which first-use flags were set; every render is 412 dp though common Android widths are 360 to 393. Later partly met by the LOC-406 render tool (360 and 412 dp, text 1.0/1.3/2.0) and the LOC-739 119-screen reference set. Carry for the new design: renders of the new screens at 360 dp.

**State in the code:** none

## F-386 (b) Paper-render harness (scripts/paper-render/) fidelity

**Problem:** The screenshot harness produced text-less pictures for 105 screens, hangs on tall pages, and drops text widths so fixed columns look misaligned in renders when they are not on a device, so it can mislead the founder.

**Sources:** LOC-354__runtime-evidence.md Steps 6 to 10 (paper-render screenshots); LOC-354__runtime-evidence.md 2 What this means for confidence (treeToHtml)

**Severity:** none given

**Full evidence:** 131 of 131 screens mounted, 105 PNGs written then found text-less; plain @font-face replacement rendered text; shoot.js deletes its output folder at start; pages with an embedded brand-mark image hang --virtual-time-budget over a minute. scripts/paper-render/treeToHtml.js:184-220 (mapTextCss) does not carry width and flex through Text nodes; chart canvases and images can be placeholders; Community screens show server-empty states (Supabase mocked). Fix the converter and hang before using renders to judge alignment of the new screens.

**State in the code:** none

## F-387 (b) Design-system guardrails in CI

**Problem:** No CI check stops the counts of off-token values, TouchableOpacity, literal icon sizes, colors.warning, textMuted and frozen-block colour keys from rising, so the design baseline drifts under any redesign.

**Sources:** LOC-353__technical-assessment.md 7.2 step 1 Freeze the baseline contract; LOC-362__transformation-roadmap.md P1-01 (counts check)

**Severity:** LOC-362 P1-01 P1 (enabler; A-03 guard); LOC-353 none given

**Full evidence:** Proposed: commit the route map and counts, add a counts script from the LOC-353 lane run as a CI check that fails on increase (no new off-token values, no new TouchableOpacity, every motion.* key exists, no frozen-block colour keys). About 1 week. Needs re-basing on the new design tokens.

**State in the code:** none

## F-388 (b) Release / over-the-air updates

**Problem:** Over-the-air updates are configured but switched off, so every visual fix needs a paid store build run by the founder and changes must be grouped by build.

**Sources:** LOC-353__technical-assessment.md 7 Over-the-air updates; LOC-362__technical-improvement-assessment.md 4 Over-the-air updates

**Severity:** none given

**Full evidence:** app.json updates.url with checkAutomatically: NEVER; runtimeVersion.policy fingerprint; CLAUDE.md "Builds cost money". Decision for the founder: whether to enable OTA for non-native changes.

**State in the code:** none

## F-389 (b) Release traceability

**Problem:** The repo does not record which commit each store build carries, so the published code had to be inferred from screenshot text.

**Sources:** LOC-739__findings.md Technical: published code state not recorded

**Severity:** none given

**Full evidence:** Published is 942a44e0d (v3.4.0, inferred); origin/main a0ddcde28 differs only in website, growth and test files; unpublished heads b85940495, 599894c81, f73363d12. Fix: record store build commit per release.

**State in the code:** none

## F-390 (b) Release / group 1 fixes not merged

**Problem:** The group 1 fixes (including the "Yes yes" wording fix, ready since 19 Nov) reach users only when the combine branch goes to main, which waits on the founder's answer on LOC-303, and the new shared scale picker would be redrawn if the LOC-409 component kit is chosen.

**Sources:** LOC-739__plan.md Honest limits

**Severity:** none given

**Full evidence:** Nothing from the audits has landed on origin/main (a0ddcde28). Group 1 is built and tested but unmerged and unpublished; plan base 599894c81 (group 1 b85940495 plus LOC-690). Carry: decide merge versus rebuild against the new design.

**State in the code:** combine branch LOC-407 head b85940495 (built but unmerged); plan base 599894c81

## F-391 (b) Process / shared acceptance gates for every screen change (AC-0)

**Problem:** Every screen change must meet shared gates that are currently unmet or untested: renders at 360 and 412 dp and 1.0/1.3/2.0 text, light theme, suppressed safety states drawn and tested first, 48 dp targets, colour never the only cue, no haptic lost, no extra taps, device checklist, guard tests re-pointed not loosened, independent review and QA with a fail-before-pass-after test.

**Sources:** LOC-362__transformation-roadmap.md AC-0 (common acceptance criteria); LOC-396__description.md AC-0.1 to AC-0.13; LOC-739__plan.md Verification checks proposed

**Severity:** none given

**Full evidence:** AC-0.5: any surface showing weight, food, body, photo or record content is specified, drawn and tested under calm mode, a positive SCOFF, an open ED flag and a failed safety read; AC-0.6 Chip.js:126 and Chip.a11y.guard.test.js:38-39 not to be touched; frozen style block gains no colour or type key. Verification: LOC-406 render tool, reviewers reviewer-opus-1/2, QA qa-sonnet-2, one full npm test under flock /tmp/volyume-fulltest.lock. These apply to every new-design build; the PNGs show no suppressed or a11y states.

**State in the code:** none

## F-392 (b) Documentation accuracy / app maps and structure docs

**Problem:** App maps, architecture notes, screenshots and the current-state dossier describe a different app structure (old tab sets, wrong screen and component counts, a first-run stack that is not rendered, non-lazy tabs), so design work will be proposed against a structure that does not exist.

**Sources:** LOC-353__baseline-inventory.md 1.2 CURRENT-APP-MAP.md six tabs; LOC-353__baseline-inventory.md 1.2 APPMAP.md, ARCHITECTURE.md, VOLYUME_DEEPMAP.md, PRODUCT.md; LOC-353__baseline-inventory.md 1.2 CURRENT-STATE-DOSSIER.md; LOC-353__baseline-inventory.md A-09; LOC-354__journey-audit.md 0. Read this first: screenshots/current/ is NOT the baseline

**Severity:** LOC-353 A-09 P3 (confidence high); others none given

**Full evidence:** CURRENT-APP-MAP.md and TAB-INVENTORY.md list six tabs with a Progress tab; docs claim "77 screens", "85 screens, 94 components", "4 tabs"; dossier says FirstRunStack, non-lazy tabs, "108 registrations, 80 components" versus code 104 screens, 149 registrations, 104 components. screenshots/current/ (committed 2026-10-20) shows six tabs. Note: the founder-approved design (Approved-Today.png tab bar) has six tabs Today, Train, Nutrition, Progress, Community, Coach, so the "five tabs" correction in these findings is itself overtaken; the fix is to regenerate one map from the navigator by script once the new design lands and mark old maps SUPERSEDED. Docs only.

**State in the code:** none

## F-393 (b) Documentation conflict / design system and locked docs

**Problem:** Design and locked documents are stale or contradict the product: DESIGN_SYSTEM.md says there is no social feed or leaderboard, says the light palette awaits sign-off, uses an em dash in an example, header tables list tabs that changed, and several LOCKED and redesign docs describe retired tiers, four tabs or a rejected direction as live with no banner.

**Sources:** LOC-353__baseline-inventory.md 1.2 docs/DESIGN_SYSTEM.md social claim; LOC-353__baseline-inventory.md 4 Section 11 item 1; LOC-353__baseline-inventory.md 4 Section 11 items 2 and 3; LOC-353__baseline-inventory.md 4 Section 11 item 4 UI_FLOWS_LOCKED.md stale; LOC-353__baseline-inventory.md 4 Section 11 item 5; LOC-353__baseline-inventory.md 4 Section 11 item 7; LOC-353__baseline-inventory.md 4 Section 11 item 8; LOC-353__baseline-inventory.md 4 Section 11 item 9; LOC-353__baseline-inventory.md 4 Section 11 item 18

**Severity:** none given

**Full evidence:** DS 24, 46 vs Community tab (RootNavigator.js:527-584; Approved-Community.png shows Feed, People, Groups, You, so the social surface stays); DS 148-150 vs D19 VC-1 approved light palette; UI_FLOWS_LOCKED.md 4 tabs and amber #F59E0B (theme is #F5A623); COMPLETE_TIER_SCOPE_LOCKED, SUBSCRIPTION_AND_PAYMENT_LOCKED, NOTIFICATIONS_LOCKED cascade rows vs D137 fully free; styling.md SEVEN LAWS cites deleted designDirectionD.guard.test.js; docs/design-redesign-2026-09-14 still reads "DIRECTION RULED (D165), STAGE 1 BUILDING"; handover heading 2585 contradicts order at 2575; DS microcopy em dash (DS 433-441). Fix: banner or retire each doc and write the new-design spec as the live one. Docs only.

**State in the code:** none

## F-394 (b) Decision register and rules contradictions

**Problem:** The decision register and CLAUDE.md contradict each other in places (gates ruled "not waited on" versus founder sign-off on visual changes, never add dependencies versus standing approval, stale tab and amber statements, a wrong decision cross-reference, two version-bump rules), so a reader cannot tell which rule governs.

**Sources:** LOC-353__baseline-inventory.md 4 Section 11 item 11 D48 vs D53; LOC-353__baseline-inventory.md 4 Section 11 item 12 Dependency rule tension; LOC-353__baseline-inventory.md 4 Section 11 items 14 to 16 Stale ledger statements; LOC-353__baseline-inventory.md 4 Section 11 items 19 to 22 Ledger and doc hygiene

**Severity:** none given

**Full evidence:** D48 vs D53 (D53 governs visual and interaction, D48 only non-visual gates); CLAUDE.md "never add dependencies without asking" vs D23/D25 (assume ask first); D221 "sixth bottom tab" and handover "six-tab bar" stale after D231 (note the approved PNGs now show six tabs again, so this needs re-ruling in the register, not just deletion); D214 cites "D166" wrongly; D203 vs CLAUDE.md on version bump. A header note was added to CURRENT-APP-MAP per HAND 5. Fix: write one clarifying ruling for each.

**State in the code:** none

## F-395 (b) Code comments and billing-era remnants

**Problem:** Stale comments and counts mislead readers: wrong screen counts and stack lists, "Pro-gating", "Pro-only row" and "Pro surface" wording in a fully free product, and a CLAUDE.md note that says the Android widget is not wired when it is.

**Same problem also stated as:** MealPlanScreen's header comment still says it is a gated "Pro surface" although nothing in the app is gated any more, so the documentation is out of date.

**Sources:** LOC-353__baseline-inventory.md 1.2 code comments and CLAUDE.md counts; LOC-353__baseline-inventory.md Part A 6 item 6 and 7 Billing-era comments and names; LOC-353__baseline-inventory.md Part A 6 item 4 and 11 other comment drift; LOC-353__baseline-inventory.md Surprise 10 Dead or stale residue; LOC-353__baseline-inventory.md Part B 1.6 "MealPlan stale comment"

**Severity:** R0083 P3 (A-21); R0127 P3; others none given

**Full evidence:** RootNavigator.js lazyScreen "all eighty screens"; ActiveWorkoutScreen.js:247 "three stacks"; CLAUDE.md "about 105 screens" vs 104 (110 files in src/screens); sessionAdjustments.js:16-18, 905-912; weeklyCoach.js:23-24; coachApply.js:1-8 "no silent auto-apply" vs coached autonomy; CoachingRemindersScreen.js:16; MealPlanScreen.js:9; Android widget is wired via react-native-android-widget (app.json:341-368), only iOS is parked. Nothing seen leaking into the UI. Comment-only fixes. // [F-395] MealPlanScreen.js:9; FULL_ACCESS_FOR_ALL. Trivial housekeeping fix. The Meal plan screen is not in the approved PNGs, so it is carried over rather than dropped.

**State in the code:** none

## F-396 (b) Dead code and dormant billing files

**Problem:** Dead code remains that gives a wrong mental model for plan-flow design: an unused 5-week block scheduler against the 6-week block the app writes, an unreachable PLANNER_V2, a LoginScreen shim, an unwritten bar_weight, and four unregistered billing screens with paywallExcerpts.js.

**Same problem also stated as:** Dead or misleading code paths describe a 5-week training block, an unreachable planner and a "builder" that is really a read-only list, which gives a designer or engineer the wrong picture of how programmes are created. The Login route and its 12-line LoginScreen shim are vestigial: nothing navigates to them because sign-in is the AuthSheet over Welcome.

**Sources:** LOC-353__baseline-inventory.md 1.3 item 9 Dormant billing screens; LOC-353__baseline-inventory.md Part A 3.4 Dead mesocycle scheduler; LOC-362__technical-improvement-assessment.md T-21; LOC-362__transformation-roadmap.md P3-07; LOC-353__technical-assessment.md A-21; LOC-353__baseline-inventory.md Part A 3.3 PLANNER_V2 misleading flag; LOC-353__baseline-inventory.md 1.3 item 4 MesocycleBuilder naming; LOC-353__baseline-inventory.md 1.3 item 3 Login route

**Severity:** R0072 P3 (A-21); LOC-362 T-21 P3 (A-09, A-21); P3-07 none given; LOC-353 A-21 P3 (confidence medium-high); R0069 P3 (A-21); R0046 none given

**Full evidence:** mesocycle.js:31-55, 106, 179, 212, 315 (blocks are 6 weeks, mesocycle.js:28-29; rulebook.js:399); ProUpgradeScreen, SubscriptionScreen, SubscriptionPolicyScreen, CascadeGateScreen must stay dormant (D137, "fully free product" rule), so those are comment or labelling changes only, not deletion without a ruling; LoginScreen 12-line shim; MesocycleBuilder naming ("Past blocks" screen). Roadmap P3-07: one screen map regenerated from navigator in CI. // [F-396] mesocycle.js:31-55, 106, 179, 212, 315 have no production caller; PLANNER_V2 = true (plan/release.js:21) cannot run while STRUCTURE_ENGINE is true (planAutoGen.js:1085 vs :1097); MesocycleBuilderScreen.js:201 and PlansScreen.js:2031-2033; LoginScreen shim; bar_weight never written by UI; trialActivation.js trial-era constants. Proposed: delete or label, rename MesocycleBuilder. Engineering clean-up, not shown in the PNGs. // [F-396] RootNavigator.js:844; LoginScreen.js 12 lines; static scan found no callers; src/components/auth/AuthSheet.js. Dead-code removal; sign-in is not in the PNGs so the design neither adds nor removes it.

**State in the code:** none

## F-397 (b) App startup performance (boot stages before first frame)

**Problem:** Several boot stages run in series before the first frame (accessibility prefs, 7 font files, text defaults, splash flags, first-run check, tier check, auth latch, database open and migrations) and a fresh install replays 81 migrations, so a slow phone may show a long splash.

**Same problem also stated as:** A fresh install replays all 81 migrations from a single 14,872-line database file imported by every screen, which may slow first launch and couples maintainers.

**Sources:** LOC-353__technical-assessment.md P-2; LOC-362__technical-improvement-assessment.md T-12; LOC-362__transformation-roadmap.md P3-04; LOC-353__technical-assessment.md P-7; LOC-362__technical-improvement-assessment.md T-13

**Severity:** roadmap P3-04 effort M if measurement confirms; LOC-353 P-7 none given; LOC-362 T-13 none given (P-7; roadmap P1-01 measure, P3-04)

**Full evidence:** App.js:195-213, 500-520; RootNavigator.js:1420 (DB init 12 s timeout), :2060 (auth latch 8 s), :2510; pending migration copies the DB file first (database.js:3379-3395). Unmeasured whether stages overlap; failsafes of 8 s and 12 s stay. Plan: measure first (P1-01), then fix. // [F-397] src/lib/database.js; SCHEMA_MIGRATIONS 81 at baseline; fresh-install migration time not measured. Measure first, then split if slow.

**State in the code:** none

## F-398 (b) Founder decisions waiting (F-1 to F-8)

**Problem:** Eight founder decisions are open: weigh-in placement on Today, the Coach tab name, the workout top bar, when a new body-progress block is hidden, sign-out wording, photo-score wording, under-18s, and whether calm mode stops reminders.

**Sources:** LOC-362__executive-assessment.md The four changes that matter most (founder decisions)

**Severity:** none given

**Full evidence:** Roadmap section 8 F-1 to F-8, each with options and a recommendation. Two look settled by the approved designs but need founder confirmation: Approved-Today.png puts a "Morning weight / Not logged today / + Log weight" card directly under the "Start workout" button, and every Approved-*.png tab bar names the tab "Coach". The other six are not shown in any PNG. Under-18 is carried separately as F-101.

**State in the code:** none

## F-399 (b) Avoided movements / injuries and limitations discoverability

**Problem:** Avoiding a movement can only be set from a long-press in the routine editor, the Avoided Movements screen is read-and-remove only, and it uses a jargon link ("live under") and leaves two-thirds of the screen empty.

**Sources:** LOC-353__baseline-inventory.md Part A 2.4 Avoided movements not settable from logger; LOC-739__visual-sweep.md 012 AvoidedMovements

**Severity:** R0602 minor; R0064 none given

**Full evidence:** RoutineDetailScreen.js:914-983; AvoidedMovementsScreen.js:1-18; RootNavigator.js:512-519, 621-626; copy "Injuries, pain, conditions and disabilities live under Injuries & limitations." Approved-Train.png has an "Injuries & limitations" row under "Manage programme" and Approved-Coach.png has one under "Your coaching plan", which helps finding the parent feature, but neither shows Avoided Movements or a way to set one, so only partial.

**State in the code:** none

## F-400 (b) One-off session builder (BuildWorkout) saving

**Problem:** The one-off session builder saves nothing as a plan, so reuse depends on a template prompt on the summary screen that users may not notice.

**Sources:** LOC-353__baseline-inventory.md Part A 3.1 BuildWorkout saves nothing

**Severity:** none given

**Full evidence:** BuildWorkoutScreen.js:195-217; summary template prompt WorkoutSummaryScreen.js:2527. Neither screen is in the approved PNGs.

**State in the code:** none

## F-401 (b) Volume landmarks, display versus generator

**Problem:** The plan generator and the volume display use different volume ceilings, and user-edited targets are switched off with the editor removed, which could confuse a lifter comparing what the plan sets with what the app calls normal.

**Sources:** LOC-353__baseline-inventory.md Part A 4.4 Volume landmark ceilings differ

**Severity:** none given

**Full evidence:** algorithms.js:30-35 GENERATOR_LANDMARK_OVERRIDES; effectiveLandmarks.js:32-44; VolumeHeatmapScreen.js:81-83; editor removal was D219. Needs a ruling or one explanatory line; not shown in the approved PNGs (Approved-Progress.png only has "Training this week / View volume").

**State in the code:** none

## F-402 (b) Onboarding wizard step 2 back control

**Problem:** The first wizard data screen has no back control and Android hardware back closes the app, after which the draft re-opens the wizard.

**Sources:** LOC-354__journey-audit.md B-J2-2

**Severity:** P1

**Full evidence:** SOURCE-ONLY. ProOnboardingScreen.js:2558 (onBack undefined in full mode), 1104, 1131 (hardware back returns false at step 2); StartChoiceScreen.js:77, 116. Fix: step 2 back returns to StartChoice, never past consent. Onboarding is not in the approved PNGs.

**State in the code:** none

## F-403 (b) Onboarding wizard step 2 layout

**Problem:** The first data-entry screen stacks about 12 text blocks around 4 inputs, so it is mostly reading and Continue is far down at large text.

**Sources:** LOC-354__journey-audit.md B-J2-8

**Severity:** P2

**Full evidence:** SOURCE-ONLY. ProOnboardingScreen.js:2573-2760, SENSITIVE_NOTES. Fix: one hint per field, sensitive notes behind an info icon, infer units from locale. Confidence medium. Not in the approved PNGs.

**State in the code:** none

## F-404 (b) StartChoice / draft resume

**Problem:** If a draft with any answer exists, the start screen silently replaces itself with the wizard, so a returning user can never see the three-way choice again or switch to the library or builder.

**Sources:** LOC-354__journey-audit.md J2 flow table, StartChoice draft resume

**Severity:** none given

**Full evidence:** SOURCE-ONLY. StartChoiceScreen.js:77, 116; draft saves ProOnboardingScreen.js:1070-1091. Not in the approved PNGs.

**State in the code:** none

## F-405 (b) Repeat session (History versus Train)

**Problem:** The two Repeat paths behave differently (History skips readiness and session adjustments), "Repeat as-is" reloads the routine's current exercises rather than what was performed, the menu's "View in Plans" is not a repeat, and the summary has no Repeat.

**Sources:** LOC-354__journey-audit.md B-J6-9

**Severity:** P2

**Full evidence:** SOURCE-ONLY. WorkoutHistoryScreen.js:332-428; PlansScreen.js:527-584; repeatSession.js:40-55. Fix: one repeat path, repeat performed exercises, drop "View in Plans", add Repeat to summary. Confidence medium. History and summary are not in the approved PNGs.

**State in the code:** none

## F-406 (b) Volume heatmap reachability

**Problem:** The volume heatmap is reachable only from a Train strip or Consistency block that appear only with plan data, so a self-built or no-plan lifter finds no route to it.

**Sources:** LOC-354__journey-audit.md B-J7-7

**Severity:** P2

**Full evidence:** PlansScreen.js:1624; ConsistencyScreen.js:255 (blockProgress.length > 0), 262. Fix: unconditional "Volume by muscle" row. Partial: Approved-Progress.png shows "Training this week / View volume >" on the Progress root, but the sample has a plan and logged workouts, so it does not show what a no-plan lifter sees.

**State in the code:** none

## F-407 (b) Lift chart window chips

**Problem:** Lift charts use cryptic "1M 3M 6M Y" chips while the body-weight chart uses words.

**Sources:** LOC-354__journey-audit.md B-J7-10

**Severity:** P3

**Full evidence:** chartWindows.js:25-30 vs :34-41. Fix: use the WEIGHT_WINDOWS wording everywhere. Approved-Progress.png shows no chart window chips.

**State in the code:** none

## F-408 (b) Consistency screen

**Problem:** The Consistency screen has six stacked sections, repeats the Train card and block information, shows weight lifted three times, and has jargon and orphan wraps.

**Sources:** LOC-354__journey-audit.md J7 flow B recaps, consistency; LOC-739__visual-sweep.md 040 Consistency

**Severity:** none given

**Full evidence:** ConsistencyScreen.js:206-291; "Week 2 of 6 . Build . recovery week in 4 weeks" then "Week 2 of 6"; "53 sessions logged since 23 June . next milestone 100"; "Sets done so far this plan week . 1 of 4 sessions / done". R0264 also says Recovery is a thin wrapper two taps deep with little signposting (RecoveryScreen.js:34-52); Approved-Progress.png now has a "Recovery / 4 muscles still recovering >" row on the Progress root, which addresses that signposting part only. Consistency itself is not shown in any PNG.

**State in the code:** none

## F-409 (b) Audit gaps / unverified source areas

**Problem:** Several areas were never read in full and need a follow-up check: nutrition targets edit layout, legs-question gating, diary tools menu, Settings profile save effect on targets and ED floors, camera permission explainer, first-run reminder copy, progress photos under calm mode on entry, and unapplied-decision re-surfacing.

**Sources:** LOC-354__journey-audit.md Not determined list (unread areas)

**Severity:** none given

**Full evidence:** Not determined / not checked list and limits section. Several touch protected systems (ED floors, calm mode); carry as a verification list for the new-design builds. None is in the approved PNGs.

**State in the code:** none

## F-410 (b) InfoTooltip (i) trigger, 41 call sites

**Problem:** The small info icon is 40 to 45 points across in 41 places, borderline for 44 and under 48.

**Sources:** LOC-354__accessibility-findings.md T5

**Severity:** none given

**Full evidence:** InfoTooltip.js:13,55; icon 10-15 (11-14 most), hitSlop 15.

**State in the code:** none

## F-411 (b) SegmentedControl (9 files)

**Problem:** The segmented control segments are only about 38 points tall with no extra tap area.

**Sources:** LOC-354__accessibility-findings.md T6

**Severity:** none given

**Full evidence:** SegmentedControl.js:55-57, paddingVertical 10 plus an 18 px line, no hitSlop. Approved-Community.png has text tabs (Feed, People, Groups, You), a different control, so this component's fate is unknown.

**State in the code:** none

## F-412 (b) Manual workout builder icon buttons

**Problem:** The ungroup and remove-exercise icons are 32 x 40 points, under the 44 to 48 point size.

**Sources:** LOC-354__accessibility-findings.md T12

**Severity:** none given

**Full evidence:** ManualBuilderScreen.js:1471,1488; icon 16, hitSlop T/B 12 L/R 8.

**State in the code:** none

## F-413 (b) Reorder sheet chevrons

**Problem:** The reorder sheet chevrons are 44 points effective, meeting 44 but not the 48 point target.

**Sources:** LOC-354__accessibility-findings.md T15

**Severity:** none given

**Full evidence:** SessionSheets.js:997-1015,1465-1470; 28 box, hitSlop 8 = 44.

**State in the code:** none

## F-414 (b) Active workout logged-set border flash

**Problem:** It is not determined whether the roughly 700 ms amber border flash after logging respects the reduce-motion setting.

**Sources:** LOC-354__accessibility-findings.md B-A13 (and Appendix 5 flash row)

**Severity:** P3

**Full evidence:** ActiveWorkoutScreen.js:443-447, 3525-3527; timeout-driven colour change with no reduceMotion reference; a colour flash, not movement, so SC 2.3.3 unlikely to apply. NOT DETERMINED, confidence low. Needs a check.

**State in the code:** none

## F-415 (b) Volume landmarks visualisation (MEV, MAV, MRV)

**Problem:** The engine's volume landmarks have no purpose-made visual such as a per-muscle banded gauge, so volume status is not instantly readable.

**Sources:** LOC-355__competitive-benchmark.md C-8

**Severity:** P2

**Full evidence:** Proposal: per-muscle banded gauge (below MEV, productive range, above MRV) with shape and label as well as colour; complexity M. Risk: the red zone above MRV must not read as shame, use neutral wording. Confidence medium. Approved-Progress.png shows only "20 Sets across 5 muscles" under "Training this week", no gauge.

**State in the code:** none

## F-416 (b) Visual quality / alignment as a standing rule

**Problem:** The founder repeatedly complains of misalignment, boxes touching and text overflowing neighbours and requires 360 dp renders before anything is called done, so alignment is a standing quality failure rather than a one-off polish pass.

**Sources:** LOC-353__baseline-inventory.md 4 Layout hygiene founder complaints; LOC-355__competitive-benchmark.md Principle 8 and 9 (Section 5, trait 8); LOC-356__description.md Acceptance criteria and ground rules

**Severity:** none given

**Full evidence:** Founder quotes: "I keep talking about alignment! You keep misaligning things!!", "a lot of flaws in the design, misalignment of text and all sorts of things", must not look "AI designed"; REG 11929, 11939, 12018; D144. Competitors fix alignment visibly in release notes (Strong 6.5.1, S1). Carry as a standing acceptance gate with the render-geometry checks in F-385 and F-391.

**State in the code:** none

## F-417 (b) Founder taste verdicts on current screens

**Problem:** Founder verdicts say Progress, Recovery and Consistency are "not easily understandable for normal humans", Recovery is a "good feature now hard to find", Food felt "lagging and a bit of a bolt on", and the earlier logger was "3/10".

**Sources:** LOC-353__baseline-inventory.md 4 Founder taste verdicts on current screens

**Severity:** none given

**Full evidence:** REG D214, D208, D230, D43; status of each not verified. Partial cover only: Approved-Progress.png puts "Recovery / 4 muscles still recovering >" and plain sentences such as "9 of 18 Exercises getting stronger" on the Progress root, which answers the "hard to find" and plain-language parts for that tab, but nothing shown covers Consistency, food or the logger.

**State in the code:** none

## F-418 (b) Edit workout (RoutineDetailScreen)

**Problem:** Four action icons take about 40 percent of every exercise card so names and descriptions wrap in a narrow column, a red delete icon is always visible, the routine name is never shown, the primary button says "Start this workout" on an edit screen, and the muscle chips run off the edge.

**Sources:** LOC-356__visual-craft-audit.md VC-20 Edit workout cards squeeze the content; LOC-739__visual-sweep.md 018 RoutineDetail

**Severity:** LOC-356 VC-20 P1 (confidence high); LOC-739 none given (same as VC-20)

**Full evidence:** 018-RoutineDetailScreen; titles break ("Barbell Row (Bent / Over)"); header "Edit workout" not "Upper A"; "MUSCLES WORKED" chips clipped; descriptions restate titles ("Barbell Curl is the best fit for your kit..."); bodies 6 lines. Fix: actions into trailing overflow or swipe, description full width, delete only inside overflow; complexity M. Approved-Train.png "Workouts" rows show a clean title plus subtitle row with chevron, but the edit screen is not shown.

**State in the code:** none

## F-419 (b) Challenge screen leaderboard footnote

**Problem:** The footnote "3 members have reached 80 points..." starts at the card's outer edge instead of the inner padding and sits on the card's bottom border.

**Sources:** LOC-356__visual-craft-audit.md VC-19 Challenge leaderboard footnote

**Severity:** P2 (confidence high)

**Full evidence:** 10-gym-challenge; offset 14 dp vs 25 dp; ChallengeScreen.js footnote style; complexity S. The challenge is not in Approved-Community.png.

**State in the code:** none

## F-420 (b) Challenge hero copy

**Problem:** Three explanatory sentences sit beneath the "64 out of 100" bar where one would do, the score is worded differently from the Hub ("64 out of 100" vs "Your score: 64 of 100"), and the draw wording is jargon.

**Sources:** LOC-356__visual-craft-audit.md 4 Community challenge hero prose; LOC-739__visual-sweep.md 056 Challenge

**Severity:** R0477 none given (VC-12); R0645 minor

**Full evidence:** 10-gym-challenge; "You are in the second draw. 16 more points for the main draw." Not in the approved PNGs.

**State in the code:** none

## F-421 (b) Haptics rule

**Problem:** Limiting haptics to five moments would silently remove existing haptics such as "Use last session".

**Same problem also stated as:** Vibration feedback is rarely used at the moments that matter (only the main button gives a tick), and a design draft would have removed existing haptics, which must not happen.

**Sources:** LOC-361__independent-review.md R-20 Low; LOC-356__visual-craft-audit.md 2.6 Motion and haptics; LOC-362__transformation-roadmap.md R-19, R-20, R-21, R-23

**Severity:** Low; LOC-356 none given (verdict KEEP tokens, REFINE); LOC-362 R-19/R-20/R-21/R-23 Low

**Full evidence:** ActiveWorkoutScreen.js:5841 hapticsVocab.setLogged(). Required: list every haptic the rule removes for the lead; shared gate "no haptic removed" (AC-0). // [F-421] theme.js:908-944; expo-haptics in 3 files, one call each; Button.js:30-31. Fix: add haptics at five moments and validate on device (not verifiable on paper). LOC-361 R-20 asks that existing haptics a "five moments only" rule would remove be listed. R-19, R-21 and R-23 were draft slips fixed by rulings L12, L1, L20 (tab titles h1 32; no haptic removed; day-dot strip labelled ADD with data source; typed record wording kept; AC-0.8, P1-07 criteria 4 and 5, P1-10, P1-11 criterion 2); the Approved-Today PNG shows no day-dot strip, so that part is moot. Not (a): haptics cannot be seen in a PNG.

**State in the code:** none

## F-422 (b) Record colour rules, deprecated colour aliases, textMuted

**Problem:** There must be no gold or record-coloured text on the logger, every record must be identifiable in greyscale, every use of primary, record, warning, success and error on Today and the logger must be tabulated, and deprecated gold, silver, bronze and celebration colour aliases removed only once unreferenced.

**Sources:** LOC-404__description.md P1-08 acceptance criteria 2, 3, 4, 6, 7

**Severity:** P1

**Full evidence:** Theme colour tables (dark, light, colour-blind, high-contrast) theme.js:291-340; test src/styles/__tests__/theme.test.js; R-07 and L9 textMuted #9C9C9C. Build 8 (LOC-404) never started and was cancelled. The approved PNGs use amber only for indicators, play icons and arcs, but show no record surface other than the plain "Personal best" card on Approved-Progress.png, so the rules still need carrying.

**State in the code:** none

## F-423 (b) Whole app hierarchy, one main action per screen, one meaning per colour

**Problem:** Most screens have no single obvious main button, colours carry several meanings (the warning yellow also marks personal records), offers sit above the workout, strength charts are buried, and numbers are written several ways.

**Sources:** LOC-362__executive-assessment.md Where Volyume stands; LOC-362__executive-assessment.md How far from world-class (Clarity)

**Severity:** roadmap P1-03, P1-05, P1-07, P1-08, P1-13

**Full evidence:** "Most screens have no single obvious button. Colours mean several things at once... Strength charts are three taps and a scroll away". Partial cover only: Approved-Today.png ("Start workout"), Approved-Train.png ("Start workout"), Approved-Coach.png ("View coaching review") and Approved-Community.png ("+ New group") each have exactly one solid ink button with white text, and Approved-Progress.png has none competing; the Today card sits above any offers. These show the one-action rule on the six roots only, not sub-screens, logger or summary, and colour meaning is not demonstrated. The solid-main-button change is built on the combine branch (60e99d6a4; candidate 89678ce10) but unmerged.

**State in the code:** combine branch LOC-407 60e99d6a4 (solid main button, built but unmerged); candidate 89678ce10 (LOC-398)

## F-424 (b) Format inconsistency (dates, units, plurals, labels, vocabulary)

**Problem:** Dates, units, separators, counters, macros, status words, feature names and label case are written several ways ("Sep / Sept / September", "170g / 170 g", "55m / 55 min", "lbs / lb"), weight appears in stone on a kg account, and plurals are hand-written in 86 places.

**Sources:** LOC-739__findings.md Elsewhere: format inconsistencies; LOC-739__visual-sweep.md Pattern J format and vocabulary inconsistency

**Severity:** none given

**Full evidence:** Findings bullet 7, sweep pattern J across most screens; "Not fixed". Approved PNGs show one style on the six roots ("17,192 kg", "180 kg x 20 reps", "50 min . 20 sets") but Approved-Progress.png shows "204 lb" while Approved-Today.png shows "kg lifted", so unit handling is still open. Fix: one shared formatter and plural helper (see F-207 for numerals).

**State in the code:** none

## F-425 (b) Lint guard for spaced-hyphen joins

**Problem:** The lint rule banning spaced-hyphen joins covers only screens, components and lib, so user-facing strings in hooks, navigation titles, widgets and the store are not protected.

**Sources:** LOC-399__comments.md Reviewer round 1, finding 3

**Severity:** Blocking (reviewer)

**Full evidence:** Rule applies to src/screens, src/components, src/lib only; src/hooks, src/navigation, src/widgets, src/store unguarded (no hits today per scan). Reviewer asked to extend the guard and its test; status open when work was cancelled.

**State in the code:** unknown whether closed in 75e03cedd; candidate e830ac4f3 (LOC-399)

## F-426 (b) Your week (WeeklyStory) screen

**Problem:** The weekly summary is missing a thousands separator ("1625 kcal"), has no unit space ("+0.06kg"), a robotic subtitle, a pasted decision quote and caps overlines.

**Sources:** LOC-739__visual-sweep.md 045 WeeklyStory (Your week)

**Severity:** none given

**Full evidence:** "1625 kcal" vs "1,625"; "The week of 14 Sep to 20 Sep 2026, in one place."; "From your last coaching decision: Recovery is good..." from 044. Approved-Coach.png has a "Your week / Weekly summary / Training, nutrition and weigh-ins >" row that leads to this screen, but the screen itself is not shown. The separator part is the numerals fix in F-207.

**State in the code:** combine branch LOC-407 75e03cedd may cover the separator; rest none

## F-427 (b) Create workout (BuildWorkout) screen

**Problem:** The header says "Create workout" but the button says "Start blank workout", and a huge empty middle with no guidance makes it look unfinished.

**Sources:** LOC-739__visual-sweep.md 002 BuildWorkout

**Severity:** minor

**Full evidence:** 002 BuildWorkout render. Not in the approved PNGs.

**State in the code:** none

## F-428 (b) Video clip camera

**Problem:** The camera shows label/value fragments ("Guides On", "Cues Sound and light", "Countdown 3 s", "Length 90 s"), says "90 s" twice, and the tab bar shows over the full-screen camera.

**Sources:** LOC-739__visual-sweep.md 007 ClipCamera

**Severity:** none given

**Full evidence:** "Stops by itself at 90 s"; the black viewfinder is a web render artefact. Camera is not in the approved PNGs.

**State in the code:** none

## F-429 (b) Injuries and limitations feature (HowYouTrain, add, Training considerations)

**Problem:** One feature has four names, the call to action is vague ("Add something"), copy is jargon, the voice mixes first and second person, and tags mix nouns and adjectives.

**Sources:** LOC-739__visual-sweep.md 009 HowYouTrain; LOC-739__visual-sweep.md 010 HowYouTrainAdd; LOC-739__visual-sweep.md 011 TrainingConsiderations

**Severity:** R0600 minor; others none given

**Full evidence:** "Injuries & limitations" vs Home card "Anything Volyume should build your training around?"; CTA "Add something"; "A movement or position" vs "A movement pattern"; "AC joint trouble", "Hip-related trouble"; tags "Injury" vs "Long-term". Partial: Approved-Train.png and Approved-Coach.png both label the entry "Injuries & limitations", which fixes the name at the two doors shown, but the screens behind them are not shown.

**State in the code:** none

## F-430 (b) Adjust training (PlanUpdate) screen

**Problem:** The intro contradicts the first button, labels are shouty caps with parentheticals, weak-point chips are Title Case with slashes, and style cards have uneven heights.

**Sources:** LOC-739__visual-sweep.md 016 PlanUpdate

**Severity:** none given

**Full evidence:** Header "Adjust training" vs row "Adjust training plan"; says goal "set on the Coach tab" then shows "Update goal and phase" first; "COMPETING IN A CATEGORY? (OPTIONAL)". Approved-Train.png has the row "Adjust training plan / Schedule, equipment and focus" which matches the row name only; the screen is not shown.

**State in the code:** none

## F-431 (b) Volume heatmap screen copy and layout

**Problem:** The screen uses two vocabularies, shows the same fact four ways, has wrapping period chips, jargon and unlabelled mini charts.

**Sources:** LOC-739__visual-sweep.md 023 VolumeHeatmap

**Severity:** high (top 10)

**Full evidence:** Legend "Steady" vs headers "HOLDS YOUR SIZE . 11"; "N sets so far this week" on all 17 rows; chips "4 / weeks" wrap; at 200% caps headers wrap. Plan piece 4 (not built). Approved-Progress.png only shows the entry row "View volume", not this screen.

**State in the code:** none

## F-432 (b) Recovery screen

**Problem:** A lowercase fragment repeats in the value column five times, the muscle list is repeated as rows, a bare unstyled list and odd legend appear, and at 200% text values overlap labels.

**Sources:** LOC-739__visual-sweep.md 041 Recovery

**Severity:** none given

**Full evidence:** "estimated recovered now" x5; "3 muscles still recovering, 1 nearly recovered, 8 recovered." also on the Coach tab; "More to recover ... less"; unique underlined "Show details" link. Approved-Progress.png shows the entry row "Recovery / 4 muscles still recovering >" but not the screen.

**State in the code:** none

## F-433 (b) What changed (GoalChangeSummary) screen

**Problem:** The old value is a label and the new value a raw lowercase enum, numbers are cramped without spaces, header and card titles differ, and the green success card is off-brand.

**Sources:** LOC-739__visual-sweep.md 050 GoalChangeSummary (What changed)

**Severity:** high (top 10)

**Full evidence:** "Build muscle (lean gain) -> maintenance"; "170g", "313g->285g(-28g)"; "What changed" vs "Goals updated". Not in the approved PNGs.

**State in the code:** none

## F-434 (b) Wellbeing check screen

**Problem:** Yes/No chips look disabled, the disabled save has its hint below the fold, the privacy copy contradicts itself, and wording is awkward.

**Sources:** LOC-739__visual-sweep.md 052 WellbeingCheck

**Severity:** none given

**Full evidence:** Hint "Answer all five questions to save."; top "stored only on this device" vs bottom "Only the overall result is saved to your account". Safety/privacy-adjacent: wording changes need a ruling. Not in the approved PNGs.

**State in the code:** none

## F-435 (b) Challenge join screen

**Problem:** The screen has no header or back button, the 18+ checkbox sits above its label outside any card, the join button is disabled with no hint, the legal text is 11 pt, and a sentence is missing its noun.

**Sources:** LOC-739__visual-sweep.md 055 ChallengeJoin

**Severity:** none given

**Full evidence:** "I am 18 or over"; "Completing a challenge with a final score of 50 or more earns free for life."; repeated "(with coaching)".

**State in the code:** none

## F-436 (b) Create group screen

**Problem:** The intro duplicates the Groups tab text, counter formats differ from other screens, and a disabled "Create" button sits alone in its own card with no hint.

**Sources:** LOC-739__visual-sweep.md 064 CommunityGroupCreate

**Severity:** none given

**Full evidence:** "0/40", "0/140" vs "0 of 280". Approved-Community.png shows the Groups tab with "Train with others" text and "+ New group" but not the create form.

**State in the code:** none

## F-437 (b) Group members screen

**Problem:** The title concatenates the group name and the word "members" ("Leeds lifters members") and the empty card is full-bleed.

**Sources:** LOC-739__visual-sweep.md 065 CommunityGroupMembers

**Severity:** minor

**Full evidence:** 065 render; empty-card part shares the fix in F-349.

**State in the code:** none

## F-438 (b) Community rules screen

**Problem:** Rule headings are ALL CAPS with trailing periods and the intro is large grey type in a card.

**Sources:** LOC-739__visual-sweep.md 066 CommunityRules

**Severity:** minor

**Full evidence:** "TRAINING TALK ONLY."

**State in the code:** none

## F-439 (b) Add gym screen

**Problem:** "Optional" is said three times, a disabled "Add gym" button sits in its own card with no hint, and wording is awkward.

**Sources:** LOC-739__visual-sweep.md 068 CommunityGymAdd

**Severity:** minor

**Full evidence:** Overline "OPTIONAL" over "Website (optional)" and "Gym company (optional)"; "Only you can see it as soon as you add it."

**State in the code:** none

## F-440 (b) Find people screen

**Problem:** Row cards touch with no gap.

**Sources:** LOC-739__visual-sweep.md 069 CommunityFindPeople

**Severity:** minor

**Full evidence:** Same as 005/021. Approved-Community.png uses hairline-divided rows on the Groups tab, a different list style, and the People tab is not shown.

**State in the code:** none

## F-441 (b) People list screen

**Problem:** Title and body repeat each other ("Nobody here yet" and "No one to show yet.") and the empty card is full-bleed.

**Sources:** LOC-739__visual-sweep.md 070 CommunityPeopleList

**Severity:** minor

**Full evidence:** Empty-card part shares the fix in F-349.

**State in the code:** none

## F-442 (b) Community conversation screen

**Problem:** "This conversation has ended." is printed twice and the header says "Messages" instead of the person's name.

**Sources:** LOC-739__visual-sweep.md 073 CommunityConversation

**Severity:** none given

**Full evidence:** Message appears above and below a divider; sweep notes it may be a harness artefact, so confirm on a device first.

**State in the code:** none

## F-443 (b) Group chat screen

**Problem:** The message composer sits at the top under the empty message instead of docked at the bottom, and "Send" is dim.

**Sources:** LOC-739__visual-sweep.md 074 CommunityGroupChat

**Severity:** none given

**Full evidence:** 074 render. Confirm on a device before changing.

**State in the code:** none

## F-444 (b) Set new password screen

**Problem:** "Save password" is enabled with empty fields while similar buttons elsewhere are disabled.

**Sources:** LOC-739__visual-sweep.md 082 SetNewPassword

**Severity:** minor

**Full evidence:** 082 render. Sign-in and password screens are not in the approved PNGs.

**State in the code:** none

## F-445 (b) Settings sub-screens (Snapshots, Import, Credits) copy

**Problem:** Technical jargon appears in user-facing text: "database", "unmatched exercises are created in your library", "barcode misses fall through to OFF's API".

**Sources:** LOC-739__visual-sweep.md 089 Snapshots; LOC-739__visual-sweep.md 094 Import; LOC-739__visual-sweep.md 098 Credits

**Severity:** minor

**Full evidence:** Plain-language rewrites; settings are not in the approved PNGs.

**State in the code:** none

## F-446 (b) Setup complete (ProSetupComplete) screen

**Problem:** Numbered steps go 1, 2, then 4 with the primary button between 2 and 4, plus mixed naming ("switch to Calm" vs "Calmer coaching"), fragment copy and an uneven status grid.

**Sources:** LOC-739__visual-sweep.md 104 ProSetupComplete

**Severity:** high (top 10)

**Full evidence:** "so Coach can make"; status tiles 2+1 uneven grid; "Built around your 4 days."; "Precision Coaching". Onboarding is not in the approved PNGs.

**State in the code:** none

## F-447 (b) Cross-app pattern E, text squeezed beside fixed controls

**Problem:** Six screens squeeze descriptions into a narrow column beside fixed-width controls.

**Sources:** LOC-739__visual-sweep.md Pattern E text squeezed beside fixed controls

**Severity:** none given

**Full evidence:** Pattern E (includes Edit workout, see F-418).

**State in the code:** none

## F-448 (b) Cross-app pattern F, disabled main button without a reason

**Problem:** About 10 screens have a disabled main button with no reason shown or one far away.

**Sources:** LOC-739__visual-sweep.md Pattern F disabled primary with missing or far hint

**Severity:** none given

**Full evidence:** Pattern F (for example Create group, Add gym, Challenge join, Wellbeing check). Solid main-button work built on the combine branch changes colour, not the missing reason.

**State in the code:** none

## F-449 (b) Cross-app pattern G, competing main buttons

**Problem:** About 10 screens show several main actions competing on one screen.

**Sources:** LOC-739__visual-sweep.md Pattern G competing CTAs

**Severity:** none given

**Full evidence:** Pattern G. Approved-Today/Train/Coach/Community.png each show one solid ink button, which is the target on the roots; sub-screens not shown.

**State in the code:** combine branch LOC-407 60e99d6a4 (solid main button, built but unmerged) for the colour part only

## F-450 (b) Cross-app pattern I, card padding and alignment

**Problem:** About 9 screens have card padding or alignment defects.

**Sources:** LOC-739__visual-sweep.md Pattern I card padding and alignment defects

**Severity:** none given

**Full evidence:** Pattern I; 085, 086 (see also challenge footnote F-419 and evidence panel F-300).

**State in the code:** none

## F-451 (b) Cross-app pattern K, robotic and jargon copy

**Problem:** About 20 screens use robotic or jargon-heavy copy.

**Sources:** LOC-739__visual-sweep.md Pattern K robotic and jargon copy

**Severity:** none given

**Full evidence:** Pattern K; per-screen instances in F-429, F-430, F-445. Approved PNG copy is plain ("Not logged today", "Log two more to assess your weight trend") on six roots only.

**State in the code:** none

## F-452 (b) Quick-start flow ("Start with a plan")

**Problem:** A quick-start user who taps "Start with a plan" lands on "Set up coaching" with no line saying why, which may confuse them.

**Sources:** LOC-400__comments.md Reviewer round 2 and QA notes ("For the lead")

**Severity:** none given

**Full evidence:** Reviewer rounds 1 and 2 noted it and left it as a design call; acceptance criterion 3 allows a working action. Onboarding is not in the approved PNGs.

**State in the code:** combine branch LOC-407 7df1225b0 (six small faults; approved candidate 6e16d601f); the explanatory line is not included

## F-453 (b) Prompt priority when two prompts qualify

**Problem:** When two prompts qualify for the single prompt slot (for example the summary's photo milestone and the Community share-days offer) there was no rule for which to show.

**Sources:** LOC-402__description.md P1-05 Depends on (LOC-360 gap G-3, L17 order)

**Severity:** none given

**Full evidence:** Ruled L17: the prompt tied to what the lifter just did, then set-up that changes coaching, then community and sharing. Build cancelled before implementing; acceptance criterion 5 tests photo milestone against share-days offer. Summary and prompts are not in the approved PNGs.

**State in the code:** none

## F-454 (b) Prompt rows, safety rows and large text

**Problem:** Some prompts carry founder-ruled decisions (injuries set-up visibility, Community sharing default), safety rows must not be touched, and prompt rows must wrap in full at 2.0 text without cutting off a decision.

**Sources:** LOC-402__description.md P1-05 Risks

**Severity:** none given

**Full evidence:** Lead note: Goal lock, Wellbeing check and Beat are not prompts and keep their show and hide conditions under calm mode or an open flag; day-zero coaching set-up stays a card when it is the only object; B-TAB-COACH-4 stays; Today "needs you" line is the ranked decision line (L10, P1-10). Build never started. Approved-Today.png "Coaching / Latest review / Next check-in" rows are not these prompts.

**State in the code:** none

## F-455 (b) Text input edges

**Problem:** Input borders are amber when idle rather than ink at rest with amber only while focused.

**Sources:** LOC-362__transformation-roadmap.md P1-20 (input edges)

**Severity:** none given

**Full evidence:** Criterion 4: "ink edge at rest, primary only while focused". No text input appears in the approved PNGs, so not (a).

**State in the code:** none

## F-456 (b) Training set-up and first-run polish

**Problem:** Two doors lead to the same plan plus a second confirm, the manual builder preselects a goal and four days (against the no-defaults law), "Past blocks" opens a screen backed by MesocycleBuilder, plan switching is buried, step labels disagree, alerts appear during build, email sign-up returns to a sheet in the wrong mode, and the policy link loses a half-typed form.

**Sources:** LOC-362__transformation-roadmap.md P2-13

**Severity:** none given

**Full evidence:** PlanLibraryScreen.js, PlanDetailScreen.js, ManualBuilderScreen.js, PlansScreen.js, ProOnboardingScreen.js, AuthSheet.js, WelcomeScreen.js; B-J2-10 provisional calorie line is food-adjacent; B-J1-2 (consent page) recorded as found and untouched (L19). Partial relevance: Approved-Train.png "Manage programme" rows include "Training blocks / Previous blocks and long-term progress" and "Plan library", so plan switching and past blocks have doors, but the flows behind them are not shown.

**State in the code:** none

## F-457 (b) Dormant billing screens carry display edits on the unmerged combine branch

**Problem:** The unmerged combine branch edits two dormant billing screens (ProUpgradeScreen.js and SubscriptionScreen.js) although CLAUDE.md Section 2 says billing is never changed without the founder's permission, stated exactly and answered with an explicit "proceed". The edits are display-only on screens that are unreachable while FULL_ACCESS_FOR_ALL is on, but no founder approval is recorded for them.

**Sources:** LOC-398__comments.md Reviewer round 1, Blocking 3 (billing surface undisclosed); LOC-398 and LOC-427 candidate-report section 3 "Billing surface touched" (corrects the round 1 statement); LOC-427 comments 18 Nov (lead ruling on point 3, accepted as it stands); LOC-399 / LOC-493 candidate-report (separators in the two billing screens); LOC-407 integration evidence

**Severity:** none given (a blocking review finding on LOC-398, round 1)

**Full evidence (observed with git in the LOC-756 workspace):** `git diff --stat 942a44e0d b85940495 -- src/screens/ProUpgradeScreen.js src/screens/SubscriptionScreen.js` = 2 files, 7 insertions, 5 deletions. Build 3 candidate `89678ce10` (combine copy `60e99d6a4`, LOC-398/427): three `variant="outline"` changed to `variant="secondary"` in ProUpgradeScreen.js ("Skip for now", "Restore purchases", "What stays if you switch back to Free later", per the LOC-427 report). Build 4 candidate `a6acf6ca7` (combine copy `75e03cedd`, LOC-399/493): the review meta line in ProUpgradeScreen.js now uses `joinDot(...)`, and a `DOT_JOIN` separator replaces a spaced hyphen in SubscriptionScreen.js. Disclosure: the round 1 claim "no billing file touched" was wrong, and the LOC-427 candidate report corrected it; the lead ruled on 18 Nov that the three variant lines are accepted as they stand and that the LOC-493 edits are display separators only. The lead's ruling is not the founder's permission that CLAUDE.md Section 2 asks for. No handler, price, product id or purchase path is in these hunks (observed in the diff); `src/lib/payments` is untouched.

**Condition (carry into the implementation plan):** before the combine branch merges, either state these hunks to the founder and get an explicit proceed, or revert them. If the new design replaces the Button variants and the separators anyway, the hunks may be dropped with the build.

**State in the code:** `89678ce10` / `60e99d6a4` (variants), `a6acf6ca7` / `75e03cedd` (separators); on the combine branch head `b85940495`, not on main

## Raw findings not turned into a register row (70)

Each was read and set aside for the reason given: praise or neutral inventory, a method note with no fix, or an exact duplicate of a register row (named by F-number).

| Source (document key and heading) | Area | Why not a row |
|---|---|---|
| LOC-362__transformation-roadmap.md / R-07 | textMuted contrast | LOC-362 R-07: draft risk (darkening textMuted to #8C8C88 would fail AA on surface2 and surface3), already resolved by lead ruling L9 (textMuted stays #9C9C9C; P1-08 criterion 6). No fix needed beyond not making that change; carry the constraint into any new light-theme token review. |
| LOC-353__baseline-inventory.md / Part A 3.3 Structure engine has no fallback | Programme creation / structure engine | Programme creation, structure engine has no fallback: source labels it "by design (deterministic engine)"; failure is calm and logged, an inventory fact with no fix requested. |
| LOC-353__baseline-inventory.md / Part B 2.3 Segmentation v1 never loaded, scans not comparable | Photo analysis / segmentation model | Photo analysis, segmentation v1 never loaded: past defect already mitigated per source (v2 bundled, recalibration note "Scores were recalibrated in an update." shown); neutral history, no open fix. Not verified on main. |
| LOC-354__journey-audit.md / B-J11-6 | Coach tab as sole Settings door | Coach tab dot with Settings only reachable from Coach: duplicate of B-J12-1 (Settings door via Coach gear), owned by the Settings/navigation bucket; Approved-Coach.png shows the Settings link on the "Your coaching plan" heading and no gear. |
| LOC-354__journey-audit.md / B-TAB-COACH-1 to 3 | Coach tab | Coach tab B-TAB-COACH-1 to 3: pure roll-up of B-J12-1 (Settings door, other bucket), B-J11-1 (F-124) and B-J2-5 (F-070). |
| LOC-355__competitive-benchmark.md / Section 7 differentiation (points 1 to 4) | Product differentiation, coaching and constraints | Product differentiation (inspectable coaching, safety, constraints): strategy and positioning note with no discrete defect; Approved-Coach.png does put "View coaching review" in the centre of the tab. |
| LOC-361__independent-review.md / 3 R-04 and 4 spot-check 3 misreading of working doors | Direction review accuracy | Direction review accuracy (Community header glyphs misread as decoration): review-process note; the point (working doors Search, Activity, Messages must be kept) is carried in F-129. |
| LOC-361__independent-review.md / 10 What could not be verified | Review coverage | LOC-361 "What could not be verified": coverage note with no fix. |
| LOC-361__comments.md / Release comment doubts and delivery summary | Direction review outcomes | LOC-361 release comment, lead's five doubts and outcomes: process summary of review outcomes with no fix. |
| LOC-739__findings.md / "Your screenshot" check: no auto-selection of answers | Weekly check-in pre-selection | LOC-739 "Your screenshot" check, no auto-selection of answers: clarification, not a defect (the real defect, the pre-selected training guess, is F-082). |
| LOC-739__description.md / Founder request | Weekly check-in and overall quality | LOC-739 founder request on check-in quality: cancelled request (superseded by LOC-742); its specific defects are in F-073 to F-085. |
| LOC-399__comments.md / Reviewer round 0, finding 5 (AC-0.13) | Frozen style blocks | LOC-399 reviewer finding on frozen style blocks (AC-0.13): review-process item already answered in the 96a9507d report (only ExerciseDetailScreen.js gained layout keys). |
| LOC-399__comments.md / Candidate hand-over: scale of change | Integration planning | LOC-399 scale of change (86 files over the 50-file notice): process and integration-risk note with no defect; build cancelled before integration. |
| LOC-353__baseline-inventory.md / Part A 1.1 absent logging features | Workout logger / missing capabilities | Neutral inventory of founder-ruled absences in the logger (no RPE input, no per-set RIR picker, no tempo, no plate maths, no e1RM while logging), pinned by tests; source says do not re-propose. |
| LOC-353__baseline-inventory.md / Part A 1.1 Keyboard auto-dismiss | Workout logger / keypad | Behaviour note (numeric keyboard auto-dismisses after 5 seconds); the source does not frame it as a defect and no fix is proposed. |
| LOC-353__baseline-inventory.md / Part A 1.3 WorkoutSummary size note | WorkoutSummary | Size note on WorkoutSummaryScreen (read-only history view plus many cards); gives line counts only, no defect; the clutter is carried in F-206, F-212 and F-223. |
| LOC-354__journey-audit.md / J7 chart quality (sparkline colour, history cap) | Lift sparklines and Exercise Detail history | By design (comment B5): sparkline up/down is also carried by the +x% text, and the Exercise Detail history cap of 8 sessions is deliberate; no fix proposed. |
| LOC-361__independent-review.md / R-14 Medium: the lift-chart count is wrong | Direction tap-count table (Coach, Lifts) | Correction to a tap count in the design direction ("2 taps" should read "3 taps + 0 scrolls"); a wording correction in a document, the chart-depth fix itself is in F-163. |
| LOC-362__executive-assessment.md / ## The four changes that matter most (2 and 3) | Shared components, Today, workout screen | Executive-summary restatement of roadmap items P1-03 to P1-11 (shared buttons, cards, prompts, Today and workout rebuild); covered by F-246, F-206, F-186 to F-191. |
| LOC-362__comments.md / L12, L13 | Record corrections, widths and text sizes | Lead rulings L12 and L13 correcting wave-1 claims (lift chart is 3 taps and 0 scrolls, tab titles stay h1 32, placeholder finding is one-site, anchors drawn at 360 dp and 1.3 and 2.0 text scale); process corrections with no fix of their own, chart depth is in F-163 and tab-title constraint in F-217. |
| LOC-353__baseline-inventory.md / Part B 1.3 Label photo upload to Open Food Facts | Nutrition / ScanLabel / privacy | LOC-353 baseline inventory Part B 1.3 label photo upload to Open Food Facts: a neutral inventory note on an opt-in setting that is default off with retries; no defect stated. The privacy-copy check for the other third-party lookups is F-258. |
| LOC-354__journey-audit.md / Findings register risk notes (B-J3-3, B-J3-5, B-J8-1) | Implementation risks for plan builder, plan change and nutrition ring | LOC-354 findings register risk notes (B-J3-3, B-J3-5, B-J8-1): an implementation risk note with no fix of its own (exercise picker shared with logger, plan-change touching ED floors, nutrition ring must stay colour-neutral so no adherence colours). The ring constraint is carried in F-257 and F-263; the other two risks belong to the plan-builder and plan-change rows owned by other buckets. |
| LOC-353__baseline-inventory.md / 3.1 Shadow and elevation usage | Design system / elevation | Neutral observation (22 shadow uses, glow on three hero surfaces); source explicitly does not frame it as a defect. |
| LOC-354__journey-audit.md / B-J14-5 | Training-day and rest-timer notification schedule | Audit item B-J14-5 was skipped ("NOT DETERMINED", trainingHabitSchedule.js not read); no defect established. |
| LOC-354__journey-audit.md / Safety-adjacent list | ED-safety adjacent findings | Process note: list of safety-adjacent findings (B-J10-x, B-J9-5/6, B-J12-4, B-J2-10, B-TAB-COACH-4) awaiting a founder and ED-safety owner decision with no change proposed; the in-bucket member B-J12-4 is covered in row F-038, the rest belong to other buckets (check-in/coach, logger). |
| LOC-361__independent-review.md / 9 Rulings for the lead (ten items) | Design direction decisions pending | Process note: ten open direction decisions for the lead (record line, celebration colour, Settings door, signature primitives, sweep phasing and others) belonging to the superseded LOC-360 direction; the in-bucket items are covered in rows F-017 (signature primitives) and F-337 (Settings door), the rest belong to other buckets. |
| LOC-739__visual-sweep.md / 080 SettingsAccount | Account settings | LOC-739 080 SettingsAccount: "IDENTITY" section with a single email row, judged fine by the source. |
| LOC-353__technical-assessment.md / 7.2 step 3 Tier-1 enablers order | Process / redesign migration | sequencing recommendation for shared enabler changes in the old redesign plan; no defect, and the new founder-approved design replaces the plan |
| LOC-353__technical-assessment.md / 7.2 step 4 Screen restructure order | Process / redesign migration | recommended screen restructure order of the old plan; process recommendation, superseded by the new design (LOC-742) |
| LOC-353__technical-assessment.md / 7.2 steps 5 to 7 | Process / protected systems and redesign history | recommendation to keep protected systems out of visual work and not resurrect rejected designs; process guidance, carried as a rule in F-391, no separate fix |
| LOC-353__description.md / Limitations / acceptance | Audit process | audit limitation note (source-only, no device walk); method note with no fix, the device-pass gap is covered by F-382 |
| LOC-353__baseline-inventory.md / 4 Section 11 item 23 Taste versus delivered look | Redesign process / evidence | founder-taste lesson that a design law is necessary but not sufficient; process insight, no fix |
| LOC-354__journey-audit.md / Not determined, not done, and limits | Audit evidence and process | audit limits (no interactive launch, derived results); method note, device pass covered by F-382 |
| LOC-354__runtime-evidence.md / Executive summary and Step 12 | Process, ability to run the app interactively | audit environment could not launch the app (no emulator, no react-native-web); method note, covered by F-381 and F-382 |
| LOC-354__runtime-evidence.md / 3 Attachments | Audit evidence completeness | audit attachments withheld (no contact sheet); evidence-packaging note, no fix |
| LOC-355__competitive-benchmark.md / Section 2 Not verified and Section 11 Limitations | Process, research evidence quality | competitor research sources unreadable and weaker evidence; research-quality note, no fix |
| LOC-355__comments.md / Closing comment limitations | Process, stale Volyume renders | Volyume renders for comparison were stale (six tabs, pre-D231); note that findings C-1, C-3, C-4 need a fresh baseline, no code fix |
| LOC-355__description.md / Acceptance criteria and ground rules | Audit brief | audit brief asked for an onboarding comparison that was not possible; audit gap with no fix |
| LOC-355__competitive-benchmark.md / Section 3 Strong visual note | Competitive context, dated look versus logging speed | competitive context note (Strong looks dated yet rated 4.9); neutral inventory, no fix |
| LOC-356__visual-craft-audit.md / 9 Limitations | Audit coverage and process | audit coverage limits (35 of 131 renders not completed); later covered by the LOC-739 119-screen reference set, no fix |
| LOC-356__comments.md / Run history (2026-11-14) | Audit process | delivery note: first audit run ran out of turns, resolved on rerun |
| LOC-356__comments.md / Delivered comment limitations | Audit coverage | audit coverage limits and note that the logger header example is a harness artefact; covered by F-386 and F-201 |
| LOC-361__independent-review.md / 5 Logging interactions table (non-logging counts rising or lost) | Direction tap-count claims | review comment on a superseded direction document ("no count is higher" claim); corrected in the roadmap, no code state |
| LOC-361__independent-review.md / 8 Internal contradictions (list of ten) | Direction, concepts and audits consistency | list of ten contradictions inside the superseded direction and concept documents; resolved by roadmap rulings, no code state |
| LOC-361__description.md / Process note, parked until release | Process | process note, task parked until released; no defect |
| LOC-739__comments.md / Stop comment and delivery summary | Process | delivery note: LOC-739 stopped as superseded by LOC-742, findings carried into this register |
| LOC-739__visual-sweep.md / Coverage note (render basis) | Process | coverage note for the visual sweep (react-native-web renders, spot checks only); method note, covered by F-385 |
| LOC-362__executive-assessment.md / ## Honest limits | Evidence quality, process | executive-assessment honest limits (nothing run on a phone, estimates); method note, covered by F-382 |
| LOC-362__description.md / Task brief | Process, parked task | process note, task parked until release comment; no defect |
| LOC-362__comments.md / Closing comment, limits | Process, evidence | assessment limits and a self-contradiction in LOC-354 on the weigh-in strip position, already resolved by following render order; thirteen safety items raised for routing, no fix of its own |
| LOC-362__transformation-roadmap.md / R-14 | Lift chart tap count | tap count to the lift chart was wrong in a draft and ruled (3 taps, 0 scrolls); review correction, no fix |
| LOC-362__transformation-roadmap.md / Section 13 Limits | Evidence quality | roadmap limits (no device run, estimated efforts, same LOC-354 contradiction); method note |
| LOC-362__transformation-roadmap.md / Section 11 Not adopted | Rejected proposals | list of proposals withdrawn or banned; neutral inventory of rejected ideas, no fix |
| LOC-396__description.md / Lead note: premise read from code only | Process, evidence | lead note that the sign-out finding was read from code and must be reproduced in a test first; delivery instruction for the sign-out build (LOC-396/425), fix owned by another bucket |
| LOC-396__comments.md / Handovers 16 to 19 Nov 2026 | Process, delivery | delivery note: sign-out fix stalled behind a platform hold; fix itself is the sign-out truth item (LOC-396/425, combine branch ef2f99dc8), owned by another bucket |
| LOC-397__comments.md / Review stage and handovers 16 to 17 Nov 2026 | Process, delivery | delivery note: mount-test review opened by mistake and builder runs lost; no fix beyond F-251 |
| LOC-398__candidate-report.md / Acceptance criterion 3 (counting) | Roadmap counts for Button call sites | roadmap count of no-variant buttons did not match code (133 sites found); candidate report corrected it, no defect left |
| LOC-398__comments.md / Handover 16 Nov 17:38 UTC and later parking | Process, delivery | delivery note: first builder run ended with exit 143 and a review stage opened by mistake |
| LOC-399__comments.md / Reviewer round 0, finding 3 (render blocker claim) | Paper-render evidence (AC-0.3 and AC-0.4) | reviewer finding that the render claim was wrong; fixed (Chromium rebuilt, 72 before/after pairs rendered), no open item |
| LOC-399__comments.md / Cancellation 26 Nov 2026 | Process | delivery note: number-format work cancelled, reviewer findings carried; the real fixes are in F-207 and F-425 |
| LOC-400__comments.md / Reviewer-opus-1 round 1, Blocking 1 (render claim) | Paper-render evidence for check-in | reviewer finding that the check-in render claim was wrong; fixed in round 2 with renders attached |
| LOC-400__comments.md / QA round 1 and 2, checklist gaps | Device checklist coverage | QA finding that the device checklist lacked 360 dp, text scales and light theme; fixed across revisions and approved 17 Nov |
| LOC-400__comments.md / Handover 16 Nov 22:35 UTC | Process, delivery | delivery note: first builder runs ended early four times, handed over, completed and approved |
| LOC-401__comments.md / Cancellation of builds 6 to 10 (also LOC-402, LOC-403, LOC-404, LOC-405 comments, 26 Nov 2026) | Process, plan status | delivery note: builds 6 to 10 cancelled unstarted on 26 Nov 2026 as superseded by LOC-742; their real fixes are carried in F-300, F-422, F-160, F-453, F-454 and the other rows |
| LOC-353__baseline-inventory.md / 1.3 item 6 Modal presentation only on Nutrition stack | Navigation / presentation consistency | Neutral inventory: modal presentation only on the Nutrition stack and every stack screen drawing its own header; no defect stated. |
| LOC-353__baseline-inventory.md / 1.4 CoachingSetup and RecapStory alias routes | Navigation / alias routes | Neutral inventory: RecapStory and CoachingSetup are alias routes, marked "intentionally unusual", no fix asked. |
| LOC-353__baseline-inventory.md / Part B 3 Gym challenge not live in production | Community / gym challenge | Neutral inventory: gym challenge built but no production challenge yet; status note, not a defect. |
| LOC-354__journey-audit.md / B-J11-5 | Tab bar during workout | Observation marked "fine by design; keep": tab bar hides during a workout and the mini-bar returns. |
| LOC-354__runtime-evidence.md / 2 Fixed-state caveat | Paper-render seeded persona, Today screen | Test-harness note: the seeded persona has one extra undismissed nudge on Today renders; a fixture caveat, not an app defect. |
| LOC-355__competitive-benchmark.md / Principle 10 and Section 10 Motion | Motion in frequent interactions | Design principle quoted from Apple HIG motion guidance in the benchmark; no specific defect or fix on any screen. |
