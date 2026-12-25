/**
 * MealPlanScreen, the generated meal plan (deep-audit Theme G, surface
 * G-b). One plan object, progressive disclosure:
 *
 *  - The first read is the day itself: plates, calories, and simple actions.
 *  - The detail read is the food list, macros, day total, settings, and honest
 *    note when a constrained day cannot be hit exactly.
 *
 * The screen NEVER computes nutrition: it renders what the engine
 * assembled and persists edits through the service. Open to everyone
 * (no tier gate since D137). British English, no em dashes.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ScrollView, StyleSheet, useWindowDimensions, Share } from 'react-native';
import T from '../components/Type';
import { SafeAreaView } from 'react-native-safe-area-context';
// The list inside the sheet is gesture-handler's: react-native's own lost every
// drag to the sheet's pan gesture and could not be scrolled (2026-12-24).
import { ScrollView as SheetScrollView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BackHeader from '../components/BackHeader';
import BottomSheet from '../components/BottomSheet';
import Button, { PrimaryButton, SecondaryButton, TextAction } from '../components/Button';
import Card from '../components/Card';
import CoachingSetupCard from '../components/CoachingSetupCard';
import useCoachingSetUp, { openCoachingSetup } from '../hooks/useCoachingSetUp';
import Chip from '../components/Chip';
import SegmentedControl from '../components/SegmentedControl';
import SectionHeader from '../components/SectionHeader';
import InfoTooltip from '../components/InfoTooltip';
import { NavRow, NavGroup } from '../components/NavRow';
import DietaryPreferencesEditor from '../components/food/DietaryPreferencesEditor';
import EmptyState from '../components/EmptyState';
import Icon from '../components/Icon';
import Page, { Divider, usePageSide } from '../components/Page';
import Press from '../components/Press';
import { AttentionLine, SkeletonPage } from '../components/States';
import { useToast } from '../components/Toast';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { appAlert } from '../components/AppAlert';
import * as haptics from '../lib/haptics';
import useAppStore from '../store/useAppStore';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { mealSlotLabel } from '../lib/food/mealSlots';
import { todayLocalKey, parseLocalDay, localDayKey } from '../lib/dayKey';
import { shiftDate } from '../lib/food/diaryDates';
// Campaign 17B job 4: stated vs observed, from CONFIRMED intake only.
import { mealCountObservation } from '../lib/food/habits';
// Campaign 17B job 5: why these meals, from the codes stamped at generation.
import { explainMeal, explainDay, explainFood, explainAbsence, MEAL_REASON } from '../lib/food/mealRationale';
import { countOilyMeals, oilyFishCapFromProfile, OILY_FISH_NO_LIMIT } from '../lib/food/oilyFish';
import { getNutritionTargets } from '../lib/database';

import {
  loadActiveMealPlan,
  generateAndSaveDayPlan,
  generateAndSaveMealPlan,
  setMealPinOnActivePlan,
  regenerateActiveMealPlan,
  planConflictsWithExclusions,
  applyPlanDayMerging,
  applyPlanWeekToDiary,
  planDayMergePlan,
  readDiaryMealsPerDay,
  describeDayMerge,
  describeWeekMerge,
  repeatPlanDayOnActivePlan,
  swapMealInPlan,
  swapFoodInMeal,
  findRoleAlternatives,
  excludedRoleAlternatives,
} from '../lib/food/mealPlanService';
import {
  updateMealPlan, getFoodEntriesForDay, recordFoodSwap,
  getFoodEntriesForRange, getRollupsForRange,
  listRecipes,
} from '../lib/food/db';
import { readDayBankContext } from '../lib/food/remainingToday';
import { planDayForDate, editPlanDayForDate, bankedDayLine, slotTotalsForDate } from '../lib/food/planDayBank';
import { bankPurpose } from '../lib/food/calorieBank';
// Campaign 17A job 3: what a food swap MEANS, in the user's own words.
import { FOOD_SWAP_SCOPE, isFoodSwapScope } from '../lib/food/foodSwapScope';
import { hasCookToggle, nativeState, convertCookGrams, uncookedWord, weighAsListed } from '../lib/food/cookYield';
import { kitchenRound } from '../lib/food/gramSolve';
import { buildGroceryList, formatGroceryListForShare, GROCERY_REPEAT_DAYS } from '../lib/food/groceryList';
import { getMealAdditions, filterAdditionsForProfile, ADDITIONS_INTRO } from '../lib/food/mealAdditions';
import MethodSteps from '../components/food/MethodSteps';
import { CURATED_MEALS } from '../lib/food/curatedMeals';
import { getMealMethod } from '../lib/food/mealMethods';
import { splitRecipeNotes } from '../lib/food/recipeMethod';
import { normalisePreferences, foodAllowed } from '../lib/food/planPreferences';
import useReturnToTab from '../hooks/useReturnToTab';
import { formatNumber, formatEnergy, energyUnitLabel } from '../lib/format';
import { logError } from '../lib/errorLog';
import useSafetyState from '../hooks/useSafetyState';
import { withholdsFiguresWiderChain } from '../lib/safetyState';
import FeatureSeen from '../components/FeatureSeen';
import { trackNow } from '../lib/telemetry/growth';
import { plural } from '../lib/displayFormat';
import useHideNumbers from '../hooks/useHideNumbers';
import { shown } from '../lib/hideNumbers';


// How far back the meal-count observation looks. Four weeks is long enough to
// see a real pattern and short enough that a habit the user has since changed
// stops counting. A product heuristic, written down as one.
const MEAL_HABIT_WINDOW_DAYS = 28;
// The week is scheduled onto real dates when added to the diary (day i ->
// today + i, see applyPlanWeekToDiary), so the picker labels each day with its
// actual weekday rather than an abstract "1..7" (founder 2026-06-16).
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
function normaliseDayKey(value) {
  const text = typeof value === 'string' ? value.slice(0, 10) : '';
  const parsed = parseLocalDay(text);
  return Number.isNaN(parsed.getTime()) ? todayLocalKey() : text;
}

function dateLabelForKey(dayKey) {
  const d = parseLocalDay(dayKey);
  if (Number.isNaN(d.getTime())) return 'today';
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

function next7DayLabels(startKey) {
  const start = parseLocalDay(startKey);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getTime());
    d.setDate(d.getDate() + i);
    const day = WEEKDAY_SHORT[d.getDay()];
    const date = `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
    return {
      tab: `${day} ${d.getDate()}`,
      date,
      accessibility: `${day} ${date}`,
    };
  });
}

function planSlotLabel(slotKey) {
  if (slotKey === 'pre_workout') return 'Pre-workout';
  if (slotKey === 'post_workout') return 'Post-workout';
  return mealSlotLabel(slotKey);
}

// Re-total a day from its slots (same rounding as the assembler).
function sumDayTotals(slots) {
  return slots.reduce((a, s) => ({
    kcal: a.kcal + (s.totals?.kcal || 0),
    protein: Math.round((a.protein + (s.totals?.protein || 0)) * 10) / 10,
    carbs: Math.round((a.carbs + (s.totals?.carbs || 0)) * 10) / 10,
    fat: Math.round((a.fat + (s.totals?.fat || 0)) * 10) / 10,
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

// Same wording as the diet radio group on SettingsDietaryScreen (kept as a
// small local copy rather than an import so this screen never reaches into
// another screen's module; both read the one label a user actually chose).
const DIET_LABELS = {
  omnivore: 'Omnivore',
  pescatarian: 'Pescatarian',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
};

// Live summary for the "Dietary needs" row (founder ask 2026-07-09): the diet
// choice plus a single combined count of allergen excludes and individually
// flagged foods, e.g. "Vegetarian · 2 foods excluded". Omnivore (the
// unrestricted default) and zero exclusions read as "Not set" rather than
// naming the default, so the row only speaks up when there is something to
// report. Reads the SAME synced profile fields SettingsDietaryScreen writes
// (dietPreference, mealPlanExcludeTags, mealPlanExcludeFoods) so there is one
// source of truth: a choice made from either screen shows correctly on both.
function dietaryNeedsSummary(userProfile) {
  const diet = userProfile?.dietPreference;
  const dietLabel = diet && diet !== 'omnivore' ? DIET_LABELS[diet] : null;
  const tags = Array.isArray(userProfile?.mealPlanExcludeTags) ? userProfile.mealPlanExcludeTags : [];
  const foods = Array.isArray(userProfile?.mealPlanExcludeFoods) ? userProfile.mealPlanExcludeFoods : [];
  const excludedCount = tags.length + foods.length;
  const parts = [];
  if (dietLabel) parts.push(dietLabel);
  if (excludedCount > 0) parts.push(`${excludedCount} food${excludedCount === 1 ? '' : 's'} excluded`);
  return parts.length ? parts.join(' · ') : 'Not set';
}

// Campaign item 4 (dietary-needs discoverability,
// docs/ux-world-class-audit-2026-07-09/CAMPAIGN-2026-07-10-APPROVED-SLATE.md):
// the "Dietary needs" row above only shows once the preferences accordion is
// opened, and that accordion defaults CLOSED once a plan exists (prefsOpen
// starts false below), so the row can go unseen for an entire session. This
// reads the exact SAME synced profile fields as dietaryNeedsSummary above
// (dietPreference, mealPlanExcludeTags, mealPlanExcludeFoods; one source of
// truth, no second store) for a small chip on the primary surface, outside
// the accordion. Wording is shorter than the settings-row summary ("2
// excluded" not "2 foods excluded") because a chip has less room than a
// full row; when nothing is set it reads as a calm, unstated entry point
// ("Dietary needs") rather than staying invisible, since discoverability is
// the entire point of this chip.
function dietaryChipInfo(userProfile) {
  const diet = userProfile?.dietPreference;
  const dietLabel = diet && diet !== 'omnivore' ? DIET_LABELS[diet] : null;
  const tags = Array.isArray(userProfile?.mealPlanExcludeTags) ? userProfile.mealPlanExcludeTags : [];
  const foods = Array.isArray(userProfile?.mealPlanExcludeFoods) ? userProfile.mealPlanExcludeFoods : [];
  const excludedCount = tags.length + foods.length;
  const parts = [];
  if (dietLabel) parts.push(dietLabel);
  if (excludedCount > 0) parts.push(`${excludedCount} excluded`);
  return { active: parts.length > 0, label: parts.length ? parts.join(' · ') : 'Dietary needs' };
}

// Same '@volyume_seen_*' once-ever convention as DIARY_MARKEATEN_HINT_KEY /
// UNILATERAL_WALKTHROUGH_SEEN_KEY: shown once, the first time the meal
// builder's primary surface renders the new chip, then never again once
// dismissed or once the chip is tapped (discovery proven either way).
// Round 7 (2026-12-20, V7-005): the one-time pointer, one line, printed as the Dietary needs row's sub text until the row is first opened.
const DIETARY_CHIP_HINT_SUB = 'Diet, allergens and foods to skip';
const DIETARY_CHIP_HINT_KEY = '@volyume_seen_mealplan_dietary_chip';

// One labelled segmented row of preference options (a small radio group).
// One labelled choice row of preference options (a small radio group): the
// shared Chip with its one selected grammar (ink label, tick, ink edge), so a
// chosen option is never carried by colour alone.
function PrefRow({
  label, help, options, value, onSelect, busy, a11yLabel,
}) {
  return (
    <View style={styles.prefRow}>
      <T role="label">{label}</T>
      <View style={styles.prefOpts} accessibilityRole="radiogroup">
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <Chip
              key={String(opt.value)}
              label={opt.label}
              selected={selected}
              onPress={() => !selected && onSelect(opt.value)}
              disabled={busy}
              accessibilityRole="radio"
              accessibilityLabel={`${a11yLabel || label}: ${opt.label}`}
            />
          );
        })}
      </View>
      {help ? <T role="detail" tone="muted">{help}</T> : null}
    </View>
  );
}

function MealPreferencesControls({
  prefs, busy, onSetPref, dietSummary, onOpenDietary,
  mealCountAsk, onAcceptMealCount, onDismissMealCount,
}) {
  return (
    <>
      {/* Dietary needs: opens the inline dietarySheet, which renders the
          SAME DietaryPreferencesEditor component SettingsDietaryScreen does
          (founder ask 2026-07-10, no second store), so a choice made here IS
          the user's default and shows ticked in Settings automatically.
          Sits first because diet and exclusions decide which meals are even
          eligible before any of the dials below. */}
      {/* A NavRow in the panel: SettingRow brings its own side padding, a second inset inside this card
          (spacing pass, lead ruling 2026-12-23). */}
      <NavRow
        inPanel
        label="Dietary needs"
        sub={dietSummary}
        onPress={onOpenDietary}
        accessibilityLabel="Dietary needs"
      />
      {/* Campaign 17B job 4: STATED vs OBSERVED. The user chose a number; we
          have watched what they actually log on COMPLETE days. When those
          disagree and the evidence is established, we ASK. We never silently
          change the number they chose. */}
      {mealCountAsk ? (
        <View style={styles.habit}>
          <T role="label">{mealCountAsk.question}</T>
          <T role="detail" tone="muted">{mealCountAsk.detail}</T>
          <View style={styles.habitActions}>
            <Button
              title={`Use ${mealCountAsk.observedCount} meals`}
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={() => onAcceptMealCount(mealCountAsk.observedCount)}
              disabled={busy}
              accessibilityLabel={`Build future meal plans with ${mealCountAsk.observedCount} meals a day`}
            />
            {/* Founder order 2026-09-26 (D206): "ghost" is not a Button
                variant, so this decline rendered as a second primary beside
                the action it declines. It is the quieter sibling. */}
            <Button
              title="No, keep mine"
              variant="tertiary"
              size="sm"
              fullWidth={false}
              onPress={() => onDismissMealCount(mealCountAsk.observedCount)}
              disabled={busy}
              accessibilityLabel="Keep the number of meals you chose"
            />
          </View>
        </View>
      ) : null}
      {/* Campaign 24 Wave B finding (docs/whole-app-coherence-campaign-24-
          2026-08-17/WAVE-B-FINDINGS.md, MealPlanScreen.js section): this row
          used to share the bare "Meals per day" label with Nutrition
          Targets' "Diary meals per day" row while writing a different key
          with a different effect (mealPlanMealsPerDay only sizes this
          auto-generated meal plan; it never touches the diary's meal-slot
          count). Campaign 3 disambiguated the Nutrition Targets side
          (NutritionTargetsScreen.js:1267-1268) but left this side
          unqualified. Label and help now name the plan this sizes and point
          to where the diary's own meal count lives, closing the gap from
          this screen too. */}
      <PrefRow
        label="Meal plan meals per day"
        help="Choose how many meals Volyume should build before snacks or pre-workout extras. This is separate from your diary's meal count, which you set in Nutrition Targets."
        options={[3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
        value={prefs.mealsPerDay}
        onSelect={(v) => onSetPref({ mealPlanMealsPerDay: v })}
        busy={busy}
      />
      <PrefRow
        label="Variety"
        help="Repeat is easiest to prep. Mixed keeps some meals familiar. Varied changes more across the week."
        options={[
          { value: 0, label: 'Repeat' },
          { value: 0.5, label: 'Mixed' },
          { value: 1, label: 'Varied' },
        ]}
        value={prefs.variety}
        onSelect={(v) => onSetPref({ mealPlanVariety: v })}
        busy={busy}
      />
      {/* Item 25: how many oily fish meals a plan may hold in a week. Counted
          in meals; kept on this phone with the other meal plan choices. */}
      <PrefRow
        label={`Oily fish meals a week: ${prefs.oilyFish === Infinity ? 'no limit' : `up to ${prefs.oilyFish}`}`}
        a11yLabel="Oily fish meals a week"
        options={[...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) })), { value: Infinity, label: 'No limit' }]}
        value={prefs.oilyFish}
        onSelect={(v) => onSetPref({ mealPlanOilyFish: v === Infinity ? OILY_FISH_NO_LIMIT : v })}
        busy={busy}
      />
    </>
  );
}

