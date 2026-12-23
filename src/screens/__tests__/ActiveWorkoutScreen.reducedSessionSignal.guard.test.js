/**
 * CC33 W3 (D112 R5, closes audit finding T2-06).
 *
 * T2-06 (S2-T2-LIVE-TRACE.md): "section 33.14's 'unusually reduced' banner
 * exists only at generation preview (PlanUpdateScreen.js:509-512).
 * ActiveWorkoutScreen has no session-level equivalent (grep: only
 * planAutoGen.js:764-771 + PlanUpdateScreen). A husk session is served with
 * no leading signal."
 *
 * This suite pins:
 *  1. The count is derived exactly where the audit named it - inside the
 *     serve-time effect (~line 700, applyEffectiveViewToSession), from
 *     `baseRows.length - res.served.length`, AFTER the `res.untouched`
 *     ("nothing applied") early return - never recomputed elsewhere, never
 *     guessed from a different signal.
 *  2. It only sets state when omitted > 0 (a substituted-only session,
 *     where served.length stays equal to baseRows.length, sets nothing).
 *  3. The count resets ONLY on a genuinely new session (activeWorkout?.id
 *     changing) - never on the same effect's own re-run from writing
 *     workoutExercises (which would erase the count the instant after
 *     setting it - the exact bug a naive top-of-effect reset would cause).
 *  4. Rendered once, at the top of the session sheet area (between the
 *     top bar and the scroll area (LoggerTopBar, since LOC-863 piece 6),
 *     singular/plural copy exact, quiet text style (<Type role="detail"
 *     tone="muted">), never a bordered banner.
 *
 * ActiveWorkoutScreen.js is a huge screen with a live dependency surface;
 * matching this file's own existing convention
 * (ActiveWorkoutScreen.nextExerciseButton.guard.test.js), these are byte-
 * level checks against the real source.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(
  path.join(__dirname, '..', 'ActiveWorkoutScreen.js'),
  'utf8',
);

const effectStart = SRC.indexOf("closes audit T2-06): the session-level \"unusually");
const effectEnd = SRC.indexOf('}, [user?.id, activeWorkout?.id, workoutExercises.length]);', effectStart)
  + '}, [user?.id, activeWorkout?.id, workoutExercises.length]);'.length;
const BLOCK = (effectStart >= 0 && effectEnd > effectStart) ? SRC.slice(effectStart, effectEnd) : '';

describe('the omittedSessionCount state and its reset (T2-06)', () => {
  test('the combined block was actually located', () => {
    expect(BLOCK.length).toBeGreaterThan(0);
  });

  test('state declared with a safe default of 0', () => {
    expect(BLOCK).toContain('const [omittedSessionCount, setOmittedSessionCount] = useState(0);');
  });

  test('a SEPARATE effect resets it, keyed only on activeWorkout?.id - never on workoutExercises.length', () => {
    expect(BLOCK).toMatch(
      /useEffect\(\(\) => \{\s*setOmittedSessionCount\(0\);\s*\}, \[activeWorkout\?\.id\]\);/,
    );
    // The reset effect must be its own hook, not folded into the serve-time
    // effect's dependency array (that would erase the count on every
    // re-run the serve effect itself causes by writing workoutExercises).
    const resetEffectEnd = BLOCK.indexOf('}, [activeWorkout?.id]);') + '}, [activeWorkout?.id]);'.length;
    const serveEffectStart = BLOCK.indexOf('useEffect(() => {\n    let cancelled = false;');
    expect(serveEffectStart).toBeGreaterThan(resetEffectEnd);
  });
});

describe('the count computation sits inside the real serve-time effect, after the "nothing applied" bail (T2-06)', () => {
  test('computed from baseRows.length - served.length, only set when positive', () => {
    expect(BLOCK).toContain('const omitted = baseRows.length - res.served.length;');
    expect(BLOCK).toContain('if (omitted > 0) setOmittedSessionCount(omitted);');
  });

  test('placed AFTER the served === baseRows early return, so a no-op session never fires it', () => {
    // R3-4: the module now answers `untouched` explicitly instead of the
    // identity check the screen used to re-derive.
    const bailIdx = BLOCK.indexOf('if (res.untouched) return; // nothing applied');
    const omittedIdx = BLOCK.indexOf('const omitted = baseRows.length - res.served.length;');
    expect(bailIdx).toBeGreaterThan(-1);
    expect(omittedIdx).toBeGreaterThan(bailIdx);
  });

  test('placed BEFORE the servedEntries rebuild - the count reflects the raw serve, not the rebuilt list', () => {
    const omittedIdx = BLOCK.indexOf('const omitted = baseRows.length - res.served.length;');
    const entriesIdx = BLOCK.indexOf('const servedEntries = res.served.map((row, k) => {');
    expect(entriesIdx).toBeGreaterThan(omittedIdx);
  });

  test('this IS the single real applyEffectiveViewToSession call site, not a second parallel computation', () => {
    const callSites = SRC.match(/applyEffectiveViewToSession\(/g) ?? [];
    expect(callSites.length).toBe(1);
  });
});

describe('render: once per session, at the top of the outline area, quiet text (T2-06)', () => {
  test('sits between the top bar and the session sheet', () => {
    // RE-PINNED (LOC-863, piece 6): LoggerTopBar (same onFinish/finishBusy
    // anchor) replaces the SessionToolbar; earlier, at stage A (D220), the toolbar replaced
    // WorkoutHeader and the session sheet (the ScrollView) replaces the
    // outline strip; the note keeps its slot between the two.
    // D220 addendum 30 (audit D10): the toolbar takes finishBusy after onFinish.
    const headerIdx = SRC.indexOf('onFinish={handleFinishWorkout}\n          finishBusy={finishing}\n        />');
    const noteIdx = SRC.indexOf('{omittedSessionCount > 0 ? (');
    const sheetIdx = SRC.indexOf('<ScrollView\n          ref={scrollRef}');
    expect(headerIdx).toBeGreaterThan(-1);
    expect(noteIdx).toBeGreaterThan(headerIdx);
    expect(sheetIdx).toBeGreaterThan(noteIdx);
  });

  test('exact singular/plural copy', () => {
    // lead ruling 2026-12-23: the screens say "workout".
    expect(SRC).toContain("? 'One exercise is left out of this workout while your change lasts.'");
    expect(SRC).toContain('`${omittedSessionCount} exercises are left out of this workout while your change lasts.`');
  });

  test('quiet style: detail role + muted tone, matching swapNote\'s register - not a bordered/tinted banner', () => {
    // RE-PINNED (LOC-863, piece 6): the note is now the shared <Type
    // role="detail" tone="muted"> (size and colour come from Type, not a local
    // caption + textMuted style), with the page-side padding passed inline and
    // the style key keeping only the vertical rhythm. The intent (quiet text,
    // never a bordered or tinted banner) is asserted on the element and the
    // style line.
    const noteIdx = SRC.indexOf('{omittedSessionCount > 0 ? (');
    const noteBlock = SRC.slice(noteIdx, SRC.indexOf(') : null}', noteIdx));
    expect(noteBlock).toContain(
      '<Type role="detail" tone="muted" style={[styles.omittedSessionNote, { paddingHorizontal: pageSide }]}>',
    );
    expect(noteBlock).not.toContain('<Text');
    expect(SRC).toContain('omittedSessionNote: { paddingTop: spacing.xs, paddingBottom: spacing.xxs },');
    // No backgroundColor/borderColor anywhere in that style declaration line.
    const styleLine = SRC.split('\n').find((l) => l.trim().startsWith('omittedSessionNote: {'));
    expect(styleLine).toBeDefined();
    expect(styleLine).not.toMatch(/backgroundColor|borderColor|borderWidth/);
  });
});
