/**
 * MyRecipesScreen
 *
 * List of the user's own composed recipes. Lives under the Diary
 * tab; reached from the Search modal's "My Recipes" entry. Tap a
 * row to choose servings and log it; visible row actions edit or delete;
 * the header plus builds a new one.
 *
 * Data: listRecipesWithTotals(userId) from src/lib/food/db.js (headers plus
 * a resolved whole-recipe macro total per row); the row displays that total
 * divided into a per-serving figure via perServingTotals (src/lib/food/macros.js)
 * and labelled "per serving" (L05-MR1 2026-07-09). The cloud sync layer
 * keeps the table in step with the cloud `recipes` table (migration 015 + 046).
 *
 * D230 R12, R15, R16 and R18 (food level-up 2026-10-16): logging a recipe
 * shows the house undo toast ("Chilli added to Breakfast.") and its Undo
 * deletes the one row the write returned (it used to close in silence);
 * every failure is a full sentence and logs its cause first; the row icons
 * reach 48 dp; the servings sheet's title carries the header role.
 * The servings sheet has a second unit, "Grams" (house Chips, a radio group):
 * the cooked amount typed or stepped (10 g steps, 1 to 5000 g) is written as
 * the row's quantity_g and its macros scale by the same per-100g formula the
 * servings unit uses (applyRecipeToDiary's `grams`). The button reads
 * "Add to <meal>" for either unit.
 *
 * Two views (the kit's top-level switch): "My recipes", the list above, and
 * "Ideas", every curated meal the person may be offered (their diet, avoid
 * list, allergens and "don't suggest" foods, curatedMealActions.js), filtered
 * by a chip row. A tap opens the meal's sheet, to add it to the diary or keep
 * it as one of their own recipes. With no recipes the screen opens on Ideas.
 *
 * Voice rules from CLAUDE.md and COACHING_VOICE_SYNTHESIS_LOCKED.
 * No em dashes; plain spoken voice; British English.
 */
import { todayLocalKey } from '../lib/dayKey';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import T from '../components/Type';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Icon from '../components/Icon';
import Press from '../components/Press';
import SwipeActionsRow, { swipeAccessibilityProps } from '../components/SwipeActionsRow';
import { usePageSide } from '../components/Page';
import { SkeletonRow } from '../components/Skeleton';
import ModalHeader from '../components/ModalHeader';
import EmptyState from '../components/EmptyState';
import QuietEmpty from '../components/QuietEmpty';
import Stepper from '../components/Stepper';
import Chip from '../components/Chip';
import TextField from '../components/TextField';
import BottomSheet from '../components/BottomSheet';
import Button from '../components/Button';
import RecipeDetailSheet from '../components/food/RecipeDetailSheet';
import CuratedMealSheet from '../components/food/CuratedMealSheet';
import SegmentedControl from '../components/SegmentedControl';
import ChipRow from '../components/ChipRow';
import { useToast } from '../components/Toast';
import { energyUnitLabel, DOT_JOIN, formatEnergy, joinDot } from '../lib/format';
import { perServingTotals } from '../lib/food/macros';
import {
  listRecipesWithTotals, deleteRecipe, applyRecipeToDiary, getRecipeWithIngredients,
  logCuratedMealEntries,
} from '../lib/food/db';
import {
  IDEA_FILTERS, curatedIdeas, confirmCuratedMeal, saveCuratedMealAsRecipe,
} from '../lib/food/curatedMealActions';
import { doNotSuggestRefs } from '../lib/food/mealPlanService';
import { splitRecipeNotes } from '../lib/food/recipeMethod';
import { formatGrams, plural } from '../lib/displayFormat';
import { entryToastKey, undoForAdd } from '../lib/food/bulkEntryOps';
import { resolveFoodRef } from '../lib/food/sources/localCache';
import useAppStore from '../store/useAppStore';
import { confirmItemsBeforeLogging, allergenTagsOf } from '../lib/food/allergenGuard';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import useDiaryGrouping from '../hooks/useDiaryGrouping';
import { addTitle, addedMessage } from '../lib/food/diaryGrouping';
import { closeAfterAdding } from '../navigation/closeAfterAdding';
import { isValidEntryGrams, MAX_ENTRY_GRAMS } from '../lib/food/servingEntry';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import * as haptics from '../lib/haptics';
import useHideNumbers from '../hooks/useHideNumbers';
import { shown } from '../lib/hideNumbers';

