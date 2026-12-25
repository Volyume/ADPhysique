/**
 * The lifts a person logs come first in search (24 Dec 2026), among results of EQUAL match quality only: an exact or
 * prefix match still beats a weaker one whatever the history, and with no history the order is as it was. Runs the
 * picker's call shape over the real library.
 */
const { CORPUS, corpusEntryToSeedRow } = require('../exerciseCorpus');
const { fuzzySearch } = require('../exerciseFuzzySearch');
const { tierRank } = require('../exercise/canonicality');
const { usageRank } = require('../exercisePickerSections');

const ALL = CORPUS.map(corpusEntryToSeedRow).map((e) => ({ ...e, id: e.id ?? e.name })).sort((a, b) => a.name.localeCompare(b.name));
const idOf = (name) => ALL.find((e) => e.name === name).id;
const NOW = Date.UTC(2026, 11, 24);
const daysAgo = (d) => NOW - d * 864e5;
const log = (name, sessions, days) => ({ exerciseId: idOf(name), sessions, lastTrainedMs: daysAgo(days) });
const names = (q, stats) => {
  const usage = usageRank(stats, NOW);
  return fuzzySearch(ALL, q, (e) => e.name, {
    getAliases: (e) => e.aliases, getTier: (e) => tierRank(e.name), ...(stats ? { getUsage: (e) => usage.get(String(e.id)) ?? 0 } : {}),
  }).map((e) => e.name);
};

test('a lift logged this month comes above every equal match never logged, most workouts first', () => {
  const before = names('raise');
  expect(before[0]).not.toBe('Hanging Knee Raise');
  const after = names('raise', [log('Dumbbell Lateral Raise', 5, 10), log('Hanging Knee Raise', 9, 10)]);
  expect(after.slice(0, 2)).toEqual(['Hanging Knee Raise', 'Dumbbell Lateral Raise']);
  // Everything else keeps the order it had.
  expect(after.slice(2)).toEqual(before.filter((n) => !after.slice(0, 2).includes(n)));
});

test('a lift not logged for over eight weeks keeps its old place, however often it was done', () => {
  expect(names('raise', [log('Hanging Knee Raise', 80, 57)])).toEqual(names('raise'));
  expect(names('raise', [log('Hanging Knee Raise', 80, 55)])[0]).toBe('Hanging Knee Raise');
});

test('an exact or prefix match beats a weaker match with any history', () => {
  // The exact name, over a much-logged lift whose name only holds the words.
  expect(names('dumbbell row', [log('Chest-Supported Row (Dumbbell)', 90, 1)]).slice(0, 2)).toEqual(['Dumbbell Row', 'Chest-Supported Row (Dumbbell)']);
  // A match recovered from a slip of the thumb never climbs over a real one.
  const items = [{ id: 'a', name: 'Cable Curl' }, { id: 'b', name: 'Carl Raise' }];
  const got = fuzzySearch(items, 'curl', (e) => e.name, { getUsage: (e) => (e.id === 'b' ? 90 : 0) });
  expect(got.map((e) => e.name)).toEqual(['Cable Curl', 'Carl Raise']);
});

test('no history, or a failed read, changes nothing', () => {
  expect(names('press', [])).toEqual(names('press'));
  expect(usageRank(null).size).toBe(0);
});
