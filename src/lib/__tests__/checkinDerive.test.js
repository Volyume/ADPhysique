// RE-POINTED (lead ruling 2026-12-24): check-in text says "workout", not "session"; the wording pins below follow.
/**
 * checkinDerive — pure display-tier derivations for the weekly check-in. These
 * are pre-selected verdicts the user always sees and can override; NOT the ED
 * safety system. Tests lock the verdict thresholds and the date/text helpers.
 */
import {
  formatWeekRange,
  hasLoggedToday,
  earliestWeightTs,
  deriveTrainingPerformance,
  deriveCalsAdherence,
  stripAutoNotes,
} from '../checkinDerive';
import { todayLocalKey, parseLocalDay } from '../dayKey';

describe('formatWeekRange', () => {
  test('spans Monday to the following Sunday', () => {
    const mon = parseLocalDay('2026-06-15'); // a Monday
    expect(formatWeekRange(mon)).toBe('Mon 15 Jun – Sun 21 Jun');
  });
});

describe('hasLoggedToday', () => {
  test('false for empty or missing input', () => {
    expect(hasLoggedToday(null)).toBe(false);
    expect(hasLoggedToday([])).toBe(false);
  });

  test('true when a weight is stamped with the local today', () => {
    const todayMs = parseLocalDay(todayLocalKey()).getTime() + 9 * 3600000; // 9am today
    expect(hasLoggedToday([{ loggedAt: todayMs }])).toBe(true);
  });

  test('false when the only weight is from another day', () => {
    const longAgo = parseLocalDay('2020-01-01').getTime();
    expect(hasLoggedToday([{ logged_at: longAgo }])).toBe(false);
  });
});

describe('earliestWeightTs', () => {
  test('null with no weights', () => {
    expect(earliestWeightTs([])).toBeNull();
    expect(earliestWeightTs(null)).toBeNull();
  });

  test('returns the smallest valid timestamp across field shapes', () => {
    expect(earliestWeightTs([
      { loggedAt: 3000 },
      { logged_at: 1000 },
      { loggedAt: 2000 },
    ])).toBe(1000);
  });
});

describe('deriveTrainingPerformance', () => {
  test('null with no plan or no completed sessions', () => {
    expect(deriveTrainingPerformance({ completed: 0, planned: 4 })).toBeNull();
    expect(deriveTrainingPerformance({ completed: 3, planned: 0 })).toBeNull();
  });

  test('dropped when fewer than half the sessions were done', () => {
    expect(deriveTrainingPerformance({ completed: 1, planned: 4, prs: 0, volDeltaPct: 0 })).toBe('dropped');
  });

  test('exceeded on a full plan with a PR or clearly more volume', () => {
    expect(deriveTrainingPerformance({ completed: 4, planned: 4, prs: 1, volDeltaPct: null })).toBe('exceeded');
    expect(deriveTrainingPerformance({ completed: 4, planned: 4, prs: 0, volDeltaPct: 0.05 })).toBe('exceeded');
  });

  test('struggled when volume fell away even on a near-full plan', () => {
    expect(deriveTrainingPerformance({ completed: 4, planned: 4, prs: 0, volDeltaPct: -0.10 })).toBe('struggled');
  });

  test('hit when on plan and holding', () => {
    expect(deriveTrainingPerformance({ completed: 4, planned: 4, prs: 0, volDeltaPct: 0 })).toBe('hit');
    expect(deriveTrainingPerformance({ completed: 9, planned: 10, prs: 0, volDeltaPct: 0 })).toBe('hit');
  });

  test('struggled as the mid-range fallback', () => {
    expect(deriveTrainingPerformance({ completed: 3, planned: 4, prs: 0, volDeltaPct: 0 })).toBe('struggled');
  });
});

