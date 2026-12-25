/**
 * F-431 (LOC-866, LOC-855 piece 9): Volume heatmap copy and layout.
 *
 * The register found: two vocabularies (the figure legend "Low / Steady / Growing / Very
 * high" against the row headers "HOLDS YOUR SIZE . 11"), the same fact four ways (chip, note,
 * summary and every one of 17 rows saying "N sets so far this week"), period chips that wrap
 * ("4 / weeks"), unlabelled mini charts, and caps headers.
 *
 * Pure checks on the real label helpers and the real judgement, plus source guards on the
 * screen (the full behaviour is pinned by VolumeHeatmapScreen.test.js, which runs unchanged
 * apart from the re-pinned strings it names). Fails on the code before this change: the
 * heading helper and the ScalePicker did not exist.
 */
const fs = require('fs');
const path = require('path');

const RAW = fs.readFileSync(path.resolve(__dirname, '../VolumeHeatmapScreen.js'), 'utf8');
const SRC = RAW.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const {
  VOLUME_BAND_LABELS, VOLUME_TONE_LABELS, volumeGroupHeading,
} = require('../../lib/volumeBandLabels');
const { GROUP_ORDER, toneForGroup } = require('../../lib/volumeJudgement');

describe('F-431 one vocabulary: the header starts with the legend\'s word', () => {
  test('every group heading is "<legend word>: <band word>", in the figure legend\'s own tone', () => {
    for (const group of GROUP_ORDER.filter((g) => g !== 'below_maintenance')) {
      const heading = volumeGroupHeading(group);
      const toneWord = VOLUME_TONE_LABELS[toneForGroup(group)];
      expect(heading.startsWith(`${toneWord}: `)).toBe(true);
      expect(heading.toLowerCase()).toContain(VOLUME_BAND_LABELS[group].toLowerCase());
      expect(heading).not.toMatch(/—|too much/i);
    }
  });

  test('examples', () => {
    expect(volumeGroupHeading('maintenance')).toBe('Steady: holds your size');
    expect(volumeGroupHeading('below_maintenance')).toBe(''); // the lowest band is never headed
    expect(volumeGroupHeading('beyond_studied')).toBe('Very high: more than needed');
    expect(volumeGroupHeading('not_a_group', 'x')).toBe('x');
  });

  // RE-PINNED (layout, design audit r8 V-044): the group heading is the kit SectionHeader (sentence case title, the
  // band dot and the count as its trailing read-out), no longer a bullet and a Type label of the screen's own.
  test('the screen draws the heading in sentence case through the SectionHeader, never an overline', () => {
    expect(SRC).toMatch(/<SectionHeader\s+title=\{group\.heading \?\? group\.label\}/);
    expect(SRC).not.toMatch(/overline/);
    expect(SRC).not.toMatch(/uppercase|textTransform|toUpperCase/);
  });
});

describe('F-431 the same fact once', () => {
  test('a row shows the figure alone; the sentence is only its spoken label', () => {
    expect(SRC).toMatch(/const figureText = windowWeeks === 1 \? setsWords : `\$\{setsWords\} a week`;/);
    expect(SRC).toMatch(/<Type role="valueSmall">\{row\.figureText\}<\/Type>/);
    expect(SRC).toContain('const sentenceText = windowWeeks === 1');
  });

  test('the note under the chips only exists for an average over fewer weeks than the chip names', () => {
    expect(SRC).not.toContain("'Sets logged since Monday'");
    expect(SRC).not.toContain('Average sets a week over the last');
    expect(SRC).toContain('The average covers the ${divisor} of the last ${windowWeeks} weeks you logged in.');
  });
});

describe('F-431 period chips fit and the mini charts say what they are', () => {
  test('both window controls are the one SegmentedControl, with their spoken prefixes', () => {
    expect((SRC.match(/<SegmentedControl/g) || []).length).toBe(2);
    expect(SRC).not.toMatch(/<WindowChips/);
    expect(SRC).toContain('accessibilityLabel: `volume window: ${w.label}`');
    expect(SRC).toContain('accessibilityLabel: `volume trend window: ${w.label}`');
  });

  test('a line says once that each bar is a week, and each chart\'s spoken name says what it shows', () => {
    // LOC-1117 Q21 (owner ruling): the paragraph is gone; each chart's spoken name keeps saying what it shows.
    expect(SRC).not.toContain('Each bar is one week of sets for that muscle.');
    // Re-pinned 2026-12-20 (design round 4, X-012): one bar per muscle; the row's spoken name says the average and the window.
    expect(SRC).toMatch(/accessibilityLabel=\{`\$\{MUSCLE_DISPLAY_NAMES\[muscle\]\}, \$\{figureLabel\}, last \$\{weeks\} weeks`\}/);
  });
});

describe('F-431 hard bounds: judgement and recovery-week gating are untouched', () => {
  test('the same judgement, population and recovery-week reads', () => {
    for (const piece of [
      'judgeWeek({ muscle, sets, role: roleFor(planContext.roles, muscle) })',
      'bandGroupFor({ muscle, status, hasCredit, planTrained: planContext.planTrained })',
      'const unjudged = recoveryWeek || !view || view.loggedRows === 0;',
      'PLANNED_BLOCK_RECOVERY',
    ]) expect(SRC).toContain(piece);
  });
});
