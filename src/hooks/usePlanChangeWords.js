/**
 * usePlanChangeWords: the coach's words on the one-time "your plan has been updated" note (founder 25 Dec 2026). Kept words
 * only, known before the note is first drawn and never put in after: a fresh text is asked for once per rebuilt plan, while
 * the note is on screen, and shows the next time.
 */
import useCoachText from './useCoachText';
import { COACH_CHANGE_ENABLED } from '../lib/askCoach/config';
import { planChangeFacts } from '../lib/askCoach/facts';

/**
 * @param {{ waits?: boolean, ready?: boolean, send?: boolean }} [opts] as useCoachText
 * @returns {{ words: string|null, pending: boolean }}
 */
export default function usePlanChangeWords(userId, note, opts) {
  const id = note ? `plan|${note.programmeId ?? note.title}` : null;
  return useCoachText(COACH_CHANGE_ENABLED && !!userId && !!note, {
    kind: 'change', userId, id, load: async () => planChangeFacts(note.lines),
    // Before the note is read there is nothing on the screen yet, so the card has not drawn.
  }, { ready: !!note, ...opts, keptOnly: true });
}
