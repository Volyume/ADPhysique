import { samePropValues } from '../memoLatest';

describe('memoLatest: a part re-renders only for a value it shows', () => {
  test('fresh arrays and objects with the same contents are the same', () => {
    expect(samePropValues({ a: 1, dots: [{ done: 2, of: 3 }] }, { a: 1, dots: [{ done: 2, of: 3 }] })).toBe(true);
  });
  test('a changed value, a changed row, and a prop added or taken away all count', () => {
    expect(samePropValues({ dots: [{ done: 2 }] }, { dots: [{ done: 3 }] })).toBe(false);
    expect(samePropValues({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(samePropValues({ a: undefined }, { b: undefined })).toBe(false);
    expect(samePropValues({ a: [] }, { a: {} })).toBe(false);
  });
  test('anything deeper, and a function or an element, is compared as it is: it re-renders rather than going stale', () => {
    const f = () => {};
    expect(samePropValues({ read: f }, { read: f })).toBe(true);
    expect(samePropValues({ read: () => 1 }, { read: () => 1 })).toBe(false);
    expect(samePropValues({ a: [{ b: { c: 1 } }] }, { a: [{ b: { c: 1 } }] })).toBe(false);
  });
});
