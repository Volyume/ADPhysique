/**
 * scripts/paper-render/journeys.js
 *
 * The journey pass (PAPER_RENDER_JOURNEYS=1, README.md "Journeys"): each core flow walked screen by screen with the
 * real controls and the app's own navigation, asserting what is on screen (and what was written) at every step.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { createAccounts } = require('./accounts');
const { createEngine, NeedsPhone, OUT } = require('./journeyEngine');
const { NOW_MS } = require('./seedPersona');

function register(h) {
  const { test, expect, ENV, REPORT, fakeTimers, loadKitStyles } = h;
  const accounts = createAccounts(h);
  const journey = createEngine(h);
  const results = [];
  const ONLY = (process.env.PAPER_RENDER_JOURNEY || '').split(',').map((s) => s.trim()).filter(Boolean);
  const flows = require('./journeyFlows')({ h });

  test('journeys: seed the accounts', async () => {
    fakeTimers();
    REPORT.kitStyles = loadKitStyles();
    const seed = await accounts.seedAccounts();
    REPORT.dataLayerNote = seed.dataLayer;
    // The accounts the flows add to the two: each is one of them with something made through the app's own writers.
    for (const [name, account] of Object.entries(flows.accounts)) {
      const base = await accounts.restore(account.from);
      ENV.useAppStore.setState(account.store(h, base));
      await account.make(base);
      await accounts.snapshot(name, base);
    }
  }, 600000);

  for (const flow of flows.journeys) {
    const run = !ONLY.length || ONLY.includes(flow.id);
    (run ? test : test.skip)(`journey: ${flow.id}`, async () => {
      const seed = await accounts.restore(flow.account);
      ENV.useAppStore.setState((flows.accounts[flow.account]?.store || ((x, sd) => x.personaStoreState(sd)))(h, seed));
      const j = journey(flow.id, seed);
      const quiet = { log: console.log, info: console.info, warn: console.warn };
      console.log = () => {}; console.info = () => {}; console.warn = () => {};
      try {
        if (flow.prepare) await flow.prepare(seed);
        await flow.walk(j);
      } catch (e) {
        if (!(e instanceof NeedsPhone) && !j.record.failures.length) {
          j.record.status = 'fail';
          j.record.failures.push(`${flow.id}: ${e.message}\n${String(e.stack).split('\n').slice(1, 6).join('\n')}`);
        }
      } finally {
        try { await j.unmount(); } catch (_) { /* the tree is thrown away */ }
        global.__PAPER_RENDER_NAV__ = undefined;
        global.__PAPER_RENDER_ROUTE__ = undefined;
        global.__PAPER_RENDER_REAL_TOAST__ = undefined;
        delete process.env.PAPER_RENDER_COMMUNITY;
        Object.assign(console, quiet);
        results.push(j.record);
        fs.mkdirSync(OUT, { recursive: true });
        fs.writeFileSync(path.join(OUT, 'journeys.json'), JSON.stringify({ clock: new Date(NOW_MS).toISOString(), journeys: results }, null, 1), 'utf8');
      }
      expect(j.record.failures).toEqual([]);
    }, 900000);
  }
}

module.exports = { register };
