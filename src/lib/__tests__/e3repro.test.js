import { runWeeklyCoach } from '../weeklyCoach';
const NOW = Date.UTC(2026, 11, 14, 8);
function weights(start, pctPerWeek) {
  const perDay = start * pctPerWeek / 100 / 7;
  return Array.from({ length: 21 }, (_, i) => ({ weightKg: start - perDay * i, loggedAt: NOW - (20 - i) * 86400000 }));
}
test('repro', () => {
  for (const off of [0, 3]) for (const pct of [0.6]) {
    const r = runWeeklyCoach({
      nowMs: NOW,
      checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'hit', trainingPerformance: 'hit', jointPain: null, notes: '' },
      morningWeights: weights(80, pct), sessionsCompleted: 4, sessionsPlanned: 4,
      currentCalTarget: 2300, goalPhase: 'mild_cut', weeksInPhase: 6, bodyweightKg: 80, sex: 'male',
      consecutiveOffTargetWeeks: off, lastCalAdjustmentWeeksAgo: 4,
    });
    console.log(JSON.stringify({ off, pct, cal: r.calorieAdjustment, nutrition: r.nutrition, weight: r.weight, keys: Object.keys(r) }, null, 1));
  }
});
