// A weigh-in deleted on Body metrics leaves the list at once, but its rows are
// removed only when the Undo toast runs out. A weigh-in saved for the same day
// in between reuses the same row, wherever it is saved from (Today, targets),
// so the delete then has to leave that row alone. This is the shared list of
// row ids whose delete is still to come. In memory only, like the Undo itself.
const held = new Set();

export function holdWeighInDelete(ids) { for (const id of ids ?? []) held.add(id); }

/** The save path: this row holds a new weigh-in now, so no held delete may take it. */
export function keepWeighIn(id) { held.delete(id); }

/** Undo, or the delete has run: nothing is held for these rows any more. */
export function releaseWeighInDelete(ids) { for (const id of ids ?? []) held.delete(id); }

export function isWeighInDeleteHeld(id) { return held.has(id); }
