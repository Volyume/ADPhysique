/**
 * Elite coaching standards round one, T3 (2026-12-20): one sore week does not
 * cost sets; poor sleep stops a push.
 *
 * Lead ruling: soreness >= 4 with no other poor signal (energy fine, stress
 * fine, performance grade 1-2, no earlier poor-recovery week) is recovery grade
 * 3 (hold). With performance grade >= 3, an earlier poor-recovery week, energy
 * <= 2 or high stress it is grade 4 as before (volume -2, deload flag). Average
 * sleep under 6.5 h can only lift a grade 1-2 read to 3, never to 4, exactly as
 * stress does; missing sleep changes nothing. Joint-pain / illness holds are
 * untouched.
 *
 * The full matrix is run through the real runWeeklyCoach and compared with a
 * reference copy of the PRE-CHANGE rule kept in this file.
 */
import { runWeeklyCoach } from '../weeklyCoach';

const weights = () => Array.from({ length: 14 }, (_, i) => ({
  weightKg: 80 + i * 0.03, loggedAt: Date.now() - (13 - i) * 86400000,
}));

const run = (c, extra = {}) => runWeeklyCoach({
  checkin: {
    energyScore: 4, sorenessScore: 1, stressScore: null, sleepHours: null,
    calsAdherence: 'hit', stepsAdherence: 'hit', trainingPerformance: 'hit',
    jointPain: null, notes: '', cycleOverride: false,
    ...c,
  },
  morningWeights: weights(),
  sessionsCompleted: 4, sessionsPlanned: 4,
  currentCalTarget: 2400, currentStepsTarget: 8000,
  goalPhase: 'lean_bulk', weeksInPhase: 4, bodyweightKg: 80, sex: 'male',
  ...extra,
});

// ── reference: the rule BEFORE this change (verbatim logic) ─────────────────
function oldRecovery(e0, s0, st) {
  const e = e0 ?? 3; const s = s0 ?? 3;
  let score;
  if (s >= 4) score = 4;
  else if (e <= 2 || s >= 3) score = 3;
  else if (e >= 4 && s <= 1) score = 1;
  else score = 2;
  if (st != null && st >= 4 && score < 3) score = 3;
  return score;
}
const perfOf = { exceeded: 1, hit: 2, struggled: 3, dropped: 4 };
function oldMatrix(rec, perf) {
  if (rec === 4 || (rec >= 3 && perf >= 4)) return { delta: -2, deload: true };
  if (rec === 3 || perf === 3) return { delta: 0, deload: false };
  if (rec === 1 && perf === 1) return { delta: 3 };
  if (rec === 1 || perf === 1) return { delta: 2 };
  return { delta: 1 };
}

describe('T3 named cases', () => {
  test('a single sore week with everything else fine holds the volume (was -2)', () => {
    const out = run({ energyScore: 4, sorenessScore: 4 });
    expect(out.volumeSignal).toBe(0);
    expect(out.adjustments.training.signal).toBe('hold');
    expect(out.recoveryFlag).toBe('concerned');
  });

  test('sore + a struggling week of training is still grade 4: volume -2', () => {
    const out = run({ energyScore: 4, sorenessScore: 4, trainingPerformance: 'struggled' });
    expect(out.volumeSignal).toBe(-2);
    expect(out.adjustments.training.signal).toBe('reduce');
  });

  test('sore + low energy is still grade 4', () => {
    expect(run({ energyScore: 2, sorenessScore: 4 }).volumeSignal).toBe(-2);
  });

  test('sore + high stress is still grade 4', () => {
    expect(run({ energyScore: 4, sorenessScore: 4, stressScore: 5 }).volumeSignal).toBe(-2);
  });

  test('sore + an earlier poor-recovery week is still grade 4, and still suggests the deload', () => {
    const out = run({ energyScore: 4, sorenessScore: 4 }, { consecutivePoorRecoveryWeeks: 1 });
    expect(out.volumeSignal).toBe(-2);
    expect(out.recoveryFlag).toBe('deload_suggested');
  });

  test('a sore week never turns into a push, even in the peak week of the block', () => {
    const out = run({ energyScore: 4, sorenessScore: 4, trainingPerformance: 'exceeded' }, { blockWeekIndex: 4, blockAccumWeeks: 4 });
    expect(out.volumeSignal).toBeLessThanOrEqual(0);
    expect(out.adjustments.training.signal).not.toBe('push');
  });

  test('poor sleep (under 6.5 h) turns a push into a hold; 6.5 h or more does not; missing sleep changes nothing', () => {
    const base = run({ energyScore: 4, sorenessScore: 1, sleepHours: null });
    expect(base.volumeSignal).toBeGreaterThan(0);
    expect(run({ energyScore: 4, sorenessScore: 1, sleepHours: 6.4 }).volumeSignal).toBe(0);
    expect(run({ energyScore: 4, sorenessScore: 1, sleepHours: 5 }).adjustments.training.signal).toBe('hold');
    expect(run({ energyScore: 4, sorenessScore: 1, sleepHours: 6.5 }).volumeSignal).toBe(base.volumeSignal);
    expect(run({ energyScore: 4, sorenessScore: 1, sleepHours: 8 }).volumeSignal).toBe(base.volumeSignal);
    expect(run({ energyScore: 4, sorenessScore: 1, sleepHours: undefined }).volumeSignal).toBe(base.volumeSignal);
  });

  test('poor sleep alone never creates a reduce or a deload', () => {
    const out = run({ energyScore: 4, sorenessScore: 1, sleepHours: 4 });
    expect(out.volumeSignal).toBe(0);
    expect(out.recoveryFlag).toBe('normal');
  });

  test('poor sleep on top of soreness 4 does not by itself escalate: still a hold', () => {
    expect(run({ energyScore: 4, sorenessScore: 4, sleepHours: 4 }).volumeSignal).toBe(0);
  });

  test('joint pain still holds and still cancels a push', () => {
    const out = run({ energyScore: 4, sorenessScore: 1, jointPain: true });
    expect(out.volumeSignal).toBe(0);
    expect(out.adjustments.training.signal).not.toBe('push');
  });
});

