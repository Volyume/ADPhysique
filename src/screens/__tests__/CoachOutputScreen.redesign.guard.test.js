/**
 * Owner order 19 Dec 2026: re-pointed for the decision panel's label above the panel and its buttons under it.
 *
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
      // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md;
      // lead review: the heading names safety blocks when they show).
      at('<SectionLabel variant="title" heading>{heldSectionLabel(shownHeldDecisions)}</SectionLabel>'),
      at('<SectionLabel variant="title" heading>Your week</SectionLabel>'),
      at('<SectionLabel variant="title" heading>Next</SectionLabel>'),
      at('<SectionLabel variant="title" heading>Plan ahead</SectionLabel>'),
      at('title="Done"'),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test('the safety blocks stay directly under the decision, never collapsed', () => {
    const r = renderBlock();
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(r.indexOf('<RapidLossAlert />')).toBeLessThan(r.indexOf('<SectionLabel variant="title" heading>{heldSectionLabel(shownHeldDecisions)}</SectionLabel>'));
    expect(r.indexOf('zones.dietBreakInSafety ? dietBreakCardEl : null')).toBeLessThan(r.indexOf('<SectionLabel variant="title" heading>Your week</SectionLabel>'));
  });

  test('the held section heading says what is actually in it', () => {
    const SRC = require('fs').readFileSync(require('path').resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');
    const fn = SRC.slice(SRC.indexOf('export function heldSectionLabel('), SRC.indexOf('function HeldDecisionsCard('));
    expect(fn).toContain("if (safety && holds) return 'Safety checks, and what stays the same';");
    expect(fn).toContain("if (safety) return 'Safety checks';");
    expect(fn).toContain("return 'What stays the same';");
    expect(SRC).toContain("const SAFETY_DECISION_TYPES = ['ed_pattern_lockout', 'ed_pattern_cleared', 'rapid_loss_corrected'];");
  });
});

describe('one loud line', () => {
  test('no heading style of the screen\'s own is left: titles are Type roles, the decision title is a section title', () => {
    // RE-PINNED (LOC-866, F-135): there is no h2 (or h3) style on the screen any more; the decision
    // title is Type role "section" (18 semibold) in the panel, and every other title is the same role.
    expect(CODE).not.toMatch(/type\.h[123]\b|\.\.\.t\.type/);
    // RE-PINNED (founder ruling 24 Dec 2026): on target is judged on the review as shown, which has no such verdict while a deficit is held.
    expect(CODE).toMatch(/<DecisionPanel\s+title=\{shownHeldDecisions\.length === 0 && trendInBand\(shown\.trend\)/);
    expect(CODE).not.toMatch(/trendInBand\((output\??\.)?trend\)/);
    expect(fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'coachOutput', 'CoachOutputCards.js'), 'utf8')).toMatch(/<Type role="section" accessibilityRole="header"/);
  });
});

describe('each fact once', () => {
  test('the retired narrators are not rendered on this screen', () => {
    for (const gone of [
      /<StatChip\b/, /<LedgerCard\b/, /<WhyBlock\b/, /buildOffItems\(/, /buildFocus\(/,
      /coachResponse\.acknowledgement/, /baseCoachResponse\.interpretation/,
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
    // RE-PINNED 25 Dec 2026 (the weekly share): the share row is on every reviewed week; the great-week condition is on
    // the recap's row in the sheet it opens (ShareCard.recapOfferAndOptIn.guard.test.js).
    expect(plan).toMatch(/<NavRow\s+label="Share this week"/);
    expect(plan).not.toMatch(/SettingRow|icon=/);
    expect(CODE).not.toMatch(/SettingRow/);
  });
});