// A little longer than the undo toast's 8 s hold, so Undo is still live while
// the toast is on screen.
const UNDO_WINDOW_MS = 8500;

const VIEWS = [{ value: 'mine', label: 'My recipes' }, { value: 'ideas', label: 'Ideas' }];

export default function MyRecipesScreen({ navigation, route }) {
  const { user, allergenTags } = useAppStore(useShallow((s) => ({ user: s.user, allergenTags: allergenTagsOf(s.userProfile) })));
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const hideNumbers = useHideNumbers();
  const userProfile = useAppStore((s) => s.userProfile);
  const userId = user?.id;
  const toast = useToast();
  const { mealName } = useDiaryGrouping(); // null while the diary is one list
  // Live theme (src/hooks/useTheme.js) for the page colour, and the page's own side
  // padding (the shared token: 24, or 16 at 360 wide and under).
  const t = useTheme();
  const side = usePageSide();

  // Returned-from-builder hint: pass mealSlot + entryDate forward
  // so the Diary "Add" CTA can hand off seamlessly later.
  const mealSlot = route?.params?.mealSlot ?? 'snack';
  const entryDate = route?.params?.entryDate ?? todayLocalKey();

  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loggingId, setLoggingId] = useState(null);
  // Servings picker (food audit F-4): tapping a recipe opens this prompt so the
  // user logs the portion they actually ate, instead of always one serving.
  const [servePrompt, setServePrompt] = useState(null); // the recipe being logged
  const [servings, setServings] = useState(1);
  // The second unit (D230 R12): the cooked amount in grams, held as the text
  // being typed. `servingG` is one serving's weight, read when the sheet opens.
  const [unit, setUnit] = useState('servings'); // 'servings' | 'grams'
  const [gramsText, setGramsText] = useState('');
  const [servingG, setServingG] = useState(null);
  // Campaign 24 Wave B (IA_DEFECT finding): read-only "view contents" sheet,
  // matching MyMealsScreen's D6 inspect capability. Holds the already-loaded
  // list row (name/totals/total_servings); the per-ingredient breakdown
  // below is a separate, read-only fetch because listRecipesWithTotals only
  // resolves the WHOLE-recipe total, not a per-ingredient one.
  const [inspecting, setInspecting] = useState(null); // recipe list row | null
  const [inspectItems, setInspectItems] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState(false);

  const [hiddenIds, setHiddenIds] = useState(() => new Set());
  const pendingDeleteRef = useRef(null);
  const visibleRecipes = useMemo(() => recipes.filter((r) => !hiddenIds.has(r.id)), [recipes, hiddenIds]);

  // Which view is showing: null until the first load says whether there are
  // recipes, then the person's own choice.
  const [view, setView] = useState(null); // null | 'mine' | 'ideas'
  const [ideaFilter, setIdeaFilter] = useState('all');
  // Null until read: no idea is offered before the "don't suggest" list is in.
  const [dislikeRefs, setDislikeRefs] = useState(null);
  const [idea, setIdea] = useState(null); // the meal open in CuratedMealSheet
  const [ideaLogging, setIdeaLogging] = useState(false);
  const [ideaSaving, setIdeaSaving] = useState(false);
  const ideaBusyRef = useRef(false);
  const ideas = useMemo(
    () => (dislikeRefs === null ? null : curatedIdeas({ userProfile, dislikeRefs, filter: ideaFilter })),
    [userProfile, dislikeRefs, ideaFilter],
  );

  const reload = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      setView((v) => v ?? 'mine');
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const rows = await listRecipesWithTotals(userId);
      setRecipes(rows);
      setView((v) => v ?? (rows.length ? 'mine' : 'ideas'));
    } catch (e) {
      logError('MyRecipesScreen.reload', e, { userId });
      setLoadError(true);
      setView((v) => v ?? 'mine');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    doNotSuggestRefs(userId).then((refs) => { if (!cancelled) setDislikeRefs(refs ?? []); });
    return () => { cancelled = true; };
  }, [userId]));

  // Read-only ingredient resolution for the open inspect sheet. Runs once
  // per recipe opened (not on every render); the outer row list only carries
  // the whole-recipe total, so this is the one extra read the sheet needs.
  // A read, same as reload() above; never writes to recipe_ingredients.
  useEffect(() => {
    if (!inspecting) {
      setInspectItems(null);
      setInspectError(false);
      setInspectLoading(false);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      setInspectLoading(true);
      setInspectError(false);
      try {
        const detail = await getRecipeWithIngredients(userId, inspecting.id);
        const rawIngredients = detail?.ingredients ?? [];
        const resolved = [];
        for (const ing of rawIngredients) {
          // eslint-disable-next-line no-await-in-loop
          const food = await resolveFoodRef(userId, ing.food_ref);
          const factor = (Number(ing.quantity_g) || 0) / 100;
          resolved.push({
            food_ref: ing.food_ref,
            name: food?.name ?? ing.food_ref,
            quantityG: ing.quantity_g,
            kcal: Math.round((Number(food?.kcal_100g) || 0) * factor),
          });
        }
        if (!cancelled) setInspectItems(resolved);
      } catch (e) {
        logError('MyRecipesScreen.inspect', e, { hasId: !!inspecting?.id });
        if (!cancelled) setInspectError(true);
      } finally {
        if (!cancelled) setInspectLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [inspecting, userId]);

  // One serving's weight, for the grams unit's starting amount. A read; if it
  // fails the unit still works from a typed amount.
  useEffect(() => {
    if (!servePrompt) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const food = await resolveFoodRef(userId, `recipe:${servePrompt.id}`);
        if (cancelled) return;
        // Founder ruling 2026-10-16 ("Add cooked weight"): grams are offered
        // only for a recipe with a cooked weight; without one its serving is
        // a share of the RAW ingredients, so it is logged in servings only.
        const known = Number(food?.serving_g) > 0 && food?.servings_only !== true;
        setServingG(known ? Number(food.serving_g) : null);
      } catch (e) {
        logError('MyRecipes.resolveServing', e, { hasId: !!servePrompt?.id });
      }
    })();
    return () => { cancelled = true; };
  }, [servePrompt, userId]);

  function onCreate() {
    navigation.navigate('RecipeBuilder', { mealSlot, entryDate });
  }

  function onEdit(recipe) {
    navigation.navigate('RecipeBuilder', { recipeId: recipe.id, mealSlot, entryDate });
  }

  // Tap a recipe to choose how many servings, then log to the slot the user
  // came from and drop back to where they were.
  function onLog(recipe) {
    if (loggingId) return;
    setServings(1);
    setUnit('servings');
    setGramsText('');
    setServingG(null);
    setServePrompt(recipe);
  }

  const fmtServings = (s) => (Number.isInteger(s) ? String(s) : s.toFixed(1));

  // Grams unit: the typed amount, and whether it can be written (the diary's
  // own 1 to 5000 g bound; logFoodEntry re-checks it).
  const gramsNum = parseDecimalInput(gramsText);
  const gramsValid = isValidEntryGrams(gramsNum);
  const canLog = unit === 'servings' || gramsValid;

  function pickUnit(next) {
    if (next === unit) return;
    haptics.selection();
    if (next === 'grams' && gramsText === '') {
      // Start from what the servings amount comes to.
      const start = servingG ? Math.round(servingG * servings) : 100;
      setGramsText(String(Math.min(MAX_ENTRY_GRAMS, Math.max(1, start))));
    }
    setUnit(next);
  }

  // Commit the log with the chosen servings. applyRecipeToDiary returns null
  // when the recipe has no resolvable ingredients yet, so we tell them to add one.
  async function confirmLog() {
    const recipe = servePrompt;
    if (!recipe || loggingId || !canLog) return;
    setLoggingId(recipe.id);
    try {
      // LOC-1207 (F-260): the guard expands a `recipe:` ref into its ingredients, so the recipe name and
      // every ingredient are checked against the person's allergens before it is logged.
      const asked = [{ foodRef: `recipe:${recipe.id}`, name: recipe.name }];
      if (!(await confirmItemsBeforeLogging(userId, asked, allergenTags, { groupName: recipe.name }))) {
        setLoggingId(null);
        return;
      }
      const id = await applyRecipeToDiary(
        userId,
        recipe.id,
        unit === 'grams' ? { mealSlot, entryDate, grams: gramsNum } : { mealSlot, entryDate, servings },
      );
      if (id) {
        // The house undo toast (R12). The toast provider is app-level, so it
        // survives the goBack below; Undo deletes the one row this log wrote.
        const undo = await undoForAdd(userId, [id]);
        toast.show(addedMessage(recipe.name ?? 'Recipe', mealName(mealSlot),
          unit === 'grams' ? `${Math.round(gramsNum)} g` : `${servings} ${plural(servings, 'serving')}`), {
          variant: 'undo',
          key: entryToastKey(id),
          action: { label: 'Undo', onPress: () => undoRecipeLog(undo) },
        });
        setServePrompt(null);
        closeAfterAdding(navigation, route?.key);
        return;
      }
      setLoggingId(null);
      setServePrompt(null);
      toast.show('Add at least one ingredient first.', { variant: 'info' });
    } catch (e) {
      logError('MyRecipes.applyRecipe', e, { mealSlot });
      setLoggingId(null);
      setServePrompt(null);
      toast.show('That recipe was not logged. Try again in a moment.', { variant: 'error' });
    }
  }

  // A food changed since it was added is the person's own by then, so it stays, in the Diary's words for a copy.
  const sayKept = (kept) => {
    if (kept > 0) toast.show(`${kept} ${plural(kept, 'food')} you changed ${plural(kept, 'was', 'were')} kept.`, { variant: 'info' });
  };

  // The recipe toast's Undo (`undo` is undoForAdd's).
  async function undoRecipeLog(undo) {
    try {
      sayKept(await undo());
    } catch (e) {
      logError('MyRecipes.undoRecipeLog', e);
      toast.show('That recipe was not removed. You can remove it from the diary.', { variant: 'error' });
    }
  }

  // Delete with Undo (house rule: a reversible removal commits with an undo
  // toast, not a confirm). There is no recipe restore in the data layer, so the
  // row is hidden at once and the soft delete is committed after the Undo
  // window, or sooner if another delete starts or the screen closes. Undo
  // simply un-hides the row, in its original place. Past diary entries logged
  // from the recipe are never touched.
  const commitPendingDelete = useCallback(async () => {
    const pending = pendingDeleteRef.current;
    if (!pending) return;
    pendingDeleteRef.current = null;
    clearTimeout(pending.timer);
    const { recipe } = pending;
    try {
      await deleteRecipe(userId, recipe.id);
    } catch (e) {
      logError('MyRecipes.deleteRecipe', e, { hasId: !!recipe.id });
      setHiddenIds((prev) => { const next = new Set(prev); next.delete(recipe.id); return next; });
      toast.show('That recipe was not deleted. Try again in a moment.', { variant: 'error' });
      return;
    }
    // Haptics completion pass (2026-07-10): data-first, this deletes the recipe
    // TEMPLATE (past diary entries logged from it are unaffected), so it
    // carries none of the diary-marking exclusion.
    haptics.commit();
    setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
    setHiddenIds((prev) => { const next = new Set(prev); next.delete(recipe.id); return next; });
  }, [userId, toast]);

  // Closing the screen inside the Undo window commits the delete.
  const commitPendingRef = useRef(commitPendingDelete);
  commitPendingRef.current = commitPendingDelete;
  useEffect(() => () => { commitPendingRef.current(); }, []);

  async function onDelete(recipe) {
    await commitPendingDelete();
    setHiddenIds((prev) => new Set(prev).add(recipe.id));
    const timer = setTimeout(() => { commitPendingDelete(); }, UNDO_WINDOW_MS);
    pendingDeleteRef.current = { recipe, timer };
    toast.show(`${recipe.name} deleted.`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: () => {
          const pending = pendingDeleteRef.current;
          if (!pending || pending.recipe.id !== recipe.id) return;
          clearTimeout(pending.timer);
          pendingDeleteRef.current = null;
          haptics.selection();
          setHiddenIds((prev) => { const next = new Set(prev); next.delete(recipe.id); return next; });
        },
      },
    });
  }

  // Adding an idea is the Suggested tab's own add: the allergen question, the
  // meal's foods written in one go, then back to where the person was.
  async function logIdea(factor = 1) {
    const meal = idea;
    if (!userId || !meal || ideaBusyRef.current) return;
    ideaBusyRef.current = true;
    setIdeaLogging(true);
    try {
      if (!(await confirmCuratedMeal(userId, meal, { mealSlot, allergenTags }))) return;
      const ids = await logCuratedMealEntries(userId, meal.id, { mealSlot, entryDate, factor });
      if (!ids.length) throw new Error('meal has nothing to log');
      setIdea(null);
      const undo = await undoForAdd(userId, ids);
      toast.show(addedMessage(meal.name, mealName(mealSlot)), {
        variant: 'undo',
        ...(ids.length === 1 ? { key: entryToastKey(ids[0]) } : null),
        action: { label: 'Undo', onPress: () => undoIdeaLog(undo) },
      });
      closeAfterAdding(navigation, route?.key);
    } catch (e) {
      logError('MyRecipes.logCuratedMeal', e, { mealId: meal.id });
      toast.show('That meal was not added. Try again in a moment.', { variant: 'error' });
    } finally {
      ideaBusyRef.current = false;
      setIdeaLogging(false);
    }
  }

  // An idea writes one row per food, so Undo removes them all in one call.
  async function undoIdeaLog(undo) {
    try {
      sayKept(await undo());
    } catch (e) {
      logError('MyRecipes.undoCuratedMeal', e);
      toast.show('That meal was not removed. You can remove its foods from the diary.', { variant: 'error' });
    }
  }

  async function saveIdea() {
    const meal = idea;
    if (!userId || !meal || ideaBusyRef.current) return;
    ideaBusyRef.current = true;
    setIdeaSaving(true);
    try {
      // A recipe deleted a moment ago must not count as "already there". Only that
      // one is committed early; any other delete keeps its Undo.
      if (pendingDeleteRef.current?.recipe.name === meal.name) await commitPendingDelete();
      if (await saveCuratedMealAsRecipe(userId, meal.id) === 'exists') {
        toast.show('Already in your recipes.', { variant: 'info' });
        return;
      }
      haptics.commit();
      toast.show('Saved to your recipes.', { variant: 'success' });
      await reload();
    } catch (e) {
      logError('MyRecipes.saveCuratedMeal', e, { mealId: meal.id });
      toast.show('That meal was not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      ideaBusyRef.current = false;
      setIdeaSaving(false);
    }
  }

  function renderIdea({ item }) {
    const facts = joinDot(
      item.method ? `${item.method.minutes} min` : null,
      shown(hideNumbers, `${formatEnergy(item.macros.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`),
      shown(hideNumbers, `${formatGrams(Math.round(item.macros.protein))} protein`),
    );
    return (
      <View style={[styles.row, { paddingHorizontal: side }]}>
        <Press
          style={styles.rowMain}
          onPress={() => { haptics.selection(); setIdea(item); }}
          label={`Open ${item.name}. ${facts}`}
        >
          <View style={styles.rowText}>
            <T role="label">{item.name}</T>
            <T role="detail" tone="muted">{facts}</T>
          </View>
          <Icon name="chevron" role="inline" color={t.colors.textMuted} />
        </Press>
      </View>
    );
  }

  function renderItem({ item }) {
    const busy = loggingId === item.id;
    // L05-MR1 / F-290: per serving, in the app's one macro format ("15 P · 20 C · 5 F").
    const per = item.totals ? perServingTotals(item.totals, item.total_servings) : null;
    // The method sits inside the notes text; the row shows the notes without it.
    const { notes } = splitRecipeNotes(item.notes);
    // Swipe left: Edit and Delete, the row's own buttons (Delete commits with an Undo toast, so no full swipe). Logging stays the tap.
    const swipeActions = [
      { key: 'edit', label: `Edit ${item.name}`, shortLabel: 'Edit', icon: 'create-outline', onPress: () => onEdit(item) },
      { key: 'delete', label: `Delete ${item.name}`, shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: () => onDelete(item) },
    ];
    return (
      <SwipeActionsRow actions={swipeActions} enabled={!loggingId} rowBackground={t.colors.background}>
      <View style={[styles.row, { paddingHorizontal: side }]}>
        <Press
          style={styles.rowMain}
          onPress={() => { haptics.selection(); onLog(item); }}
          disabled={!!loggingId}
          label={`Log ${item.name}`}
          {...swipeAccessibilityProps(swipeActions)}
          accessibilityHint="Choose servings before adding it to your diary. Use the info button to view what is inside, or edit or delete"
        >
          <View style={styles.rowText}>
            <T role="label" numberOfLines={2}>{item.name}</T>
            <T role="detail" tone="muted">
              {item.total_servings} {item.total_servings === 1 ? 'serving' : 'servings'}
              {notes ? `${DOT_JOIN}${notes}` : ''}
            </T>
            {/* L05-MR1 (2026-07-09 design audit): recipe rows showed no
                calories/macros, unlike saved-meal rows. Shown per serving
                (dividing the whole-recipe total by total_servings) and
                labelled as such, since an unlabelled whole-recipe number
                sitting next to "N servings" read as ambiguous about which
                one it was. */}
            {per && !hideNumbers ? (
              <T role="detail" tone="muted">
                {joinDot(`${formatEnergy(per.kcal, energyUnit)} ${energyUnitLabel(energyUnit)} per serving`, `${Math.round(per.protein)} P`, `${Math.round(per.carbs)} C`, `${Math.round(per.fat)} F`)}
              </T>
            ) : null}
          </View>
          {busy
            ? <ActivityIndicator size="small" color={t.colors.primary} />
            : (
              <View style={styles.logMark}>
                <Icon name="plus" role="inline" color={t.colors.textPrimary} />
                <T role="action">Log</T>
              </View>
            )}
        </Press>
        <View style={styles.rowActions}>
          {/* Campaign 24 Wave B (IA_DEFECT finding): read-only inspect
              entry point, matching MyMealsScreen.js:213-220's info-circle
              button (same icon, same a11y label pattern, same haptic).
              Placed first, ahead of Edit, so a non-committal "just check
              what's inside" is reachable before any editing/write surface. */}
          <Press
            onPress={() => { haptics.selection(); setInspecting(item); }}
            disabled={!!loggingId}
            visual={24}
            label={`View ${item.name}`}
          >
            <Icon name="information-circle-outline" role="control" color={t.colors.textMuted} />
          </Press>
          <Press
            onPress={() => { haptics.selection(); onEdit(item); }}
            disabled={!!loggingId}
            visual={24}
            label={`Edit ${item.name}`}
          >
            <Icon name="create-outline" role="control" color={t.colors.textMuted} />
          </Press>
          <Press
            onPress={() => onDelete(item)}
            disabled={!!loggingId}
            visual={24}
            label={`Delete ${item.name}`}
          >
            <Icon name="trash-outline" role="control" color={t.colors.textMuted} />
          </Press>
        </View>
      </View>
      </SwipeActionsRow>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      {/* Coherence pass: this screen is presented as a modal (RootNavigator
          DiaryStack), so it carries the same ModalHeader chrome as its
          sibling food modals (Add food, Scan, Recipe builder) rather than a
          pushed-screen BackHeader. */}
      <ModalHeader
        title="Recipes"
        onClose={() => navigation.goBack()}
        // Design audit r8 V-063: with no recipes the empty state's button is the one way to create; the header "+" shows
        // once there is a list to add to, and over Ideas, where that button is not on screen.
        rightAccessory={(view !== 'ideas' && !loading && !loadError && visibleRecipes.length === 0) ? undefined : (
          <Press onPress={() => { haptics.selection(); onCreate(); }} visual={24} label="New recipe">
            <Icon name="plus" role="control" color={t.colors.textPrimary} />
          </Press>
        )}
      />

      {view === null ? (
        <View style={{ paddingHorizontal: side }}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : (
        <>
          <View style={{ paddingHorizontal: side }}>
            <SegmentedControl options={VIEWS} value={view} onChange={(v) => { haptics.selection(); setView(v); }} accessibilityLabel="Recipes view" variant="tabs" />
          </View>
          {view === 'ideas' ? (
            ideas === null ? (
              <View style={{ paddingHorizontal: side }}>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </View>
            ) : (
              <FlashList
                key="ideas"
                data={ideas}
                keyExtractor={(m) => m.id}
                renderItem={renderIdea}
                contentContainerStyle={styles.listContent}
                ListHeaderComponent={(
                  <View style={[styles.filters, { paddingHorizontal: side }]}>
                    <ChipRow options={IDEA_FILTERS} value={ideaFilter} onChange={setIdeaFilter} accessibilityLabel="Kind of meal" />
                  </View>
                )}
                ListEmptyComponent={(
                  <View style={{ paddingHorizontal: side }}>
                    <EmptyState text="No ideas here fit your dietary needs. Your own recipes are under My recipes." />
                  </View>
                )}
              />
            )
          ) : loading ? (
            <View style={{ paddingHorizontal: side }}>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : loadError ? (
            <View style={{ paddingHorizontal: side }}>
              <EmptyState
                icon="warning-outline"
                title="Your recipes did not load"
                text="These could not be loaded. Your saved recipes have not been changed."
                actionLabel="Try again"
                onAction={reload}
              />
            </View>
          ) : visibleRecipes.length === 0 ? (
            // Design round 2 (2026-12-19, R5): the empty state sits in the upper third, not hard against the header.
            <View style={{ paddingHorizontal: side, paddingTop: redesignTokens.space.sectionGap }}>
              {/* Design round 4 (2026-12-20, X-042): a panel with its one primary action, as the Community empties are, not a bold
                  heading floating on the page above an outline button. */}
              <QuietEmpty
                title="Create your first recipe"
                text="Save the ingredients once, then log the recipe in one tap whenever you eat it."
                actionLabel="Create a recipe"
                onAction={onCreate}
              />
            </View>
          ) : (
            <FlashList
              key="mine"
              data={visibleRecipes}
              keyExtractor={(r) => r.id}
              renderItem={renderItem}
              contentContainerStyle={styles.listContent}
            />
          )}
        </>
      )}

      <BottomSheet
        visible={!!servePrompt}
        onClose={() => { if (!loggingId) setServePrompt(null); }}
        accessibilityLabel="Choose recipe amount"
        keyboardAvoiding
        sheetStyle={styles.servingsSheet}
      >
        <T role="sheetTitle" style={styles.centred} numberOfLines={2} accessibilityRole="header">{servePrompt?.name}</T>
        {servingG ? (
          <View style={styles.unitRow} accessibilityRole="radiogroup" accessibilityLabel="Amount unit">
            <Chip
              label="Servings"
              selected={unit === 'servings'}
              onPress={() => pickUnit('servings')}
              accessibilityRole="radio"
            />
            <Chip
              label="Grams"
              selected={unit === 'grams'}
              onPress={() => pickUnit('grams')}
              accessibilityRole="radio"
            />
          </View>
        ) : null}
        {unit === 'servings' ? (
          <>
            <T role="sub" tone="muted">How many servings did you eat?</T>
            {servingG ? null : (
              <T role="sub" tone="muted">
                To log this recipe in grams, add its cooked weight when you edit it.
              </T>
            )}
            <Stepper
              value={servings}
              onChange={setServings}
              min={0.5}
              max={20}
              step={0.5}
              label="servings"
              formatValue={fmtServings}
              valueLabel={`${fmtServings(servings)} servings`}
              decreaseLabel="Fewer servings"
              increaseLabel="More servings"
              hitSlop={8}
              style={styles.servingsStepper}
            />
          </>
        ) : (
          <>
            <T role="sub" tone="muted">
              {servingG
                ? `How many grams of the cooked recipe did you eat? One serving is ${Math.round(servingG)} g.`
                : 'How many grams of the cooked recipe did you eat?'}
            </T>
            <Stepper
              value={Number.isFinite(gramsNum) ? Math.min(MAX_ENTRY_GRAMS, Math.max(0, gramsNum)) : 0}
              onChange={(g) => setGramsText(String(Math.round(g)))}
              min={1}
              max={MAX_ENTRY_GRAMS}
              step={10}
              label="grams"
              formatValue={(v) => `${v} g`}
              valueLabel={Number.isFinite(gramsNum) ? `${gramsNum} grams` : 'No amount'}
              decreaseLabel="Fewer grams"
              increaseLabel="More grams"
              style={styles.gramsStepper}
              centre={(
                <TextField
                  size="sm"
                  value={gramsText}
                  onChangeText={(v) => setGramsText(v.replace(/[^0-9.,]/g, ''))}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  accessibilityLabel="Amount in grams"
                  inputStyle={styles.gramsInput}
                />
              )}
            />
          </>
        )}
        <Button
          title={addTitle(mealName(mealSlot))}
          onPress={confirmLog}
          loading={!!loggingId}
          disabled={!canLog}
          disabledReason="Enter an amount from 1 to 5000 grams."
        />
      </BottomSheet>

      <RecipeDetailSheet
        visible={!!inspecting}
        recipe={inspecting}
        items={inspectItems}
        loading={inspectLoading}
        loadError={inspectError}
        energyUnit={energyUnit}
        onClose={() => setInspecting(null)}
      />

      <CuratedMealSheet
        visible={!!idea}
        meal={idea}
        logging={ideaLogging}
        saving={ideaSaving}
        energyUnit={energyUnit}
        mealLabel={mealName(mealSlot)}
        onLog={logIdea}
        onSave={saveIdea}
        onClose={() => setIdea(null)}
      />
    </SafeAreaView>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  // Hairline rows (the approved list grammar): one rule above each row.
  row: {
    paddingVertical: S.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: redesignTokens.color.rule,
    gap: S.sm,
  },
  rowMain: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
  },
  rowText: { flex: 1, minWidth: 0, gap: S.xs },
  logMark: { flexDirection: 'row', alignItems: 'center', gap: S.xs },
  // 24 dp glyphs with a 12 dp hit slop are 48 dp targets (D230 R16).
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: S.xl },
  listContent: { paddingTop: S.sm, paddingBottom: S.xl },
  filters: { paddingTop: S.sm, paddingBottom: S.md },
  // Servings picker bottom sheet (food audit F-4)
  servingsSheet: { alignItems: 'center' },
  centred: { textAlign: 'center' },
  servingsStepper: { justifyContent: 'center', alignSelf: 'center' },
  unitRow: { flexDirection: 'row', justifyContent: 'center', gap: S.sm },
  gramsStepper: { alignSelf: 'stretch' },
  gramsInput: { textAlign: 'center' },
});
