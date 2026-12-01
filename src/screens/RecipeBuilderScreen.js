/**
 * RecipeBuilderScreen
 *
 * Create or edit a recipe. Persists name, total servings, notes,
 * and an ordered ingredient list. Live macros preview shows total
 * and per-serving figures derived from each ingredient's macros
 * scaled by its quantity in grams.
 *
 * Ingredient picking reuses FoodSearchScreen in `pickMode: 'recipe'`.
 * On pick, that screen navigates back here with route param
 * `addedIngredient: { food_ref, name, quantity_g, food }` which a
 * useEffect appends to local state and then clears.
 *
 * Save flow:
 *   - new recipe   -> createRecipe + setRecipeIngredients (atomic)
 *   - edit recipe  -> updateRecipe(patch) + setRecipeIngredients
 *
 * D230 R15, R16 and R18 (food level-up 2026-10-16): every failure is a full
 * sentence that says what happened and what to do, a failed save or link
 * import logs its cause first, the "we" in the import hint is gone, and the
 * remove icon is a 48 dp target (24 dp glyph plus the house 12 dp hit slop).
 *
 * Voice rules from CLAUDE.md: no em dashes; plain spoken voice;
 * British English; no marketing absolutes.
 */
import { todayLocalKey } from '../lib/dayKey';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { parseCookedWeight, MAX_COOKED_WEIGHT_G } from '../lib/food/recipeWeight';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity,
} from 'react-native';
import Text from '../components/Text';
// Campaign item 14 (D25): react-native-keyboard-controller outside sheets.
// KeyboardAwareScrollView replaces the ScrollView + KeyboardAvoidingView
// pair below; KeyboardGestureArea adds cross-platform interactive
// (drag-to-dismiss) keyboard handling.
import { KeyboardAwareScrollView, KeyboardGestureArea } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, spacing, radius, type, iconSize, hitSlop } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { formatEnergy, energyUnitLabel } from '../lib/format';
import {
  createRecipe, updateRecipe, getRecipeWithIngredients,
  setRecipeIngredients, computeRecipeMacros,
  recipeBasisG, rescaleRecipeRecents,
} from '../lib/food/db';
import { resolveFoodRef } from '../lib/food/sources/localCache';
import { importRecipeFromUrl } from '../lib/food/recipeImport';
import { searchFoods } from '../lib/food/waterfall';
import { mapWithConcurrency } from '../lib/food/concurrency';
import { SkeletonRow } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import EmptyState from '../components/EmptyState';
import ModalHeader from '../components/ModalHeader';
import Button from '../components/Button';
import SectionLabel from '../components/SectionLabel';
import TextField from '../components/TextField';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';

// FOOD-002: an ingredient row is only persisted (and only resolves later) when
// it has a food_ref and a finite, positive gram amount. This mirrors exactly
// the filter setRecipeIngredients applies, so the builder can block a save that
// would otherwise drop rows and leave an unresolvable shell.
function isUsableIngredient(ing) {
  const q = Number(ing?.quantity_g);
  return !!ing?.food_ref && Number.isFinite(q) && q > 0;
}

