/**
 * LOC-855 ruling Q2 (R156): the short-window weekly rate on Progress is said to the scale's own resolution, with
 * "about", and the unit word the trend figure beside it uses (the piece 2 ruling, numbers-ruling 7 and 3).
 * formatBodyWeightRate is unchanged: the coaching review and the nutrition targets print the engine's own rate.
 */
import fs from 'fs';
import path from 'path';
import { formatBodyWeightRate, formatApproxBodyWeightRate } from '../units';
import { bodyweightSection } from '../progress/progressHome';

describe('formatApproxBodyWeightRate', () => {
  it('rounds to the scale and says "about" (2.37 kg/week is 5.22 lbs/week)', () => {
    expect(formatApproxBodyWeightRate(2.37, 'lbs', { signed: false })).toBe('about 5.2 lb a week');
    expect(formatApproxBodyWeightRate(2.37, 'st')).toBe('about +5.2 lb a week');
    expect(formatApproxBodyWeightRate(-1.26, 'kg')).toBe('about -1.25 kg a week');
  });
  it('one decimal in lbs, 0.05 steps in kg, and two rates the old display told apart stay apart (0.16 and 0.22 kg)', () => {
    expect(formatApproxBodyWeightRate(0.16, 'lbs', { signed: false })).toBe('about 0.4 lb a week');
    expect(formatApproxBodyWeightRate(0.22, 'lbs', { signed: false })).toBe('about 0.5 lb a week');
    expect(formatApproxBodyWeightRate(0.16, 'kg', { signed: false })).toBe('about 0.15 kg a week');
    expect(formatApproxBodyWeightRate(0.22, 'kg', { signed: false })).toBe('about 0.2 kg a week');
  });
  it('a rate that rounds to nothing carries no sign; bad input is empty', () => {
    expect(formatApproxBodyWeightRate(0.001, 'kg')).toBe('about 0 kg a week');
    expect(formatApproxBodyWeightRate(NaN, 'kg')).toBe('');
    expect(formatApproxBodyWeightRate(null, 'kg')).toBe('');
  });
  it('formatBodyWeightRate is unchanged: two decimals, signed, "lb"', () => {
    expect(formatBodyWeightRate(2.37, 'lbs')).toBe('+5.22 lb a week');
  });
});

describe('the Progress Bodyweight line (fails on b0815d414: "+5.22 lb a week over the last 11 days")', () => {
  const trend = (ratePerWeek) => ({
    render: true, insight: 'Trending up over the last 11 days.', state: 2, ewmaNow: 80, pillarFigure: true, showRate: true,
    twoWeek: { enough: true, ratePerWeek, spanDays: 11, count: 9 },
  });
  it('says "about 5.2 lb a week over the last 11 days", never 5.22', () => {
    const { line } = bodyweightSection(trend(2.37), 'lbs');
    expect(line).toBe('about +5.2 lb a week over the last 11 days');
    expect(line).not.toContain('5.22');
  });
  it('kg users read 0.05 steps', () => {
    expect(bodyweightSection(trend(0.16), 'kg').line).toBe('about +0.15 kg a week over the last 11 days');
  });
});

describe('who calls which', () => {
  const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
  it('the Progress line and the Body row evidence read the approximate form; the coaching review does not', () => {
    expect(read('progress', 'progressHome.js')).toMatch(/formatApproxBodyWeightRate\(twoWeek\.ratePerWeek/);
    expect(read('progress', 'pillars.js')).toMatch(/formatApproxBodyWeightRate\(twoWeek\.ratePerWeek/);
    expect(read('coachOutput', 'viewCopy.js')).not.toMatch(/formatApproxBodyWeightRate/);
  });
});
