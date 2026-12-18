/**
 * RELEASE AUDIT N7: progress (body-weight trend and charts).
 *
 * Rules cited:
 *  - nutritionEngine.computeEWMA (Campaign 21 temporal finding 3): one weight truth per LOCAL day, latest timestamp
 *    wins, chronological order; non-positive weights dropped; smoothing factor EWMA_ALPHA = 0.28 per weigh-in.
 *  - weightTrend.twoWeekTrend: a direction needs 7 points spanning 7 days or more inside the last 14 days.
 *  - bodyMetricValidate: a weigh-in can only be logged for today or an earlier day (D214 addendum 4).
 *  - BodyMetricsScreen: weigh-ins only up to today are drawn.
 */
import { computeEWMA, computeWeeklyWeightChange } from '../../lib/nutritionEngine';
import {
  trendStateFor, twoWeekTrend, trendDirection, deriveWeightTrend, typicalDailySwingKg,
} from '../../lib/weightTrend';
import { weekChangeStat, fortnightChangeStat, weightChartValue, weightChartUnitLabel } from '../../lib/bodyMetricsDisplay';
import { validateBodyMetricForm, FUTURE_DATE_MESSAGE } from '../../lib/bodyMetricValidate';
import fs from 'fs';
import path from 'path';

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 18, 12);
const at = (daysAgo, hour = 7) => Date.UTC(2026, 11, 18 - daysAgo, hour);

describe('N7 missing days are gaps, never zeros or drops', () => {
  test('80 kg then 82 kg nine days later: two points, the trend moves 80 -> 80.56, no padding with zero', () => {
    const out = computeEWMA([{ weightKg: 80, loggedAt: at(10) }, { weightKg: 82, loggedAt: at(1) }]);
    // Hand: first point 80. Second: 0.28 x 82 + 0.72 x 80 = 22.96 + 57.6 = 80.56. Nine absent days add no rows.
    expect(out.map((p) => p.ewma)).toEqual([80, 80.56]);
  });

  test('a recorded 0 kg (corrupt) is dropped rather than dragging the trend down', () => {
    const out = computeEWMA([{ weightKg: 80, loggedAt: at(3) }, { weightKg: 0, loggedAt: at(2) }, { weightKg: 80, loggedAt: at(1) }]);
    expect(out.map((p) => p.ewma)).toEqual([80, 80]);
  });

  test('the weekly rate uses real calendar days, so a skipped fortnight is not read as one day', () => {
    // Hand: 80 on 1 Dec, 79.3 on 8 Dec: span 7 days; (79.3 - 80) / 7 x 7 = -0.7 kg a week.
    expect(computeWeeklyWeightChange([{ date: '2026-12-01', ewma: 80 }, { date: '2026-12-08', ewma: 79.3 }])).toBe(-0.7);
    // Hand: 80 on 1 Dec, 79.3 on 15 Dec: span 14 days; (-0.7 / 14) x 7 = -0.35.
    expect(computeWeeklyWeightChange([{ date: '2026-12-01', ewma: 80 }, { date: '2026-12-15', ewma: 79.3 }])).toBe(-0.35);
    // Under a week of span: no rate at all rather than an extrapolation.
    expect(computeWeeklyWeightChange([{ date: '2026-12-16', ewma: 80 }, { date: '2026-12-18', ewma: 79 }])).toBeNull();
  });

  test('sparse weigh-ins (5 in 14 days) give no direction instead of a guessed one', () => {
    const series = [13, 10, 7, 4, 1].map((d, i) => ({ loggedAt: at(d), ewma: 80 - i * 0.2 }));
    expect(twoWeekTrend(series, NOW)).toEqual({ enough: false, count: 5 });
    expect(trendDirection(twoWeekTrend(series, NOW))).toBeNull();
  });
});

