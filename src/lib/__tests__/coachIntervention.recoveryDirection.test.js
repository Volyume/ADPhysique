/**
 * More poor-recovery weeks are never read as a better result (25 Dec 2026).
 *
 * The recovery fact's number counts poor weeks in a row, so a HIGHER number is worse. classifyOutcome read it like
 * training progress, higher is better: a change of sets followed by more poor weeks came back "unchanged", and one
 * followed by a recovery came back "worsened", which held the next increase for no reason and told the person their
 * recovery had gone the wrong way when it had come back.
 *
 * The facts are built by the real systemicRecoveryFact, and the decision by the real runWeeklyCoach.
 */
import { runWeeklyCoach } from '../weeklyCoach';
import { systemicRecoveryFact } from '../coachContext';
import { consecutivePoorRecoveryWeeksFor } from '../offTargetChain';
import {
  buildInterventionRecord, classifyOutcome, volumeDecisionMemory, outcomeCopy, INTERVENTION_KIND, OUTCOME,
} from '../coachIntervention';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 4, 18, 9, 0, 0);

const recovery = (poorWeeks, poorNow = poorWeeks > 0) => systemicRecoveryFact({
  hasCheckin: true, energyScore: poorNow ? 2 : 4, sorenessScore: poorNow ? 4 : 2, consecutivePoorRecoveryWeeks: poorWeeks,
});
const context = (recoveryFact, progress = { signal: 'poor', value: -0.5 }) => ({
  training: { execution: { signal: 'good' }, progress },
  recovery: { systemic: recoveryFact },
  intent: { goalPhase: 'bulk' },
});
const change = (direction, poorWeeksBefore, extra = {}) => ({
  ...buildInterventionRecord({
    kind: INTERVENTION_KIND.VOLUME_START, appliedAtMs: NOW - 28 * DAY, direction, magnitude: 2, goalPhase: 'bulk',
    baseline: { key: 'recovery.systemic', value: poorWeeksBefore },
    baselines: { 'training.progress': -0.5, 'recovery.systemic': poorWeeksBefore },
  }),
  ...extra,
});
// A record saved before both facts were judged: recovery alone, with no `compare`.
const oldRecord = (direction, poorWeeksBefore) => change(direction, poorWeeksBefore, {
  observe: { unit: 'weeks', min: 2, signal: 'recovery.systemic' }, baselines: null,
});
const read = (record, after) => classifyOutcome(record, { after, windowMet: true });

describe('the direction recovery is read in', () => {
  test.each([1, -1])('direction %i: poor weeks since the change make it worsened', (direction) => {
    expect(read(change(direction, 0), context(recovery(2)))).toEqual({
      outcome: OUTCOME.WORSENED, because: 'recovery.systemic_moved_the_wrong_way',
    });
  });

  test.each([1, -1])('direction %i: recovery that came back is never worsened', (direction) => {
    expect(read(change(direction, 2), context(recovery(0))).outcome).toBe(OUTCOME.UNCHANGED); // lifts still flat
    expect(read(change(direction, 3), context(recovery(1))).outcome).toBe(OUTCOME.UNCHANGED); // fewer, still poor
    expect(read(change(direction, 2), context(recovery(0), { signal: 'good', value: 1 })).outcome).toBe(OUTCOME.IMPROVED);
  });

  test('a good check-in is never worse, whatever the count beside it says', () => {
    expect(read(change(1, 0), context(recovery(1, false))).outcome).toBe(OUTCOME.UNCHANGED);
  });

  test('records already saved are read the same way round, either direction', () => {
    for (const direction of [1, -1]) {
      expect(read(oldRecord(direction, 0), context(recovery(2))).outcome).toBe(OUTCOME.WORSENED);
      expect(read(oldRecord(direction, 3), context(recovery(1))).outcome).toBe(OUTCOME.UNCHANGED);
    }
  });

  test('over every count: more poor weeks after never reads better, more before never reads worse', () => {
    const rank = { [OUTCOME.WORSENED]: 0, [OUTCOME.UNCHANGED]: 1, [OUTCOME.IMPROVED]: 2 };
    for (const record of [change, oldRecord]) {
      for (const direction of [1, -1]) {
        for (const progress of [{ signal: 'poor', value: -0.5 }, { signal: 'poor', value: -1 }, { signal: 'good', value: 1 }]) {
          const at = (before, after) => rank[read(record(direction, before), context(recovery(after), progress)).outcome];
          for (let a = 0; a <= 4; a += 1) {
            for (let b = 0; b < 4; b += 1) {
              expect(at(a, b + 1)).toBeLessThanOrEqual(at(a, b));
              expect(at(b + 1, a)).toBeGreaterThanOrEqual(at(b, a));
            }
          }
        }
      }
    }
  });
});

