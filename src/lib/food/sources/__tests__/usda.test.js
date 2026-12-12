/**
 * F-259 (owner decision 11 Dec 2026): "the US food-database key moves behind
 * our own server call so it is not inside the app".
 *
 * Replaces the AC-12 static-dot-access pins: the key must not be read by the
 * app at all. A build-time EXPO_PUBLIC_ value is compiled into the bundle
 * where anyone can read it, which is the defect. This suite pins, at source
 * level and behaviourally, that:
 *   - nothing in the app, the build workflows or the example env reads or
 *     injects a USDA key;
 *   - every lookup goes through the signed-in `usda-proxy` function;
 *   - the function holds the key as a secret, checks the caller, allows only
 *     three operations and never puts the key in a URL.
 */
import fs from 'fs';
import path from 'path';

const mockInvoke = jest.fn();
const mockClient = { current: { functions: { invoke: (...a) => mockInvoke(...a) } } };
jest.mock('../../../supabase', () => ({ getSupabaseClient: () => mockClient.current }));
jest.mock('../../../errorLog', () => ({ logWarn: jest.fn(), logError: jest.fn(), logInfo: jest.fn() }));

const { searchUsda, lookupUsdaById, lookupBarcodeUsda } = require('../usda');

const root = path.join(__dirname, '..', '..', '..', '..', '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

describe('the key is not in the app', () => {
  test('the source reads no env key and never calls USDA itself', () => {
    const src = read('src', 'lib', 'food', 'sources', 'usda.js');
    expect(src).not.toMatch(/process\.env/);
    expect(src).not.toMatch(/X-Api-Key/);
    expect(src).not.toMatch(/api\.nal\.usda\.gov/);
    expect(src).not.toMatch(/\bfetch\(/);
  });

  test('no EXPO_PUBLIC USDA key is injected by a workflow or documented as an app setting', () => {
    for (const f of [
      ['.github', 'workflows', 'build-ios.yml'],
      ['.github', 'workflows', 'build-android.yml'],
      ['.env.example'],
    ]) {
      const text = read(...f);
      const live = text.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
      expect(live).not.toMatch(/USDA/);
    }
  });

  test('no source file in src/ reads EXPO_PUBLIC_USDA', () => {
    const hits = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== '__tests__' && e.name !== 'node_modules') walk(full); }
        else if (/\.js$/.test(e.name) && /EXPO_PUBLIC_USDA/.test(fs.readFileSync(full, 'utf8'))) hits.push(full);
      }
    };
    walk(path.join(root, 'src'));
    expect(hits).toEqual([]);
  });
});

describe('every lookup goes through usda-proxy', () => {
  beforeEach(() => { mockInvoke.mockReset(); mockClient.current = { functions: { invoke: (...a) => mockInvoke(...a) } }; });

  test('search, by id and barcode send the three allowed operations', async () => {
    mockInvoke.mockResolvedValue({ data: { foods: [] }, error: null });
    await searchUsda('chicken breast', 7);
    await lookupUsdaById(99);
    await lookupBarcodeUsda('012345678905');
    expect(mockInvoke.mock.calls.map((c) => [c[0], c[1].body.op])).toEqual([
      ['usda-proxy', 'search'], ['usda-proxy', 'byId'], ['usda-proxy', 'barcode'],
    ]);
    expect(mockInvoke.mock.calls[1][1].body.fdcId).toBe('99');
  });

  test('no client (signed out, offline boot): empty result, no throw, no call', async () => {
    mockClient.current = null;
    await expect(searchUsda('chicken')).resolves.toEqual([]);
    await expect(lookupUsdaById('1')).resolves.toBeNull();
    await expect(lookupBarcodeUsda('012345678905')).resolves.toBeNull();
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  test('a function that never answers gives an empty result within the time bound', async () => {
    jest.useFakeTimers();
    mockInvoke.mockReturnValue(new Promise(() => {}));
    const p = searchUsda('chicken');
    await jest.advanceTimersByTimeAsync(3100);
    await expect(p).resolves.toEqual([]);
    jest.useRealTimers();
  });
});

describe('the usda-proxy function', () => {
  const fn = read('supabase', 'functions', 'usda-proxy', 'index.ts');

  test('holds the key as a secret and sends it as a header, never in the URL', () => {
    expect(fn).toMatch(/Deno\.env\.get\('USDA_API_KEY'\)/);
    expect(fn).toMatch(/'X-Api-Key': usdaKey/);
    expect(fn).not.toMatch(/api_key=|\$\{usdaKey\}/);
  });

  test('requires a signed-in caller', () => {
    expect(fn).toMatch(/auth\.getUser\(\)/);
    expect(fn).toMatch(/Missing Authorization header[\s\S]{0,40}401/);
    expect(fn).toMatch(/Not authenticated[\s\S]{0,40}401/);
  });

  test('allows only search, byId and barcode, with encoded and validated inputs', () => {
    const ops = [...fn.matchAll(/op === '([A-Za-z]+)'/g)].map((m) => m[1]);
    expect(ops).toEqual(['search', 'byId', 'barcode']);
    expect(fn).toMatch(/encodeURIComponent\(q\)/);
    expect(fn).toMatch(/\^\\d\{1,12\}\$/);
    expect(fn).toMatch(/\^\\d\{6,14\}\$/);
  });

  test('sends nothing about the person to USDA', () => {
    const upstream = fn.slice(fn.indexOf('const upstream'));
    expect(upstream).not.toMatch(/user\.|userId|email/);
  });
});
