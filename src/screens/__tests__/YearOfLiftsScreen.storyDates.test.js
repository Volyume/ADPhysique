/**
 * YearOfLiftsScreen.storyDates.test.js - F-244. The story deck (year, month,
 * week and block variants share one renderer) prints its date line in the app's
 * ONE date format ("1 Oct 2026", displayFormat.formatDate, three-letter month),
 * as one unit that cannot orphan a single word onto its own line, and the card
 * content sits at the top instead of floating in the middle of a half-empty
 * card.
 */
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import fs from 'fs';
import path from 'path';
import { buildCards, buildMonthCards, buildWeekCards, buildBlockCards } from '../YearOfLiftsScreen';

const SRC = fs.readFileSync(path.resolve(__dirname, '../YearOfLiftsScreen.js'), 'utf8');
const NBSP = ' ';
const FULL_MONTH = /\b(January|February|March|April|June|July|August|September|October|November|December)\b/;
// "1 Oct 2026 to 31 Oct 2026" with every date one unbreakable unit and "to" tied to the end date.
const PERIOD = /^\d{1,2} [A-Z][a-z]{2} \d{4} to \d{1,2} [A-Z][a-z]{2} \d{4}$/;

const OCT_1 = new Date(2026, 9, 1).getTime();
const NOV_1 = new Date(2026, 10, 1).getTime();

// Founder ruling 24 Dec 2026: a flag, or a concerning Wellbeing check score, makes every deck neutral.
describe('a concerning Wellbeing check score takes the comparisons out of the decks', () => {
  const data = {
    totalSessions: 5, totalSets: 40, tonnage: 20000, prs: [], topExercises: [], startMs: OCT_1, endMs: NOV_1,
    yearStart: OCT_1, yearEnd: NOV_1, previous: { totalSessions: 2, tonnage: 10000 },
  };
  test.each([['year', buildCards], ['month', buildMonthCards], ['week', buildWeekCards]])('%s', (_n, build) => {
    const shown = JSON.stringify(build(data, 'kg', { neutral: false }));
    const neutral = JSON.stringify(build(data, 'kg', { neutral: true }));
    expect(shown).not.toBe(neutral);
    expect(neutral).not.toMatch(/100\s?%/);
  });
  test('the screen reads the live score into it', () => {
    expect(SRC).toMatch(/const neutral = raised\.edFlag \|\| raised\.scoffHeld \|\| loadedNeutral;/);
    expect(SRC).toMatch(/buildCards\(data, units, \{ neutral, lifetime \}\)/);
  });
});

describe('the story date line is one date format on one unit', () => {
  test('year deck intro', () => {
    const cards = buildCards({
      yearStart: new Date(2025, 9, 1).getTime(), yearEnd: new Date(2026, 8, 30).getTime(),
      totalSessions: 3, avgSessionsPerWeek: 1, totalSets: 30, tonnage: 5000, prs: [], topExercises: [],
    }, 'kg');
    expect(cards[0].subline).toBe(`1${NBSP}Oct${NBSP}2025 to${NBSP}30${NBSP}Sep${NBSP}2026`);
    expect(cards[0].subline).toMatch(PERIOD);
  });
  test('month and week decks intro (end date is the last day, not the exclusive bound)', () => {
    const base = { totalSessions: 2, totalSets: 12, tonnage: 4000, prs: [], previous: null };
    expect(buildMonthCards({ ...base, startMs: OCT_1, endMs: NOV_1 }, 'kg', { label: 'October' })[0].subline)
      .toBe(`1${NBSP}Oct${NBSP}2026 to${NBSP}31${NBSP}Oct${NBSP}2026`);
    const w = buildWeekCards({ ...base, startMs: OCT_1, endMs: OCT_1 + 7 * 86400000 }, 'kg')[0].subline;
    expect(w).toMatch(PERIOD);
  });
  test('block deck intro keeps the weeks and the same date format', () => {
    const cards = buildBlockCards({
      meso: { name: 'Strength block', plannedWeeks: 6 }, startDate: '2026-10-01', endDate: '2026-11-11',
      totalSessions: 5, totalSets: 40, tonnage: 20000, prs: [], tonnageDelta: null,
    }, 'kg');
    expect(cards[0].subline).toMatch(/^6 weeks .* 1 Oct 2026 to 11 Nov 2026$/);
  });
  test('no full month names anywhere in the builders (one date format)', () => {
    expect(SRC).not.toMatch(/MONTH_NAMES/);
    const cards = buildMonthCards({
      totalSessions: 2, totalSets: 12, tonnage: 4000, prs: [], previous: null, startMs: OCT_1, endMs: NOV_1,
      bestSession: { startedAt: new Date(2026, 9, 14).getTime(), tonnage: 2000, sets: 6 },
    }, 'kg', { label: 'October' });
    const lines = cards.flatMap((c) => [c.subline, c.caption]).filter(Boolean).join(' | ');
    expect(lines).not.toMatch(FULL_MONTH);
  });
});

// RE-PINNED 2026-12-20 (design round 8, V8-002): the frame is the glyph, title and date as ONE group centred in a frame of about
// 55% of the page, so there is no large empty area above the title (it was pinned to the foot of a 72% frame).
describe('the card centres its group, with no 100% minimum height', () => {
  const card = SRC.slice(SRC.indexOf('  card: {'), SRC.indexOf('  iconWrap: {'));
  test('styles.card centres its group and does not force a 100% minimum height', () => {
    expect(card).toContain('card: {');
    expect(card).toMatch(/justifyContent:\s*'center'/);
    expect(card).not.toMatch(/minHeight:\s*'100%'/);
  });
});
