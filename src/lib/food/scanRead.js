/**
 * Pure helpers for the barcode scanner: which camera read to trust, which lens to open, how far to zoom.
 */

// GS1 mod-10: from the right of the data digits the weights run 3, 1, 3, 1.
function gs1CheckDigitOk(digits) {
  let sum = 0;
  for (let i = digits.length - 2, weight = 3; i >= 0; i -= 1, weight = 4 - weight) {
    sum += Number(digits[i]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

// UPC-E is a squeezed UPC-A and its check digit belongs to the long form.
function expandUpcE(v) {
  const s = v[0];
  const d = v.slice(1, 7);
  const c = v[7];
  const last = d[5];
  let body;
  if (last <= '2') body = `${d.slice(0, 2)}${last}0000${d.slice(2, 5)}`;
  else if (last === '3') body = `${d.slice(0, 3)}00000${d.slice(3, 5)}`;
  else if (last === '4') body = `${d.slice(0, 4)}00000${d[4]}`;
  else body = `${d.slice(0, 5)}0000${last}`;
  return `${s}${body}${c}`;
}

const RETAIL_LENGTHS = { 'ean-13': [13], 'ean-8': [8], 'upc-a': [12, 13] };

/** False only for a read we can prove is wrong. Types without a check digit we can test are accepted. */
export function isTrustworthyRead(value, type) {
  const v = String(value ?? '');
  if (!v) return false;
  // iOS names UPC-E 'upce'; Android names it 'upc-e'.
  if (type === 'upc-e' || type === 'upce') {
    if (!/^\d+$/.test(v)) return false;
    // Shorter forms carry no check digit to test.
    if (v.length !== 8 || v[0] > '1') return true;
    return gs1CheckDigitOk(expandUpcE(v));
  }
  const lengths = RETAIL_LENGTHS[type];
  if (!lengths) return true;
  return /^\d+$/.test(v) && lengths.includes(v.length) && gs1CheckDigitOk(v);
}

/** The read to act on from one camera frame: a retail code beats a label code; a bad read is skipped. */
export function pickRead(codes) {
  const good = (codes ?? []).filter((c) => isTrustworthyRead(c?.value, c?.type));
  return good.find((c) => c.type !== 'code-128') ?? good[0] ?? null;
}

// A UPC-A with enough zeros has a squeezed UPC-E form; '' when it has none. The reverse of expandUpcE.
function compressUpcA(a) {
  if (a[0] > '1') return '';
  const m = a.slice(1, 6);
  const p = a.slice(6, 11);
  let body = '';
  if (m[2] <= '2' && m.slice(3) === '00' && p.slice(0, 2) === '00') body = `${m.slice(0, 2)}${p.slice(2)}${m[2]}`;
  else if (m.slice(3) === '00' && p.slice(0, 3) === '000') body = `${m.slice(0, 3)}${p.slice(3)}3`;
  else if (m[4] === '0' && p.slice(0, 4) === '0000') body = `${m.slice(0, 4)}${p[4]}4`;
  else if (p.slice(0, 4) === '0000' && p[4] >= '5') body = `${m}${p[4]}`;
  return body ? `${a[0]}${body}${a[11]}` : '';
}

/**
 * The one form a barcode is looked up and saved in, whichever phone or keyboard it came from: a 12-digit
 * UPC-A becomes its 13-digit form (what iOS reports), a UPC-E read is opened out to the same, and EAN-8 stays 8.
 */
export function canonicalBarcode(value, type) {
  const v = String(value ?? '').trim();
  if (type === 'code-128' || !/^\d+$/.test(v)) return v;
  if ((type === 'upc-e' || type === 'upce') && v.length === 8 && v[0] <= '1') return `0${expandUpcE(v)}`;
  if (v.length === 12) return `0${v}`;
  if (v.length === 14 && v[0] === '0') return v.slice(1);
  return v;
}

/** Every way a food already saved may have written this code. Stored data is matched, never rewritten. */
export function barcodeVariants(code) {
  const v = String(code ?? '').trim();
  if (!/^\d+$/.test(v)) return [v];
  const c = canonicalBarcode(v);
  const out = new Set([v, c]);
  if (c.length === 13) {
    out.add(`0${c}`);
    if (c[0] === '0') {
      const upcA = c.slice(1);
      out.add(upcA);
      const upcE = compressUpcA(upcA);
      if (upcE) out.add(upcE);
    }
  }
  return [...out];
}

/** The multi-lens camera only when it is a real gain over the default one and loses nothing. */
export function chooseScanDevice(multi, fallback) {
  const lenses = multi?.physicalDevices;
  if (!Array.isArray(lenses) || lenses.length < 2 || !lenses.includes('wide-angle-camera')) return fallback;
  if (fallback?.supportsFocus && !multi.supportsFocus) return fallback;
  if (fallback?.hasTorch && !multi.hasTorch) return fallback;
  return multi;
}

// Zoomed in a little, the phone is held further back, where it can focus. Kept under 2x so phones with a
// 2x telephoto (which focuses even further away) stay on the main lens.
export const SCAN_ZOOM_FACTOR = 1.8;

export function clampZoom(zoom, device) {
  return Math.min(Math.max(zoom, device.minZoom), device.maxZoom);
}

/** The starting zoom, or undefined when the phone does not report enough to set one safely. */
export function startZoom(device) {
  const { minZoom, neutralZoom, maxZoom } = device ?? {};
  if (![minZoom, neutralZoom, maxZoom].every((n) => Number.isFinite(n) && n > 0)) return undefined;
  return clampZoom(neutralZoom * SCAN_ZOOM_FACTOR, device);
}
