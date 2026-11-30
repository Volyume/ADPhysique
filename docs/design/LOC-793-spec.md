# LOC-793 spec (CEO decisions on LOC-792, round 3b check items 54 to 58)

Base: 50468f1d51898961fa50e7466f384eda5085ed7a. Preview code only (src/preview/**, scripts/paper-render/**, docs/design/**).

- **54 (M, `volume-heatmap`):** the preview carries the same explaining words as the live screen, drawn from the persona: ONE legend for the figure, the rows grouped under band headings with counts, and a band word in each row's spoken label, with the range bar hidden from screen readers.
- **55 (M, `lifts`):** the headline and the list come from ONE producer. The headline count is the number of lifts in the improved list that item 48's filter builds (`LIFTS_IMPROVED`), and the "of M" total is the number of tracked lifts in that same persona data.
- **56 (M, class of item 1):** the persona's food log becomes ONE dated list in the sample data, and every food figure derives from it: the diary, Trends (`KCAL_WEEK`) and the weekly story.
- **57 (L, class, `exercise-progress` at 2.0x):** no value label sits where the plotted line can cross it.
- **58 (M, class, `nutrition-food-insights` and `-calm` at 2.0x):** a bar chart's day labels sit in their own space and never overlap a bar track.
