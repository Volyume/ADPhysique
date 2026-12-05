import {
  formatProgressPhotoDay,
  formatProgressPhotoMonth,
  formatProgressPhotoShortDay,
} from '../progressPhotoDates';

const sample = new Date(2026, 2, 4, 12).getTime();

describe('progressPhotoDates', () => {
  test('formats shared British progress-photo dates', () => {
    expect(formatProgressPhotoDay(sample)).toBe('4 Mar 2026');
    expect(formatProgressPhotoShortDay(sample)).toBe('4 Mar');
    expect(formatProgressPhotoMonth(sample)).toBe('March 2026');
  });

  // LOC-867 (F-116): the platform's en-GB data spells September "Sept", so "17 Sept 2026" sat beside "27 Aug 2026".
  // The label no longer reads the platform's data: every month is the same three letters on every device.
  test('every month is three letters in the short forms, September included', () => {
    const sept = new Date(2026, 8, 17, 12).getTime();
    expect(formatProgressPhotoDay(sept)).toBe('17 Sep 2026');
    expect(formatProgressPhotoShortDay(sept)).toBe('17 Sep');
    expect(formatProgressPhotoMonth(sept)).toBe('September 2026');
    const spy = jest.spyOn(Date.prototype, 'toLocaleDateString').mockImplementation(() => '17 Sept 2026');
    try {
      expect(formatProgressPhotoDay(sept)).toBe('17 Sep 2026');
    } finally { spy.mockRestore(); }
  });

  test('returns an empty label for invalid timestamps', () => {
    expect(formatProgressPhotoDay(undefined)).toBe('');
    expect(formatProgressPhotoShortDay('nope')).toBe('');
    expect(formatProgressPhotoMonth(Number.NaN)).toBe('');
  });
});
