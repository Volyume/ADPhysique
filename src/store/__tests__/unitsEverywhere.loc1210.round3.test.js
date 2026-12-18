/**
 * LOC-1210 round 3 (reviewer finding 1, F-174). The gym unit is derived from
 * the body-weight unit AT EVERY WRITER, so the subscription at the foot of the
 * store is only a guard. Pins the writers outside the store that round 2
 * could not see: the session-restore hydrate, onboarding's profile save and
 * the profile push to the cloud. Plus a sweep: no file under src writes a
 * literal 'kg' (or a stored profile unit) into store or profile `units`.
 */
const fs = require('fs');
const path = require('path');
const { gymUnitFor } = require('../../lib/gymLoad');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('writers derive the gym unit from the body unit', () => {
  test('RootNavigator hydrate sets units from the hydrated body unit', () => {
    const src = read('navigation/RootNavigator.js');
    expect(src).toMatch(/units: gymUnitFor\(hydratedBodyUnits\)/);
    expect(src).not.toMatch(/units: profile\?\.units/);
  });
  test('onboarding saves the gym unit of the chosen body unit, not a literal kg', () => {
    const src = read('screens/ProOnboardingScreen.js');
    expect(src).toMatch(/units: gymUnitFor\(localBWUnits\)/);
    expect(src).toMatch(/setUnits\(gymUnitFor\(localBWUnits\)\)/);
    expect(src).not.toMatch(/const localUnits = 'kg'/);
  });
  test('the cloud profile push and pull derive units from bodyWeightUnits', () => {
    const src = read('lib/sync/tables/profiles.js');
    expect(src).toMatch(/payload\[snake\] = _gymUnit\(profile, profile\.units\)/);
    expect(src).toMatch(/units:\s+_gymUnit\(localProfile, merged\.units\)/);
    expect(src).not.toMatch(/profile\.units \?\? 'kg'/);
  });
  test('a pound user saved by onboarding holds lbs', () => {
    expect(gymUnitFor('lbs')).toBe('lbs');
    expect(gymUnitFor('st')).toBe('kg');
  });
});

describe('sweep: no writer outside the derivation puts a stale unit in', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(f);
    return f.endsWith('.js') ? [f] : [];
  });
  test('no setState / profile save writes units from a stored profile or literal', () => {
    const bad = /(setState\(\{[^}]*\bunits: (profile\??\.units|'kg'))|(\bunits: localUnits)|(units: profile\??\.units \|\|)/s;
    const hits = walk(SRC).filter((f) => bad.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(SRC, f))).toEqual([]);
  });
});
