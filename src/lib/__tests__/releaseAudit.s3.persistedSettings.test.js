/**
 * releaseAudit.s3.persistedSettings.test.js - what a profile blob / accessibility blob saved by
 * 4.2.0 (and 4.0.0/4.1.0) resolves to in this build. Observation pins, not endorsements.
 */
const { gymUnitOfProfile } = require('../gymLoad');
const { resolveTheme } = require('../../styles/theme');

describe('gym unit after update (commit 4d2882a9)', () => {
  const blob420 = { bodyWeightUnits: 'lbs', units: 'lbs', barWeight: 20 }; // 4.2.0 derived units from body unit
  test('a 4.2.0 pounds-body-weight profile reads gym weights as kilograms (absent gymUnits = kg)', () => {
    expect(gymUnitOfProfile(blob420)).toBe('kg');
  });
  test('the body-weight unit field is untouched by the gym unit rule', () => {
    expect(blob420.bodyWeightUnits).toBe('lbs');
  });
  test('only an explicit gymUnits lbs gives pounds', () => {
    expect(gymUnitOfProfile({ ...blob420, gymUnits: 'lbs' })).toBe('lbs');
    expect(gymUnitOfProfile(null)).toBe('kg');
  });
});

describe('appearance after update', () => {
  test('no appearance key (4.0.0/4.1.0 user, even with a stored theme light) opens dark', () => {
    expect(resolveTheme({ theme: 'light', redesign: true }).resolvedTheme).toBe('dark');
    expect(resolveTheme({ theme: 'system', redesign: true }).resolvedTheme).toBe('dark');
  });
  test('an explicit appearance light (saved by 4.2.0) is kept', () => {
    expect(resolveTheme({ appearance: 'light', redesign: true }).resolvedTheme).toBe('light');
  });
});
