/**
 * A refused, timed-out or failed food search must never read as "nothing
 * matched" (2026-12-24: Open Food Facts refused 5 of 12 ordinary searches with
 * a 503). Pins the source (retry, cancel, reason), the waterfall (local rows
 * kept, failure reported, nothing cached or counted as a miss) and the words.
 */
let mockDb;
jest.mock('../../database', () => ({ db: jest.fn(async () => mockDb), uid: jest.fn(() => 'new-id') }));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn() }));
jest.mock('../../errorLog', () => ({ logWarn: jest.fn(), logError: jest.fn(), logInfo: jest.fn() }));
jest.mock('../sources/localCache', () => ({ searchLocalByName: jest.fn(), findLocalByBarcode: jest.fn() }));
jest.mock('../sources/usda', () => ({ searchUsda: jest.fn(), lookupBarcodeUsda: jest.fn() }));

const { searchLocalByName } = require('../sources/localCache');
const { searchUsda } = require('../sources/usda');
const { track } = require('../../engineTelemetry');
const { searchOff } = require('../sources/liveOff');
const { searchFoods, clearLiveSearchCache } = require('../waterfall');
const { searchNotice } = require('../searchOutcome');

const product = {
  code: '5000000000001', product_name: 'Oat drink',
  nutriments: { 'energy-kcal_100g': 45, proteins_100g: 1, carbohydrates_100g: 7, fat_100g: 1.5 },
};
const ok = (products) => ({ ok: true, status: 200, json: async () => ({ products }) });
const status = (code) => ({ ok: false, status: code });
const LOCAL = { food_ref: 'global:1', name: 'Oat biscuit', rank: 0 };

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  clearLiveSearchCache();
  mockDb = { getFirstAsync: jest.fn(async () => null), runAsync: jest.fn(async () => {}) };
  searchLocalByName.mockResolvedValue([]);
  searchUsda.mockResolvedValue([]);
  global.fetch = jest.fn();
});
afterEach(() => { jest.useRealTimers(); global.fetch = undefined; });

async function settle(promise, ms = 10000) {
  await jest.advanceTimersByTimeAsync(ms);
  return promise;
}

