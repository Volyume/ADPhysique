/**
 * recordsResets.test.js - LOC-970 (LOC-960 piece 2): the pure model of the
 * personal-record reset markers { all, byExercise }.
 *
 * What this suite pins and why:
 *  - normaliseRecordsResets is TOLERANT: null, undefined, a JSON string or an
 *    object all read; malformed JSON, non-finite or non-positive timestamps
 *    and junk shapes read as "no marker" and never throw (a stored value from
 *    an older or hand-edited build must never crash a screen);
 *  - serialiseRecordsResets returns null when there is nothing to store, so
 *    the column stays NULL for every user who never resets;
 *  - recordsFloor is the LATER of the all-exercises marker and every matching
 *    per-exercise marker, across equivalent exercise ids;
 *  - undoing the all-exercises marker never clears a per-exercise marker, and
 *    vice versa (they are two independent things the user can undo);
 *  - every transform is immutable and the shared EMPTY value stays frozen.
 */
import {
  EMPTY_RECORDS_RESETS,
  normaliseRecordsResets,
  serialiseRecordsResets,
  recordsFloor,
  withExerciseReset,
  withoutExerciseReset,
  withAllReset,
  withoutAllReset,
  hasAnyReset,
} from '../recordsResets';

describe('EMPTY_RECORDS_RESETS', () => {
  test('is the empty shape and is frozen all the way down', () => {
    expect(EMPTY_RECORDS_RESETS).toEqual({ all: null, byExercise: {} });
    expect(Object.isFrozen(EMPTY_RECORDS_RESETS)).toBe(true);
    expect(Object.isFrozen(EMPTY_RECORDS_RESETS.byExercise)).toBe(true);
  });
});

describe('normaliseRecordsResets', () => {
  test.each([[null], [undefined], [''], [42], [true], [[]], [['a']]])('reads %p as empty', (raw) => {
    expect(normaliseRecordsResets(raw)).toEqual({ all: null, byExercise: {} });
  });

  test('malformed JSON reads as empty and never throws', () => {
    expect(() => normaliseRecordsResets('{not json')).not.toThrow();
    expect(normaliseRecordsResets('{not json')).toEqual({ all: null, byExercise: {} });
    expect(normaliseRecordsResets('"just a string"')).toEqual({ all: null, byExercise: {} });
  });

  test('reads a JSON string and an object to the same value', () => {
    const obj = { all: 1700000000000, byExercise: { squat: 1710000000000 } };
    expect(normaliseRecordsResets(JSON.stringify(obj))).toEqual(obj);
    expect(normaliseRecordsResets(obj)).toEqual(obj);
  });

  test('ignores non-finite, non-positive and non-number timestamps', () => {
    const out = normaliseRecordsResets({
      all: -5,
      byExercise: {
        a: 0, b: -1, c: NaN, d: Infinity, e: '1700000000000', f: null, g: {}, ok: 1700000000000,
      },
    });
    expect(out).toEqual({ all: null, byExercise: { ok: 1700000000000 } });
    expect(normaliseRecordsResets({ all: Infinity }).all).toBeNull();
    expect(normaliseRecordsResets({ all: '1700000000000' }).all).toBeNull();
  });

  test('ignores an empty key and a byExercise that is not a plain object', () => {
    expect(normaliseRecordsResets({ byExercise: { '': 1700000000000 } }).byExercise).toEqual({});
    expect(normaliseRecordsResets({ byExercise: [1700000000000] }).byExercise).toEqual({});
    expect(normaliseRecordsResets({ byExercise: 'x' }).byExercise).toEqual({});
  });

  test('returns a FRESH value each time, never the input or the shared EMPTY', () => {
    const input = { all: 1700000000000, byExercise: { a: 1700000000001 } };
    const out = normaliseRecordsResets(input);
    expect(out).not.toBe(input);
    expect(out.byExercise).not.toBe(input.byExercise);
    out.byExercise.z = 1;
    expect(input.byExercise.z).toBeUndefined();
    const empty = normaliseRecordsResets(null);
    expect(empty).not.toBe(EMPTY_RECORDS_RESETS);
    empty.byExercise.q = 1;
    expect(EMPTY_RECORDS_RESETS.byExercise.q).toBeUndefined();
  });

  test('a __proto__ key in stored JSON cannot pollute anything', () => {
    const out = normaliseRecordsResets('{"byExercise":{"__proto__":1700000000000}}');
    expect(Object.getPrototypeOf(out.byExercise)).toBe(Object.prototype);
    expect(({}).polluted).toBeUndefined();
    expect(recordsFloor(out, '__proto__')).toBe(0);
  });
});

