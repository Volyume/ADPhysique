/**
 * LOC-1210 (F-127): one persistent log entry on Today, and an unmistakable weekly check-in, inside the 16 Dec
 * approved layout. Pins that:
 *  - the grey panel that holds "Log weight" and "Log food" is built for every signed-in person in every Today
 *    state (no plan, plan, a failed load) and is placed in the body above "Your week", "Coaching" and the last
 *    workout, so the log entry is never behind the scroll's later blocks;
 *  - the weekly check-in row carries its own "Check in" action once the check-in is open (TodayWeek.test.js
 *    pins the rendered row), and Today hands it the open flag from the one set of check-in words;
 *  - the approved no-plan frame stays as approved: Coaching is still not drawn there.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const REDESIGN = read('TodayRedesign.js');
const BODY = read('TodayRedesignBody.js');

describe('F-127: the log entry is in every Today state', () => {
  test('the panel is not gated on the plan state', () => {
    const panelLine = REDESIGN.split('\n').find((l) => l.includes('const panel = '));
    expect(panelLine).toMatch(/weighIn \|\| foodRow/);
    expect(REDESIGN).toMatch(/const weighIn = !initialLoading && user\?\.id \?/);
    expect(REDESIGN).toMatch(/const foodRow = !initialLoading && user\?\.id \?/);
    expect(REDESIGN).not.toMatch(/const (weighIn|foodRow) = [^\n]*emptyToday/);
  });
  test('the panel is drawn above every block that follows it, and a failed load does not remove it', () => {
    // F-168: each region is its own keyed section (`weighIn ? <View key=...`).
    expect(BODY.indexOf('weighIn ? <View')).toBeGreaterThan(-1);
    expect(BODY.indexOf('weighIn ? <View')).toBeLessThan(BODY.indexOf('blocks.map'));
    expect(BODY.split('\n').find((l) => l.includes('weighIn ? <View'))).not.toMatch(/loadError|loading/);
  });
  test('the Nutrition row has a Log food action that opens food search for today', () => {
    expect(REDESIGN).toMatch(/label="Log food"/);
    expect(REDESIGN).toMatch(/navigateCrossTab\(navigation, 'DiaryTab', 'FoodSearch'/);
  });
});

describe('F-127: the weekly check-in is unmistakable when it is open', () => {
  test('Today flags the open check-in from the one set of check-in words', () => {
    expect(REDESIGN).toMatch(/open: evidencePanelItem\.countdown === CHECKIN_OPEN_LINE/);
  });
  test('the no-plan frame the owner approved still draws no Coaching block', () => {
    expect(REDESIGN).toMatch(/const coaching = !initialLoading && !emptyToday \?/);
  });
});
