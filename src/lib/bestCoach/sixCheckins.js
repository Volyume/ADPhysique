/**
 * Best coach 2.9 (D271): sleep, energy and training read together over the last six check-ins.
 *
 * Six points are thin, so the match has to be exact: every short-sleep week was a week training did
 * not move forward, and no other week was. It is said as "looks like", and it changes nothing.
 */
export const SIX = 6;
export const SHORT_SLEEP_HOURS = 6.5;
export const LOW_ENERGY = 2;
const JUDGED = ['exceeded', 'hit', 'struggled'];

/**
 * @param {Array<{sleepHours, energyScore, trainingPerformance, prs}>} checkins newest first; prs = new records that week
 * @returns {{ cause: 'sleep'|'energy', weeks: number }|null}
 */
export function recoveryLink(checkins) {
  const rows = (Array.isArray(checkins) ? checkins : []).slice(0, SIX);
  if (rows.length < SIX || rows.some((r) => !JUDGED.includes(r?.trainingPerformance) || !Number.isFinite(r?.prs))) return null;
  const weak = rows.map((r) => r.trainingPerformance === 'struggled' || r.prs === 0);
  const matches = (test) => {
    const low = rows.map(test);
    const n = low.filter(Boolean).length;
    return n >= 3 && n <= 4 && low.every((v, i) => v === weak[i]) ? n : 0;
  };
  if (rows.every((r) => r.sleepHours != null)) {
    const n = matches((r) => Number(r.sleepHours) < SHORT_SLEEP_HOURS);
    if (n) return { cause: 'sleep', weeks: n };
  }
  if (rows.every((r) => r.energyScore != null)) {
    const n = matches((r) => Number(r.energyScore) <= LOW_ENERGY);
    if (n) return { cause: 'energy', weeks: n };
  }
  return null;
}

export function recoveryLinkLine(link) {
  if (!link) return null;
  const n = link.weeks === 3 ? 'three' : 'four';
  return link.cause === 'sleep'
    ? `In your last six check-ins, the ${n} weeks with under ${SHORT_SLEEP_HOURS} hours of sleep are the same ${n} weeks your training did not move forward. It looks like sleep is the limit here, not your plan.`
    : `In your last six check-ins, the ${n} weeks you rated your energy low are the same ${n} weeks your training did not move forward. It looks like recovery is the limit here, not your plan.`;
}
