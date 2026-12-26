import { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Type from '../Type';
import Icon, { textIconScale } from '../Icon';
import { spacing, radius, type } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { toEnergy, formatEnergy, energyUnitLabel } from '../../lib/format';
import useAppStore from '../../store/useAppStore';
import { allergenTagsOf, allergenDetailsForFood } from '../../lib/food/allergenGuard';
import { usePackTagsVersion } from '../../lib/food/packAllergenStore';
import { allergenHitDetails, allergenWarningLines } from '../../lib/food/allergenMatch';
import * as haptics from '../../lib/haptics';
import BottomSheet from '../BottomSheet';
// M4 (audit 03b §3.3b): the save CTA rides the Button primitive's
// idle → loading → success morph; the commit haptic is its success beat.
import Button from '../Button';
import ButtonPair from '../ButtonPair';
import { NavRow, NavGroup } from '../NavRow';
import DisplayFigure from '../DisplayFigure';
import Card from '../Card';
import ChipRow from '../ChipRow';
import Chip from '../Chip';
import CollapsibleSection from '../CollapsibleSection';
import SectionLabel from '../SectionLabel';
import Stepper from '../Stepper';
import TextField from '../TextField';
import { sourceLine } from './SourceChip';
import { useToast } from '../Toast';
import useDiaryGrouping from '../../hooks/useDiaryGrouping';
import { addTitle } from '../../lib/food/diaryGrouping';
import useMealSlotChoices from './useMealSlotChoices';
import { FOOD_NOTE_MAX_LENGTH, displayFoodNote } from '../../lib/food/entryNote';
import { scaleMacros, scaleSugarG, scaleSodiumMg, saltGFromSodiumMg } from '../../lib/food/macros';
import {
  buildServingUnits, initialServingState, resolveGrams, isValidEntryGrams, MAX_ENTRY_GRAMS, isServingsOnly,
  labelStatesAmount,
} from '../../lib/food/servingEntry';
import { parseDecimalInput } from '../../lib/parseDecimalInput';
import { isNetworkSourced, formatLastVerified } from '../../lib/food/freshness';
import { refetchStaleFood } from '../../lib/food/waterfall';
import { hasCookToggle, nativeState, convertCookGrams, gramsOnNativeBasis, weighAsListed } from '../../lib/food/cookYield';
import { kitchenRound } from '../../lib/food/gramSolve';
import { entryDateLine } from '../../lib/food/diaryDates';
import { parseLocalDay } from '../../lib/dayKey';
import EatenTimePicker from './EatenTimePicker';
// Ultimate-Audit item 16 (MN-1), D22 16b: separate file, see its own header
// for why (another agent's WIP was live in this file at build time).
import MicronutrientDetail from './MicronutrientDetail';
import { touchTarget } from '../../styles/layout';
import { trackNow } from '../../lib/telemetry/growth';
import { plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';

// Ultimate-Audit item 12 (raw/cooked basis toggle): the curated food key
// behind a food_ref, or null for anything that isn't a curated staple
// (global/custom/quick-add foods have no dry/cooked classification and
// never show the choice). Mirrors the 'curated:' prefix resolveFoodRef uses
// (src/lib/food/sources/localCache.js).
function curatedKeyOf(food) {
  const ref = food?.food_ref;
  return typeof ref === 'string' && ref.startsWith('curated:') ? ref.slice(8) : null;
}

// Display-shaped wrapper over the shared scaling helper (food review U-M2):
// the preview render reads .protein/.carbs/.fat, the engine returns .*G.
function macrosFor(food, qtyG) {
  const m = scaleMacros(food, qtyG);
  return { kcal: m.kcal, protein: m.proteinG, carbs: m.carbsG, fat: m.fatG, fibre: m.fibreG };
}

// D230 R5: the day line is diaryDates' entryDateLine, shared with the add
// screen; re-exported here for this sheet's own suite.
export { entryDateLine };

// D230 R8: the one line of what this amount is. Each part keeps its words
// together (no-break spaces inside a part), so at large text the line wraps
// between parts, never inside "8 g protein".
const NBSP = '\u00A0';
const gramsWord = (n) => (n === 1 ? 'gram' : 'grams');

// Wave 4 review, item 12: a portion is often named with its own count of one
// ("1 slice", "1 mug"). The chip's spoken label reads "Per slice", never
// "Per 1 slice". Only a leading "1 " goes; any other label is kept whole.
export function portionNoun(label) {
  const text = String(label ?? '').trim();
  const noun = text.replace(/^1\s+(?=\S)/, '');
  return noun || text;
}

/**
 * Bottom sheet for adding or editing a food entry. Replaces the
 * centred Modal pattern in FoodSearchScreen and the long-press-delete
 * footgun on Diary entries.
 *
 * D230 R8 (docs/audit/food-levelup-2026-10-16/03-ASSESSMENT-AND-PLAN.md,
 * 4.5): five blocks at open, in this order: (1) the title (a heading) with
 * the brand and the source chip on one line beneath it; (2) Amount: the
 * unit chips, the house Stepper with the typed field beside it (Stepper has
 * no custom centre, and its adjustable root hides its children from a
 * screen reader, so the field sits beside a Stepper whose value mirrors it),
 * then "= 72 g" for a serving; (3) one line of what this amount is; (4) the
 * day line when it is not today, the meal chips, and in edit mode "Eaten
 * at"; (5) the actions, the primary reading "Add to <meal>" in add mode.
 * A collapsed "More about this food" row (closed on every open) holds the
 * last-verified line, the weigh-basis chips, sugar, salt and the vitamins
 * and minerals. The sheet scrolls, so no block relies on the window cap at
 * the largest text size.
 *
 * Props:
 *   visible          show / hide
 *   food             { name, brand, source, kcal_100g, protein_100g, ... }
 *   initialQuantityG default quantity (food.serving_g for add, entry.quantity_g for edit)
 *   initialMealSlot  'breakfast' | 'lunch' | 'dinner' | 'snack'
 *   initialEntryDate yyyy-mm-dd
 *   mode             'add' | 'edit'
 *   initialWeightState 'as_weighed' | 'raw' | 'cooked' (edit mode: the
 *                    entry's current basis label; Ultimate-Audit item 12)
 *   initialEatenAt   ms epoch or null (edit mode: the entry's current
 *                    "time eaten", Ultimate-Audit item 15, D22 15b). Add
 *                    mode never shows this field -- a fresh log stamps
 *                    eaten_at = now automatically (see src/lib/food/db.js
 *                    logFoodEntry), keeping the fast add path unchanged.
 *   initialNote      optional: the entry's note (D230 R20, edit mode), at most 120
 *                    characters. The "Note" field sits under the meal chips and
 *                    is hidden with the meal block when saveTitle is set.
 *   onSave           ({ quantityG, mealSlot, entryDate, weightState, eatenAt, note }) => Promise<void>
 *                    (note is the trimmed text, '' when blank, and undefined
 *                    when saveTitle hides the field)
 *                    (eatenAt is only ever sent in edit mode; add-mode
 *                    callers can ignore it, it is undefined)
 *   onDelete         () => Promise<void>  (edit mode only)
 *   onSelectEntries  () => void  (edit mode only; optional). Discoverability
 *                    audit 2026-08-10, Phase 10 finding #2: multi-select
 *                    (move to another meal / copy to today / save as a meal)
 *                    was reachable only through an undisclosed long press on
 *                    a diary row. This gives a visible route into the same
 *                    selection mode from the sheet a normal tap already
 *                    opens, with this entry pre-selected. The caller owns
 *                    entering selection state (DiaryScreen's enterSelection);
 *                    this sheet only asks for it.
 *   onClose          () => void
 *   saveTitle        optional: the save button's words when the sheet is
 *                    changing an amount for a caller that writes later (the
 *                    typed line's review, D230 R13: "Use this amount"), so
 *                    it never says "Add to Breakfast" when nothing is added.
 *   mealSlots        optional: the meals the caller shows ({ key, label }[]), so
 *                    the meal chips match them (the Diary passes its own list,
 *                    food Diary audit 2026-10-16, item 7). Without it the sheet
 *                    reads the person's meals per day. The entry's own meal is
 *                    always kept as a chip.
 *   fixedMacros      optional, edit mode: { kcal, protein, carbs, fat, fibre }
 *                    for an entry with no food behind it (a quick add or an
 *                    imported day, food_ref 'quick:*'). Such an entry has no
 *                    grams to scale (its quantity_g is 0), so the Amount block
 *                    and "More about this food" are not shown, the summary
 *                    reads these figures, and onSave sends quantityG
 *                    undefined: only the meal, the time and the note change.
 *                    (Wave 4 review, item 3: scaling a quick add from 100 g of
 *                    a 0 kcal stand-in food saved it as 0 kcal.)
 *   figuresWithheld  optional, edit mode from the Diary: true under the wider
 *                    safety chain (F-257, LOC-1214); the energy and macro line
 *                    and "More about this food" are not shown.
 */
// A unit chip starts with a capital, as "Grams" beside it does.
function capitalFirst(text) {
  const str = String(text ?? '');
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : str;
}

export default function FoodDetailSheet({
  visible, food, mode = 'add',
  initialQuantityG, initialMealSlot = 'snack', initialEntryDate, initialWeightState, initialEatenAt = null, initialNote = null,
  onSave, onDelete, onSelectEntries, onClose, saveTitle = null, fixedMacros = null, mealSlots = null, figuresWithheld = false,
}) {
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  // R1-3: the caution ink (one read of the theme token) for the allergen callout's tint, edge and glyph.
  const caution = t.colors.warning;
  const toast = useToast();
  const userId = useAppStore((s) => s.user?.id ?? null);
  // Energy DISPLAY unit (kcal | kj). Display-only: macros.kcal stays kcal (the
  // stored/scaled value scaleMacros returns); only the rendered energy number +
  // label convert at the point of display.
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  // gap #16: which extra per-food nutrients to surface. All default on; all
  // display-only (never a target or total). D230 R8: the sodium toggle now
  // governs the salt line (salt is sodium x 2.5, as UK packs print it).
  const showFibre = useAppStore((s) => s.accessibility?.showFibre !== false);
  const showSugar = useAppStore((s) => s.accessibility?.showSugar !== false);
  const showSodium = useAppStore((s) => s.accessibility?.showSodium !== false);
  // Pre/Post-workout picker options are opt-in (off by default, 2026-07-11
  // fix): mirrors the DiaryScreen/MealPlanScreen "Around training" gate so
  // this sheet never offers a slot the diary itself keeps hidden.
  const periWorkoutSlots = useAppStore((s) => !!s.userProfile?.mealPlanPeriWorkout);
  // LOC-1207 (F-260): the allergens the person set, so the sheet says when this food's name matches one.
  const allergenTags = useAppStore((s) => allergenTagsOf(s.userProfile));
  usePackTagsVersion(); // F5-5: re-check this food when stored pack tags finish loading
  // A recipe is matched by its ingredients, not only its name: resolve them (async) for a `recipe:` food.
  const [recipeHits, setRecipeHits] = useState([]);
  const isRecipeFood = String(food?.food_ref ?? '').startsWith('recipe:');
  useEffect(() => {
    let live = true;
    if (!isRecipeFood || allergenTags.length === 0) { setRecipeHits([]); return undefined; }
    allergenDetailsForFood(userId, food, allergenTags).then((h) => { if (live) setRecipeHits(h); }).catch(() => {}); // best effort: the name check below still shows
    return () => { live = false; };
  }, [isRecipeFood, userId, food, allergenTags]);
  // Serving model (food ease, MFP/Cronometer parity): prefer the food's own
  // household serving (e.g. "1 cup", "1 slice") so the common case is RECOGNITION,
  // not gram arithmetic, the list row already shows serving_label, we keep it
  // here instead of throwing it away and demanding grams. Grams remain the
  // storage contract (scaleMacros(food, grams)); the unit only changes how the
  // amount is entered. Falls back to grams when a food has no named serving.
  // Primitive deps (not the `food` object identity) so these don't re-memo on
  // every parent render; the helpers only read serving_g/serving_label.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const units = useMemo(() => buildServingUnits(food), [food?.serving_g, food?.serving_label, food?.portions_json, food?.servings_only]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initial = useMemo(() => initialServingState(food, mode, initialQuantityG), [mode, initialQuantityG, food?.serving_g, food?.serving_label, food?.portions_json, food?.servings_only]);

  const [unitKey, setUnitKey] = useState(initial.unitKey);
  const [amount, setAmount] = useState(initial.amount);
  const [mealSlot, setMealSlot] = useState(initialMealSlot);
  // D230 R20: an optional one-line note, at most 120 characters.
  const [note, setNote] = useState(displayFoodNote(initialNote) ?? '');
  const [submitting, setSubmitting] = useState(false);
  // M4 (audit 03b §3.3b): the save has landed; the sheet closes on the save
  // Button's onSettled so the checkmark beat is seen before the sheet goes.
  const [saved, setSaved] = useState(false);
  // D230 R8: "More about this food" is closed on every open.
  const [moreOpen, setMoreOpen] = useState(false);

  // Ultimate-Audit item 12 (raw/cooked basis toggle). Only curated foods with
  // a dry/cooked distinction show the choice (foodRoles.hasWeightChoice via
  // defaultWeightStateFor returning non-null); ready-state foods and every
  // global/custom/quick-add food never show it. Edit mode opens on the
  // entry's own saved label when it is a real choice; otherwise (add mode, or
  // no prior label) it opens pre-selected to the food's native basis, so an
  // untouched item keeps exactly today's meaning. This never changes grams or
  // macros -- see foodRoles.js defaultWeightStateFor for the founder ruling
  // this pins (store the basis, no conversion).
  // Founder ruling 2026-10-19 supersedes that for paired foods: the choice
  // shows only for a food with a CoFID raw/cooked pair (cookYield.js), and
  // switching it converts the grams for the same amount of food, so the
  // calories and macros stay the same. Every other food shows no choice.
  const curatedKey = curatedKeyOf(food);
  const showWeightChoice = !!curatedKey && hasCookToggle(curatedKey);
  const nativeWeightState = showWeightChoice ? nativeState(curatedKey) : null;
  const initialWeight = (mode === 'edit' && (initialWeightState === 'raw' || initialWeightState === 'cooked'))
    ? initialWeightState
    : nativeWeightState;
  const [weightState, setWeightState] = useState(initialWeight);

  // Ultimate-Audit item 15 (D22 15b): the calm, optional "eaten at" field.
  // Edit mode only -- a fresh log already stamps eaten_at = now, so add
  // mode never shows this (the fast add path, and its TAP_BUDGET, are
  // unchanged). null means "no time set" (e.g. a bulk-confirmed entry,
  // D22 15b's honest untimed state); the user may set one, or clear a time
  // back to null if they realise they do not know it either.
  const [eatenAt, setEatenAt] = useState(mode === 'edit' ? (Number.isFinite(initialEatenAt) ? initialEatenAt : null) : null);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const { grouped, mealName } = useDiaryGrouping();
  const mealChoices = useMealSlotChoices({ visible, current: mealSlot, slots: mealSlots, periWorkoutSlots });

  // A tap into the amount selects the number, so typing replaces it. `selectTextOnFocus` alone is not relied on: the
  // tap that focuses the field can leave a caret instead, so the selection is set again just after focus.
  const amountRef = useRef(null);
  const selectTimer = useRef(null);
  useEffect(() => () => clearTimeout(selectTimer.current), []);
  const selectAmount = () => {
    clearTimeout(selectTimer.current);
    selectTimer.current = setTimeout(() => amountRef.current?.setSelection?.(0, String(amount).length), 0);
  };

  const unit = units.find(u => u.key === unitKey) || units[units.length - 1];
  // Any unit but grams is a counted unit: the named serving or, D230 R20, one
  // of the food's own custom portions ('portion:<index>').
  const isServing = unitKey !== 'g';
  const servingsOnly = isServingsOnly(food);
  // D230 R8 (inventory section 6, decimal comma): the typed amount is read
  // through the app's one number parser, so "1,5" from a comma-decimal
  // keyboard means 1.5, never 15. resolveGrams takes the parsed number as it
  // always has; the 1 to 5000 g bound (isValidEntryGrams) is untouched.
  const parsedAmount = parseDecimalInput(amount);
  const amountValue = Number.isFinite(parsedAmount) ? parsedAmount : 0;
  const quantityG = resolveGrams(parsedAmount, unit);
  // The same amount on the food's own per-100g basis, for every figure shown.
  const basisG = curatedKey ? gramsOnNativeBasis(curatedKey, quantityG, weightState) : quantityG;
  // Raw <-> cooked: on grams, the typed weight converts to the same amount of
  // food in the new state (kitchen-rounded); on a counted unit the amount
  // stays and is read in the new state.
  const switchWeightState = (next) => {
    haptics.selection();
    if (next === weightState) return;
    if (unitKey === 'g' && curatedKey && Number.isFinite(parsedAmount) && parsedAmount > 0) {
      const g = convertCookGrams(curatedKey, parsedAmount, weightState, next);
      if (g != null) setAmount(String(Math.max(1, kitchenRound(g))));
    }
    setWeightState(next);
    try { trackNow('weight_basis_switched', { where: 'food', basis: next }); } catch (_) { /* telemetry only */ }
  };
  // The Stepper's bounds are servingEntry's own: never below 1 g and never
  // above MAX_ENTRY_GRAMS, expressed in the chosen unit on the 0.1 grid the
  // amount is rounded to.
  const unitGrams = Number(unit?.grams) || 1;
  const stepMin = isServing ? Math.ceil((1 / unitGrams) * 10) / 10 : 1;
  const stepMax = isServing ? Math.floor((MAX_ENTRY_GRAMS / unitGrams) * 10) / 10 : MAX_ENTRY_GRAMS;

  useEffect(() => {
    if (!visible) return;
    setUnitKey(initial.unitKey);
    setAmount(initial.amount);
    setMealSlot(initialMealSlot);
    setNote(displayFoodNote(initialNote) ?? '');
    setWeightState(initialWeight);
    setEatenAt(mode === 'edit' ? (Number.isFinite(initialEatenAt) ? initialEatenAt : null) : null);
    setShowTimePicker(false);
    setSubmitting(false);
    setSaved(false);
    setMoreOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, curatedKey]);

  // Combine the chosen clock time with the entry's own calendar day
  // (initialEntryDate), never inventing a different day. Falls back to
  // stamping just the picked Date if the day fails to parse (should not
  // happen: initialEntryDate is always a valid local day-key).
  function onPickEatenTime(date) {
    const day = parseLocalDay(initialEntryDate);
    if (Number.isNaN(day.getTime())) {
      setEatenAt(date.getTime());
    } else {
      day.setHours(date.getHours(), date.getMinutes(), 0, 0);
      setEatenAt(day.getTime());
    }
    setShowTimePicker(false);
  }

  // Opportunistic re-fetch (audit §15 item 4): viewing a promoted off/usda
  // food whose foods.fetched_at ("last verified") is past the staleness
  // threshold triggers a silent, best-effort refresh from its source. Fire
  // and forget: never awaited, never blocks the sheet, and any failure
  // leaves the cached row (and this render) exactly as it was.
  // Food Diary audit 2026-10-16, item 1: add mode only. The edit sheet works
  // from the entry's own figures (DiaryScreen.editFoodFromEntry), so a
  // refreshed library row has nothing to give an entry being edited.
  useEffect(() => {
    if (!visible || mode === 'edit' || !food?.food_ref) return;
    refetchStaleFood(userId, food).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mode, food?.food_ref, food?.fetched_at]);

  // Switching unit keeps the gram total roughly constant (so the macros don't
  // jump), just re-expressed in the new unit.
  function selectUnit(key) {
    if (key === unitKey) return;
    const u = units.find(x => x.key === key);
    if (!u) return;
    const g = quantityG;
    setUnitKey(key);
    setAmount(key !== 'g'
      ? String(Math.round((g / u.grams) * 10) / 10)
      : String(Math.round(g)));
  }

  // The Stepper steps 0.5 serving or 10 g, as the hand-rolled buttons did;
  // its clamp has already applied the bounds above.
  function onStepAmount(next) {
    haptics.selection();
    setAmount(String(Math.round(next * 10) / 10));
  }

  // The Stepper's centre mirrors the typed field (two decimals at most, so a
  // typed 1.25 reads as 1.25, and floating-point noise never shows).
  function formatAmount(v) {
    const n = Math.round(v * 100) / 100;
    // Wave 4 review, item 12: "2 × 1 slice", the times sign of the logger's
    // own amount grammar ("72.5 kg × 8"), which a screen reader says as
    // "times". A typed label is not pluralised: "1 tbsp" or "1 glass of milk"
    // has no reliable plural.
    if (unitKey.startsWith('portion:')) return `${n} × ${unit.label}`;
    if (isServing) return `${n} ${plural(n, 'serving')}`;
    return `${n} g`;
  }

  function handleClose() {
    onClose?.();
  }

  async function handleSave() {
    // A fixed entry (fixedMacros) has no amount here: nothing to check, and
    // quantityG goes as undefined so the caller keeps the entry's own.
    const qty = fixedMacros ? undefined : Math.round(quantityG);
    if (!fixedMacros && !isValidEntryGrams(qty)) {
      toast.show('Enter an amount that works out between 1 and 5000 g.', { variant: 'warning' });
      return;
    }
    setSubmitting(true);
    try {
      // showWeightChoice false -> weightState is null (no basis to record for
      // this food, e.g. it's 'ready'-state or not a curated staple); the
      // caller/db layer falls back to 'as_weighed'. eatenAt is only ever sent
      // in edit mode (Ultimate-Audit item 15, D22 15b); add-mode callers
      // receive undefined and the db layer's own "log now" default applies.
      await onSave({
        quantityG: qty, mealSlot, entryDate: initialEntryDate, weightState,
        eatenAt: mode === 'edit' ? eatenAt : undefined,
        // D230 R20: the note is part of the meal block, so a sheet that hides
        // that block (saveTitle) sends nothing and the caller never sees one.
        note: saveTitle ? undefined : note.trim(),
      });
      setSaved(true);
    } catch (_e) {
      setSubmitting(false);
      // R15: what happened, then what to do, as a full sentence.
      toast.show('That food was not saved. Try again in a moment.', { variant: 'error' });
    }
  }

  // LOC-865 (F-273): ONE delete model across the diary. A swipe removes an entry with no
  // question and offers Undo; the sheet's remove now does the same. The caller's onDelete
  // (DiaryScreen.deleteFromEditSheet) writes the delete and shows the same house Undo toast
  // the swipe shows, so the confirmation dialog that used to stand in front of it is gone.
  // A failed remove still says so and keeps the sheet open to try again (audit item 6), and
  // the commit beat fires only after the delete has succeeded.
  async function handleDelete() {
    try {
      await onDelete?.();
    } catch (_e) {
      toast.show('That food was not removed. Try again in a moment.', { variant: 'error' });
      return;
    }
    haptics.commit();
    onClose?.();
  }

  const macros = fixedMacros
    ? {
      kcal: Math.round(Number(fixedMacros.kcal) || 0),
      protein: Math.round((Number(fixedMacros.protein) || 0) * 10) / 10,
      carbs: Math.round((Number(fixedMacros.carbs) || 0) * 10) / 10,
      fat: Math.round((Number(fixedMacros.fat) || 0) * 10) / 10,
      fibre: Number.isFinite(Number(fixedMacros.fibre)) && fixedMacros.fibre != null
        ? Math.round(Number(fixedMacros.fibre) * 10) / 10 : null,
    }
    : macrosFor(food, basisG);
  // D230 R8: the one line of what this amount is, replacing the four macro
  // pills. Fibre joins it when the food carries the datum (null = "no data",
  // never a fake 0) and the Display toggle is on. The spoken label says the
  // same things in full words.
  const hidden = useHideNumbers();
  const energyValue = toEnergy(macros.kcal, energyUnit);
  const energySpoken = energyUnit === 'kj'
    ? (energyValue === 1 ? 'kilojoule' : 'kilojoules')
    : (energyValue === 1 ? 'calorie' : 'calories');
  const fibreShown = showFibre && macros.fibre != null;
  const summarySpoken = [
    `${energyValue} ${energySpoken}`,
    `${macros.protein} ${gramsWord(macros.protein)} protein`,
    `${macros.carbs} ${gramsWord(macros.carbs)} carbs`,
    `${macros.fat} ${gramsWord(macros.fat)} fat`,
    fibreShown ? `${macros.fibre} ${gramsWord(macros.fibre)} fibre` : null,
  ].filter(Boolean).join(', ');
  // Extra per-food nutrients (gap #16), now inside "More about this food":
  // shown only when the food actually carries the datum and the user keeps
  // the toggle on. Display-only, not logged, not totalled, not scored.
  const sugarG = showSugar ? scaleSugarG(food, basisG) : null;
  // E4: sodium scales in mg (stored grams per 100g; implausible values read
  // as no data inside the scaler). D230 R8: shown as salt, sodium x 2.5, the
  // figure UK packs print; the sodium figure stays in the spoken label.
  const sodiumMg = showSodium ? scaleSodiumMg(food, basisG) : null;
  const saltG = sodiumMg != null ? saltGFromSodiumMg(sodiumMg) : null;
  // D230 R5: the day being logged to, when it is not today.
  const dateLine = entryDateLine(initialEntryDate);

  if (!food) return null;

  // Audit §15 item 4: a calm "last verified" line for network-sourced
  // (off/usda) rows only, reusing foods.fetched_at. Never implies the food
  // is wrong -- it only states when it was last checked.
  const lastVerified = isNetworkSourced(food.source) && food.fetched_at
    ? formatLastVerified(food.fetched_at)
    : null;

  const sourceText = food.source ? sourceLine(food.source) : null;
  // F5 (N-032): the name line, then what the pack lists / says it may contain (each only when there is something to say).
  const allergenLines = (() => {
    const seen = new Set();
    const all = [...allergenHitDetails(food, allergenTags), ...recipeHits].filter((d) => {
      const k = `${d.tag}|${d.source}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return allergenWarningLines(all);
  })();
  const sourceLabel = sourceText ? sourceText.split('. ')[0] : null;
  // The sentence that explains the source sits under "More about this food"; the title carries the source's name only.
  const sourceGloss = sourceText && sourceText.includes('. ') ? sourceText.slice(sourceText.indexOf('. ') + 2) : null;
  // The figures for this amount, as the Nutrition card and the recipe sheet draw them: energy large, each macro in its own cell.
  const figureCells = [
    { label: 'Protein', value: `${macros.protein} g` },
    { label: 'Carbs', value: `${macros.carbs} g` },
    { label: 'Fat', value: `${macros.fat} g` },
    fibreShown ? { label: 'Fibre', value: `${macros.fibre} g` } : null,
  ].filter(Boolean);

  // (5) The actions, pinned under the scrolling body (large-text audit L-010): Cancel and Save stay on screen at any text size.
  const footerActions = (
    <>
          {/* (5) The actions. */}
          <View style={styles.actions} testID="food-sheet-actions">
            {/* Round 3 (N-002): Cancel and the save are the kit's equal pair: halves at normal text, stacked full width
                (save on top) at large text, so the two are one height at every size. */}
            <ButtonPair
              equal
              reverseWhenStacked
              style={styles.pair}
              primary={(
                <Button
                  title="Cancel"
                  onPress={handleClose}
                  variant="secondary"
                  fullWidth={false}
                  style={styles.cancel}
                />
              )}
              secondary={(
                /* D230 R5: the button names the meal it adds to, and follows the meal chips above. Grouping off, it is "Add". */
                <Button
                  title={saveTitle ?? (mode === 'edit' ? 'Save changes' : addTitle(mealName(mealSlot)))}
                  onPress={handleSave}
                  state={saved ? 'success' : submitting ? 'loading' : 'idle'}
                  onSettled={handleClose}
                  fullWidth={false}
                  style={styles.save}
                />
              )}
            />
          </View>

    </>
  );

  return (
    <>
    <BottomSheet visible={visible} onClose={handleClose} keyboardAvoiding scroll accessibilityLabel={food.name} footer={footerActions}>
          {/* (1) The title, a heading, with the brand and the source sentence
              beneath it. A6: the source sentence carries the gloss
              of every source at the point of use. */}
          <View style={styles.block} testID="food-sheet-title">
            <Type role="sheetTitle" accessibilityRole="header" numberOfLines={2}>{food.name}</Type>
            {food.brand ? <Type role="detail" tone="muted" numberOfLines={1} style={styles.brand}>{food.brand}</Type> : null}
            {sourceText ? (
              <Type role="detail" tone="muted" accessibilityLabel={`Source: ${sourceLabel}`}>{sourceLabel}</Type>
            ) : null}
            {allergenLines.length > 0 ? (
              // Usability round one (R1-3): one caution callout, not plain copy. The theme's own caution tokens (the warning tint as the fill, so the
              // box is yellow in light as well as dark, and the `warning` ink as its edge and glyph), the glyph top-aligned with the first line, every line in the one column (one left
              // edge), the first line in the stronger weight. The glyph stays, so the warning is never colour alone.
              <View
                style={[styles.allergenLine, { backgroundColor: t.colors.warningBg, borderColor: caution }]}
                testID="food-sheet-allergen"
              >
                <View style={styles.allergenIcon}>
                  <Icon name="warning-outline" role="inline" scale={textIconScale(fontScale)} color={caution} />
                </View>
                {/* Design audit r8 V-058: a warning is copy to be read, so it wears the reading `sub` role, not the small `detail` tier. */}
                <View style={styles.allergenText}>
                  {allergenLines.map((line, i) => <Type key={line} role={i === 0 ? 'labelStrong' : 'sub'}>{line}</Type>)}
                </View>
              </View>
            ) : null}
          </View>

          {/* (2) Amount. The common case, one named serving, needs zero
              keystrokes: step it, type it, or just add it. An entry with no
              food behind it (fixedMacros) has no amount to change. */}
          {fixedMacros ? (
            <Type role="detail" tone="muted" testID="food-sheet-fixed">
              This entry keeps the figures it was added with.
            </Type>
          ) : (
          <View style={styles.block} testID="food-sheet-amount">
            <SectionLabel>Amount</SectionLabel>
            {/* LOC-865 (F-272): the unit chips are offered for EVERY food (grams, plus the food's own
                named serving and custom portions when it has them), so the unit is always visible
                and a portion is one tap. Typing the amount is first-class: the typed field is the
                Stepper's centre, so a number is one tap and a few digits, with the buttons beside
                it for a nudge. */}
            <ChipRow
              accessibilityLabel="Amount unit"
              options={units.map(u => ({
                value: u.key,
                label: u.key === 'g' ? 'Grams' : capitalFirst(labelStatesAmount(u.label) ? u.label : `${u.label} (${Math.round(u.grams)}${NBSP}g)`),
                accessibilityLabel: u.key !== 'g' ? `Per ${portionNoun(u.label)}` : 'Grams',
              }))}
              value={unitKey}
              onChange={(key) => { haptics.selection(); selectUnit(key); }}
              columns={3}
            />
            {/* The typed field IS the Stepper's centre (the house Stepper's
                `centre` slot, D230 lane 2B note 1): one number, between the
                two buttons; a screen reader reaches the buttons and the
                field each as themselves. */}
            <View style={styles.amountRow}>
              <Stepper
                value={amountValue}
                onChange={onStepAmount}
                min={stepMin}
                max={stepMax}
                step={isServing ? 0.5 : 10}
                formatValue={formatAmount}
                label="Amount"
                decreaseLabel="Decrease amount"
                increaseLabel="Increase amount"
                style={styles.amountStepper}
                centre={(
                  <TextField
                    ref={amountRef}
                    onFocus={selectAmount}
                    size="sm"
                    containerStyle={styles.amountField}
                    fieldStyle={styles.amountFieldBox}
                    trailing={<Type role="detail" tone="muted" style={styles.unitInside}>{isServing ? (amountValue === 1 ? 'serving' : 'servings') : 'g'}</Type>}
                    inputStyle={styles.amountInput}
                    value={amount}
                    onChangeText={v => setAmount(v.replace(/[^0-9.,]/g, ''))}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    accessibilityLabel={unitKey.startsWith('portion:') ? `Amount in ${unit.label}` : (isServing ? 'Amount in servings' : 'Amount in grams')}
                  />
                )}
              />
            </View>
            {/* A recipe with no cooked weight (servings only, founder ruling
                2026-10-16) has no true gram figure to show: its serving
                weight is a share of the raw ingredients. */}
            {isServing && !servingsOnly ? (
              <Type role="detail" tone="muted">= {Math.round(quantityG)} g</Type>
            ) : null}
          </View>
          )}

          {/* (3) What this amount is, on one wrapping line. F-257 (LOC-1214):
              withheld with the "More" block when the Diary row it opens from
              withholds its figures; amount, meal, time, note and the actions stay. */}
          {figuresWithheld || hidden ? null : (
          <View
            testID="food-sheet-summary"
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={summarySpoken}
          >
            <Card>
              <View style={styles.energy}>
                <DisplayFigure role="bigCompact">{formatEnergy(macros.kcal, energyUnit)}</DisplayFigure>
                <Type role="label" tone="muted">{energyUnitLabel(energyUnit)}</Type>
              </View>
              <View style={styles.cells}>
                {figureCells.map((f) => (
                  <View key={f.label} style={styles.cell}>
                    <Type role="detail" tone="muted">{f.label}</Type>
                    <Type role="valueSmall">{f.value}</Type>
                  </View>
                ))}
              </View>
            </Card>
          </View>
          )}

          {/* D230 R8: the rest, on demand, closed on every open. It sits before
              the meal and the actions (the lead's ruling on lane 2B's note 4):
              content first, the action last, as every house sheet reads. */}
          {fixedMacros || figuresWithheld ? null : (
          <View testID="food-sheet-more">
            <CollapsibleSection
              title="More about this food"
              open={moreOpen}
              onToggle={() => { haptics.selection(); setMoreOpen((v) => !v); }}
            >
              {sourceGloss ? <Type role="detail" tone="muted">{sourceGloss}</Type> : null}
              {lastVerified ? (
                <Type role="detail" tone="muted">{lastVerified}</Type>
              ) : null}
              {/* Ultimate-Audit item 12, founder ruling 2026-10-19: only shown
                  for a curated food with a CoFID raw/cooked pair. Switching
                  converts the grams for the same amount of food; the macros
                  stay the same. */}
              {showWeightChoice ? (
                <View style={styles.block}>
                  <SectionLabel>Weighed</SectionLabel>
                  <ChipRow
                    accessibilityLabel="Weighed"
                    options={[
                      { value: 'raw', label: 'Raw', accessibilityLabel: 'Weighed raw' },
                      { value: 'cooked', label: 'Cooked', accessibilityLabel: 'Weighed cooked' },
                    ]}
                    value={weightState}
                    onChange={switchWeightState}
                  />
                </View>
              ) : null}
              {/* Item 27: a curated food named cooked or dry with no pair has
                  no Raw/Cooked choice, so say the grams are as listed. */}
              {!showWeightChoice && curatedKey && weighAsListed(curatedKey, food.name) ? (
                <Type role="detail" tone="muted">Weigh as listed</Type>
              ) : null}
              {/* Sugars are part of the carbs, so "Hide numbers" hides them too. */}
              {sugarG != null && !hidden ? (
                <Type
                  role="detail"
                  accessibilityLabel={`${sugarG} ${gramsWord(sugarG)} of sugars`}
                >
                  <Type role="detail" tone="muted">Sugars </Type>{`${sugarG} g`}
                </Type>
              ) : null}
              {saltG != null ? (
                <Type
                  role="detail"
                  accessibilityLabel={`${saltG} ${gramsWord(saltG)} of salt, ${sodiumMg} milligrams sodium`}
                >
                  <Type role="detail" tone="muted">Salt </Type>{`${saltG} g`}
                </Type>
              ) : null}
              {/* Ultimate-Audit item 16 (MN-1), D22 16b primary surface. */}
              <MicronutrientDetail food={food} quantityG={basisG} />
            </CollapsibleSection>
          </View>
          )}

          {/* (4) Where it goes: the day when it is not today, the meal, and
              in edit mode the time it was eaten. Not shown when the sheet
              only sets an amount for a caller that writes later (saveTitle):
              the choice would be ignored, so it is not offered. */}
          {saveTitle ? null : (
          <View style={styles.block} testID="food-sheet-meal">
            {dateLine ? <Type role="sub" tone="muted">{dateLine}</Type> : null}
            {/* No meal is asked for while the diary is one list: the entry keeps the one it opened with. */}
            {grouped ? (
              <>
                <SectionLabel>Meal</SectionLabel>
                <ChipRow
                  accessibilityLabel="Meal"
                  options={mealChoices.map(s => ({ value: s.key, label: s.label, accessibilityLabel: `Meal: ${s.label}` }))}
                  value={mealSlot}
                  onChange={(key) => { haptics.selection(); setMealSlot(key); }}
                  // Design audit r8 V-058: four meals are an even 2 x 2, never 3 + 1; five or more take three to a line.
                  columns={mealChoices.length === 4 ? 2 : mealChoices.length > 3 ? 3 : undefined}
                />
              </>
            ) : null}
            {/* D230 R20: the note. One line, optional, saved as NULL when blank.
                Its label is the house SectionLabel, as Meal and Eaten at are
                (food Diary audit 2026-10-16, item 13). */}
            <SectionLabel style={styles.subLabel}>Note</SectionLabel>
            <TextField
              size="sm"
              well
              value={note}
              onChangeText={setNote}
              maxLength={FOOD_NOTE_MAX_LENGTH}
              placeholder="Add a note"
              accessibilityLabel="Note, optional"
              returnKeyType="done"
            />
            {/* Ultimate-Audit item 15 (D22 15b): the calm, optional "eaten at
                time. Edit mode only. A bulk-confirmed entry opens here with no
                time set (D22 15b's honest untimed state); setting one here is
                the one place a user can give it a real, editable time. */}
            {mode === 'edit' ? (
              <>
                <SectionLabel style={styles.subLabel}>Eaten at</SectionLabel>
                <View style={styles.eatenRow}>
                  <Chip
                    style={styles.eatenButton}
                    label={eatenAt
                      ? new Date(eatenAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
                      : 'No time set'}
                    onPress={() => { haptics.selection(); setShowTimePicker(true); }}
                    accessibilityLabel={eatenAt
                      ? `Change the time you ate this, currently ${new Date(eatenAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
                      : 'Set the time you ate this'}
                  />
                  {eatenAt != null ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth={false}
                      title="Clear"
                      style={styles.eatenButton}
                      onPress={() => { haptics.selection(); setEatenAt(null); }}
                      accessibilityLabel="Clear the eaten time"
                    />
                  ) : null}
                </View>
              </>
            ) : null}
          </View>
          )}

          {/* Select and Delete end the scrolled content, not the pinned footer (founder ruling 26 Dec 2026, diary rebuild):
              pinned, they stood over "Eaten at". */}
          {/* Phase 10 finding #2 (discoverability audit 2026-08-10): the
              only other way into multi-select is an undisclosed long
              press on the diary row. This gives a visible route from the
              sheet a normal tap already opens, entering the SAME
              selection mode with this entry pre-selected (DiaryScreen
              wires onSelectEntries to enterSelection(editSheet.entry) --
              no new state, no second selection mechanism). */}
          {/* Operability review (fault 3): the select and bin icons had no words. Each is now the kit's compact
              outlined button with its word; Delete keeps the error ink so the destructive one still reads as such. */}
          {(mode === 'edit' && onSelectEntries) || (mode === 'edit' && onDelete) ? (
            <View testID="food-sheet-tools">
              {/* The sheet's other actions are ruled rows, as every sheet of options in the app lists them. */}
              <NavGroup>
                {mode === 'edit' && onSelectEntries ? (
                  <NavRow
                    first
                    inPanel
                    chevron={false}
                    label="Select"
                    // Today's entries are already on today, so copying is offered only for another day.
                    // Moving to a meal is offered only while the diary has meals.
                    sub={grouped ? (dateLine
                      ? 'Choose this and other foods to move to a meal, copy to today or save as a meal'
                      : 'Choose this and other foods to move to a meal or save as a meal') : (dateLine
                      ? 'Choose this and other foods to copy to today or save as a meal'
                      : 'Choose this and other foods to save as a meal')}
                    onPress={() => { onSelectEntries(); }}
                    accessibilityLabel="Select foods"
                  />
                ) : null}
                {mode === 'edit' && onDelete ? (
                  <NavRow
                    first={!onSelectEntries}
                    inPanel
                    chevron={false}
                    destructive
                    label="Delete"
                    sub="Remove this food from the day"
                    onPress={handleDelete}
                    accessibilityLabel="Delete food"
                  />
                ) : null}
              </NavGroup>
            </View>
          ) : null}

    </BottomSheet>
    {mode === 'edit' ? (
      <EatenTimePicker
        visible={showTimePicker}
        value={eatenAt ? new Date(eatenAt) : new Date()}
        onChange={onPickEatenTime}
        onClose={() => setShowTimePicker(false)}
      />
    ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // Each block keeps its own parts close; the sheet's own gap separates blocks.
  block: { gap: spacing.sm },
  // A further labelled part inside one block sits off the control above it (spacing pass, lead ruling 2026-12-23).
  subLabel: { marginTop: spacing.sm },
  brand: { flexShrink: 1 },
  allergenLine: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.xs, padding: spacing.md, borderWidth: 1, borderRadius: radius.md },
  allergenIcon: { paddingTop: spacing.xxs },
  allergenText: { flex: 1, flexShrink: 1, gap: spacing.xxs },
  // Unit selector (household serving vs grams) and the weigh-basis row that shares its shape.
  unitRow: { flexDirection: 'row', gap: spacing.xs },
  // D230 R20: with custom portions the chips can outnumber the row at a large
  // text size, so the amount row wraps rather than clipping a chip.
  unitRowWrap: { flexWrap: 'wrap' },
  choiceWrap: { flexBasis: '30%', flexGrow: 1 },
  choice: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center', justifyContent: 'center', minHeight: touchTarget.minimum,
  },
  // The time and "Clear" are one height: both stretch to the row and neither is under the touch height.
  eatenRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.xs, flexWrap: 'wrap' },
  // sweep-allow local-button-style: layout only (equal height in this row), the look is the kit Chip and Button
  eatenButton: { alignSelf: 'stretch', minHeight: touchTarget.minimum },
  unitInside: { paddingRight: spacing.md },
  // The house Stepper with the typed field beside it. At the largest text
  // sizes the field wraps under the Stepper rather than squeezing it.
  amountRow: { alignItems: 'stretch' },
  // The Stepper spans the row; its centre slot holds the field.
  amountStepper: { alignSelf: 'stretch' },
  amountField: { flexGrow: 1 },
  // The amount is a boxed field with its unit inside, between the buttons, as the weigh-in sheet draws its number.
  amountFieldBox: { borderRadius: radius.md, minHeight: spacing.xxxl },
  amountInput: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, ...type.bodyStrong, fontVariant: ['tabular-nums'] },
  // Food Diary audit 2026-10-16, item 7: the meal chips wrap, so six meals,
  // a 24-character meal name or the largest text size never clip a chip.
  mealRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  mealChoice: {
    flexGrow: 1, flexShrink: 1, maxWidth: '100%',
    alignSelf: 'stretch',
    alignItems: 'center', justifyContent: 'center', minHeight: touchTarget.minimum,
  },
  actions: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm,
  },
  // Select and Delete sit on their own line at the foot of the content.
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  // The figures card, as the recipe sheet lays it out.
  // The figures card, laid out as the recipe sheet's.
  energy: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.xs },
  cells: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  cell: { flex: 1, minWidth: 0 },
  // Design pass round 3 (2026-12-19): Cancel and the save share the row in equal halves, as every paired action does.
  cancel: { minHeight: touchTarget.minimum },
  pair: { flexBasis: '100%' },
  // The primary variant as the house draws it; this only fills its half.
  save: { minHeight: touchTarget.minimum },
});
