// Edge Function: usda-proxy
//
// LOC-877 F-259 (owner decision 11 Dec 2026: "the US food-database key moves
// behind our own server call so it is not inside the app").
//
// The USDA FoodData Central key used to ship inside the app bundle
// (EXPO_PUBLIC_USDA_API_KEY), where anyone could read it. It now lives only
// here, as a function secret. The app sends a small request; this function
// adds the key, calls USDA and returns USDA's JSON unchanged, and the app
// still does its own normalising (src/lib/food/sources/usda.js).
//
// What leaves EU-Dublin: only the search words, food id or barcode the person
// typed or scanned, never an id, name, email or any health data. The caller
// must be signed in (JWT verified below), which also stops the key being used
// as an open relay.
//
// DEPLOY (founder action, not run by the app or by CI):
//   supabase secrets set USDA_API_KEY=<a NEW key; the key that shipped in
//   earlier app builds must be treated as exposed and replaced>
//   supabase functions deploy usda-proxy
// Until it is deployed the app's USDA lookups return nothing (the rest of the
// food waterfall is unaffected).
//
// Request  (POST JSON): { op: 'search',  query: string, limit?: number }
//                       { op: 'byId',    fdcId: string }
//                       { op: 'barcode', ean: string }
// Response: USDA's JSON body, status 200; { error } with 4xx/5xx otherwise.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const USDA_BASE = 'https://api.nal.usda.gov/fdc/v1'
const USDA_TIMEOUT_MS = 4000
const MAX_QUERY_CHARS = 120
const MAX_LIMIT = 50
const BARCODE_PAGE = 5

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// The URL for one allowed operation, or null when the request is not one.
// Nothing from the request is ever spliced in unencoded.
export function buildUsdaUrl(body: Record<string, unknown>): string | null {
  const op = body?.op
  if (op === 'search') {
    const q = typeof body.query === 'string' ? body.query.trim().slice(0, MAX_QUERY_CHARS) : ''
    if (!q) return null
    const n = Number(body.limit)
    const limit = Number.isFinite(n) ? Math.min(Math.max(Math.floor(n), 1), MAX_LIMIT) : 25
    return `${USDA_BASE}/foods/search?query=${encodeURIComponent(q)}&pageSize=${limit}&dataType=Foundation,SR%20Legacy,Branded`
  }
  if (op === 'byId') {
    const id = typeof body.fdcId === 'string' || typeof body.fdcId === 'number' ? String(body.fdcId) : ''
    if (!/^\d{1,12}$/.test(id)) return null
    return `${USDA_BASE}/food/${id}`
  }
  if (op === 'barcode') {
    const ean = typeof body.ean === 'string' || typeof body.ean === 'number' ? String(body.ean) : ''
    if (!/^\d{6,14}$/.test(ean)) return null
    return `${USDA_BASE}/foods/search?query=${encodeURIComponent(ean)}&pageSize=${BARCODE_PAGE}&dataType=Branded`
  }
  return null
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const usdaKey = Deno.env.get('USDA_API_KEY')
    if (!supabaseUrl || !anonKey) return jsonResponse({ error: 'Server misconfigured' }, 500)
    if (!usdaKey) return jsonResponse({ error: 'Food lookup is not configured' }, 503)

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return jsonResponse({ error: 'Missing Authorization header' }, 401)
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: { user }, error: userErr } = await userClient.auth.getUser()
    if (userErr || !user) return jsonResponse({ error: 'Not authenticated' }, 401)

    const body = await req.json().catch(() => ({}))
    const url = buildUsdaUrl(body)
    if (!url) return jsonResponse({ error: 'Bad request' }, 400)

    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), USDA_TIMEOUT_MS)
    try {
      // The key goes in a header, not the URL, so it is not captured in logs.
      const upstream = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-Api-Key': usdaKey },
        signal: ctrl.signal,
      })
      if (!upstream.ok) return jsonResponse({ error: 'Food database unavailable' }, 502)
      return jsonResponse(await upstream.json(), 200)
    } finally {
      clearTimeout(timer)
    }
  } catch (_) {
    return jsonResponse({ error: 'Food lookup failed' }, 502)
  }
})
