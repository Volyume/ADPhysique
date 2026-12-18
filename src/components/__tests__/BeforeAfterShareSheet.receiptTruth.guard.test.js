/**
 * Release audit 4.3.0: the before/after share sheet tells the user what the
 * exported picture holds. Since the owner's answer of 11 Dec 2026 (s4) a
 * shared card never carries the photo score or its band, so the sheet must
 * not list a score under "Included" or in its privacy note. If the card ever
 * carries a score again, this test fails and the wording is decided then.
 */
const fs = require('fs');
const path = require('path');
const { formatShareScanRange } = require('../../lib/shareCard/beforeAfterParams');

const sheet = fs.readFileSync(path.resolve(__dirname, '..', 'BeforeAfterShareSheet.js'), 'utf8');

test('the card builder draws no photo score, on any scan', () => {
  expect(formatShareScanRange({ score: 82, band: 'Lean', confidence: 'high' })).toBe('');
  expect(formatShareScanRange(null)).toBe('');
});

test('the sheet does not say the export includes a score it never draws', () => {
  expect(sheet).not.toMatch(/Visible Volyume Score/);
  expect(sheet).not.toMatch(/optional Volyume Score/);
  expect(sheet).not.toMatch(/shown on the export itself/);
});

test('the privacy note still lists what the export does hold', () => {
  expect(sheet).toMatch(/It includes only the two photos, dates, weights only if you switch them on, and elapsed time\./);
  expect(sheet).toMatch(/Your name, measurements and private notes are never included\./);
});
