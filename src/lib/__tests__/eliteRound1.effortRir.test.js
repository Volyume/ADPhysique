/**
 * Elite coaching standards round one, T6 (2026-12-20): the effort rating does
 * not punish the effort the plan asks for. In a block week whose target is one
 * rep in reserve or closer, an honest "Hard" maps to performance 2 (met) and
 * "Brutal" to 3; the double-progression advance accepts "Hard" there when the
 * top set reached the range maximum with nothing missed; "Brutal" still holds.
 * Every week with RIR >= 2, and unknown weeks, are byte-identical to before.
 * Real engine, real ladder.
 */
import { sessionPerformanceGrade, nextSessionOpeningLoad, assembleEvidencePacket, PROVENANCE } from '../livePrescription';
import { runAdaptiveEngine } from '../algorithms';
import { PROGRESSION } from '../structure/rulebook';

const LADDER = PROGRESSION.rirLadder; // [3,2,2,1,1,4]
const BAND = { min: 8, max: 12 };
const NOW = 1_700_000_000_000;
const DAY = 86_400_000;
const OLD_MAP = [0, 1, 1, 2, 3, 4]; // the pre-change mapping

const session = (difficulty, weekRir, reps = 12) => ({
  at: NOW - 7 * DAY, difficulty, weekRir, band: BAND, comparable: true,
  working: [{ pos: 1, weight: 60, reps, setType: 'straight' }, { pos: 2, weight: 60, reps, setType: 'straight' }],
});

describe('T6 performance grade by block week x rating', () => {
  for (let week = 1; week <= 6; week += 1) {
    const rir = LADDER[week - 1];
    const isDeload = week === 6;
    for (let rating = 1; rating <= 5; rating += 1) {
      test(`week ${week} (RIR ${rir}) rating ${rating}`, () => {
        const got = sessionPerformanceGrade(rating, rir, isDeload);
        if (rir <= 1 && !isDeload) {
          const expected = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3 }[rating];
          expect(got).toBe(expected);
        } else {
          // INVARIANT: RIR >= 2 weeks and the recovery week are byte-identical to before.
          expect(got).toBe(OLD_MAP[rating]);
        }
      });
    }
  }

  test('unknown week RIR and unrated sessions are unchanged', () => {
    for (let r = 1; r <= 5; r += 1) expect(sessionPerformanceGrade(r, null)).toBe(OLD_MAP[r]);
    expect(sessionPerformanceGrade(undefined, 1)).toBeNull();
    expect(sessionPerformanceGrade(0, 1)).toBe(0); // as before: the old table's slot 0
  });

  test('the adaptive engine no longer holds on an honest Hard at RIR 1', () => {
    const run = (performance) => runAdaptiveEngine({
      chest: { soreness: 2, performance, pump: 2, joint: 0, currentSets: 10, mev: 6, mav: 14, mrv: 22 },
    }).chest;
    const before = run(OLD_MAP[4]); // Hard used to be 3 (struggled)
    const after = run(sessionPerformanceGrade(4, 1, false)); // now 2 (met)
    expect(before.decision).toBe('hold');
    expect(before.reasonCode).toBe('performance_struggle');
    expect(after.decision).toBe('add_set');
  });
});

describe('T6 double progression in an RIR-1 week', () => {
  const run = (difficulty, weekRir, reps = 12) => nextSessionOpeningLoad([session(difficulty, weekRir, reps)], BAND, { units: 'kg' });

  test.each([4])('Hard (%i) at RIR 1 with the range topped advances', (d) => {
    const out = run(d, 1);
    expect(out.provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
    expect(out.weight).toBeGreaterThan(60);
  });

  test('Hard at RIR 0 (closer than 1) also advances', () => {
    expect(run(4, 0).provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
  });

  test('Brutal (5) still holds at RIR 1', () => {
    const out = run(5, 1);
    expect(out.provenance).toBe(PROVENANCE.HOLD_EFFORT_VERY_HARD);
    expect(out.weight).toBe(60);
  });

  test('Hard at RIR 1 does NOT advance when the range was not topped or something was missed', () => {
    expect(run(4, 1, 10).weight).toBe(60);
    const missed = nextSessionOpeningLoad([{
      ...session(4, 1), working: [{ pos: 1, weight: 60, reps: 12, setType: 'straight' }, { pos: 2, weight: 60, reps: 6, setType: 'straight' }],
    }], BAND, { units: 'kg' });
    expect(missed.provenance).not.toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
  });

  test.each([2, 3, 4])('INVARIANT: Hard (4) in an RIR %i week or with unknown RIR holds exactly as before', (rir) => {
    const out = run(4, rir);
    expect(out.provenance).toBe(PROVENANCE.HOLD_EFFORT_VERY_HARD);
    expect(out.weight).toBe(60);
  });
  test('INVARIANT: unknown week RIR holds as before', () => {
    expect(run(4, null).provenance).toBe(PROVENANCE.HOLD_EFFORT_VERY_HARD);
    expect(run(4, undefined).provenance).toBe(PROVENANCE.HOLD_EFFORT_VERY_HARD);
  });

  test('weekRir flows through assembleEvidencePacket from the caller history', () => {
    const packet = assembleEvidencePacket({
      exercise: { id: 'ex1' }, prescription: { repsMin: 8, repsMax: 12 }, now: NOW,
      rawHistory: [{
        at: NOW - 7 * DAY, difficulty: 4, weekRir: 1,
        sets: [{ exerciseId: 'ex1', setType: 'straight', weight: 60, actualReps: 12, setNumber: 1, createdAt: NOW - 7 * DAY }],
      }],
    });
    expect(packet.history[0].weekRir).toBe(1);
  });

  test('deterministic', () => {
    expect(run(4, 1)).toEqual(run(4, 1));
  });
});

describe('T6 wiring (source guard, the screen is not rendered here)', () => {
  const fs = require('fs');
  const path = require('path');
  const screen = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'WorkoutSummaryScreen.js'), 'utf8');
  test('the summary derives the grade from the week target and never rewrites the stored rating', () => {
    expect(screen).toMatch(/sessionPerformanceGrade\(feedback\.sessionDifficulty, mesoWeek\?\.rirTarget \?\? null, !!mesoWeek\?\.isDeload\)/);
    expect(screen).not.toMatch(/\[0, 1, 1, 2, 3, 4\]\[feedback\.sessionDifficulty\]/);
  });
  test('the loader reads the session week target from the existing week row (no new storage)', () => {
    const live = fs.readFileSync(path.join(__dirname, '..', 'livePrescription.js'), 'utf8');
    expect(live).toMatch(/getMesocycleWeekById/);
    expect(live).toMatch(/rir_target/);
  });
});
