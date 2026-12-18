/**
 * LOC-1210 round 3 (reviewer finding 1, F-174), rewritten for the owner's
 * 18 Dec 2026 ruling. The gym unit is the profile's explicit `gymUnits` choice
 * (absent means kg) AT EVERY WRITER, never the body-weight unit and never the
 * old saved `units`, so the subscription at the foot of the store is only a
 * guard. Pins the writers outside the store: the session-restore hydrate,
 * onboarding's profile save and the profile push to the cloud. Plus a sweep:
 * no file under src writes a stored profile unit into store or profile `units`.
 */
const fs = require('fs');
const path = require('path');
const { gymUnitFor, gymUnitOfProfile } = require('../../lib/gymLoad');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('writers take the gym unit from the explicit gymUnits choice', () => {
  test('RootNavigator hydrate sets units from the profile gymUnits, not the body unit', () => {
    const src = read('navigation/RootNavigator.js');
    expect(src).toMatch(/const hydratedGymUnit = gymUnitOfProfile\(profile\)/);
    expect(src).toMatch(/units: hydratedGymUnit/);
    expect(src).not.toMatch(/gymUnitFor\(hydratedBodyUnits\)/);
    expect(src).not.toMatch(/units: profile\?\.units/);
  });
  test('onboarding keeps the gym choice and never derives it from the chosen body unit', () => {
    const src = read('screens/ProOnboardingScreen.js');
    expect(src).toMatch(/units: gymUnitOfProfile\(userProfile\)/);
    expect(src).not.toMatch(/gymUnitFor\(localBWUnits\)/);
    expect(src).not.toMatch(/setUnits\(/);
    expect(src).not.toMatch(/const localUnits = 'kg'/);
  });
  test('the cloud profile push and pull take units from the profile gymUnits, never the body unit or the cloud units', () => {
    const src = read('lib/sync/tables/profiles.js');
    expect(src).toMatch(/payload\[snake\] = gymUnitOfProfile\(profile\)/);
    expect(src).toMatch(/units:\s+gymUnitOfProfile\(localProfile\)/);
    expect(src).not.toMatch(/gymUnitFor\(p\.bodyWeightUnits\)/);
    expect(src).not.toMatch(/profile\.units \?\? 'kg'/);
  });
  test('only an explicit lbs choice holds lbs; the body unit never does', () => {
    expect(gymUnitFor('lbs')).toBe('lbs');
    expect(gymUnitFor('st')).toBe('kg');
    expect(gymUnitOfProfile({ bodyWeightUnits: 'lbs' })).toBe('kg');
    expect(gymUnitOfProfile({ gymUnits: 'lbs' })).toBe('lbs');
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
