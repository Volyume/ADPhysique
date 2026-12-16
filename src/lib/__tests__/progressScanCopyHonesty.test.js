// F-109 and F-112 (LOC-876, owner s4 11 Dec 2026). Pins that the score's
// explanation names every input it is worked out from (the body-fat anchor
// reads height and weight, progressScanAnalysis.estimatorInputsFromAssets),
// and that capture guidance never asks for a visible waistline or demands
// fitted clothing: people wear what they are comfortable in.
import { MEANING_MOMENT_BODY } from '../progressScanResultsContract';
import { POSE_CAPTURE_GUIDANCE } from '../progressCaptureGuide';
const fs = require('fs');
const path = require('path');

const glossary = fs.readFileSync(path.join(__dirname, '..', 'coachGlossary.js'), 'utf8');
const vision = fs.readFileSync(path.join(__dirname, '..', 'progressScanVision.js'), 'utf8');

describe('photo score copy honesty', () => {
  it('F-109: the meaning moment and glossary name height and weight', () => {
    // LOC-1217 reworded both for the photo reading with no score (s4, p9); F-109's point stands: every input is named.
    expect(MEANING_MOMENT_BODY).toMatch(/reads your own photos, with your height and weight/);
    expect(glossary).toMatch(/reads your own photos, with your height and weight/);
    expect(glossary).not.toMatch(/reads your own photos to show/);
  });

  it('F-112: no pose asks for a visible waistline', () => {
    Object.values(POSE_CAPTURE_GUIDANCE).forEach((g) => {
      expect(g.line).not.toMatch(/waistline/i);
    });
  });

  it('F-112: retake copy says wear what you are comfortable in', () => {
    expect(vision).not.toMatch(/Try plain fitted clothing/);
    expect(vision).toMatch(/Wear what you are comfortable in/);
  });
});
