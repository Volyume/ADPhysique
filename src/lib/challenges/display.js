/**
 * Gym challenge display lines (SPEC sections 3 and 4): pure functions that turn
 * the server's score, board and challenge rows into the sentences the
 * Challenge screen, the Home card and the Community entries print. No I/O.
 *
 * Safety (SPEC 3.3): `partRows` leaves the food and weigh-in rows out for a
 * withheld caller, and `detail.food_days` / `detail.weighin_weeks` (null from
 * the server in that case) are read ONLY inside the non-withheld branch.
 * "Withheld" is decided by `isWithheld`: the server's answer OR the device's
 * own calm-mode and ED-flag gate, whichever says so, each failing closed.
 */
import { CORE_SCORING, COACHING_SCORING } from './copy';

const CORE_KEYS = ['train', 'week', 'stronger', 'community'];
const COACHING_KEYS = ['checkin', 'food', 'weighin'];
const LABELS = {
  train: CORE_SCORING[0].label,
  week: CORE_SCORING[1].label,
  stronger: CORE_SCORING[2].label,
  community: CORE_SCORING[3].label,
  checkin: COACHING_SCORING[0].label,
  food: COACHING_SCORING[1].label,
  weighin: COACHING_SCORING[2].label,
};

// Statuses after which nobody can join or score any more.
const FINISHED_STATUSES = ['ended', 'closed', 'cancelled'];

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const plural = (count, one, many) => (count === 1 ? one : many);

/** 12.5 -> "12.5", 9 -> "9", 9.04 -> "9". */
export function pointsText(v) {
  return String(Number(n(v).toFixed(1)));
}

/** "9 of 12 training days": the plain line under a part. */
function detailLine(key, d) {
  switch (key) {
    case 'train':
      return `${n(d.training_days)} of ${n(d.target_days)} training ${plural(n(d.target_days), 'day', 'days')}`;
    case 'week':
      return `${n(d.weeks_hit)} of ${n(d.weeks)} ${plural(n(d.weeks), 'week', 'weeks')} hit`;
    case 'stronger':
      return `${n(d.lifts_beaten)} of 5 exercises beaten`;
    case 'community':
      return `${n(d.posts_weeks)} of ${n(d.weeks)} ${plural(n(d.weeks), 'week', 'weeks')} with a post`;
    case 'checkin':
      return `${n(d.checkins)} of ${n(d.checkins_target)} ${plural(n(d.checkins_target), 'check-in', 'check-ins')}`;
    case 'food':
      return `${n(d.food_days)} of ${n(d.food_cap)} days logged`;
    case 'weighin':
      return `${n(d.weighin_weeks)} of ${n(d.weeks)} ${plural(n(d.weeks), 'week', 'weeks')} weighed in`;
    default:
      return '';
  }
}

function row(key, score) {
  return {
    key,
    label: LABELS[key],
    points: n(score.parts?.[key]),
    max: n(score.max?.[key]),
    detail: detailLine(key, score.detail || {}),
  };
}

/**
 * Is this person withheld? True unless BOTH the server's score row says a clear
 * `withheld: false` AND the device's own gate (`usePhotoSuppression`, calm mode
 * or an open ED flag, itself fail closed) says a clear `false`. A missing score,
 * a missing flag or an unresolved device read all count as withheld.
 */
export function isWithheld(score, deviceWithheld) {
  return !score || score.withheld !== false || deviceWithheld !== false;
}

/**
 * The breakdown rows. `core` always; `coaching` is the "With coaching" list
 * (empty when the person has not set coaching up, when the card is shown
 * instead; food and weigh-in never appear for a withheld caller, whichever of
 * the server or the device says so).
 */
export function partRows(score, { coachingSetUp, deviceWithheld }) {
  if (!score) return { core: [], coaching: [] };
  const withheld = isWithheld(score, deviceWithheld);
  const core = CORE_KEYS.map((k) => row(k, score));
  let coachingKeys = [];
  if (coachingSetUp) coachingKeys = withheld ? ['checkin'] : COACHING_KEYS;
  return { core, coaching: coachingKeys.map((k) => row(k, score)) };
}

/** The coaching card is shown when coaching is not set up and the caller is not withheld. */
export function showCoachingCard(score, coachingSetUp, deviceWithheld) {
  return !!score && !isWithheld(score, deviceWithheld) && !coachingSetUp;
}

/**
 * The scoring table the join screen prints. On the device's own gate (calm mode
 * or an open ED flag, anything but a clear false) the food and weigh-in rows are
 * left out and the line under the table speaks only of the weekly check-in, so
 * nothing on the screen invites logging food or weighing in.
 */
