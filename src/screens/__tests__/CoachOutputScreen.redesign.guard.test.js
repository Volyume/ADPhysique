/**
 * CoachOutputScreen.redesign.guard.test.js
 *
 * D206, the founder's orders of 2026-09-26 on the Coaching decision
 * screen: "Redesign it in line with the rest of the app this is meant to be
 * an elite product" and "Cut the duplicate." Source guards, per the house
 * convention for this screen, pinning the redesign's structure:
 *
 *  - the order: the decision, the safety shelf and what was held, your
 *    week, next, plan ahead, Done;
 *  - one loud line: the decision title is the only h2 on the screen;
 *  - one voice per fact: the retired narrators (the stat chips, the coach's
 *    acknowledgement and trend read, the working/off ledger, the why block,
 *    the focus cue, the pre-commitment line, the story's
 *    happened/means/staying lists) are not rendered here again;
 *  - rows that take you somewhere are the shared row; the method
 *    link lives once, on the decision.
 *
 * RE-PINNED (LOC-866, F-135): the screen was rebuilt to the approved Decision frame. The scroller is
 * the shared Page (so the render block ends at `</Page>`), section titles are `SectionLabel
 * variant="title"`, the decision's title is a Type role (no h2 style is left on the screen), and
 * "Plan ahead" is hairline NavRows with no amber tile, the history row renamed "Past decisions".
 * Every order and one-voice rule below is unchanged in meaning.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'CoachOutputScreen.js'), 'utf8');
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

function renderBlock() {
  const start = CODE.lastIndexOf('<BackHeader title="Coaching decision" onBack={handleClose} />');
  const end = CODE.indexOf('</Page>', start);
  return CODE.slice(start, end);
}

describe('the order of the screen', () => {
  test('decision, what we held, your week, next, plan ahead, Done', () => {
    const r = renderBlock();
    const at = (needle) => {
      const i = r.indexOf(needle);
      expect(i).toBeGreaterThan(-1);
      return i;
    };
    const order = [
      at('{heroCardEl ?? ('),
      // RE-ANCHORED (LOC-1018, DC1): the section is the safety blocks only; "What stays the same" is gone.
      at('<SectionLabel variant="title" heading>Safety checks</SectionLabel>'),
      at('<SectionLabel variant="title" heading>Your week</SectionLabel>'),
      at('<SectionLabel variant="title" heading>Next</SectionLabel>'),
      at('<SectionLabel variant="title" heading>Plan ahead</SectionLabel>'),
      at('title="Done"'),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test('the safety blocks stay directly under the decision, never collapsed', () => {
    const r = renderBlock();
    // RE-ANCHORED (LOC-1018, DC1)
    expect(r.indexOf('<RapidLossAlert />')).toBeLessThan(r.indexOf('<SectionLabel variant="title" heading>Safety checks</SectionLabel>'));
    expect(r.indexOf('zones.dietBreakInSafety ? dietBreakCardEl : null')).toBeLessThan(r.indexOf('<SectionLabel variant="title" heading>Your week</SectionLabel>'));
  });

  // LOC-1018 (DC1): the approved Decision frame has no "What stays the same" panel (a held calorie target is
  // already said by the Nutrition panel). The section is drawn for the safety blocks alone, and they are never dropped.
  test('the held section is the safety blocks only: no "What stays the same" heading or hold rows', () => {
    const SRC = require('fs').readFileSync(require('path').resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');
    const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toContain('What stays the same');
    expect(code).not.toContain('heldSectionLabel');
    expect(code).not.toContain('standardDecisions');
    expect(code).toContain("const SAFETY_DECISION_TYPES = ['ed_pattern_lockout', 'ed_pattern_cleared', 'rapid_loss_corrected'];");
    // The section is drawn exactly when a safety block exists, and each of the three blocks is still drawn.
    expect(code).toContain('{hasSafetyDecision(heldDecisions) ? (');
    const card = code.slice(code.indexOf('function HeldDecisionsCard('), code.indexOf('function EdPatternLockoutBlock('));
    for (const block of ['<EdPatternLockoutBlock decision={edLockout} />', '<EdPatternClearedBlock />', '<RapidLossCorrectedBlock decision={rapidLossCorrected} energyUnit={energyUnit} />']) {
      expect(card).toContain(block);
    }
  });
});

describe('one loud line', () => {
  test('no heading style of the screen\'s own is left: titles are Type roles, the decision title is a section title', () => {
    // RE-PINNED (LOC-866, F-135): there is no h2 (or h3) style on the screen any more; the decision
    // title is Type role "section" (18 semibold) in the panel, and every other title is the same role.
    expect(CODE).not.toMatch(/type\.h[123]\b|\.\.\.t\.type/);
    expect(CODE).toMatch(/<Type role="section" accessibilityRole="header">\s*\{heldDecisions && heldDecisions\.length > 0/);
  });
});

describe('each fact once', () => {
  test('the retired narrators are not rendered on this screen', () => {
    for (const gone of [
      /<StatChip\b/, /<LedgerCard\b/, /<WhyBlock\b/, /buildOffItems\(/, /buildFocus\(/,
      /coachResponse\.acknowledgement/, /baseCoachResponse\.interpretation/, /coachResponse\.cue/,
      /coachResponse\.preCommitment/, /coachResponse\.commitmentAnswer/,
      /weeklyStory\.happened/, /weeklyStory\.means/, /weeklyStory\.staying/, /weeklyStory\.watching/,
    ]) {
      expect(CODE).not.toMatch(gone);
    }
  });

  test('the method link lives once, on the decision; history lives once, under Plan ahead', () => {
    expect((CODE.match(/navigate\('Methodology'/g) || []).length).toBe(1);
    expect((CODE.match(/navigate\('CoachHeldHistory'\)/g) || []).length).toBe(1);
    expect(CODE).not.toMatch(/See all weeks/);
    expect(CODE).not.toMatch(/See how Precision Coaching decides/);
  });
});

describe('rows that take you somewhere are the shared row', () => {
  test('Plan ahead is hairline NavRows on the page, no amber tile', () => {
    const r = renderBlock();
    const plan = r.slice(r.indexOf('<SectionLabel variant="title" heading>Plan ahead</SectionLabel>'), r.indexOf('title="Done"'));
    expect((plan.match(/<NavRow\b/g) || []).length).toBe(3);
    expect(plan).toMatch(/label="Plan next week's meals"/);
    // RE-PINNED (LOC-978, render pass 2): the history row takes its name from the one constant the screen it opens uses.
    expect(plan).toMatch(/label=\{COACHING_HISTORY_TITLE\}/);
    expect(plan).not.toMatch(/label="Past decisions"/);
    expect(plan).toMatch(/\{greatWeek \? \(\s*<NavRow/);
    expect(plan).not.toMatch(/SettingRow|icon=/);
    expect(CODE).not.toMatch(/SettingRow/);
  });
});
