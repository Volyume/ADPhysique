/**
 * suggested.js: the only questions "Ask your coach" takes (founder 25 Dec 2026): a closed list. One is offered only when
 * the coach's facts on that screen can answer it, and the app sends its exact words. None holds a figure or a name. Pure.
 */
import { sendable } from './facts';
import { QUESTIONS } from './limits';

const MAX_SUGGESTED = 4;

export { QUESTIONS };

// A set the coach added or took off for that day, in the fact builder's own words.
const SETS_MOVED = /your coach (added|took off) \d+ sets?\b/i;

// In the order they are offered: what changed first. Each with the facts that must exist for it.
const ON = {
  summary: [
    ['recovery', (f) => f.kind === 'recovery'],
    ['sets_changed', (f) => SETS_MOVED.test(f.value)],
    ['next_weight', (f) => !!f.lift && f.kind === 'next'],
    ['today_weight', (f) => !!f.lift && f.kind === 'why'],
    ['workout', (f) => f.kind === 'result'],
    ['watching', (f) => f.kind === 'rule'],
    ['records', (f) => f.kind === 'record'],
  ],
  coach: [
    ['recovery', (f) => f.kind === 'training' && f.move === 'recovery'],
    ['sets_changed', (f) => f.kind === 'training' && (f.move === 'up' || f.move === 'down')],
    ['sets_same', (f) => f.kind === 'training' && f.move === 'held'],
    ['week', (f) => f.kind === 'sessions'],
    ['watching', (f) => f.kind === 'rule'],
    ['records', (f) => f.kind === 'record'],
  ],
};

/**
 * @param {'summary'|'coach'} surface
 * @param {object[]} candidates summaryFacts or coachFacts
 * @returns {Array<{ id: string, text: string }>} at most four
 */
export function suggestedQuestions(surface, candidates) {
  const facts = candidates.filter(sendable);
  return (ON[surface] ?? [])
    .filter(([, has]) => facts.some(has))
    .slice(0, MAX_SUGGESTED)
    .map(([id]) => ({ id, text: QUESTIONS[id] }));
}
