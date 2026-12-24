/**
 * Best coach 2.7 (D266): the first weeks of a cut are read as water, as the first weeks of a gain
 * phase already are (GAIN_SETTLE_WEEKS). Eating less empties stored carbohydrate and the water held
 * with it, so the scale drops faster than fat is lost and then settles. Without this the coach
 * raised calories for 185 of 200 correct cuts that lost 1.2 kg of water in week one.
 *
 * It only stops an ordinary "too fast" week from counting. The rapid-loss gate and the eating
 * disorder detector read their own figures and are senior to it, and the rule is off altogether
 * whenever the wellbeing system has anything to say, for anyone under 18 or under a BMI of 18.5,
 * with low energy, and for a loss past CUT_SETTLE_MAX_LOSS_PCT.
 */
export const CUT_SETTLE_WEEKS = 3;
/** Percent of body weight a week. Faster than this is never put down to water. */
export const CUT_SETTLE_MAX_LOSS_PCT = 1.0;

/** True when a rate is a loss faster than planned that the settling weeks explain. */
const forgiven = (ratePct, goalRatePct) => ratePct < goalRatePct && ratePct >= -CUT_SETTLE_MAX_LOSS_PCT;

export function cutIsSettling({ isCut, weeksInPhase, ratePct, goalRatePct, energyScore = null, safetyClear = false } = {}) {
  return !!isCut && !!safetyClear && Number.isFinite(ratePct) && Number.isFinite(weeksInPhase)
    && weeksInPhase <= CUT_SETTLE_WEEKS
    && !(energyScore != null && energyScore <= 2)
    && forgiven(ratePct, goalRatePct);
}

/** The earlier weekly rates a three-week average may read: it stops at a settling week that read fast, because that rate was water. */
export function withoutSettlingWeeks(priorRates, { weeksInPhase, goalRatePct }) {
  if (!Array.isArray(priorRates)) return priorRates;
  const cut = priorRates.findIndex((r, i) => weeksInPhase - (i + 1) <= CUT_SETTLE_WEEKS && forgiven(r, goalRatePct));
  return cut < 0 ? priorRates : priorRates.slice(0, cut);
}
