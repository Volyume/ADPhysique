// F-397: pins the boot timeline (stage start/end relative to the first mark,
// report taken once) and that RootNavigator marks the database, tier and
// session stages and reports when the splash gate lifts.
import fs from 'fs';
import path from 'path';
import { markStart, markEnd, snapshot, takeReport, __resetForTests } from '../bootTimeline';

beforeEach(() => __resetForTests());

it('records overlapping stages relative to the first mark', () => {
  markStart('db', 1000);
  markStart('tier', 1002);
  markEnd('tier', 1010);
  markEnd('db', 1300);
  expect(snapshot()).toEqual({ db: { start: 0, end: 300 }, tier: { start: 2, end: 10 } });
});

it('hands the report out exactly once', () => {
  markStart('db', 5); markEnd('db', 9);
  expect(takeReport()).toEqual({ db: { start: 0, end: 4 } });
  expect(takeReport()).toBeNull();
});

it('RootNavigator marks each boot stage and reports at the gate lift', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../../navigation/RootNavigator.js'), 'utf8');
  ['db', 'tier', 'session'].forEach((s) => {
    expect(src).toMatch(new RegExp(`markStart\\('${s}'\\)`));
    expect(src).toMatch(new RegExp(`markEnd\\('${s}'\\)`));
  });
  expect(src).toMatch(/takeBootReport\(\)/);
});
