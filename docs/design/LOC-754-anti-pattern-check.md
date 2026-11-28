# Anti-pattern check of the approved design

LOC-754 (LOC-742 stage 1, piece 2). Written 2026-11-28 by senior-opus-1. Checked against six approved PNGs and the prototype CSS. Impeccable framework used as a checklist from its published anti-pattern categories (not invoked as a live audit, per the owner's "keep it lean"); Nielsen's ten heuristics (nngroup.com/articles/ten-usability-heuristics, from memory).

## AI-generated design anti-patterns

| Anti-pattern | Result | Exact element |
|---|---|---|
| Generic gradients | Pass | No gradient anywhere; flat `#fff`, `#f4f5f5`, `#191b1e` |
| Fake luxury (gold, glass, dark glow) | Pass | Amber is a marker only; no blur, no shadow (prototype has no `box-shadow`) |
| Excessive rounded cards | Pass, near-miss | Only one grey panel per screen (radius 12 px), lists are hairlines. Near-miss: Progress stacks a ring section plus a "Personal best" panel plus one ring metric and a plain "20 Sets" metric, the busiest screen |
| Arbitrary badges | Pass | None; status is in words ("Training block on track", "Due in 5 days") |
| Oversized headings | Pass | Page title 25 px, subject 26 px; quieter than HIG Large Title 34 pt |
| Greetings ("Good morning, Allan") | Pass | Today opens on "Today" and the date |
| Meaningless illustrations | Pass | Icons only, line style, each tied to a row |
| Duplicated statistics | **Hit** | "1 of 4 Workouts done" on both Today ("Your week") and Progress ("Training this week"); "Injuries & limitations" row on Train and Coach (S7). The Today copy is defensible as a glance; the Coach "Your week" row that links to a weekly summary adds a third route to the same week |
| Meaningless emphasis | Pass, near-miss | Weight 600 is used only for headings, values and buttons. Near-miss: Train's "Week 3 of 8" is 600 ink while its partner "4 workouts per week" is muted; justified (one is status, one is fact) |
| Visual competition | Near-miss | Today: two grey-panel actions ("+ Log weight", "+ Log food") at weight 600 sit close under the charcoal Start workout; they do not outrank it, but at large text sizes they will (S2) |

## Impeccable checklist

| Area | Result | Element |
|---|---|---|
| Hierarchy | Pass | One primary per screen |
| Typography | Pass | Two heading sizes, 600/500/400, tight heading leading, tabular numbers |
| Colour | Pass, with rule | Amber 2.03:1 on white must never carry text or sole meaning (assessment (c)) |
| Spacing rhythm | Pass | 24 px side margins, 20 to 21 px section gaps |
| Touch / interaction | Near-miss | 44 px targets; Android needs 48 dp (S3) |
| States (empty, loading, error) | **Hit** | Only empty states shown (Nutrition 0 kcal, Progress photos "Add your first set"); no loading, offline or error (S11) |
| Responsiveness / text scale | **Hit** | `nowrap` labels and six tabs will not survive large text on 360 dp (S1, S2) |
| Copy | Pass, near-miss | Plain British English. Near-miss: raw handle "allansdoug" on Coach (S8) |

## Nielsen heuristics

| Heuristic | Result | Element |
|---|---|---|
| 1 Visibility of system status | Pass, near-miss | Week bar, rings, "Not logged today". Near-miss: empty ring reads as broken (S5); no unread counts in Community (S14) |
| 2 Match with real world | Pass | "kcal remaining", "Week 3 of 8" |
| 3 User control and freedom | Not assessable | Undo and back behaviour not shown |
| 4 Consistency | Near-miss | lb vs kg across samples (S13) |
| 5 Error prevention | Not assessable | No forms shown |
| 6 Recognition over recall | Near-miss | Unlabelled "•••" (S6) |
| 7 Flexibility | Pass | Log weight and food reachable from Today and their own screens |
| 8 Minimalist design | Near-miss | Duplicated rows (S7) |
| 9 Error recovery | **Hit** | No error state designed (S11) |
| 10 Help | Pass | Coach "View coaching review" explains reasoning; Methodology reachable in the current app |

Summary: three hits (duplicated statistics and rows, missing loading/error states, large-text and six-tab fit), seven near-misses, everything else passes. None of the hits is part of the identity; all are fixable without changing it.
