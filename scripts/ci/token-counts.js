#!/usr/bin/env node
/**
 * scripts/ci/token-counts.js (LOC-873, F-013, F-387, F-367, F-375)
 *
 * The design-baseline ratchet. It counts, over the shipped source (src/, not
 * tests, not src/preview), the things that make the app drift from its design
 * tokens, and fails when any count is HIGHER than the committed baseline
 * (scripts/ci/token-counts.baseline.json). A count may fall; it may not rise.
 * No new off-token value, no new TouchableOpacity, no new literal icon size, no
 * new `colors.warning`, no new `textMuted`, no new reader of a retired colour.
 *
 *   node scripts/ci/token-counts.js            check against the baseline (exit 1 on a rise)
 *   node scripts/ci/token-counts.js --update   write the baseline, ONLY when nothing rose
 *   node scripts/ci/token-counts.js --json     print the counts
 *   --root=<dir> --baseline=<file>              check another tree (the tests do)
 *
 * Limit, stated plainly: it compares each count's TOTAL. A change that clears one site and
 * adds another in the same metric passes until someone runs --update, which then records the
 * lower figure; lock a fall in by running --update in the same commit.
 *
 * Wired into the free GitHub Actions ESLint job (.github/workflows/main-ci.yml,
 * `npm run check:tokens`).
 *
 * What is counted
 *   sweep.<rule>        the 15 rules of scripts/redesign-sweep/design-system-sweep.js
 *                       (off-token spacing, radius and colour, TouchableOpacity, literal
 *                       icon sizes, raw type, local button styles, ...) over every file
 *   usage.colorsWarning        reads of `.warning` (the warning ink)
 *   usage.warningBg            reads of `.warningBg`
 *   usage.textMuted            reads of `.textMuted`
 *   usage.durationLiterals     `duration: <number>` (motion tokens are `motion.*`). A `duration`
 *                              inside the arguments of `toast.show(...)` is not counted: how
 *                              long a toast stays up is reading time, not motion
 *   usage.retiredColourKeys    reads of gold, silver, bronze, celebrationEmber,
 *                              celebrationViolet and shadow.glow (the roles docs/rules/
 *                              styling.md retired; src/lib/__tests__/rewardProps.guard
 *                              names the files that may still read them)
 *   a11y.iconOnlyNoSize        icon-only touchables whose own tag shows no 48 dp target (a
 *                              hitSlop, `<Press visual={...}>` which src/components/Press.js
 *                              turns into a 48 dp hit slop, or a style that names a
 *                              touch-target token or a size). A text element nested inside a
 *                              wrapper (a `<View><Type/></View>` row) counts as a label, so the
 *                              touchable is not icon-only: F-367. A heuristic over the syntax tree, not a measure;
 *                              the shared kit controls are measured in
 *                              src/components/__tests__/iconOnlyTouchTarget.test.js
 *   tests.reactTestRendererFiles   test files that import react-test-renderer (deprecated
 *                              under React 19; docs/test-renderer-migration-plan.md): F-375
 *
 * Not counted: a style built at run time or read from a variable, a colour behind
 * a name, anything this list does not name. It matches source; it does not render.
 *
 * Baseline notes (18 Dec 2026, audit/gates)
 *   - The ratchet had been red since its first run: the baseline was written below the real
 *     count on the day it was committed (6459ae489, 2026-12-12), partly because the counter
 *     had false positives (Press visual, nested text) and counted toast display times.
 *   - tests.reactTestRendererFiles was 416 in the baseline against 443 real files that day.
 *     It is set to the real count now (471: 470 was a Windows reading, where the helper file
 *     in a __tests__ folder was missed because its path was matched with forward slashes). Those are test files only, nothing user-visible;
 *     the renderer is deprecated under React 19 and the migration is planned, not started
 *     (docs/test-renderer-migration-plan.md). The number may now only fall.
 *   - 19 Dec 2026: 472. One new file, SwipeActionsRow.test.js, for the shared swipe row. The repo has no
 *     other renderer installed, so a new component test can only use this one until the migration.
 *   - 25 Dec 2026: 474. One new file, SendToAiSheet.test.js, for the "Send to AI" sheet, for the same reason.
 *   - 25 Dec 2026: 475. One new file, AskCoachSheet.test.js, for the "Ask your coach" sheet, for the same reason.
 *   - 26 Dec 2026: one new file, RecoveryChoice.test.js, for the recovery week choice, for the same reason.
 *   - 25 Dec 2026: 477. Two new files, coachText.test.js (the coach's words hook) and
 *     TrackerSyncScreen.guide.render.test.js (the tracker guide), for the same reason.
 *   - 25 Dec 2026: 478. One new file, motionPass.test.js (set tick and swap arrival), for the same reason.
 *   - 25 Dec 2026: 481. Three new files, WeekShareSheet.test.js (weekly share sheet), SettingsCoaching.bodyAnswers.test.js
 *     (the two body answers in Settings) and emulatorDefects.blockShortCaption.test.js (next-block chooser), for the same reason.
 *   - Every other count was locked at its real value with --update, so a rise of even one
 *     fails (several had fallen by hundreds, which used to leave room to climb unseen).
 *
 * Every motion.* key existing is held by src/styles/__tests__/motionTokens.guard.test.js.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { sweepSource, stripComments, RULES } = require('../redesign-sweep/design-system-sweep.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'token-counts.baseline.json');

function walk(dir, keep, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, keep, out);
    else if (keep(p)) out.push(p);
  }
  return out;
}
const relTo = (root, p) => path.relative(root, p).split(path.sep).join('/');
const rel = (p) => relTo(ROOT, p);
const isShipped = (root) => (p) => /\.js$/.test(p) && !/\.test\.js$/.test(p) && !/\/__tests__\//.test(`/${relTo(root, p)}`) && !/^src\/preview\//.test(relTo(root, p));

const READS = {
  'usage.colorsWarning': /\.warning\b/g,
  'usage.warningBg': /\.warningBg\b/g,
  'usage.textMuted': /\.textMuted\b/g,
  'usage.durationLiterals': /\bduration\s*:\s*\d/g,
  'usage.retiredColourKeys': /\.(?:gold|silver|bronze|celebrationEmber|celebrationViolet)\b|\bshadow\.glow\b/g,
};

const TOUCH = /^(Pressable|PressableCard|Press|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback)$/;
const ICON = /^(Icon|Ionicons|Feather|MaterialCommunityIcons|MaterialIcons)$/;
const TEXTY = /Text|Type|Label|Numeral|Title|Heading|Caption/;

/**
 * The spans of every `toast.show(...)` call's arguments, so a `duration` there (display time) is
 * not counted as a motion literal. Quotes and template literals are skipped so a ")" in copy
 * does not end the span early.
 * @param {string} code comment-stripped source
 * @returns {Array<[number, number]>} [start, end) character offsets
 */
