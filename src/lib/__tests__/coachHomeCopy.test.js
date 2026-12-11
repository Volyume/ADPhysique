/**
 * coachHomeCopy (LOC-742 Step 8): the redesigned Coach home's words and small
 * decisions. Pins the Progress row's fail-closed line (S15), the limitations
 * line (S7), the week range, and the status block.
 *
 * RE-PINNED (LOC-866, LOC-855 piece 9, F-069 and owner brief section 7): the status block used to state
 * no verdict. The approved Coach picture reads "Current training status / Training on track / Latest weekly
 * review", so the block now reads a verdict from the saved decision, and still states none whenever the
 * state is not known to be clear (calm mode, open ED flag, positive screening score, failed read).
 */
const {
  progressRowDetail, limitationsLine, reviewDateLabel, buildCoachHomeCopy,
  trainingVerdict, decisionVerdictLine, checkinDueLine,
  PROGRESS_ROW_OPEN, PROGRESS_ROW_QUIET, PROFILE_ROW_SUB, REVIEW_BUTTON_LABEL,
} = require('../coachHomeCopy');

describe('progressRowDetail fails closed', () => {
  test('only a known, clear state names body and photos', () => {
    expect(progressRowDetail({ known: true, suppressed: false })).toBe(PROGRESS_ROW_OPEN);
    expect(PROGRESS_ROW_OPEN).toBe('Training, body, photos and recovery');
  });
  test.each([
    ['suppressed (calm, open flag, positive screening, failed read)', { known: true, suppressed: true }],
    ['not yet known', { known: false, suppressed: false }],
    ['neither known nor clear', { known: false, suppressed: true }],
  ])('%s: the quiet line, with neither "body" nor "photos"', (_n, state) => {
    const line = progressRowDetail(state);
    expect(line).toBe(PROGRESS_ROW_QUIET);
    expect(line).not.toMatch(/body|photos/i);
  });
});

describe('limitationsLine (S7)', () => {
  test('drawn only when one or more is recorded', () => {
    expect(limitationsLine(0)).toBeNull();
    expect(limitationsLine(null)).toBeNull();
    expect(limitationsLine(undefined)).toBeNull();
    expect(limitationsLine(NaN)).toBeNull();
    expect(limitationsLine(1)).toBe('1 limitation applied');
    expect(limitationsLine(3)).toBe('3 limitations applied');
  });
});

