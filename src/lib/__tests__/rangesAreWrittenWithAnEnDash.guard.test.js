/**
 * rangesAreWrittenWithAnEnDash.guard (LOC-872, D7 from the LOC-881 render check).
 * A number range a person reads ("8–10 reps", "6–10", "4–6 weeks") is written
 * with the en dash, as the approved frames do. The logger row, the summary's
 * planned line, the plan-change note and the engine's plateau advice all built
 * "6-10" by hand with a hyphen. They now go through `formatRange`
 * (src/lib/displayFormat.js), or carry the en dash in their own words.
 *
 * Source scans (comments stripped first), over every place copy is written:
 *   - quoted strings and template literals, including a template that runs over
 *     several lines;
 *   - JSX text: the runs between ">" and the next "<" or "{", across lines (most
 *     of the app's copy is written this way);
 *   - JSX expression pairs joined by a hyphen (`{min}-{max}`).
 * Each is tested two ways: a template or JSX pair that joins two range-named values
 * with a hyphen (`${band.min}-${band.max}`), and text holding digits, a hyphen and
 * digits ("A range such as 6-10 ...", or a string that is only a range such as
 * "2-3 months"). Either fails on any file not on the allowlist.
 * The allowlists are the stored keys, telemetry bands and data files that never
 * reach a screen, each with the reason; a file that draws text is exempt only for
 * the exact literal listed (the whole literal, quotes included, never a substring,
 * so `${tMin}-${tMax} reps` cannot ride on `${tMin}-${tMax}`). Adding to either is
 * a decision, not a default.
 */
const fs = require('fs');
const path = require('path');
const { formatRange, DASH } = require('../displayFormat');

const SRC = path.join(__dirname, '..', '..');

// Whole files whose hyphenated numbers are stored, telemetry or data, never drawn.
const INTERNAL_FILES = {
  'lib/telemetry/schema.js': 'telemetry bucket enum values',
  'lib/food/cookYield.js': 'USDA food-record ids inside a source note',
  'lib/exerciseCorpus/instructionContract.js': 'authoring-time validation message, not shipped copy',
  'lib/capability/directory/conditions.js': 'source citation URL',
  'lib/structure/rulebook.js': 'EVIDENCE map: a citation note per rulebook value ("24-48 h" in a paper\'s finding), read by tests and docs, not drawn',
  'components/Icon.js': 'SVG path data ("m9 6 6 6-6 6"), not text',
};
// Files that DO draw text: only the exact literals below are exempt, so a range
// added to their copy later still fails. Each literal must still exist (below).
const INTERNAL_LITERALS = {
  'lib/progressScanCalibrationTelemetry.js': ['`${low}-${low + 5}`'], // telemetry band string, sent not drawn
  'lib/blockMetrics.js': ['`${tMin}-${tMax}`'], // in-memory Set key for a rep pair, only compared for equality
  'lib/challenges/display.js': ["'0-19'", "'20-39'", "'40-59'", "'60-74'", "'75-90'"], // telemetry points bands (the on-screen total is separate)
  'screens/ProOnboardingScreen.js': ["'2-3'", "'4-5'"], // stored training-frequency bucket in daysToFreqBucket
  'lib/food/ocrParser.js': ['`\\\\b${keyword}\\\\b([^0-9\\\\n\\\\r]{0,30})(\\\\d{1,4}(?:\\\\.\\\\d{1,2})?)\\\\s*(kcal|kj|g|mg)?`'], // a regular expression source, not text
  'components/ScreenHeader.js': ['"m15 6-6 6 6 6"'], // the back chevron's SVG path data (main, after LOC-872 was built), not text
  'components/CancelReasonSheet.js': ["'2-3 months'"], // dormant billing cancel survey: unregistered, never drawn; billing files are not edited for copy (CLAUDE.md billing rule)
};
// Exact match on the whole literal; never `includes`.
const isInternal = (rel, literal) => Boolean(INTERNAL_FILES[rel]) || (INTERNAL_LITERALS[rel] || []).includes(literal);

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__' || e.name === 'node_modules' || e.name === 'preview') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.name.endsWith('.js')) out.push(full);
  }
  return out;
}

const FILES = walk(SRC).map((f) => ({ rel: path.relative(SRC, f).split(path.sep).join('/'), text: stripComments(fs.readFileSync(f, 'utf8')) }));

