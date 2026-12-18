/**
 * No new date is written with the platform's own month name (LOC-867, F-116).
 *
 * What this pins and why: `toLocaleDateString('en-GB', { month: 'short' })` takes the month from the platform's ICU
 * data, which spells September "Sept" where every other month is three letters, so "17 Sept 2026" sat beside
 * "27 Aug 2026" on the Progress photos screen. The shared producer is `displayFormat.formatDate`, which has one
 * spelling on every device. The photo dates now use it.
 *
 * The sites below still use the platform's month. They are listed so the list can only shrink: a NEW site fails this
 * test, and fixing one means deleting it from the list. They belong to other screens' pieces and are handed to the
 * copy and number-formatting sweep (piece 15) and the guards piece (piece 16) with this list.
 *
 * The exercise history's label (lib/exerciseHistory.js) and the exercise detail's chart ticks (lib/exerciseDetailModel.js)
 * use the shared producer too (LOC-970), so exerciseHistory.js left this list.
 *
 * The Diary's two sites (lib/food/diaryDates.js, screens/DiaryScreen.js) are gone: the Diary rebuild (LOC-865, piece 8)
 * writes its dates through the shared producer, so they were deleted from the list, as this test prescribes.
 */
import fs from 'fs';
import path from 'path';
import { relPosix } from '../../__tests__/helpers/posixPath';

const SRC = path.join(__dirname, '..', '..');

// File -> number of platform short-month sites it still has.
const KNOWN_DEBT = {
  'lib/dbSnapshot.js': 1,
  'lib/coachReport.js': 1,
  'lib/payments/cascade.js': 1,
  'screens/ActiveWorkoutScreen.js': 1,
  'screens/FoodInsightsScreen.js': 1,
  'screens/AvoidedMovementsScreen.js': 1,
  'screens/HowYouTrainScreen.js': 1,
  'components/EngineLog.js': 1,
  'components/community/PostCard.js': 1,
};

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.js$/.test(e.name)) out.push(p);
  }
  return out;
}

function platformShortMonthSites() {
  const found = {};
  for (const file of walk(SRC)) {
    const src = fs.readFileSync(file, 'utf8');
    const hits = src.match(/toLocaleDateString\([^)]*month:\s*'short'/g);
    if (hits) found[relPosix(SRC, file)] = hits.length;
  }
  return found;
}

test('no file writes a month with the platform data beyond the listed debt, and the list only shrinks', () => {
  const found = platformShortMonthSites();
  expect(found).toEqual(KNOWN_DEBT);
});

test('the Progress photos dates go through the shared formatter', () => {
  const src = fs.readFileSync(path.join(SRC, 'lib', 'progressPhotoDates.js'), 'utf8');
  expect(src).toContain("from './displayFormat'");
  expect(src).not.toMatch(/toLocaleDateString/);
});
