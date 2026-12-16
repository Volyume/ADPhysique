// F-397: one timeline for the boot stages that hold the splash (visual
// boot in App.js; database open, tier, session restore and the gate lift in
// RootNavigator). Each stage records when it started and ended relative to
// process start, so a report shows whether stages overlap and which one the
// splash really waited on. Report-only: nothing here gates or routes.

let origin = null;
const stages = {};
let reported = false;

function now() { return Date.now(); }

export function markStart(name, at = now()) {
  if (origin === null) origin = at;
  stages[name] = { start: at - origin, end: null };
}

export function markEnd(name, at = now()) {
  if (origin === null) origin = at;
  const s = stages[name] || { start: at - origin };
  stages[name] = { ...s, end: at - origin };
}

/** @returns {Record<string, { start: number, end: number|null }>} */
export function snapshot() {
  return JSON.parse(JSON.stringify(stages));
}

/** Returns the snapshot the first time it is called, then null. */
export function takeReport() {
  if (reported) return null;
  reported = true;
  return snapshot();
}

export function __resetForTests() {
  origin = null; reported = false;
  Object.keys(stages).forEach((k) => { delete stages[k]; });
}
