/**
 * usePhotoComparisonSuppression: the shared photo gate (usePhotoSuppression: calm mode, an open ED flag, a failed read)
 * plus a concerning Wellbeing check score (founder ruling, 24 Dec 2026), for the photo comparison surfaces: the
 * comparison and scan views, the before and after share, the weight beside a photo, and the photos page. Live, and
 * once closed it stays closed until the surface is opened again (useRaisedSafety, scoffHeld). The shared gate itself is
 * unchanged, so its other surfaces keep their own rule.
 */
import usePhotoSuppression from './usePhotoSuppression';
import useRaisedSafety from './useRaisedSafety';

export default function usePhotoComparisonSuppression(userId) {
  const suppressed = usePhotoSuppression(userId);
  const { scoffHeld } = useRaisedSafety(userId);
  return suppressed || scoffHeld;
}