// Founder ruling 2026-10-19 (cookYield.js): a plan item with a CoFID
// raw/cooked pair can be shown in either weight. Stored grams are on the
// food's own basis; another state shows the same amount of food converted
// and kitchen-rounded, named for the state it is in.
const COOK_STATE_SUFFIX = /\s*\((cooked|boiled|baked|dry)\)\s*$/i;
function planItemWeight(it, foodKey) {
  const native = foodKey && hasCookToggle(foodKey) ? nativeState(foodKey) : null;
  const state = native ? (it.weightState === 'raw' || it.weightState === 'cooked' ? it.weightState : native) : null;
  if (!native || state === native) return { native, state, grams: it.quantityG, name: it.name };
  const g = convertCookGrams(foodKey, Number(it.quantityG) || 0, native, state);
  const word = state === 'raw' ? uncookedWord(foodKey) : 'cooked';
  return {
    native, state,
    grams: g == null ? it.quantityG : Math.max(1, kitchenRound(g)),
    name: `${String(it.name || '').replace(COOK_STATE_SUFFIX, '')}, ${word}`,
  };
}

// The method for the meal in a plan slot: a library meal's, or the person's own
// recipe's steps (a plan holds those as `recipe:<id>`). A food swap keeps the
// meal id, so the library steps still name the original foods: they are shown
// with a line saying so, and not at all when a food swapped out is one the
// person's preferences no longer allow.
function slotMethod(slot, recipeSteps, prefs) {
  const id = String(slot?.mealId ?? '');
  if (id.startsWith('recipe:')) {
    const steps = recipeSteps.get(id);
    return steps?.length ? { steps } : null;
  }
  const meal = id ? CURATED_MEALS.find((m) => m.id === id) : null;
  const method = meal ? getMealMethod(meal.id) : null;
  if (!method) return null;
  const refs = new Set((slot.items || []).map((it) => it.foodRef));
  const dropped = meal.components.filter((c) => !refs.has(`curated:${c.food}`));
  if (!dropped.length) return method;
  const allowed = normalisePreferences(prefs);
  if (!dropped.every((c) => foodAllowed(c.food, allowed))) return null;
  return { ...method, note: 'A food here was swapped. These steps are for the original meal.' };
}