describe('deriveCalsAdherence', () => {
  test('null without a target or any logged day', () => {
    expect(deriveCalsAdherence({ rollups: [{ kcal_total: 2000 }], targetKcal: 0 })).toBeNull();
    expect(deriveCalsAdherence({ rollups: [], targetKcal: 2000 })).toBeNull();
    expect(deriveCalsAdherence({ rollups: [{ kcal_total: 0 }], targetKcal: 2000 })).toBeNull();
  });

  test('ignores NaN/zero days when averaging', () => {
    // Only the 2000 day counts -> exactly on target -> yes.
    expect(deriveCalsAdherence({
      rollups: [{ kcal_total: NaN }, { kcal_total: 0 }, { kcal_total: 2000 }],
      targetKcal: 2000,
    })).toBe('yes');
  });

  test('yes within 10% of target, no beyond it', () => {
    expect(deriveCalsAdherence({ rollups: [{ kcal_total: 2180 }], targetKcal: 2000 })).toBe('yes'); // +9%
    expect(deriveCalsAdherence({ rollups: [{ kcal_total: 2300 }], targetKcal: 2000 })).toBe('no');  // +15%
  });
});

describe('stripAutoNotes', () => {
  test('returns empty for falsy input', () => {
    expect(stripAutoNotes('')).toBe('');
    expect(stripAutoNotes(null)).toBe('');
  });

  test('removes the appended joint and sore lines, keeping the user note', () => {
    const raw = 'Felt strong this week. Joint pain flagged this week. Sore: quads, glutes.';
    expect(stripAutoNotes(raw)).toBe('Felt strong this week.');
  });

  test('collapses whitespace from a note that was only auto-lines', () => {
    expect(stripAutoNotes('Joint pain flagged this week. Sore: back.')).toBe('');
  });
});

