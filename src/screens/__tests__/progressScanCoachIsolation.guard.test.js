const fs = require('fs');
const path = require('path');

const SCREEN = fs.readFileSync(path.resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');
// D231: the Athlete profile's Volyume Score tile moved to Progress photos (the score cells on each set).
const PHOTOS_SCREEN = fs.readFileSync(path.resolve(__dirname, '../ProgressPhotosScreen.js'), 'utf8');
const NUTRITION = fs.readFileSync(path.resolve(__dirname, '../../lib/nutritionEngine.js'), 'utf8');
const DATABASE = fs.readFileSync(path.resolve(__dirname, '../../lib/database.js'), 'utf8');

// Wave 4 robustness fix (scout 7): the old `callBody`/`callBlocks` found the
// call's end with a literal delimiter search (`\n      });` or the first
// `);`). That is fragile to reformatting/refactors in two ways: (a) a
// reindent changes the exact whitespace the delimiter looks for, and (b) a
// nested call or object inside the arguments can contain its own `);`
// earlier than the real end, so the slice silently stops short (or a
// coincidental later match silently stops long) without the test ever
// failing loudly. Both are replaced with a real paren-depth walk from the
// opening `(`, which finds the true matching close regardless of formatting
// and asserts depth fully unwinds (a real syntax/extraction failure raises
// loudly instead of returning a wrong slice).
function matchingParenSlice(source, openParenIndex) {
  let depth = 0;
  let i = openParenIndex;
  for (; i < source.length; i++) {
    if (source[i] === '(') depth++;
    else if (source[i] === ')') {
      depth--;
      if (depth === 0) break;
    }
  }
  expect(depth).toBe(0);
  return source.slice(openParenIndex, i + 1);
}

function callBody(source, callName) {
  const start = source.indexOf(`${callName}(`);
  expect(start).toBeGreaterThan(-1);
  return matchingParenSlice(source, start + callName.length);
}

function lineContaining(source, text) {
  return source.split(/\r?\n/).find((line) => line.includes(text)) || '';
}

function callBlocks(source, callName) {
  const blocks = [];
  let offset = 0;
  while (offset < source.length) {
    const start = source.indexOf(`${callName}(`, offset);
    if (start === -1) break;
    const block = matchingParenSlice(source, start + callName.length);
    blocks.push(block);
    offset = start + block.length + callName.length;
  }
  return blocks;
}

describe('Progress Scan coach isolation guard', () => {
  // Campaign 23 R2 (D99): the ONE sanctioned corroboration input is the
  // coarse basis ({eligible, scanDirection} — built by
  // buildPhotoCorroborationBasis, itself guarded to carry no score, band,
  // estimate or id). Everything scan-shaped beyond it stays banned from the
  // run, and EVERY corroboration token stays banned from persistence.
  test('runWeeklyCoach inputs carry only the coarse corroboration basis, never Progress Scan context', () => {
    const body = callBody(SCREEN, 'runWeeklyCoach');
    expect(body).not.toMatch(/progressScan|photo_scan|estimateBodyFatPercent|rangeLow|rangeHigh/i);
    expect(body).toMatch(/photoCorroborationBasis,/);
    expect(body).not.toMatch(/scanAssessmentPacket|scanCoachSummary|visualLeannessScore|leannessBand|scanId/);
  });

  test('local Progress Scan context is not persisted into coach_outputs', () => {
    const bodies = callBlocks(SCREEN, 'saveCoachOutput');
    expect(bodies.length).toBeGreaterThan(0);
    for (const body of bodies) {
      expect(body).not.toMatch(/progressScan|photo_scan|estimateBodyFatPercent|rangeLow|rangeHigh/i);
      // D99-2: no explicit photo-derived input or source flag is persisted
      // — closes the pre-D99 gap where the inert Applied/Blocked booleans
      // rode inside the synced blob outside this guard's regex.
      expect(body).not.toMatch(/photoCorroboration/i);
    }
  });

  test('rendered scan context is gated by current ED and calm suppression', () => {
    expect(lineContaining(SCREEN, 'canShowProgressScanCoachContext')).toMatch(/progressScanCoachContext/);
    // Wave 4: the ad hoc `!edPatternOpen && !calmMode` composition is now
    // routed through the shared isPhotoSuppressed() OR (see
    // hooks/usePhotoSuppression.js), the same function the Progress photos
    // screen's score cells use (D231), so both surfaces can't silently drift
    // apart on this policy.
    expect(SCREEN).toMatch(/canShowProgressScanCoachContext = .*progressScanCoachContext.*!isPhotoSuppressed\(calmMode,\s*edPatternOpen\)/s);
    expect(SCREEN).toMatch(/resolveProgressScanCoachNote\(\{/);
    expect(SCREEN).toMatch(/suppressed:\s*isPhotoSuppressed\(calmNow,\s*resultEdPatternOpen\)/);
    expect(SCREEN).toMatch(/suppressed:\s*isPhotoSuppressed\(calmNow,\s*edPatternOpen\)/);
  });

  test('a concerning Wellbeing check score withholds it exactly as a flag does: at the read and on the render (founder, 24 Dec 2026)', () => {
    expect(SCREEN).toMatch(/suppressed:\s*isPhotoSuppressed\(calmNow,\s*edPatternOpen\) \|\| countdownScoffPositive \|\| scoffHeld \|\| !!pregnancyIn\(useAppStore\.getState\(\)\),/);
    expect(SCREEN).toMatch(/!isPhotoSuppressed\(calmMode,\s*edPatternOpen\)\s*&& !countdownScoffPositive && !scoffHeld && !pregnancyNow;/);
    expect(SCREEN).toMatch(/const \{ scoffHeld \} = useRaisedSafety\(user\?\.id\);/);
    // A profile that has not loaded counts as concerning: the card waits, it never flashes.
    expect(SCREEN).toMatch(/const countdownScoffPositive = userProfile == null \|\| \(userProfile\.scoffScore \?\? 0\) >= 2;/);
  });

  test('scan context is folded into the main coach response through the out-of-engine adapter', () => {
    expect(SCREEN).toMatch(/applyProgressScanCoachContext\(baseCoachResponse,\s*canShowProgressScanCoachContext \? progressScanCoachContext : null\)/);
    expect(callBody(SCREEN, 'runWeeklyCoach')).not.toMatch(/progressScan|photo_scan|estimateBodyFatPercent|rangeLow|rangeHigh/i);
  });

  test('nutrition engine uses an explicit authoritative-source allowlist', () => {
    expect(NUTRITION).toMatch(/function isAuthoritativeBodyFatSource|export function isAuthoritativeBodyFatSource/);
    expect(NUTRITION).toMatch(/bodyFatSource === 'dexa'/);
    expect(NUTRITION).toMatch(/bodyFatSource === 'caliper'/);
    expect(NUTRITION).toMatch(/bodyFatSource === 'bia'/);
    expect(NUTRITION).not.toMatch(/bodyFatSource !== 'visual'/);
  });

  // Guard test 7 (integration blueprint §9): check-in persistence stays
  // scan-free. saveWeeklyCheckin's COLS map is the only thing that can land
  // in the weekly_checkins table; if a future edit ever adds a scan/photo
  // column here, this must fail loudly.
  test('weekly_checkins COLS map carries no scan/photo tokens', () => {
    const colsStart = DATABASE.indexOf('export async function saveWeeklyCheckin');
    expect(colsStart).toBeGreaterThan(-1);
    const colsEnd = DATABASE.indexOf('let savedId;', colsStart);
    expect(colsEnd).toBeGreaterThan(colsStart);
    const saveWeeklyCheckinBody = DATABASE.slice(colsStart, colsEnd);
    expect(saveWeeklyCheckinBody).not.toMatch(/progressScan|progress_scan|photo_scan|scanId|physique/i);
  });

  // Guard test 8 (integration blueprint §9): suppression parity. Both
  // scan-derived surfaces (the Coach card and the Volyume Score cells on the
  // Progress photos screen, where the retired profile's physique tile went,
  // D231) must be governed by the shared fail-closed mechanism, not
  // independent booleans that could drift.
  test('suppression parity: both scan-derived surfaces use the shared fail-closed mechanism', () => {
    expect(SCREEN).toMatch(/import\s*\{\s*isPhotoSuppressed\s*\}\s*from\s*'\.\.\/hooks\/usePhotoSuppression'/);
    // RE-POINTED (founder ruling 24 Dec 2026): the photos screen reads that mechanism plus a concerning Wellbeing score.
    expect(PHOTOS_SCREEN).toMatch(/import usePhotoComparisonSuppression from '\.\.\/hooks\/usePhotoComparisonSuppression'/);
    expect(PHOTOS_SCREEN).toMatch(/usePhotoComparisonSuppression\(userId\)/);
    expect(fs.readFileSync(path.join(__dirname, '../../hooks/usePhotoComparisonSuppression.js'), 'utf8')).toMatch(/const suppressed = usePhotoSuppression\(userId\);/);
    // The score cell is withheld by the hook's verdict OR the screen's own raw calm read.
    expect(PHOTOS_SCREEN).toMatch(/const suppressed = photoSuppressed \|\| calm;/);
    // LOC-1217: the cells go through the shared contract with the same verdict, and are not drawn under it.
    expect(PHOTOS_SCREEN).toMatch(/buildScoreTierContract\(scan, \{ suppressed \}\)/);
    expect(PHOTOS_SCREEN).toMatch(/const fields = m\.scanSummary && !suppressed/);
  });
});
