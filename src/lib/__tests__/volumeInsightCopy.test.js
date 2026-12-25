/**
 * volumeInsightCopy -- pure judgement -> text for the Workout Summary's
 * per-muscle volume rows.
 *
 * RE-PINNED under D219 lane A5 (design 5.3, register D219): the suite used to
 * hold the DIRECTION of the old status guidance ("an over-ceiling row must never
 * tell a lifter to add sets"), because the copy came from the engine's landmark
 * status ("Near the limit", "Too much"). The copy now comes from the one
 * judgement every surface shares (volumeJudgement.judgeWeek), and no line
 * instructs in either direction (D204). This suite pins:
 *   - the at-a-glance line: the set count, "27 sets" (LOC-868 F-212: the band's
 *     word is the row's status and is printed once, by the status, never again
 *     in this line);
 *   - the explanation behind a tap: the reason for a raised muscle ("Biceps are
 *     your focus this block. 27 sets a week is the higher range for a focus (20 to 30)."), the
 *     evidence sentence for the band, the plan target only when the week is above
 *     it;
 *   - nothing blames, nothing instructs, no em dash, at any total for any role.
 */
import { getVolumeInsight, getVolumeWhy } from '../volumeInsightCopy';
import { judgeWeek } from '../volumeJudgement';

const NEVER = /\b(too much|near the limit|overtrain(ed|ing)?|junk|cut back|you should|reduce your|train more|train less|add (a couple of )?sets|drop (a few )?sets|ease off)\b/i;

describe('getVolumeInsight', () => {
  test('returns null for no judgement', () => {
    expect(getVolumeInsight(null)).toBeNull();
    expect(getVolumeInsight(undefined)).toBeNull();
  });

  // LOC-868 F-212: the band's word is the row's status, printed once beside the
  // muscle's name; the line under it states the count and never repeats the word
  // ("Focus range" under a "Focus range" badge). It failed before: the line read
  // "27 sets · Higher range for a focus".
  test('rounds the set count and states the count only, for any role', () => {
    expect(getVolumeInsight(judgeWeek({ muscle: 'biceps', sets: 12.4, role: 'standard' }))).toBe('12 sets');
    expect(getVolumeInsight(judgeWeek({ muscle: 'biceps', sets: 1, role: 'standard' }))).toBe('1 set');
    expect(getVolumeInsight(judgeWeek({ muscle: 'biceps', sets: 27, role: 'focus' }))).toBe('27 sets');
    expect(getVolumeInsight(judgeWeek({ muscle: 'biceps', sets: 27, role: 'standard' }))).toBe('27 sets');
  });

  test('the line never carries the band word the status already prints, at any total or role', () => {
    for (const role of ['focus', 'raised', 'standard', 'maintenance']) {
      for (const n of [0, 4, 8, 14, 24, 35, 50]) {
        const judgement = judgeWeek({ muscle: 'chest', sets: n, role });
        const line = getVolumeInsight(judgement);
        if (judgement.label) expect(line).not.toContain(judgement.label); // the lowest band has no word
        expect(line).not.toMatch(NEVER);
        expect(line).not.toMatch(/\b(\w+)\s+\1\b/i);
      }
    }
  });

  test('the band word is still the judgement\'s own, said once by the status', () => {
    const words = [0, 4, 8, 14, 24, 35, 50].map((n) => judgeWeek({ muscle: 'chest', sets: n, role: 'standard' }).label);
    expect(words).toEqual([
      '',
      'Holds your size',
      'Holds your size, some growth',
      'Usual range for growth',
      'Above the usual range',
      'Close to the upper limit',
      'More than needed',
    ]);
    for (const w of words) expect(w).not.toMatch(NEVER);
  });
});

describe('getVolumeWhy', () => {
  test('returns null for no judgement, or one with nothing to say', () => {
    expect(getVolumeWhy(null)).toBeNull();
    expect(getVolumeWhy({ why: [] })).toBeNull();
    expect(getVolumeWhy({})).toBeNull();
  });

  test('a muscle the plan raised: the reason, then the evidence sentence', () => {
    const why = getVolumeWhy(judgeWeek({ muscle: 'biceps', sets: 27, role: 'focus' }));
    expect(why).toBe(
      'Biceps are your focus this block. 27 sets a week is the higher range for a focus (20 to 30). '
      + 'In the higher range for biceps, which you picked to bring up. Sets above the usual range add a little more growth.',
    );
  });

  test('a muscle the plan did not raise: the same number is described as focus-level volume, with no fault', () => {
    expect(getVolumeWhy(judgeWeek({ muscle: 'biceps', sets: 27, role: 'standard' }))).toBe(
      'More than the usual range for building muscle. This is the range a focus muscle gets, but this one is not a focus in your plan.',
    );
  });

  test("the plan's target is quoted only when the week is above it", () => {
    const above = getVolumeWhy(judgeWeek({ muscle: 'biceps', sets: 27, role: 'focus', target: 22 }));
    expect(above).toMatch(/Your plan targets 22 a week\.$/);
    const within = getVolumeWhy(judgeWeek({ muscle: 'biceps', sets: 20, role: 'focus', target: 22 }));
    expect(within).not.toMatch(/Your plan targets/);
  });

  test('no explanation, for any role at any total, blames, instructs or carries an em dash (D204)', () => {
    for (const role of ['focus', 'raised', 'standard', 'maintenance']) {
      for (const sets of [0, 3, 8, 14, 22, 27, 33, 44, 70]) {
        const why = getVolumeWhy(judgeWeek({ muscle: 'quads', sets, role, target: 12 }));
        // The lowest band has nothing to say (owner ruling 25 Dec 2026), so there is no explanation to check.
        if (why === null) { expect(sets).toBeLessThan(2); continue; }
        expect(why).not.toMatch(NEVER);
        expect(why).not.toContain('—');
      }
    }
  });
});
