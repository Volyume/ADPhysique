/**
 * loadNote.js: the one quiet line under the logger's weight heading, where it is not plain what the figure counts.
 * The Guide explains the same thing in a sentence (GuideExtras); this is its short form. Null when there is no doubt.
 */
export function loadNoteFor(exercise, { oneSide = false } = {}) {
  const meaning = exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total';
  if (meaning === 'assisted' || meaning === 'added_bodyweight') return null; // the heading and the exercise already say so
  const kit = String(exercise?.equipment || '');
  const bell = /dumbbell/i.test(kit) ? 'dumbbell' : /kettlebell/i.test(kit) ? 'kettlebell' : null;
  if (bell) return meaning === 'per_hand' || oneSide ? `Weight of one ${bell}` : null;
  return /barbell/i.test(kit) ? 'Bar plus plates' : null;
}
