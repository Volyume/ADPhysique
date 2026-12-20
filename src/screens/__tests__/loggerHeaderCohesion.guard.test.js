/**
 * R2-2 / R2-3 / R2-4 (founder build 2684 device walk, 2026-07-11) + the
 * lead-ordered logger cohesion pass to FOOD-DESIGN-STANDARD.md.
 *
 * The founder's standard: the workout logger must read as ONE designed
 * system, uniform with the Food surfaces he has approved. These are
 * source-level guards (the screen is impractical to mount - SQLite,
 * notifications, Live Activity, haptics; see the other ActiveWorkoutScreen
 * guard suites' headers) that pin the specific defects fixed in this wave so
 * they cannot silently regress:
 *
 *  R2-2  the header X, elapsed timer and Finish are ONE family.
 *        RE-PINNED (LOC-863, piece 6): the old toolbar (contained icon-button
 *        chrome on the X and Finish) is deleted. The top bar is LoggerTopBar:
 *        the X is a 48 dp icon control, Finish a labelled 48 dp text control,
 *        the elapsed timer keeps tabular figures. The header twin in
 *        EmptyExerciseView.js keeps its own contained chrome and stays pinned.
 *  R2-3  the RestTimer row can no longer overflow / clip a control off the
 *        right screen edge. RE-PINNED (LOC-863, piece 6): the ink strip lets
 *        its readout shrink (minWidth 0) and WRAPS its controls onto a second
 *        line rather than shrinking or clipping them, each a 48 dp outlined
 *        button; the set-card note pencil is gone, its replacement (the
 *        More/Less note toggle) keeps a 48 dp reach.
 *  R2-4  the est-max readout is its own quiet caption line (not wrapped in
 *        the narrow Reps label column) and is tabular.
 *
 * Plus the compliance sweep pins: small-surface controls on radius.md, the
 * named data numerals carry tabular figures.
 */
import fs from 'fs';
import path from 'path';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, rel), 'utf8');

const ACTIVE = read('../ActiveWorkoutScreen.js');
// D228 item 9 (monolith first cut): the superset heads-up styles moved with
// the raw Modals to SessionSheets.js.
const SHEETS = read('../../components/workout/session/SessionSheets.js');
const REST = read('../../components/RestTimer.js');
const TOP_BAR = read('../../components/workout/session/LoggerTopBar.js');
const CLOCK = read('../../components/workout/session/SessionClock.js');
const EMPTY = read('../../components/workout/EmptyExerciseView.js');

// Pull the body of a StyleSheet key `name: { ... }` (single level, greedy to
// the first closing brace at the key's depth). Good enough for the flat style
// objects in these files.
function styleBlock(src, name) {
  const re = new RegExp(`${name}:\\s*\\{([^}]*)\\}`);
  const m = src.match(re);
  return m ? m[1] : null;
}

