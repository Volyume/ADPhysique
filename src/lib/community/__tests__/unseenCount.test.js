/**
 * unseenCount (LOC-742 Step 4, suggestion S14): the count on Today's Community
 * icon. It must be above zero exactly when `hasUnseen` (the Community tab dot's
 * own test) is true, so the badge and the dot can never disagree, and it never
 * goes negative or non-numeric whatever the cached payload holds.
 */
import { unseenCount } from '../unseenCount';
import { hasUnseen } from '../profile';


describe('unseenCount', () => {
  test('is zero for nothing new and for a missing payload', () => {
    expect(unseenCount(null)).toBe(0);
    expect(unseenCount(undefined)).toBe(0);
    expect(unseenCount({})).toBe(0);
    expect(unseenCount({ unseen_activity: 0, pending_requests: 0, pending_connect_requests: 0, unseen_messages: 0 })).toBe(0);
  });

  test('adds the four facts the tab dot reads', () => {
    expect(unseenCount({ unseen_activity: 1, pending_requests: 2, pending_connect_requests: 3, unseen_messages: 4 })).toBe(10);
    expect(unseenCount({ unseen_messages: 3 })).toBe(3);
  });

  test('ignores negatives, fractions-as-garbage and non-numbers', () => {
    expect(unseenCount({ unseen_activity: -4, pending_requests: 'x', unseen_messages: 2 })).toBe(2);
    expect(unseenCount({ unseen_activity: NaN })).toBe(0);
    expect(unseenCount({ unseen_activity: 2.9 })).toBe(2);
    expect(unseenCount({ unseen_activity: 0.5 })).toBe(1); // above zero is at least one, as hasUnseen reads it
    expect(unseenCount({ unseen_activity: Infinity })).toBe(1);
  });

  test('agrees with hasUnseen on every combination of the four facts', () => {
    const keys = ['unseen_activity', 'pending_requests', 'pending_connect_requests', 'unseen_messages'];
    for (let mask = 0; mask < 16; mask += 1) {
      const me = {};
      keys.forEach((k, i) => { me[k] = mask & (1 << i) ? 1 : 0; });
      expect(unseenCount(me) > 0).toBe(hasUnseen(me));
    }
  });
});