describe('from the check-ins themselves', () => {
  const rows = (...weeks) => weeks.map(([energyScore, sorenessScore], i) => ({ weekStart: NOW - i * 7 * DAY, createdAt: NOW - i * 7 * DAY, energyScore, sorenessScore }));
  const factOf = (checkins) => systemicRecoveryFact({
    hasCheckin: true, energyScore: checkins[0].energyScore, sorenessScore: checkins[0].sorenessScore,
    consecutivePoorRecoveryWeeks: consecutivePoorRecoveryWeeksFor(checkins),
  });
  const GOOD = [4, 2];
  const POOR = [2, 4];

  test('sets eased after two poor weeks, then recovery back with lifts still flat: the person is not told it got worse', () => {
    const record = change(-1, factOf(rows(POOR, POOR)).value);
    const { outcome } = read(record, context(factOf(rows(GOOD, GOOD, POOR, POOR))));
    expect(outcomeCopy(record, outcome)).toBe('Since your coach eased your training volume, your training progress and your recovery are not both where your coach was aiming yet.');
  });

  test('sets added from a good week, then two poor ones: the person is told', () => {
    const record = change(1, factOf(rows(GOOD)).value);
    const { outcome } = read(record, context(factOf(rows(POOR, POOR, GOOD))));
    expect(outcomeCopy(record, outcome)).toBe('Since your coach added training volume, your training progress or your recovery has moved further from where your coach was aiming.');
  });
});

describe('what the next decision does with it', () => {
  test('an increase followed by more poor weeks holds the next one', () => {
    expect(volumeDecisionMemory({
      records: [change(1, 0)], after: context(recovery(2)), nowMs: NOW, proposedDirection: 1,
    })).toMatchObject({ holdIncrease: true, because: 'last_volume_increase_made_things_worse' });
  });

  test('through the weekly coach: recovery that came back no longer holds an earned increase', () => {
    const week = (prior) => runWeeklyCoach({
      nowMs: NOW,
      checkin: {
        weekStart: NOW - 7 * DAY, energyScore: 4, sorenessScore: 2, stressScore: 1,
        calsAdherence: 'hit', notes: '', trainingPerformance: 'exceeded',
      },
      morningWeights: Array.from({ length: 35 }, (_, i) => ({ loggedAt: NOW - (34 - i) * DAY, weightKg: 80 + 0.2 * (i / 7) })),
      sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 2, blockE1rmSlopePct: -0.5,
      goalPhase: 'bulk', weeksInPhase: 8, consecutiveOffTargetWeeks: 0, lastCalAdjustmentWeeksAgo: 8,
      currentCalTarget: 3000, currentMaintenanceKcal: 2900, recentIntakeAvgKcal: 3010, recentIntakeDaysLogged: 7,
      lastCheckinAt: NOW - DAY, bodyweightKg: 80, sex: 'male', stepsEnabled: false, consecutiveExceededWeeks: 3,
      priorInterventions: prior,
    });
    const out = week([change(1, 1)]);
    expect(out.volumeMemoryHeld).toBeNull();
    // The same answer as an increase made from good recovery: the step stands, the extra one on top does not.
    expect([out.volumeSignal, out.exceededEscalationApplied]).toEqual([2, false]);
    expect(week([change(1, 0)]).volumeSignal).toBe(out.volumeSignal);
  });
});
