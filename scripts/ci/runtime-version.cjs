#!/usr/bin/env node
/**
 * Print the runtime version (fingerprint) expo-updates computes for this
 * checkout, and optionally refuse unless it equals an expected value.
 *
 *   node scripts/ci/runtime-version.cjs <ios|android> [--expect <40 hex>]
 *
 * It asks the same command `eas update` uses, so apply any build patch first
 * (docs/release/OTA-RUNBOOK.md).
 */
const { execFileSync } = require('child_process');
const path = require('path');

function mismatch(platform, actual, expected) {
  if (actual === expected) return null;
  return `The ${platform} runtime version of this checkout is ${actual}, not ${expected}. `
    + 'An update published from it would not reach that build. Nothing was published.';
}

function resolveRuntimeVersion(platform) {
  const cli = path.resolve(__dirname, '../../node_modules/expo-updates/bin/cli.js');
  const out = execFileSync(process.execPath, [cli, 'runtimeversion:resolve', '--platform', platform], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const { runtimeVersion } = JSON.parse(out);
  if (!runtimeVersion) throw new Error(`No runtime version resolved for ${platform}`);
  return runtimeVersion;
}

if (require.main === module) {
  const [platform, flag, expected] = process.argv.slice(2);
  if (!['ios', 'android'].includes(platform) || (flag && flag !== '--expect')) {
    console.error('usage: runtime-version.cjs <ios|android> [--expect <runtime version>]');
    process.exit(1);
  }
  const actual = resolveRuntimeVersion(platform);
  if (flag) {
    const problem = mismatch(platform, actual, expected);
    if (problem) {
      console.error(`::error title=Runtime version mismatch::${problem}`);
      process.exit(1);
    }
    console.error(`ok: ${platform} runtime version matches ${expected}`);
  }
  console.log(actual);
}

module.exports = { mismatch };
