/**
 * Owner order 19 Dec 2026: re-pointed for the composed Coach hero (status, decision line, button and check-in row in one panel) and the shared SectionHeader headings.
 *
 * F-123 (LOC-876, owner s6): every user-facing safety control (Goal lock,
 * Wellbeing check, Calmer coaching) sits together in the ungated Safety
 * checks section. The section stays tier-blind and is never conditional;
 * its place in the approved order is pinned by YouScreen.loadState.
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'YouScreen.js'), 'utf8');
const start = src.indexOf('title="Safety checks" />');
const end = src.indexOf('</View>', start);
const section = src.slice(start, end);

describe('F-123 safety controls in one place', () => {
  it('holds Goal lock and Wellbeing check together; Calmer coaching is not a Coach row (LOC-882 D2, R174)', () => {
    expect(section).toMatch(/label="Goal lock"/);
    expect(section).toMatch(/label="Wellbeing check"/);
    expect(src).not.toMatch(/label="Calmer coaching"/);
    const settings = fs.readFileSync(path.join(__dirname, '..', 'SettingsScreen.js'), 'utf8');
    expect(settings).toMatch(/navigate\('SettingsCoaching'\)/); // calm mode stays one tap from Settings
  });

  it('is never gated', () => {
    const before = src.slice(src.lastIndexOf('{/*', start) - 200, start);
    expect(before).not.toMatch(/\?\s*\(\s*$|&&\s*\(\s*$/);
  });
});
