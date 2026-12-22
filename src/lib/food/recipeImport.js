/**
 * Recipe import from a web URL.
 *
 * Pulls a schema.org/Recipe object out of a page's JSON-LD and
 * normalises the four fields the recipe builder needs: name,
 * ingredient strings, servings and method steps. Best-effort: most
 * recipe sites publish ld+json, and the user reviews everything we
 * extract.
 *
 * No new dependency, no AI. Just fetch + JSON.parse + a regex to
 * pull the ld+json script blocks. The extractor is pure and never
 * throws, so a malformed page yields null rather than crashing the
 * builder.
 */
import { MAX_STEP_CHARS, stepsFromText } from './recipeMethod';

/**
 * Coerce recipeIngredient (string | string[] | other) to a clean
 * string[]. Non-string entries are dropped; blanks are trimmed out.
 */
function normaliseIngredients(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const s = item.trim();
    if (s) out.push(s);
  }
  return out;
}

const NAMED_ENTITIES = Object.freeze({
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '\u00b0',
  frac12: '\u00bd', frac14: '\u00bc', frac34: '\u00be', times: '\u00d7', hellip: '\u2026',
  ndash: '\u2013', mdash: ', ', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d',
  eacute: '\u00e9', egrave: '\u00e8',
});

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (whole, body) => {
    if (body[0] !== '#') return NAMED_ENTITIES[body.toLowerCase()] ?? whole;
    const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : Number(body.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

// Plain text from a fragment of HTML: a block end or a <br> starts a new line,
// every other tag goes, then entities are read.
function stripHtml(html) {
  const text = html
    .replace(/<br\s*\/?>|<\/(?:p|li|div|h[1-6])\s*>/gi, '\n')
    .replace(/<\/?[a-z][^<>]*>/gi, '');
  return decodeEntities(text).replace(/[^\S\n]+/g, ' ');
}

// A sentence over the step cap is broken at spaces, so no words are cut off.
function breakAtSpaces(text) {
  const out = [];
  let rest = text.trim();
  while (rest.length > MAX_STEP_CHARS) {
    const space = rest.lastIndexOf(' ', MAX_STEP_CHARS);
    const at = space > 0 ? space : MAX_STEP_CHARS;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

// A site that puts its whole method in one paragraph would lose most of it to
// the step length cap, so a long line is broken between sentences.
function breakLongLine(line) {
  if (line.length <= MAX_STEP_CHARS) return [line];
  const sentences = line.match(/[\s\S]*?(?:[.!?](?=\s|$)|$)/g) || [line];
  const out = [];
  let current = '';
  for (const sentence of sentences) {
    if (!sentence.trim()) continue;
    if (current && (current + sentence).trim().length > MAX_STEP_CHARS) {
      out.push(current.trim());
      current = '';
    }
    current += sentence;
  }
  if (current.trim()) out.push(current.trim());
  return out.flatMap(breakAtSpaces);
}

/**
 * Coerce recipeInstructions (a string, an array of strings, HowToStep objects
 * with `text`, HowToSection objects with `itemListElement`) to plain steps, and
 * how many steps past the step cap were left out.
 */
function normaliseInstructions(raw) {
  const lines = [];
  const walk = (node, depth) => {
    if (depth > 8 || node == null) return;
    if (typeof node === 'string') {
      for (const line of stripHtml(node).split('\n')) {
        if (line.trim()) lines.push(...breakLongLine(line.trim()));
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    if (typeof node !== 'object') return;
    const list = node.itemListElement;
    const hasList = Array.isArray(list) ? list.length > 0 : !!list && typeof list === 'object';
    if (hasList) walk(list, depth + 1);
    else walk(node.text ?? node.name, depth + 1);
  };
  walk(raw, 0);
  const steps = stepsFromText(lines.join('\n'));
  const found = lines.filter((line) => stepsFromText(line).length > 0).length;
  return { steps, leftOut: Math.max(0, found - steps.length) };
}

/**
 * Parse servings from recipeYield (string | number | array). Takes
 * the first integer found, e.g. '4 servings' -> 4, ['4 servings',
 * '4'] -> 4. Returns null when no integer is present.
 */
function parseServings(raw) {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (typeof candidate === 'number' && Number.isFinite(candidate)) {
    return Math.trunc(candidate);
  }
  if (typeof candidate === 'string') {
    const m = candidate.match(/\d+/);
    if (m) return parseInt(m[0], 10);
  }
  return null;
}

/**
 * Does this object's @type mark it as a Recipe? @type may be a
 * string or an array of strings.
 */
function isRecipe(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const t = obj['@type'];
  if (typeof t === 'string') return t === 'Recipe';
  if (Array.isArray(t)) return t.includes('Recipe');
  return false;
}

/**
 * Walk a parsed JSON-LD value (object, array, or @graph container)
 * and return the first Recipe object found, or null.
 */
function findRecipe(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipe(item);
      if (found) return found;
    }
    return null;
  }
  if (isRecipe(node)) return node;
  if (Array.isArray(node['@graph'])) {
    return findRecipe(node['@graph']);
  }
  return null;
}

/**
 * PURE. Extract a schema.org Recipe from a page's HTML.
 *
 * Finds every <script type="application/ld+json"> block, JSON.parses
 * each (tolerating per-block parse errors), and locates a Recipe
 * object (bare, in an array, or under @graph).
 *
 * @param {string} html
 * @returns {{ name: any, ingredients: string[], servings: number|null, steps: string[], stepsLeftOut?: number }|null}
 */
export function extractRecipeJsonLd(html) {
  if (typeof html !== 'string' || !html) return null;

  // Match each ld+json script block and capture its inner text. The
  // type attribute may carry other attributes around it and any
  // amount of whitespace, so we keep the matching loose.
  const re = /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  let match;
  while ((match = re.exec(html)) !== null) {
    const block = match[1];
    if (!block) continue;
    let parsed;
    try {
      parsed = JSON.parse(block.trim());
    } catch (_e) {
      // Malformed block: skip it, keep scanning the others.
      continue;
    }
    const recipe = findRecipe(parsed);
    if (recipe) {
      const { steps, leftOut } = normaliseInstructions(recipe.recipeInstructions);
      return {
        name: typeof recipe.name === 'string' ? recipe.name : null,
        ingredients: normaliseIngredients(recipe.recipeIngredient),
        servings: parseServings(recipe.recipeYield),
        steps,
        ...(leftOut ? { stepsLeftOut: leftOut } : null),
      };
    }
  }
  return null;
}

// AC-14: a recipe URL is user-supplied and unauthenticated, so the fetch
// must not be allowed to hang or balloon memory on a slow/huge/hostile
// response. RECIPE_FETCH_TIMEOUT_MS bounds the hang; RECIPE_MAX_BYTES
// bounds the size (checked against Content-Length up front, and again by
// truncating the body before the JSON-LD parse runs, in case the server
// doesn't declare a length).
const RECIPE_FETCH_TIMEOUT_MS = 8000;
const RECIPE_MAX_BYTES = 3 * 1024 * 1024; // 3MB: no legitimate recipe page needs more.

// Mirrors the AbortController timeout pattern in food/sources/usda.js.
function _fetchWithTimeout(url, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  return fetch(url, { method: 'GET', signal: ctrl.signal }).finally(() => clearTimeout(t));
}

// A recipe is only ever found in an HTML page. Reject responses that
// declare a clearly non-HTML type (image, video, pdf, octet-stream, ...)
// before spending effort reading/parsing the body. Missing header is
// tolerated (some servers omit it); the byte cap below still applies.
function isHtmlIshContentType(contentType) {
  if (!contentType) return true;
  const ct = contentType.toLowerCase();
  return ct.includes('html') || ct.includes('xml') || ct.includes('text/plain');
}

// Reject up front when the server declares a size over the cap, so we
// never start reading a body we already know is too big.
function isOversizeByContentLength(response) {
  const raw = response.headers?.get ? response.headers.get('content-length') : null;
  const len = raw != null ? parseInt(raw, 10) : NaN;
  return Number.isFinite(len) && len > RECIPE_MAX_BYTES;
}

/**
 * PURE. Only https URLs may be fetched (audit SC-8). The URL is
 * user-supplied, so without this the importer would happily follow
 * http:, file:, content:, javascript: or any other scheme fetch
 * understands. Scheme check only; the host stays the user's choice.
 *
 * @param {string} url
 * @returns {boolean}
 */
export function isAllowedRecipeUrl(url) {
  return typeof url === 'string' && /^https:\/\//i.test(url.trim());
}

/**
 * Fetch a page and extract its Recipe. Returns the parsed object or
 * null on any network or parse failure (the caller shows the same calm
 * "couldn't read a recipe" toast either way). https only, bounded by a
 * timeout and a size cap (AC-14): a non-ok response, a non-HTML content
 * type, a declared oversize body, a timed-out/aborted fetch, or any
 * other network/parse error all fold to the same calm null.
 *
 * @param {string} url
 * @returns {Promise<{ name: any, ingredients: string[], servings: number|null, steps: string[] }|null>}
 */
export async function importRecipeFromUrl(url) {
  if (!isAllowedRecipeUrl(url)) return null;
  try {
    const response = await _fetchWithTimeout(url.trim(), RECIPE_FETCH_TIMEOUT_MS);
    if (!response.ok) return null;
    if (isOversizeByContentLength(response)) return null;
    const contentType = response.headers?.get ? response.headers.get('content-type') : null;
    if (!isHtmlIshContentType(contentType)) return null;
    const html = await response.text();
    if (typeof html !== 'string') return null;
    const capped = html.length > RECIPE_MAX_BYTES ? html.slice(0, RECIPE_MAX_BYTES) : html;
    return extractRecipeJsonLd(capped);
  } catch (_e) {
    return null;
  }
}
