/**
 * Shared helper for source-level guards written before the redesign shell
 * (D232, LOC-742 Step 3). The redesign flag adds a few elements to screens the
 * live (flag off) layout does not draw, wrapped in a pair of markers:
 *
 *   {/* redesign-shell:begin *\/}  ...  {/* redesign-shell:end *\/}
 *
 * and the lines that import for them end in `// redesign-shell`. A guard that
 * pins what the live layout draws reads the source through `liveShellSource`,
 * which drops every marked block and marked line, so it keeps pinning the D231
 * layout exactly; `redesignShellBlocks` returns the blocks themselves so
 * a guard can pin that each one is wholly behind the one flag.
 */
const BEGIN = '{/* redesign-shell:begin */}';
const END = '{/* redesign-shell:end */}';

function redesignShellBlocks(source) {
  const blocks = [];
  let at = source.indexOf(BEGIN);
  while (at !== -1) {
    const end = source.indexOf(END, at);
    if (end === -1) throw new Error('redesign-shell:begin without a matching end');
    blocks.push(source.slice(at + BEGIN.length, end));
    at = source.indexOf(BEGIN, end);
  }
  return blocks;
}

function liveShellSource(source) {
  let out = source;
  for (const block of redesignShellBlocks(source)) out = out.replace(BEGIN + block + END, '');
  return out.split('\n').filter((line) => !/\/\/ redesign-shell\s*$/.test(line)).join('\n');
}

module.exports = { redesignShellBlocks, liveShellSource, BEGIN, END };
