// F-261 (LOC-876, s2): one hide-exact rule across scan surfaces.
// Pins that Progress photos never hard-codes hideExact={false}, reads the same
// device preference as the Coach screen, and starts hidden (fail closed) so a
// pending or failed read never shows an exact number.
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'ProgressPhotosScreen.js'), 'utf8');
const coach = fs.readFileSync(path.join(__dirname, '..', 'CoachOutputScreen.js'), 'utf8');

describe('F-261 one hide-exact rule', () => {
  it('Progress photos never hard-codes exact numbers on', () => {
    expect(src).not.toMatch(/hideExact=\{false\}/);
  });

  it('both surfaces read the same preference', () => {
    expect(src).toMatch(/getProgressScanHideExactPreference\(\)/);
    expect(coach).toMatch(/getProgressScanHideExactPreference\(\)/);
  });

  it('starts hidden until the read resolves', () => {
    expect(src).toMatch(/\[hideExactScans, setHideExactScans\] = useState\(true\)/);
    expect(src).toMatch(/hideExact=\{hideExactScans\}/);
  });
});
