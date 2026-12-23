/**
 * scripts/paper-render/stateMocks.js
 *
 * The two mocks the state-coverage pass needs on top of mockPreamble.js, required by paper-render.test.js only when
 * PAPER_RENDER_STATES=1 (the existing run never loads them):
 *   - the data modules the screens read through (src/lib/database, src/lib/food/db, the Community client) are wrapped
 *     so that, while global.__PAPER_RENDER_READ_ERROR__ is set, an exported function named get*, read*, list*, load*,
 *     fetch* or search* rejects. Everything else, and every call a module makes to itself, is the real code;
 *   - NetInfo answers from global.__PAPER_RENDER_OFFLINE__ (the Supabase mock in mockPreamble.js reads the same flag).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const LIB = path.resolve(__dirname, '..', '..', 'src', 'lib');
const community = fs.readdirSync(path.join(LIB, 'community')).filter((f) => f.endsWith('.js')).map((f) => `../../src/lib/community/${f.slice(0, -3)}`);

// jest.doMock, not jest.mock: the list is built at run time, and nothing above has required these modules yet.
for (const id of ['../../src/lib/database', '../../src/lib/food/db', ...community]) {
  jest.doMock(id, () => require('./failingReads').wrapReads(jest.requireActual(id), id));
}

jest.doMock('@react-native-community/netinfo', () => {
  const state = () => (global.__PAPER_RENDER_OFFLINE__
    ? { isConnected: false, isInternetReachable: false, type: 'none' }
    : { isConnected: true, isInternetReachable: true, type: 'wifi' });
  return {
    __esModule: true,
    default: {
      // Online: silent, as mockPreamble's own mock is. Offline: the listener hears the current state at once, as the
      // real module does on subscribe.
      addEventListener: (listener) => { if (global.__PAPER_RENDER_OFFLINE__) listener(state()); return () => {}; },
      fetch: async () => state(),
    },
  };
});