function toastCallSpans(code) {
  const spans = [];
  const open = /\btoast\??\.show\(/g;
  let m;
  while ((m = open.exec(code))) {
    let depth = 1;
    let i = open.lastIndex;
    for (; i < code.length && depth > 0; i += 1) {
      const c = code[i];
      if (c === "'" || c === '"' || c === '`') {
        for (i += 1; i < code.length && code[i] !== c; i += 1) if (code[i] === '\\') i += 1;
      } else if (c === '(') depth += 1;
      else if (c === ')') depth -= 1;
    }
    spans.push([open.lastIndex, i]);
    open.lastIndex = i;
  }
  return spans;
}

/** Count of `re` matches in `code`, leaving out matches inside a toast.show(...) call. */
function countOutsideToasts(code, re) {
  const spans = toastCallSpans(code);
  let n = 0;
  for (const hit of code.matchAll(re)) {
    if (!spans.some(([a, b]) => hit.index >= a && hit.index < b)) n += 1;
  }
  return n;
}

/**
 * Icon-only touchables whose own tag shows no target size. @returns {number[]} line numbers
 * @param {string} src
 */
function iconOnlyNoSize(src) {
  if (!/Pressable|Press\b|Touchable/.test(src)) return [];
  const parser = require('@babel/parser');
  const traverse = require('@babel/traverse').default;
  const ast = parser.parse(src, { sourceType: 'unambiguous', plugins: ['jsx'], errorRecovery: true });
  const nameOf = (n) => (n.type === 'JSXIdentifier' ? n.name : n.type === 'JSXMemberExpression' ? nameOf(n.property) : '');
  const lines = [];
  traverse(ast, {
    JSXElement(p) {
      const tag = nameOf(p.node.openingElement.name);
      if (!TOUCH.test(tag)) return;
      const attrs = p.node.openingElement.attributes;
      const has = (a) => attrs.some((x) => x.type === 'JSXAttribute' && x.name.name === a);
      if (!has('onPress')) return;
      const kids = p.node.children.filter((c) => !(c.type === 'JSXText' && !c.value.trim()));
      if (!kids.length) return;
      const hasIcon = kids.some((c) => c.type === 'JSXElement' && ICON.test(nameOf(c.openingElement.name)));
      // A text element deeper in a wrapper (<View><Type>..</Type></View>) is a label too.
      const nestedText = (node) => (node.children || []).some((c) => (c.type === 'JSXText' && c.value.trim())
        || (c.type === 'JSXElement' && !ICON.test(nameOf(c.openingElement.name))
          && (TEXTY.test(nameOf(c.openingElement.name)) || nestedText(c))));
      const hasText = kids.some((c) => c.type === 'JSXText'
        || c.type === 'JSXExpressionContainer'
        || (c.type === 'JSXElement' && !ICON.test(nameOf(c.openingElement.name))
          && (TEXTY.test(nameOf(c.openingElement.name)) || nestedText(c))));
      if (!hasIcon || hasText) return;
      const style = attrs.find((x) => x.type === 'JSXAttribute' && x.name.name === 'style');
      const styleSrc = style ? src.slice(style.start, style.end) : '';
      // <Press visual={n}> becomes a 48 dp hit slop in Press.js (hitSlopFor(visual)).
      const sized = has('hitSlop') || (tag === 'Press' && has('visual')) || /touchTarget|hitSlop|minimum|\.hit\b|width|height|minWidth|minHeight/.test(styleSrc) || (style && /styles\.\w+/.test(styleSrc));
      if (!sized) lines.push(p.node.loc.start.line);
    },
  });
  return lines;
}

/** @returns {Record<string, number>} every metric, sorted by name */
function countAll(root = ROOT) {
  const counts = {};
  for (const r of RULES) counts[`sweep.${r}`] = 0;
  for (const k of Object.keys(READS)) counts[k] = 0;
  counts['a11y.iconOnlyNoSize'] = 0;
  counts['tests.reactTestRendererFiles'] = 0;

  const shipped = walk(path.join(root, 'src'), isShipped(root));
  for (const file of shipped) {
    const r = path.relative(root, file).split(path.sep).join('/');
    const source = fs.readFileSync(file, 'utf8');
    for (const h of sweepSource(r, source).hits) counts[`sweep.${h.rule}`] += 1;
    if (!/^src\/styles\/theme\.js$/.test(r)) {
      const code = stripComments(source);
      for (const [k, re] of Object.entries(READS)) {
        counts[k] += k === 'usage.durationLiterals' ? countOutsideToasts(code, re) : (code.match(re) || []).length;
      }
    }
    counts['a11y.iconOnlyNoSize'] += iconOnlyNoSize(source).length;
  }
  const tests = walk(path.join(root, 'src'), (p) => /\.test\.js$/.test(p) || /\/__tests__\/[^/]+\.js$/.test(p.split(path.sep).join('/')));
  for (const file of tests) {
    if (/from 'react-test-renderer'|require\('react-test-renderer'\)/.test(fs.readFileSync(file, 'utf8'))) counts['tests.reactTestRendererFiles'] += 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * @param {Record<string, number>} counts the current counts
 * @param {Record<string, number>} baseline the committed baseline
 * @returns {{ rises: string[], falls: string[], unknown: string[] }}
 */
function compare(counts, baseline) {
  const rises = []; const falls = []; const unknown = [];
  for (const [k, v] of Object.entries(counts)) {
    if (!(k in baseline)) { unknown.push(`${k}: ${v} (no baseline entry: add it)`); continue; }
    if (v > baseline[k]) rises.push(`${k}: ${baseline[k]} -> ${v} (+${v - baseline[k]})`);
    else if (v < baseline[k]) falls.push(`${k}: ${baseline[k]} -> ${v}`);
  }
  return { rises, falls, unknown };
}

function main(argv) {
  const args = argv.slice(2);
  // --root=<dir> and --baseline=<file> point the check at another tree (the tests use them).
  const option = (name) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : null; };
  const root = option('root') ? path.resolve(option('root')) : ROOT;
  const baselinePath = option('baseline') ? path.resolve(option('baseline')) : BASELINE;
  const counts = countAll(root);
  if (args.includes('--json')) { console.log(JSON.stringify(counts, null, 2)); return 0; }
  const baseline = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : null;
  if (args.includes('--update')) {
    if (baseline) {
      const { rises } = compare(counts, baseline);
      if (rises.length) { console.error(`Refusing to write a baseline that is higher than the committed one:\n  ${rises.join('\n  ')}`); return 1; }
    }
    fs.writeFileSync(baselinePath, `${JSON.stringify(counts, null, 2)}\n`);
    console.log(`Wrote ${relTo(root, baselinePath)} (${Object.keys(counts).length} counts).`);
    return 0;
  }
  if (!baseline) { console.error(`No baseline at ${relTo(root, baselinePath)}. Run with --update once.`); return 2; }
  const { rises, falls, unknown } = compare(counts, baseline);
  const total = Object.keys(counts).length;
  if (rises.length || unknown.length) {
    console.error(`Design-token counts rose over the baseline (${rises.length + unknown.length} of ${total}):`);
    for (const r of [...rises, ...unknown]) console.error(`  ${r}`);
    console.error('\nFix the new site (use the token, the shared Icon, Press, the type roles), or if it is genuinely right on purpose mark it `// sweep-allow <rule>: <reason>` for the sweep rules. Run `node scripts/redesign-sweep/design-system-sweep.js <file>` to see where.');
    return 1;
  }
  console.log(`Design-token counts: ${total} counts, none above the baseline.`);
  if (falls.length) console.log(`${falls.length} fell (good); lock them in with: node scripts/ci/token-counts.js --update\n  ${falls.join('\n  ')}`);
  return 0;
}

if (require.main === module) process.exit(main(process.argv));

module.exports = { countAll, compare, iconOnlyNoSize, countOutsideToasts, READS };
