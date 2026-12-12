/**
 * Final audit 2026-10-17, C1 + C2 + C5 (part) on CoachOutputScreen.
 *
 * C1. In Coached mode the auto-apply effect re-fired on every applyingKey
 * change, so an apply that ends without marking its row applied (the floor
 * hold, a diet break at or above maintenance, a training "plan changed", a
 * preview refresh) looped for ever: database reads and the same notice
 * again and again. Pinned: one auto attempt per adjustment per reviewed
 * week, marked BEFORE the call; the handlers themselves never consult the
 * record, so a manual tap still works.
 *
 * C2. A same-week reopen read this week's own saved row back as the "last
 * output" (consecutiveOffTargetWeeks recomputed to 0 and persisted; the
 * cooldown counted 0 weeks and hid the proposed change), and the in-memory
 * output dropped the stored Applied / Declined records so Apply showed
 * again. Pinned: the engine's carried inputs come from week_start BEFORE
 * this week, and the stored records are merged into the shown output.
 *
 * C5 (part). The weigh-in count window ends at the next local Monday
 * (localWeekEndMs), not weekStart + 168h, which is wrong in a DST week.
 *
 * The screen cannot be required under Jest (see
 * CoachOutputScreen.d16Autonomy.guard.test.js), so this is source-pinned.
 */
const fs = require('fs');
const path = require('path');

const SCREEN = fs.readFileSync(path.resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');
const DB = fs.readFileSync(path.resolve(__dirname, '../../lib/database.js'), 'utf8');

// RE-POINTED (LOC-876 s5 / F-121): the walk is started by the combined Apply,
// not by Coached mode; the C1 once-per-walk rule is unchanged.
function autoApplyEffect() {
  const start = SCREEN.indexOf('    if (!applyAllRequested) return;');
  const end = SCREEN.indexOf('  }, [applyAllRequested, coachAutonomy, output, applyingKey, nextTrainingWeekId, nextWeekIsDeload, user?.id]);', start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return SCREEN.slice(start, end);
}

describe('C1: the Coached walk attempts each adjustment once per reviewed week', () => {
  test('the attempt record is keyed by adjustment and the output week', () => {
    expect(SCREEN).toMatch(/const autoApplyAttemptedRef = useRef\(new Set\(\)\);/);
    const body = autoApplyEffect();
    expect(body).toMatch(/const attemptWeek = output\?\.weekStart \?\? weekStart;/);
    expect(body).toMatch(/autoApplyAttemptedRef\.current\.has\(`\$\{key\}:\$\{attemptWeek\}`\)/);
  });

  test('every walked call is skipped once attempted and marked BEFORE it runs', () => {
    // RE-PINNED (LOC-876 s5): one shared selection, marked before any handler.
    const body = autoApplyEffect();
    const pickAt = body.indexOf('.find((key) => !autoApplyAttemptedRef.current.has(`${key}:${attemptWeek}`));');
    const markAt = body.indexOf('autoApplyAttemptedRef.current.add(`${next}:${attemptWeek}`);');
    expect(pickAt).toBeGreaterThan(-1);
    expect(markAt).toBeGreaterThan(pickAt);
    for (const handler of ['handleApplyDeload();', 'handleApplyTraining();', 'handleApplyCalories();', 'handleApplyDietBreak();']) {
      expect(body.indexOf(handler)).toBeGreaterThan(markAt);
    }
  });

  test('a fresh tap may retry what the last walk could not apply', () => {
    const tap = SCREEN.slice(SCREEN.indexOf('const handleApplyAll = () => {'));
    expect(tap.slice(0, 500)).toMatch(/autoApplyAttemptedRef\.current\.delete\(`\$\{key\}:\$\{attemptWeek\}`\)/);
  });

  test('a manual tap is never blocked by the auto record', () => {
    const handlers = SCREEN.slice(
      SCREEN.indexOf('async function handleApplyCalories()'),
      SCREEN.indexOf('useEffect(() => {\n    async function load()'),
    );
    expect(handlers.length).toBeGreaterThan(0);
    expect(handlers).not.toMatch(/autoApplyAttemptedRef|autoAttempted/);
  });
});

describe('C2: a same-week reopen feeds the engine what the first open did', () => {
  test('the carried inputs read the previous week, never this week own row', () => {
    expect(SCREEN).toMatch(/const lastOutput = await getLatestCoachOutput\(user\.id, \{ beforeWeekStart: weekStart \}\);/);
    expect(SCREEN).not.toMatch(/const lastOutput = await getLatestCoachOutput\(user\.id\);/);
  });

  test('database.js bounds the read strictly before the given week, additively', () => {
    expect(DB).toMatch(/export async function getLatestCoachOutput\(userId, \{ beforeWeekStart \} = \{\}\)/);
    expect(DB).toMatch(/WHERE user_id = \? AND week_start < \? ORDER BY week_start DESC LIMIT 1/);
    // Unbounded callers keep the original query.
    expect(DB).toMatch(/'SELECT \* FROM coach_outputs WHERE user_id = \? ORDER BY week_start DESC LIMIT 1'/);
  });

  test('the shown output carries the stored Applied and Declined records', () => {
    // RE-PINNED (LOC-866): the stored week is now read BEFORE the save (a past week that already has a stored
    // decision is shown as stored and never re-saved), so the block runs from that read to the live-week setOutput.
    const saveAt = SCREEN.indexOf('let storedThisWeek = null;');
    // RE-PINNED (LOC-866, option A): the block now ends at the setOutput of the shown object.
    const end = SCREEN.indexOf('setOutput(withStoredActions(', saveAt);
    expect(saveAt).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(saveAt);
    const block = SCREEN.slice(saveAt, end);
    expect(block).toMatch(/getLatestCoachOutput\(user\.id, \{ beforeWeekStart: weekStart \+ 1 \}\)/);
    expect(block).toMatch(/Number\(stored\.weekStart\) === Number\(weekStart\)\) storedThisWeek = stored;/);
    expect(block).toMatch(/\['appliedAdjustments', 'declinedAdjustments'\]/);
    // the same rule (a map the fresh run carries wins), now applied to whichever object is shown
    expect(block).toMatch(/if \(!shown\[key\] && storedThisWeek\[key\]\) shown\[key\] = storedThisWeek\[key\];/);
  });

  test('the save itself is unchanged (still saves the fresh run)', () => {
    expect(SCREEN).toMatch(/await saveCoachOutput\(user\.id, \{ weekStart, \.\.\.persistedResult \}\);/);
  });
});

describe('C5 (part): the weigh-in window is DST-safe', () => {
  test('the week end is the next local Monday', () => {
    expect(SCREEN).toMatch(/const weekEnd = localWeekEndMs\(weekStart\);/);
    expect(SCREEN).not.toMatch(/const weekEnd = weekStart \+ 7 \* 86400000;/);
  });
});
