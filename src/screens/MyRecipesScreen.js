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
 * Voice rules from CLAUDE.md and COACHING_VOICE_SYNTHESIS_LOCKED.
 * No em dashes; plain spoken voice; British English.
 */
import { todayLocalKey } from '../lib/dayKey';
import { appAlert } from '../components/AppAlert';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import Text from '../components/Text';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fontSize, spacing, type, radius, circle } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SkeletonRow } from '../components/Skeleton';
import ModalHeader from '../components/ModalHeader';
import EmptyState from '../components/EmptyState';
import Stepper from '../components/Stepper';
import Chip from '../components/Chip';
import TextField from '../components/TextField';
import BottomSheet from '../components/BottomSheet';
import Button from '../components/Button';
import RecipeDetailSheet from '../components/food/RecipeDetailSheet';
import { useToast } from '../components/Toast';
import { energyUnitLabel, DOT_JOIN, formatEnergy } from '../lib/format';
import { perServingTotals } from '../lib/food/macros';
import {
  listRecipesWithTotals, deleteRecipe, applyRecipeToDiary, getRecipeWithIngredients, deleteFoodEntry,
} from '../lib/food/db';
import { resolveFoodRef } from '../lib/food/sources/localCache';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import { mealSlotLabel } from '../lib/food/mealSlots';
import { isValidEntryGrams, MAX_ENTRY_GRAMS } from '../lib/food/servingEntry';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { touchTarget } from '../styles/layout';
import * as haptics from '../lib/haptics';

// D230 R16: the row's icon buttons are 40 dp boxes; this slop on each side
// brings them to the 48 dp minimum (and no further, so neighbouring buttons
// do not take each other's touches).
const ACTION_BOX = 40;
const ACTION_SLOP = (touchTarget.minimum - ACTION_BOX) / 2;

