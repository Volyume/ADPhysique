/**
 * WorkoutSummaryScreen: the volume rows say what the Volume heatmap says
 * (register D214 addendum 9, census W1 to W8, 0.24 and 6.1; D219 lane A5).
 *
 * The Workout Summary's per-muscle volume card and the Volume heatmap describe
 * the same bands, and they used two vocabularies and two opposite claims (D214
 * addendum 9). RE-PINNED under D219 lane A5 (design 5.3, register D219): both now
 * read the ONE judgement every surface that judges a muscle's weekly sets reads
 * (volumeJudgement.judgeWeek: the role-aware band function, the muscle's role
 * from the active plan's facts). The five engine words ("Under the range" to
 * "Too much") and the four "ranges come from" sentences about the landmark table
 * ("your own targets always win") are gone with the landmark verdict: a muscle
 * the plan raised reads inside its focus range, never "Too much". This suite pins,
 * at source level (the screen is far too large to mount, the repo's own
 * convention for it):
 *   - the badge word and the tooltip's band names come from the judgement and its
 *     shared map, with no engine call (`getVolumeStatus`) on the judging card and
 *     no warning or error colour token;
 *   - the tooltip's own lines (W1, W2) and the history reopen's first line (W3);
 *   - the retired "ranges come from" sentences and the retired control's name are
 *     gone, and the tooltip says what the plan's role does;
 *   - British English for the verb, "programmes" (W6), and no em dash.
 */
const fs = require('fs');
const path = require('path');

const { volumeGroupLines, volumeToneLine, VOLUME_BAND_LABELS, VOLUME_TONE_LABELS } = require('../../lib/volumeBandLabels');
const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'WorkoutSummaryScreen.js'), 'utf8');
const SECTION = SRC.slice(SRC.indexOf('musclesListed.length > 0 && ('), SRC.indexOf('COMP-005 + D2: block-end recap'));
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('the band words come from the one judgement', () => {
  test('the badge prints the judgement\'s word, from the role-aware band function', () => {
    expect(SRC).toMatch(/import \{ judgeWeek, roleFor, toneColors \} from '\.\.\/lib\/volumeJudgement';/);
    // RE-POINTED (LOC-868, F-212): the status word is drawn through Type, once per row (or once for
    // the list when every muscle shares it), beside the muscle's name.
    expect(SECTION).toMatch(/judgement\.label\}<\/Type>/);
    expect(SECTION).toContain('role: roleFor(planRoles, muscle)');
    // No engine verdict on the judging card, and no warning or error token on a band.
    expect(code(SECTION)).not.toMatch(/getVolumeStatus|buildVolumeStatusColor|volumeBandLabel\(/);
    expect(code(SECTION)).not.toMatch(/colors\.(warning|error)/);
  });

  // RE-ANCHORED 2026-10-02 (closing review S4): the colour words went, because the
  // light and colour-blind-safe themes draw other colours for the same bands.
  // Item 14: the (i) reads the shared tables (volumeBandLabels.js), so all eight
  // group labels and the four tone words appear, with their ranges from WEEKLY_BANDS.
  test('the tooltip is built from the shared tables, names every band and never a colour or "too much"', () => {
    expect(SECTION).toContain('${volumeGroupLines()}');
    expect(SECTION).toContain('${volumeToneLine()}');
    const lines = volumeGroupLines();
    for (const band of Object.values(VOLUME_BAND_LABELS).filter(Boolean)) expect(lines).toContain(`${band}: `);
    expect(lines).toContain('Holds your size, some growth: 6 to 10 sets');
    expect(lines).toContain('More than needed: over 42 sets');
    expect(lines).toContain('Higher range for a focus: 20 to 30 sets, for a muscle you picked to bring up in your plan');
    expect(lines).toContain('Above the usual range: 20 to 30 sets, for a muscle your plan did not raise');
    Object.values(VOLUME_TONE_LABELS).forEach((w) => expect(volumeToneLine()).toContain(w));
    expect(SECTION).not.toMatch(/\b(Green|Yellow|Red|Blue|Grey) = /);
    expect(`${lines}${volumeToneLine()}`).not.toMatch(/Too much|Near the limit|too much|stud(y|ies)|research/);
    expect(code(SECTION)).not.toMatch(/Too much|Near the limit|too much/);
  });
});

describe('the tooltip\'s own lines (W1, W2, W3): they describe, and say what the figure is', () => {
  test('the credit sentence stays, and the hand-typed band lines are gone', () => {
    expect(SECTION).toContain('A set counts once for the muscle it works most and half for each muscle that helps.');
    expect(SECTION).not.toContain("'More than needed: over 42 sets");
    expect(SECTION).not.toMatch(/consider doing a little less|next week\\n|right at the floor|one or two more sets/);
  });

  test('a history reopen counts sets and claims no "this week"; the live card keeps its sentence', () => {
    expect(SECTION).toContain("readOnly ? 'How many sets you did for each muscle group.' : 'How much you\\'ve trained each muscle group this week.'");
  });
});

describe('the retired "ranges come from" sentences are gone with the landmark verdict', () => {
  test('nothing says the person\'s own targets win, or names a control that does not drive the verdict', () => {
    expect(SRC).not.toContain('Edit volume targets');
    expect(SECTION).not.toMatch(/your own targets always win|set your own under Volume targets|These ranges (start|come|are)/);
    expect(SECTION).not.toMatch(/on the Volume screen|set them by hand|your edits always win/);
  });

  // RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor"): this test pinned the Volume heatmap's
  // "Volume targets" door as its last row, the control the retired sentences above used to name. The editor
  // and the door are removed, so the sentences have nothing left to point at; the screen ends with its trend card.
  test('the Volume heatmap has no "Volume targets" door any more: its scroll content ends with the trend card', () => {
    const heatmap = fs.readFileSync(path.resolve(__dirname, '..', 'VolumeHeatmapScreen.js'), 'utf8');
    expect(heatmap).not.toContain('label="Volume targets"');
    expect(code(heatmap)).toMatch(/<\/(Card|View)>\s*\)\}\s*<\/ScrollView>/);
  });
});

describe('British English and the house rules', () => {
  test('"programmes" for the verb: no "programs" in the volume card', () => {
    expect(code(SECTION)).not.toMatch(/\bprograms\b/);
  });

  test('no em dash in the volume card\'s copy', () => {
    expect(code(SECTION)).not.toContain('—');
  });
});
