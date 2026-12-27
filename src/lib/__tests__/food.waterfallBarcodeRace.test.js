/**
 * resolveBarcode asks both online sources at once, prefers Open Food Facts, and tells a product that is
 * not there apart from a lookup that never got an answer.
 */
jest.mock('../database', () => ({
  db: jest.fn(async () => ({ getFirstAsync: jest.fn(async () => null), runAsync: jest.fn() })),
  uid: () => 'id1',
}));
jest.mock('../food/sources/localCache', () => ({ findLocalByBarcode: jest.fn(async () => null), searchLocalByName: jest.fn() }));
jest.mock('../food/sources/liveOff', () => ({ lookupBarcodeOff: jest.fn(), searchOff: jest.fn(), waitOrAbort: jest.fn() }));
jest.mock('../food/sources/usda', () => ({ lookupBarcodeUsda: jest.fn(), searchUsda: jest.fn(), lookupUsdaById: jest.fn() }));
jest.mock('../engineTelemetry', () => ({ track: jest.fn() }));
jest.mock('../errorLog', () => ({ logWarn: jest.fn() }));

import { resolveBarcode } from '../food/waterfall';
import { lookupBarcodeOff } from '../food/sources/liveOff';
import { lookupBarcodeUsda } from '../food/sources/usda';

const row = (source) => ({ food_ref: `${source}:1`, source, name: source, kcal_100g: 1 });
const after = (ms, value) => new Promise((res) => { setTimeout(() => res(value), ms); });

async function settledWithin(promise, ms) {
  let out = { done: false };
  promise.then((value) => { out = { done: true, value }; }, (error) => { out = { done: true, error }; });
  await jest.advanceTimersByTimeAsync(ms);
  return out;
}

beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); });
afterEach(() => { jest.useRealTimers(); });

test('a miss waits for the slower source, not the sum of both', async () => {
  lookupBarcodeOff.mockImplementation(() => after(1200, null));
  lookupBarcodeUsda.mockImplementation(() => after(3000, null));
  const out = await settledWithin(resolveBarcode('5000112637922'), 3010);
  expect(out).toEqual({ done: true, value: null });
});

test('an Open Food Facts answer is used without waiting for USDA', async () => {
  lookupBarcodeOff.mockImplementation(() => after(300, row('off_live')));
  lookupBarcodeUsda.mockImplementation(() => after(3000, row('usda')));
  const out = await settledWithin(resolveBarcode('5000112637922'), 310);
  expect(out.value.name).toBe('off_live');
});

test('Open Food Facts is preferred even when USDA answers first', async () => {
  lookupBarcodeOff.mockImplementation(() => after(900, row('off_live')));
  lookupBarcodeUsda.mockImplementation(() => after(100, row('usda')));
  const out = await settledWithin(resolveBarcode('5000112637922'), 910);
  expect(out.value.name).toBe('off_live');
});

test('when Open Food Facts cannot be reached, USDA still answers', async () => {
  lookupBarcodeOff.mockImplementation(async (_ean, { onFailure }) => { onFailure(); return null; });
  lookupBarcodeUsda.mockImplementation(async () => row('usda'));
  await expect(resolveBarcode('5000112637922')).resolves.toMatchObject({ name: 'usda' });
});

test('no answer from Open Food Facts and nothing from USDA is a failed lookup, not a missing product', async () => {
  lookupBarcodeOff.mockImplementation(async (_ean, { onFailure }) => { onFailure(); return null; });
  lookupBarcodeUsda.mockImplementation(async () => null);
  await expect(resolveBarcode('5000112637922')).rejects.toThrow('barcode_lookup_unreachable');
});

test('USDA is asked for the 12-digit UPC-A, Open Food Facts for the code as read', async () => {
  lookupBarcodeOff.mockImplementation(async () => null);
  lookupBarcodeUsda.mockImplementation(async () => null);
  await resolveBarcode('0036000291452');
  expect(lookupBarcodeUsda).toHaveBeenCalledWith('036000291452');
  expect(lookupBarcodeOff).toHaveBeenCalledWith('0036000291452', expect.anything());
});
