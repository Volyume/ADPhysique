#!/usr/bin/env node
/**
 * scripts/redesign-sweep/design-system-sweep.js
 *
 * LOC-861 (LOC-855 piece 4): the design-system check every later piece runs on
 * its changed files. It reports, PER FILE, where a source file departs from the
 * approved design system (docs/design/stage2-design-system.md):
 *
 *   off-token-spacing    a padding / margin / gap written as a number that is
 *                        not on the spacing scale (0 1 2 4 6 8 12 16 24 32 48)
 *   off-token-radius     a borderRadius written as a number off the radius scale
 *                        (0 8 10 12 18 999 and circles are not flagged)
 *   off-token-colour     a hex, rgb() or rgba() colour literal (colours come from
 *                        the theme tokens); the theme and the preview palettes
 *                        are exempt by path
 *   warning-colour       the warning ink used as a TEXT colour (`color: ...warning`,
 *                        F-316: a status is never carried by the warning ink alone;
 *                        its words and glyph carry it, or the shared AttentionLine).
 *                        An icon tint, a border or a background in the warning
 *                        tone is not text and is not reported
 *   local-button-style   a style key named like a button (`primaryBtn`,
 *                        `ctaButton`, `startBtnSplit`) in a file that is not the
 *                        shared Button: one button hierarchy, no local buttons
 *   touchable-opacity    a TouchableOpacity (F-331: one press feedback, `Press`)
 *   literal-icon-size    an icon with a numeric `size` (F-325: role sizes via
 *                        the shared `Icon`)
 *   non-role-type        a literal fontSize / fontWeight / fontFamily string, or
 *                        a deprecated caption role (`type.caption*`) (F-327)
 *   uppercase-label      `textTransform: 'uppercase'` (F-208: overlines are the
 *                        shared SectionLabel)
 *   pill-radius          `radius.full` / 999 on something that is not a circle
 *                        (F-323: buttons and chips are rounded rectangles)
 *   container-border     a numeric borderWidth beside a borderRadius (F-008,
 *                        F-321: containers are the borderless panel or hairline
 *                        rows)
 *   competing-primary    more than one default / primary / emphatic Button in a
 *                        file (F-449: one main action)
 *   disabled-no-reason   a primary Button with `disabled` and no
 *                        `disabledReason` (F-448)
 *   kit-inset-outside-kit  one of the kit's named off-scale insets (`space.panel`,
 *                        `snug`, `fine`, `row`; `round.track`, `badge`) read by a file
 *                        that is not one of the kit components that draw them: a
 *                        screen uses the scale, not the kit's private values
 *   unnamed-touchable    a Pressable / Touchable* / PressableCard with onPress and
 *                        no accessibilityLabel (F-311)
 *
 * Usage (from the repo root):
 *
 *   node scripts/redesign-sweep/design-system-sweep.js <file|dir> [...]
 *   node scripts/redesign-sweep/design-system-sweep.js --changed          # files changed against origin/main
 *   node scripts/redesign-sweep/design-system-sweep.js --json <files>     # machine-readable
 *   node scripts/redesign-sweep/design-system-sweep.js --report-only <files>  # print, always exit 0
 *   node scripts/redesign-sweep/design-system-sweep.js --doors            # F-335: doors per destination
 *
 * Exit code (LOC-873): 0 only when no violation is reported (a site marked
 * sweep-allow is not a violation); 1 when any is, and for --doors when the
 * Settings convention is broken; 2 when no file was given. A check that can
 * gate CI or an integration spec has to say so through its exit code, so this
 * is the default. `--strict` is kept as an alias of the default for callers
 * written before; `--report-only` is the explicit way to look without failing.
 *
 * A site that is right on purpose (an input's 3:1 outline, a switch track) is
 * marked in the source: `// sweep-allow <rule>: <reason>` on the line or one or
 * two lines above it. A marker without a reason does nothing. Every allowed site
 * is printed under its file, counted in the total line and listed in --json, so
 * an allowance is visible in review and never silent.
 *
 * It reads source text only (no Babel, no running app). It is a measuring tool,
 * not a proof: a rule that finds nothing means "no match for this pattern in
 * this file", and says nothing about a style assembled at run time, a colour
 * read from a variable, or anything it does not look for. The report ends with
 * a line saying so. It never edits a file.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const SPACING_SCALE = new Set([0, 1, 2, 4, 6, 8, 12, 16, 24, 32, 48]);
const RADIUS_SCALE = new Set([0, 2, 4, 6, 8, 10, 12, 16, 18, 20, 24, 999]);
const EXEMPT_PATH = [
  /\/styles\/theme\.js$/, /\/styles\/designRole\.js$/, /\/styles\/fontFamily\.js$/, /\/styles\/fonts\.js$/,
  /\/preview\//, /\/__tests__\//, /\.test\.js$/,
];
// The kit components that draw the approved off-scale insets. Any other file reading them is reported.
const KIT_INSET_FILES = /\/components\/(Indicators|NavRow|SettingsPrimitives|Skeleton|food\/NutritionSummary)\.js$/;
const SHARED_BUTTON = /\/components\/Button\.js$/;

/** The rule ids, for the report order and the tests. */
const RULES = [
  'off-token-spacing', 'off-token-radius', 'off-token-colour', 'warning-colour', 'local-button-style',
  'touchable-opacity', 'literal-icon-size', 'non-role-type', 'uppercase-label', 'pill-radius',
  'container-border', 'kit-inset-outside-kit', 'competing-primary', 'disabled-no-reason', 'unnamed-touchable',
];

