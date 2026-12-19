/**
 * useReturnToTab: Back from a screen that was opened across tabs returns to the tab the person came from.
 *
 * navigateCrossTab opens a screen in another tab's stack, so Back would land on that tab's root (the diary, the
 * Train list) rather than where the person was. A caller that wants the way back passes `returnToTab` (see
 * `currentTabName`) in the route params; once the screen is dismissed by Back (GO_BACK or POP only, so a
 * deliberate navigate elsewhere is left alone) the tab navigator is sent back to that tab.
 *
 * Best effort: a navigation object without a parent or `addListener` does nothing. No I/O.
 */
import { useEffect } from 'react';

/** The name of the tab the person is on now, to hand to a cross-tab call as `returnToTab`. Null when unreadable. */
export function currentTabName(navigation) {
  try {
    const state = navigation?.getParent?.()?.getState?.();
    return state?.routes?.[state.index]?.name ?? null;
  } catch (_e) {
    return null;
  }
}

export default function useReturnToTab(navigation, route) {
  const returnToTab = route?.params?.returnToTab ?? null;
  useEffect(() => {
    if (!returnToTab || typeof navigation?.addListener !== 'function') return undefined;
    return navigation.addListener('beforeRemove', (e) => {
      const type = e?.data?.action?.type;
      if (type !== 'GO_BACK' && type !== 'POP') return;
      // After the removal has been committed, so the tab switch does not race it.
      setTimeout(() => {
        try { navigation.getParent?.()?.navigate?.(returnToTab); } catch (_e) { /* best effort: stay where Back landed */ }
      }, 0);
    });
  }, [navigation, returnToTab]);
}
