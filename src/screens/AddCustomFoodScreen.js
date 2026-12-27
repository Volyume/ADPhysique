/**
 * AddCustomFoodScreen - the manual food entry form (Move #1).
 *
 * Locked in UI_FLOWS_LOCKED.md. Lets the user create a custom_foods
 * row and log a food_entries row in one flow. Sanity-checks the
 * macros before saving (see sanityChecks.js).
 *
 * D230 4.11 (food level-up 2026-10-16): two ways to finish a new food.
 * "Save and add to diary" is the flow above. "Save the food" (secondary)
 * saves the custom food, and queues the Open Food Facts contribution as
 * before, without writing a diary entry, then closes. Both go through the
 * same unsure-figures confirm and the same sanity confirm. Editing an
 * existing food keeps its single "Save changes" (it never logs).
 *
 * D230 R15 and R18: every failure is a full sentence that says what happened
 * and what to do, and every catch that turns a failure into a toast logs its
 * cause first (logError). A figure the label scan could not read clearly is
 * marked by a dot beside its label as well as by its border, so the mark is
 * never only a colour.
 *
 * D230 R20 (lane 4B): the serving block is "Portions". The single serving
 * (name and grams) stays portion one and is still what serving_g and
 * serving_label store; "Add another portion" adds up to two more rows (a name
 * and a weight), saved to custom_foods.portions_json. A portion only changes
 * how an amount is entered; grams stay the stored truth, and every portion
 * keeps the 1 to 5000 g bound.
 *
 * Recipe pick mode (food audit follow-up 2026-10-16): FoodSearch opened by the
 * recipe builder passes `pickMode: 'recipe'` and `returnTo`. There the primary
 * button reads "Save and add to recipe": it saves the custom food, then hands
 * it back to the builder as `addedIngredient` (the same shape and the same
 * navigate() call FoodSearchScreen.confirmLog makes) and writes NOTHING to the
 * diary and no slot recent. "Save the food" still only saves.
 *
 * Voice rules from COACHING_VOICE_SYNTHESIS_LOCKED.md.
 */
import { todayLocalKey } from '../lib/dayKey';
import { appAlert } from '../components/AppAlert';
import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Type from '../components/Type';
import Ionicons from '@expo/vector-icons/Ionicons';
// Campaign item 14 (D25): react-native-keyboard-controller outside sheets.
// KeyboardAwareScrollView replaces the ScrollView + KeyboardAvoidingView
// pair below (proper avoidance, auto-scroll to the focused field);
// KeyboardGestureArea adds cross-platform interactive (drag-to-dismiss)
// keyboard handling, matching iOS's native behaviour on Android too.
import { KeyboardAwareScrollView, KeyboardGestureArea } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, redesignTokens } from '../styles/theme';
import { usePageSide } from '../components/Page';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import Button from '../components/Button';
import SegmentedControl from '../components/SegmentedControl';
import ModalHeader from '../components/ModalHeader';
import Card from '../components/Card';
import SectionHeader from '../components/SectionHeader';
import TextField from '../components/TextField';
import { useToast } from '../components/Toast';
import { insertCustomFood, updateCustomFood, getCustomFoodById, logFoodEntries } from '../lib/food/db';
import { entryToastKey, undoForAdd } from '../lib/food/bulkEntryOps';
import { plural } from '../lib/displayFormat';
import useDiaryGrouping from '../hooks/useDiaryGrouping';
import { addedMessage, toMeal } from '../lib/food/diaryGrouping';
import { amountWords } from '../lib/food/recipeWeight';
import { queueContribution, getConsent, markScanChainCompleted } from '../lib/food/writeback';
import { checkFoodSanity } from '../lib/food/sanityChecks';
import { fieldNeedsCheck } from '../lib/food/ocrParser';
import { audit } from '../lib/observability';
import { logError } from '../lib/errorLog';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { trackNow } from '../lib/telemetry/growth';
import { findLocalByBarcode, resolveFoodRef } from '../lib/food/sources/localCache';
import { scaleMacros } from '../lib/food/macros';
import Stepper from '../components/Stepper';
import {
  parsePortions, MAX_EXTRA_PORTIONS, PORTION_LABEL_MAX, PORTION_GRAMS_MIN, PORTION_GRAMS_MAX,
} from '../lib/food/portions';
import { isValidEntryGrams } from '../lib/food/servingEntry';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { TIMES } from '../lib/format';
import { MICRONUTRIENTS } from '../lib/food/micronutrients';
import CollapsibleSection from '../components/CollapsibleSection';
import useHideNumbers from '../hooks/useHideNumbers';

// D230 R15: the dot beside a figure the label scan could not read clearly.
// 8 dp, in the quiet text colour: a mark that is not only a colour.
const UNSURE_DOT_SIZE = 8;

