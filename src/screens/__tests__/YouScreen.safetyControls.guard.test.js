/**
 * F-123 (LOC-876, owner s6): every user-facing safety control (Goal lock,
 * Wellbeing check, Calmer coaching) sits together in the ungated Safety
 * checks section. The section stays tier-blind and is never conditional;
 * its place in the approved order is pinned by YouScreen.loadState.
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'YouScreen.js'), 'utf8');
const start = src.indexOf('>Safety checks</SectionLabel>');
const end = src.indexOf('</View>', start);
const section = src.slice(start, end);

describe('F-123 safety controls in one place', () => {
  it('holds Goal lock, Wellbeing check and Calmer coaching together', () => {
    expect(section).toMatch(/label="Goal lock"/);
    expect(section).toMatch(/label="Wellbeing check"/);
    expect(section).toMatch(/label="Calmer coaching"[\s\S]*navigate\('SettingsCoaching'\)/);
  });

  it('is never gated', () => {
    const before = src.slice(src.lastIndexOf('{/*', start) - 200, start);
    expect(before).not.toMatch(/\?\s*\(\s*$|&&\s*\(\s*$/);
  });
});