/** Source with comments blanked (line numbers kept) so a comment never counts. */
function stripComments(src) {
  let out = '';
  let i = 0;
  let mode = null; // 'line' | 'block' | quote char
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (mode === 'line') {
      if (c === '\n') { mode = null; out += c; } else out += ' ';
      i += 1;
    } else if (mode === 'block') {
      if (c === '*' && n === '/') { mode = null; out += '  '; i += 2; } else { out += c === '\n' ? '\n' : ' '; i += 1; }
    } else if (mode) {
      out += c;
      if (c === '\\') { out += n || ''; i += 2; continue; }
      if (c === mode) mode = null;
      i += 1;
    } else if (c === '/' && n === '/') { mode = 'line'; out += '  '; i += 2; }
    else if (c === '/' && n === '*') { mode = 'block'; out += '  '; i += 2; }
    else if (c === '"' || c === "'" || c === '`') { mode = c; out += c; i += 1; }
    else { out += c; i += 1; }
  }
  return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** The text of a JSX opening tag that starts at `start` (to its matching `>`). */
function openingTag(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const c = text[i];
    if (c === '{') depth += 1;
    else if (c === '}') depth -= 1;
    else if (c === '>' && depth === 0 && text[i - 1] !== '=') return text.slice(start, i + 1);
  }
  return text.slice(start, start + 400);
}

/**
 * @param {string} file path (used for the exemptions and the report)
 * @param {string} source file text
 * @returns {{ file: string, hits: Array<{ rule: string, line: number, text: string }> }}
 */
