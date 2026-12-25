/**
 * useHideNumbers: true while the person's "Hide numbers" switch is on (lib/hideNumbers.js). For drawing only: OR it into
 * what a surface shows or says, never into a variable that also decides a target, a suggestion, banking or a reminder.
 */
import useAppStore from '../store/useAppStore';
import { numbersHiddenIn } from '../lib/hideNumbers';

export default function useHideNumbers() {
  return useAppStore(numbersHiddenIn) === true;
}
