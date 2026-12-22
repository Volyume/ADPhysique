import { logError } from '../lib/errorLog';

/**
 * Close a screen that has just added a meal to the diary. MyMeals and MyRecipes
 * are opened over the add-food screen, so a plain goBack left the person there,
 * needing one more close (item 28). When that screen is directly beneath (and is
 * not in its pick-a-food mode), close both and land on the diary, as a plate log
 * does.
 */
export function closeAfterAdding(navigation, routeKey) {
  try {
    const routes = navigation.getState?.()?.routes ?? [];
    const idx = routes.findIndex((r) => r.key === routeKey);
    const below = idx > 0 ? routes[idx - 1] : null;
    if (below?.name === 'FoodSearch' && !below.params?.pickMode && typeof navigation.pop === 'function') {
      navigation.pop(2);
      return;
    }
  } catch (err) {
    logError('closeAfterAdding', err); // falls back to the single close below
  }
  navigation.goBack();
}
