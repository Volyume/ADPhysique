/**
 * scripts/paper-render/stateEnvironment.js
 *
 * Jest's node environment plus one thing, used only when PAPER_RENDER_STATES=1 (jest.config.js): the test can reach the
 * host process, so the state-coverage pass can record a screen's unhandled rejection against that screen and state.
 * Without it Jest fails whichever test is running and nothing says which mount it was.
 */
'use strict';

const { TestEnvironment } = require('jest-environment-node');

class StateEnvironment extends TestEnvironment {
  constructor(config, context) {
    super(config, context);
    this.global.__PAPER_RENDER_HOST__ = process;
  }
}

module.exports = StateEnvironment;
