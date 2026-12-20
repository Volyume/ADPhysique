/**
 * Lane F4-5 (2026-12-20): the one morning weigh-in reminder offer for a person nobody has asked.
 * Pins: the existing ED gate is read and never bypassed; one ask in the app (setup, the check-in, or an existing
 * choice means no card); the OS denial hides it; "Not now" holds it away for 30 days with only a timestamp stored;
 * "Turn on reminder" asks the OS and lays the reminder through the Reminders setter at its default time.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockMay = jest.fn();
jest.mock('../safetyState', () => ({ mayPromptWeightReminders: (...a) => mockMay(...a) }));
const mockStatus = jest.fn();
const mockRequest = jest.fn();
jest.mock('../notifications/permissions', () => ({
  getNotificationPermissionStatus: (...a) => mockStatus(...a),
  requestNotificationPermissions: (...a) => mockRequest(...a),
}));
const mockApply = jest.fn(async () => {});
jest.mock('../notifications/coachingReminderSchedule', () => ({ applyCoachingReminders: (...a) => mockApply(...a) }));

import {
  shouldOfferWeighInReminder, snoozeWeighInOffer, turnOnWeighInReminder, weighInOfferKey, WEIGH_IN_OFFER_AWAY_MS,
  alreadyAsked, snoozed,
} from '../weighInReminderOffer';

const U = 'u1';
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockMay.mockResolvedValue(true);
  mockStatus.mockResolvedValue('undetermined');
  mockRequest.mockResolvedValue('granted');
});

describe('who is offered', () => {
  it('a person nobody asked, with the ED gate open and notifications not denied', async () => {
    expect(await shouldOfferWeighInReminder({ userId: U })).toBe(true);
    expect(mockMay).toHaveBeenCalledWith(U, expect.anything());
  });
  it('never when the ED gate says no, or the gate throws or fails', async () => {
    mockMay.mockResolvedValue(false);
    expect(await shouldOfferWeighInReminder({ userId: U })).toBe(false);
    mockMay.mockRejectedValue(new Error('read failed'));
    expect(await shouldOfferWeighInReminder({ userId: U })).toBe(false);
  });
  it('never when the OS has denied notifications', async () => {
    mockStatus.mockResolvedValue('denied');
    expect(await shouldOfferWeighInReminder({ userId: U })).toBe(false);
  });
  it('never when setup or the check-in already asked, or a choice is already stored', async () => {
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ morningEnabled: false }));
    expect(await shouldOfferWeighInReminder({ userId: U })).toBe(false);
    await AsyncStorage.clear();
    await AsyncStorage.setItem(`@volyume_checkin_weight_reminder_asked_${U}`, '1');
    expect(await shouldOfferWeighInReminder({ userId: U })).toBe(false);
    expect(alreadyAsked({ prefs: {}, checkInAsked: false })).toBe(false);
    expect(alreadyAsked({ prefs: { morningEnabled: true }, checkInAsked: false })).toBe(true);
  });
});

describe('Not now', () => {
  it('stores only a timestamp and keeps the card away for 30 days, then it may return', async () => {
    const t0 = 1_800_000_000_000;
    await snoozeWeighInOffer(U, t0);
    expect(await AsyncStorage.getItem(weighInOfferKey(U))).toBe(String(t0));
    expect(await shouldOfferWeighInReminder({ userId: U, now: t0 + WEIGH_IN_OFFER_AWAY_MS - 1 })).toBe(false);
    expect(await shouldOfferWeighInReminder({ userId: U, now: t0 + WEIGH_IN_OFFER_AWAY_MS + 1 })).toBe(true);
    expect(snoozed(String(t0), t0 + 1)).toBe(true);
  });
});

describe('Turn on reminder', () => {
  it('asks the OS, then switches the existing reminder on at its default time, keeping the stored prefs', async () => {
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ checkinEnabled: true, checkinDay: 2 }));
    require('../../store/useAppStore').default.setState({ userProfile: { scoffScore: 0 } });
    expect(await turnOnWeighInReminder(U)).toBe(true);
    expect(mockRequest).toHaveBeenCalled();
    expect(mockApply).toHaveBeenCalledWith(
      expect.objectContaining({ morningEnabled: true, morningHour: 7, morningMinute: 0, checkinEnabled: true, checkinDay: 2 }),
      'granted',
      { userInitiated: true },
    );
  });
  it('the gate is read again at the moment of the write: nothing is asked or laid when it now says no', async () => {
    mockMay.mockResolvedValue(false);
    expect(await turnOnWeighInReminder(U)).toBe(false);
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockApply).not.toHaveBeenCalled();
  });
  it('an OS refusal changes nothing and holds the offer away', async () => {
    mockRequest.mockResolvedValue('denied');
    expect(await turnOnWeighInReminder(U)).toBe(false);
    expect(mockApply).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(weighInOfferKey(U))).not.toBeNull();
  });
});