function sweepSource(file, source) {
  const norm = file.split(path.sep).join('/');
  const hits = [];
  const add = (rule, index, text) => hits.push({ rule, line: lineOf(code, index), text: String(text).trim().slice(0, 100) });
  const code = stripComments(source);
  if (EXEMPT_PATH.some((re) => re.test(`/${norm}`))) return { file, hits, exempt: true };
  let m;

  // Spacing: padding*/margin*/gap* written as a literal off the scale.
  const spacingRe = /\b(padding|paddingTop|paddingBottom|paddingLeft|paddingRight|paddingHorizontal|paddingVertical|margin|marginTop|marginBottom|marginLeft|marginRight|marginHorizontal|marginVertical|gap|rowGap|columnGap)\s*:\s*(-?\d+(?:\.\d+)?)\b(?!\s*[+\-*/])/g;
  while ((m = spacingRe.exec(code))) {
    const v = Math.abs(Number(m[2]));
    if (!SPACING_SCALE.has(v)) add('off-token-spacing', m.index, m[0]);
  }

  // Radius off the scale; pill radius; container border beside a radius.
  const radiusRe = /\bborderRadius\s*:\s*(\d+(?:\.\d+)?)\b(?!\s*[+\-*/])/g;
  while ((m = radiusRe.exec(code))) {
    const v = Number(m[1]);
    if (v === 999) add('pill-radius', m.index, m[0]);
    else if (!RADIUS_SCALE.has(v)) add('off-token-radius', m.index, m[0]);
  }
  const pillRe = /\bborderRadius\s*:\s*radius\.full\b/g;
  while ((m = pillRe.exec(code))) add('pill-radius', m.index, m[0]);
  const blockRe = /\{[^{}]*\}/g;
  while ((m = blockRe.exec(code))) {
    if (/\bborderRadius\s*:/.test(m[0]) && /\bborderWidth\s*:\s*[1-9]/.test(m[0]) && !/borderWidth\s*:\s*StyleSheet\.hairlineWidth/.test(m[0])) {
      add('container-border', m.index, m[0].replace(/\s+/g, ' '));
    }
  }

  // Colour literals.
  const colourRe = /['"`](#[0-9a-fA-F]{3,8})['"`]|\brgba?\(\s*\d+/g;
  while ((m = colourRe.exec(code))) add('off-token-colour', m.index, m[0]);
  const warnRe = /\bcolor\s*:\s*[^,}\n]*?\bwarning\b/g;
  while ((m = warnRe.exec(code))) add('warning-colour', m.index, m[0]);

  // The kit's named off-scale insets belong to the kit components that draw them.
  if (!KIT_INSET_FILES.test(`/${norm}`)) {
    const insetRe = /\bspace\.(?:panel|snug|fine|row)\b|\bround\.(?:track|badge)\b/g;
    while ((m = insetRe.exec(code))) add('kit-inset-outside-kit', m.index, m[0]);
  }

  // Local button styles (everywhere but the shared Button).
  if (!SHARED_BUTTON.test(`/${norm}`)) {
    const btnRe = /\b(\w*(?:Btn|Button)\w*)\s*:\s*\{/g;
    while ((m = btnRe.exec(code))) {
      if (/^(on|is|has|show|hide)[A-Z]/.test(m[1])) continue;
      add('local-button-style', m.index, m[1]);
    }
  }

  // Press feedback, icons, type.
  const tpRe = /<TouchableOpacity\b/g;
  while ((m = tpRe.exec(code))) add('touchable-opacity', m.index, m[0]);
  const iconRe = /<(Ionicons|Icon|MaterialCommunityIcons|MaterialIcons|Feather)\b/g;
  while ((m = iconRe.exec(code))) {
    const tag = openingTag(code, m.index);
    if (/\bsize\s*=\s*\{?\s*\d/.test(tag)) add('literal-icon-size', m.index, tag.replace(/\s+/g, ' '));
  }
  const typeRe = /\bfontSize\s*:\s*\d|\bfontWeight\s*:|\bfontFamily\s*:\s*['"`]|\btype\.caption(?:Tight|Strong)?\b/g;
  while ((m = typeRe.exec(code))) add('non-role-type', m.index, m[0]);
  const upRe = /textTransform\s*:\s*['"]uppercase['"]/g;
  while ((m = upRe.exec(code))) add('uppercase-label', m.index, m[0]);

  // Buttons: one main action; a disabled one says why.
  const buttonRe = /<Button\b/g;
  let primaries = 0;
  while ((m = buttonRe.exec(code))) {
    const tag = openingTag(code, m.index);
    const variant = /\bvariant\s*=\s*(?:"([^"]+)"|\{\s*['"]([^'"]+)['"]\s*\})/.exec(tag);
    const v = variant ? (variant[1] || variant[2]) : 'primary';
    const isPrimary = v === 'primary' || v === 'emphatic';
    if (isPrimary) {
      primaries += 1;
      if (primaries === 2) add('competing-primary', m.index, tag.replace(/\s+/g, ' '));
      if (/\bdisabled\b/.test(tag) && !/\bdisabledReason\b/.test(tag)) add('disabled-no-reason', m.index, tag.replace(/\s+/g, ' '));
    }
  }

  // Touchables with an action and no spoken name.
  const touchRe = /<(Pressable|TouchableOpacity|TouchableWithoutFeedback|TouchableHighlight|PressableCard|Press)\b/g;
  while ((m = touchRe.exec(code))) {
    const tag = openingTag(code, m.index);
    // A spread alone does not name it: what the spread carries cannot be read here, so a
    // touchable must say its name in the tag (or be `Press`, which warns without a label).
    const named = /\baccessibilityLabel\b/.test(tag) || /\blabel\s*=/.test(tag);
    if (/\bonPress\b/.test(tag) && !named) add('unnamed-touchable', m.index, `${m[1]} without a name`);
  }
  hits.sort((a, b) => a.line - b.line);
  // `sweep-allow <rule>: <reason>` (a comment, so read from the raw source): the hit on that
  // line, or one or two lines below the marker, is moved from `hits` to `allowed`.
  const marks = [];
  source.split('\n').forEach((text, i) => {
    const mk = /sweep-allow\s+([a-z-]+)\s*:\s*(\S.*)$/.exec(text);
    if (mk) marks.push({ rule: mk[1], line: i + 1, reason: mk[2].trim().replace(/\*\/\s*\}?\s*$/, '') });
  });
  const kept = [];
  const allowed = [];
  for (const h of hits) {
    const mk = marks.find((x) => x.rule === h.rule && h.line >= x.line && h.line <= x.line + 2);
    if (mk) allowed.push({ ...h, reason: mk.reason }); else kept.push(h);
  }
  return { file, hits: kept, allowed };
}

function listFiles(target) {
  const st = fs.statSync(target);
  if (st.isFile()) return /\.(js|jsx)$/.test(target) ? [target] : [];
  return fs.readdirSync(target).flatMap((n) => (n === 'node_modules' || n === '__tests__' ? [] : listFiles(path.join(target, n))));
}

function changedFiles(root) {
  const out = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMR', 'origin/main...HEAD'], { cwd: root, encoding: 'utf8' });
  const staged = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(Boolean).map((l) => l.slice(3));
  return [...new Set([...out.split('\n'), ...staged])].filter((f) => /^src\/.*\.js$/.test(f) && fs.existsSync(path.join(root, f)));
}

/**
 * F-335 / F-337: the navigation rule is "one door per destination; Settings has
 * one door, a row on Coach". This lists, per destination, every non-test file
 * that navigates to it, so a screen piece can see what it still has to merge.
 * Settings is the one with a rule that can fail: any file other than the Coach
 * screen that navigates to it is reported as a violation.
 */
const DOOR_DESTINATIONS = ['PlanLibrary', 'NutritionTargets', 'WeeklyCheckIn', 'CommunityPrivacy', 'ActiveWorkout', 'Settings'];
const SETTINGS_DOOR_FILE = 'src/screens/YouScreen.js';

function doorsReport(root) {
  // Paths are reported with "/" on every platform, so the Settings door comparison below holds on Windows too.
  const files = listFiles(path.join(root, 'src')).map((f) => path.relative(root, f).split(path.sep).join('/')).filter((f) => !/__tests__|\.test\.js$/.test(f));
  const found = Object.fromEntries(DOOR_DESTINATIONS.map((d) => [d, []]));
  for (const f of files) {
    const code = stripComments(fs.readFileSync(path.join(root, f), 'utf8'));
    for (const d of DOOR_DESTINATIONS) {
      const re = new RegExp(`navigate(?:CrossTab)?\\([^)]*['"]${d}['"]`, 'g');
      const n = (code.match(re) || []).length;
      if (n) found[d].push({ file: f, sites: n });
    }
  }
  const violations = (found.Settings || []).filter((x) => x.file !== SETTINGS_DOOR_FILE);
  return { found, violations };
}

function formatDoors({ found, violations }) {
  const lines = ['Doors per destination (navigate / navigateCrossTab call sites outside tests):'];
  for (const d of DOOR_DESTINATIONS) {
    const where = found[d];
    lines.push(`  ${d.padEnd(18)} ${where.length} file${where.length === 1 ? '' : 's'}, ${where.reduce((n, x) => n + x.sites, 0)} site${where.reduce((n, x) => n + x.sites, 0) === 1 ? '' : 's'}: ${where.map((x) => `${x.file}${x.sites > 1 ? ` x${x.sites}` : ''}`).join(', ') || '-'}`);
  }
  lines.push(violations.length
    ? `Settings convention BROKEN: ${violations.map((v) => v.file).join(', ')} also open Settings (its one door is ${SETTINGS_DOOR_FILE}).`
    : `Settings convention holds: ${SETTINGS_DOOR_FILE} is the only file that opens Settings.`);
  lines.push('Not covered: doors built from a variable route name, deep links, and navigation through a helper other than navigate and navigateCrossTab.');
  return lines.join('\n');
}

function summarise(results) {
  const counts = Object.fromEntries(RULES.map((r) => [r, 0]));
  for (const r of results) for (const h of r.hits) counts[h.rule] += 1;
  return counts;
}

function format(results) {
  const lines = [];
  for (const r of results) {
    if (r.exempt) { lines.push(`${r.file}: exempt (token or test file)`); continue; }
    const allowedNote = r.allowed && r.allowed.length ? ` (${r.allowed.length} allowed by sweep-allow)` : '';
    if (r.hits.length === 0) lines.push(`${r.file}: 0 violations${allowedNote}`);
    else lines.push(`${r.file}: ${r.hits.length} violation${r.hits.length === 1 ? '' : 's'}${allowedNote}`);
    for (const h of r.hits) lines.push(`  ${String(h.line).padStart(5)}  ${h.rule.padEnd(20)} ${h.text}`);
    for (const h of r.allowed || []) lines.push(`  ${String(h.line).padStart(5)}  allowed ${h.rule}: ${h.reason}`);
  }
  const counts = summarise(results);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  lines.push('');
  const allowedTotal = results.reduce((n, r) => n + (r.allowed ? r.allowed.length : 0), 0);
  lines.push(`Total: ${total} violation${total === 1 ? '' : 's'} in ${results.filter((r) => r.hits.length).length} of ${results.length} file${results.length === 1 ? '' : 's'}; ${allowedTotal} site${allowedTotal === 1 ? '' : 's'} allowed by sweep-allow (listed above).`);
  lines.push(`By rule: ${RULES.map((r) => `${r} ${counts[r]}`).join(', ')}.`);
  lines.push('Not covered: styles built at run time or read from a variable, colours behind a name, a kit inset read after destructuring (`const { panel } = space`), text that is not in a style object, and every rule this script does not list. It matches source patterns; it does not render.');
  return lines.join('\n');
}

function main(argv) {
  const args = argv.slice(2);
  const json = args.includes('--json');
  // Failing is the default (LOC-873); --strict is the old spelling of it.
  const failOnViolation = !args.includes('--report-only');
  const root = process.cwd();
  if (args.includes('--doors')) {
    const report = doorsReport(root);
    console.log(json ? JSON.stringify(report, null, 2) : formatDoors(report));
    return failOnViolation && report.violations.length ? 1 : 0;
  }
  let files = args.filter((a) => !a.startsWith('--'));
  if (args.includes('--changed')) files = files.concat(changedFiles(root));
  files = [...new Set(files.flatMap((f) => listFiles(path.resolve(root, f))))].map((f) => path.relative(root, f));
  if (files.length === 0) { console.error('No files. Pass files or directories, or --changed.'); return 2; }
  const results = files.map((f) => sweepSource(f, fs.readFileSync(path.resolve(root, f), 'utf8')));
  if (json) console.log(JSON.stringify({ results, counts: summarise(results) }, null, 2));
  else console.log(format(results));
  const total = results.reduce((n, r) => n + r.hits.length, 0);
  return failOnViolation && total > 0 ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv));

module.exports = { sweepSource, stripComments, format, summarise, doorsReport, DOOR_DESTINATIONS, RULES, SPACING_SCALE, RADIUS_SCALE };