// LOC-866 (F-078, F-080): the quick check-in's plain sentences. Each of these did
// not exist before: the rows said a hedged phrase ("a lighter week than planned or
// last week", "looks like you beat your targets"), the footnote joined two
// fragments with a comma ("From your logged sessions: 3 of 4, from your diary: 0
// of 7 days logged"), and the weight row built its own string.
describe('quick check-in sentences (F-078, F-080)', () => {
  const {
    trainingSummarySentence, trainingSummaryPhrase, weightSummaryLine, coverageSentence, THIN_DIARY_EAT_HINT, thinDiaryEatHint,
  } = require('../checkinDerive');

  test('Training says what was trained against what was planned, then the verdict in plain words', () => {
    expect(trainingSummarySentence({ completed: 2, planned: 4, performance: 'struggled' }))
      .toBe('You did 2 of 4 planned workouts, a lighter week than planned.');
    expect(trainingSummarySentence({ completed: 4, planned: 4, performance: 'exceeded' }))
      .toBe('You did 4 of 4 planned workouts, ahead of your targets.');
    expect(trainingSummarySentence({ completed: 1, planned: 1, performance: 'hit' }))
      .toBe('You did 1 of 1 planned workout, on track with your plan.');
    expect(trainingSummarySentence({ completed: 1, planned: 4, performance: 'dropped' }))
      .toBe('You did 1 of 4 planned workouts, well under what you planned.');
  });

  test('it never uses a guess phrase', () => {
    for (const performance of ['exceeded', 'hit', 'struggled', 'dropped']) {
      const s = trainingSummarySentence({ completed: 3, planned: 4, performance });
      expect(s).not.toMatch(/looks like|or last week/i);
      expect(s).not.toMatch(/—/);
    }
  });

  test('without a plan it says what was logged, and with only a verdict it says one short sentence', () => {
    expect(trainingSummarySentence({ completed: 3, planned: 0, performance: null })).toBe('You did 3 workouts this week.');
    expect(trainingSummarySentence({ performance: 'struggled' })).toBe('A lighter week than planned.');
    expect(trainingSummarySentence({})).toBeNull();
  });

  // LOC-978 (render pass 2, K2): the summary row's value is one short muted line. The approved check-in
  // (src/preview/b/coach/data.js CHECKIN.summary) says ['Training', 'a lighter week than planned or last week'].
  // The 66-character sentence wrapped to two lines at 412 wide. Written to fail on the sentence: the phrase
  // function did not exist, and the row value was trainingSummarySentence.
  test('the Training row value is the verdict alone, one short phrase, as approved', () => {
    expect(trainingSummaryPhrase({ completed: 2, planned: 4, performance: 'struggled' }))
      .toBe('a lighter week than planned or last week');
    expect(trainingSummaryPhrase({ completed: 4, planned: 4, performance: 'exceeded' })).toBe('ahead of your targets');
    expect(trainingSummaryPhrase({ completed: 1, planned: 1, performance: 'hit' })).toBe('on track with your plan');
    expect(trainingSummaryPhrase({ completed: 1, planned: 4, performance: 'dropped' })).toBe('well under what you planned');
  });

  test('the phrase never repeats the counts (the footnote carries them) and fits one line at 412 wide', () => {
    // About 270 px of value room at 412 wide; the approved phrase is the longest and must stay under the sentence.
    for (const performance of ['exceeded', 'hit', 'struggled', 'dropped']) {
      const s = trainingSummaryPhrase({ completed: 3, planned: 4, performance });
      expect(s).not.toMatch(/\d/);
      expect(s).not.toMatch(/—/);
      expect(s.length).toBeLessThanOrEqual(41);
      expect(s.length).toBeLessThan(trainingSummarySentence({ completed: 3, planned: 4, performance }).length);
    }
  });

  test('with no verdict it names the logged count in a few words, and with nothing it is null', () => {
    expect(trainingSummaryPhrase({ completed: 3, planned: 4, performance: null })).toBe('3 of 4 planned workouts');
    expect(trainingSummaryPhrase({ completed: 3, planned: 0, performance: null })).toBe('3 workouts this week');
    expect(trainingSummaryPhrase({ completed: 0, planned: 4, performance: null })).toBeNull();
    expect(trainingSummaryPhrase({})).toBeNull();
  });

  test('Weight is one line: days logged and the trend once, the trend dropped when withheld', () => {
    expect(weightSummaryLine({ days: 5, trendText: '80 kg' })).toBe('5 days logged · trend 80 kg');
    expect(weightSummaryLine({ days: 1, trendText: null })).toBe('1 day logged');
    expect(weightSummaryLine({ days: 5, trendText: '80 kg' }).match(/trend/g)).toHaveLength(1);
  });

  test('the footnote is one sentence with a noun for every count', () => {
    expect(coverageSentence({ completed: 3, planned: 4, diaryDays: 0 }))
      .toBe('Based on 3 of 4 planned workouts and 0 of 7 days in your diary this week.');
    expect(coverageSentence({ completed: 1, planned: 1, diaryDays: 5 }))
      .toBe('Based on 1 of 1 planned workout and 5 of 7 days in your diary this week.');
    expect(coverageSentence({ completed: 3, planned: 4 })).toBe('Based on 3 of 4 planned workouts.');
    expect(coverageSentence({ diaryDays: 2 })).toBe('Based on 2 of 7 days in your diary this week.');
    expect(coverageSentence({})).toBe('Filled in from what you have logged this week.');
    for (const s of [coverageSentence({ completed: 3, planned: 4, diaryDays: 0 }), THIN_DIARY_EAT_HINT]) {
      expect(s).not.toMatch(/,\s*from your|—/);
    }
  });

  test('the eating question hint with no known day count gives the reason and no figure', () => {
    expect(THIN_DIARY_EAT_HINT).not.toMatch(/\d/);
    expect(THIN_DIARY_EAT_HINT).toMatch(/your answer is what your coach reads/);
    expect(thinDiaryEatHint(null)).toBe(THIN_DIARY_EAT_HINT);
    expect(thinDiaryEatHint(undefined)).toBe(THIN_DIARY_EAT_HINT);
  });

  // LOC-978 (render pass 2, K2): the approved check-in keeps the diary's figure in the hint.
  test('K2: the eating hint says the diary count as the approved check-in does, "1 of the last 7 days"', () => {
    expect(thinDiaryEatHint(1)).toBe('Your diary has 1 of the last 7 days, which is too few to judge your week. Your answer is what your coach reads.');
    expect(thinDiaryEatHint(0)).toMatch(/^Your diary has 0 of the last 7 days, /);
    expect(thinDiaryEatHint(4)).toMatch(/^Your diary has 4 of the last 7 days, /);
    expect(thinDiaryEatHint(1)).not.toMatch(/—/);
  });
});
