# LOC-800: round 3d check fixes, items 61 and 62, and a clip guard (spec)

The CEO decision on LOC-799, recorded here so the code edits cite it. Source: the LOC-800 task description and
"Round 3d check", items 61 and 62, in `docs/design/stage2-piece3-design-review.md` at e43d762bc.

- **61 (M, class, regression from the item 60 fix):** the producer is the blanket no-break join in `T` (`src/preview/kit/Type.js`, `joinFigureUnit`). The rule is now two-part and both parts hold at every size: (a) a figure and its unit never split mid-run, and (b) no text is ever clipped or pushed past its container.
- Large display figures (the hero sizes in the kit) must render figure and unit as separate unbreakable pieces in a wrapping row, so "1,992" and "kcal/day" each stay whole and the unit moves down when the line is too narrow. Do not shrink type to fit.
- **62 (M, `coach-setup` at 360 and at 2.0x):** training-style card titles ("Powerbuilder", "Minimalist") are cut off or run past the card border. Fix it at the card layout that draws these cards: titles are never truncated, never cut mid-word and never overflow the card; when a title cannot fit its card at the current width and text size, the cards reflow to fewer per row (one per row if needed) so every title fits whole.
- Sweep every preview card grid and chip row in 2a and 2b for fixed-width columns holding a single long word, and list each hit.
- **Recurrence guard (class, covers 61 and 62):** add a clip check to the paper-render harness: report every text element whose content is wider than its own box or than its nearest clipping ancestor, with a 1 px tolerance.
- Change preview code only (`src/preview/**`, `scripts/paper-render/**` and their tests, `docs/design/**`).