export default function RecipeBuilderScreen({ navigation, route }) {
  const { user } = useAppStore(useShallow((s) => ({ user: s.user })));
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const userId = user?.id;
  const toast = useToast();
  // CP-10 batch E (2026-07-10): live theme (src/hooks/useTheme.js). This
  // screen never renders a FlatList/FlashList/SectionList row (ingredients
  // render via .map inside a KeyboardAwareScrollView), so an unmemoised call
  // matches AddCustomFoodScreen's own precedent (batch D).
  const t = useTheme();
  const live = buildLiveStyles(t);

  const recipeId = route?.params?.recipeId ?? null;
  const mealSlot = route?.params?.mealSlot ?? 'snack';
  const entryDate = route?.params?.entryDate ?? todayLocalKey();

  const [name, setName] = useState('');
  const [totalServings, setTotalServings] = useState('4');
  const [notes, setNotes] = useState('');
  // Founder ruling 2026-10-16 ("Add cooked weight"): the whole dish's weight
  // once cooked, optional. With it a recipe can be logged in grams of the
  // cooked dish; without it, in servings only. Held as typed text.
  const [cookedWeight, setCookedWeight] = useState('');
  // Ingredients held locally until save. Each entry:
  // { id?, food_ref, quantity_g, food }
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(!!recipeId);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const loadedRef = useRef(false);

  // Initial load for edit mode.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!recipeId) {
        setLoadError(false);
        setLoading(false);
        return;
      }
      if (loadedRef.current) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError(false);
      try {
        const recipe = await getRecipeWithIngredients(userId, recipeId);
        if (cancelled) return;
        if (!recipe) throw new Error('Recipe not found');
        setName(recipe.name ?? '');
        setTotalServings(String(recipe.total_servings ?? 4));
        setCookedWeight(Number(recipe.cooked_weight_g) > 0 ? String(recipe.cooked_weight_g) : '');
        setNotes(recipe.notes ?? '');
        // Resolve each ingredient's food so the preview can show
        // names + per-100g macros.
        const resolved = [];
        for (const ing of recipe.ingredients) {
          const food = await resolveFoodRef(userId, ing.food_ref);
          resolved.push({
            id: ing.id,
            food_ref: ing.food_ref,
            quantity_g: ing.quantity_g,
            food: food || { name: ing.food_ref, food_ref: ing.food_ref },
          });
        }
        if (cancelled) return;
        setIngredients(resolved);
        loadedRef.current = true;
      } catch (e) {
        if (!cancelled) {
          setLoadError(true);
          logError('RecipeBuilder.load', e, { userId, recipeId });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [recipeId, userId, loadAttempt]);

  // Accept newly-picked ingredients handed back by FoodSearchScreen
  // via route params. Append + clear so a screen focus event doesn't
  // re-add the same one.
  const incoming = route?.params?.addedIngredient;
  useEffect(() => {
    if (!incoming) return;
    setIngredients((prev) => [
      ...prev,
      {
        food_ref: incoming.food_ref,
        quantity_g: Number(incoming.quantity_g) || 0,
        food: incoming.food || { name: incoming.name ?? incoming.food_ref },
      },
    ]);
    navigation.setParams({ addedIngredient: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  const macros = useMemo(
    () => computeRecipeMacros(ingredients, Number(totalServings)),
    [ingredients, totalServings],
  );

  function onPickIngredient() {
    navigation.navigate('FoodSearch', {
      pickMode: 'recipe',
      returnTo: 'RecipeBuilder',
      mealSlot, entryDate,
    });
  }

  function onRetryLoad() {
    loadedRef.current = false;
    setLoadAttempt((n) => n + 1);
  }

  // Best-effort import from a web URL. Reads a schema.org Recipe out
  // of the page's JSON-LD, sets the name, and matches each ingredient
  // string to the top food-search hit. The user reviews every amount,
  // so a rough top-hit match is fine. Never blocks the manual builder.
  async function onImportFromWeb() {
    const url = importUrl.trim();
    if (!url || importing) return;
    setImporting(true);
    try {
      const parsed = await importRecipeFromUrl(url);
      if (!parsed) {
        toast.show('A recipe could not be read from that link. Check the link and try again.', { variant: 'warning' });
        return;
      }
      if (typeof parsed.name === 'string' && parsed.name.trim()) {
        setName(parsed.name.trim().slice(0, 80));
      }
      if (parsed.servings && Number(parsed.servings) > 0) {
        setTotalServings(String(parsed.servings));
      }
      const allLines = parsed.ingredients || [];
      // Cap the per-ingredient lookups: each falls through to two live food APIs
      // on a cache miss, and an untrusted page could list 150+ ingredients. 30 is
      // far above any real recipe; the rest are noted so nothing is silently lost.
      const MAX_IMPORT_INGREDIENTS = 30;
      const lines = allLines.slice(0, MAX_IMPORT_INGREDIENTS);
      const overflow = allLines.length - lines.length;
      let failedLookups = 0;
      // One bad lookup shouldn't sink the whole import. Only the first cause
      // is logged (noteFailure says whether this is the first): a dead
      // connection would otherwise write thirty identical errors.
      const noteFailure = () => {
        failedLookups += 1;
        return failedLookups === 1;
      };
      // D230 R17: every line is answered from the device first (the local
      // step only, no network); live lookups run only for the lines that found
      // nothing locally, and at most four at a time, so a thirty-line recipe
      // is no longer thirty network timeouts in a row.
      const IMPORT_LOOKUP_CONCURRENCY = 4;
      const localHits = await mapWithConcurrency(lines, IMPORT_LOOKUP_CONCURRENCY, async (line) => {
        try {
          const hits = await searchFoods(userId, line, { limit: 1, localOnly: true });
          return (hits && hits[0]) || null;
        } catch (e) {
          if (noteFailure()) logError('RecipeBuilder.importLookup', e, { lines: lines.length });
          return null;
        }
      });
      const missIdx = lines.map((_, i) => i).filter((i) => !localHits[i]);
      const liveHits = await mapWithConcurrency(missIdx, IMPORT_LOOKUP_CONCURRENCY, async (i) => {
        try {
          const hits = await searchFoods(userId, lines[i], { limit: 1 });
          return (hits && hits[0]) || null;
        } catch (e) {
          if (noteFailure()) logError('RecipeBuilder.importLookup', e, { lines: lines.length });
          return null;
        }
      });
      const foods = localHits.slice();
      missIdx.forEach((lineIndex, n) => { foods[lineIndex] = liveHits[n]; });
      // Line order is kept, whatever order the lookups finished in.
      const matched = foods.filter(Boolean).map((food) => ({
        food_ref: food.food_ref,
        quantity_g: Number(food.serving_g) > 0 ? Number(food.serving_g) : 100,
        food,
      }));
      if (matched.length > 0) {
        setIngredients((prev) => [...prev, ...matched]);
      }
      setImportUrl('');
      toast.show(
        `Imported ${matched.length} of ${lines.length} ingredients. Check the amounts.`
        + (overflow > 0 ? ` (${overflow} more not imported.)` : ''),
        { variant: matched.length > 0 ? 'success' : 'warning' },
      );
    } catch (e) {
      logError('RecipeBuilder.importFromUrl', e);
      toast.show('A recipe could not be read from that link. Check the link and try again.', { variant: 'warning' });
    } finally {
      setImporting(false);
    }
  }

  function onRemove(i) {
    setIngredients((prev) => prev.filter((_, idx) => idx !== i));
  }

  // Raw in-progress quantity text, keyed by ingredient index (pre-release sweep
  // 2026-07-27, B2). The field is controlled off the NUMBER, so coercing on
  // every keystroke made a fractional quantity impossible to type: "2." became
  // Number("2.") === 2, the field re-rendered as "2", and the decimal point the
  // user had just typed vanished before the next digit landed.
  const [qtyDrafts, setQtyDrafts] = useState({});

  function qtyValue(i, modelValue) {
    return qtyDrafts[i] !== undefined ? qtyDrafts[i] : modelValue;
  }

  function onChangeQty(i, raw) {
    // Filter to digits and separators so a stray character can't turn the whole
    // macro preview into NaN. The comma survives the filter and is normalised
    // by parseDecimalInput, so a comma-locale keyboard works (B1).
    const cleaned = raw.replace(/[^0-9.,]/g, '');
    setQtyDrafts((prev) => ({ ...prev, [i]: cleaned }));
    const parsed = parseDecimalInput(cleaned);
    const q = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setIngredients((prev) => prev.map((ing, idx) => idx === i ? { ...ing, quantity_g: q } : ing));
  }

  // Drop the draft on blur so the field re-renders from the committed value.
  function onBlurQty(i) {
    setQtyDrafts((prev) => {
      if (!(i in prev)) return prev;
      const next = { ...prev };
      delete next[i];
      return next;
    });
  }

  // Comma decimals ("2,5") read as the person means them (food audit
  // 2026-10-16), through the app's one number parser.
  const servingsValue = parseDecimalInput(totalServings);
  const canSave = name.trim().length > 0 && servingsValue > 0 && !saving;

  async function onSave() {
    if (!canSave) return;
    // FOOD-002: never persist an empty or unusable recipe. setRecipeIngredients
    // silently drops rows with no food_ref or a non-positive quantity, so a
    // recipe with none left saves as a shell that resolveFoodRef can't resolve
    // (grams <= 0 returns null) and the user could never log. Validate here and
    // keep the user on the builder with a clear, actionable reason rather than
    // silently filtering rows away.
    if (ingredients.length === 0) {
      toast.show('Add one ingredient before saving.', { variant: 'warning' });
      return;
    }
    const usable = ingredients.filter(isUsableIngredient);
    if (usable.length === 0) {
      toast.show('Give each ingredient an amount in grams before saving.', { variant: 'warning' });
      return;
    }
    if (usable.length < ingredients.length) {
      toast.show('Every ingredient needs an amount above 0 g. Fix or remove the empty ones.', { variant: 'warning' });
      return;
    }
    const servingsNum = servingsValue;
    if (!Number.isFinite(servingsNum) || servingsNum <= 0) {
      toast.show('Set how many servings this recipe makes.', { variant: 'warning' });
      return;
    }
    const cookedWeightG = parseCookedWeight(cookedWeight);
    if (cookedWeightG === undefined) {
      toast.show(`Enter the cooked weight in grams, from 1 to ${MAX_COOKED_WEIGHT_G.toLocaleString('en-GB')}, or leave it blank.`, { variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      let id = recipeId;
      // Food review D8: what a gram of the recipe meant BEFORE this save (its
      // cooked weight, else its ingredient grams), read before anything is
      // written, so the remembered portion can be rescaled once the recipe
      // AND its ingredients are saved. Best effort: a failed read only skips
      // the rescale.
      let oldBasisG = null;
      if (id) {
        try {
          oldBasisG = await recipeBasisG(userId, id);
        } catch (e) {
          logError('RecipeBuilder.readBasis', e);
        }
      }
      if (!id) {
        id = await createRecipe(userId, {
          name: name.trim(),
          totalServings: servingsNum,
          notes: notes.trim() || null,
          cookedWeightG,
        });
      } else {
        await updateRecipe(userId, id, {
          name: name.trim(),
          totalServings: servingsNum,
          notes: notes.trim() || null,
          cookedWeightG,
        });
      }
      await setRecipeIngredients(userId, id, ingredients.map((ing) => ({
        id: ing.id,
        food_ref: ing.food_ref,
        quantity_g: ing.quantity_g,
      })));
      if (oldBasisG > 0) {
        // Best effort, after both writes: never blocks or fails the save.
        try {
          await rescaleRecipeRecents(userId, id, oldBasisG);
        } catch (e) {
          logError('RecipeBuilder.rescaleRecents', e);
        }
      }
      navigation.goBack();
    } catch (e) {
      logError('RecipeBuilder.save', e, { isEdit: !!recipeId, ingredients: ingredients.length });
      toast.show('That recipe was not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <ModalHeader
        title={recipeId ? 'Edit recipe' : 'New recipe'}
        closePosition="left"
        onClose={() => navigation.goBack()}
        rightAccessory={(
          <Button
            title="Save"
            variant="tertiary"
            size="sm"
            onPress={onSave}
            loading={saving}
            disabled={!canSave}
            fullWidth={false}
            accessibilityLabel="Save recipe"
          />
        )}
      />

      {loading ? (
        <View style={{ paddingHorizontal: t.screenPadding, paddingTop: spacing.lg }}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : loadError ? (
        <View style={[styles.loadError, live.loadError]}>
          <EmptyState
            icon="restaurant-outline"
            title="This recipe did not load"
            text="The recipe details did not load. Try again before making changes."
            actionLabel="Try again"
            onAction={onRetryLoad}
          />
        </View>
      ) : (
      /* L03-C5 (2026-07-09 design audit) originally standardised this on the
         app's KeyboardAvoidingView pattern; campaign item 14 (D25) replaces
         it with the keyboard-controller equivalent. "Save" lives in the
         ModalHeader above (not a fixed footer under this scroll). */
      <KeyboardGestureArea interpolator="ios" style={styles.keyboardAvoid}>
      <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing.xxl }}>
        <View style={[styles.section, live.section]}>
          <View style={styles.importRow}>
            <TextField
              label="Import from web"
              value={importUrl}
              onChangeText={setImportUrl}
              placeholder="Paste a recipe link"
              placeholderTextColor={t.colors.textMuted}
              surface="surface"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              editable={!importing}
              accessibilityLabel="Recipe web address"
              containerStyle={styles.importField}
            />
            <Button
              title="Import"
              onPress={onImportFromWeb}
              loading={importing}
              disabled={importing || importUrl.trim().length === 0}
              fullWidth={false}
              accessibilityLabel="Import from web"
              style={styles.importButton}
            />
          </View>
          <Text style={[styles.importHint, live.importHint]}>
            Each ingredient is matched to a food with a rough amount. Check the amounts after importing.
          </Text>
        </View>

        <View style={[styles.section, live.section]}>
          <TextField
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Sunday chilli"
            placeholderTextColor={t.colors.textMuted}
            surface="surface"
            maxLength={80}
            autoFocus={!recipeId}
            accessibilityLabel="Name"
          />
        </View>

        <View style={[styles.row2, live.row2]}>
          <View style={[styles.section, live.section, { flex: 1, marginRight: spacing.md }]}>
            <TextField
              label="Total servings"
              value={totalServings}
              onChangeText={setTotalServings}
              placeholder="4"
              placeholderTextColor={t.colors.textMuted}
              surface="surface"
              keyboardType="decimal-pad"
              maxLength={5}
              accessibilityLabel="Total servings"
            />
          </View>
        </View>

        <View style={[styles.section, live.section]}>
          <TextField
            label="Cooked weight in grams"
            value={cookedWeight}
            onChangeText={setCookedWeight}
            placeholder="Optional"
            placeholderTextColor={t.colors.textMuted}
            surface="surface"
            keyboardType="decimal-pad"
            maxLength={7}
            accessibilityLabel="Cooked weight in grams, optional"
          />
          <Text style={[styles.importHint, live.importHint]}>
            Weigh the whole dish once it is cooked to log it in grams. Without it, the recipe is logged in servings.
          </Text>
        </View>

        <View style={[styles.section, live.section]}>
          <TextField
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional"
            placeholderTextColor={t.colors.textMuted}
            surface="surface"
            multiline
            fieldStyle={styles.notesField}
            inputStyle={styles.notesInput}
            accessibilityLabel="Notes"
          />
        </View>

        <View style={[styles.section, live.section]}>
          <View style={[styles.ingHeader, t.redesign && styles.ingHeaderRedesign]}>
            <Text style={[styles.label, live.label]}>Ingredients</Text>
            <Button
              title="Add ingredient"
              icon="add"
              onPress={onPickIngredient}
              variant="secondary"
              size="sm"
              fullWidth={false}
              style={[styles.addIngredientBtn, live.addIngredientBtn]}
              textStyle={[styles.addLink, live.addLink]}
              accessibilityLabel="Add ingredient"
            />
          </View>

          {ingredients.length === 0 ? (
            <Text style={[styles.ingEmpty, live.ingEmpty]}>No ingredients yet. Add foods and the recipe macros will appear here.</Text>
          ) : ingredients.map((ing, i) => (
            <View key={`${ing.food_ref}-${i}`} style={[styles.ingRow, live.ingRow]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.ingName, live.ingName]} numberOfLines={1}>
                  {ing.food?.name ?? ing.food_ref}
                </Text>
                {ing.food?.brand ? (
                  <Text style={[styles.ingBrand, live.ingBrand]} numberOfLines={1}>{ing.food.brand}</Text>
                ) : null}
              </View>
              <TextField
                value={qtyValue(i, String(ing.quantity_g ?? 0))}
                onChangeText={(v) => onChangeQty(i, v)}
                onBlur={() => onBlurQty(i)}
                surface="surface"
                keyboardType="decimal-pad"
                maxLength={5}
                accessibilityLabel={`${ing.food?.name ?? ing.food_ref} quantity in grams`}
                containerStyle={styles.qtyFieldContainer}
                fieldStyle={styles.qtyField}
                inputStyle={[styles.qtyInput, live.qtyInput]}
              />
              <Text style={[styles.qtyUnit, live.qtyUnit]}>g</Text>
              <TouchableOpacity onPress={() => onRemove(i)} hitSlop={hitSlop} style={{ marginLeft: spacing.sm }} accessibilityRole="button" accessibilityLabel={`Remove ${ing.food?.name ?? ing.food_ref}`}>
                <Ionicons name="close-circle" size={iconSize.lg} color={t.colors.textMuted} />
              </TouchableOpacity>
            </View>
          ))}
        </View>

        <View style={[styles.macros, live.macros]}>
          <SectionLabel style={styles.macrosTitle}>Per serving</SectionLabel>
          <View style={styles.macrosRow}>
            <MacroPill label={energyUnitLabel(energyUnit)} value={formatEnergy(macros.perServing.kcal, energyUnit)} />
            <MacroPill label="P" value={`${macros.perServing.protein} g`} />
            <MacroPill label="C" value={`${macros.perServing.carbs} g`} />
            <MacroPill label="F" value={`${macros.perServing.fat} g`} />
          </View>
          <Text style={[styles.macrosSub, live.macrosSub]}>
            {/* R15 number grammar (food audit 2026-10-16): grouped figures,
                a space before the unit, and the house middle dot. */}
            Whole recipe: {formatEnergy(macros.total.kcal, energyUnit)} {energyUnitLabel(energyUnit)} · P {macros.total.protein} g · C {macros.total.carbs} g · F {macros.total.fat} g
          </Text>
        </View>
      </KeyboardAwareScrollView>
      </KeyboardGestureArea>
      )}
    </SafeAreaView>
  );
}

function MacroPill({ label, value }) {
  // CP-10 batch E (2026-07-10): sibling function-component scope (not
  // prop-drilled `live`/`t` from RecipeBuilderScreen, matching
  // AddCustomFoodScreen's Field/NumField precedent from batch D), own
  // useTheme() call and shared buildLiveStyles(t).
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View style={[styles.pill, live.pill]}>
      <Text style={[styles.pillVal, live.pillVal]}>{value}</Text>
      <Text style={[styles.pillLabel, live.pillLabel]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  keyboardAvoid: { flex: 1 },
  loadError: { padding: spacing.lg },

  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  row2: { flexDirection: 'row', paddingHorizontal: spacing.lg },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, marginBottom: spacing.xs },

  importRow: { flexDirection: 'row', alignItems: 'flex-end' },
  importField: { flex: 1 },
  importButton: { marginLeft: spacing.sm, minHeight: 50 },
  importHint: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: spacing.xs },
  notesField: { minHeight: 72 },
  notesInput: { minHeight: 72 },

  ingHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  // LOC-742 Step 11 (S2): the redesign never shrinks a button label, so at the
  // largest text size "Ingredients" and "Add ingredient" no longer fit side by
  // side; the button drops under the label instead of leaving the page.
  ingHeaderRedesign: { flexWrap: 'wrap', rowGap: spacing.sm },
  addIngredientBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  addLink: { ...type.label, color: colors.textPrimary },
  ingEmpty: { color: colors.textMuted, fontSize: fontSize.sm, paddingVertical: spacing.md },
  ingRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
  },
  ingName: { color: colors.textPrimary, ...type.body },
  ingBrand: { color: colors.textMuted, ...type.caption, marginTop: spacing.xxs },
  qtyFieldContainer: { width: 72, gap: 0 },
  qtyField: { minHeight: 40, borderRadius: radius.sm, borderWidth: 1 },
  qtyInput: {
    textAlign: 'right',
    fontSize: fontSize.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: 40,
  },
  qtyUnit: { color: colors.textMuted, fontSize: fontSize.sm, marginLeft: spacing.xs },

  macros: { marginHorizontal: spacing.lg, marginTop: spacing.xl, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md },
  macrosTitle: { marginBottom: spacing.sm },
  macrosRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  macrosSub: { color: colors.textMuted, ...type.num('caption') },
  pill: {
    flex: 1, alignItems: 'center', paddingVertical: spacing.sm,
    backgroundColor: colors.background, borderRadius: radius.sm,
  },
  pillVal: { color: colors.textPrimary, ...type.num('bodyStrong') },
  pillLabel: { color: colors.textMuted, ...type.caption, marginTop: spacing.xxs },
});

// CP-10 batch E (2026-07-10): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, shared
// by this file's two function-component scopes (RecipeBuilderScreen,
// MacroPill) so they can never drift out of step with each other or the
// frozen block. Pure layout keys (flex/gap/padding/width, no token) are
// correctly omitted -- there is nothing to unfreeze for them. Same pattern
// as AddCustomFoodScreen.js's buildLiveStyles (batch D).
function buildLiveStyles(t) {
  return {
    section: { paddingHorizontal: t.screenPadding },
    row2: { paddingHorizontal: t.screenPadding },
    loadError: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    label: { color: t.colors.textSecondary, fontSize: t.fontSize.sm },
    importHint: { color: t.colors.textMuted, fontSize: t.fontSize.xs },
    addIngredientBtn: { borderColor: t.colors.border, backgroundColor: t.colors.surface2 },
    addLink: { ...t.type.label, color: t.colors.textPrimary },
    ingEmpty: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    ingRow: { borderBottomColor: t.colors.borderSubtle },
    ingName: { color: t.colors.textPrimary, ...t.type.body },
    ingBrand: { color: t.colors.textMuted, ...t.type.caption },
    qtyInput: { fontSize: t.fontSize.md },
    qtyUnit: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    macros: { marginHorizontal: t.screenPadding, backgroundColor: t.colors.surface },
    macrosSub: { color: t.colors.textMuted, ...t.type.num('caption') },
    pill: { backgroundColor: t.colors.background },
    pillVal: { color: t.colors.textPrimary, ...t.type.num('bodyStrong') },
    pillLabel: { color: t.colors.textMuted, ...t.type.caption },
  };
}