describe('reviewDateLabel and the status block', () => {
  const NOON = (y, m, d) => new Date(y, m, d, 12).getTime();
  // LOC-978 (render pass 2, C2): approved STATUS.sub reads W.LAST_REVIEW_TEXT, LAST_REVIEW_AT = the day after the
  // reviewed week closed (the day the review ran): "16 Nov" for the week 9 to 15 Nov. The date is the stored row's
  // created_at, not a day derived from the week; the earlier version printed the week's Sunday, "15 Nov".
  test('C2: a review reads the one date it was made on, "16 Nov", never a range and never the week\'s Sunday', () => {
    expect(reviewDateLabel(NOON(2026, 10, 16), NOON(2026, 11, 5))).toBe('16 Nov');
  });
  test('the date is the stored time, not the week: a review made late in the week reads that day', () => {
    expect(reviewDateLabel(new Date(2026, 10, 19, 21, 30).getTime(), NOON(2026, 11, 5))).toBe('19 Nov');
  });
  test('a review is never dated in the future: a clock set back caps it at today', () => {
    expect(reviewDateLabel(NOON(2026, 11, 20), NOON(2026, 11, 5))).toBe('5 Dec');
  });
  test('a clock change does not move the date (UK 25 Oct 2026, clocks back)', () => {
    expect(reviewDateLabel(new Date(2026, 9, 26, 0, 30).getTime(), NOON(2026, 11, 5))).toBe('26 Oct');
  });
  test('no usable time gives null, and it is not made up from the week', () => {
    expect(reviewDateLabel(null)).toBeNull();
    expect(reviewDateLabel(undefined)).toBeNull();
    expect(reviewDateLabel(0)).toBeNull();
    expect(reviewDateLabel('x')).toBeNull();
    expect(buildCoachHomeCopy({ weekStart: new Date(2026, 10, 9).getTime() }, { suppressed: false }).sub).toBe('Latest weekly review');
  });
  const WEEK = new Date(2026, 10, 9).getTime();
  const MADE = NOON(2026, 10, 16);
  const NOW = NOON(2026, 11, 5);
  test('F-069, C2: a clear state reads the approved status: one overline, the verdict, "Latest weekly review" and one date', () => {
    const copy = buildCoachHomeCopy({ weekStart: WEEK, createdAt: MADE }, { suppressed: false, now: NOW });
    expect(copy.eyebrow).toBe('Current training status');
    expect(copy.title).toBe('Training on track');
    expect(copy.sub).toBe('Latest weekly review · 16 Nov');
    expect(copy.sub).not.toMatch(/–/);
    expect(copy.action).toBe('View coaching review');
  });
  test('F-069: the heading is printed once, never "Coaching review" then "Latest weekly review"', () => {
    for (const opts of [{ suppressed: false }, { suppressed: true }, undefined]) {
      const copy = buildCoachHomeCopy({ weekStart: WEEK }, opts);
      expect(`${copy.eyebrow}|${copy.title}`).not.toMatch(/Coaching review/);
      expect(copy.eyebrow).not.toBe(copy.title);
    }
  });
  test('a decision that asks for a recovery week or lighter training says so, not "on track"', () => {
    expect(buildCoachHomeCopy({ weekStart: WEEK, deloadSuggested: true }, { suppressed: false }).title).toBe('Recovery week suggested');
    expect(buildCoachHomeCopy({ weekStart: WEEK, adjustments: { training: { signal: 'reduce' } } }, { suppressed: false }).title).toBe('Lighter training suggested');
  });
  test('fails closed: suppressed, unknown (the default) and an ED lockout state no verdict about training', () => {
    const neutral = [
      buildCoachHomeCopy({ weekStart: WEEK }),
      buildCoachHomeCopy({ weekStart: WEEK }, { suppressed: true }),
      buildCoachHomeCopy({ weekStart: WEEK, heldDecisions: [{ type: 'ed_pattern_lockout' }] }, { suppressed: false }),
    ];
    for (const copy of neutral) {
      expect(copy.title).toBe('Latest weekly review');
      expect(copy.eyebrow).toBe('Coaching');
      expect(JSON.stringify(copy)).not.toMatch(/on track|off track|behind|ahead|lighter|recovery week/i);
    }
    expect(trainingVerdict(null)).toBeNull();
  });
  test('no review yet: a plain line, no date, the button still opens the current week', () => {
    const copy = buildCoachHomeCopy(null, { suppressed: false });
    expect(copy.title).toBe('No weekly review yet');
    expect(copy.action).toBe(REVIEW_BUTTON_LABEL);
  });
  test('F-069: the decision row says whether the plan changed, and nothing when suppressed', () => {
    expect(decisionVerdictLine({ volumeSignal: 0, adjustments: { calories: null } }, { suppressed: false })).toBe('No changes this week');
    expect(decisionVerdictLine({ volumeSignal: 1, adjustments: { calories: null } }, { suppressed: false })).toBe('Training adjusted');
    expect(decisionVerdictLine({ volumeSignal: 0, adjustments: { calories: { change: -150 } } }, { suppressed: false })).toBe('Calories adjusted');
    expect(decisionVerdictLine({ volumeSignal: 0, adjustments: { calories: { change: 0 } } }, { suppressed: false })).toBe('No changes this week');
    expect(decisionVerdictLine({ volumeSignal: -1, adjustments: { calories: { change: 100 } } }, { suppressed: false })).toBe('Calories and training adjusted');
    expect(decisionVerdictLine({ volumeSignal: 1, adjustments: { calories: { change: 100 } } })).toBeNull();
    expect(decisionVerdictLine(null, { suppressed: false })).toBeNull();
  });
  test('F-069: the check-in row names its real due day', () => {
    const now = new Date(2026, 11, 1, 9).getTime();
    expect(checkinDueLine(new Date(2026, 11, 6), now)).toBe('Due in 5 days');
    expect(checkinDueLine(new Date(2026, 11, 2), now)).toBe('Due tomorrow');
    expect(checkinDueLine(new Date(2026, 11, 1), now)).toBe('Due today');
    expect(checkinDueLine(null, now)).toBeNull();
  });
  test('C2 and the decision: the row lines and the history name are the approved words, in one place', () => {
    const { YOUR_WEEK_ROW_SUB, TARGETS_ROW_SUB, GOAL_LOCK_ROW_SUB, WELLBEING_ROW_SUB, COACHING_HISTORY_TITLE } = require('../coachHomeCopy');
    expect(YOUR_WEEK_ROW_SUB).toBe("Your training, eating, weigh-ins and your coach's decision, in one place.");
    expect(TARGETS_ROW_SUB).toBe('Your daily calories, protein, carbs and fat, and why they are set where they are.');
    expect(GOAL_LOCK_ROW_SUB).toBe('Set the conservative limit for cutting goals.');
    expect(WELLBEING_ROW_SUB).toBe('Update the questions behind your safety checks.');
    expect(COACHING_HISTORY_TITLE).toBe('Coaching history');
    for (const t of [YOUR_WEEK_ROW_SUB, TARGETS_ROW_SUB, GOAL_LOCK_ROW_SUB, WELLBEING_ROW_SUB]) expect(t).not.toContain('—');
  });
  test('the profile line is neutral (S8)', () => {
    expect(PROFILE_ROW_SUB).toBe('Account, settings and privacy');
  });
  test('no em dash in any user-facing line', () => {
    const all = [PROGRESS_ROW_OPEN, PROGRESS_ROW_QUIET, PROFILE_ROW_SUB, REVIEW_BUTTON_LABEL, JSON.stringify(buildCoachHomeCopy({ weekStart: 1 }))];
    for (const t of all) expect(t).not.toContain('—');
  });
});
