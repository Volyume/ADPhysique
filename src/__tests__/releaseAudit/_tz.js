/**
 * Release-audit helper (not a test): run a snippet of a production module's source under a different device
 * timezone. jest gives each suite a private copy of process.env, so setting TZ in-process does nothing; a child Node
 * process started with TZ in its environment does. The module source is loaded with its `export` keywords stripped,
 * so the module must have no imports.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function runUnderTz(tz, moduleRelPath, expression) {
  const src = fs.readFileSync(path.resolve(__dirname, '../../..', moduleRelPath), 'utf8').replace(/^export /gm, '');
  const script = `${src}\nprocess.stdout.write(JSON.stringify(${expression}));`;
  const out = execFileSync(process.execPath, ['-e', script], { env: { ...process.env, TZ: tz } });
  return JSON.parse(out.toString());
}

module.exports = { runUnderTz };