describe('N7 duplicate day, single point, empty', () => {
  test('two weigh-ins on one day count once, the later one wins', () => {
    const out = computeEWMA([
      { weightKg: 80, loggedAt: at(2) }, { weightKg: 81, loggedAt: at(1, 7) }, { weightKg: 83, loggedAt: at(1, 19) },
    ]);
    // Hand: day 2 = 80. Day 1 = the 19:00 reading 83: 0.28 x 83 + 0.72 x 80 = 23.24 + 57.6 = 80.84.
    expect(out).toHaveLength(2);
    expect(out[1].ewma).toBe(80.84);
  });

  test('input order never changes the trend', () => {
    const a = [{ weightKg: 80, loggedAt: at(3) }, { weightKg: 81, loggedAt: at(2) }, { weightKg: 79, loggedAt: at(1) }];
    expect(computeEWMA([...a].reverse()).map((p) => p.ewma)).toEqual(computeEWMA(a).map((p) => p.ewma));
  });

  test('a single weigh-in: the trend IS that weight, state 1, and no rate, direction or change is claimed', () => {
    const out = computeEWMA([{ weightKg: 80, loggedAt: at(1) }]);
    // Hand: 0.28 x 80 + 0.72 x 80 = 80.
    expect(out.map((p) => p.ewma)).toEqual([80]);
    expect(trendStateFor(1)).toBe(1);
    expect(computeWeeklyWeightChange(out)).toBeNull();
    expect(twoWeekTrend(out, NOW).enough).toBe(false);
    expect(fortnightChangeStat(twoWeekTrend(out, NOW))).toBeNull();
    expect(weekChangeStat({ thisWeek: { count: 1, averageKg: 80 }, lastWeek: { count: 1, averageKg: 81 } })).toBeNull();
    expect(typicalDailySwingKg([{ weightKg: 80, loggedAt: at(1) }], { nowMs: NOW })).toBeNull();
  });

  test('empty history: no points, state 0, the card does not render', () => {
    expect(computeEWMA([])).toEqual([]);
    expect(computeEWMA(null)).toEqual([]);
    expect(trendStateFor(0)).toBe(0);
    expect(computeWeeklyWeightChange([])).toBeNull();
    expect(deriveWeightTrend({ ewmaData: [], nowMs: NOW }).render).toBe(false);
  });
});

describe('N7 future-dated measurements', () => {
  test('a weigh-in dated tomorrow is refused with the stated message; today and yesterday are accepted', () => {
    const form = (d) => ({ metric_date: d, body_weight: '80' });
    expect(validateBodyMetricForm(form('2026-12-19'), { bwu: 'kg', nowMs: NOW })).toEqual({ ok: false, message: FUTURE_DATE_MESSAGE });
    expect(validateBodyMetricForm(form('2026-12-18'), { bwu: 'kg', nowMs: NOW }).ok).toBe(true);
    expect(validateBodyMetricForm(form('2026-12-17'), { bwu: 'kg', nowMs: NOW }).ok).toBe(true);
  });

  test('a future point already in the data (an import) never becomes the two-week "newest" reading', () => {
    const daily = [7, 6, 5, 4, 3, 2, 1, 0].map((d, i) => ({ loggedAt: at(d), ewma: 80 + i * 0.1 }));
    const withFuture = [...daily, { loggedAt: NOW + 3 * DAY, ewma: 95 }];
    expect(twoWeekTrend(withFuture, NOW)).toEqual(twoWeekTrend(daily, NOW));
  });

  test('the Body metrics screen draws weigh-ins only up to today', () => {
    const s = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'BodyMetricsScreen.js'), 'utf8');
    expect(s).toMatch(/weighInsOf\(entries\)\.filter\(\(w\) => w\.dayKey <= todayKey\)/);
  });
});

describe('N7 chart units', () => {
  test('80 kg draws as 176.4 lb for a pounds user and stays 80 for kilograms', () => {
    // Hand: 80 / 0.45359237 = 176.3698 -> 176.4.
    expect(weightChartValue(80, 'lbs')).toBe(176.4);
    expect(weightChartValue(80, 'kg')).toBe(80);
    expect(weightChartUnitLabel('lbs')).toBe('lb');
  });
});
