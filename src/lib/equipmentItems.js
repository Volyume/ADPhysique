/**
 * equipmentItems.js -- F-061 (owner decision 11 Dec 2026, LOC-1206): the
 * equipment question is a checklist of the kit a person has, not one choice
 * of eight bundles.
 *
 * PURE: no I/O, deterministic. The checklist is the question; the ANSWER it
 * produces is still one of the values in ./equipmentOptions.js, because the
 * engines (planEngine.filterPool, swapEngine.rankSwaps, the structure
 * engine's catalogue) do a bare membership test against the closed
 * equipment-profile vocabulary, and each exercise is tagged with the
 * profiles it fits (exerciseMetadata PROFILES_BY_CATEGORY), not with single
 * items. So `answerFromItems` picks the ONE profile whose kit the ticked
 * items cover, and never a profile that needs an item that is not ticked,
 * wherever the vocabulary has such a profile:
 *
 *   barbell + dumbbells + cables + machines   full_gym
 *   cables + machines (anything else ticked)  machines_cables
 *   barbell + dumbbells                       home_gym
 *   dumbbells (kettlebells may be ticked)     dumbbells_only
 *   barbell                                   barbell_plates
 *   cables or machines alone                  machines_cables (the profile
 *                                             holds both; the screen says so)
 *   kettlebells and/or bands only             'kettlebells' / 'bands': the
 *                                             library-plan answers (F-16
 *                                             REVISED, startWithPlan.js): the
 *                                             generator cannot build either
 *                                             kit honestly, so those two stay
 *                                             on the library route
 *   nothing, ticked "No equipment"            bodyweight
 *
 * Bands ticked beside any other kit change nothing: band rows are tagged
 * bodyweight only (with two named exceptions the pool already carries), so
 * the answer is the same as without them.
 *
 * The round trip `answerFromItems(itemsFromAnswer(a)) === a` holds for the six
 * profile answers (pinned in equipmentItems.test.js), so a profile saved
 * before this checklist existed seeds the ticks that give the same answer back.
 */

export const EQUIPMENT_ITEMS = Object.freeze([
  { key: 'barbell',     label: 'Barbell and plates', sub: 'A bar, plates and a rack or stands', icon: 'barbell-outline' },
  { key: 'dumbbells',   label: 'Dumbbells',          sub: 'Adjustable or fixed',                icon: 'fitness-outline' },
  { key: 'cables',      label: 'Cable machine',      sub: 'A cable stack with handles',         icon: 'swap-vertical-outline' },
  { key: 'machines',    label: 'Weight machines',    sub: 'Press, row, pulldown, leg machines', icon: 'cog-outline' },
  { key: 'kettlebells', label: 'Kettlebells',        sub: 'One or two',                         icon: 'ellipse-outline' },
  { key: 'bands',       label: 'Resistance bands',   sub: 'Loops or tubes',                     icon: 'resize-outline' },
]);

/** The explicit "I have nothing" answer: ticking it clears every item. */
export const NO_EQUIPMENT_ITEM = Object.freeze({
  key: 'none', label: 'No equipment', sub: 'Bodyweight only', icon: 'body-outline',
});

/** One tap for the commonest answer: it ticks the four items a full gym has, and nothing is ticked until it is chosen. */
export const FULL_GYM_ITEM = Object.freeze({
  key: 'full_gym', label: 'Full gym', sub: 'Ticks barbell, dumbbells, cables and machines', icon: 'business-outline',
});

const ITEM_KEYS = EQUIPMENT_ITEMS.map((i) => i.key);

/** Keep only known item keys, once each, in checklist order. */
export function normaliseItems(items) {
  const set = new Set(Array.isArray(items) ? items : []);
  return ITEM_KEYS.filter((k) => set.has(k));
}

/**
 * The equipment answer for a set of ticked items.
 * @param {string[]|null} items  ticked item keys
 * @param {{none?: boolean}} [opts] none: the person ticked "No equipment"
 * @returns {string|null} an EQUIPMENT_OPTIONS value, or null when nothing was
 *   answered (no tick and no explicit "No equipment"): never a default.
 */
export function answerFromItems(items, { none = false } = {}) {
  const have = new Set(normaliseItems(items));
  if (have.size === 0) return none ? 'bodyweight' : null;
  const B = have.has('barbell');
  const D = have.has('dumbbells');
  const C = have.has('cables');
  const M = have.has('machines');
  const K = have.has('kettlebells');
  if (!B && !D && !C && !M) return K ? 'kettlebells' : 'bands';
  if (B && D && C && M) return 'full_gym';
  if (C || M) return 'machines_cables';
  if (B && D) return 'home_gym';
  if (D) return 'dumbbells_only';
  return 'barbell_plates';
}

/**
 * The ticks that give `answer` back. Used to seed the checklist from a saved
 * profile that holds only the answer.
 * @returns {{items: string[], none: boolean}}
 */
export function itemsFromAnswer(answer) {
  switch (answer) {
    case 'full_gym': return { items: ['barbell', 'dumbbells', 'cables', 'machines'], none: false };
    case 'machines_cables': return { items: ['cables', 'machines'], none: false };
    case 'dumbbells_only': return { items: ['dumbbells'], none: false };
    case 'barbell_plates': return { items: ['barbell'], none: false };
    case 'home_gym': return { items: ['barbell', 'dumbbells'], none: false };
    case 'kettlebells': return { items: ['kettlebells'], none: false };
    case 'bands': return { items: ['bands'], none: false };
    case 'bodyweight': return { items: [], none: true };
    default: return { items: [], none: false };
  }
}

/** The ticks after "Full gym" is tapped: its four on, or off again. Anything else ticked stays. */
export function toggleFullGym(items) {
  const have = normaliseItems(items);
  const four = itemsFromAnswer('full_gym').items;
  return four.every((k) => have.includes(k)) ? have.filter((k) => !four.includes(k)) : normaliseItems([...have, ...four]);
}

/**
 * One plain line about what the ticks do, or null when nothing needs saying.
 * Said under the checklist so a tick that cannot change the plan is never
 * silent.
 */
export function equipmentItemsNote(items, { none = false } = {}) {
  const have = new Set(normaliseItems(items));
  const answer = answerFromItems(items, { none });
  if (answer === 'kettlebells' || answer === 'bands') return null; // the library line says it
  if (have.has('bands') && have.size > 1) {
    return 'Bands are not used in a plan built around other kit. Ticking them changes nothing.';
  }
  if ((have.has('cables') !== have.has('machines')) && answer === 'machines_cables') {
    return 'Your plan can use both cables and machines.';
  }
  return null;
}

/**
 * The checklist and the answer for a saved profile: the ONE seed for Adjust
 * training plan's first render and its reload. The profile's `equipment` holds
 * the engine's profile (kettlebells are stored as home_gym, bands as
 * bodyweight, see generationEquipmentFor), so when ticks were saved the answer
 * comes from them, never from the stored profile; otherwise the checklist
 * would show one kit and rebuild another. A profile saved before the
 * checklist existed has no ticks, so its answer seeds them.
 * @returns {{items: string[], answer: string}}
 */
export function seedEquipment(profile) {
  const saved = normaliseItems(profile?.equipmentItems);
  if (saved.length > 0) return { items: saved, answer: answerFromItems(saved) };
  const answer = profile?.equipment ?? 'full_gym';
  return { items: normaliseItems(itemsFromAnswer(answer).items), answer };
}