export function joinScoring(deviceWithheld) {
  const withheld = deviceWithheld !== false;
  const checkin = COACHING_SCORING[0]; // Weekly check-in
  const coaching = withheld ? [checkin] : COACHING_SCORING;
  const note = withheld
    ? `Weekly check-ins with coaching add up to ${checkin.points} more points.`
    : 'Coaching adds up to 20 more points. Without it you can still reach 80.';
  return { core: CORE_SCORING, coaching, note };
}

/** Ended, closed or cancelled: no joining and no scoring any more. */
export function isChallengeFinished(c) {
  return !!c && FINISHED_STATUSES.includes(c.status);
}

/** The terms link exactly as the server gave it, or null when there is none to open. */
export function termsLink(c) {
  const u = c?.terms_url;
  return typeof u === 'string' && /^https:\/\//.test(u) ? u : null;
}

export function daysLeftLine(c) {
  if (!c) return '';
  switch (c.status) {
    case 'upcoming': return 'This challenge has not started yet.';
    case 'active': {
      const d = n(c.days_left);
      return d === 1 ? '1 day left' : `${d} days left`;
    }
    case 'ended': return 'The challenge has ended. Final scores are being confirmed.';
    case 'closed': return 'The challenge is over.';
    default: return '';
  }
}

const morePoints = (k) => `${k} more ${plural(k, 'point', 'points')}`;

/** Which draw you are in, and the gap to the next one. */
export function drawLines(score, c) {
  if (!score) return [];
  const tier = score.tier ?? null;
  if (c?.status === 'closed') {
    if (tier === 'main') return ['You finished in the main draw.'];
    if (tier === 'second') return ['You finished in the second draw.'];
    return [];
  }
  if (tier === 'main') return ['You are in the main draw.'];
  // One sentence, not a sentence and a gap line (LOC-867, F-420).
  if (tier === 'second') {
    const k = n(score.to_main);
    return [`You are in the second draw, ${k} ${plural(k, 'point', 'points')} from the main draw.`];
  }
  return [`${morePoints(n(score.to_second))} for the second draw, ${n(score.to_main)} for the main draw.`];
}

// The draw thresholds are on the join screen ("Main prize draw, 70 points and above") and are the score plus the gap the
// draw line already gives, so the challenge hero does not say them a third time (LOC-867, F-420).

// The server counts everyone at or above each line, so the second count
// includes the main-draw members; the sentence says so by naming the scores.
export function countsLine(counts, challenge) {
  if (!counts || !challenge) return '';
  const main = n(counts.main);
  const second = n(counts.second);
  return `${main} ${plural(main, 'member has', 'members have')} reached ${n(challenge.main_threshold)} points, and ${second} ${plural(second, 'has', 'have')} reached ${n(challenge.second_threshold)}.`;
}

export function tierLabel(tier) {
  return tier === 'main' ? 'Main draw' : 'Second draw';
}

/** "Your score" line on the Home card and the Community row. */
export function scoreLine(c) {
  return `Your score: ${n(c?.total)} of 100`;
}

// Usage data for challenge_viewed counts only these five parts. Food and
// weigh-in are never read: a withheld entrant (calm mode or an open ED flag)
// is credited those parts in full without logging (migrate_201), so they,
// the total and the draw tier all lean upward for withheld people and could
// hint at who is withheld. These five do not read the gate at all.
const TELEMETRY_PART_KEYS = ['train', 'week', 'stronger', 'community', 'checkin'];

/**
 * The sum of the five non-food parts (out of 90, never the on-screen total)
 * as one of five bands, or null with no score.
 */
export function corePointsBand(parts) {
  if (!parts || typeof parts !== 'object') return null;
  const t = TELEMETRY_PART_KEYS.reduce((sum, k) => sum + n(parts[k]), 0);
  if (t < 20) return '0-19';
  if (t < 40) return '20-39';
  if (t < 60) return '40-59';
  if (t < 75) return '60-74';
  return '75-90';
}

/**
 * The coarse fields `challenge_viewed` carries, the same two fields for every
 * entrant whether or not the screen hides their score: the band of the five
 * non-food parts (out of 90) and how many of them are full. Never a raw
 * score, the total, the tier, a part's points, food or weigh-in, or the
 * withheld flag. Empty only when no score loaded at all.
 */
export function challengeTelemetryFields(score) {
  if (!score) return {};
  const partsFull = TELEMETRY_PART_KEYS
    .filter((k) => n(score.max?.[k]) > 0 && n(score.parts?.[k]) >= n(score.max?.[k])).length;
  return { points_band_90: corePointsBand(score.parts) ?? '0-19', parts_full: partsFull };
}