describe('serialiseRecordsResets', () => {
  test('is null when there are no markers at all', () => {
    expect(serialiseRecordsResets(null)).toBeNull();
    expect(serialiseRecordsResets(EMPTY_RECORDS_RESETS)).toBeNull();
    expect(serialiseRecordsResets({ all: null, byExercise: {} })).toBeNull();
    expect(serialiseRecordsResets('garbage')).toBeNull();
  });

  test('is a JSON string that normalises back to the same value', () => {
    const v = { all: 1700000000000, byExercise: { squat: 1710000000000 } };
    const s = serialiseRecordsResets(v);
    expect(typeof s).toBe('string');
    expect(normaliseRecordsResets(s)).toEqual(v);
    expect(serialiseRecordsResets({ all: null, byExercise: { a: 5 } })).toBe('{"all":null,"byExercise":{"a":5}}');
  });
});

describe('recordsFloor', () => {
  test('is 0 with no markers, whatever the ids', () => {
    expect(recordsFloor(null, 'squat')).toBe(0);
    expect(recordsFloor(EMPTY_RECORDS_RESETS, ['squat', 'squat-2'])).toBe(0);
    expect(recordsFloor({ all: null, byExercise: { bench: 9 } }, 'squat')).toBe(0);
    expect(recordsFloor({ all: null, byExercise: { squat: 9 } }, undefined)).toBe(0);
  });

  test('the all-exercises marker alone is the floor for any exercise', () => {
    expect(recordsFloor({ all: 100, byExercise: {} }, 'squat')).toBe(100);
    expect(recordsFloor({ all: 100, byExercise: {} }, [])).toBe(100);
  });

  test('is the LATER of the all marker and the per-exercise marker, in either order', () => {
    expect(recordsFloor({ all: 100, byExercise: { squat: 200 } }, 'squat')).toBe(200);
    expect(recordsFloor({ all: 300, byExercise: { squat: 200 } }, 'squat')).toBe(300);
    expect(recordsFloor({ all: 300, byExercise: { squat: 200 } }, 'bench')).toBe(300);
  });

  test('takes the latest across equivalent exercise ids', () => {
    const r = { all: 100, byExercise: { 'squat-a': 200, 'squat-b': 500, other: 900 } };
    expect(recordsFloor(r, ['squat-a', 'squat-b'])).toBe(500);
    expect(recordsFloor(r, ['squat-a', 'missing'])).toBe(200);
    expect(recordsFloor(r, ['missing'])).toBe(100);
  });

  test('ignores non-string ids and tolerates a raw JSON string', () => {
    expect(recordsFloor('{"all":100,"byExercise":{"a":200}}', ['a', 7, null])).toBe(200);
  });
});