// `${a.min}-${a.max}`, `${repMin}-${repMax}`, `${low}-${low + 5}`: two template values, a bare hyphen between.
const RANGE_NAMED = /\$\{[^{}]*(?:[Mm]in|[Ll]ow|[Ll]o|From|from)[^{}]*\}-\$\{[^{}]*(?:[Mm]ax|[Hh]igh|[Hh]i|To|to|\+ ?\d)[^{}]*\}/;
// The same pair written as JSX expression containers: <Text>{min}-{max}</Text>.
const RANGE_NAMED_JSX = /\{[^{}]*(?:[Mm]in|[Ll]ow|[Ll]o|From|from)[^{}]*\}-\{[^{}]*(?:[Mm]ax|[Hh]igh|[Hh]i|To|to|\+ ?\d)[^{}]*\}/g;
// Every quoted string (one line) and template literal (it may run over several lines), left to right so
// a quote inside another literal is not read as a new one.
const LITERAL = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;
// JSX text: from a ">" (not "=>" or "->") to the next "<" or "{", across lines.
const JSX_TEXT = /(?<![=-])>([^<>{}]*)(?=[<{])/g;
// digits, a hyphen, digits, with nothing word-like or hyphen-like on either side
// ("6-10", "2-3 months", "8-12" alone in a string), but not a date ("2026-11",
// "2026-11-05"), an id ("abc-12-34") or a version.
const RANGE_IN_TEXT = /(?<![0-9A-Za-z._/-])(?!(?:19|20)\d\d-\d\d(?!\d))[0-9]+(?:\.[0-9]+)?-[0-9]+(?:\.[0-9]+)?(?![0-9A-Za-z_/-])/;

const literals = (text) => [...text.matchAll(LITERAL)].map((m) => m[0]);
const jsxRuns = (text) => [...text.matchAll(JSX_TEXT)].map((m) => m[1]);
// Literals joining range-named values with a hyphen, and JSX `{min}-{max}` pairs: the whole match is reported.
const namedHits = (text) => [...literals(text).filter((l) => RANGE_NAMED.test(l)), ...(text.match(RANGE_NAMED_JSX) || [])];
// Literals and JSX text runs holding a digit range.
const rangeHits = (text) => [...literals(text), ...jsxRuns(text)].filter((t) => RANGE_IN_TEXT.test(t));

describe('formatRange: the one writer of a number range', () => {
  test('en dash between the ends, collapsed when they are equal', () => {
    expect(DASH).toBe('–');
    // LOC-1085 (M8): U+2060 either side of the dash keeps the range from breaking at it; it draws nothing.
    expect(formatRange(6, 10)).toBe('6\u2060–\u206010');
    expect(formatRange(8, 8)).toBe('8');
    expect(formatRange('2.2', '3.0')).toBe('2.2\u2060–\u20603.0');
  });
});

describe('no hyphenated numeric range reaches the screen', () => {
  test('no template or JSX pair joins range-named values with a hyphen', () => {
    const hits = [];
    for (const { rel, text } of FILES) {
      for (const h of namedHits(text)) if (!isInternal(rel, h)) hits.push(`${rel}: ${h.slice(0, 90)}`);
    }
    expect(hits).toEqual([]);
  });

  test('no string, template or JSX text writes a digit range with a hyphen', () => {
    const hits = [];
    for (const { rel, text } of FILES) {
      for (const h of rangeHits(text)) if (!isInternal(rel, h)) hits.push(`${rel}: ${h.trim().slice(0, 90)}`);
    }
    expect(hits).toEqual([]);
  });

  test('the scans themselves catch the old shapes, including a range that starts the string', () => {
    expect(namedHits('x = `${band.min}-${band.max}`;')).toHaveLength(1);
    expect(namedHits('x = `Rep target changes to ${d.repMin}-${d.repMax}.`;')).toHaveLength(1);
    expect(namedHits('x = `${tMin}-${tMax} reps`;')).toHaveLength(1);
    expect(namedHits('const a = () => <Text>{band.min}-{band.max} reps</Text>;')).toHaveLength(1);
    expect(namedHits('x = `${y}-${m}-${day}`;')).toHaveLength(0);
    expect(rangeHits("x = 'A range such as 6-10 is the plan.';")).toHaveLength(1);
    expect(rangeHits("x = 'for 4-6 weeks is a solid reset.';")).toHaveLength(1);
    expect(rangeHits("x = '2-3 months';")).toHaveLength(1);
    expect(rangeHits("reps: '8-12',")).toHaveLength(1);
    expect(rangeHits('label: `${n} sets of 8-12`')).toHaveLength(1);
    expect(rangeHits("x = '6–10';")).toHaveLength(0);
    expect(rangeHits("x = '2026-11';")).toHaveLength(0);
    expect(rangeHits("x = '2026-11-05';")).toHaveLength(0);
    expect(rangeHits("x = 'abc-12-34';")).toHaveLength(0);
  });

  test('JSX text and multi-line templates are read too', () => {
    expect(rangeHits('const a = () => <Text>Do 8-12 reps</Text>;')).toHaveLength(1);
    expect(rangeHits('const a = () => (\n  <Text style={s.t}>\n    Keep the first set\n    at 6-10 and stop.\n  </Text>\n);')).toHaveLength(1);
    expect(rangeHits('const a = () => <Text>2026-11-05</Text>;')).toHaveLength(0);
    expect(rangeHits('const a = () => <Text>6–10</Text>;')).toHaveLength(0);
    expect(rangeHits('const t = `Aim for\n  8-12 reps\n  each set`;')).toHaveLength(1);
    expect(rangeHits('const t = `Aim for\n  8–12 reps`;')).toHaveLength(0);
    // an arrow or a comparison in code is not the start of JSX text
    expect(rangeHits('const f = (a) => a-1; const g = (b) => b>=2-3 ? 1 : 2;')).toHaveLength(0);
  });

  test('an allowlisted literal is matched exactly, never by containment', () => {
    expect(isInternal('lib/blockMetrics.js', '`${tMin}-${tMax}`')).toBe(true);
    expect(isInternal('lib/blockMetrics.js', '`${tMin}-${tMax} reps`')).toBe(false);
    expect(isInternal('screens/ProOnboardingScreen.js', "'2-3 sessions'")).toBe(false);
    expect(isInternal('screens/HomeScreen.js', "'2-3'")).toBe(false);
  });

  test('every allowlist entry still exists (a stale entry hides a new leak)', () => {
    const text = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
    for (const rel of Object.keys(INTERNAL_FILES)) expect(fs.existsSync(path.join(SRC, rel))).toBe(true);
    for (const [rel, matches] of Object.entries(INTERNAL_LITERALS)) {
      for (const m of matches) expect(`${rel}: ${text(rel).includes(m)}`).toBe(`${rel}: true`);
    }
  });
});
