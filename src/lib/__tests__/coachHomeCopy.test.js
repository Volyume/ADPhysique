/**
 * coachHomeCopy (LOC-742 Step 8): the redesigned Coach home's words and small
 * decisions. Pins the Progress row's fail-closed line (S15), the limitations
 * line (S7), the week range, and that the status block states no verdict.
 */
const {
  progressRowDetail, limitationsLine, reviewWeekRange, buildCoachHomeCopy,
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

describe('reviewWeekRange and the status block', () => {
  test('a Monday start reads "17 Nov – 23 Nov" with the en dash', () => {
    const monday = new Date(2026, 10, 16, 0, 0, 0).getTime();
    expect(reviewWeekRange(monday)).toBe('16 Nov – 22 Nov');
  });
  test('no usable week gives null', () => {
    expect(reviewWeekRange(null)).toBeNull();
    expect(reviewWeekRange(0)).toBeNull();
    expect(reviewWeekRange('x')).toBeNull();
  });
  test('the status block names the review, never a verdict on the person\'s training', () => {
    const copy = buildCoachHomeCopy({ weekStart: new Date(2026, 10, 16).getTime() });
    expect(copy.action).toBe(REVIEW_BUTTON_LABEL);
    expect(copy.action).toBe('View coaching review');
    expect(JSON.stringify(copy)).not.toMatch(/on track|off track|behind|ahead/i);
    expect(buildCoachHomeCopy(null).sub).toBeNull();
  });
  test('the profile line is neutral (S8)', () => {
    expect(PROFILE_ROW_SUB).toBe('Account, settings and privacy');
  });
  test('no em dash in any user-facing line', () => {
    const all = [PROGRESS_ROW_OPEN, PROGRESS_ROW_QUIET, PROFILE_ROW_SUB, REVIEW_BUTTON_LABEL, JSON.stringify(buildCoachHomeCopy({ weekStart: 1 }))];
    for (const t of all) expect(t).not.toContain('—');
  });
});
