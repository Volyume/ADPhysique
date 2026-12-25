/**
 * useWeightReadOff: true while the weight read is off for the signed-in person: pregnant, after birth, or a profile that
 * has not been read yet (bodyAnswers.js). Live, for the surfaces that draw a weight or a body figure without a safety state.
 */
import useAppStore from '../store/useAppStore';
import { pregnancyIn } from '../lib/bodyAnswers';

export default function useWeightReadOff() {
  return useAppStore((s) => !!pregnancyIn(s));
}
