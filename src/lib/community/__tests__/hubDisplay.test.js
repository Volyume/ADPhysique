/**
 * hubDisplay (LOC-742 Step 9): the pure rules behind the redesigned Community
 * screens. Pins review item 34 (a count of zero is never shown), item 36 (the
 * handle is written once) and the S14 marks (nothing at zero).
 */
import {
  countLine, groupAccessLine, profileIdentity, inboxMarks,
} from '../hubDisplay';

describe('countLine: no zero counts (review item 34)', () => {
  test('both counts present: the approved line', () => {
    expect(countLine(8, 3)).toBe('3 trained today · 8 members');
  });
  test('"0 trained today · 1 member" is the line the review rejected: the zero drops out', () => {
    expect(countLine(1, 0)).toBe('1 member');
    expect(countLine(1, 0)).not.toMatch(/0/);
  });
  test('a single member is singular, several are plural', () => {
    expect(countLine(1, 1)).toBe('1 trained today · 1 member');
    expect(countLine(2, 0)).toBe('2 members');
  });
  test('nothing to say is null, never a line of zeros', () => {
    expect(countLine(0, 0)).toBeNull();
    expect(countLine(undefined, undefined)).toBeNull();
    expect(countLine(null, '0')).toBeNull();
  });
  test('no output anywhere contains a bare zero count', () => {
    for (const n of [0, 1, 2, 9, 40]) {
      for (const td of [0, 1, 3]) {
        const line = countLine(n, td);
        if (line) expect(line).not.toMatch(/(^|\D)0 (trained|member)/);
      }
    }
  });
});

describe('groupAccessLine: no "0 members" on a group page', () => {
  test('members first, then how it is joined', () => {
    expect(groupAccessLine({ memberCount: 8, access: 'invite' })).toBe('8 members · invite only');
    expect(groupAccessLine({ memberCount: 1, access: 'open' })).toBe('1 member · open');
  });
  test('a group with none to count says only how it is joined', () => {
    expect(groupAccessLine({ memberCount: 0, access: 'open' })).toBe('Open');
    expect(groupAccessLine({ access: 'invite' })).toBe('Invite only');
    expect(groupAccessLine({ memberCount: 0, access: 'open' })).not.toMatch(/0/);
  });
});

describe('profileIdentity: the handle is written once (review item 36)', () => {
  test('a person with a name: the name, and the handle to go under it', () => {
    expect(profileIdentity({ display_name: 'Mara', handle: 'iron_mara' })).toEqual({ name: 'Mara', handle: 'iron_mara' });
  });
  test('a person with only a handle has no name line, so the handle is not written twice', () => {
    expect(profileIdentity({ display_name: null, handle: 'iron_mara' })).toEqual({ name: null, handle: 'iron_mara' });
    expect(profileIdentity({ display_name: '  ', handle: 'iron_mara' }).name).toBeNull();
  });
  test('a display name that is only the handle again is not a name', () => {
    expect(profileIdentity({ display_name: 'iron_mara', handle: 'iron_mara' }).name).toBeNull();
    expect(profileIdentity({ display_name: 'Iron_Mara', handle: 'iron_mara' }).name).toBeNull();
  });
  test('a missing card is empty, never a crash', () => {
    expect(profileIdentity(null)).toEqual({ name: null, handle: '' });
  });
});

describe('inboxMarks: S14, nothing at zero', () => {
  test('nothing new draws nothing', () => {
    expect(inboxMarks({})).toEqual({ messages: 0, notifications: false, groups: false });
    expect(inboxMarks({ messagesUnread: 0, activityNew: false, groupsUnread: 0 })).toEqual({ messages: 0, notifications: false, groups: false });
    expect(inboxMarks()).toEqual({ messages: 0, notifications: false, groups: false });
  });
  test('something new is a count on Messages and a dot on the others', () => {
    expect(inboxMarks({ messagesUnread: 3, activityNew: true, groupsUnread: 2 })).toEqual({ messages: 3, notifications: true, groups: true });
  });
  test('a negative or non-numeric count is never shown', () => {
    expect(inboxMarks({ messagesUnread: -2 }).messages).toBe(0);
    expect(inboxMarks({ messagesUnread: 'x' }).messages).toBe(0);
  });
});
