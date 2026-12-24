/**
 * targetInputsSignal.js: two in-memory signals for the raise in energyChoiceEnforce.js (founder ruling, 24 Dec 2026:
 * an old deficit goes up to maintenance as soon as the profile crosses a safety line).
 *
 *   inputs changed  database.js calls it after a write the rule depends on has committed (age, height, a weigh-in, or
 *                   the calorie target itself). App.js listens and asks for the raise.
 *   target raised   the raise calls it after its write, so a screen holding the old figure reads the row again.
 *
 * Carries the user id only. No imports, so the database may use it.
 */
function signal() {
  const listeners = new Set();
  return {
    emit: (userId) => {
      if (userId) listeners.forEach((fn) => { try { fn(userId); } catch (_) { /* one listener never stops the rest */ } });
    },
    subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}

const inputs = signal();
const raised = signal();

export const noteTargetInputsChanged = inputs.emit;
export const subscribeTargetInputsChanged = inputs.subscribe;
export const noteTargetRaised = raised.emit;
export const subscribeTargetRaised = raised.subscribe;
