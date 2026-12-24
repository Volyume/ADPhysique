// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Pins the pure grouping and wording behind the All sessions list (LOC-868,
 * piece 11): month sections (F-225), what a calendar day's tap means (F-225),
 * the one facts line of a row, each fact once (F-212, F-231), "No sets logged"
 * for an empty session (F-234) and the scope line of a search over the loaded
 * page (F-232). Pure functions; no I/O.
 */
import {
  monthKeyOf, monthTitleOf, groupRowsByMonth, flattenMonthSections, plainRowEntries,
  dayOutcome, noSessionOnLabel, sessionsOnDayLabel, sessionCountLabel,
  sessionFactParts, sessionFactLine, searchScopeLine,
} from '../historyGroups';

const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h, 0, 0).getTime();
const NOW = at(2026, 12, 4);
const row = (id, ms) => ({ workout: { id, endedAt: ms, startedAt: ms - 3600000 } });

describe('month sections (F-225)', () => {
  test('the month a timestamp is in, as a stable key', () => {
    expect(monthKeyOf(at(2026, 1, 31))).toBe('2026-01');
    expect(monthKeyOf(at(2026, 12, 1, 0))).toBe('2026-12');
  });

  test('the month name for the current and every other month of the year, name and year for an earlier year', () => {
    expect(monthTitleOf(at(2026, 12, 1), NOW)).toBe('December');
    expect(monthTitleOf(at(2026, 11, 30), NOW)).toBe('November');
    expect(monthTitleOf(at(2025, 11, 30), NOW)).toBe('November 2025');
    expect(monthTitleOf(at(2025, 12, 4), NOW)).toBe('December 2025');
  });

  test('sessions group by month in the order they appear, newest month first, each month keeping its order', () => {
    const rows = [row('a', at(2026, 12, 3)), row('b', at(2026, 12, 1)), row('c', at(2026, 11, 28)), row('d', at(2025, 11, 2))];
    const sections = groupRowsByMonth(rows, NOW);
    expect(sections.map((s) => s.title)).toEqual(['December', 'November', 'November 2025']);
    expect(sections.map((s) => s.rows.map((r) => r.workout.id))).toEqual([['a', 'b'], ['c'], ['d']]);
  });

  test('a session is dated by the day it ended (the app\'s attributed day), not the day it was created', () => {
    const w = { workout: { id: 'late', startedAt: at(2026, 11, 30, 23), endedAt: at(2026, 12, 1, 1) } };
    expect(groupRowsByMonth([w], NOW)[0].title).toBe('December');
  });

  test('no sessions gives no sections; the flat list is a header then its rows', () => {
    expect(groupRowsByMonth([], NOW)).toEqual([]);
    expect(groupRowsByMonth(undefined, NOW)).toEqual([]);
    const flat = flattenMonthSections(groupRowsByMonth([row('a', at(2026, 12, 3)), row('c', at(2026, 11, 28))], NOW));
    expect(flat.map((e) => e.type)).toEqual(['header', 'row', 'header', 'row']);
    expect(flat.map((e) => e.key)).toEqual(['month-2026-12', 'a', 'month-2026-11', 'c']);
    expect(flat[0].title).toBe('December');
    expect(plainRowEntries([row('a', at(2026, 12, 3))]).map((e) => e.type)).toEqual(['row']);
  });
});

describe('what a calendar day\'s tap means (F-225)', () => {
  const rows = [row('a', at(2026, 12, 3, 8)), row('b', at(2026, 12, 3, 18)), row('c', at(2026, 12, 1))];

  test('no session on the day', () => {
    expect(dayOutcome(rows, new Date(2026, 11, 2))).toEqual({ kind: 'none', count: 0, rows: [] });
    expect(noSessionOnLabel(new Date(2026, 11, 2))).toBe('No workout on 2 Dec');
  });

  test('one session opens it', () => {
    const out = dayOutcome(rows, new Date(2026, 11, 1));
    expect(out.kind).toBe('one');
    expect(out.rows.map((r) => r.workout.id)).toEqual(['c']);
  });

  test('several sessions show a count and list them', () => {
    const out = dayOutcome(rows, new Date(2026, 11, 3));
    expect(out.kind).toBe('many');
    expect(out.count).toBe(2);
    expect(sessionsOnDayLabel(2, new Date(2026, 11, 3))).toBe('2 workouts on 3 Dec');
  });

  test('counts read singular and plural', () => {
    expect(sessionCountLabel(1)).toBe('1 workout');
    expect(sessionCountLabel(137)).toBe('137 workouts');
  });
});

describe('the facts of a session row (F-212, F-231, F-234)', () => {
  const REPEATED_WORD = /\b(\w+)\s+\1\b/i;

  test('"50 min · 20 sets": each fact once (the load lifted is not on the row), the one separator', () => {
    const line = sessionFactLine({ durationMinutes: 50, setCount: 22, workingSetCount: 20, tonnage: 17192 }, 'kg').replace(/ /g, ' ');
    expect(line).toBe('50 min · 20 sets');
    expect(line).not.toMatch(REPEATED_WORD);
    expect(line).not.toMatch(/ - /);
  });

  test('one set reads singular; a session with no load prints no tonnage', () => {
    expect(sessionFactParts({ durationMinutes: 30, setCount: 1, workingSetCount: 1, tonnage: 0 }).join(' ')).toBe('30 min 1 set');
  });

  test('an unknown duration is left out, never "0 min"', () => {
    // Re-pinned 2026-12-24: 0 is a length the person kept ("under 1 min"), null is one never recorded.
    expect(sessionFactParts({ durationMinutes: 0, setCount: 5, workingSetCount: 5, tonnage: 100 })).toEqual(['Under 1 min', '5 sets']);
    expect(sessionFactParts({ durationMinutes: null, setCount: 5, workingSetCount: 5, tonnage: 0 })).toEqual(['5 sets']);
  });

  test('a session with no sets says "No sets logged", never "0 sets" or "0 kg lifted"', () => {
    expect(sessionFactParts({ durationMinutes: 12, setCount: 0, workingSetCount: 0, tonnage: 0 })).toEqual(['12 min', 'No sets logged']);
    expect(sessionFactLine({ setCount: 0 })).toBe('No sets logged');
  });

  test('a session of warm-ups only says that', () => {
    expect(sessionFactParts({ durationMinutes: 12, setCount: 3, workingSetCount: 0, tonnage: 0 })).toEqual(['12 min', 'Warm-ups only']);
  });

  test('the row never carries the load lifted (LOC-1117, CEO ruling c)', () => {
    expect(sessionFactParts({ setCount: 1, workingSetCount: 1, tonnage: 1234.6 })).toEqual(['1 set']);
  });
});

describe('the scope of a search (F-232)', () => {
  test('names how much a search over the loaded page has read', () => {
    expect(searchScopeLine(50, 137)).toBe('Searching the latest 50 of 137 workouts');
  });

  test('says nothing when the page is everything, or the total is not known', () => {
    expect(searchScopeLine(50, 50)).toBeNull();
    expect(searchScopeLine(51, 50)).toBeNull();
    expect(searchScopeLine(50, null)).toBeNull();
    expect(searchScopeLine(50, NaN)).toBeNull();
  });
});
