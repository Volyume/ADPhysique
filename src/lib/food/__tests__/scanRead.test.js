import {
  isTrustworthyRead, pickRead, chooseScanDevice, startZoom, canonicalBarcode, barcodeVariants,
} from '../scanRead';

describe('isTrustworthyRead', () => {
  test.each([
    ['5000112637922', 'ean-13'], ['96385074', 'ean-8'], ['036000291452', 'upc-a'], ['0036000291452', 'ean-13'],
    ['04252614', 'upc-e'], ['04252614', 'upce'], ['425261', 'upc-e'], ['ABC-123', 'code-128'], ['1234', 'unknown'],
  ])('accepts %s as %s', (value, type) => {
    expect(isTrustworthyRead(value, type)).toBe(true);
  });

  test.each([
    ['5000112637923', 'ean-13'], ['96385075', 'ean-8'], ['036000291453', 'upc-a'], ['04252615', 'upce'],
    ['500011263792', 'ean-13'], ['50001126379A2', 'ean-13'], ['', 'ean-13'],
  ])('rejects %s as %s', (value, type) => {
    expect(isTrustworthyRead(value, type)).toBe(false);
  });
});

test('pickRead skips a bad read and prefers the retail code over a label code', () => {
  const ean = { value: '5000112637922', type: 'ean-13' };
  const lot = { value: 'LOT42', type: 'code-128' };
  expect(pickRead([{ value: '5000112637923', type: 'ean-13' }, lot, ean])).toBe(ean);
  expect(pickRead([lot])).toBe(lot);
  expect(pickRead([{ value: '5000112637923', type: 'ean-13' }])).toBeNull();
  expect(pickRead([])).toBeNull();
});

test('chooseScanDevice takes the multi-lens camera only when it loses nothing', () => {
  const single = { id: 's', supportsFocus: true, hasTorch: true };
  const multi = { id: 'm', supportsFocus: true, hasTorch: true, physicalDevices: ['ultra-wide-angle-camera', 'wide-angle-camera'] };
  expect(chooseScanDevice(multi, single)).toBe(multi);
  expect(chooseScanDevice({ ...multi, hasTorch: false }, single)).toBe(single);
  expect(chooseScanDevice({ ...multi, supportsFocus: false }, single)).toBe(single);
  expect(chooseScanDevice({ ...multi, physicalDevices: ['wide-angle-camera'] }, single)).toBe(single);
  expect(chooseScanDevice(undefined, undefined)).toBeUndefined();
});

test('startZoom is 1.8 times neutral, clamped, and absent when unknown', () => {
  expect(startZoom({ minZoom: 1, neutralZoom: 2, maxZoom: 16 })).toBeCloseTo(3.6);
  expect(startZoom({ minZoom: 1, neutralZoom: 1, maxZoom: 1.5 })).toBe(1.5);
  expect(startZoom({ id: 'back' })).toBeUndefined();
});

test.each([
  ['036000291452', 'upc-a', '0036000291452'], ['0036000291452', 'ean-13', '0036000291452'],
  ['036000291452', 'manual', '0036000291452'], ['00036000291452', 'manual', '0036000291452'],
  ['96385074', 'ean-8', '96385074'], ['04252614', 'upc-e', '0042100005264'], ['04252614', 'upce', '0042100005264'],
  ['5000112637922', 'ean-13', '5000112637922'], ['LOT-42', 'code-128', 'LOT-42'],
])('canonicalBarcode(%s, %s) is %s', (value, type, expected) => {
  expect(canonicalBarcode(value, type)).toBe(expected);
});

test('barcodeVariants covers how a code may already be saved, including its UPC-E form', () => {
  expect(barcodeVariants('0042100005264')).toEqual(expect.arrayContaining(['042100005264', '00042100005264', '04252614']));
  expect(barcodeVariants('96385074')).toEqual(['96385074']);
  // Every UPC-E shape survives the round trip.
  ['01234531', '01234543', '01234558', '01278907'].forEach((e) => {
    expect(barcodeVariants(canonicalBarcode(e, 'upc-e'))).toContain(e);
  });
});
