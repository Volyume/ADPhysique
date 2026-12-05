/**
 * Progress-photo score figures: no wrapping grid to overlap (LOC-867, piece 10).
 *
 * History. The scan score grid (Score / Leanness / Change / Confidence) was a two-column `flexWrap: 'wrap'` row whose
 * cells used `flex: 1` (flexBasis 0); Yoga then measured the wrapped row as one line and the "starting set is saved"
 * callout below it overlapped the cells (founder-reported 2026-07-12). The first fix gave the cell an explicit non-zero
 * basis, and this guard pinned that.
 *
 * Now. The Latest set draws the four figures as the approved frame's field list (a muted label over its value, a
 * hairline between fields), one field to a row, so there is no wrapping row left to mis-measure. This guard pins that
 * the wrapping grid and its basis-0 cell never come back.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(
  path.resolve(__dirname, '..', 'ProgressPhotosScreen.js'),
  'utf8',
);

describe('progress-photo score figures are a vertical field list', () => {
  test('the Latest set draws the figures through FieldList, one field to a row', () => {
    expect(SRC).toMatch(/<FieldList fields=\{fields\} \/>/);
  });

  test('no wrapping score grid or basis-0 cell remains', () => {
    expect(SRC).not.toMatch(/libraryScoreRow|libraryScoreCell|libraryScoreLabel|libraryScoreValue/);
  });
});
