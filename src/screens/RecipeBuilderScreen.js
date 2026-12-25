/**
 * RecipeBuilderScreen
 *
 * Create or edit a recipe. Persists name, total servings, notes,
 * a method (kept inside the notes text, recipeMethod.js), and an
 * ordered ingredient list. Live macros preview shows total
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
import { View, StyleSheet } from 'react-native';
import Type from '../components/Type';
import { NavRow, NavGroup } from '../components/NavRow';
import Press from '../components/Press';
import Icon from '../components/Icon';
// Campaign item 14 (D25): react-native-keyboard-controller outside sheets.
// KeyboardAwareScrollView replaces the ScrollView + KeyboardAvoidingView
// pair below; KeyboardGestureArea adds cross-platform interactive
// (drag-to-dismiss) keyboard handling.
import { KeyboardAwareScrollView, KeyboardGestureArea } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { redesignTokens } from '../styles/theme';
import { touchTarget, FORM_ACTION_GAP } from '../styles/layout';
import { formatCount, formatGrams } from '../lib/displayFormat';
import useTheme from '../hooks/useTheme';
import { formatEnergy, energyUnitLabel, NBSP } from '../lib/format';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import {
  createRecipe, updateRecipe, getRecipeWithIngredients,
  setRecipeIngredients, computeRecipeMacros,
  recipeBasisG, rescaleRecipeRecents,
} from '../lib/food/db';
import { resolveFoodRef } from '../lib/food/sources/localCache';
import { importRecipeFromUrl } from '../lib/food/recipeImport';
import {
  splitRecipeNotes, joinRecipeNotes, stepsFromText, fitSteps, MAX_METHOD_STEPS, MAX_STEP_CHARS, MAX_RECIPE_NOTES,
} from '../lib/food/recipeMethod';
import { searchFoods } from '../lib/food/waterfall';
import { mapWithConcurrency } from '../lib/food/concurrency';
import { SkeletonRow } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import EmptyState from '../components/EmptyState';
import ModalHeader from '../components/ModalHeader';
import { PageHeader } from '../components/Page';
import SectionHeader from '../components/SectionHeader';
import Card from '../components/Card';
import Button from '../components/Button';
import TextField from '../components/TextField';
import FieldError from '../components/FieldError';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import useHideNumbers from '../hooks/useHideNumbers';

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
  const hideNumbers = useHideNumbers();
  const userId = user?.id;
  const toast = useToast();
  // CP-10 batch E (2026-07-10): live theme (src/hooks/useTheme.js). This
  // screen never renders a FlatList/FlashList/SectionList row (ingredients
  // render via .map inside a KeyboardAwareScrollView), so an unmemoised call
  // matches AddCustomFoodScreen's own precedent (batch D).
  const t = useTheme();
  const recipeId = route?.params?.recipeId ?? null;
  const mealSlot = route?.params?.mealSlot ?? 'snack';
  const entryDate = route?.params?.entryDate ?? todayLocalKey();

  const [name, setName] = useState('');
  const [totalServings, setTotalServings] = useState('4');
  const [notes, setNotes] = useState('');
  const notesRef = useRef(notes);
  notesRef.current = notes;
  // The method, one step per line; saved at the end of the notes text.
  const [method, setMethod] = useState('');
  // Read by the web import after its fetch, so what was typed meanwhile counts.
  const methodRef = useRef(method);
  methodRef.current = method;
  const nameRef = useRef('');
  const ingredientCountRef = useRef(0);
  // Founder ruling 2026-10-16 ("Add cooked weight"): the whole dish's weight
  // once cooked, optional. With it a recipe can be logged in grams of the
  // cooked dish; without it, in servings only. Held as typed text.
  const [cookedWeight, setCookedWeight] = useState('');
  // Ingredients held locally until save. Each entry:
  // { id?, food_ref, quantity_g, food }
  const [ingredients, setIngredients] = useState([]);
  nameRef.current = name;
  ingredientCountRef.current = ingredients.length;
  const [loading, setLoading] = useState(!!recipeId);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [refusal, setRefusal] = useState(null); // { field, message } of the last refused save
  const refusedFor = (field) => (refusal?.field === field ? refusal.message : null);
  const [saving, setSaving] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const loadedRef = useRef(false);

  // B5: leaving a recipe with real changes asks first. The baseline is what the form held once it was ready (the stored
  // recipe when editing, an empty form when new), so opening and leaving untouched never asks.
  const signature = JSON.stringify([
    name, totalServings, notes, method, cookedWeight, importUrl,
    ingredients.map((ing) => [ing.food_ref, ing.quantity_g]),
  ]);
  const baselineRef = useRef(null);
  useEffect(() => {
    if (!loading && !loadError && baselineRef.current === null) baselineRef.current = signature;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, loadError]);
  const dirty = !loading && baselineRef.current !== null && signature !== baselineRef.current;
  const { allowLeave } = useUnsavedChangesGuard(navigation, dirty, {
    title: 'Discard this recipe?',
    message: recipeId ? 'The changes you made to this recipe will not be saved.' : 'The recipe you started will not be saved.',
  });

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
        const parts = splitRecipeNotes(recipe.notes);
        setNotes(parts.notes);
        setMethod(parts.steps.join('\n'));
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
    () => computeRecipeMacros(ingredients, parseDecimalInput(totalServings)),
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
      // A recipe that already has a name or foods keeps its own name and servings.
      const started = !!nameRef.current.trim() || ingredientCountRef.current > 0;
      if (!started && typeof parsed.name === 'string' && parsed.name.trim()) {
        setName(parsed.name.trim().slice(0, 80));
      }
      if (!started && parsed.servings && Number(parsed.servings) > 0) {
        setTotalServings(String(parsed.servings));
      }
      // A method already typed is kept. Whatever is not brought in is said.
      let stepsNote = '';
      let stepsLost = false;
      if (parsed.steps?.length) {
        if (methodRef.current.trim()) {
          stepsNote = ' Your method was kept and the one on the page was not imported.';
        } else {
          const fitted = fitSteps(notesRef.current, parsed.steps);
          const omitted = fitted.leftOut + (parsed.stepsLeftOut || 0);
          setMethod((prev) => (prev.trim() ? prev : fitted.steps.join('\n')));
          if (fitted.steps.length) stepsNote = ' Check the method too.';
          if (omitted > 0) {
            stepsLost = true;
            stepsNote += ` ${omitted} ${omitted === 1 ? 'step' : 'steps'} not imported.`;
          }
        }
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
        + (overflow > 0 ? ` (${overflow} more not imported.)` : '')
        + (started ? ' Your name and servings were kept.' : '')
        + stepsNote,
        { variant: matched.length > 0 && !stepsLost ? 'success' : 'warning' },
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
    setRefusal(null);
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
    // Each refusal is said once and marked on the field or row it is about, until that is edited.
    const refuse = (field, message) => {
      setRefusal({ field, message });
      toast.show(message, { variant: 'warning' });
    };
    setRefusal(null);
    if (ingredients.length === 0) {
      refuse('ingredients', 'Add one ingredient before saving.');
      return;
    }
    const usable = ingredients.filter(isUsableIngredient);
    if (usable.length === 0) {
      refuse('ingredients', 'Give each ingredient an amount in grams before saving.');
      return;
    }
    if (usable.length < ingredients.length) {
      refuse('ingredients', 'Every ingredient needs an amount above 0 g. Fix or remove the empty ones.');
      return;
    }
    const servingsNum = servingsValue;
    if (!Number.isFinite(servingsNum) || servingsNum <= 0) {
      refuse('servings', 'Set how many servings this recipe makes.');
      return;
    }
    const cookedWeightG = parseCookedWeight(cookedWeight);
    if (cookedWeightG === undefined) {
      refuse('cooked', `Enter the cooked weight in grams, from 1 to ${MAX_COOKED_WEIGHT_G.toLocaleString('en-GB')}, or leave it blank.`);
      return;
    }
    // Stored steps are capped, so say so rather than cut what was typed.
    const methodLines = method.split('\n').map((line) => line.trim()).filter(Boolean);
    if (methodLines.length > MAX_METHOD_STEPS || methodLines.some((line) => line.length > MAX_STEP_CHARS)) {
      refuse('method', `Keep the method to ${MAX_METHOD_STEPS} steps of up to ${MAX_STEP_CHARS} characters. Start a new line for each step.`);
      return;
    }
    const storedNotes = joinRecipeNotes({ notes, steps: stepsFromText(method) }) || null;
    // A longer text saves here but never reaches the person's other devices.
    if (storedNotes && storedNotes.length > MAX_RECIPE_NOTES) {
      refuse('method', `Shorten the notes or the method. Together they can hold ${MAX_RECIPE_NOTES.toLocaleString('en-GB')} characters.`);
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
          notes: storedNotes,
          cookedWeightG,
        });
      } else {
        await updateRecipe(userId, id, {
          name: name.trim(),
          totalServings: servingsNum,
          notes: storedNotes,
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
      allowLeave();
      navigation.goBack();
    } catch (e) {
      logError('RecipeBuilder.save', e, { isEdit: !!recipeId, ingredients: ingredients.length });
      toast.show('That recipe was not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  // F-290 (LOC-865): why Save is not available, said where the person is looking instead of leaving it dim.
  const saveHint = saving || canSave ? null
    : name.trim().length === 0 ? 'Add a name to save this recipe.' : 'Total servings needs a number above zero.';
  const side = { paddingHorizontal: t.screenPadding };
  const grams = (n) => formatGrams(formatCount(n));
  // Round 4 (Q-003, 2026-12-20): a macro is one unit: its figure, unit and letter ("12 g P") are joined by no-break spaces
  // at every size, and from the large-text switch up kcal, P, C and F each take a line (the whole-recipe line wrapped
  // as "P / 0 g · C 0 g").
  const stackMacros = useStackAtLargeText();
  const macro = (n, letter) => `${grams(n)}${NBSP}${letter}`;
  const perServingMacros = [macro(macros.perServing.protein, 'P'), macro(macros.perServing.carbs, 'C'), macro(macros.perServing.fat, 'F')];
  const wholeParts = [
    `${formatEnergy(macros.total.kcal, energyUnit)}${NBSP}${energyUnitLabel(energyUnit)}`,
    `P${NBSP}${grams(macros.total.protein)}`, `C${NBSP}${grams(macros.total.carbs)}`, `F${NBSP}${grams(macros.total.fat)}`,
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <PageHeader>
        {/* Design round 4 (2026-12-20, X-020): the header carries the close and nothing else; "Save recipe" is the one
            primary, pinned at the bottom. */}
        <ModalHeader
          title={recipeId ? 'Edit recipe' : 'New recipe'}
          onClose={() => navigation.goBack()}
        />
      </PageHeader>

      {loading ? (
        <View style={[side, styles.loading]}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : loadError ? (
        <View style={[styles.loadError, side]}>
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
      <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollBody}>
        {/* F-290 (the approved Recipe builder frame): every field is one full-width column on the same left
            edge, and "Import" is a full-width outlined button under its link field, not a button squeezed
            beside it at its own height. */}
        <View style={[styles.section, side]}>
          {/* Round 8 (V8-003): the panel has its heading, as Recipe and Ingredients do. */}
          <SectionHeader title="Import" style={styles.sectionHead} />
          {/* Design round 4 (2026-12-20, X-020): Import is the last row of its panel, a NavRow, not a second button. */}
          <NavGroup>
            <View style={styles.importField}>
              <TextField
                label="Import from web"
                value={importUrl}
                onChangeText={setImportUrl}
                placeholder="Paste a recipe link"
                placeholderTextColor={t.colors.textMuted}
                well
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                editable={!importing}
                accessibilityLabel="Recipe web address"
              />
              <Type role="detail" tone="muted" style={styles.hint}>
                Each ingredient is matched to a food with a rough amount. Check the amounts after importing.
              </Type>
            </View>
            <NavRow
              icon="download-outline"
              label={importing ? 'Importing' : 'Import recipe'}
              sub={importUrl.trim().length === 0 && !importing ? 'Paste a recipe link first' : undefined}
              onPress={onImportFromWeb}
              accessibilityLabel="Import from web"
            />
          </NavGroup>
        </View>

        {/* Design round 6 (V6-001, 2026-12-20): the labelled fields are one heading over ONE filled panel, as New food and Profile draw theirs. */}
        <View style={[styles.section, side]}>
          <SectionHeader title="Recipe" style={styles.sectionHead} />
          <Card style={styles.panel}>
          <TextField
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Sunday chilli"
            placeholderTextColor={t.colors.textMuted}
            well
            maxLength={80}
            autoFocus={!recipeId}
            accessibilityLabel="Name"
          />
          <TextField
            label="Total servings"
            value={totalServings}
            error={refusedFor('servings')}
            onChangeText={(v) => { setRefusal(null); setTotalServings(v); }}
            placeholder="4"
            placeholderTextColor={t.colors.textMuted}
            well
            keyboardType="decimal-pad"
            maxLength={5}
            accessibilityLabel="Total servings"
          />
          <TextField
            label="Cooked weight in grams"
            value={cookedWeight}
            error={refusedFor('cooked')}
            onChangeText={(v) => { setRefusal(null); setCookedWeight(v); }}
            placeholder="Optional"
            placeholderTextColor={t.colors.textMuted}
            well
            keyboardType="decimal-pad"
            maxLength={7}
            accessibilityLabel="Cooked weight in grams, optional"
          />
          <Type role="detail" tone="muted" style={styles.hint}>
            Weigh the whole dish once it is cooked to log it in grams. Without it, the recipe is logged in servings.
          </Type>
          <TextField
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional"
            placeholderTextColor={t.colors.textMuted}
            well
            multiline
            fieldStyle={styles.notesField}
            inputStyle={styles.notesInput}
            accessibilityLabel="Notes"
          />
          <TextField
            label="Method"
            error={refusedFor('method')}
            value={method}
            onChangeText={setMethod}
            placeholder="One step per line"
            placeholderTextColor={t.colors.textMuted}
            well
            multiline
            fieldStyle={styles.notesField}
            inputStyle={styles.notesInput}
            accessibilityLabel="Method"
          />
          </Card>
        </View>

        <View style={[styles.section, side]}>
          <View style={styles.ingHeader}>
            <Type role="section" accessibilityRole="header">Ingredients</Type>
          </View>

          {/* Design round 2 (2026-12-19, V-064/R1): "Add ingredient" is the last row of the ingredients' panel, with a plus, not a bare link at the heading's end. */}
          <NavGroup>
            {ingredients.length === 0 ? (
              <Type role="body" tone="muted" paragraph style={styles.ingEmpty}>No ingredients yet. Add foods and the recipe macros will appear here.</Type>
            ) : ingredients.map((ing, i) => (
              <View key={`${ing.food_ref}-${i}`} style={[styles.ingRow, { borderBottomColor: t.colors.borderSubtle }]}>
                <View style={styles.ingName}>
                  <Type role="body" numberOfLines={2}>{ing.food?.name ?? ing.food_ref}</Type>
                  {ing.food?.brand ? <Type role="detail" tone="muted" numberOfLines={1}>{ing.food.brand}</Type> : null}
                </View>
                <TextField
                  value={qtyValue(i, String(ing.quantity_g ?? 0))}
                  onChangeText={(v) => onChangeQty(i, v)}
                  onBlur={() => onBlurQty(i)}
                  well
                  keyboardType="decimal-pad"
                  maxLength={5}
                  accessibilityLabel={`${ing.food?.name ?? ing.food_ref} quantity in grams`}
                  containerStyle={styles.qtyFieldContainer}
                  fieldStyle={[styles.qtyField, refusedFor('ingredients') && !isUsableIngredient(ing) ? { borderWidth: 1, borderColor: t.colors.error } : null]}
                  inputStyle={styles.qtyInput}
                />
                <Type role="detail" tone="muted">g</Type>
                <Press onPress={() => onRemove(i)} label={`Remove ${ing.food?.name ?? ing.food_ref}`} style={styles.remove}>
                  <Icon name="close" role="row" color={t.colors.textMuted} />
                </Press>
              </View>
            ))}
            {refusedFor('ingredients') ? <View style={styles.ingEmpty}><FieldError message={refusedFor('ingredients')} /></View> : null}
            <NavRow first={ingredients.length === 0} icon="plus" label="Add ingredient" chevron={false} onPress={onPickIngredient} accessibilityLabel="Add ingredient" />
          </NavGroup>
        </View>

        {/* The approved per-serving panel: the label, the calories as the one big figure, the three macros in
            one line with their units, and the whole recipe beneath. The four tiles are gone (F-290: the macro
            format differed again between the tiles and the line under them). */}
        {hideNumbers ? null : (
        <View style={[styles.macros, { backgroundColor: t.colors.surface, marginHorizontal: t.screenPadding }]}>
          <Type role="detail" tone="muted">Per serving</Type>
          <Type role="big" style={styles.macrosFigure}>{`${formatEnergy(macros.perServing.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}</Type>
          {stackMacros ? perServingMacros.map((m) => <Type key={m} role="label">{m}</Type>) : <Type role="label">{perServingMacros.join(' \u00b7 ')}</Type>}
          {stackMacros ? (
            <View style={styles.macrosSub}>
              <Type role="detail" tone="muted">Whole recipe</Type>
              {wholeParts.map((m) => <Type key={m} role="detail" tone="muted">{m}</Type>)}
            </View>
          ) : (
            <Type role="detail" tone="muted" style={styles.macrosSub}>
              {/* R15 number grammar (food audit 2026-10-16): grouped figures, a space before the unit, and the
                  house middle dot. */}
              {`Whole recipe: ${wholeParts.join(' \u00b7 ')}`}
            </Type>
          )}
        </View>
        )}
      </KeyboardAwareScrollView>
      </KeyboardGestureArea>
      )}
      {/* Design round 4 (2026-12-20, X-020): the one primary, pinned, disabled until the recipe is valid, with the reason under it. */}
      {loading || loadError ? null : (
        <View style={[styles.footer, side, { backgroundColor: t.colors.background }]}>
          <Button
            variant="primary"
            title="Save recipe"
            onPress={onSave}
            disabled={!canSave || saving}
            loading={saving}
            disabledReason={saveHint || undefined}
            accessibilityLabel="Save recipe"
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  keyboardAvoid: { flex: 1 },
  loading: { paddingTop: redesignTokens.space.lg },
  loadError: { paddingVertical: redesignTokens.space.lg },
  // Round 8 (V8-003): the last panel to the pinned button is the form action gap (24): this end padding plus the footer's own top.
  scrollBody: { paddingBottom: FORM_ACTION_GAP - redesignTokens.space.md },

  section: { paddingTop: redesignTokens.space.lg },
  sectionHead: { marginBottom: redesignTokens.space.md },
  panel: { gap: redesignTokens.space.md },
  hint: { marginTop: redesignTokens.space.xs },
  importField: { paddingTop: redesignTokens.space.md, paddingBottom: redesignTokens.space.sm },
  footer: { paddingTop: redesignTokens.space.md, paddingBottom: redesignTokens.space.md },
  notesField: { minHeight: 72 },
  notesInput: { minHeight: 72 },

  ingHeader: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    columnGap: redesignTokens.space.sm, rowGap: redesignTokens.space.xs, marginBottom: redesignTokens.space.sm,
  },
  ingEmpty: { paddingVertical: redesignTokens.space.sm },
  ingRow: {
    flexDirection: 'row', alignItems: 'center', columnGap: redesignTokens.space.sm,
    paddingVertical: redesignTokens.space.sm, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  ingName: { flex: 1, minWidth: 0 },
  qtyFieldContainer: { width: 72, gap: 0 },
  qtyField: { minHeight: 40 },
  qtyInput: { textAlign: 'right', paddingHorizontal: redesignTokens.space.sm, paddingVertical: redesignTokens.space.sm, minHeight: 40 },
  remove: { width: touchTarget.minimum, height: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },

  macros: { marginTop: redesignTokens.space.xl, padding: redesignTokens.space.lg, borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, },
  macrosFigure: { marginTop: redesignTokens.space.xs },
  macrosSub: { marginTop: redesignTokens.space.sm },
});