export default function AddCustomFoodScreen({ navigation, route }) {
  // Large text (L-025): paired number fields stack, one full-width field to a line.
  const largeText = useStackAtLargeText();
  const { user } = useAppStore(useShallow((s) => ({ user: s.user })));
  const userId = user?.id;
  const toast = useToast();
  const { mealName } = useDiaryGrouping(); // null while the diary is one list
  const t = useTheme();
  const side = usePageSide();

  const mealSlot = route?.params?.mealSlot ?? 'snack';
  const entryDate = route?.params?.entryDate ?? todayLocalKey();
  // Recipe pick mode: the food goes back to the recipe, not to the diary.
  const isRecipePick = route?.params?.pickMode === 'recipe';
  const returnTo = route?.params?.returnTo ?? 'RecipeBuilder';
  // D138: opened from the More tab's edit affordance on an existing custom
  // food, rather than the create-and-log flow. Mutually exclusive with the
  // OCR prefill params below (a scan never carries editFoodId).
  const editFoodId = route?.params?.editFoodId ?? null;
  const isEditMode = !!editFoodId;
  // Set when arriving from a barcode-scan miss. Displayed as a hint
  // so the user knows what was scanned. Persisting the barcode to
  // custom_foods is a phase 3 follow-up (needs a schema column +
  // localCache lookup extension).
  const prefillBarcode = route?.params?.prefillBarcode ?? null;
  // Prefilled by ScanLabel after OCR. Each value may be null if the
  // parser couldn't extract that field; the input fields render an
  // empty string for null so the user can fill in manually.
  const prefillMacros = route?.params?.prefillMacros ?? null;
  // Read off the front-of-pack photo by ScanLabel. Empty when the name step
  // was skipped or the read found nothing; the user types it in then.
  const prefillName = route?.params?.prefillName ?? '';
  // Per-field 'high'|'low'|'missing' from the OCR parser. A 'low' value was
  // read but couldn't be confirmed as per-100g, so we flag it amber until the
  // user edits it. null when the food wasn't scanned.
  const prefillConfidence = route?.params?.prefillConfidence ?? null;
  const _num = (v) => (v == null || !Number.isFinite(v) ? '' : String(v));
  // A field is unsure while it still holds the low-confidence value the OCR
  // prefilled. Editing it clears the flag (see fieldNeedsCheck), no extra
  // state needed.
  const _unsure = (key, current) =>
    fieldNeedsCheck(prefillConfidence?.[key], prefillMacros?.[key], current);

  const [name, setName] = useState(prefillName);
  const [brand, setBrand] = useState('');

  // COMP-022 duplicate guard: this barcode can already belong to a custom food
  // if sync pulled it (or a soft-delete was restored) after the miss routed the
  // user here. Surface it so they can log the existing food instead of making a
  // second; saving anyway is allowed (newest wins in barcode resolution).
  const [dupeFood, setDupeFood] = useState(null);
  useEffect(() => {
    if (!prefillBarcode || !userId) return;
    let cancelled = false;
    findLocalByBarcode(prefillBarcode, userId)
      .then((hit) => { if (!cancelled && hit && hit.source === 'custom') setDupeFood(hit); })
      .catch((e) => {
        // The duplicate hint is a convenience and never blocks the form, but
        // the cause is kept.
        logError('AddCustomFood.dupeLookup', e);
      });
    return () => { cancelled = true; };
  }, [prefillBarcode, userId]);
  // D138: a drink label reads its serving in ml, not g ("Serving size 330
  // ml"). There is no separate ml column (custom_foods stores one serving
  // figure), so it goes into serving_g exactly as an existing per-100ml
  // global food is represented (usdaToFood.js's 1 ml ~= 1 g approximation),
  // with serving_label set to 'ml' so the figure still reads honestly.
  const [servingG, setServingG] = useState(
    _num(prefillMacros?.servingG) || _num(prefillMacros?.servingMl) || '100'
  );
  // L05-ACF1 (2026-07-09 design audit): the named/household unit for the
  // Serving (g) figure above, e.g. "slice" when Serving (g) is 30 (one
  // slice = 30 g). Optional; no OCR/barcode source ever prefills it, so it
  // always starts blank. Persisted as custom_foods.serving_label, the
  // column insertCustomFood already writes (db.js:389,396) but the form
  // never populated until now.
  const [servingLabel, setServingLabel] = useState(
    (!prefillMacros?.servingG && prefillMacros?.servingMl) ? 'ml' : ''
  );
  // D230 R20: the second and third portions, as typed. A row left wholly blank
  // is ignored on save; a row with only one half filled in blocks the save
  // with a sentence under it. Grams are kept as text so a field can be empty.
  const [extraPortions, setExtraPortions] = useState([]);
  // LOC-1024 (F-274): a UK label often prints its figures per serving. 'serving' lets the figures below be typed
  // as the label prints them, with the serving's weight; they are turned into per 100 g (which is what is stored,
  // and what every food row and the amount sheet read) by per100Text before anything reads them. An edit and a
  // scanned label start per 100 g, as before.
  const [basis, setBasis] = useState('per100');
  const hideNumbers = useHideNumbers();
  const [kcal, setKcal] = useState(_num(prefillMacros?.kcal100g));
  const [protein, setProtein] = useState(_num(prefillMacros?.protein100g));
  const [carbs, setCarbs] = useState(_num(prefillMacros?.carbs100g));
  const [fat, setFat] = useState(_num(prefillMacros?.fat100g));
  const [fibre, setFibre] = useState(_num(prefillMacros?.fibre100g));
  // Optional, per 100 g, in grams. Salt is what a UK pack prints; it is stored
  // as sodium (salt / 2.5, grams), the unit sodium_100g holds everywhere else.
  const [sugars, setSugars] = useState('');
  const [salt, setSalt] = useState('');
  // The values the edit form opened with, so a field left alone keeps the
  // stored figure exactly (salt is shown rounded; sodium is not re-derived).
  const [opened, setOpened] = useState({ sugars: '', salt: '' });
  // Foods already waiting on the add screen (its plate), carried here so
  // "Save and add" writes them with this food in one write.
  const carryItems = Array.isArray(route?.params?.carryItems) ? route.params.carryItems : [];
  // Set once the food row is saved: a retry of the add then never saves it twice.
  const [savedFood, setSavedFood] = useState(null);
  // F3-11 (N-009, 2026-12-20): "You ate" is one amount and one unit, in label language. The figure that reaches
  // the diary is still grams (quantityG below), so the save, the log and the maths read exactly what they read before.
  const [eatenText, setEatenText] = useState('100');
  const [eatenUnit, setEatenUnit] = useState('g'); // 'g' | 'serving'
  const [eatenTouched, setEatenTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  // Which button is busy, so only the pressed one shows its spinner.
  const [savingOnly, setSavingOnly] = useState(false);

  // MN-1 (audit §15 item 2): optional per-100g vitamin/mineral entry, keyed by
  // nutrient key (MICRONUTRIENTS is the single source of truth for the set).
  // Every value is optional; leaving all of them blank saves exactly as
  // before this section existed (insertCustomFood/microValuesFromInput
  // already treat a missing key as null/unknown, never 0).
  const [microsOpen, setMicrosOpen] = useState(false);
  const [microInputs, setMicroInputs] = useState({});
  const setMicroValue = useCallback((key, v) => {
    setMicroInputs((prev) => ({ ...prev, [key]: v }));
  }, []);
  const micros = useMemo(() => {
    const out = {};
    for (const n of MICRONUTRIENTS) {
      const raw = microInputs[n.key];
      // Blank/whitespace stays unset (never coerced to Number('') === 0);
      // only a genuinely finite entered value is collected.
      const fig = readFigure(raw);
      if (fig.state === 'ok') out[n.key] = fig.value;
    }
    return out;
  }, [microInputs]);

  // D138 edit mode: prefill every field from the existing row. barcode_ean/
  // photo_url/notes have no form control (there was never one), so they are
  // carried through from this fetched row rather than the create flow's
  // route-param sources, so editing never silently wipes them.
  const [existingFood, setExistingFood] = useState(null);
  useEffect(() => {
    if (!isEditMode || !userId) return;
    let cancelled = false;
    getCustomFoodById(editFoodId, userId)
      .then((row) => {
        if (cancelled || !row) return;
        setExistingFood(row);
        setName(row.name ?? '');
        setBrand(row.brand ?? '');
        setServingG(_num(row.serving_g) || '100');
        setServingLabel(row.serving_label ?? '');
        setExtraPortions(parsePortions(row.portions_json).slice(0, MAX_EXTRA_PORTIONS)
          .map((p) => ({ label: p.label, grams: String(p.grams) })));
        setKcal(_num(row.kcal_100g));
        setProtein(_num(row.protein_100g));
        setCarbs(_num(row.carbs_100g));
        setFat(_num(row.fat_100g));
        setFibre(_num(row.fibre_100g));
        const openedSugars = _num(row.sugar_100g);
        const openedSalt = row.sodium_100g == null || !Number.isFinite(Number(row.sodium_100g))
          ? '' : String(Math.round(Number(row.sodium_100g) * 2.5 * 100) / 100);
        setSugars(openedSugars);
        setSalt(openedSalt);
        setOpened({ sugars: openedSugars, salt: openedSalt });
        const microState = {};
        for (const n of MICRONUTRIENTS) {
          const v = row[n.column];
          if (v != null) microState[n.key] = String(v);
        }
        setMicroInputs(microState);
        setMicrosOpen(Object.keys(microState).length > 0);
      })
      .catch((e) => {
        logError('AddCustomFood.loadFood', e, { hasId: !!editFoodId });
        if (!cancelled) toast.show('That food did not load. Try again in a moment.', { variant: 'error' });
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode, editFoodId, userId]);

  // Ask before a typed or prefilled form is left. A new food starts from blank (so a label prefill counts);
  // an edit starts from the food as it loaded.
  const formSig = JSON.stringify([
    name, brand, servingG, servingLabel, extraPortions, kcal, protein, carbs, fat, fibre, sugars, salt, microInputs, eatenTouched ? eatenText : '',
  ]);
  const baselineRef = useRef(isEditMode ? null : JSON.stringify(['', '', '100', '', [], '', '', '', '', '', '', '', {}, '']));
  useEffect(() => {
    if (isEditMode && existingFood && baselineRef.current === null) baselineRef.current = formSig;
  }, [isEditMode, existingFood, formSig]);
  const { allowLeave } = useUnsavedChangesGuard(
    navigation,
    !savedFood && baselineRef.current !== null && formSig !== baselineRef.current,
    { title: isEditMode ? 'Discard your changes?' : 'Discard this food?', message: 'What you typed here will not be saved.' },
  );

  const kcal100 = per100Text(kcal, basis, servingG);
  const protein100 = per100Text(protein, basis, servingG);
  const carbs100 = per100Text(carbs, basis, servingG);
  const fat100 = per100Text(fat, basis, servingG);
  const fibre100 = per100Text(fibre, basis, servingG);
  const sugars100 = per100Text(sugars, basis, servingG);
  const salt100 = per100Text(salt, basis, servingG);
  const sugarsFig = readFigure(sugars100, { max: 100 });
  const saltFig = readFigure(salt100, { max: 100 });
  const sugarsValue = isEditMode && sugars === opened.sugars
    ? (existingFood?.sugar_100g ?? null)
    : (sugarsFig.state === 'ok' ? sugarsFig.value : null);
  const sodiumValue = isEditMode && salt === opened.salt
    ? (existingFood?.sodium_100g ?? null)
    : (saltFig.state === 'ok' ? Math.round((saltFig.value / 2.5) * 10000) / 10000 : null);
  const food = useMemo(() => ({
    name: name.trim(),
    brand: brand.trim() || null,
    servingG: parseDecimalInput(servingG) || 0,
    servingLabel: servingLabel.trim() || null,
    portions: extraPortions.filter((p) => portionRowState(p) === 'ok')
      .map((p) => ({ label: p.label.trim(), grams: parseDecimalInput(p.grams) })),
    kcal100g: figureOrZero(kcal100),
    protein100g: figureOrZero(protein100),
    carbs100g: figureOrZero(carbs100),
    fat100g: figureOrZero(fat100),
    fibre100g: readFigure(fibre100).state === 'ok' ? readFigure(fibre100).value : null,
    // Sugars and salt: blank stays null. An edit that leaves a field as it
    // opened keeps the stored figure (a rename never wipes them).
    sugar100g: sugarsValue,
    sodium100g: sodiumValue,
    barcodeEan: isEditMode ? (existingFood?.barcode_ean ?? null) : (prefillBarcode || null),
    photoUrl: isEditMode ? (existingFood?.photo_url ?? null) : null,
    notes: isEditMode ? (existingFood?.notes ?? null) : null,
    micros,
  }), [name, brand, servingG, servingLabel, extraPortions, kcal100, protein100, carbs100, fat100, fibre100, sugarsValue, sodiumValue, prefillBarcode, micros, isEditMode, existingFood]);

  // Hard-block non-finite / negative numbers here (audit F-006): an entry like
  // 1e400 parses to Infinity, which is >= 0, and would scale to Infinity then be
  // coerced to a silent 0-calorie diary entry downstream. "Save anyway" is only
  // for finite-but-unusual values (handled by checkFoodSanity in onSave).
  // Wave 4 review, item 10: the serving weight is read as the amount sheet
  // reads it ("12,5" from a comma-decimal keyboard is 12.5), and a weight the
  // save refuses says why under the field rather than only greying the button.
  const servingGrams = parseDecimalInput(servingG);
  const servingError = servingState(servingG);
  const servingKnown = Number.isFinite(servingGrams) && servingGrams > 0;
  // The amount eaten, in grams: typed grams as they are, or servings times the serving size. A serving count with
  // no serving size to count by is blank (and says so), never a guess.
  const eatenAmount = parseDecimalInput(eatenText);
  const quantityG = eatenUnit === 'serving'
    ? (!servingKnown ? '' : (Number.isFinite(eatenAmount) ? String(Math.round(eatenAmount * servingGrams * 100) / 100) : eatenText))
    : eatenText;
  // Food audit 2026-10-16, item 9: every typed figure is read with
  // parseDecimalInput ("9,5" is 9.5) and one that cannot be read says so under
  // its own field, never a silent drop or a grey button with no reason.
  const errKcal = figureError(kcal);
  const errProtein = figureError(protein);
  const errCarbs = figureError(carbs);
  const errFat = figureError(fat);
  const errFibre = figureError(fibre);
  // Review (LOC-1024, F-274): the cap applies to the figure PER 100 g, so in Per serving mode the check reads the
  // converted figure (what is saved) and says why, instead of saving null while the raw figure looked fine.
  const errSugars = figureError(sugars, 100) ?? servingOver100Error(sugars, sugars100, basis);
  const errSalt = figureError(salt, 100) ?? servingOver100Error(salt, salt100, basis);
  const errEaten = (eatenUnit === 'serving' && !servingKnown) ? 'Add the serving size first.' : figureError(eatenText);
  const microErrors = {};
  for (const n of MICRONUTRIENTS) {
    const e = figureError(microInputs[n.key]);
    if (e) microErrors[n.key] = e;
  }
  const canSave = name.trim().length > 0
    && !errKcal && !errProtein && !errCarbs && !errFat && !errFibre
    && !errSugars && !errSalt && !errEaten
    && Object.keys(microErrors).length === 0
    && servingError === undefined
    && extraPortions.every((p) => portionRowState(p) !== 'bad');

  // L05-ACF2 (2026-07-09 design audit): a live preview of what "Eaten (g)"
  // actually works out to, scaled from the per-100g figures above, so the
  // user can sanity-check the portion before saving rather than only
  // finding out the logged kcal at save time. Display-only; never feeds
  // into what gets saved.
  const portionPreview = useMemo(() => {
    const qty = parseDecimalInput(quantityG);
    if (!Number.isFinite(qty) || qty <= 0 || errKcal) return null;
    const factor = qty / 100;
    const round1 = (n) => Math.round(n * 10) / 10;
    // L05-ACF1: when a named serving is set (e.g. "slice" at 30 g), fold it
    // into the existing preview as a multiple ("2 x slice") alongside the
    // grams, rather than adding a second preview line.
    const label = servingLabel.trim();
    const sG = servingGrams;
    const unitPrefix = (label && Number.isFinite(sG) && sG > 0)
      ? ` (${round1(qty / sG)}${TIMES}${label})`
      : '';
    return {
      kcal: Math.round(figureOrZero(kcal100) * factor),
      protein: round1(figureOrZero(protein100) * factor),
      carbs: round1(figureOrZero(carbs100) * factor),
      fat: round1(figureOrZero(fat100) * factor),
      unitPrefix,
    };
  }, [quantityG, kcal100, protein100, carbs100, fat100, servingGrams, servingLabel, errKcal]);

  // D138: editing an existing custom food only ever updates the food row --
  // it never logs a new diary entry, so this skips the eaten-amount gate and
  // the create-flow's log/contribution steps entirely. Logged entries keep
  // their own already-scaled macros (see updateCustomFood's doc comment in
  // db.js), so this changes only future logs of the food.
  async function onSaveEdit() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const sanity = checkFoodSanity(food);
      if (!sanity.valid) {
        const confirmed = await new Promise((resolve) => {
          appAlert(
            'Numbers look off',
            sanity.reason,
            [
              { text: 'Edit', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Save anyway', style: 'destructive', onPress: () => resolve(true) },
            ],
            { cancelable: false }
          );
        });
        if (!confirmed) { setSaving(false); return; }
      }
      await updateCustomFood(userId, editFoodId, food);
      audit('food.custom.update', { hasFibre: food.fibre100g != null });
      toast.show('Food updated.');
      allowLeave();
      navigation.goBack();
    } catch (e) {
      logError('AddCustomFood.updateFood', e, { hasId: !!editFoodId });
      toast.show('That food was not saved. Try again in a moment.', { variant: 'error' });
      setSaving(false);
    }
  }

  // Writes the new food's entry together with any foods carried from the add
  // screen's plate, in one write. Returns the toast text and the new ids.
  async function logWithCarried({ id, food: f, qty }) {
    const rows = [
      ...carryItems.map((it) => ({
        entryDate, mealSlot, foodRef: it.foodRef, quantityG: it.quantityG,
        kcal: it.kcal, proteinG: it.proteinG, carbsG: it.carbsG, fatG: it.fatG, fibreG: it.fibreG ?? null,
      })),
      { entryDate, mealSlot, foodRef: `custom:${id}`, quantityG: qty, ...scaleMacros(f, qty) },
    ];
    const ids = await logFoodEntries(userId, rows);
    const text = addedMessage(rows.length === 1 ? f.name : `${rows.length} foods`, mealName(mealSlot),
      rows.length === 1 ? amountWords(f, qty) : null);
    return { text, ids };
  }

  // The success toast with its Undo: it removes what was logged; the saved
  // food stays.
  async function showAddedToast(text, ids) {
    const undo = await undoForAdd(userId, ids);
    toast.show(text, {
      variant: 'undo',
      ...(ids.length === 1 ? { key: entryToastKey(ids[0]) } : null),
      action: {
        label: 'Undo',
        onPress: async () => {
          try {
            const kept = await undo();
            if (kept > 0) toast.show(`${kept} ${plural(kept, 'food')} you changed ${plural(kept, 'was', 'were')} kept.`, { variant: 'info' });
          } catch (e) {
            logError('AddCustomFood.undoAdd', e, { count: ids.length });
            toast.show('That was not removed. You can remove it from the diary.', { variant: 'error', duration: 5000 });
          }
        },
      },
    });
  }

  // Retry after the food saved but the add failed: log only, never save again.
  async function addSavedFood() {
    if (saving) return;
    setSavingOnly(false);
    setSaving(true);
    try {
      const added = await logWithCarried(savedFood);
      await showAddedToast(added.text, added.ids);
      allowLeave();
      navigation.navigate('Diary');
    } catch (e) {
      logError('AddCustomFood.retryAdd', e);
      toast.show(
        `${savedFood.food.name} is saved, but it was not added${toMeal(mealName(mealSlot))}. Try again in a moment.`,
        { variant: 'error', duration: 6000 },
      );
    } finally {
      setSaving(false);
    }
  }

  // Recipe pick mode: hand the saved food back to the recipe builder as an
  // ingredient, exactly as FoodSearchScreen.confirmLog does for a picked
  // search result. The stored row is read back so the builder sees the same
  // shape any other custom food has; if that read fails the form's own
  // figures stand in, so a saved food is never lost on the way back.
  async function handBackToRecipe({ id, food: f, qty }) {
    const ref = `custom:${id}`;
    let row = null;
    try {
      row = await resolveFoodRef(userId, ref);
    } catch (e) {
      logError('AddCustomFood.resolveForRecipe', e);
    }
    const ingredientFood = row ?? {
      food_ref: ref,
      source: 'custom',
      name: f.name,
      brand: f.brand ?? null,
      serving_g: f.servingG || null,
      serving_label: f.servingLabel ?? null,
      kcal_100g: f.kcal100g,
      protein_100g: f.protein100g,
      carbs_100g: f.carbs100g,
      fat_100g: f.fat100g,
      fibre_100g: f.fibre100g ?? null,
    };
    allowLeave();
    navigation.navigate(returnTo, {
      addedIngredient: {
        food_ref: ref,
        name: ingredientFood.name ?? f.name,
        quantity_g: qty,
        food: ingredientFood,
      },
    });
  }

  // `log: true` is "Save and add to diary"; `log: false` is "Save the food"
  // (D230 4.11): the same food row, the same confirms, no diary entry.
  // F3-11: when the label is per serving the serving size is known, so the amount defaults to one serving; back to
  // per 100 g it defaults to 100 g again. Only while the person has not typed an amount of their own.
  function chooseBasis(next) {
    setBasis(next);
    if (!eatenTouched) {
      setEatenUnit(next === 'serving' ? 'serving' : 'g');
      setEatenText(next === 'serving' ? '1' : '100');
    }
  }
  function typeEaten(text) {
    setEatenTouched(true);
    setEatenText(text);
  }
  function chooseEatenUnit(next) {
    if (next === eatenUnit) return;
    setEatenTouched(true);
    const amount = parseDecimalInput(eatenText);
    const round2 = (n) => String(Math.round(n * 100) / 100);
    if (Number.isFinite(amount) && servingKnown) {
      setEatenText(next === 'serving' ? round2(amount / servingGrams) : round2(amount * servingGrams));
    }
    setEatenUnit(next);
  }

  async function saveFood({ log }) {
    if (!canSave || saving) return;
    if (isEditMode) return onSaveEdit();
    if (savedFood) return addSavedFood();
    // FOOD-001: the amount eaten must fall inside the shared 1 to 5000 g safety
    // bound (isValidEntryGrams), the same gate FoodDetailSheet enforces, so a
    // negative, zero, blank or extreme quantity can never be logged as a diary
    // row whose weight and macros disagree. logFoodEntry re-checks this as
    // defence in depth. Blank/0 no longer silently falls back to the serving
    // size; the user is asked for a real amount.
    const qty = parseDecimalInput(quantityG);
    // Saving the food alone logs nothing, so the amount eaten is not asked for.
    if (log && !isValidEntryGrams(qty)) {
      toast.show('Enter an amount between 1 and 5000 g.', { variant: 'warning' });
      return;
    }
    setSavingOnly(!log);
    setSaving(true);
    try {
      // D138: a prefilled low-confidence field the user never touched must
      // never save silently -- ask first, the same appAlert confirm pattern
      // the sanity gate just below already uses, so the choice is the
      // user's, not a lost guess.
      if (prefillConfidence) {
        const vals = { kcal100g: kcal, protein100g: protein, carbs100g: carbs, fat100g: fat, fibre100g: fibre };
        const stillUnsure = Object.keys(vals).some((k) => _unsure(k, vals[k]));
        if (stillUnsure) {
          const proceed = await new Promise((resolve) => {
            appAlert(
              "Some figures were not read clearly",
              'Save anyway?',
              [
                { text: 'Check first', style: 'cancel', onPress: () => resolve(false) },
                { text: 'Save anyway', style: 'destructive', onPress: () => resolve(true) },
              ],
              { cancelable: false }
            );
          });
          if (!proceed) { setSaving(false); return; }
        }
      }

      const sanity = checkFoodSanity(food);
      if (!sanity.valid) {
        const confirmed = await new Promise((resolve) => {
          appAlert(
            'Numbers look off',
            sanity.reason,
            [
              { text: 'Edit', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Save anyway', style: 'destructive', onPress: () => resolve(true) },
            ],
            { cancelable: false }
          );
        });
        // Food audit D-6: surface that the sanity gate tripped + the user's
        // choice. Coded reason + action only, never the typed values.
        if (userId) {
          try {
            // eslint-disable-next-line global-require
            require('../lib/engineTelemetry').track(userId, 'food_sanity_check_failed', {
              reason_code: sanity.code ?? 'other',
              action: confirmed ? 'override' : 'edit',
            }).catch(() => {}); // telemetry only, never blocks the save
          } catch (_) { /* telemetry only, never blocks the save */ }
        }
        if (!confirmed) { setSaving(false); return; }
      }

      const customId = await insertCustomFood(userId, food);
      audit('food.custom.create', {
        source: route?.params?.from ?? 'manual',
        hasFibre: food.fibre100g != null,
      });
      // Funnel telemetry: custom_food_created fires once per save.
      // The follow-on logFoodEntry below also fires food_logged from
      // inside food/db.js, so each custom-food save produces two
      // events: the create + the first log.
      if (userId) {
        try {
          // eslint-disable-next-line global-require
          const { track } = require('../lib/engineTelemetry');
          track(userId, 'custom_food_created', {
            source: route?.params?.from ?? 'manual',
            has_fibre: food.fibre100g != null,
          }).catch(() => {}); // telemetry only, never blocks the save
        } catch (_) { /* telemetry only, never blocks the save */ }
      }
      // Food audit D-6: when an OCR-prefilled food is saved with fields still
      // holding their low-confidence read (the user didn't correct them), record
      // how many, count only, no values, so OCR accuracy is measurable.
      if (userId && prefillConfidence) {
        // Bug fix (item 5 audit): these must be the full field names
        // (kcal100g etc.), the same keys prefillConfidence/prefillMacros use,
        // matching what _unsure's callers pass when rendering the amber
        // marks. The short names ('kcal', 'protein'...) never matched a
        // confidence key, so this count was always 0 and the event never
        // fired.
        const vals = {
          kcal100g: kcal, protein100g: protein, carbs100g: carbs, fat100g: fat, fibre100g: fibre,
        };
        const flagged = Object.keys(vals).filter((k) => _unsure(k, vals[k])).length;
        if (flagged > 0) {
          try {
            // eslint-disable-next-line global-require
            require('../lib/engineTelemetry').track(userId, 'ocr_low_confidence_saved', {
              fields_flagged: flagged,
              from: route?.params?.from ?? 'scan',
            }).catch(() => {}); // telemetry only, never blocks the save
          } catch (_) { /* telemetry only, never blocks the save */ }
        }
      }
      // Macros for the logged entry are scaled from per-100g to the actual
      // quantity logged (qty, validated above). This denormalises at log time so
      // future edits to the custom food don't rewrite history. Shared helper
      // (food review U-M2).
      let addedMessage = null;
      if (log && isRecipePick) {
        // No diary write, no slot recent: the amount is the ingredient's.
        await handBackToRecipe({ id: customId, food, qty });
      } else if (log) {
        try {
          addedMessage = await logWithCarried({ id: customId, food, qty });
        } catch (e) {
          // The food is saved; only the add failed. Say exactly that, and turn
          // the screen into an "Add to diary" retry so no second food is made.
          logError('AddCustomFood.logAfterSave', e, { scanned: !!prefillBarcode });
          setSavedFood({ id: customId, food, qty });
          toast.show(
            `${food.name} was saved, but it was not added${toMeal(mealName(mealSlot))}. You can add it from search.`,
            { variant: 'error', duration: 6000 },
          );
          return;
        }
      }

      // Growth telemetry: a label scan ended in a saved custom food. Only the
      // label chain (scan_chain, or the manual route from the label scanner
      // with a barcode carried) counts; a barcode miss always goes through it.
      try {
        const fromScan = route?.params?.from;
        if (fromScan === 'scan_chain' || (fromScan === 'scan_manual' && prefillBarcode)) {
          trackNow('food_scan_result', { method: 'label', outcome: 'saved_custom' });
        }
      } catch (_) { /* telemetry never blocks the save */ }

      // OFF contribution (COMP-022): relocated here from ScanLabel capture so
      // it carries the values the user actually confirmed, plus name/brand.
      // queueContribution hard-gates on consent internally; the barcode check
      // keeps it to scanned-and-healed items. Fire-and-forget.
      if (food.barcodeEan) {
        try {
          if (await getConsent()) {
            await queueContribution(userId, {
              barcode: food.barcodeEan,
              name: food.name, brand: food.brand,
              kcal100g: food.kcal100g, protein100g: food.protein100g,
              carbs100g: food.carbs100g, fat100g: food.fat100g,
              fibre100g: food.fibre100g, servingG: food.servingG,
            });
          }
        } catch (e) {
          // Contribution is best-effort and never blocks the save; the cause
          // is kept (no barcode, no food name).
          logError('AddCustomFood.queueContribution', e);
        }
        // A heal chain completed, make the one-time OFF-consent card eligible
        // (offered later on the Diary, never mid-task). Fire-and-forget.
        markScanChainCompleted().catch((e) => {
          logError('AddCustomFood.markScanChainCompleted', e);
        });
        // Confirm the healing: the loop-closing reward (COMP-022). When the
        // food was also added, one toast says both and keeps the Undo.
        if (addedMessage) await showAddedToast(`${addedMessage.text} Next time this barcode scans instantly.`, addedMessage.ids);
        else toast.show('Saved. Next time this barcode scans instantly.');
      } else if (!log) {
        // Saving the food alone writes no diary row, so say it is kept.
        toast.show(isRecipePick
          ? 'Food saved. You can add it to a recipe any time.'
          : 'Food saved. You can add it to your diary any time.');
      } else if (isRecipePick) {
        toast.show(`${food.name} added to the recipe.`);
      } else if (addedMessage) {
        await showAddedToast(addedMessage.text, addedMessage.ids);
      }
      // An add returns to the Diary (past the add screen, which is no longer
      // needed once its waiting foods are written); a save alone goes back.
      // (In recipe pick mode the food has already gone back to the builder.)
      if (log && isRecipePick) { /* handed back above */ }
      else if (log) { allowLeave(); navigation.navigate('Diary'); } else { allowLeave(); navigation.goBack(); }
    } catch (e) {
      logError('AddCustomFood.save', e, { logged: log, scanned: !!prefillBarcode });
      toast.show('That food was not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  // LOC-865 (F-275): a main button that cannot be pressed yet says why, on a line under it
  // (Button disabledReason), and the quieter "Save the food" carries the same words as its hint.
  const saveBlockedReason = canSave ? undefined
    : (name.trim().length === 0
      ? 'Add a name to save this food.'
      : 'Check the figures marked above, then save.');
  const onSaveAndLog = () => saveFood({ log: true });
  const onSaveOnly = () => saveFood({ log: false });
  const busyLog = saving && !savingOnly;
  const busyOnly = saving && savingOnly;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <ModalHeader title={isEditMode ? 'Edit food' : 'New food'} onClose={() => navigation.goBack()} />

      {/* L03-C5 (2026-07-09 design audit) originally standardised this on the
          app's KeyboardAvoidingView pattern (same behavior prop as
          PlansScreen/ManualBuilderScreen); campaign item 14 (D25) replaces it
          here with the keyboard-controller equivalent — proper avoidance
          plus interactive dismiss, no fixed footer below this scroll. */}
      <KeyboardGestureArea interpolator="ios" style={styles.keyboardAvoid}>
      <KeyboardAwareScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingHorizontal: side }]} keyboardShouldPersistTaps="handled">
        <Type role="sub" tone="muted" style={styles.contextLabel}>
          {isEditMode ? 'Edit this food\'s details.' : 'Save this food, then add it to your diary.'}
        </Type>
        {/* D138: historical integrity, one line -- an edit must never look
            like it silently rewrites what was already logged. */}
        {isEditMode ? (
          <Type role="sub" tone="muted" style={styles.note}>
            Logged entries keep the numbers they were logged with. This changes only future logs of this food.
          </Type>
        ) : null}
        {prefillBarcode ? (
          <Type role="detail" tone="muted" style={styles.note}>Scanned barcode: {prefillBarcode}</Type>
        ) : null}
        {dupeFood ? (
          <View style={[styles.dupeBanner, { backgroundColor: t.colors.surface }]}>
            <Type role="sub" tone="muted">
              You've saved this barcode before as {dupeFood.name}.
            </Type>
            <Button
              title="Log that instead"
              variant="secondary"
              onPress={() => { allowLeave(); navigation.replace('FoodSearch', { mealSlot, entryDate, scannedFood: dupeFood }); }}
            />
          </View>
        ) : null}

        {/* Design round 5 (V5-010, 2026-12-20): four sections, each a heading over ONE panel; every pair of figures is the same 2-up grid. */}
        <SectionHeader title="Food" style={styles.sectionHead} />
        <Card style={styles.panel}>
        <Field label="Name" value={name} onChange={setName} placeholder="Chicken breast, raw" autoFocus />
        <Field label="Brand (optional)" value={brand} onChange={setBrand} placeholder="Tesco" />

        {/* LOC-1024 (F-274), F3-11: type the figures the way the label prints them. One question, one
            choice; a per-serving label then asks for the serving size once. */}
        <Type role="label" style={styles.basisQuestion}>The label gives values per</Type>
        <SegmentedControl
          options={[{ label: '100 g', value: 'per100' }, { label: 'Serving', value: 'serving' }]}
          value={basis}
          onChange={chooseBasis}
          accessibilityLabel="The label gives values per"
        />
        {basis === 'serving' ? (
          <NumField label="Serving size (g)" value={servingG} onChange={setServingG} suffix="g" error={servingError} />
        ) : null}
        </Card>

        <SectionHeader title="Nutrition" style={styles.sectionHead} />
        <Card style={styles.panel}>
        {(_unsure('kcal100g', kcal) || _unsure('protein100g', protein)
          || _unsure('carbs100g', carbs) || _unsure('fat100g', fat)
          || _unsure('fibre100g', fibre)) ? (
          <Type role="sub" tone="muted" style={styles.note}>The figures marked with a dot were hard to read. Check them before you save.</Type>
        ) : null}
        <View style={[styles.row, largeText && styles.rowLarge]}>
          <NumField label="Calories" value={kcal} onChange={setKcal} suffix="kcal" unsure={_unsure('kcal100g', kcal)} error={errKcal} />
          <NumField label="Protein" value={protein} onChange={setProtein} suffix="g" unsure={_unsure('protein100g', protein)} error={errProtein} />
        </View>
        <View style={[styles.row, largeText && styles.rowLarge]}>
          <NumField label="Carbs" value={carbs} onChange={setCarbs} suffix="g" unsure={_unsure('carbs100g', carbs)} error={errCarbs} />
          <NumField label="Fat" value={fat} onChange={setFat} suffix="g" unsure={_unsure('fat100g', fat)} error={errFat} />
        </View>
        {/* R-4: a blank protein, carbs or fat is saved as 0 g, so say so while one is blank. */}
        {[protein, carbs, fat].some((v) => String(v ?? '').trim() === '') ? (
          <Type role="sub" tone="muted" style={styles.note}>A macro left blank is saved as 0 g.</Type>
        ) : null}
        {/* Design round 4 (2026-12-20, Z-006): the three optional figures are one equal row (Fibre sat alone at full width
            beside the paired macros); the note says they are optional, each box still speaks "(optional)". */}
        <Type role="sub" tone="muted" style={styles.note}>Optional: fibre, sugars and salt.</Type>
        <View style={[styles.row, largeText && styles.rowLarge]}>
          <NumField label="Fibre (optional)" shown="Fibre" value={fibre} onChange={setFibre} suffix="g" unsure={_unsure('fibre100g', fibre)} error={errFibre} />
          <NumField label="Sugars (optional)" shown="Sugars" value={sugars} onChange={setSugars} suffix="g" error={errSugars} />
        </View>
        <View style={[styles.row, largeText && styles.rowLarge]}>
          <NumField label="Salt (optional)" shown="Salt" value={salt} onChange={setSalt} suffix="g" error={errSalt} />
        </View>
        {/* Design round 6 (V6-002, 2026-12-20): Salt is full width (no orphan half cell) and the optional
            vitamins row is the last row of this panel, not a loose row on the page. */}
        <CollapsibleSection
          title="Vitamins and minerals (optional)"
          open={microsOpen}
          onToggle={() => setMicrosOpen((v) => !v)}
          inPanel
        >
          {MICRONUTRIENTS.map((n) => (
            <NumField
              key={n.key}
              label={n.label}
              value={microInputs[n.key] ?? ''}
              onChange={(v) => setMicroValue(n.key, v)}
              suffix={n.unit}
              error={microErrors[n.key]}
            />
          ))}
        </CollapsibleSection>
        </Card>

        <SectionHeader title="Portions" style={styles.sectionHead} />
        <Card style={styles.panel}>
        {/* L05-ACF1 (2026-07-09 design audit): name the Serving (g) amount as
            a household unit ("slice", "cup", "tin"), stored as
            custom_foods.serving_label alongside the gram figure. Optional;
            leaving it blank saves exactly as before this field existed. This
            is portion one (D230 R20). */}
        <Field
          label="Serving name (optional)"
          value={servingLabel}
          onChange={setServingLabel}
          placeholder="e.g. slice, cup, tin"
        />
        {basis === 'serving' ? null : (
          <NumField label="Serving size (g)" value={servingG} onChange={setServingG} suffix="g" error={servingError} />
        )}
        {extraPortions.map((p, index) => (
          <PortionRow
            key={index}
            number={index + 2}
            portion={p}
            onChange={(next) => setExtraPortions((list) => list.map((x, i) => (i === index ? next : x)))}
            onRemove={() => setExtraPortions((list) => list.filter((_, i) => i !== index))}
          />
        ))}
        {extraPortions.length < MAX_EXTRA_PORTIONS ? (
          // LOC-865 (F-275): a quiet action with its plus, so it reads as something to press and
          // not as a line of plain text.
          <Button
            title="Add another portion"
            accessibilityLabel="Add another portion, such as 1 slice or 1 mug"
            variant="secondary"
            icon="add"
            onPress={() => setExtraPortions((list) => [...list, { label: '', grams: '' }])}
            style={styles.addPortion}
          />
        ) : null}
        </Card>
        {/* D138: editing a food's own details logs nothing, so the "Eaten"
            amount (today's log quantity, not part of the food itself) has no
            place here. */}
        {isEditMode ? null : (
          <>
            <SectionHeader title={isRecipePick ? 'In the recipe' : 'You ate'} style={styles.sectionHead} />
            <Card style={styles.panel}>
            {/* Q-6 (2026-12-20): choose the unit, then type the number. */}
            {servingKnown ? (
              <SegmentedControl
                options={[{ label: 'Servings', value: 'serving' }, { label: 'Grams', value: 'g' }]}
                value={eatenUnit}
                onChange={chooseEatenUnit}
                accessibilityLabel="Amount in"
              />
            ) : null}
            <NumField
              label="Amount"
              a11y={`${isRecipePick ? 'In the recipe' : 'You ate'}, ${eatenUnit === 'serving' ? 'servings' : 'grams'}`}
              value={eatenText}
              onChange={typeEaten}
              suffix={eatenUnit === 'serving' ? 'servings' : 'g'}
              error={errEaten}
            />
            {/* LOC-865 (F-275): the preview is a quiet line in the same type as the note above it, and it waits
                until some energy has been entered, so a blank form no longer shows a line of zeros. */}
            {portionPreview && portionPreview.kcal > 0 && !hideNumbers ? (
              <Type role="sub" tone="muted" style={styles.note}>
                {`${quantityG} g${portionPreview.unitPrefix} comes to ${portionPreview.kcal} kcal, ${portionPreview.protein} g protein, ${portionPreview.carbs} g carbs and ${portionPreview.fat} g fat.`}
              </Type>
            ) : null}
            </Card>
          </>
        )}

        <Button
          title={isEditMode ? 'Save changes' : (savedFood ? 'Add to diary' : (isRecipePick ? 'Save and add to recipe' : 'Save and add to diary'))}
          accessibilityLabel={isEditMode ? 'Save changes to food' : (savedFood ? 'Add the saved food to the diary' : (isRecipePick ? 'Save food and add to recipe' : 'Save food and add to diary'))}
          size="lg"
          loading={busyLog}
          disabled={(!savedFood && !canSave) || busyOnly}
          disabledReason={!savedFood && !canSave ? saveBlockedReason : undefined}
          onPress={onSaveAndLog}
          style={styles.save}
        />
        {/* D230 4.11: the way to keep a new food without logging it (before
            this, every new food was logged the moment it was saved). */}
        {/* Design round 2 (2026-12-19, W-020): while the form cannot be saved the one disabled button carries the reason; the
            quieter save-only choice appears with the form being valid, not as a second disabled button. */}
        {isEditMode || savedFood || !canSave ? null : (
          <Button
            title="Save the food"
            accessibilityLabel={isRecipePick ? 'Save the food without adding it to the recipe' : 'Save the food without adding it to the diary'}
            variant="secondary"
            size="lg"
            loading={busyOnly}
            disabled={!canSave || busyLog}
            accessibilityHint={!canSave ? saveBlockedReason : undefined}
            onPress={onSaveOnly}
            style={styles.saveOnly}
          />
        )}
      </KeyboardAwareScrollView>
      </KeyboardGestureArea>
    </SafeAreaView>
  );
}

// Reads one typed figure: 'blank' (nothing typed), 'ok' with its value, or
// 'bad'. A comma decimal is read as the amount sheet reads it ("9,5" is 9.5).
// Letters, a minus sign, an exponent or a value too large to be real are bad.
function readFigure(text, { max } = {}) {
  const raw = String(text ?? '').trim();
  if (!raw) return { state: 'blank', value: null };
  const value = /^[\d\s.,]+$/.test(raw) ? parseDecimalInput(raw) : NaN;
  if (!Number.isFinite(value) || value < 0 || (max != null && value > max)) {
    return { state: 'bad', value: null };
  }
  return { state: 'ok', value };
}
const figureOrZero = (text) => {
  const f = readFigure(text);
  return f.state === 'ok' ? f.value : 0;
};
// LOC-1024 (F-274): a figure typed per serving, as per 100 g text. A blank, a figure that cannot be read, or a
// serving whose weight cannot be read passes through unchanged (the field's own error says why), so nothing is
// ever silently turned into a number. Rounded to 2 decimal places, enough that 4.2 g in a 30 g serving
// (14 g per 100 g) is exact and 3.3 g in a 40 g serving (8.25) is not rounded away.
export function per100Text(text, basis, servingGramsText) {
  if (basis !== 'serving') return text;
  const f = readFigure(text);
  const grams = parseDecimalInput(servingGramsText);
  if (f.state !== 'ok' || !Number.isFinite(grams) || grams <= 0) return text;
  return String(Math.round((f.value * 100 / grams) * 100) / 100);
}

// Per serving mode: a typed figure that is fine on its own but converts to more than 100 g per 100 g of food.
function servingOver100Error(raw, per100, basis) {
  if (basis !== 'serving' || readFigure(raw, { max: 100 }).state !== 'ok') return undefined;
  return readFigure(per100, { max: 100 }).state === 'bad'
    ? 'That works out at more than 100 g per 100 g of food. Check the figure and the serving weight.'
    : undefined;
}

// The plain reason a typed figure cannot be used, or undefined when it can.
function figureError(text, max) {
  if (readFigure(text, { max }).state !== 'bad') return undefined;
  return max != null
    ? `Enter a number from 0 to ${max}, such as 9.5.`
    : 'Enter a number, such as 9.5. A comma is fine.';
}

// Wave 4 review, item 10: the reason the first portion's weight blocks the
// save, or undefined when it is fine (more than 0 and at most 5000 g).
function servingState(text) {
  const grams = parseDecimalInput(text);
  if (Number.isFinite(grams) && grams > PORTION_GRAMS_MAX) {
    return `Enter a serving of ${PORTION_GRAMS_MAX} g or less.`;
  }
  if (!Number.isFinite(grams) || grams <= 0) return 'Enter the serving\'s weight in grams.';
  return undefined;
}

// D230 R20: one extra portion row's state. 'blank' (both halves empty, ignored
// on save), 'ok' (a name of 1 to 24 characters and whole or decimal grams from
// 1 to 5000) or 'bad' (anything in between, which blocks the save).
function portionRowState(p) {
  const label = (p?.label ?? '').trim();
  const gramsText = String(p?.grams ?? '').trim();
  if (!label && !gramsText) return 'blank';
  // Wave 4 review, item 10: "12,5" is 12.5 g, as the amount sheet reads it.
  const grams = parseDecimalInput(gramsText);
  if (label.length >= 1 && label.length <= PORTION_LABEL_MAX
    && gramsText !== '' && Number.isFinite(grams)
    && grams >= PORTION_GRAMS_MIN && grams <= PORTION_GRAMS_MAX) return 'ok';
  return 'bad';
}

function PortionRow({ number, portion, onChange, onRemove }) {
  const state = portionRowState(portion);
  const labelError = state === 'bad' && !portion.label.trim()
    ? 'Give this portion a name, such as 1 slice.' : undefined;
  const gramsNumber = parseDecimalInput(portion.grams);
  const gramsError = state === 'bad' && portion.label.trim()
    && !(Number.isFinite(gramsNumber) && gramsNumber >= PORTION_GRAMS_MIN && gramsNumber <= PORTION_GRAMS_MAX && String(portion.grams).trim() !== '')
    ? `Enter a weight between ${PORTION_GRAMS_MIN} and ${PORTION_GRAMS_MAX} g.` : undefined;
  return (
    <View style={styles.portionCard} testID={`portion-row-${number}`}>
      <TextField
        label={`Portion ${number} name`}
        value={portion.label}
        onChangeText={(v) => onChange({ ...portion, label: v })}
        placeholder="e.g. 1 slice"
        maxLength={PORTION_LABEL_MAX}
        accessibilityLabel={`Portion ${number} name`}
        well
        containerStyle={styles.field}
        error={labelError}
      />
      <Stepper
        value={Number.isFinite(gramsNumber) ? gramsNumber : 0}
        onChange={(next) => onChange({ ...portion, grams: String(next) })}
        min={PORTION_GRAMS_MIN}
        max={PORTION_GRAMS_MAX}
        step={10}
        label={`Portion ${number} weight`}
        decreaseLabel="Less"
        increaseLabel="More"
        style={styles.portionStepper}
        centre={(
          <TextField
            size="sm"
            containerStyle={styles.portionGramsField}
            inputStyle={styles.portionGramsInput}
            value={portion.grams}
            onChangeText={(v) => onChange({ ...portion, grams: v.replace(/[^0-9.,]/g, '') })}
            keyboardType="decimal-pad"
            selectTextOnFocus
            accessibilityLabel={`Portion ${number} weight, grams`}
            well
            error={gramsError}
            trailing={<Type role="detail" tone="muted">g</Type>}
          />
        )}
      />
      <Button
        title="Remove this portion"
        accessibilityLabel={`Remove portion ${number}`}
        variant="secondary"
        onPress={onRemove}
        style={styles.removePortion}
      />
    </View>
  );
}

function Field({ label, value, onChange, placeholder, autoFocus }) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      autoFocus={autoFocus}
      accessibilityLabel={label}
      well
      containerStyle={styles.field}
    />
  );
}

