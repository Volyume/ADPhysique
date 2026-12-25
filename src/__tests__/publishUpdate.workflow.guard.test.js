/**
 * publishUpdate.workflow.guard.test.js
 *
 * What it pins: an over-the-air publish (docs/release/OTA-RUNBOOK.md) is
 * started by hand, from main only, goes to the production channel, and no
 * update is published before every selected platform's runtime version has
 * matched the value copied from its store build.
 *
 * Not covered: that the workflow runs, or that an update reaches a device.
 */
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const { mismatch } = require('../../scripts/ci/runtime-version.cjs');

const ROOT = path.resolve(__dirname, '../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const doc = YAML.parse(read('.github/workflows/publish-update.yml'));
const steps = doc.jobs.publish.steps;
const indexOf = (name) => steps.findIndex((s) => s.name === name);
const publishes = steps.filter((s) => /\beas update\b/.test(s.run || ''));

describe('publish-update.yml', () => {
  test('is started by hand only, with a reason, on main', () => {
    expect(Object.keys(doc.on)).toEqual(['workflow_dispatch']);
    expect(doc.on.workflow_dispatch.inputs.reason.required).toBe(true);
    expect(doc.jobs.publish.if).toBe("github.ref == 'refs/heads/main'");
    expect(Object.keys(doc.jobs)).toEqual(['publish']);
  });

  test('publishes to the production channel only', () => {
    expect(publishes).toHaveLength(2);
    for (const step of publishes) {
      expect(step.run).toContain('eas update --channel production ');
      expect(step.run).not.toContain('--branch');
      expect(step.run).not.toContain('--environment');
    }
  });

  test('every runtime version check comes before the first publish and cannot be skipped over', () => {
    const first = steps.indexOf(publishes[0]);
    for (const [name, platform] of [['Check the iOS runtime version', 'ios'], ['Check the Android runtime version', 'android']]) {
      expect(indexOf(name)).toBeGreaterThan(-1);
      expect(indexOf(name)).toBeLessThan(first);
      expect(steps[indexOf(name)].run).toContain(`runtime-version.cjs ${platform} --expect`);
    }
    for (const step of steps) {
      expect(step['continue-on-error']).toBeUndefined();
      expect(String(step.if || '')).not.toMatch(/always\(\)|cancelled\(\)|failure\(\)/);
    }
  });

  test.each(['ios', 'android'])('the %s publish runs exactly when its check does, against its own input', (platform) => {
    const label = platform === 'ios' ? 'iOS' : 'Android';
    const check = steps[indexOf(`Check the ${label} runtime version`)];
    const publish = steps[indexOf(`Publish the ${label} update`)];
    const input = `\${{ inputs.expected_runtime_version_${platform} }}`;
    expect(check.if).toBe(publish.if);
    expect(check.env.EXPECTED).toBe(input);
    expect(publish.env.EXPECTED).toBe(input);
    expect(publish.run).toContain(`--platform ${platform} `);
  });

  test('Android is checked and published with the build patch, iOS without it', () => {
    const patch = indexOf('Apply the Android build patches');
    expect(steps[patch].run).toContain('force-sqlcipher-android.cjs');
    expect(indexOf('Check the iOS runtime version')).toBeLessThan(patch);
    expect(patch).toBeLessThan(indexOf('Check the Android runtime version'));
    expect(indexOf('Undo the Android build patches')).toBeGreaterThan(indexOf('Publish the Android update'));
    expect(indexOf('Undo the Android build patches')).toBeLessThan(indexOf('Publish the iOS update'));
  });

  test('typed inputs reach the shell through env, never by interpolation', () => {
    for (const step of steps) expect(step.run || '').not.toContain('${{');
  });

  test('a different runtime version is refused', () => {
    expect(mismatch('ios', 'a'.repeat(40), 'a'.repeat(40))).toBeNull();
    expect(mismatch('ios', 'a'.repeat(40), 'b'.repeat(40))).toMatch(/Nothing was published/);
  });

  test('version-number changes are left out of the fingerprint', () => {
    expect(require('../../fingerprint.config.js').sourceSkips).toEqual([
      'ExpoConfigVersions',
      'PackageJsonAndroidAndIosScriptsIfNotContainRun',
    ]);
  });
});