describe('the transforms', () => {
  const T1 = 1700000000000;
  const T2 = 1710000000000;

  test('withExerciseReset sets one exercise and leaves the rest', () => {
    const base = { all: T1, byExercise: { a: T1 } };
    const out = withExerciseReset(base, 'b', T2);
    expect(out).toEqual({ all: T1, byExercise: { a: T1, b: T2 } });
    expect(withExerciseReset(base, 'a', T2).byExercise.a).toBe(T2);
  });

  test('withExerciseReset ignores an invalid id or time', () => {
    const base = { all: null, byExercise: { a: T1 } };
    expect(withExerciseReset(base, '', T2)).toEqual(base);
    expect(withExerciseReset(base, 7, T2)).toEqual(base);
    expect(withExerciseReset(base, 'b', 0)).toEqual(base);
    expect(withExerciseReset(base, 'b', NaN)).toEqual(base);
  });

  test('withAllReset sets the all marker and leaves per-exercise markers', () => {
    const out = withAllReset({ all: null, byExercise: { a: T1 } }, T2);
    expect(out).toEqual({ all: T2, byExercise: { a: T1 } });
    expect(withAllReset(out, -1)).toEqual(out);
  });

  test('undoing the all-exercises marker keeps every per-exercise marker', () => {
    const out = withoutAllReset({ all: T2, byExercise: { a: T1, b: T2 } });
    expect(out).toEqual({ all: null, byExercise: { a: T1, b: T2 } });
  });

  test('undoing one exercise keeps the all-exercises marker and the others', () => {
    const out = withoutExerciseReset({ all: T2, byExercise: { a: T1, b: T2 } }, 'a');
    expect(out).toEqual({ all: T2, byExercise: { b: T2 } });
    expect(withoutExerciseReset(out, 'never-set')).toEqual(out);
  });

  test('every transform is immutable', () => {
    const base = Object.freeze({ all: T1, byExercise: Object.freeze({ a: T1 }) });
    const snapshot = JSON.stringify(base);
    withExerciseReset(base, 'b', T2);
    withoutExerciseReset(base, 'a');
    withAllReset(base, T2);
    withoutAllReset(base);
    expect(JSON.stringify(base)).toBe(snapshot);
    expect(withAllReset(EMPTY_RECORDS_RESETS, T1)).toEqual({ all: T1, byExercise: {} });
    expect(EMPTY_RECORDS_RESETS).toEqual({ all: null, byExercise: {} });
  });
});

describe('hasAnyReset', () => {
  test('is false for nothing and true for either kind of marker', () => {
    expect(hasAnyReset(null)).toBe(false);
    expect(hasAnyReset(EMPTY_RECORDS_RESETS)).toBe(false);
    expect(hasAnyReset({ all: 5, byExercise: {} })).toBe(true);
    expect(hasAnyReset({ all: null, byExercise: { a: 5 } })).toBe(true);
    expect(hasAnyReset({ all: -1, byExercise: { a: 0 } })).toBe(false);
  });
});

// LOC-1100 (defect 10): "View records from before the reset" reads ONLY the sets before the reset.
describe('setsBefore', () => {
  const { setsSince, setsBefore } = require('../recordsResets');
  const rows = [{ id: 'a', createdAt: 100 }, { id: 'b', createdAt: 500 }, { id: 'c', createdAt: 900 }, { id: 'd' }];
  test('is the exact complement of setsSince: every row is in one, never both, never neither', () => {
    const since = setsSince(rows, 500).map((r) => r.id);
    const before = setsBefore(rows, 500).map((r) => r.id);
    expect(before).toEqual(['a']);
    expect(since).toEqual(['b', 'c', 'd']);
    expect([...before, ...since].sort()).toEqual(['a', 'b', 'c', 'd']);
  });
  test('with no reset there is no "before": nothing, not everything', () => {
    expect(setsBefore(rows, 0)).toEqual([]);
    expect(setsBefore(rows, null)).toEqual([]);
  });
  test('reads snake_case rows and never mutates its input', () => {
    const input = [{ id: 'x', created_at: 10 }, { id: 'y', created_at: 99 }];
    const copy = JSON.stringify(input);
    expect(setsBefore(input, 50).map((r) => r.id)).toEqual(['x']);
    expect(JSON.stringify(input)).toBe(copy);
  });
});
