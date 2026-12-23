/**
 * scripts/paper-render/states.js
 *
 * The nine states the state-coverage pass draws every screen in. Each is ONE generic mechanism, the same for every
 * screen: which account it mounts, what it sets up before the mount and what it undoes after. The prepare and cleanup
 * steps the harness already had are handed in (`existing`), not copied.
 *
 * Every mount also starts from a restored snapshot of the database, AsyncStorage and the store (stateCoverage.js), so
 * a state cannot leak into the next mount even where a screen writes something of its own.
 */
'use strict';

const { STATE_NAMES } = require('./coverageCheck');

/** The gym challenge calls that reach the server (mocked in paper-render.test.js). */
const CHALLENGE_READS = ['myChallenges', 'challengeScore', 'challengeBoard', 'getPublicChallenge', 'lookupChallenge', 'challengeForMyGym'];
const CHALLENGE_CALLS = [...CHALLENGE_READS, 'setChallengeTarget', 'withdrawFromChallenge', 'joinChallenge'];

let restoreNetwork = [];
function failChallengeCalls(names) {
  const api = require('../../src/lib/challenges/api');
  for (const name of names) {
    const real = api[name].getMockImplementation();
    api[name].mockImplementation(() => Promise.reject(Object.assign(new api.ChallengeError('network'), { code: 'network' })));
    restoreNetwork.push(() => api[name].mockImplementation(real));
  }
}
function undoNetwork() {
  restoreNetwork.splice(0).reverse().forEach((undo) => undo());
}

/**
 * @param {object} existing the harness's own prepare and cleanup steps:
 *   { prepareCalmViewer, clearCalmViewer, resetSafetyState, flagState, prepareCoachingPaused, prepareEarlyFirstWeek,
 *     clearEarlyCheckin }
 */
function buildStates(existing) {
  const states = [
    { name: 'full', does: 'the default persona; Community screens see a filled Community' },
    { name: 'empty', does: 'a brand-new account with no data (the day-zero persona, alone in the database)', account: 'empty' },
    { name: 'loading', does: 'the picture is the first commit, before any awaited read resolves', firstCommit: true },
    {
      name: 'error',
      does: 'every read of the database, the food database and the Community client rejects; writes work',
      prepare: async () => { global.__PAPER_RENDER_READ_ERROR__ = true; failChallengeCalls(CHALLENGE_READS); },
      cleanup: async () => { global.__PAPER_RENDER_READ_ERROR__ = false; undoNetwork(); },
    },
    {
      name: 'offline',
      does: 'no connection: NetInfo says so and every network call fails; local reads work',
      prepare: async () => {
        global.__PAPER_RENDER_OFFLINE__ = true;
        const realFetch = global.fetch;
        global.fetch = () => Promise.reject(new TypeError('Network request failed'));
        restoreNetwork.push(() => { global.fetch = realFetch; });
        failChallengeCalls(CHALLENGE_CALLS);
      },
      cleanup: async () => { global.__PAPER_RENDER_OFFLINE__ = false; undoNetwork(); },
    },
    { name: 'calm', does: 'calm mode on', prepare: existing.prepareCalmViewer, cleanup: existing.clearCalmViewer },
    {
      name: 'flag',
      does: 'an open ED flag, raised through the app\'s own writer',
      prepare: async (seed) => { await existing.resetSafetyState(seed); await existing.flagState.set(seed); },
      cleanup: existing.resetSafetyState,
    },
    { name: 'paused', does: 'coaching paused', prepare: existing.prepareCoachingPaused },
    { name: 'firstWeek', does: 'only the last three days of weigh-ins', prepare: existing.prepareEarlyFirstWeek, cleanup: existing.clearEarlyCheckin },
  ];
  if (states.map((s) => s.name).join() !== STATE_NAMES.join()) throw new Error('states.js and coverageCheck.js name different states');
  return states.map((s) => ({ account: 'full', firstCommit: false, prepare: null, cleanup: null, ...s }));
}

module.exports = { buildStates };
