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
  limitationsLine, reviewDateLabel, buildCoachHomeCopy,
  trainingVerdict, decisionVerdictLine, checkinDueLine,
  PROFILE_ROW_SUB, REVIEW_BUTTON_LABEL,
} = require('../coachHomeCopy');

describe('LOC-1118 (R171, R230): Coach holds no Progress shortcut', () => {
  test('the Progress row and its constants are gone from the copy module', () => {
    const copy = require('../coachHomeCopy');
    for (const name of ['progressRowDetail', 'PROGRESS_ROW_LABEL', 'PROGRESS_ROW_OPEN', 'PROGRESS_ROW_QUIET', 'PROGRESS_TARGET', 'PROGRESS_TAB_ROUTE']) {
      expect(copy[name]).toBeUndefined();
    }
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
    // RE-PINNED (F-071, LOC-1218): "adjusted" is said only of an applied change.
    const applied = (keys) => ({ appliedAdjustments: Object.fromEntries(keys.map((k) => [k, { at: 1 }])) });
    expect(decisionVerdictLine({ volumeSignal: 0, adjustments: { calories: null } }, { suppressed: false })).toBe('No changes this week');
    expect(decisionVerdictLine({ volumeSignal: 1, adjustments: { calories: null }, ...applied(['training']) }, { suppressed: false })).toBe('Training adjusted');
    expect(decisionVerdictLine({ volumeSignal: 0, adjustments: { calories: { change: -150 } }, ...applied(['calories']) }, { suppressed: false })).toBe('Calories adjusted');
    expect(decisionVerdictLine({ volumeSignal: 0, adjustments: { calories: { change: 0 } } }, { suppressed: false })).toBe('No changes this week');
    expect(decisionVerdictLine({ volumeSignal: -1, adjustments: { calories: { change: 100 } }, ...applied(['training', 'calories']) }, { suppressed: false })).toBe('Calories and training adjusted');
    expect(decisionVerdictLine({ volumeSignal: 1, adjustments: { calories: { change: 100 } } })).toBeNull();
    expect(decisionVerdictLine(null, { suppressed: false })).toBeNull();
  });
  // F-071 (owner answer 11 Dec 2026, LOC-876 gap-list: "The pending decision stays surfaced until applied
  // or dismissed"). Before LOC-1218 the line said "Calories adjusted" for a change nobody applied.
  test('F-071: a change waiting for its Apply says so until it is applied or turned down', () => {
    const week = { weekStart: 1000, volumeSignal: 0, adjustments: { calories: { change: -150 } } };
    // RE-PINNED (LOC-1218 review): "waiting" is only what the decision screen offered an Apply for.
    const open = { suppressed: false, offered: ['calories'] };
    expect(decisionVerdictLine(week, open)).toBe('A change is ready to apply');
    expect(decisionVerdictLine({ ...week, volumeSignal: 1 }, { ...open, offered: ['training', 'calories'] })).toBe('Changes are ready to apply');
    expect(decisionVerdictLine({ ...week, volumeSignal: 1, appliedAdjustments: { training: {} } }, open)).toBe('A change is ready to apply');
    expect(decisionVerdictLine({ ...week, appliedAdjustments: { calories: {} } }, open)).toBe('Calories adjusted');
    expect(decisionVerdictLine({ ...week, adjustments: { calories: { change: -150, applied: true } } }, open)).toBe('Calories adjusted');
    expect(decisionVerdictLine({ ...week, declinedAdjustments: { calories: {} } }, open)).toBe('No changes this week');
    expect(decisionVerdictLine({ ...week, dietBreakSuggested: true }, { ...open, offered: ['calories', 'dietBreak'] })).toBe('Changes are ready to apply');
    expect(decisionVerdictLine({ ...week, deloadSuggested: true, volumeSignal: 1, appliedAdjustments: { deload: {}, calories: {} } }, open))
      .toBe('Calories and training adjusted');
    // Manual mode has no Apply, so nothing is "ready to apply"; an older decision is never resurrected.
    expect(decisionVerdictLine(week, { ...open, autonomy: 'manual' })).toBe('A change is suggested');
    expect(decisionVerdictLine(week, { ...open, liveWeekStartMs: 1000 + 8 * 86400000 })).toBe('A change is suggested');
    // Calm mode and an open ED flag keep the line empty, pending or not.
    expect(decisionVerdictLine(week, { ...open, suppressed: true })).toBeNull();
  });
  // LOC-1218 review (reviewer-opus-1, 16 Dec): the line called changes "ready to apply" that the screen
  // drew no Apply for. Each case below failed on b23f71c51.
  test('F-071: a change the screen does not offer an Apply for is never "ready to apply"', () => {
    const week = { weekStart: 1000, volumeSignal: 0, adjustments: { calories: { change: -150 } } };
    const open = { suppressed: false };
    // A calorie change held at the floor: the screen offers no Apply, so it is not waiting.
    expect(decisionVerdictLine(week, { ...open, offered: [] })).toBe('A change is suggested');
    // No offer recorded yet (the screen has not drawn this decision): nothing is claimed as waiting.
    expect(decisionVerdictLine(week, open)).toBe('A change is suggested');
    // The new planner's own +1 climb draws no Apply.
    const climb = { weekStart: 1000, volumeSignal: 1, adjustments: { calories: null } };
    expect(decisionVerdictLine(climb, { ...open, offered: [] })).toBe('A change is suggested');
    // A new-planner hold the card does offer (signal 0) waits for its Apply.
    const hold = { weekStart: 1000, volumeSignal: 0, adjustments: { calories: null } };
    expect(decisionVerdictLine(hold, { ...open, offered: ['training'] })).toBe('A change is ready to apply');
    // A training change turned down with "Keep as is" is no longer waiting.
    expect(decisionVerdictLine({ ...climb, declinedAdjustments: { training: {} } }, { ...open, offered: ['training'] })).toBe('No changes this week');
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
    // LOC-1118 (R173, R232): one short line each, the long frame sentences are not restored.
    expect(YOUR_WEEK_ROW_SUB).toBe('Training, eating and weigh-ins in one place.');
    expect(TARGETS_ROW_SUB).toBe('Calories, protein, carbs and fat.');
    expect(GOAL_LOCK_ROW_SUB).toBe('Holds your calories if a cut gets too fast.');
    expect(WELLBEING_ROW_SUB).toBe('Update your answers.');
    for (const t of [YOUR_WEEK_ROW_SUB, TARGETS_ROW_SUB, GOAL_LOCK_ROW_SUB, WELLBEING_ROW_SUB]) expect(t.length).toBeLessThanOrEqual(50);
    expect(COACHING_HISTORY_TITLE).toBe('Coaching history');
    for (const t of [YOUR_WEEK_ROW_SUB, TARGETS_ROW_SUB, GOAL_LOCK_ROW_SUB, WELLBEING_ROW_SUB]) expect(t).not.toContain('—');
  });
  test('the profile line is neutral (S8)', () => {
    expect(PROFILE_ROW_SUB).toBe('Account, settings and privacy');
  });
  test('no em dash in any user-facing line', () => {
    const all = [PROFILE_ROW_SUB, REVIEW_BUTTON_LABEL, JSON.stringify(buildCoachHomeCopy({ weekStart: 1 }))];
    for (const t of all) expect(t).not.toContain('—');
  });
});
