#!/usr/bin/env node
/**
 * Write what `eas update --json` published into the job summary.
 *
 *   node scripts/ci/record-update.cjs <platform> <json file> <expected runtime version>
 *
 * Fails if the published runtime version is not the expected one. The update is
 * already live at that point, so the message says to roll it back.
 */
const fs = require('fs');

const [platform, file, expected] = process.argv.slice(2);
const raw = fs.readFileSync(file, 'utf8');
console.log(raw);

let updates = [];
try {
  updates = JSON.parse(raw).filter((u) => u.platform === platform);
} catch (_) { /* reported below */ }

if (updates.length === 0) {
  console.error('::error::Could not read the published update from the output above. Check expo.dev: it may be live.');
  process.exit(1);
}

const lines = updates.map((u) => `- ${platform}: update group \`${u.group}\`, runtime version \`${u.runtimeVersion}\`, commit \`${process.env.GITHUB_SHA}\``);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
console.log(lines.join('\n'));

if (updates.some((u) => u.runtimeVersion !== expected)) {
  console.error(`::error::Published with a runtime version other than ${expected}. Roll it back (docs/release/OTA-RUNBOOK.md).`);
  process.exit(1);
}
