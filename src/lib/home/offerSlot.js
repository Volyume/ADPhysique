/**
 * offerSlot - D231 (docs/app-rework-2026-10/SPEC.md, "Batch 1: Today", item 4).
 *
 * Today shows ONE offer at a time, directly under the main card. This module
 * is that choice and nothing else: PURE, no I/O, no navigation. HomeScreen
 * computes each offer's own eligibility (each keeps its own conditions and
 * safety gates, evaluated where they always were) and hands the booleans
 * here; the first eligible one in this fixed order wins, the rest wait their
 * turn and are never marked as seen or dismissed by waiting.
 *
 *   1. howYouTrain     the injuries question (HomeHowYouTrainOfferCard)
 *   2. communityIntro  "See who is training" (HomeCommunityIntroCard)
 *   3. activation      the getting-started nudge (the activation banner; its
 *                      ED/calm fail-closed gate lives in its own loader)
 *
 * F-262 (ruled 11 Dec 2026): the "Set up coaching" card left this slot. Today
 * never offers it; the Coach screen's row is the one quiet place
 * (src/lib/coachingSetup.js, coachingSetupSurfaceRole).
 *
 * The plateau note is not an offer. On the redesigned Today it and the Community
 * row share the one extra row with the offer (`resolveTodayExtra`).
 */

/** The fixed priority order, exported for tests that assert the order itself. */
export const OFFER_SLOT_ORDER = Object.freeze([
  'howYouTrain',
  'communityIntro',
  'activation',
]);

/**
 * @param {{ howYouTrain?: boolean,
 *   communityIntro?: boolean, activation?: boolean }} [eligible]
 * @returns {('howYouTrain'|'communityIntro'|'activation'|null)}
 *   the one offer that shows, or null.
 */
export function resolveOfferSlot(eligible = {}) {
  for (const key of OFFER_SLOT_ORDER) {
    if (eligible?.[key] === true) return key;
  }
  return null;
}

/** The redesigned Today draws one extra row under the panel: the offer, else the plateau note, else the Community row. */
export const TODAY_EXTRA_ORDER = Object.freeze(['offer', 'plateau', 'community']);

/**
 * @param {{ offer?: boolean, plateau?: boolean, community?: boolean }} [present]
 * @returns {('offer'|'plateau'|'community'|null)}
 */
export function resolveTodayExtra(present = {}) {
  for (const key of TODAY_EXTRA_ORDER) {
    if (present?.[key] === true) return key;
  }
  return null;
}

export default resolveOfferSlot;
