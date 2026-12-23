/**
 * scripts/paper-render/failingReads.js
 *
 * The one wrapper behind the state-coverage pass's `error` state (stateMocks.js): a module's exports, unchanged, except
 * that a function named get*, read*, list*, load*, fetch* or search* rejects while global.__PAPER_RENDER_READ_ERROR__
 * is set.
 */
'use strict';

const READ_NAME = /^(get|read|list|load|fetch|search)(?![a-z])/;

function wrapReads(actual, id) {
  const wrapped = new Map();
  return new Proxy(actual, {
    get(target, key) {
      const value = target[key];
      if (typeof key !== 'string' || typeof value !== 'function' || !READ_NAME.test(key)) return value;
      if (!wrapped.has(key)) {
        wrapped.set(key, function read(...args) {
          if (global.__PAPER_RENDER_READ_ERROR__) return Promise.reject(new Error(`paper-render: ${path(id)}.${key} failed to read`));
          return value.apply(this, args);
        });
      }
      return wrapped.get(key);
    },
  });
}
const path = (id) => id.replace('../../src/lib/', '');

module.exports = { wrapReads, READ_NAME };
