/**
 * D228 item 3 (founder, 2026-10-15): the weekly recap keeps its real weight
 * figure (founder correction 2026-06-22) and loses four incoherences. Source
 * guards over CoachOutputScreen.js and ShareCardScreen.js, written to FAIL
 * if any of them returns:
 *  - the "Create share image" offer reads calm mode and the open flag, not
 *    only isGreatWeek (which sees only a flag raised this week);
 *  - the "Weight progress" toggle starts OFF (opt-in);
 *  - the person's body-weight unit travels to the card;
 *  - the phase label is dropped under suppress.
 */
const fs = require('fs');
const path = require('path');

const COACH = fs.readFileSync(path.resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');
const SHARE = fs.readFileSync(path.resolve(__dirname, '../ShareCardScreen.js'), 'utf8');

describe('the recap offer and the opt-in (D228 item 3)', () => {
  test('the offer reads calm and the open flag', () => {
    // The hook's focus-refreshed verdict is read as well (fresh-eyes review
    // 2026-10-15, item 4): a flag raised or calm turned on after the screen's
    // own reads cannot leave a stale offer standing.
    // RE-PINNED (founder ruling 24 Dec 2026): judged on the review as shown, which under 18 or at a low BMI has no
    // on-target verdict for a deficit goal, so no offer (deficitHold.raise.test.js proves that and that it is otherwise the same object).
    expect(COACH).toContain('const shown = reviewShown(output, deficitHeld);');
    expect(COACH).toContain('const greatWeek = isGreatWeek(shown).great && !edPatternOpen && !calmMode && !safety.suppressed;');
    expect(COACH).toContain('const safety = useSafetyState(user?.id);');
    expect(COACH).toContain('{greatWeek ? (');
  });
  test('the tap carries the body-weight unit', () => {
    expect(COACH).toMatch(/bodyWeightUnits: bodyWeightUnits \|\| 'st',\n\s+suppress: edPatternOpen \|\| calmMode,/);
  });
  test('the weight-progress toggle starts off', () => {
    expect(SHARE).toContain('const [showProgress, setShowProgress] = useState(false);');
  });
  test('the card receives the unit and no phase label under suppress', () => {
    expect(SHARE).toContain('        bodyWeightUnits,\n');
    expect(SHARE).toContain("weekLabel: suppress ? '' : (displayWeekLabel(o.weekLabel, trainingPhase, o.goalPhase) || ''),");
  });
});
