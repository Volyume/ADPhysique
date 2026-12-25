/**
 * USDA FoodData Central source.
 *
 * Step 5 (final) of the food lookup waterfall
 * (FOOD_DATA_STRATEGY_LOCKED.md). Only hit when OFF (steps 2 + 4)
 * misses. USDA covers North American items and CoFID's gaps.
 *
 * F-259 (owner decision 11 Dec 2026): the USDA key is NOT in the app. Every
 * call goes through our own `usda-proxy` edge function
 * (supabase/functions/usda-proxy), which holds the key as a server secret and
 * returns USDA's JSON; this file still normalises it. The proxy needs a
 * signed-in session; without one, or while the function is not deployed or
 * unreachable, a lookup returns empty so the waterfall still ends gracefully,
 * and the first failure of a session is logged once.
 */
import { normaliseUsdaFood } from '../normalisers/usdaToFood';
import { getSupabaseClient } from '../../supabase';
import { logWarn } from '../../errorLog';
import { FUNCTIONS_REGION } from '../../functionsRegion';

const USDA_TIMEOUT_MS = 3000;

let _warned = false;
function _warnOnce(e) {
  if (_warned) return;
  _warned = true;
  logWarn('usda.proxyUnavailable', e?.message ?? 'usda-proxy returned no data');
}

// One request to the proxy, bounded in time. Resolves to USDA's JSON, or null
// on no client, no session, an error status, a timeout or a throw.
async function _callProxy(body) {
  let timer;
  try {
    const sb = getSupabaseClient();
    if (!sb?.functions?.invoke) return null;
    const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve({ timedOut: true }), USDA_TIMEOUT_MS); });
    const result = await Promise.race([sb.functions.invoke('usda-proxy', { body, region: FUNCTIONS_REGION }), timeout]);
    if (result?.timedOut) { _warnOnce(new Error('usda-proxy timed out')); return null; }
    if (result?.error) { _warnOnce(result.error); return null; }
    return result?.data ?? null;
  } catch (e) {
    _warnOnce(e);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Free-text search on USDA. Returns up to `limit` rows.
 */
export async function searchUsda(query, limit = 25) {
  const q = (query || '').trim();
  if (q.length === 0) return [];
  const json = await _callProxy({ op: 'search', query: q, limit });
  const foods = Array.isArray(json?.foods) ? json.foods : [];
  return foods.map(normaliseUsdaFood).filter(Boolean).slice(0, limit);
}

/**
 * Look up a single USDA item by its fdcId (the id promoted rows carry
 * as `foods.source_id`). Used for the opportunistic re-fetch of a stale
 * promoted USDA row (audit §15 item 4) -- a direct id lookup instead of
 * a name/GTIN search, since we already know exactly which record to
 * re-check.
 */
export async function lookupUsdaById(fdcId) {
  if (!fdcId) return null;
  const json = await _callProxy({ op: 'byId', fdcId: String(fdcId) });
  return json ? normaliseUsdaFood(json) : null;
}

/**
 * The digits of a barcode with leading zeros dropped, so a UPC-A
 * ("012345678905"), its EAN-13 form ("0012345678905") and a GTIN-14 padding
 * compare equal. '' when there are no digits.
 */
export function normaliseGtin(code) {
  return String(code ?? '').replace(/\D/g, '').replace(/^0+/, '');
}

/**
 * Look up a USDA item by GTIN/UPC. USDA's Branded dataset carries
 * GTINs for many North American supermarket items, providing a
 * fallback for the OFF gap on US-only products.
 *
 * Food data-layer audit 2026-10-16, item 9: the endpoint is a full-text
 * SEARCH, so its first hit is not necessarily the scanned product (a code
 * that merely appears in another item's text matched, and that item's
 * figures were offered for the scanned food). A hit is accepted ONLY when its
 * `gtinUpc` is the scanned code (leading zeros ignored); otherwise null, and
 * the waterfall moves on.
 */
export async function lookupBarcodeUsda(ean) {
  if (!ean) return null;
  const wanted = normaliseGtin(ean);
  if (!wanted) return null;
  const json = await _callProxy({ op: 'barcode', ean: String(ean) });
  const foods = Array.isArray(json?.foods) ? json.foods : [];
  const match = foods.find((f) => f && normaliseGtin(f.gtinUpc) === wanted);
  return match ? normaliseUsdaFood(match) : null;
}