export default function MealPlanScreen({ navigation, route }) {
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): the meal builder stays closed until coaching is set up. Hooks all
  // run; the card is returned after the last one (reads only, nothing written).
  const coachingSetUp = useCoachingSetUp();
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const addMealPlanExcludedFood = useAppStore((s) => s.addMealPlanExcludedFood);
  const setMealPlanPrefs = useAppStore((s) => s.setMealPlanPrefs);
  const toast = useToast();
  // F2-7 (usability round one): the pinned footer names the day total only when the figures are shown. The same
  // wider chain the Diary uses (calm, a positive SCOFF score, an open flag, a failed or unknown read) withholds it.
  const figuresWithheld = withholdsFiguresWiderChain(useSafetyState());
  const hideNumbers = useHideNumbers(); // drawing only, never beside figuresWithheld in what the bank reads
  const pageSide = usePageSide();
  // Live theme (src/hooks/useTheme.js): the safe-area background and the icon tints.
  const t = useTheme();
  // D2 #15: cap the swap / grocery lists so a long list does not clip on small
  // screens, recomputed on layout change (rotation / split-screen) rather than
  // frozen at module load.
  const { height: windowHeight } = useWindowDimensions();
  const swapListMaxHeight = Math.min(360, Math.round(windowHeight * 0.6));

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [record, setRecord] = useState(null); // { id, plan }
  // The schedule is an abstract Day 1..7 (not calendar-anchored), so start
  // on Day 1 rather than implying "today" maps to a slot it doesn't own.
  const [dayIndex, setDayIndex] = useState(0);
  // slotKey -> bool. Default OPEN: the ingredient breakdown (per-food swap +
  // macros) is the plan's most useful surface, so every meal shows it unless the
  // user collapses it. Absent key === open; only an explicit false collapses.
  const [expanded, setExpanded] = useState({});
  // Which meals have their method open. Closed unless tapped, and not kept.
  const [methodOpen, setMethodOpen] = useState({});
  const [prefsOpen, setPrefsOpen] = useState(false);
  // The meal-swap sheet: a generous, style-diverse list of alternatives for
  // one slot (rethink §3.3). { slotKey, replacement, alternatives } when open.
  const [swapSheet, setSwapSheet] = useState(null);
  // Food-level swap sheet (L05-MP1, 2026-07-09 design audit): gives the
  // single-food swap the same chooser pattern as the meal-level swap above,
  // instead of silently applying the engine's single best match.
  // { slotKey, foodKeyOut, options: [{ foodIn, name, totals }] } when open.
  const [foodSwapSheet, setFoodSwapSheet] = useState(null);
  const [grocerySheet, setGrocerySheet] = useState(null); // built grocery list or null
  // Founder ruling 2026-10-19: the list opens at shop weight (raw or dry) for
  // one day; meal prep weight and 3, 5 or 7 days are one tap each.
  const [groceryBasis, setGroceryBasis] = useState('shop');
  const [groceryRepeat, setGroceryRepeat] = useState(1);
  const [repeatSheet, setRepeatSheet] = useState(false); // "repeat this day" target picker
  // Inline dietary preferences + allergies (founder ask 2026-07-10): the
  // selection UI itself now opens INLINE in this sheet rather than linking
  // out to Settings and stranding the user there with no way back. Same
  // DietaryPreferencesEditor component SettingsDietaryScreen renders, same
  // store fields, one source of truth.
  const [dietarySheetOpen, setDietarySheetOpen] = useState(false);
  // Campaign item 4: one-time pointer hint for the new dietary chip, same
  // once-ever '@volyume_seen_*' convention as DIARY_MARKEATEN_HINT_KEY /
  // UNILATERAL_WALKTHROUGH_SEEN_KEY (read on mount, set true on dismiss or
  // on first use of the thing it points at).
  const [showDietaryChipHint, setShowDietaryChipHint] = useState(false);
  const planStartDate = useMemo(() => normaliseDayKey(route?.params?.entryDate), [route?.params?.entryDate]);
  const planStartLabel = useMemo(() => dateLabelForKey(planStartDate), [planStartDate]);

  // `quiet` is the reload on returning to the screen: no placeholder, and a
  // failed read leaves the plan already on screen.
  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!user?.id) return;
    if (!quiet) { setLoading(true); setLoadError(false); }
    try {
      const next = await loadActiveMealPlan(user.id);
      setRecord(next);
      setLoadError(false);
    } catch (e) {
      logError('MealPlanScreen.load', e, { userId: user.id });
      if (!quiet) setLoadError(true);
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);
  // The plan can be rewritten elsewhere (a Coach change, a target review) while
  // this screen stays mounted, and an edit made here saves the whole plan back:
  // reload it on focus so a swap never puts the old figures over the new ones.
  useEffect(() => navigation.addListener?.('focus', () => { load({ quiet: true }); }), [navigation, load]);

  // Coach opens this across tabs and passes `returnToTab`, so Back goes to Coach.
  useReturnToTab(navigation, route);

  // The person's own recipes' steps, for the slots that hold one.
  const [recipeSteps, setRecipeSteps] = useState(() => new Map());
  useEffect(() => {
    if (!user?.id) return undefined;
    let active = true;
    (async () => {
      try {
        const rows = await listRecipes(user.id);
        if (active) setRecipeSteps(new Map((rows ?? []).map((r) => [`recipe:${r.id}`, splitRecipeNotes(r.notes).steps])));
      } catch (e) {
        logError('MealPlanScreen.recipeSteps', e);
      }
    })();
    return () => { active = false; };
  }, [user?.id, record]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DIETARY_CHIP_HINT_KEY).then((v) => {
      if (active && v !== 'true') setShowDietaryChipHint(true);
    }).catch((e) => {
      // A failed read only means the hint is not shown; the cause is kept.
      logError('MealPlanScreen.readChipHint', e);
    });
    return () => { active = false; };
  }, []);
  const dismissDietaryChipHint = useCallback(() => {
    setShowDietaryChipHint(false);
    AsyncStorage.setItem(DIETARY_CHIP_HINT_KEY, 'true').catch((e) => {
      logError('MealPlanScreen.saveChipHint', e);
    });
  }, []);

  // "Plan a bigger day" (the calorie bank): the one thing that may move a single day. The same reader the food
  // search uses decides it, so under every safety carve-out each date's delta is 0. Read for drawing here, and
  // read again at the moment of a diary write. A failed read is no bank.
  const readBank = useCallback(async () => {
    if (!user?.id) return null;
    try {
      return await readDayBankContext({
        userId: user.id,
        sex: userProfile?.sex ?? null,
        calorieBank: userProfile?.calorieBank ?? null,
        scoffScore: userProfile?.scoffScore,
        coachingSetUp,
      });
    } catch (e) {
      logError('MealPlanScreen.readBank', e);
      return null;
    }
  }, [user?.id, userProfile?.sex, userProfile?.calorieBank, userProfile?.scoffScore, coachingSetUp]);
  const [bankContext, setBankContext] = useState(null);
  useEffect(() => {
    let active = true;
    const refresh = () => { readBank().then((next) => { if (active) setBankContext(next); }); };
    refresh();
    // The target can change on another screen while this one stays mounted.
    const unsubscribe = navigation.addListener?.('focus', refresh);
    return () => { active = false; unsubscribe?.(); };
  }, [readBank, navigation, record, figuresWithheld]);

  const plan = record?.plan || null;
  // The date plan day i is added to: a day plan to the start date, a week plan to start + i.
  const bankedDeltaForIndex = useCallback(
    (i) => (bankContext && !figuresWithheld ? bankContext.deltaFor(shiftDate(planStartDate, i)) : 0),
    [bankContext, planStartDate, figuresWithheld],
  );
  const planDayCount = plan?.days?.length ?? 0;
  const planKind = plan?.kind ?? null;
  const day = plan?.days?.[dayIndex] || null;
  // DRAWING ONLY: the day in view at the size it will be added. Every edit and write keeps using `day`, the
  // stored, un-banked plan, which never receives banked grams.
  const bankedDelta = day ? bankedDeltaForIndex(dayIndex) : 0;
  const banked = useMemo(
    () => (bankedDelta ? editPlanDayForDate(day, { deltaKcal: bankedDelta, floorKcal: bankContext.floorKcal }) : { day, change: null }),
    [day, bankedDelta, bankContext],
  );
  const shownDay = banked.day;
  // Said only as far as it is true: sized for the day, sized part of the way, or left as planned.
  const bankedLine = bankedDayLine({ bankedDelta, change: banked.change, purpose: bankPurpose(userProfile?.calorieBank) });
  // A swap sheet lists each choice at the size the plate will then draw it.
  const shownSwapTotals = useCallback(
    (slotKey, replacement) => slotTotalsForDate(day, slotKey, replacement, { deltaKcal: bankedDelta, floorKcal: bankContext?.floorKcal }),
    [day, bankedDelta, bankContext],
  );
  // Real weekday labels for the week picker (day i is scheduled to today + i).
  const dayLabels = useMemo(() => next7DayLabels(planStartDate), [planStartDate]);

  useEffect(() => {
    if (!planDayCount) {
      if (dayIndex !== 0) setDayIndex(0);
      return;
    }
    if (planKind === 'day' || planDayCount === 1) {
      if (dayIndex !== 0) setDayIndex(0);
      return;
    }
    if (dayIndex > planDayCount - 1) setDayIndex(planDayCount - 1);
  }, [dayIndex, planDayCount, planKind]);

  // One generator, two modes (Feature A day / Feature B week). Each replaces
  // the active plan with the chosen kind; the user can switch any time.
  const runGenerate = useCallback(async (genFn, okMsg) => {
    if (!user?.id || busy) return;
    setBusy(true);
    try {
      const res = await genFn(user.id, userProfile);
      if (res?.error === 'no_target') {
        // Don't dead-end: explain why, then take them straight to the screen
        // that fixes it rather than leaving them to find it.
        toast.show('Set your nutrition targets first, then your plan builds from them.', { variant: 'info' });
        // F4 (audit NAV-2): NutritionTargets lives in ProfileStack; a bare
        // navigate from DiaryStack is a silent no-op, so the toast promised a
        // redirect that never happened.
        navigateCrossTab(navigation, 'ProfileTab', 'NutritionTargets', {
          source: 'meal_plan_no_target',
          returnToTab: 'DiaryTab',
          returnToScreen: 'MealPlan',
        });
        return;
      }
      // Campaign 1 review finding 7: the D14 refusal must not fall through
      // to the success toast - "Your day is ready" over a plan that was
      // never written is exactly the false confidence this campaign
      // exists to remove.
      if (res?.error === 'no_profile') {
        toast.show('Your profile has not loaded yet. Try again in a moment.', { variant: 'info' });
        return;
      }
      await load();
      toast.show(okMsg, { variant: 'success' });
    } catch (e) {
      logError('MealPlanScreen.generate', e, { mode: genFn === generateAndSaveDayPlan ? 'day' : 'week' });
      toast.show('Your meals were not created. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, userProfile, busy, load, toast, navigation]);

  const handleGenerateDay = useCallback(() => runGenerate(generateAndSaveDayPlan, 'Your day is ready.'), [runGenerate]);
  const handleGenerateWeek = useCallback(() => runGenerate(generateAndSaveMealPlan, 'Weekly meal plan is ready.'), [runGenerate]);

  const handleRegenerate = useCallback(async () => {
    if (!user?.id || busy) return;
    setBusy(true);
    try {
      const res = await regenerateActiveMealPlan(user.id, userProfile);
      // Campaign 1 review finding 7: never toast success over a refusal.
      if (res?.error === 'no_profile') {
        toast.show('Your profile has not loaded yet. Try again in a moment.', { variant: 'info' });
        return;
      }
      await load();
      toast.show('Meals rebuilt. Your targets are unchanged.', { variant: 'success' });
    } catch (e) {
      logError('MealPlanScreen.regenerate', e);
      toast.show('The plan was not refreshed. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, userProfile, busy, load, toast]);

  // Write the plan day to the diary date the user came from. `clearPlannedFirst` discards any existing
  // planned scaffolding for the day first, so a re-plan REPLACES the old plan
  // instead of appending a second copy (the doubling bug). Real eaten food is
  // never touched by clearPlannedDay (it only clears is_planned=1 rows).
  const writeLogDay = useCallback(async (clearPlannedFirst) => {
    if (!user?.id || !day) return;
    setBusy(true);
    try {
      // Item 24: only the plan meals whose diary meal holds no eaten food are
      // added; a replace clears every planned row on the date first (and only
      // when something is going to be added). Eaten food is never touched.
      const bank = await readBank();
      const res = await applyPlanDayMerging(user.id, day, { entryDate: planStartDate, replacePlanned: !!clearPlannedFirst, bank });
      const n = res.logged;
      toast.show(
        describeDayMerge(res, planStartLabel, mealSlotLabel, !!clearPlannedFirst),
        { variant: n > 0 ? 'success' : 'info' },
      );
      // A successful add lands the user on the result (founder 2026-07-03:
      // staying here read as nothing happening). Diary is this stack's
      // root, so navigate pops back to it; the toast rides the transition
      // via the app-level provider. (The one-shot route param that taught
      // "mark eaten" once is retired with its hint, D231 batch 3: the Diary's
      // one planned-meals line says it whenever planned meals are there.)
      if (n > 0) navigation.navigate('Diary');
    } catch (e) {
      logError('MealPlanScreen.logDay', e, { replacing: !!clearPlannedFirst });
      toast.show('That day was not added to your diary. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, day, planStartDate, planStartLabel, readBank, toast, navigation]);

  const handleLogDay = useCallback(async () => {
    if (!user?.id || !day || busy) return;
    let existing = [];
    try {
      existing = (await getFoodEntriesForDay(user.id, planStartDate)) || [];
    } catch (e) {
      // The check falls back to a clean day, as before; the cause is kept.
      logError('MealPlanScreen.readDayEntries', e);
      existing = [];
    }
    const plannedCount = existing.filter((e) => e.is_planned).length;
    const eatenCount = existing.length - plannedCount;

    // Already planned today, nothing eaten yet: never silently double the plan,
    // warn and REPLACE the existing plan (founder 2026-06-20).
    if (plannedCount > 0 && eatenCount === 0) {
      appAlert(
        'Replace planned meals?',
        `${planStartLabel} already has planned meals. Replacing clears those planned meals and adds this plan.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Replace', style: 'destructive', onPress: () => writeLogDay(true) },
        ],
      );
      return;
    }
    // Real eaten food is present: never delete it. Only the plan meals whose
    // diary meal is empty are added; meals that already hold food are skipped
    // and named. Planned rows, if any, are replaced as a group.
    if (eatenCount > 0) {
      const diaryMeals = await readDiaryMealsPerDay();
      const { entries: wouldAdd, skippedSlots } = planDayMergePlan(day, existing, planStartDate, diaryMeals);
      const skippedNames = skippedSlots.map(mealSlotLabel).join(', ');
      if (wouldAdd.length === 0 && skippedSlots.length > 0) {
        appAlert(
          'Food already logged',
          `Every meal in this plan already has food logged on ${planStartLabel} (${skippedNames}), so nothing would be added.`,
          [{ text: 'OK', style: 'cancel' }],
        );
        return;
      }
      if (skippedSlots.length === 0 && plannedCount === 0) {
        await writeLogDay(false);
        return;
      }
      const lines = [
        `You have already logged ${eatenCount} ${plural(eatenCount, 'food')} as eaten on ${planStartLabel}. That food stays.`,
        skippedSlots.length ? `Skipped, already logged: ${skippedNames}. The rest of the plan is added.` : 'The plan is added.',
        plannedCount > 0 ? 'Planned meals already on this day are replaced.' : null,
      ].filter(Boolean);
      appAlert(
        'Food already logged',
        lines.join(' '),
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add plan', onPress: () => writeLogDay(plannedCount > 0) },
        ],
      );
      return;
    }
    // Clean day: just log it.
    await writeLogDay(false);
  }, [user?.id, day, busy, planStartDate, planStartLabel, writeLogDay]);

  // Feature B: schedule the whole week into the diary (today onward), without
  // overwriting any day that already has food logged.
  const runLogWeek = useCallback(async (planned) => {
    if (!user?.id || !plan) return;
    setBusy(true);
    try {
      const bank = await readBank();
      const res = await applyPlanWeekToDiary(user.id, plan, { startDate: planStartDate, planned, bank });
      toast.show(describeWeekMerge(res, mealSlotLabel), { variant: res.addedDays > 0 ? 'success' : 'info' });
      // Same landing rule as writeLogDay: a successful add returns the
      // user to the diary they just filled.
      if (res.addedDays > 0) navigation.navigate('Diary');
    } catch (e) {
      logError('MealPlanScreen.logWeek', e, { days: plan?.days?.length ?? 0 });
      toast.show('The week was not added to your diary. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, plan, planStartDate, readBank, toast, navigation]);

  // Item 24: when any of the seven days already holds planned meals, offer to
  // replace them (clearPlannedDay per day, the Day button's own scope) or to
  // leave those days as they are. Eaten food is never touched either way.
  const handleLogWeek = useCallback(async () => {
    if (!user?.id || !plan || busy) return;
    let anyPlanned = false;
    try {
      const count = Array.isArray(plan.days) ? plan.days.length : 0;
      const start = parseLocalDay(planStartDate);
      for (let i = 0; i < count && !anyPlanned; i += 1) {
        const d = new Date(start.getTime());
        d.setDate(d.getDate() + i);
        // eslint-disable-next-line no-await-in-loop
        const rows = (await getFoodEntriesForDay(user.id, localDayKey(d.getTime()))) || [];
        anyPlanned = rows.some((r) => r.is_planned);
      }
    } catch (e) {
      logError('MealPlanScreen.readWeekEntries', e); // the check falls back to "none planned"; the cause is kept
    }
    if (!anyPlanned) { await runLogWeek('leave'); return; }
    appAlert(
      'Replace planned meals?',
      'Some of these days already have planned meals. Replace them with this plan, or leave those days as they are. Food you have logged stays either way.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Leave those days', onPress: () => runLogWeek('leave') },
        { text: 'Replace planned meals', style: 'destructive', onPress: () => runLogWeek('replace') },
      ],
    );
  }, [user?.id, plan, busy, planStartDate, runLogWeek]);

  // "Repeat this day" (audit §15 item 6): copy the day in view onto another
  // day of the same week plan, reusing its already-assembled meals as-is
  // (no re-generation). Opening the picker is one tap; the actual copy is a
  // second, explicit confirm, since it replaces whatever the target day held.
  const openRepeatDay = useCallback(() => {
    if (busy || !plan || planDayCount < 2) return;
    setRepeatSheet(true);
  }, [busy, plan, planDayCount]);

  const handleChooseRepeatTarget = useCallback((toIndex) => {
    setRepeatSheet(false);
    const sourceLabel = dayLabels[dayIndex]?.date || `Day ${dayIndex + 1}`;
    const targetLabel = dayLabels[toIndex]?.date || `Day ${toIndex + 1}`;
    appAlert(
      'Repeat this day?',
      `${targetLabel} will get the same meals as ${sourceLabel}. Whatever is currently planned for ${targetLabel} is replaced.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Repeat',
          onPress: async () => {
            if (!user?.id || !record || busy) return;
            setBusy(true);
            try {
              const res = await repeatPlanDayOnActivePlan(user.id, { fromIndex: dayIndex, toIndex });
              if (res?.error === 'no_plan' || !res?.changed) return;
              setRecord({ ...record, plan: res.plan });
              toast.show(`${targetLabel} now matches ${sourceLabel}.`, { variant: 'success' });
            } catch (e) {
              logError('MealPlanScreen.repeatDay', e, { fromIndex: dayIndex, toIndex });
              toast.show('That day was not repeated. Try again in a moment.', { variant: 'error' });
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  }, [user?.id, record, dayIndex, busy, dayLabels, toast]);

  // Share the built grocery list as plain text via the native share sheet
  // (audit §15 item 6, grocery-list export polish). Same grouping/labels the
  // sheet already shows; nothing new is invented, and there is nothing to
  // share on an empty list.
  const handleShareGroceryList = useCallback(async () => {
    const message = formatGroceryListForShare(grocerySheet);
    if (!message) return;
    try { await Share.share({ message }); } catch (_) { /* user dismissed */ }
  }, [grocerySheet]);

  // D138: check off items while shopping. Purely a per-device shopping aid,
  // ticked state per PLAN (keyed on record.id, never on the food name alone,
  // so an old list's ticks never bleed into a new one), persisted in
  // AsyncStorage only -- no backend, no sync. Every generate/regenerate
  // writes a fresh plan row with a new id (saveActiveMealPlan), so a
  // regenerated plan naturally opens with no ticks; there is nothing to
  // explicitly clear.
  const [groceryTicks, setGroceryTicks] = useState({}); // { [sectionLabel::itemName]: true }
  const groceryTickKey = (label, name) => `${label}::${name}`;
  // The list is for what will be added, so it is built from the banked view of the plan. Several days of a one-day
  // plan are not all the banked date, so those repeat the stored day.
  const buildShownGroceryList = useCallback((opts = {}) => {
    const days = plan?.days;
    if (!Array.isArray(days) || (opts.repeat ?? 1) > 1) return buildGroceryList(plan, opts);
    return buildGroceryList({
      ...plan,
      days: days.map((d, i) => {
        const deltaKcal = bankedDeltaForIndex(i);
        return deltaKcal ? planDayForDate(d, { deltaKcal, floorKcal: bankContext.floorKcal }) : d;
      }),
    }, opts);
  }, [plan, bankContext, bankedDeltaForIndex]);
  const rebuildGroceryList = useCallback((patch) => {
    const basis = patch.basis ?? groceryBasis;
    if (patch.basis && patch.basis !== groceryBasis) {
      try { trackNow('weight_basis_switched', { where: 'shopping', basis: patch.basis === 'prep' ? 'cooked' : 'raw' }); } catch (_) { /* telemetry only */ }
    }
    const repeat = patch.repeat ?? groceryRepeat;
    setGroceryBasis(basis);
    setGroceryRepeat(repeat);
    setGrocerySheet(buildShownGroceryList({ basis, repeat }));
  }, [buildShownGroceryList, groceryBasis, groceryRepeat]);
  const openGroceryList = useCallback(() => {
    setGroceryBasis('shop');
    setGroceryRepeat(1);
    setGrocerySheet(buildShownGroceryList());
    const planId = record?.id;
    if (!planId) { setGroceryTicks({}); return; }
    AsyncStorage.getItem(`@volyume_grocery_ticks_${planId}`)
      .then((raw) => {
        if (!raw) { setGroceryTicks({}); return; }
        try {
          const parsed = JSON.parse(raw);
          setGroceryTicks(parsed && typeof parsed === 'object' ? parsed : {});
        } catch (e) {
          logError('MealPlanScreen.parseGroceryTicks', e);
          setGroceryTicks({});
        }
      })
      .catch((e) => {
        logError('MealPlanScreen.readGroceryTicks', e);
        setGroceryTicks({});
      });
  }, [buildShownGroceryList, record?.id]);
  const toggleGroceryTick = useCallback((key) => {
    setGroceryTicks((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key]; else next[key] = true;
      const planId = record?.id;
      if (planId) {
        AsyncStorage.setItem(`@volyume_grocery_ticks_${planId}`, JSON.stringify(next)).catch((e) => {
          logError('MealPlanScreen.saveGroceryTicks', e);
        });
      }
      return next;
    });
  }, [record?.id]);

  // Open the swap sheet for a slot: the engine returns the closest
  // replacement plus a style-diverse pool of alternatives (rethink §3.3,
  // founder directive: a generous scrollable list, not a single "next").
  // The sheet lets the user choose any one; nothing is applied until a tap.
  const handleSwapMeal = useCallback((slotKey) => {
    if (!user?.id || !record || !day || busy) return;
    const res = swapMealInPlan({ day, slotKey, prefs: plan.prefs });
    if (!res) {
      toast.show('No good alternative for this one with your preferences.', { variant: 'info' });
      return;
    }
    setSwapSheet({ slotKey, replacement: res.replacement, alternatives: res.alternatives || [] });
  }, [user?.id, record, plan, day, busy, toast]);

  // Apply a chosen meal (the highlighted replacement or any alternative) to
  // the slot, persist it, and close the sheet. Same persistence path the
  // immediate swap used before; the day re-totals around the new plate.
  const applyMealChoice = useCallback(async (slotKey, meal) => {
    if (!user?.id || !record || !day || busy) return;
    setBusy(true);
    try {
      const newSlots = day.slots.map((s) => (s.slot === slotKey
        ? { ...meal, slot: slotKey }
        : s));
      const newDay = { ...day, slots: newSlots, totals: sumDayTotals(newSlots) };
      const days = plan.days.map((d, i) => (i === dayIndex ? newDay : d));
      const nextPlan = { ...plan, days, lastEditType: 'rotation' };
      await updateMealPlan(user.id, record.id, nextPlan);
      setRecord({ ...record, plan: nextPlan });
      setSwapSheet(null);
      toast.show(`Swapped for ${meal.name}.`, { variant: 'success' });
    } catch (e) {
      logError('MealPlanScreen.swapMeal', e, { slotKey });
      toast.show('That meal was not swapped. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, record, plan, day, dayIndex, busy, toast]);

  // Swap one food inside a plate for a same-role alternative at the grams
  // that hold the role macro (the "don't like the rice" path, R1/R2).
  //
  // L05-MP1 (2026-07-09 design audit): this used to apply the engine's
  // single best-match alternative immediately with no choice, unlike the
  // meal-level swap above which always offers a chooser sheet. It now opens
  // the same style of sheet: every in-tolerance alternative the engine can
  // solve for, ranked closest-first, nothing applied until a tap.
  const handleSwapFood = useCallback((slotKey, foodKey) => {
    if (!user?.id || !record || !day || busy) return;
    const slot = day.slots.find((s) => s.slot === slotKey);
    if (!slot?.components) {
      toast.show('This meal cannot be part-swapped.', { variant: 'info' });
      return;
    }
    const candidates = findRoleAlternatives(foodKey, plan.prefs);
    // The outgoing food's real name, for the intent step's copy ("instead of
    // chicken breast"). Taken from the first solve so it is the same label the
    // user is looking at, never a raw key.
    let foodOutName = foodKey;
    const options = candidates
      .map((foodIn) => {
        const res = swapFoodInMeal({
          components: slot.components, foodKeyOut: foodKey, prefs: plan.prefs, preferKey: foodIn,
        });
        if (res?.swap?.foodOutName) foodOutName = res.swap.foodOutName;
        return (res && res.swap?.foodIn === foodIn)
          ? {
            foodIn,
            name: res.swap.foodInName,
            totals: shownSwapTotals(slotKey, { ...slot, components: res.components, items: res.items, totals: res.totals }),
          }
          : null;
      })
      .filter(Boolean);
    if (!options.length) {
      toast.show('No close match for that food with your preferences.', { variant: 'info' });
      return;
    }
    // Campaign 17B job 5, "why isn't that food appearing?" The list above is
    // silently narrowed by the user's own rules; the sheet now says so, from
    // the same predicates that did the narrowing.
    const absent = excludedRoleAlternatives(foodKey, plan.prefs)
      .map((x) => ({ ...x, why: explainAbsence(x) }))
      .filter((x) => x.why);
    setFoodSwapSheet({ slotKey, foodKeyOut: foodKey, foodOutName, options, absent, pending: null });
  }, [user?.id, record, plan, day, busy, toast, shownSwapTotals]);

  // Apply the chosen food alternative (the highlighted closest match or any
  // option in the sheet) to the slot, persist it, and close the sheet. Same
  // persistence path the old immediate swap used before.
  //
  // Campaign 17A job 3: the swap now carries the user's INTENT. `scope` is
  // FOOD_SWAP_SCOPE.JUST_THIS_TIME (this meal only, teaches nothing) or
  // PERSISTENT (a standing replacement future plans honour). Recording is
  // best-effort and never blocks the swap the user asked for: the plan edit
  // is the thing they wanted, the memory is a bonus.
  const applyFoodChoice = useCallback(async (slotKey, foodKeyOut, foodKeyIn, scope) => {
    if (!user?.id || !record || !day || busy) return;
    const slot = day.slots.find((s) => s.slot === slotKey);
    if (!slot?.components) return;
    const res = swapFoodInMeal({
      components: slot.components, foodKeyOut, prefs: plan.prefs, preferKey: foodKeyIn,
    });
    if (!res) {
      toast.show('That food was not swapped. Try again in a moment.', { variant: 'error' });
      setFoodSwapSheet(null);
      return;
    }
    setBusy(true);
    try {
      const newSlot = { ...slot, name: res.name ?? slot.name, components: res.components, items: res.items, totals: res.totals };
      const newSlots = day.slots.map((s) => (s.slot === slotKey ? newSlot : s));
      const newDay = { ...day, slots: newSlots, totals: sumDayTotals(newSlots) };
      const days = plan.days.map((d, i) => (i === dayIndex ? newDay : d));
      const nextPlan = { ...plan, days, lastEditType: 'rotation' };
      await updateMealPlan(user.id, record.id, nextPlan);
      setRecord({ ...record, plan: nextPlan });
      setFoodSwapSheet(null);
      // Guard the receipt fields: a missing swap object must not throw AFTER a
      // successful write and surface a false "couldn't swap" error (food review U-M10).
      const { swap } = res;
      if (isFoodSwapScope(scope)) {
        await recordFoodSwap(user.id, foodKeyOut, foodKeyIn, scope).catch((e) => {
          // The memory is a bonus and never blocks the swap; the cause is kept.
          logError('MealPlanScreen.recordFoodSwap', e, { scope });
        });
      }
      const persistent = scope === FOOD_SWAP_SCOPE.PERSISTENT;
      toast.show(
        persistent && swap
          ? `We will use ${swap.foodInName} instead of ${swap.foodOutName} from now on.`
          : swap ? `Swapped in ${swap.gramsIn} g ${swap.foodInName} for ${swap.foodOutName}.`
            : 'Food swapped.',
        { variant: 'success' },
      );
    } catch (e) {
      logError('MealPlanScreen.swapFood', e, { slotKey, scope });
      toast.show('That food was not swapped. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, record, plan, day, dayIndex, busy, toast]);

  // "Don't suggest this" (R1): persist the exclusion to the profile, then
  // swap the food out of the current plan honouring the new exclusion so
  // it cannot return through the alternative either.
  //
  // Campaign 17B job 8: the wording is now the same instruction the food row
  // in Food Search gives, because it IS the same instruction. It also says
  // what does NOT happen - the food stays in search and in the diary - since
  // "never show this again" read as though the history would disappear too.
  const handleFlagFood = useCallback((slotKey, foodKey, foodName) => {
    if (!user?.id || !record || !day || busy) return;
    appAlert(
      'Stop suggesting this?',
      `${foodName} will be left out of your plans and suggestions from now on, and swapped out of this one. You can still search for it and log it whenever you like.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: "Don't suggest again",
          onPress: async () => {
            setBusy(true);
            try {
              await addMealPlanExcludedFood(foodKey);
              const slot = day.slots.find((s) => s.slot === slotKey);
              const mergedPrefs = {
                ...plan.prefs,
                excludeFoodKeys: [...(plan.prefs?.excludeFoodKeys || []), foodKey],
              };
              const res = slot?.components
                ? swapFoodInMeal({ components: slot.components, foodKeyOut: foodKey, prefs: mergedPrefs })
                : null;
              if (res) {
                const newSlot = { ...slot, name: res.name ?? slot.name, components: res.components, items: res.items, totals: res.totals };
                const newSlots = day.slots.map((s) => (s.slot === slotKey ? newSlot : s));
                const newDay = { ...day, slots: newSlots, totals: sumDayTotals(newSlots) };
                const days = plan.days.map((d, i) => (i === dayIndex ? newDay : d));
                const nextPlan = { ...plan, prefs: mergedPrefs, days, lastEditType: 'rotation' };
                await updateMealPlan(user.id, record.id, nextPlan);
                setRecord({ ...record, plan: nextPlan });
              }
              toast.show(`${foodName} will not be suggested again.`, { variant: 'success' });
            } catch (e) {
              logError('MealPlanScreen.flagFood', e, { slotKey });
              toast.show('That food was not left out of your plans. Try again in a moment.', { variant: 'error' });
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  }, [user?.id, record, plan, day, dayIndex, busy, addMealPlanExcludedFood, toast]);

  // Ultimate-Audit item 12 (raw/cooked weighing, founder ruling 2026-10-19,
  // which superseded NA-nutrition-1 for foods with a CoFID pair): an item with
  // a pair can be shown in either weight. Only the grams shown convert
  // (src/lib/food/cookYield.js); calories and macros are untouched, so the
  // day's totals never move when this is set. Persists the same way a swap
  // does: rewrite the slot's items array in the stored plan JSON and push it
  // through updateMealPlan.
  // The day-wide switch: every paired item in the day to one weight state,
  // in one write. Items without a CoFID pair are left as they are.
  const handleSetDayWeightState = useCallback(async (value) => {
    if (!user?.id || !record || !day) return;
    const newSlots = day.slots.map((s) => (Array.isArray(s.items) ? {
      ...s,
      items: s.items.map((it) => {
        const key = (it.foodRef || '').startsWith('curated:') ? it.foodRef.slice(8) : null;
        return key && hasCookToggle(key) ? { ...it, weightState: value } : it;
      }),
    } : s));
    const days = plan.days.map((d, i) => (i === dayIndex ? { ...day, slots: newSlots } : d));
    const nextPlan = { ...plan, days };
    try {
      await updateMealPlan(user.id, record.id, nextPlan);
      setRecord({ ...record, plan: nextPlan });
      try { trackNow('weight_basis_switched', { where: 'day', basis: value }); } catch (_) { /* telemetry only */ }
    } catch (e) {
      logError('MealPlanScreen.setDayWeightState', e, {});
      toast.show('That raw or cooked choice was not saved. Try again in a moment.', { variant: 'error' });
    }
  }, [user?.id, record, plan, day, dayIndex, toast]);

  const handleSetItemWeightState = useCallback(async (slotKey, itemIndex, value) => {
    if (!user?.id || !record || !day) return;
    const slot = day.slots.find((s) => s.slot === slotKey);
    if (!slot?.items?.[itemIndex]) return;
    const itemKey = (slot.items[itemIndex].foodRef || '').startsWith('curated:') ? slot.items[itemIndex].foodRef.slice(8) : null;
    if (planItemWeight(slot.items[itemIndex], itemKey)?.state === value) return;
    const newItems = slot.items.map((it, i) => (i === itemIndex ? { ...it, weightState: value } : it));
    const newSlot = { ...slot, items: newItems };
    const newSlots = day.slots.map((s) => (s.slot === slotKey ? newSlot : s));
    const newDay = { ...day, slots: newSlots };
    const days = plan.days.map((d, i) => (i === dayIndex ? newDay : d));
    const nextPlan = { ...plan, days };
    try {
      await updateMealPlan(user.id, record.id, nextPlan);
      setRecord({ ...record, plan: nextPlan });
      try { trackNow('weight_basis_switched', { where: 'meal_item', basis: value }); } catch (_) { /* telemetry only */ }
    } catch (e) {
      logError('MealPlanScreen.setItemWeightState', e, { slotKey });
      toast.show('That raw or cooked choice was not saved. Try again in a moment.', { variant: 'error' });
    }
  }, [user?.id, record, plan, day, dayIndex, toast]);

  // Change a preference, persist it, and rebuild an existing plan around it so
  // the change is visible immediately. Before generation, this only saves the
  // user's choices so the first build uses them.
  const handleSetPref = useCallback(async (patch) => {
    if (!user?.id || busy) return;
    setBusy(true);
    try {
      await setMealPlanPrefs(patch);
      if (plan) {
        await regenerateActiveMealPlan(user.id, { ...userProfile, ...patch });
        await load();
        toast.show('Plan updated to match.', { variant: 'success' });
      } else {
        toast.show('Preferences saved.', { variant: 'success' });
      }
    } catch (e) {
      logError('MealPlanScreen.setPref', e, { keys: Object.keys(patch || {}).join(',') });
      toast.show('Your preferences were not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, userProfile, plan, busy, setMealPlanPrefs, load, toast]);

  // ── Campaign 17B job 4: stated vs observed meal count ──────────────────────
  //
  // The user chose a number of meals. We watch what they actually log on
  // COMPLETE days (partly-logged days say nothing and are excluded), and when
  // those disagree with an established margin we ASK. Nothing here changes a
  // preference on its own: "Do not silently overwrite user preferences."
  //
  // A declined question is an answer. The declined count is remembered so the
  // card does not reappear every time the screen opens.
  const [mealCountAsk, setMealCountAsk] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!user?.id || !userProfile) return;
      try {
        const end = todayLocalKey();
        const start = shiftDate(end, -MEAL_HABIT_WINDOW_DAYS);
        const [entries, rollups, targetsRow] = await Promise.all([
          getFoodEntriesForRange(user.id, start, end).catch(() => []),
          getRollupsForRange(user.id, start, end).catch(() => []),
          getNutritionTargets(user.id).catch(() => null),
        ]);
        const targetKcal = Number(targetsRow?.targetKcal) || 0;
        if (!targetKcal) return;
        // Group CONFIRMED entries into days and slots. getFoodEntriesForRange
        // already excludes planned rows (17A job 2), so a staged meal plan can
        // never teach a habit.
        const byDay = new Map();
        for (const e of entries) {
          if (!byDay.has(e.entry_date)) byDay.set(e.entry_date, new Map());
          const slots = byDay.get(e.entry_date);
          slots.set(e.meal_slot, (slots.get(e.meal_slot) ?? 0) + (Number(e.kcal) || 0));
        }
        const loggedByDay = new Map((rollups || []).map((r) => [r.entry_date, Number(r.kcal_total) || 0]));
        const days = [...byDay.entries()].map(([date, slots]) => ({
          date,
          targetKcal,
          loggedKcal: loggedByDay.get(date) ?? 0,
          slots: [...slots.entries()].map(([slot, kcal]) => ({ slot, kcal })),
        }));
        const ask = mealCountObservation({
          statedMealsPerDay: userProfile?.mealPlanMealsPerDay ?? 4,
          days,
          dismissedForCount: userProfile?.mealCountAskDismissedFor ?? null,
        });
        if (active) setMealCountAsk(ask);
      } catch (_) { /* an observation is never worth an error */ }
    })();
    return () => { active = false; };
  }, [user?.id, userProfile]);

  const handleAcceptMealCount = useCallback(async (count) => {
    if (!user?.id || busy) return;
    setMealCountAsk(null);
    // This IS a preference change and a structural one, so it goes through the
    // ordinary handler that rebuilds - the 17A law says meal count changing is
    // a genuine rebuild trigger.
    await handleSetPref({ mealPlanMealsPerDay: count });
  }, [user?.id, busy, handleSetPref]);

  const handleDismissMealCount = useCallback(async (count) => {
    if (!user?.id) return;
    setMealCountAsk(null);
    // Remembered so we ask once, not every time they open the screen.
    await setMealPlanPrefs({ mealCountAskDismissedFor: count }).catch((e) => {
      logError('MealPlanScreen.dismissMealCount', e);
    });
  }, [user?.id, setMealPlanPrefs]);

  // Campaign 17A closeout: "Keep this meal".
  //
  // A pin is a NARROW instruction - keep this one - so it deliberately does
  // NOT go through handleSetPref above, which regenerates the whole plan for
  // any preference change. Pinning a meal that is already on the plan changes
  // nothing at all: the pin is recorded, the week stays exactly as it is, and
  // the assembler honours it at the next generation. Unpinning is the same in
  // reverse. That is the whole point of the fix.
  const pinnedMealIds = useMemo(
    () => (Array.isArray(userProfile?.mealPlanPinnedMeals) ? userProfile.mealPlanPinnedMeals : []),
    [userProfile?.mealPlanPinnedMeals],
  );

  const handleTogglePin = useCallback(async (mealId, mealName) => {
    if (!user?.id || !mealId || busy) return;
    const pinned = !pinnedMealIds.includes(mealId);
    setBusy(true);
    try {
      const next = pinned
        ? [...pinnedMealIds, mealId]
        : pinnedMealIds.filter((id) => id !== mealId);
      await setMealPlanPrefs({ mealPlanPinnedMeals: next });
      // The service preserves the week; it only does real work when the pinned
      // meal is not already on the plan.
      const res = await setMealPinOnActivePlan(
        user.id, { ...userProfile, mealPlanPinnedMeals: next }, { mealId, pinned },
      );
      if (res?.conflict === 'not_allowed') {
        toast.show("That meal does not fit your dietary needs, so it cannot be kept.", { variant: 'info' });
        return;
      }
      if (res?.changed) await load();
      toast.show(
        pinned ? `${mealName} will stay in your plan.` : `${mealName} is no longer kept.`,
        { variant: 'success' },
      );
    } catch (e) {
      logError('MealPlanScreen.togglePin', e, { pinned });
      toast.show('That change was not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [user?.id, userProfile, pinnedMealIds, busy, setMealPlanPrefs, load, toast]);

  // Energy DISPLAY unit (kcal | kj): display-only. All `totals.kcal` values stay
  // kcal (the engine/stored unit); only the rendered energy number + label and
  // the spoken a11y word convert (energyWord) at the point of display.
  const energyWord = energyUnit === 'kj' ? 'kilojoules' : 'calories';
  const prefs = useMemo(() => ({
    ...(plan?.prefs || {}),
    mealsPerDay: plan?.prefs?.mealsPerDay ?? userProfile?.mealPlanMealsPerDay ?? 4,
    periWorkoutSlots: plan?.prefs?.periWorkoutSlots ?? !!userProfile?.mealPlanPeriWorkout,
    variety: userProfile?.mealPlanVariety ?? 0,
    oilyFish: oilyFishCapFromProfile(userProfile),
  }), [plan?.prefs, userProfile]);
  const prefSummary = useMemo(() => {
    const meals = prefs.mealsPerDay ?? 4;
    const variety = prefs.variety === 1
      ? 'varied'
      : prefs.variety === 0.5
        ? 'mixed'
        : 'easy to repeat';
    return `${meals} meals, ${variety}`;
  }, [prefs.mealsPerDay, prefs.variety]);
  // Reads the same `userProfile` this screen already selects from the store,
  // so a change made on SettingsDietaryScreen (a different tab's stack)
  // updates this instantly: Zustand subscribers re-render on any store
  // change, not gated by screen focus, so no useFocusEffect/read-on-focus
  // is needed here (unlike a screen reading through a local DB call).
  const dietSummary = useMemo(() => dietaryNeedsSummary(userProfile), [userProfile]);
  // Campaign item 4's primary-surface chip: same profile fields as
  // dietSummary above, shorter wording (see dietaryChipInfo's header comment).
  const dietaryChip = useMemo(() => dietaryChipInfo(userProfile), [userProfile]);

  // Campaign 1 P0-3 (safety): a plan generated BEFORE the user's current
  // exclusions may still contain foods they now avoid. Generation always
  // reads the live profile, so the fix is honesty at the surface: detect
  // the conflict (foodRoles.foodExcluded, the one exclusion predicate) and
  // say so, with the existing rebuild action one tap away. Never silent,
  // never auto-regenerated (pinned meals are the user's own choices).
  const exclusionConflicts = useMemo(() => planConflictsWithExclusions(plan, {
    excludeTags: Array.isArray(userProfile?.mealPlanExcludeTags) ? userProfile.mealPlanExcludeTags : [],
    excludeFoodKeys: Array.isArray(userProfile?.mealPlanExcludeFoods) ? userProfile.mealPlanExcludeFoods : [],
    // Review finding 11: the diet axis flags too (vegan vs a meat plan).
    diet: userProfile?.dietPreference || null,
  }), [plan, userProfile?.mealPlanExcludeTags, userProfile?.mealPlanExcludeFoods, userProfile?.dietPreference]);
  // Founder ask 2026-07-10 (defect report): this used to navigateCrossTab to
  // SettingsDietary, which stranded the user on a different tab with no
  // path back to the meal builder. The selection now opens INLINE in this
  // screen's own dietarySheet instead, rendering the exact same
  // DietaryPreferencesEditor SettingsDietaryScreen uses (one source of
  // truth; see the sheet below, near the other BottomSheets).
  const handleOpenDietary = useCallback(() => {
    setDietarySheetOpen(true);
  }, []);
  // Chip variant of the handler above: same sheet, plus the meal-builder
  // selection haptic (allowed vocabulary on this surface, not a
  // weight/food-log surface) and marking the pointer hint discovered by use,
  // same "dismiss on the action it teaches" idiom as DiaryScreen's
  // dismissMarkEatenHint (called from handleConfirmPlanned).
  const handleOpenDietaryChip = useCallback(() => {
    haptics.selection();
    dismissDietaryChipHint();
    setDietarySheetOpen(true);
  }, [dismissDietaryChipHint]);
  const hasSwappableFoods = (day?.slots || []).some((slot) => (
    !!slot.components && (slot.items || []).some((it) => (it.foodRef || '').startsWith('curated:'))
  ));
  const target = plan?.targetSnapshot;
  // Feature A "Plan my day": a single-day plan renders without the week picker
  // and adds to today rather than logging an abstract "Day N".
  const isDayPlan = plan?.kind === 'day' || (plan?.days?.length === 1);
  // The weight state of every paired item in the day, for the day-wide switch.
  const dayWeightStates = [];
  for (const s of day?.slots || []) {
    for (const it of s.items || []) {
      const key = (it.foodRef || '').startsWith('curated:') ? it.foodRef.slice(8) : null;
      const w = planItemWeight(it, key);
      if (w.native) dayWeightStates.push(w.state);
    }
  }
  const activeDayLabel = isDayPlan ? (planStartDate === todayLocalKey() ? 'Today' : planStartLabel) : (dayLabels[dayIndex]?.date || `Day ${dayIndex + 1}`);

  const dayReason = useMemo(() => explainDay(day?.slots), [day]);

  const honestyLine = useMemo(() => {
    if (!day || day.withinTolerance) return null;
    // L05-A1/A2 (2026-07-09 design audit): use the engine's own diagnosis
    // (reason/severity/hint) instead of one generic sentence, so a genuinely
    // unfilled slot or an over-budget pin reads differently to a near-miss.
    if (day.diagnosis?.hint) return day.diagnosis.hint;
    return 'This day is close to your target but not exact. Your preferences make it hard to hit exactly, and the totals below are honest.';
  }, [day]);

  // F-286: a reason sentence is said once. The day line above the meals already
  // carries the ordinary cases ("not enough history", "chosen to fit your
  // calories and protein"), so a meal repeats only what is true of that meal
  // alone: it is kept, or it is one of the person's own saved meals or recipes,
  // or one they eat often. The same sentence under every plate was the repeat.
  const mealReasonLine = (slot) => {
    if (slot.reason === MEAL_REASON.GENERIC_START || slot.reason === MEAL_REASON.MACRO_FIT) return null;
    const line = explainMeal(slot.reason);
    return line && line !== dayReason ? line : null;
  };
  // F-276: the day-wide weight switch always shows a selected state. Every paired
  // food raw selects "Raw or dry", every one cooked selects "Cooked", and a day
  // where the person has set some one way and some the other selects "Mixed"
  // (a readout: tapping Raw or Cooked sets them all).
  const dayAllRaw = dayWeightStates.every((w) => w === 'raw');
  const dayAllCooked = dayWeightStates.every((w) => w === 'cooked');
  const dayMixed = !dayAllRaw && !dayAllCooked;
  const todayWord = planStartDate === todayLocalKey() ? 'today' : planStartLabel;

  const preferencesControls = (
    <MealPreferencesControls prefs={prefs} busy={busy} onSetPref={handleSetPref} dietSummary={dietSummary} onOpenDietary={handleOpenDietary} mealCountAsk={mealCountAsk} onAcceptMealCount={handleAcceptMealCount} onDismissMealCount={handleDismissMealCount} />
  );

  // Founder brief 2026-10-19: the card replaces the meal builder (after all hooks).
  if (!coachingSetUp) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title="Meal builder" onBack={() => navigation.goBack()} />}>
          <CoachingSetupCard surface="meal_plan" onPress={() => openCoachingSetup(navigation)} />
        </Page>
      </SafeAreaView>
    );
  }

  const header = <BackHeader title="Meal builder" onBack={() => navigation.goBack()} />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      {loading ? (
        <Page header={header}>
          <SkeletonPage />
        </Page>
      ) : loadError ? (
        <Page header={header}>
          <EmptyState
            icon="warning-outline"
            title="Could not load the meal builder"
            text="Your saved meal plan and your diary are safe on this phone."
            actionLabel="Try again"
            onAction={load}
          />
        </Page>
      ) : !plan ? (
        <Page header={header}>
          <View style={styles.stack}>
            {/* The header already says "Meal builder" once (F-129), so the body opens on what it does. */}
            <T role="sub" tone="muted">Build meals from your targets, review them, then add the ones you want to your diary.</T>
            <View accessibilityLabel="Meal planning steps">
              {[
                ['analytics-outline', 'Uses your calories and macros'],
                ['options-outline', 'Follows your meal preferences'],
                ['checkmark-circle-outline', 'Nothing counts until you mark it eaten'],
              ].map(([icon, text], i) => (
                <View key={text} style={[styles.step, i > 0 && styles.ruled]}>
                  <Icon name={icon} role="inline" color={t.colors.textMuted} />
                  <T role="sub" style={styles.grow}>{text}</T>
                </View>
              ))}
            </View>

            <Card style={styles.panel} accessibilityLabel={`Meal preferences, ${prefSummary}`}>
              <T role="label">Meal preferences</T>
              <T role="detail" tone="muted">{prefSummary}</T>
              <T role="detail" tone="muted">Set these first. The plan uses them for today or the week.</T>
              <View style={styles.panelBody}>{preferencesControls}</View>
            </Card>

            <View style={styles.option}>
              <View style={styles.optionHead}>
                <Icon name="today-outline" role="inline" color={t.colors.textMuted} />
                <T role="section">{planStartDate === todayLocalKey() ? 'Today' : planStartLabel}</T>
              </View>
              <T role="sub" tone="muted">Build meals for today only. Good when you want it organised quickly.</T>
              <PrimaryButton label="Build today" onPress={handleGenerateDay} loading={busy} />
            </View>

            <View style={[styles.option, styles.ruled]}>
              <View style={styles.optionHead}>
                <Icon name="calendar-outline" role="inline" color={t.colors.textMuted} />
                <T role="section">Week ahead</T>
              </View>
              <T role="sub" tone="muted">Build seven dated days and a shopping list. Nothing is added to your diary until you tap Add this week.</T>
              <SecondaryButton label="Build week" onPress={handleGenerateWeek} loading={busy} />
            </View>
          </View>
        </Page>
      ) : (
        <Page header={header}>
          <View style={styles.stack}>
            {/* Day picker, only for a multi-day (week) plan; a "Plan my day"
                plan is a single day with no picker. */}
            {!isDayPlan ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dayRow}
                accessibilityRole="tablist"
              >
                {plan.days.map((_d, i) => (
                  <Chip
                    key={`day-${i}`}
                    label={dayLabels[i]?.tab || `Day ${i + 1}`}
                    selected={i === dayIndex}
                    onPress={() => setDayIndex(i)}
                    accessibilityRole="tab"
                    accessibilityLabel={dayLabels[i]?.accessibility}
                  />
                ))}
              </ScrollView>
            ) : null}

            {/* Day header: totals. Every day carries the same target
                (one-daily-truth law, Campaign 17A) except a date the person
                banked themselves ("Plan a bigger day"): that day is drawn at
                its banked size, with one line under the header saying so. */}
            <View style={styles.dayHeader}>
              <T role="label">{activeDayLabel}</T>
              {day && !hideNumbers ? (
                <T role="value" style={styles.dayKcal}>
                  {`${formatEnergy(shownDay.totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}
                  {target ? <T role="detail" tone="muted">{` of ${formatEnergy(Number(day.target?.kcal ?? target.targetKcal) + bankedDelta, energyUnit)}`}</T> : null}
                </T>
              ) : null}
            </View>
            {/* Campaign 17B job 5: WHY THESE MEALS, in one line, from the
                reason codes stamped as the plan was built. Never inferred from
                the meal names. */}
            {bankedLine ? <T role="sub" tone="muted">{bankedLine}</T> : null}
            {dayReason ? <T role="sub" tone="muted">{dayReason}</T> : null}
            {honestyLine ? <T role="sub" tone="muted">{honestyLine}</T> : null}
            {dayWeightStates.length ? (
              // Design audit 2026-12-19 (#39): the label sits above one ChipRow of equal chips, so "Mixed" is never
              // left alone on a second line. Mixed is a state shown, not a choice: pressing it does nothing.
              <View style={[styles.weightRow, styles.weightRowDay]}>
                <FeatureSeen feature="raw_cooked_toggle" />
                <T role="detail" tone="muted">Show weights</T>
                <SegmentedControl
                  accessibilityLabel="Show weights"
                  options={[
                    { value: 'raw', label: 'Raw', accessibilityLabel: 'Show every weight raw or dry', disabled: busy },
                    { value: 'cooked', label: 'Cooked', accessibilityLabel: 'Show every weight cooked', disabled: busy },
                    ...(dayMixed ? [{ value: 'mixed', label: 'Mixed', accessibilityLabel: 'Weights are set a mix of raw and cooked. Choose raw or cooked to set them all.' }] : []),
                  ]}
                  value={dayMixed ? 'mixed' : dayAllRaw ? 'raw' : dayAllCooked ? 'cooked' : null}
                  onChange={(v) => {
                    if (v === 'raw' && !dayAllRaw) handleSetDayWeightState('raw');
                    else if (v === 'cooked' && !dayAllCooked) handleSetDayWeightState('cooked');
                  }}
                />
                {/* F2-7 (N-015): one plain line on what the switch changes. */}
                <T role="sub" tone="muted">Raw weighs food before cooking. Cooked weighs it on the plate.</T>
              </View>
            ) : null}

            {/* Campaign 1 P0-3: dietary-needs staleness notice. Renders only
                when the STORED plan contains foods the CURRENT exclusions ban
                (curated items only; non-curated refs carry no tag data and are
                never judged). The rebuild goes through the existing
                handleRegenerate, so targets are untouched. */}
            {exclusionConflicts.length ? (
              <AttentionLine actionLabel="Rebuild meals" onAction={busy ? undefined : handleRegenerate}>
                {`Your dietary needs changed after these meals were made. Some meals include: ${exclusionConflicts.slice(0, 3).join(', ')}${exclusionConflicts.length > 3 ? ' and more' : ''}. Rebuild to apply your current needs.`}
              </AttentionLine>
            ) : null}

            {/* Campaign item 4 (dietary-needs discoverability), inline per the
                founder ask 2026-07-10: one quiet button on this primary surface,
                visible whether or not the preferences panel below is open
                (it defaults closed once a plan exists, see prefsOpen).
                Tapping it opens the same dietarySheet as the panel's
                "Dietary needs" row; this is a second entry point to one
                inline editor, not a second source of truth (dietaryChip reads
                the same profile fields as dietSummary above). Informational
                only, never a judgement on the exclusions themselves. */}
            {/* Design audit 2026-12-19 (#40): the door is a row in a panel (the label, what is set, a chevron), not a big
                outlined button, and its one-time tip is the row's sub text. */}
            <View>
              <NavGroup>
                <NavRow
                  first
                  haptic={false}
                  label="Dietary needs"
                  sub={dietaryChip.active ? dietaryChip.label : (showDietaryChipHint ? DIETARY_CHIP_HINT_SUB : undefined)}
                  onPress={handleOpenDietaryChip}
                  accessibilityLabel={`Dietary needs, ${dietaryChip.label}`}
                />
                {/* Round 7 (2026-12-20, V7-005): the one-time tip is the row's own one-line sub text (no cross inside the
                    panel); opening the row marks it seen, as the cross used to. */}
              </NavGroup>
            </View>

            <Card style={styles.panel}>
              <Press
                label={`Meal preferences, ${prefSummary}`}
                onPress={() => setPrefsOpen((o) => !o)}
                accessibilityState={{ expanded: prefsOpen }}
                style={styles.prefsToggle}
              >
                <View style={styles.grow}>
                  <T role="label">Meal preferences</T>
                  <T role="detail" tone="muted" numberOfLines={1}>{prefSummary}</T>
                </View>
                <Icon name={prefsOpen ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
              </Press>
              {/* Design round 6 (V6-014, 2026-12-20): a collapsed row is its title and one summary line; the explanation opens with it. */}
              {prefsOpen ? <T role="detail" tone="muted">Set these before you add the plan. Changes update the meals around the same targets.</T> : null}
              {prefsOpen ? <View style={styles.panelBody}>{preferencesControls}</View> : null}
            </Card>

            {/* Design round 4 (2026-12-20, Z-007): the instruction paragraphs are one two-line hint; the full words are behind the
                heading's info icon. */}
            <View style={styles.reviewHeader}>
              <SectionHeader
                title="Review meals"
                info={(
                  <InfoTooltip
                    text={`${hasSwappableFoods
                      ? 'Tap a food to swap it. Hold a swappable food, or open its swap list, and choose "Don\'t suggest again" to leave it out of future plans.'
                      : 'Review the meals and add the plan when it looks right.'}\n\n${ADDITIONS_INTRO}`}
                    size={14}
                  />
                )}
              />
              <T role="sub" tone="muted" numberOfLines={2}>
                {hasSwappableFoods ? 'Tap a food to swap it. Optional extras can season any meal.' : 'Review the meals and add the plan when it looks right.'}
              </T>
            </View>

            {/* Meals */}
            {(shownDay?.slots || []).map((slot) => {
              const open = expanded[slot.slot] !== false;
              return (
                <Card key={slot.slot} style={styles.mealCard}>
                  <Press
                    label={`${planSlotLabel(slot.slot)}: ${slot.name}${shown(hideNumbers, `, ${formatEnergy(slot.totals.kcal, energyUnit)} ${energyWord}`, '')}. Tap for details.`}
                    onPress={() => setExpanded((e) => ({ ...e, [slot.slot]: !open }))}
                    accessibilityState={{ expanded: open }}
                  >
                    <View style={styles.mealHead}>
                      <T role="eyebrow" tone="muted" style={styles.grow} numberOfLines={1} ellipsizeMode="tail">{planSlotLabel(slot.slot)}</T>
                      {hideNumbers ? null : <T role="value">{`${formatEnergy(slot.totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}</T>}
                    </View>
                    <T role="section" style={styles.mealName} numberOfLines={2} ellipsizeMode="tail">{slot.name}</T>
                  </Press>
                  {/* Design round 3 (2026-12-20, X-021): Swap and Keep are two equal-width compact outline Buttons (the kit small size) on one row at the card's inset; design round 5 (2026-12-20)
                      made them read as controls, not floating text. */}
                  <View style={styles.mealActions}>
                    <Button
                      title="Swap"
                      icon="swap-horizontal"
                      onPress={() => handleSwapMeal(slot.slot)}
                      disabled={busy}
                      variant="secondary"
                      size="sm"
                      style={styles.mealAction}
                      accessibilityLabel={`Swap ${slot.name} for something else`}
                    />
                    {/* Campaign 17A closeout: the live pin. "Keep" is a narrow instruction about THIS meal and never regenerates the
                        week. The kept state is the label and the filled bookmark, never a colour alone. */}
                    {slot.mealId ? (
                      <Button
                        title={pinnedMealIds.includes(slot.mealId) ? 'Kept' : 'Keep'}
                        icon={pinnedMealIds.includes(slot.mealId) ? 'bookmark' : 'bookmark-outline'}
                        onPress={() => handleTogglePin(slot.mealId, slot.name)}
                        disabled={busy}
                        variant="secondary"
                        size="sm"
                        style={styles.mealAction}
                        accessibilityLabel={pinnedMealIds.includes(slot.mealId)
                          ? `${slot.name} is kept in your plan. Tap to stop keeping it.`
                          : `Keep ${slot.name} in your plan`}
                      />
                    ) : null}
                  </View>
                  {open ? (
                    <View>
                      {(slot.items || []).map((it, i) => {
                        const foodKey = (it.foodRef || '').startsWith('curated:') ? it.foodRef.slice(8) : null;
                        const canSwap = !!foodKey && !!slot.components;
                        // Ultimate-Audit item 12, founder ruling 2026-10-19
                        // (superseding NA-nutrition-1 for paired foods): only a
                        // food with a CoFID raw/cooked pair gets the choice, and
                        // it converts the grams shown; the macros never change.
                        const shown = planItemWeight(it, foodKey);
                        const nativeWeightState = shown.native;
                        const weightState = shown.state;
                        // Campaign 17B job 5, "why did you use this food": read
                        // from the CODE the engine stamped on the component that
                        // changed, never inferred from the food's name. Items and
                        // components are the same list in the same order.
                        const foodWhy = explainFood(slot.components?.[i]?.foodReason);
                        return (
                          <View key={`${it.foodRef}-${i}`} style={[styles.food, i > 0 && styles.ruledInPanel]}>
                            <Press
                              label={canSwap ? `${shown.grams} grams ${shown.name}. Tap to swap, long press to leave it out for good.` : `${shown.grams} grams ${shown.name}`}
                              accessibilityRole={canSwap ? 'button' : 'text'}
                              disabled={!canSwap || busy}
                              onPress={() => handleSwapFood(slot.slot, foodKey)}
                              onLongPress={() => canSwap && handleFlagFood(slot.slot, foodKey, it.name)}
                              style={styles.itemRow}
                            >
                              {/* Round 2 (M-002): a food name wraps to a second line, it is never cut with an ellipsis. */}
                              <T role="body" style={styles.grow}>{`${formatNumber(shown.grams)} g ${shown.name}`}</T>
                              {canSwap ? <Icon name="swap-horizontal" role="inline" color={t.colors.textMuted} /> : null}
                            </Press>
                            {weighAsListed(foodKey, it.name) ? (
                              <T role="detail" tone="muted">Weigh as listed</T>
                            ) : null}
                            {foodWhy ? (
                              <T role="detail" tone="muted">{foodWhy}</T>
                            ) : null}
                            {nativeWeightState ? (
                              <View style={styles.weightRow} accessibilityRole="radiogroup" accessibilityLabel={`Weighed, ${it.name}`}>
                                <T role="detail" tone="muted" style={styles.weightLabel}>Weighed</T>
                                <Chip
                                  label="Raw"
                                  selected={weightState === 'raw'}
                                  onPress={() => handleSetItemWeightState(slot.slot, i, 'raw')}
                                  disabled={busy}
                                  style={styles.weightChip}
                                  accessibilityRole="radio"
                                  accessibilityLabel={`Weigh ${it.name} raw`}
                                />
                                <Chip
                                  label="Cooked"
                                  selected={weightState === 'cooked'}
                                  onPress={() => handleSetItemWeightState(slot.slot, i, 'cooked')}
                                  disabled={busy}
                                  style={styles.weightChip}
                                  accessibilityRole="radio"
                                  accessibilityLabel={`Weigh ${it.name} cooked`}
                                />
                              </View>
                            ) : null}
                          </View>
                        );
                      })}
                      {/* One macro-line format across the app: the diary's "50 P · 0 C · 6 F" (F-276, F-290). */}
                      {hideNumbers ? null : (
                      <T role="detail" tone="muted" style={styles.macroLine} numberOfLines={1} ellipsizeMode="tail">
                        {`${formatNumber(Math.round(slot.totals.protein))} P · ${formatNumber(Math.round(slot.totals.carbs))} C · ${formatNumber(Math.round(slot.totals.fat))} F`}
                      </T>
                      )}
                      {/* Campaign 17B job 5: WHY THIS MEAL. Rendered only when a
                          reason was actually recorded and it says something the
                          day line above does not - a meal with none shows
                          nothing, which is honest, rather than a guess dressed
                          up as an explanation. */}
                      {mealReasonLine(slot) ? (
                        <T role="detail" tone="muted" style={styles.mealReason}>{mealReasonLine(slot)}</T>
                      ) : null}
                      {/* Season to taste: the free additions that suit this meal
                          (e.g. saffron on chicken & rice). Maps by the meal's
                          curated id; falls back to generic savoury/sweet.
                          R1 safety fix (2026-07-10): additions carrying an FSA
                          allergen the user excluded are silently omitted; if
                          that empties the list, the block renders nothing. */}
                      {(() => {
                        const adds = filterAdditionsForProfile(
                          getMealAdditions({ id: slot.mealId, name: slot.name }),
                          userProfile,
                        );
                        if (!adds || !adds.length) return null;
                        return (
                          <View style={styles.season}>
                            <Divider inPanel />
                            {/* Design audit r8 V-055: one muted line (the names), not a bold line and a sentence per addition. */}
                            <T role="detail" tone="muted" style={styles.seasonHead} accessibilityLabel={`Season to taste: ${adds.map((a) => `${a.name}, ${a.why}`).join('. ')}`}>
                              {`Season to taste: ${adds.map((a) => a.name).join(', ')}.`}
                            </T>
                          </View>
                        );
                      })()}
                      {(() => {
                        const method = slotMethod(slot, recipeSteps, plan?.prefs);
                        if (!method) return null;
                        const methodKey = `${dayIndex}:${slot.slot}:${slot.mealId}`;
                        const shown = !!methodOpen[methodKey];
                        return (
                          <View style={styles.method}>
                            <NavRow
                              inPanel
                              label="Method"
                              expanded={shown}
                              onPress={() => setMethodOpen((prev) => ({ ...prev, [methodKey]: !prev[methodKey] }))}
                              accessibilityLabel={`Method for ${slot.name}`}
                            />
                            {shown && method.note ? <T role="detail" tone="muted">{method.note}</T> : null}
                            {shown ? <MethodSteps steps={method.steps} minutes={method.minutes} batch={method.batch} /> : null}
                          </View>
                        );
                      })()}
                    </View>
                  ) : null}
                </Card>
              );
            })}

            {/* Day totals */}
            {day && !hideNumbers ? (
              <View style={styles.totalsRow}>
                <T role="label">Day total</T>
                <T role="detail" tone="muted" style={styles.totalsText}>
                  {`${formatEnergy(shownDay.totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)} · ${formatNumber(Math.round(shownDay.totals.protein))} P · ${formatNumber(Math.round(shownDay.totals.carbs))} C · ${formatNumber(Math.round(shownDay.totals.fat))} F`}
                </T>
              </View>
            ) : null}

            {/* F-276: ONE main action. Refresh, shopping list, repeat and the
                day or week switch are quiet text actions beneath it. */}
            {/* Design round 4 (2026-12-20, X-023): the heading sits over its panel, on the page edge like "Review meals", not inside it. */}
            <View style={styles.reviewHeader}>
              <T role="section" accessibilityRole="header">{isDayPlan ? `Ready to add ${todayWord}` : `Ready to add ${planStartLabel} onwards`}</T>
            </View>
            <Card style={styles.panel}>
              <T role="detail" tone="muted">
                {isDayPlan
                  ? `Adds the meals that are still empty on ${todayWord}. Food you have logged stays, and planned meals already there are replaced.`
                  : 'Adds the week from the date shown, into meals that are still empty. Food you have logged stays, and you can choose to replace planned meals.'}
              </T>
              {/* F2-7 (N-015): the one primary (Add this day / Add this week) is the pinned footer below the page. */}
              {/* Design round 2 (2026-12-19, W-015/R1): the four quiet doors are the rows of this panel, not bold words in a line. */}
              <View style={styles.quietActions}>
                <NavRow first inPanel label="Refresh meals" onPress={busy ? undefined : handleRegenerate} accessibilityLabel="Refresh meals" />
                <NavRow inPanel label="Shopping list" onPress={busy ? undefined : openGroceryList} accessibilityLabel="Shopping list" />
                {!isDayPlan && planDayCount > 1 ? (
                  <NavRow inPanel label="Repeat day" onPress={busy ? undefined : openRepeatDay} accessibilityLabel="Repeat this day onto another day" />
                ) : null}
                <NavRow
                  inPanel
                  label={isDayPlan ? 'Create week' : 'Create day'}
                  onPress={busy ? undefined : (isDayPlan ? handleGenerateWeek : handleGenerateDay)}
                  accessibilityLabel={isDayPlan ? 'Create a week instead' : 'Create one day instead'}
                />
              </View>
            </Card>
          </View>
        </Page>
      )}

      {/* F2-7 (N-015, 2026-12-20): the one primary is pinned under the page, the app's pinned-primary pattern
          (RecipeBuilderScreen): always in reach however long the review is. The day's label carries its total when
          the figures are not withheld. */}
      {!loading && !loadError && plan ? (
        <View style={[styles.footer, { paddingHorizontal: pageSide, backgroundColor: t.colors.background }]}>
          <Button
            variant="primary"
            title={isDayPlan
              ? (!figuresWithheld && !hideNumbers && day ? `Add this day \u00b7 ${formatEnergy(shownDay.totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}` : 'Add this day')
              : 'Add this week'}
            onPress={isDayPlan ? handleLogDay : handleLogWeek}
            loading={busy}
            accessibilityLabel={isDayPlan
              ? (!figuresWithheld && !hideNumbers && day ? `Add this day, ${formatEnergy(shownDay.totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}` : 'Add this day')
              : 'Add this week'}
            testID="meal-plan-add"
          />
        </View>
      ) : null}

      {/* Meal-swap sheet: the closest replacement first and marked, then
          the generous style-diverse pool, all in a scrollable list. Tapping a
          row applies that plate to the slot (rethink §3.3). */}
      <BottomSheet
        visible={!!swapSheet}
        onClose={() => setSwapSheet(null)}
        accessibilityLabel="Swap this meal"
      >
        {swapSheet ? (
          <>
            <T role="sheetTitle" accessibilityRole="header">Swap this meal</T>
            <T role="sub" tone="muted">
              Pick any one. Each keeps the day close to your target; the first is the closest match.
            </T>
            <SheetScrollView
              style={{ maxHeight: swapListMaxHeight }}
              showsVerticalScrollIndicator
            >
              {[
                { meal: swapSheet.replacement, recommended: true },
                ...swapSheet.alternatives.map((meal) => ({ meal, recommended: false })),
              ].map(({ meal, recommended }) => ({ meal, recommended, totals: shownSwapTotals(swapSheet.slotKey, meal) })).map(({ meal, recommended, totals }, i) => (
                <Press
                  key={meal.mealId}
                  label={`${meal.name}${shown(hideNumbers, `, ${formatEnergy(totals.kcal, energyUnit)} ${energyWord}, ${Math.round(totals.protein)} grams protein`, '')}${recommended ? '. Closest match.' : ''}`}
                  onPress={() => applyMealChoice(swapSheet.slotKey, meal)}
                  disabled={busy}
                  style={[styles.swapOption, i > 0 && styles.ruled]}
                >
                  <View style={styles.optionMain}>
                    <T role={recommended ? 'labelStrong' : 'label'} style={styles.grow}>{meal.name}</T>
                    {recommended ? <T role="detail" tone="muted">Closest match</T> : null}
                  </View>
                  <T role="detail" tone="muted">
                    {shown(hideNumbers, `${formatEnergy(totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)} · ${Math.round(totals.protein)} P`)}
                  </T>
                </Press>
              ))}
            </SheetScrollView>
          </>
        ) : null}
      </BottomSheet>

      {/* Food-swap sheet (L05-MP1, 2026-07-09 design audit): the same chooser
          pattern as the meal-swap sheet above, so replacing one ingredient
          gets the same control as replacing the whole plate. */}
      <BottomSheet
        visible={!!foodSwapSheet}
        onClose={() => setFoodSwapSheet(null)}
        accessibilityLabel="Swap this food"
      >
        {foodSwapSheet ? (
          <>
            {foodSwapSheet.pending ? (
              /* Campaign 17A job 3, step 2. A swap can mean two completely
                 different things and the app cannot tell them apart by
                 watching: "there's none in the house tonight" must never
                 teach that the user dislikes it, and "use this from now on"
                 must not be forgotten the moment the plan regenerates. So we
                 ask, in one tap, in plain words. */
              <>
                <T role="sheetTitle" accessibilityRole="header">Just this once, or from now on?</T>
                <T role="sub" tone="muted">
                  {`You picked ${foodSwapSheet.pending.name}.`}
                </T>
                <Press
                  label="Just this meal. Nothing changes about what we suggest in future."
                  onPress={() => applyFoodChoice(
                    foodSwapSheet.slotKey, foodSwapSheet.foodKeyOut,
                    foodSwapSheet.pending.foodIn, FOOD_SWAP_SCOPE.JUST_THIS_TIME,
                  )}
                  disabled={busy}
                  style={styles.swapOption}
                >
                  <View style={styles.optionMain}>
                    <T role="labelStrong" style={styles.grow}>Just this meal</T>
                  </View>
                  <T role="detail" tone="muted">
                    Nothing changes about what we suggest in future.
                  </T>
                </Press>
                <Press
                  label={`Use ${foodSwapSheet.pending.name} from now on, instead of ${foodSwapSheet.foodOutName}, in future plans.`}
                  onPress={() => applyFoodChoice(
                    foodSwapSheet.slotKey, foodSwapSheet.foodKeyOut,
                    foodSwapSheet.pending.foodIn, FOOD_SWAP_SCOPE.PERSISTENT,
                  )}
                  disabled={busy}
                  style={[styles.swapOption, styles.ruled]}
                >
                  <View style={styles.optionMain}>
                    <T role="label" style={styles.grow}>{`Use ${foodSwapSheet.pending.name} from now on`}</T>
                  </View>
                  <T role="detail" tone="muted">
                    {`We will use it instead of ${foodSwapSheet.foodOutName} in your future plans.`}
                  </T>
                </Press>
                <Button
                  variant="tertiary"
                  size="sm"
                  fullWidth={false}
                  icon="chevron-back"
                  title="Back"
                  onPress={() => setFoodSwapSheet((sh) => (sh ? { ...sh, pending: null } : sh))}
                  disabled={busy}
                  accessibilityLabel="Back to the list of foods"
                />
              </>
            ) : (
              <>
                <T role="sheetTitle" accessibilityRole="header">Swap this food</T>
                <T role="sub" tone="muted">
                  Pick any one. Grams are solved to match, so the meal stays close to target; the first is the closest match.
                </T>
                <SheetScrollView
                  style={{ maxHeight: swapListMaxHeight }}
                  showsVerticalScrollIndicator
                >
                  {foodSwapSheet.options.map(({ foodIn, name, totals }, i) => (
                    <Press
                      key={foodIn}
                      label={`${name}${shown(hideNumbers, `, ${formatEnergy(totals.kcal, energyUnit)} ${energyWord}, ${Math.round(totals.protein)} grams protein`, '')}${i === 0 ? '. Closest match.' : ''}`}
                      onPress={() => setFoodSwapSheet((sh) => (sh ? { ...sh, pending: { foodIn, name } } : sh))}
                      disabled={busy}
                      style={[styles.swapOption, i > 0 && styles.ruled]}
                    >
                      <View style={styles.optionMain}>
                        <T role={i === 0 ? 'labelStrong' : 'label'} style={styles.grow}>{name}</T>
                        {i === 0 ? <T role="detail" tone="muted">Closest match</T> : null}
                      </View>
                      <T role="detail" tone="muted">
                        {shown(hideNumbers, `${formatEnergy(totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)} · ${Math.round(totals.protein)} P`)}
                      </T>
                    </Press>
                  ))}
                </SheetScrollView>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  title="Don't suggest again"
                  onPress={() => {
                    const sh = foodSwapSheet;
                    setFoodSwapSheet(null);
                    handleFlagFood(sh.slotKey, sh.foodKeyOut, sh.foodOutName);
                  }}
                  disabled={busy}
                  accessibilityLabel={`Don't suggest ${foodSwapSheet.foodOutName} again`}
                />
                {/* Campaign 17B job 5: the foods that are NOT here, and why.
                    Only ever the user's own instructions - a food left out on
                    macro fit is simply not mentioned, because there is no
                    honest reason to give. */}
                {(foodSwapSheet.absent || []).length ? (
                  <View style={styles.absent}>
                    {foodSwapSheet.absent.map((a) => (
                      <T key={a.foodKey} role="detail" tone="muted">
                        {`${a.name}: ${a.why}`}
                      </T>
                    ))}
                  </View>
                ) : null}
              </>
            )}
          </>
        ) : null}
      </BottomSheet>

      {/* Auto grocery list (ULTIMATE-NUT-02): the week's plan aggregated into a
          grouped, read-only shopping list. Founder ruling 2026-10-19: paired
          foods at shop weight (raw or dry) with the cooked weight muted beside
          it, or the other way round; a one-day plan repeats for 3, 5 or 7 days. */}
      <BottomSheet
        visible={!!grocerySheet}
        onClose={() => setGrocerySheet(null)}
        accessibilityLabel="Shopping list"
      >
        {grocerySheet ? (
          <>
            <View style={styles.sheetHead}>
              <T role="sheetTitle" accessibilityRole="header">Shopping list</T>
              {!grocerySheet.isEmpty ? (
                <TextAction
                  label="Share"
                  icon="share-outline"
                  onPress={handleShareGroceryList}
                  accessibilityLabel="Share shopping list"
                />
              ) : null}
            </View>
            {grocerySheet.isEmpty ? (
              <T role="sub" tone="muted">
                Nothing to shop for yet. Create a plan and your list fills in.
              </T>
            ) : (
              <>
                <T role="sub" tone="muted">
                  {grocerySheet.dayCount === 1
                    ? (grocerySheet.repeat === 1 ? "Everything in today's plan." : `Today's plan, ${grocerySheet.repeat} days of it.`)
                    : `Totals for the whole week across ${grocerySheet.dayCount} days.`}
                </T>
                <View style={styles.weightRow} accessibilityRole="radiogroup">
                  <Chip
                    label="Shop weight"
                    selected={grocerySheet.basis === 'shop'}
                    onPress={() => rebuildGroceryList({ basis: 'shop' })}
                    accessibilityRole="radio"
                    accessibilityLabel="Shop weight, raw or dry"
                  />
                  <Chip
                    label="Meal prep weight"
                    selected={grocerySheet.basis === 'prep'}
                    onPress={() => rebuildGroceryList({ basis: 'prep' })}
                    accessibilityRole="radio"
                    accessibilityLabel="Meal prep weight, cooked"
                  />
                </View>
                {grocerySheet.dayCount === 1 ? (
                  <View style={styles.weightRow} accessibilityRole="radiogroup">
                    <FeatureSeen feature="shopping_list_days" />
                    {GROCERY_REPEAT_DAYS.map((n) => (
                      <Chip
                        key={`repeat-${n}`}
                        label={n === 1 ? '1 day' : `${n} days`}
                        selected={grocerySheet.repeat === n}
                        onPress={() => rebuildGroceryList({ repeat: n })}
                        accessibilityRole="radio"
                        accessibilityLabel={n === 1 ? 'Shop for 1 day' : `Shop for ${n} days`}
                      />
                    ))}
                  </View>
                ) : null}
                {grocerySheet.dayCount === 1 && grocerySheet.repeat >= 5 && countOilyMeals(plan?.days?.[0]) > 0 ? (
                  <T role="sub" tone="muted">
                    {`This day has ${countOilyMeals(plan.days[0]) === 1 ? 'an oily fish meal' : `${countOilyMeals(plan.days[0])} oily fish meals`}, so ${grocerySheet.repeat} days of it is ${countOilyMeals(plan.days[0]) * grocerySheet.repeat} oily fish meals.`}
                  </T>
                ) : null}
                <SheetScrollView
                  style={{ maxHeight: swapListMaxHeight }}
                  showsVerticalScrollIndicator
                >
                  {grocerySheet.sections.map((section) => (
                    <View key={section.label} style={styles.grocerySection}>
                      <T role="eyebrow" tone="muted">{section.label}</T>
                      {section.items.map((item, i) => {
                        const tickKey = groceryTickKey(section.label, item.name);
                        const ticked = !!groceryTicks[tickKey];
                        return (
                          <Press
                            key={`${section.label}-${item.name}-${i}`}
                            label={`${item.name}${item.count ? ` x${item.count}` : ''}${item.grams != null ? `, ${formatNumber(item.grams)} g${item.state ? ` ${item.state}` : (item.asListed ? ' as listed' : '')}${item.alt ? `, ${formatNumber(item.alt.grams)} g ${item.alt.state}` : ''}` : ''}`}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: ticked }}
                            onPress={() => toggleGroceryTick(tickKey)}
                            style={styles.groceryRow}
                          >
                            <Icon name={ticked ? 'checkbox' : 'square-outline'} role="row" color={ticked ? t.colors.textPrimary : t.colors.textMuted} />
                            <T role="body" tone={ticked ? 'muted' : 'ink'} style={[styles.grow, ticked && styles.ticked]}>
                              {item.name}{item.count ? ` x${item.count}` : ''}
                            </T>
                            {item.grams != null ? (
                              <T role="label" tone={ticked ? 'muted' : 'ink'}>
                                {`${formatNumber(item.grams)} g${item.state ? ` ${item.state}` : (item.asListed ? ' as listed' : '')}`}
                                {item.alt ? (
                                  <T role="detail" tone="muted">{` (${formatNumber(item.alt.grams)} g ${item.alt.state})`}</T>
                                ) : null}
                              </T>
                            ) : null}
                          </Press>
                        );
                      })}
                    </View>
                  ))}
                </SheetScrollView>
              </>
            )}
          </>
        ) : null}
      </BottomSheet>

      {/* Repeat this day (audit §15 item 6): pick another day of the same week
          plan to copy this day's meals onto. The copy itself only runs after
          the confirm alert, so nothing is replaced by a stray tap. */}
      <BottomSheet
        visible={repeatSheet}
        onClose={() => setRepeatSheet(false)}
        accessibilityLabel="Repeat this day"
      >
        <T role="sheetTitle" accessibilityRole="header">Repeat this day</T>
        <T role="sub" tone="muted">
          {`Copy ${activeDayLabel}'s meals onto another day. That day's current meals are replaced.`}
        </T>
        <SheetScrollView
          style={{ maxHeight: swapListMaxHeight }}
          showsVerticalScrollIndicator
        >
          {dayLabels.slice(0, planDayCount).map((label, i) => (i === dayIndex ? null : (
            <Press
              key={`${label.tab}-${i}`}
              label={`Copy meals onto ${label.accessibility}`}
              onPress={() => handleChooseRepeatTarget(i)}
              disabled={busy}
              style={[styles.swapOption, styles.ruled]}
            >
              <T role="label">{label.date}</T>
            </Press>
          )))}
        </SheetScrollView>
      </BottomSheet>

      {/* Inline dietary preferences + allergies (founder ask 2026-07-10): the
          "Dietary needs" row and button above both open this sheet instead of
          navigating away to Settings, which used to strand the user on a
          different tab with no path back to the meal builder. Same
          DietaryPreferencesEditor component SettingsDietaryScreen renders
          (one source of truth); `scroll` because diet + all 14 allergens +
          any avoid-list entries can run taller than the sheet's default
          content cap, same idiom as PartnerScreen's manage-pair sheet.
          Founder device bug (fixed): this sheet had no visible completion
          control -- only a back gesture or backdrop tap closed it, which
          the founder had to guess at. "Done" (not "Save") because every
          choice inside DietaryPreferencesEditor writes straight to the
          profile store the moment it is made (setDietPreference,
          setAllergenExcludes, removeMealPlanExcludedFood all fire on
          press, no staged/local draft), same "applies live, Done just
          dismisses" idiom as EatenTimePicker's iOS sheet
          (src/components/food/EatenTimePicker.js). */}
      <BottomSheet
        visible={dietarySheetOpen}
        onClose={() => setDietarySheetOpen(false)}
        accessibilityLabel="Dietary needs"
        scroll
      >
        <T role="sheetTitle" accessibilityRole="header">Dietary needs</T>
        <T role="sub" tone="muted">
          This is the same selection as Settings. A change here updates everywhere.
        </T>
        <DietaryPreferencesEditor />
        <View style={styles.sheetDone}>
          <PrimaryButton
            label="Done"
            onPress={() => setDietarySheetOpen(false)}
            accessibilityLabel="Done, close dietary needs"
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const S = redesignTokens.space;
const RULE = StyleSheet.hairlineWidth;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  stack: { gap: S.md },
  grow: { flex: 1, flexShrink: 1, minWidth: 0 },
  ruled: { borderTopWidth: RULE, borderTopColor: redesignTokens.color.rule },
  ruledInPanel: { borderTopWidth: RULE, borderTopColor: redesignTokens.color.lineInPanel },
  panel: { gap: S.xs },
  panelBody: { gap: S.md, paddingTop: S.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 48 },
  option: { gap: S.sm, paddingTop: S.md },
  optionHead: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  optionMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.sm },
  dayRow: { flexDirection: 'row', gap: S.sm },
  dayHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: S.sm },
  dayKcal: { flexShrink: 1, textAlign: 'right' },
  // Raw and Cooked sit side by side under their label (they stacked one per line, design audit 2026-12-19 round 2).
  weightRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: S.sm },
  // Round 2 (M-002): the day's "Show weights" label sits above its chips, so the chips keep the whole row at large text.
  // nowrap: a wrapping column sizes its line to the longest unwrapped child, which pushed the switch and its help line off the right edge.
  weightRowDay: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch' },
  // F2-7: the pinned primary under the page.
  footer: { paddingTop: S.md, paddingBottom: S.md },
  weightLabel: { flexBasis: '100%' },
  // The two per-ingredient chips and the day-wide chips share one width, so Raw and Cooked sit even.
  weightChip: { minWidth: 96, justifyContent: 'center' },
  prefsToggle: { flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 48 },
  prefRow: { gap: S.xs },
  prefOpts: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  habit: { gap: S.xs, paddingVertical: S.sm },
  habitActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: S.sm },
  reviewHeader: { gap: S.xs, paddingTop: S.sm },
  mealCard: { gap: S.xs },
  mealHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: S.sm },
  mealName: { paddingTop: S.hair, paddingBottom: S.xs },
  food: { paddingVertical: S.sm, gap: S.xs },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.sm },
  macroLine: { paddingTop: S.sm },
  mealReason: { paddingTop: S.xs },
  season: { paddingTop: S.sm, gap: S.xs },
  seasonHead: { paddingTop: S.xs },
  // Space above the Method row's own hairline, as the other ruled blocks have.
  method: { paddingTop: S.sm },
  // Design round 4 (2026-12-20, Z-007): Swap and Keep are two equal cells on the card's left edge, 44 pt tall.
  mealActions: { flexDirection: 'row', gap: S.sm, paddingTop: S.sm },
  mealAction: { flex: 1, minHeight: 44 },
  totalsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: S.sm },
  totalsText: { flexShrink: 1, textAlign: 'right' },
  quietActions: { marginTop: S.xs },
  swapOption: { paddingVertical: S.md, gap: S.xs, minHeight: 56, justifyContent: 'center' },
  absent: { gap: S.xs, paddingTop: S.sm },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.sm },
  sheetDone: { paddingTop: S.md },
  grocerySection: { paddingTop: S.sm },
  groceryRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.xs, minHeight: 48, borderTopWidth: RULE, borderTopColor: redesignTokens.color.rule },
  ticked: { textDecorationLine: 'line-through' },
});