// RE-PINNED (LOC-863, piece 6): the retired toolbar rules (X and Finish share
// contained icon-button chrome, an overline "Elapsed" micro-label) are dropped:
// the top bar is no longer an icon toolbar. What still applies to LoggerTopBar:
// both controls are full thumb targets, Finish is the labelled one, and the
// elapsed timer keeps tabular figures.
describe('R2-2 header: the top bar controls and clock', () => {
  test('X and Finish are 48 dp targets; Finish says what it does', () => {
    expect(styleBlock(TOP_BAR, 'close')).toContain('width: 48, height: 48');
    expect(styleBlock(TOP_BAR, 'finish')).toContain('minHeight: 48');
    expect(TOP_BAR).toContain('<Type role="action">Finish</Type>');
    expect(TOP_BAR).toContain('label="Finish workout"');
    expect(TOP_BAR).toContain('label="Leave workout"');
  });

  // RE-PINNED (owner review on the phone, 19 Dec 2026): the clock is on the bar's centre line, between equal side
  // slots, in Finish's own role (action) at the muted tone.
  test('the elapsed timer keeps tabular figures and sits on the bar\'s centre line in Finish\'s role', () => {
    expect(CLOCK).toContain("clock: { fontVariant: ['tabular-nums'], flexShrink: 0 }");
    expect(TOP_BAR).toContain('{startTime ? <SessionClock startTime={startTime} role="action" /> : null}');
    expect(TOP_BAR).toMatch(/sideStart: \{ flex: 1, flexBasis: 0, minWidth: 0,/);
    expect(TOP_BAR).toMatch(/sideEnd: \{ flex: 1, flexBasis: 0, minWidth: 0,/);
  });
});

describe('R2-2 header twin (EmptyExerciseView) stays identical', () => {
  test('the twin has the same contained X chrome + overline label', () => {
    // RE-PINNED (LOC-1120, D2): the twin is the logger's own top bar grammar (close glyph, the
    // clock, a worded Finish), all through the shared parts; no local button chrome.
    expect(EMPTY).toContain('label="Cancel workout"');
    expect(EMPTY).toContain('>Elapsed</Type>');
    expect(EMPTY).toContain('<TextAction label="Finish"');
    expect(EMPTY).toContain('<Icon name="close" role="control" />');
    expect(styleBlock(EMPTY, 'topSide')).toContain('minHeight: 48');
    expect(EMPTY).not.toMatch(/headerIconBtn|headerFinishButton|TouchableOpacity/);
  });
});

describe('R2-3 RestTimer row cannot clip a control off the right edge', () => {
  // RE-PINNED (LOC-863, piece 6): the readout no longer takes flex: 1 and the
  // controls no longer rely on flexShrink: 0. The strip's row and its controls
  // WRAP instead, so a control that does not fit drops to the next line and is
  // never cut off; the readout may still shrink (minWidth: 0); the container
  // clips only its own rounded corners.
  // Re-pinned 2026-12-20: usability round one (A1). The three controls are on the strip beside the time (equal-width row
  // under it at large text); there is no Rest length control while a rest runs and no Adjust.
  test('the readout may shrink and the row wraps', () => {
    const b = styleBlock(REST, 'timerReadout');
    expect(b).toBeTruthy();
    expect(b).toContain('minWidth: 0');
    expect(styleBlock(REST, 'row')).toContain("flexWrap: 'wrap'");
    expect(styleBlock(REST, 'rowStacked')).toContain("flexDirection: 'column'");
  });

  test('the +15 s, -15 s and Skip controls keep a fixed thumb-sized box (so they stay reachable on-screen)', () => {
    const b = styleBlock(REST, 'adjust');
    expect(b).toContain('minHeight: 48');
    expect(b).toContain('minWidth: 52');
    expect(styleBlock(REST, 'adjustEqual')).toContain('flexBasis: 0');
    expect(REST).toMatch(/style=\{\[styles\.adjust, stacked \? styles\.adjustEqual : null\]\}[\s\S]*?visual=\{48\}[\s\S]*?label=\{spoken\}/);
    expect(REST).toMatch(/onPress=\{stopRestTimer\}\s*style=\{\[styles\.adjust, stacked \? styles\.adjustEqual : null\]\}\s*visual=\{48\}\s*label="Skip rest timer"/);
  });
});

describe('R2-3 the note control keeps the thumb target the pencil had', () => {
  // The corner pencil (noteCornerBtn) was deleted in the R3 rebuild; the
  // coach note's More/Less toggle is the note control now, a 48 dp Press.
  test('noteToggle is a 48 dp target', () => {
    expect(ACTIVE).not.toContain('noteCornerBtn');
    const b = styleBlock(ACTIVE, 'noteToggle');
    expect(b).toBeTruthy();
    expect(b).toContain('minHeight: 48');
    // Re-pinned 2026-12-20: no bare text controls (lane T): the toggle is the kit tertiary Button with a chevron, not a Press.
    expect(ACTIVE).toMatch(/accessibilityState=\{\{ expanded: isNoteExpanded \}\}\s*style=\{styles\.noteToggle\}/);
  });
});

describe('R2-4 RETIRED (phase 2B): routine est-max copy is gone from the entry card', () => {
  // Founder ruling (physical-device screenshots, failure 7): "Est. max ~X"
  // repeated on every surface and read as noise. R2-4's layout concern is
  // moot - the caption row it laid out no longer exists. The record system
  // (recordRow) remains the one max-adjacent surface.
});

describe('compliance sweep: named data numerals are tabular', () => {
  // RE-PINNED (LOC-863, piece 6): the clusterReps style is deleted; the tally
  // ("8 + 6 + 5 = 19 reps @ 60kg") is drawn by a Type role. The intent, that
  // its figures are tabular so the digits do not jitter as a mini-set is
  // added, still applies, so it is pinned on that Type's role (a tabular
  // role: value, valueSmall, big, bigCompact or stat) or an explicit tabular style.
  test('cluster rep tally is tabular', () => {
    const tag = ACTIVE.match(/<Type[^>]*>\s*\{cluster\.reps\.join\(' \+ '\)\}/)?.[0] ?? '';
    expect(tag).not.toBe('');
    expect(tag).toMatch(/role="(value|valueSmall|big|bigCompact|stat)"|tabular/);
  });
  test('superset pair chip number is tabular', () => {
    // RE-PINNED (LOC-1120, D2): the group's numbers are a tabular `valueSmall` Type.
    expect(SHEETS).toContain('<Type role="valueSmall" tone="muted" style={styles.listNum}>{i + 1}</Type>');
  });
});
