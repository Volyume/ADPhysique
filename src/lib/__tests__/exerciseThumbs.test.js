/**
 * exerciseThumbs: the still's address (key, theme, version), what is refused, how the index is fetched, kept and asked
 * for again, and the plan prefetch. A still not published yet, a custom exercise and a dead network must all be a
 * quiet null, never an error and never a request per row.
 */
let lib;
let FS;
let loops;
const ok = (thumbs) => ({ ok: true, json: async () => ({ version: 1, size: 160, count: 1, thumbs }) });
const BENCH = { name: 'Barbell Bench Press' };
const LISTED = { 'barbell-bench-press': { dark: 'aabbccdd', light: '11223344' } };

function load(respond) {
  jest.resetModules();
  jest.doMock('expo-file-system/legacy', () => {
    const files = new Map();
    return {
      __files: files,
      cacheDirectory: '/cache/',
      readAsStringAsync: jest.fn(async (f) => { if (!files.has(f)) throw new Error('none'); return files.get(f); }),
      writeAsStringAsync: jest.fn(async (f, v) => { files.set(f, v); }),
    };
  });
  jest.doMock('expo-image', () => ({ Image: { prefetch: jest.fn(async () => true) } }));
  FS = require('expo-file-system/legacy');
  loops = require('../exerciseLoops');
  lib = require('../exerciseThumbs');
  global.fetch = jest.fn(respond);
}

afterEach(() => { jest.restoreAllMocks(); delete global.fetch; });

test('the address uses the video\'s own key, the theme and the still\'s hash', async () => {
  load(async () => ok(LISTED));
  expect(lib.thumbUrl(BENCH, 'dark')).toBeNull();
  await lib.loadThumbIndex();
  expect(loops.loopKey(BENCH, 'dark')).toBe('barbell-bench-press-dark');
  expect(lib.thumbUrl(BENCH, 'dark')).toBe(`${loops.LOOPS_BASE_URL}/thumbs/barbell-bench-press-dark.webp?v=aabbccdd`);
  expect(lib.thumbUrl(BENCH, 'light')).toBe(`${loops.LOOPS_BASE_URL}/thumbs/barbell-bench-press-light.webp?v=11223344`);
});

test('a custom exercise, an unlisted one, a missing exercise and a bad hash have no still', async () => {
  load(async () => ok({ ...LISTED, 'leg-press': { dark: '../x', light: 5 } }));
  await lib.loadThumbIndex();
  expect(lib.thumbUrl({ ...BENCH, isCustom: 1 }, 'dark')).toBeNull();
  expect(lib.thumbUrl({ name: 'Romanian Deadlift (Barbell)' }, 'dark')).toBeNull();
  expect(lib.thumbUrl({ name: 'My own lift' }, 'dark')).toBeNull();
  expect(lib.thumbUrl(null, 'dark')).toBeNull();
  expect(lib.thumbUrl({ name: 'Leg Press' }, 'dark')).toBeNull();
  expect(lib.thumbUrl({ name: 'Leg Press' }, 'light')).toBeNull();
});

test('nothing published yet: no error, one request a minute at most, and it is found soon after', async () => {
  let published = false;
  load(async () => (published ? ok(LISTED) : { ok: false }));
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1e12);
  await lib.loadThumbIndex();
  await lib.loadThumbIndex();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(FS.writeAsStringAsync).not.toHaveBeenCalled();
  published = true;
  clock.mockReturnValue(1e12 + lib.THUMBS_RETRY_MS + 1);
  await lib.loadThumbIndex();
  expect(lib.thumbUrl(BENCH, 'dark')).toBeTruthy();
});

test('the index is kept on the phone, used offline, and fetched again after 12 hours', async () => {
  load(async () => { throw new Error('offline'); });
  FS.__files.set('/cache/exercise-thumbs.json', JSON.stringify({ fetchedAt: 1e12, index: { version: 1, thumbs: LISTED } }));
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1e12 + 1000);
  await lib.loadThumbIndex();
  expect(global.fetch).not.toHaveBeenCalled();
  clock.mockReturnValue(1e12 + lib.THUMBS_TTL_MS + 1);
  await lib.loadThumbIndex();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(lib.thumbUrl(BENCH, 'dark')).toBeTruthy();
});

describe('the plan prefetch', () => {
  async function run({ wifi = true, downloaded = true } = {}) {
    load(async () => ok(LISTED));
    const NetInfo = require('@react-native-community/netinfo').default;
    NetInfo.fetch = jest.fn(async () => ({ isConnected: true, type: wifi ? 'wifi' : 'cellular', details: {} }));
    jest.doMock('../database', () => ({
      getRoutinesForPlan: async () => [{ id: 'r' }],
      getRoutineExercisesWithDetails: async () => [{ exercise: BENCH }, { exercise: { name: 'Mine', isCustom: 1 } }, { exercise: BENCH }],
    }));
    const { Image } = require('expo-image');
    Image.prefetch.mockResolvedValue(downloaded);
    await require('@react-native-async-storage/async-storage').clear?.();
    await lib.prefetchPlanThumbs('p', 'dark');
    await lib.prefetchPlanThumbs('p', 'dark');
    return Image.prefetch;
  }

  test('on Wi-Fi it asks once a day, for this theme, each exercise once', async () => {
    const prefetch = await run();
    expect(prefetch).toHaveBeenCalledTimes(1);
    expect(prefetch).toHaveBeenCalledWith([lib.thumbUrl(BENCH, 'dark')], 'disk');
  });
  test('never on mobile data, and a failed run is tried again', async () => {
    expect(await run({ wifi: false })).not.toHaveBeenCalled();
    expect(await run({ downloaded: false })).toHaveBeenCalledTimes(2);
  });
});
