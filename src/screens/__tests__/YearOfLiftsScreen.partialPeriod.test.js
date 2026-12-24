/**
 * Year of lifts opens at ten workouts, so under a year its cards and share
 * image are worded for the period there is and compare no years.
 */
// The screen imports the haptics vocabulary, whose native module the bare test env lacks.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));

import { buildCards } from '../YearOfLiftsScreen';
import { buildRecapMilestoneData } from '../../lib/shareCard/recapPayload';

const DATA = {
  partial: true,
  totalSessions: 12,
  totalSets: 144,
  tonnage: 24000,
  avgSessionsPerWeek: 3,
  uniqueExercises: 9,
  topExercises: [{ name: 'Squat', sets: 30 }],
  topMonth: 'October',
  topPRs: [{ exerciseName: 'Squat', value: 120 }],
  previous: { tonnage: 10 },
  yearStart: new Date(2026, 8, 1).getTime(),
  yearEnd: new Date(2026, 11, 1).getTime(),
};
const text = (cards) => JSON.stringify(cards);

describe('a period under a year', () => {
  const cards = buildCards(DATA, 'kg', { lifetime: { sessions: 12, tonnage: 24000, reps: 900 } });
  test('is titled for what it is and never says year', () => {
    expect(cards[0].headline).toBe('Your lifting so far');
    expect(text(cards)).not.toMatch(/this year|year of lifts|year before|year ahead/i);
  });
  test('draws no busiest month, lifetime repeat or records claim', () => {
    expect(text(cards)).not.toMatch(/busiest month|lifetime|Personal records/);
    expect(text(cards)).toContain('Your best lifts');
  });
  test('under a fortnight there is no weekly rate', () => {
    const early = buildCards({ ...DATA, avgSessionsPerWeek: null }, 'kg', {});
    expect(early[1].caption).toBe('Every one since your first workout.');
  });
  test('the share image is titled the same way', () => {
    expect(buildRecapMilestoneData(DATA, {}).title).toBe('My lifting so far');
    expect(buildRecapMilestoneData({ ...DATA, partial: false }, {}).title).toBe('My year of lifts');
  });
});

test('a full year keeps the yearly title', () => {
  expect(buildCards({ ...DATA, partial: false, previous: null }, 'kg', {})[0].headline).toBe('Your year of lifts');
});
