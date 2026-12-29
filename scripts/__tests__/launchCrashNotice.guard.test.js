const fs = require('fs');
const path = require('path');

test('an uncleared session cannot put a crash report notice over onboarding', () => {
  const app = fs.readFileSync(path.resolve(__dirname, '../../App.js'), 'utf8');
  expect(app).toContain('bootObservability()');
  expect(app).not.toMatch(/CrashRecoveryToast|crashed last session|setPriorCrash|wasCrashed/i);
});
