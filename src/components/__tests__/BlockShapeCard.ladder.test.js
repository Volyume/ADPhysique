/**
 * Elite coaching standards round one, T7 (2026-12-20): the block card's week
 * words are read from the plan's reps-in-reserve ladder, not from the week
 * index, so the card can never disagree with the plan (week 4 used to say
 * "Build" while it is one rep in reserve like week 5).
 * Real ladder, real component.
 */
import fs from 'fs';
import path from 'path';
import { PHASE_WORD } from '../BlockShapeCard';
import { PROGRESSION } from '../../lib/structure/rulebook';

const WORD = { 3: 'Ease in', 2: 'Build', 1: 'Push', 4: 'Recover' };

describe('T7 block card words follow the ladder', () => {
  test('the ladder is the shipped one', () => {
    expect([...PROGRESSION.rirLadder]).toEqual([3, 2, 2, 1, 1, 4]);
  });

  test('every week of a six-week block: the word is derived from its ladder value', () => {
    PROGRESSION.rirLadder.forEach((rir, i) => {
      expect(PHASE_WORD(i, 6)).toBe(WORD[rir]);
    });
    expect([0, 1, 2, 3, 4, 5].map((i) => PHASE_WORD(i, 6))).toEqual(
      ['Ease in', 'Build', 'Build', 'Push', 'Push', 'Recover'],
    );
  });

  test('INVARIANT: two weeks with the same reps in reserve never carry different words', () => {
    const byRir = {};
    PROGRESSION.rirLadder.forEach((rir, i) => {
      byRir[rir] = byRir[rir] || new Set();
      byRir[rir].add(PHASE_WORD(i, 6));
    });
    for (const set of Object.values(byRir)) expect(set.size).toBe(1);
  });

  test('the dots row and the sentence both read PHASE_WORD (one source), and the sentence for week 4 says Push', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'BlockShapeCard.js'), 'utf8');
    // RE-POINTED (founder ruling, 26 Dec 2026): both also take the Push week the block was made with, so added weeks read Push.
    expect(src).toMatch(/\{PHASE_WORD\(i, n, pushFrom\)\}/);
    expect(src).toMatch(/const word = PHASE_WORD\(current, n, pushFrom\);/);
    // The rendered sentences are pinned in BlockShapeCard.sentence.test.js ("Week 4 of 6 · Push · ...").
    expect(PHASE_WORD(3, 6)).toBe('Push');
  });

  test('a five-week block keeps its structural reading (no ladder to follow)', () => {
    expect([0, 1, 2, 3, 4].map((i) => PHASE_WORD(i, 5))).toEqual(['Ease in', 'Build', 'Build', 'Push', 'Recover']);
  });
});