describe('searchOff', () => {
  test('a refusal is asked once more, and the second answer is used', async () => {
    fetch.mockResolvedValueOnce(status(503)).mockResolvedValueOnce(ok([product]));
    const onFailure = jest.fn();
    const rows = await settle(searchOff('oat', 10, { retry: true, onFailure }));
    expect(rows.map((r) => r.name)).toEqual(['Oat drink']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(onFailure).not.toHaveBeenCalled();
  });

  test.each([
    ['refused', () => Promise.resolve(status(503)), 2],
    ['rate_limited', () => Promise.resolve(status(429)), 2],
    ['refused', () => Promise.resolve(status(401)), 1],
    ['network', () => Promise.reject(new TypeError('Network request failed')), 2],
    ['bad_answer', () => Promise.resolve({ ok: true, status: 200, json: async () => ({}) }), 1],
  ])('%s is reported after at most one retry', async (reason, reply, calls) => {
    fetch.mockImplementation(reply);
    const onFailure = jest.fn();
    expect(await settle(searchOff('oat', 10, { retry: true, onFailure }))).toEqual([]);
    expect(onFailure.mock.calls).toEqual([[reason]]);
    expect(fetch).toHaveBeenCalledTimes(calls);
  });

  test('a silent server is a timeout', async () => {
    fetch.mockImplementation((_u, { signal }) => new Promise((_res, rej) => {
      signal.addEventListener('abort', () => rej(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
    }));
    const onFailure = jest.fn();
    await settle(searchOff('oat', 10, { onFailure }));
    expect(onFailure).toHaveBeenCalledWith('timeout');
    expect(fetch).toHaveBeenCalledTimes(1); // no retry unless asked for
  });

  test('an answered search with nothing in it is not a failure', async () => {
    fetch.mockResolvedValue(ok([]));
    const onFailure = jest.fn();
    expect(await settle(searchOff('zzz', 10, { retry: true, onFailure }))).toEqual([]);
    expect(onFailure).not.toHaveBeenCalled();
  });

  test('a cancelled search is not retried and is not a failure', async () => {
    const ctrl = new AbortController();
    fetch.mockResolvedValue(status(503));
    const onFailure = jest.fn();
    const p = searchOff('oat', 10, { signal: ctrl.signal, retry: true, onFailure });
    await jest.advanceTimersByTimeAsync(100);
    ctrl.abort();
    expect(await settle(p)).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(onFailure).not.toHaveBeenCalled();
  });
});

describe('searchFoods', () => {
  test('a failed online search keeps the phone\'s own matches, gives them at once and says it failed', async () => {
    searchLocalByName.mockResolvedValue([LOCAL]);
    fetch.mockResolvedValue(status(503));
    const onLocal = jest.fn();
    const onOnlineFailure = jest.fn();
    const p = searchFoods('u1', 'oat', { typed: true, onLocal, onOnlineFailure });
    await jest.advanceTimersByTimeAsync(0);
    expect(onLocal).toHaveBeenCalledWith([LOCAL]);
    expect(fetch).not.toHaveBeenCalled(); // still inside the pause after typing
    expect(await settle(p)).toEqual([LOCAL]);
    expect(onOnlineFailure).toHaveBeenCalledWith('refused');
  });

  test('a failure with no rows is not recorded as a miss, and is not cached', async () => {
    fetch.mockResolvedValueOnce(status(401)).mockResolvedValueOnce(ok([product]));
    const onOnlineFailure = jest.fn();
    expect(await settle(searchFoods('u1', 'oat', { typed: true, onOnlineFailure }))).toEqual([]);
    expect(onOnlineFailure).toHaveBeenCalledTimes(1);
    expect(track).not.toHaveBeenCalledWith('u1', 'food_search_attempt', expect.objectContaining({ source_hit: 'miss' }));
    const again = await settle(searchFoods('u1', 'oat', { typed: true, onOnlineFailure }));
    expect(again.map((r) => r.name)).toEqual(['Oat drink']);
    expect(onOnlineFailure).toHaveBeenCalledTimes(1);
  });

  test('an answered search is remembered for ten minutes, a genuine miss included', async () => {
    fetch.mockResolvedValue(ok([]));
    await settle(searchFoods('u1', 'zzz', { typed: true }));
    await settle(searchFoods('u1', 'ZZZ ', { typed: true }));
    expect(fetch).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(11 * 60 * 1000);
    await settle(searchFoods('u1', 'zzz', { typed: true }));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('a query replaced during the pause sends nothing', async () => {
    const ctrl = new AbortController();
    const p = searchFoods('u1', 'oa', { signal: ctrl.signal, typed: true });
    await jest.advanceTimersByTimeAsync(100);
    ctrl.abort();
    expect(await settle(p)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
    expect(searchUsda).not.toHaveBeenCalled();
  });
});

describe('searchNotice', () => {
  test('nothing to say when the search looked everywhere', () => {
    expect(searchNotice({})).toBeNull();
    expect(searchNotice({ hasRows: true })).toBeNull();
  });
  test('a failure says so with and without rows, and never says nothing matched online', () => {
    for (const hasRows of [true, false]) {
      expect(searchNotice({ failure: 'online', hasRows }).title).toBe('Online results could not be loaded');
      expect(searchNotice({ failure: 'online', offline: true, hasRows }).text).toMatch(/^You are offline/);
    }
    expect(searchNotice({ failure: 'error' }).title).toBe('The search did not finish');
  });
});

test('the screen draws the notice in both places, with a Try again that searches again', () => {
  const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../../screens/FoodSearchScreen.js'), 'utf8');
  expect(src).toContain('ListHeaderComponent={aroundHeader ?? renderSearchNotice()}');
  expect(src.match(/onAction=\{retrySearch\}/g)).toHaveLength(2);
  expect(src).toContain('[query, userId, searchAttempt]');
  expect(src).toContain('if (!failure) trackNow(');
});