export default function MyRecipesScreen({ navigation, route }) {
  const { user } = useAppStore(useShallow((s) => ({ user: s.user })));
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const userId = user?.id;
  const toast = useToast();
  // CP-10 batch D (2026-07-10): live theme (src/hooks/useTheme.js).
  // Memoised because this is a list-heavy screen (renderItem runs once per
  // FlashList row). See buildLiveStyles header comment after the frozen
  // `styles` block below.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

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

  const reload = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const rows = await listRecipesWithTotals(userId);
      setRecipes(rows);
    } catch (e) {
      logError('MyRecipesScreen.reload', e, { userId });
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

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
      const id = await applyRecipeToDiary(
        userId,
        recipe.id,
        unit === 'grams' ? { mealSlot, entryDate, grams: gramsNum } : { mealSlot, entryDate, servings },
      );
      if (id) {
        // The house undo toast (R12). The toast provider is app-level, so it
        // survives the goBack below; Undo deletes the one row this log wrote.
        toast.show(`${recipe.name ?? 'Recipe'} added to ${mealSlotLabel(mealSlot)}.`, {
          variant: 'undo',
          action: { label: 'Undo', onPress: () => undoRecipeLog(id) },
        });
        setServePrompt(null);
        navigation.goBack();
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

  // The recipe toast's Undo: the existing single-row delete path.
  async function undoRecipeLog(entryId) {
    try {
      await deleteFoodEntry(entryId, userId);
    } catch (e) {
      logError('MyRecipes.undoRecipeLog', e);
      toast.show('That recipe was not removed. You can remove it from the diary.', { variant: 'error' });
    }
  }

  function onDelete(recipe) {
    appAlert(
      `Delete "${recipe.name}"?`,
      'The recipe goes from your list. Past entries you logged from it stay in your diary.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRecipe(userId, recipe.id);
            } catch (e) {
              logError('MyRecipes.deleteRecipe', e, { hasId: !!recipe.id });
              toast.show('That recipe was not deleted. Try again in a moment.', { variant: 'error' });
              return;
            }
            // Haptics completion pass (2026-07-10): data-first, this
            // deletes the recipe TEMPLATE (past diary entries logged from
            // it are unaffected), so it carries none of the diary-marking
            // exclusion.
            haptics.commit();
            reload();
          },
        },
      ],
    );
  }

  function renderItem({ item }) {
    const busy = loggingId === item.id;
    return (
      <View style={[styles.row, live.row]}>
        <TouchableOpacity
          style={styles.rowMain}
          onPress={() => { haptics.selection(); onLog(item); }}
          disabled={!!loggingId}
          accessibilityRole="button"
          accessibilityLabel={`Log ${item.name}`}
          accessibilityHint="Choose servings before adding it to your diary. Use the info button to view what is inside, or edit or delete"
        >
          <View style={styles.rowText}>
            <Text style={[styles.name, live.name]} numberOfLines={1}>{item.name}</Text>
            <Text style={[styles.meta, live.meta]}>
              {item.total_servings} {item.total_servings === 1 ? 'serving' : 'servings'}
              {item.notes ? `${DOT_JOIN}${item.notes}` : ''}
            </Text>
            {/* L05-MR1 (2026-07-09 design audit): recipe rows showed no
                calories/macros, unlike saved-meal rows. Shown per serving
                (dividing the whole-recipe total by total_servings) and
                labelled as such, since an unlabelled whole-recipe number
                sitting next to "N servings" read as ambiguous about which
                one it was. */}
            {item.totals ? (
              <Text style={[styles.meta, live.meta]}>
                {formatEnergy(perServingTotals(item.totals, item.total_servings).kcal, energyUnit)} {energyUnitLabel(energyUnit)} per serving{DOT_JOIN}P {perServingTotals(item.totals, item.total_servings).protein}g
              </Text>
            ) : null}
          </View>
          {busy
            ? <ActivityIndicator size="small" color={t.colors.primary} />
            : (
              <View style={[styles.logPill, live.logPill]}>
                <Ionicons name="add" size={16} color={t.colors.primary} />
                <Text style={[styles.logPillText, live.logPillText]}>Log</Text>
              </View>
            )}
        </TouchableOpacity>
        <View style={styles.rowActions}>
          {/* Campaign 24 Wave B (IA_DEFECT finding): read-only inspect
              entry point, matching MyMealsScreen.js:213-220's info-circle
              button (same icon, same a11y label pattern, same haptic).
              Placed first, ahead of Edit, so a non-committal "just check
              what's inside" is reachable before any editing/write surface. */}
          <TouchableOpacity
            onPress={() => { haptics.selection(); setInspecting(item); }}
            disabled={!!loggingId}
            hitSlop={ACTION_SLOP}
            accessibilityRole="button"
            accessibilityLabel={`View ${item.name}`}
            style={styles.actionBtn}
          >
            <Ionicons name="information-circle-outline" size={18} color={t.colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { haptics.selection(); onEdit(item); }}
            disabled={!!loggingId}
            hitSlop={ACTION_SLOP}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${item.name}`}
            style={styles.actionBtn}
          >
            <Ionicons name="create-outline" size={18} color={t.colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onDelete(item)}
            disabled={!!loggingId}
            hitSlop={ACTION_SLOP}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.name}`}
            style={styles.actionBtn}
          >
            <Ionicons name="trash-outline" size={18} color={t.colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      {/* Coherence pass: this screen is presented as a modal (RootNavigator
          DiaryStack), so it carries the same ModalHeader chrome as its
          sibling food modals (Add food, Scan, Recipe builder) rather than a
          pushed-screen BackHeader. */}
      <ModalHeader
        title="Recipes"
        onClose={() => navigation.goBack()}
        rightAccessory={(
          <TouchableOpacity onPress={() => { haptics.selection(); onCreate(); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="New recipe">
            <Ionicons name="add" size={26} color={t.colors.primary} />
          </TouchableOpacity>
        )}
      />

      {loading ? (
        <View style={{ paddingHorizontal: t.screenPadding }}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : loadError ? (
        <EmptyState
          icon="warning-outline"
          title="Your recipes did not load"
          text="These could not be loaded. Your saved recipes have not been changed."
          actionLabel="Try again"
          onAction={reload}
        />
      ) : recipes.length === 0 ? (
        <EmptyState
          icon="restaurant-outline"
          title="Create your first recipe"
          text="Save the ingredients once, then log the recipe in one tap whenever you eat it."
          actionLabel="Create a recipe"
          onAction={onCreate}
        />
      ) : (
        <FlashList
          data={recipes}
          keyExtractor={(r) => r.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
        />
      )}

      <BottomSheet
        visible={!!servePrompt}
        onClose={() => { if (!loggingId) setServePrompt(null); }}
        accessibilityLabel="Choose recipe amount"
        keyboardAvoiding
        sheetStyle={styles.servingsSheet}
      >
        <Text style={[styles.sheetTitle, live.sheetTitle]} numberOfLines={1} accessibilityRole="header">{servePrompt?.name}</Text>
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
            <Text style={[styles.sheetSub, live.sheetSub]}>How many servings did you eat?</Text>
            {servingG ? null : (
              <Text style={[styles.sheetSub, live.sheetSub]}>
                To log this recipe in grams, add its cooked weight when you edit it.
              </Text>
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
            <Text style={[styles.sheetSub, live.sheetSub]}>
              {servingG
                ? `How many grams of the cooked recipe did you eat? One serving is ${Math.round(servingG)} g.`
                : 'How many grams of the cooked recipe did you eat?'}
            </Text>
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
            {!gramsValid && gramsText !== '' ? (
              <Text style={[styles.sheetSub, live.sheetSub]}>Enter an amount from 1 to 5000 grams.</Text>
            ) : null}
          </>
        )}
        <Button
          title={`Add to ${mealSlotLabel(mealSlot)}`}
          onPress={confirmLog}
          loading={!!loggingId}
          disabled={!canLog}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  row: {
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  rowMain: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowText: { flex: 1, minWidth: 0 },
  name: { ...type.bodyStrong, color: colors.textPrimary },
  meta: { color: colors.textMuted, fontSize: fontSize.sm, marginTop: spacing.xxs },
  logPill: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logPillText: { ...type.label, color: colors.primary },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionBtn: {
    width: ACTION_BOX,
    height: ACTION_BOX,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: circle(ACTION_BOX),
  },
  // Servings picker bottom sheet (food audit F-4)
  servingsSheet: { alignItems: 'center' },
  sheetTitle: { ...type.title, color: colors.textPrimary, textAlign: 'center' },
  sheetSub: { color: colors.textMuted, fontSize: fontSize.sm },
  servingsStepper: { justifyContent: 'center', alignSelf: 'center' },
  unitRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  gramsStepper: { alignSelf: 'stretch' },
  gramsInput: { textAlign: 'center' },
});

// CP-10 batch D (2026-07-10): the frozen `styles` block above stays
// byte-identical. This mirrors ONLY the colour/fontSize/type-bearing
// sub-properties of the matching frozen style, at identical rest values, so
// this screen's tokens stay live under a theme/accessibility toggle. Pure
// layout keys (flex/gap/padding/width, no token) are correctly omitted --
// there is nothing to unfreeze for them.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    row: { paddingHorizontal: t.screenPadding, borderBottomColor: t.colors.borderSubtle },
    name: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    meta: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    logPill: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.border },
    logPillText: { ...t.type.label, color: t.colors.primary },
    sheetTitle: { ...t.type.title, color: t.colors.textPrimary },
    sheetSub: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
  };
}