// `shown` (design round 4, 2026-12-20, Z-006): the word drawn over the box when it is shorter than the spoken name.
function NumField({ label, shown, value, onChange, suffix, unsure, error, a11y }) {
  const stackedField = useStackAtLargeText();
  // CP-10 batch D (2026-07-10): same rationale as Field above, own useTheme()
  // call rather than prop-drilling.
  const t = useTheme();
  return (
    <TextField
      label={unsure ? (
        // D230 R15: a dot beside the label as well as the border, so the mark
        // is never only a colour.
        <>
          {shown ?? label}{' '}
          <Ionicons
            name="ellipse"
            size={UNSURE_DOT_SIZE}
            color={t.colors.textSecondary}
            accessibilityLabel="hard to read"
          />
        </>
      ) : (shown ?? label)}
      value={value}
      onChangeText={onChange}
      keyboardType="decimal-pad"
      accessibilityLabel={a11y ?? (suffix === 'g' ? `${label}, grams` : label)}
      accessibilityHint={unsure ? 'Hard to read. Check this value.' : undefined}
      well
      error={error}
      containerStyle={[styles.field, stackedField ? styles.numFieldStacked : styles.numField]}
      fieldStyle={unsure && styles.numWrapUnsure}
      trailing={<Type role="detail" tone="muted">{suffix}</Type>}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  keyboardAvoid: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: spacing.sm, paddingBottom: spacing.xxxl },
  contextLabel: { marginBottom: spacing.sm },
  note: { marginBottom: 0 },
  // The "was this saved before" line: a borderless grey panel with the quiet action in it.
  dupeBanner: {
    gap: spacing.sm,
    borderRadius: redesignTokens.round.panel,
    padding: spacing.md, marginBottom: spacing.lg,
  },

  sectionHead: { marginTop: spacing.xl, marginBottom: spacing.md },
  panel: { gap: spacing.md },
  sectionLabelSpacing: { marginTop: spacing.lg, marginBottom: spacing.sm },
  field: { marginBottom: 0 },
  numField: { flex: 1 },
  numFieldStacked: { flex: 0, alignSelf: 'stretch' },
  row: { flexDirection: 'row', gap: spacing.md },
  rowLarge: { flexDirection: 'column', gap: spacing.md },
  // T-014: air between the basis chips and the first field's label.
  // Design audit r8 V-059: the basis chips are a choice that frames the figures, so they sit a section's 24 above them.
  basisQuestion: { marginBottom: spacing.xs },
  rowFirst: { marginTop: spacing.xl },
  // A figure the label scan could not read: the heavier edge is the second cue, the dot beside the
  // label is the first (a mark that is not only a colour, D230 R15).
  numWrapUnsure: { borderWidth: 2 },

  // D230 R20: an extra portion's card, its weight Stepper (the typed field is
  // the Stepper's centre) and its 48 dp remove control.
  portionCard: { marginBottom: 0 },
  portionStepper: { alignSelf: 'stretch' },
  portionGramsField: { flexGrow: 1 },
  portionGramsInput: { textAlign: 'center' },
  // Design round 4 (Z-006): a standalone action is a full-width outline button, not one hugging its words.
  addPortion: { marginBottom: 0 },
  removePortion: { marginTop: spacing.sm, minHeight: 48 },

  save: { marginTop: spacing.xl },
  saveOnly: { marginTop: spacing.md },
});