describe('T3 full matrix against the pre-change rule', () => {
  const energies = [null, 1, 2, 3, 4, 5];
  const sorenesses = [null, 1, 2, 3, 4, 5];
  const stresses = [null, 2, 5];
  const perfs = ['exceeded', 'hit', 'struggled', 'dropped'];
  const priors = [0, 1];
  const sleeps = [null, 5, 7];

  test('INVARIANTS over every combination: pushes never increase; grade-4 cases with a second poor signal are unchanged; only soreness-4-alone and short sleep move', () => {
    let cells = 0;
    let softened = 0;
    for (const e of energies) for (const s of sorenesses) for (const st of stresses)
      for (const p of perfs) for (const prior of priors) for (const sl of sleeps) {
        const out = run(
          { energyScore: e, sorenessScore: s, stressScore: st, trainingPerformance: p, sleepHours: sl },
          { consecutivePoorRecoveryWeeks: prior },
        );
        const oldRec = oldRecovery(e, s, st);
        const old = oldMatrix(oldRec, perfOf[p]);
        cells += 1;
        const newDelta = out.volumeSignal;
        // 1. No combination adds MORE sets than before.
        expect(Math.max(0, newDelta)).toBeLessThanOrEqual(Math.max(0, old.delta));
        const sleepShort = sl != null && sl < 6.5;
        const soreAlone = s != null && s >= 4 && !(e != null && e <= 2) && !(st != null && st >= 4)
          && perfOf[p] < 3 && prior < 1;
        if (!soreAlone && !sleepShort) {
          // 2. Everything else is exactly as before (incl. all grade-4 cases with a second signal).
          expect(newDelta).toBe(old.delta);
        }
        if (s != null && s >= 4 && !soreAlone) {
          expect(newDelta).toBe(-2);
        }
        if (soreAlone) {
          softened += 1;
          expect(newDelta).toBe(0); // hold, never a reduce, never a push
        }
        if (sleepShort && !soreAlone) {
          // Short sleep only ever lowers a push to a hold (the same way stress does). The one
          // exception is the existing matrix cell recovery >= 3 with performance 4 ("dropped"),
          // which reduces whichever signal lifted the recovery grade to 3: that is the old rule
          // applied to a grade-3 read, a reduction, never an addition.
          expect(newDelta).toBeLessThanOrEqual(old.delta);
          if (old.delta <= 0) expect(newDelta).toBe(old.delta);
          else expect(newDelta).toBe(perfOf[p] >= 4 ? -2 : 0);
        }
      }
    expect(cells).toBe(6 * 6 * 3 * 4 * 2 * 3);
    expect(softened).toBeGreaterThan(0);
  });

  test('deterministic', () => {
    const a = run({ energyScore: 4, sorenessScore: 4, sleepHours: 5 });
    const b = run({ energyScore: 4, sorenessScore: 4, sleepHours: 5 });
    expect(a.volumeSignal).toBe(b.volumeSignal);
    expect(a.adjustments.training).toEqual(b.adjustments.training);
  });
});
