/** One slip of the thumb still finds the lift, over the real library (competitor list rows 54 and 56). */
const { CORPUS, corpusEntryToSeedRow } = require('../exerciseCorpus');
const { fuzzySearch } = require('../exerciseFuzzySearch');
const { tierRank } = require('../exercise/canonicality');

const ALL = CORPUS.map(corpusEntryToSeedRow).sort((a, b) => a.name.localeCompare(b.name));
// The picker's exact call shape, as in exerciseSearch.staples.contract.test.js.
const names = (q) => fuzzySearch(ALL, q, (e) => e.name, { getAliases: (e) => e.aliases, getTier: (e) => tierRank(e.name) }).map((e) => e.name);

test.each([
  ['bech', 'Barbell Bench Press'],
  ['bench pres', 'Barbell Bench Press'],
  ['deadlfit', 'Deadlift'],
  ['skull crusher', 'Skull Crusher'],
  ['rdl', 'Romanian Deadlift'],
  ['ohp', 'Overhead Press'],
])('"%s" finds %s near the top', (query, wanted) => {
  expect(names(query).slice(0, 5).join(' | ')).toContain(wanted);
});
