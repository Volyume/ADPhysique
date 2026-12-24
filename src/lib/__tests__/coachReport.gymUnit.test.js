/**
 * coachReport.gymUnit.test.js — pins R-2 (audit F-008): the coach handover
 * report writes every GYM weight (total lifted, best lifts) in the lifter's
 * gym unit. Stored kilograms are converted at display only; kilogram users
 * see exactly what they saw before. Body weight has its own unit setting and
 * is deliberately not covered here.
 */
import fs from 'fs';
import path from 'path';
import { buildCoachReportHtml } from '../coachReport';

const WEEK = 7 * 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 3, 6);
const base = (extra = {}) => ({
  startMs: T0, endMs: T0 + 12 * WEEK, generatedAt: T0 + 12 * WEEK, neutral: false,
  recap: {
    totalSessions: 3, avgSessionsPerWeek: 1, totalSets: 30, tonnage: 1000, uniqueExercises: 2,
    topExercises: [], topPRs: [{ exerciseName: 'Bench Press', value: 100, reps: 3 }],
  },
  trend: [], targets: null, weeks: [],
  ...extra,
});

describe('coach report gym unit', () => {
  test('pounds user: total lifted and best lifts are in lb, no kg gym label', () => {
    const html = buildCoachReportHtml(base({ gymUnit: 'lbs' }));
    expect(html).toMatch(/Total lifted<\/td><td class="n">2,205\s*lb/);
    expect(html).toContain('2,205'); // 1000 kg = 2204.6 lb, shown whole
    expect(html).toMatch(/Bench Press: 220\.5\s*lb/);
    expect(html).not.toMatch(/2,205\s*kg|1,000/);
    expect(html).not.toMatch(/Bench Press: 100/);
  });

  test('kilogram user (and no unit given) is unchanged', () => {
    for (const html of [buildCoachReportHtml(base({ gymUnit: 'kg' })), buildCoachReportHtml(base())]) {
      expect(html).toMatch(/Total lifted<\/td><td class="n">1,000\s*kg/);
      expect(html).toContain('Bench Press: 100');
    }
  });

  test('the gatherer reads the gym unit from the profile', () => {
    const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'coachReport.js'), 'utf8');
    expect(SRC).toMatch(/gymUnit:\s*gymUnitOfProfile\(/);
    // The body-profile row has no gym unit, so reading it there wrote kilograms for a pounds user.
    expect(SRC).toContain('gymUnitOfProfile({ gymUnits: storedGymUnits })');
    expect(SRC).toContain('storedGymUnits = st.gymUnits');
  });
});

describe('body weight is written in the body-weight unit', () => {
  test('a stone user reads stone and pounds, never kg, whatever the gym unit', () => {
    const trend = [
      { loggedAt: Date.UTC(2026, 0, 1), ewmaKg: 82.4 },
      { loggedAt: Date.UTC(2026, 1, 1), ewmaKg: 81.0 },
    ];
    const html = buildCoachReportHtml(base({ trend, neutral: false, bodyWeightUnits: 'st' }));
    expect(html).toContain('12 st 13.5 lb');
    expect(html).toContain('-3.1 lb<');
    expect(html).toContain('lb/week');
    expect(html).not.toContain('82.4 kg');
  });
});
