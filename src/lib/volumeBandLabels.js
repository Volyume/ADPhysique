/**
 * volumeBandLabels.js: the ONE display map from a muscle's weekly-set band to
 * the words a person reads (register D214 addendum 9 for the single map;
 * D219 lane A5, design 5.3 for the bands).
 *
 * D219 retired the five words the old engine status carried ("Under the
 * range", "Just enough", "In range", "Near the limit", "Too much"): they were
 * judged against a landmark table that ignored the plan's own intent, so 27
 * weekly sets on a muscle the person picked to bring up read as a fault. The
 * words below name the evidence bands the one band function returns
 * (src/lib/plan/bands.js; Pelland's tiers, 03-SCIENCE.md Q3b), and a muscle
 * the plan did not raise reads "Above normal growth" where a focus muscle
 * reads "Focus range". Nothing here says "too much", "near the limit",
 * "overtrained" or "junk" (D204: a screen describes), and no band below
 * "Beyond the studied range" is anything but a plain fact.
 *
 * Two tables, one meaning. `VOLUME_BAND_LABELS` names the eight GROUPS a list
 * can be sorted into (a band, with the focus range split by the muscle's role).
 * `VOLUME_TONE_LABELS` names the four TONES the figure, the legend and the
 * Progress strip paint, which fold the groups by colour. The Volume heatmap's
 * legend, the Workout Summary's badges and the check-in review read these two
 * tables only, and volumeJudgement.test.js holds them to the group and tone
 * lists.
 *
 * Pure. No React, no I/O.
 */

import { WEEKLY_BANDS } from './plan/science';

export const VOLUME_BAND_LABELS = Object.freeze({
  // Owner ruling 25 Dec 2026: the lowest band is never named or listed. The key stays for the judgement; it has no words.
  below_maintenance: '',
  maintenance: 'Holds your size',
  between: 'Holds your size, some growth',
  normal_growth: 'Usual range for growth',
  focus_range: 'Higher range for a focus',
  above_normal: 'Above the usual range',
  top_of_studied: 'Close to the upper limit',
  beyond_studied: 'More than needed',
});

// Item 14: four words that appear in NO group label above, so a word never
// means two things (a list's "Holds your size, some growth" is 6 to 10 sets only; the
// legend's old tone word of the same name was 2 to 10).
export const VOLUME_TONE_LABELS = Object.freeze({
  below: 'Low',
  building: 'Steady',
  growth: 'Growing',
  beyond: 'Very high',
});

/**
 * The set ranges behind the tables, read from the one band table
 * (plan/science.js WEEKLY_BANDS) so no screen types them by hand.
 */
const B = WEEKLY_BANDS;
export const VOLUME_GROUP_RANGES = Object.freeze({
  below_maintenance: `under ${B.maintenanceFrom} sets a week`,
  maintenance: `${B.maintenanceFrom} to ${B.maintenanceTop} sets`,
  between: `${B.maintenanceTop} to ${B.normalFrom} sets`,
  normal_growth: `${B.normalFrom} to ${B.normalTop} sets`,
  focus_range: `${B.normalTop} to ${B.focusTop} sets, for a muscle you picked to bring up in your plan`,
  above_normal: `${B.normalTop} to ${B.focusTop} sets, for a muscle your plan did not raise`,
  top_of_studied: `${B.focusTop} to ${B.studiedTop} sets`,
  beyond_studied: `over ${B.studiedTop} sets`,
});

/**
 * THE ONE FILTER (owner ruling 25 Dec 2026: "omit the body parts that say too few to hold size"). A muscle in the
 * lowest band gets no row, no group and no line in any per-muscle list, and nothing stands in for it. Every such list
 * asks here. The figure's shading, the Progress bar, the counting and the judgement itself are untouched.
 *
 * @param {string} group  a volumeJudgement GROUP value
 * @returns {boolean}
 */
export function isListedGroup(group) {
  return group !== 'below_maintenance';
}

/** The group lines, "Label: range", in list order (the (i) behind a list); the lowest band has none. */
export function volumeGroupLines() {
  return Object.keys(VOLUME_BAND_LABELS)
    .filter(isListedGroup)
    .map((g) => `${VOLUME_BAND_LABELS[g]}: ${VOLUME_GROUP_RANGES[g]}`)
    .join('\n');
}

/** The one sentence that names the four colours and what each folds. */
export function volumeToneLine() {
  const L = VOLUME_TONE_LABELS;
  return `The colours are ${L.below} (under ${B.maintenanceFrom} sets), ${L.building} (${B.maintenanceFrom} to ${B.normalFrom}), `
    + `${L.growth} (${B.normalFrom} to ${B.studiedTop}) and ${L.beyond} (over ${B.studiedTop}).`;
}

/**
 * The display words for a group. `fallback` is returned for a group the map has
 * no word for (a muscle with no band).
 *
 * @param {string} group  a volumeJudgement GROUP value
 * @param {string} [fallback]
 * @returns {string}
 */
export function volumeBandLabel(group, fallback = '') {
  return Object.prototype.hasOwnProperty.call(VOLUME_BAND_LABELS, group)
    ? VOLUME_BAND_LABELS[group]
    : fallback;
}

// The tone each group folds into. volumeJudgement.js `toneForGroup` is the source of truth;
// it imports this file, so the fold is repeated here (not imported) and volumeBandLabels.test.js
// holds the two to each other over every group.
const GROUP_TONE = Object.freeze({
  below_maintenance: 'below',
  maintenance: 'building',
  between: 'building',
  normal_growth: 'growth',
  focus_range: 'growth',
  above_normal: 'growth',
  top_of_studied: 'growth',
  beyond_studied: 'beyond',
});

/**
 * The header of a list group (LOC-866, F-431): the figure legend's own word for the colour,
 * then the group's band word, so the legend under the figure and the headers over the rows are
 * ONE vocabulary ("Steady: holds your size", "Growing: usual range for growth"). Nothing in the
 * two tables above changes; this only joins them. A group with no word returns `fallback`.
 *
 * @param {string} group a volumeJudgement GROUP value
 * @param {string} [fallback]
 * @returns {string}
 */
export function volumeGroupHeading(group, fallback = '') {
  const band = volumeBandLabel(group, '');
  if (!band) return fallback;
  const tone = VOLUME_TONE_LABELS[GROUP_TONE[group]];
  return `${tone}: ${band.charAt(0).toLowerCase()}${band.slice(1)}`;
}
