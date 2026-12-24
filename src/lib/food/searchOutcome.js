/**
 * What the food search says when it could not look everywhere (2026-12-24).
 *
 * A search that was refused, timed out or found no network must never read as
 * "nothing matched": the person would make a custom food that already exists.
 * Pure, so every state is tested without the screen.
 *
 * @param {object} state
 * @param {null|'online'|'error'} state.failure 'online': the online library did
 *   not answer; 'error': the search itself did not finish
 * @param {boolean} state.offline the phone has no connection
 * @param {boolean} state.hasRows something is listed for this search
 * @returns {null|{ icon: string, title?: string, text: string }} null when the
 *   search looked everywhere it could (the plain "No matches" may then show)
 */
export function searchNotice({ failure = null, offline = false, hasRows = false }) {
  if (failure === 'error') {
    return { icon: 'warning-outline', title: 'The search did not finish', text: 'Your foods are safe on this phone.' };
  }
  if (offline) {
    return {
      icon: 'cloud-offline-outline',
      text: hasRows
        ? 'You are offline, so this list only has foods already on this phone.'
        : 'You are offline, so live search cannot check the food library. Saved foods still work, or add a custom food.',
    };
  }
  if (failure === 'online') {
    return {
      icon: 'warning-outline',
      title: 'Online results could not be loaded',
      text: hasRows
        ? 'This list may be missing some foods.'
        : 'Nothing on this phone matched, and the online food library did not answer.',
    };
  }
  return null;
}
