/**
 * DiaryScreen - the food diary entry point (Move #1).
 *
 * Locked in UI_FLOWS_LOCKED.md and MOVE_1_FOOD_FOUNDATION_AND_FFM.md.
 * Voice rules from COACHING_VOICE_SYNTHESIS_LOCKED.md.
 *
 * Ships: date pager, macro summary, six meal sections as contained cards
 * (Breakfast, Lunch, Dinner, Pre/Post-workout, Snacks), search-based add,
 * barcode scan, swipe-delete, multi-select bulk tools, copy yesterday, and a
 * designed empty state (diary-tab redesign 2026-06-01).
 *
 * D138 (the diary as a daily workspace): a usual chip on an empty meal logs
 * its remembered portion in ONE tap (portion stated on the chip, undo toast
 * after, hold to change it first); an empty meal whose slot had food
 * yesterday offers "Yesterday's <meal>" to copy just that meal across; and
 * a user with no targets gets a way out from under the rings.
 * The canonical add path (Add food -> search -> Add to diary) is unchanged:
 * this is a shorter path for repeats, not a replacement for it.
 *
 * RE-ANCHORED 2026-09-22/23 (founder order, live screenshot of the
 * Nutrition tab): the D138 day-tools chip row above (Meal builder /
 * Higher-calorie day / Trends as three Chips) is GONE -- it read as
 * "ugly pills... only to one side", not features in their own right.
 * "Meal builder" (day with entries) and "Higher-calorie day" are now
 * full-width FeatureRow doors under the log (styles.featureRows); "Trends"
 * moved into the ScreenHeader's right slot as a HeaderAction. See the
 * featureRows block and the ScreenHeader render below for the detail.
 *
 * D230 (food level-up, wave 1, lane 1A; docs/audit/food-levelup-2026-10-16/
 * 03-ASSESSMENT-AND-PLAN.md sections 3 and 4.1):
 *  - R1: the workspace is the same on every day. The EmptyDiary card is
 *    retired; an empty day shows the meal cards with their one-tap usual
 *    foods, "Copy yesterday's <meal>" and the hour's suggestion, exactly as a
 *    started day does. "Copy yesterday" is a FeatureRow door on an empty day
 *    whose yesterday has food; "Meal builder" is a door on every day.
 *  - R2: one amber on the Diary, the scan button. The header's Trends glyph,
 *    the doors' tiles, the water glyph and the saved-food glyphs are ink.
 *  - R4: the sheets this screen used to define inline (move, save as meal,
 *    copy from another day) and WaterRow are named components in
 *    src/components/food/; the offer cards sit on the house Card.
 *  - R14: water moves by an atomic delta (food/db.js adjustWaterMl).
 *  - R16: the scan button says it opens the camera; the targets-changed
 *    chip is a full touch target.
 *
 * D231 (app layout rework, docs/app-rework-2026-10/SPEC.md, batch 3: the
 * diary comes first). Top to bottom: the day picker; the calorie and macro
 * card (its target opens Nutrition targets, and "Targets updated. See why"
 * sits inside it); ONE planned-meals line ("3 planned meals . Mark all eaten .
 * Clear") in place of the bottom banner and the two one-time hint captions;
 * the meals; Add another meal; Water; the tools (Meal builder, Higher-calorie
 * day); and one offer at a time (the meal-reminder offer, else the barcode-
 * fixes offer).
 *
 * Founder, 26 Dec 2026 ("alignments all shit", "Day tools looks pointless",
 * "there is also no way to delete a meal"): each meal is its own card; Day
 * tools and the Meals sheet are gone; a past day offers "Copy to today"; a
 * swipe on a food or on a meal's name deletes it, with Undo; and the day swipe
 * is attached above and below the meals, never over them.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { appAlert } from '../components/AppAlert';
import { AccessibilityInfo, AppState, View, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, Directions } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as haptics from '../lib/haptics';
import { useFocusEffect, useScrollToTop } from '@react-navigation/native';
import { colors, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import PromptCard from '../components/PromptCard';
import OwnTargetsSheet from '../components/food/OwnTargetsSheet';
import {
  targetsForSurface, isOwnMarked, ownTargetsDoorAvailable, isOwnTargetsRow, ownTargetsToRow, clearedOwnTargetsRow,
} from '../lib/ownTargets';
import { enforceDeficitHold } from '../lib/energyChoiceEnforce';
import {
  getFoodEntriesForDay, getRecentLoggedDays, deleteFoodEntry, restoreFoodEntry, updateFoodEntry, getRollupForDay,
  logCuratedMealEntries,
  adjustWaterMl, getWater, createSavedMeal, deleteSavedMeal, confirmPlannedDay, confirmPlannedEntry, unconfirmPlannedEntry, clearPlannedDay,
  getSlotRecents, logFoodEntry, upsertSlotRecent, deleteFoodEntries, updateFoodEntries,
  // The food lane's change feed (food Diary audit 2026-10-16, item 4): every
  // diary write emits { userId, dates }. Guarded at the call site, so a
  // build or a test without it simply does not subscribe.
  setFoodEntryOrder, subscribeDiaryChanges,
} from '../lib/food/db';
// D138 one-tap usual: the SAME payload builders FoodSearchScreen's confirmLog
// uses, so a chip-logged entry and a sheet-logged entry are byte-identical.
import { buildFoodEntryPayload, buildSlotRecentPayload } from '../lib/food/loggingPayloads';
import { isoDate, shiftDate, weekDatesMon, weekdayShort, friendlyDate, shortDateLabel } from '../lib/food/diaryDates';
import useLocalDayChange from '../hooks/useLocalDayChange';
import {
  entryRowFromPayload, insertEntry, removeEntry, patchEntry, reorderEntries, rollupFromEntries,
  emptySlotKey, emptySlotKeysFromKey,
} from '../lib/food/diaryInPlace';
import { createRaceGuard } from '../lib/food/loadRaceGuard';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
// resolveFoodRefs batches the diary's list reads (D138 item 6); resolveFoodRef
// stays for the single lookup the edit sheet makes when one row is opened.
import { resolveFoodRef, resolveFoodRefs } from '../lib/food/sources/localCache';
import { getNutritionTargets, saveNutritionTargets, getOpenEdPatternFlag, getLatestBodyWeight, getLatestBodyComposition, getLatestCoachOutput } from '../lib/database';
import { computeFFMFloor } from '../lib/nutritionEngine';
import { getCuratedCandidates, CURATED_MEALS, mealItems } from '../lib/food/curatedMeals';
import { rankSuggestions, mealsLeftToday } from '../lib/food/mealSuggest';
import { safeDayFloorKcal, displayBankedDelta, bankBreachesFloor, bankableDays, bankPurpose, bankHigherDays, withEarlierDaysKept } from '../lib/food/calorieBank';
import { recipeEntryPortion, recipeServingGOnEntryBasis } from '../lib/food/recipeWeight';
import { resolveEffectiveTargets, dayTypeLabel } from '../lib/food/effectiveTargets';
import {
  resyncBankedPlannedFood, restoreUnbankedPlannedFood,
  withDoNotSuggest, doNotSuggestRefs,
} from '../lib/food/mealPlanService';
// Campaign 17B job 6: the bank receipt, in the user's words and real numbers.
import { bankHeadline, bankPlanLine, trainingHeadline, trainingPlanLine, listDayLabels } from '../lib/food/calorieBank';
import { buildPlanEditNarration } from '../lib/food/planExplain';
import CalorieBankSheet from '../components/food/CalorieBankSheet';
import DiaryDatePicker from '../components/food/DiaryDatePicker';
import { audit } from '../lib/observability';
import { logError } from '../lib/errorLog';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import NutritionSummary from '../components/food/NutritionSummary';
import PinnedDaySummary from '../components/food/PinnedDaySummary';
import { amountWords } from '../lib/food/recipeWeight';
import { bankingAvailableFor } from '../lib/food/remainingToday';
import MacroBreakdownSheet, { mealBreakdown } from '../components/food/MacroBreakdownSheet';
import FoodDetailSheet from '../components/food/FoodDetailSheet';
import EmptyState from '../components/EmptyState';
import { SkeletonRow } from '../components/Skeleton';
import FlatFoodCard, { FlatFoodUnit } from '../components/food/FlatFoodCard';
import useDiaryGrouping from '../hooks/useDiaryGrouping';
import { flatMealSlot, refreshDiaryGrouping } from '../lib/food/diaryGrouping';
import { inDiaryOrder, orderChanges } from '../lib/food/diaryOrder';
import { useDragAutoScrollBridge } from '../components/DragReorderList';
import MealSection, { usualPortionText } from '../components/food/MealSection';
import { friendlyFoodName } from '../components/food/EntryRow';
import ScreenHeader from '../components/ScreenHeader';
import { tabRootContentStyle } from '../components/Page';
import Button from '../components/Button';
import Type from '../components/Type';
import Press from '../components/Press';
import SectionHeader from '../components/SectionHeader';
import Icon, { textIconScale } from '../components/Icon';
import { NavRow } from '../components/NavRow';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import useReloadOnPull from '../hooks/useReloadOnPull';
import FeatureRow from '../components/food/FeatureRow';
import WaterRow from '../components/food/WaterRow';
import DiaryMoveSheet from '../components/food/DiaryMoveSheet';
import SaveAsMealSheet from '../components/food/SaveAsMealSheet';
import ChoiceSheet from '../components/ChoiceSheet';
import PlannedMealsLine from '../components/food/PlannedMealsLine';
import CopyFromDaySheet from '../components/food/CopyFromDaySheet';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import { trackNow } from '../lib/telemetry/growth';
import { toBucket } from '../lib/telemetry/schema';
import { confirmFoodBeforeLogging, confirmItemsBeforeLogging, confirmPlannedBeforeEating } from '../lib/food/allergenGuard';
import { deleteEntries, restoreEntries, moveEntriesToSlot, copyChecker, copyEntriesToDate, copyKeyOf, entryToPatch, loggedCopyKeys, undoCopy, undoEntryEdit, withoutFollowedRows } from '../lib/food/bulkEntryOps';
import { shouldShowOffConsentCard, dismissOffConsentCard } from '../lib/food/writeback';
import { buildMealSlots, foldedMealSlot, highestLoggedMeal, inferMealSlotForHour, mealSlotLabel, DEFAULT_MEALS_PER_DAY } from '../lib/food/mealSlots';
import { scaleMacrosAsWeighed } from '../lib/food/cookYield';
import { deriveDiaryDayViewModel } from '../lib/food/diaryViewModel';
import { isSyncRef, trackerOfRef, trackerBlocks, TRACKER_LABEL } from '../lib/food/trackerSync/sources';
import SyncedTrackerBlock from '../components/food/SyncedTrackerBlock';
import SyncedMealSheet from '../components/food/SyncedMealSheet';
import { parseLocalDay } from '../lib/dayKey';
import { isFullDayOfEntries } from '../lib/food/fullDays';
import { touchTarget } from '../styles/layout';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { getRecentIntakeSummary } from '../lib/food/db';
import { WELLBEING_KEY, isCalm } from '../lib/wellbeing';
import { deriveSafetyState, withholdsFiguresWiderChain } from '../lib/safetyState';
import useRaisedSafety from '../hooks/useRaisedSafety';
import useWeightReadOff from '../hooks/useWeightReadOff';
import { readDeficitHold } from '../lib/deficitHold';
import { resolveMealReminderOfferEligible, MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR } from '../lib/food/mealReminderOffer';
import useScreenReady from '../lib/telemetry/useScreenReady';
import { plural } from '../lib/displayFormat';
import { numbersHiddenIn } from '../lib/hideNumbers';

// D138 item 6: the diary resolves its food refs in ONE batched read (the
// day's entries, and the usual chips per slot) via resolveFoodRefs.
// F2-8: the per-user marker that the dietary question was answered ('none') or put away ('later').
const DIETARY_ASKED_KEY_FOR = (userId) => `@volyume_dietary_asked_${userId}`;
// Tracker sync: the per-user marker that its one discovery prompt was put away.
const TRACKER_PROMPT_DISMISSED_KEY_FOR = (userId) => `@volyume_tracker_prompt_dismissed_${userId}`;

async function resolveRefsBatched(userId, refs) {
  const unique = [...new Set((refs ?? []).filter(Boolean))];
  if (!unique.length) return new Map();
  return resolveFoodRefs(userId, unique);
}

// Audit item 6: same 7-day freshness window HomeScreen's coach banner uses
// (showCoachBanner), so "recent" reads consistently across the app.
const TARGETS_CHANGED_WINDOW_MS = 7 * 86400000;

// §15 item 8 (deep-link expansion): validates an incoming `route.params.date`
// from the volyume://diary/:date link or a future diary_day notification
// (both a local day-key, YYYY-MM-DD, `src/lib/dayKey.js`). Guards against a
// malformed external value ever producing an Invalid Date / NaN-keyed day;
// the caller falls back to today (or the current selection) instead.
function isValidDayKey(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(parseLocalDay(value).getTime());
}

// Food Diary audit 2026-10-16, item 10: a person whose history is in the old
// meal names (Breakfast, Lunch, Dinner, Snacks) sees the numbered day (Meal 1
// to N), so the empty day's one-tap chips found nothing under 'meal_1'. The
// old names map to the person's numbered meals the way the history import
// does (importHistory.js mealPlace/slotFor: Breakfast is the first meal,
// Lunch the second, Dinner the third, Snacks the fourth, never past the
// person's last meal). A key that is not an old meal name is returned as is.
const LEGACY_SLOT_PLACE = { breakfast: 0, lunch: 1, dinner: 2, snack: 3 };
export function currentSlotForLegacy(slotKey, mealsPerDay = DEFAULT_MEALS_PER_DAY) {
  const idx = LEGACY_SLOT_PLACE[slotKey];
  if (idx == null) return slotKey;
  const n = Math.max(1, Math.trunc(Number(mealsPerDay)) || DEFAULT_MEALS_PER_DAY);
  return `meal_${Math.min(idx + 1, n)}`;
}

// The slot a row from another day is offered under on THIS day: its own slot
// when that meal card is on screen, else (an old meal name) the numbered meal
// it maps to.
function shownSlotFor(slotKey, shownKeys, mealsPerDay) {
  if (shownKeys.has(slotKey)) return slotKey;
  return currentSlotForLegacy(slotKey, mealsPerDay);
}

// Food Diary audit 2026-10-16, item 1 (data wrong): the edit sheet works from
// the ENTRY's own figures, never the food's current ones. Editing a custom
// food's energy (or a refreshed library food) used to re-price every old
// entry the moment it was opened and saved, even for a meal or note change.
// The per-100 g figures come from the entry (each figure over its grams);
// the current food supplies only what is not a figure: its name, brand,
// source, named serving and portions (and the per-food extras the "More"
// row shows). Both field spellings are set so no current figure leaks
// through scaleMacros' fallback key.
export function editFoodFromEntry(entry, currentFood) {
  const q = Number(entry?.quantity_g);
  const per100 = (v) => (q > 0 && v != null && Number.isFinite(Number(v)) ? (Number(v) / q) * 100 : null);
  const kcal = per100(entry?.kcal) ?? 0;
  const protein = per100(entry?.protein_g) ?? 0;
  const carbs = per100(entry?.carbs_g) ?? 0;
  const fat = per100(entry?.fat_g) ?? 0;
  const fibre = per100(entry?.fibre_g);
  // A recipe's serving is restated on the entry's own basis, so "1 serving"
  // in the sheet is one serving's energy whether the entry was priced on the
  // raw or the cooked weight (founder ruling 2026-10-16, cooked weight).
  const recipeServingG = recipeServingGOnEntryBasis(entry, currentFood);
  return {
    ...(currentFood ?? { name: friendlyFoodName(entry), brand: null, source: null }),
    ...(recipeServingG ? { serving_g: recipeServingG } : {}),
    kcal_100g: kcal, kcal100g: kcal,
    protein_100g: protein, protein100g: protein,
    carbs_100g: carbs, carbs100g: carbs,
    fat_100g: fat, fat100g: fat,
    fibre_100g: fibre, fibre100g: fibre,
  };
}


export default function DiaryScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): until coaching is set up the Nutrition tab shows only the setup
  // card. Every hook still runs; the card view is returned after the last one,
  // and the data effects below stand down so nothing is read or written.
  const coachingSetUp = useCoachingSetUp();
  const {
    user, calorieBank, sex, energyUnit, healthConsent, periWorkoutSlots, scoffScore,
    dietPreference, mealPlanExcludeFoods, mealPlanExcludeTags,
  } = useAppStore(useShallow((s) => ({
    user: s.user,
    calorieBank: s.userProfile?.calorieBank ?? null,
    sex: s.userProfile?.sex ?? null,
    scoffScore: s.userProfile?.scoffScore,
    energyUnit: s.accessibility?.energyUnit ?? 'kcal',
    // F4: the Article 9 consent the own-targets door and save both require (strict true, never defaulted).
    healthConsent: s.healthConsent,
    // Pre/Post-workout meal cards are opt-in (off by default, 2026-07-11
    // fix): the same "Around training" preference the meal-plan generator
    // already gates on (MealPlanScreen.js), so one toggle controls both.
    periWorkoutSlots: !!s.userProfile?.mealPlanPeriWorkout,
    // Phase 2 (founder must-fix #6): the curated-meal suggestion for an empty
    // pre/post-workout slot needs the same diet + exclusion inputs the
    // FoodSearchScreen "Suggested" tab already uses.
    dietPreference: s.userProfile?.dietPreference ?? 'omnivore',
    mealPlanExcludeFoods: s.userProfile?.mealPlanExcludeFoods,
    mealPlanExcludeTags: s.userProfile?.mealPlanExcludeTags,
  })));
  const setCalorieBank = useAppStore((s) => s.setCalorieBank);
  const userId = user?.id;
  const toast = useToast();
  // CP-10 batch E (2026-07-10): live theme (src/hooks/useTheme.js). This
  // screen renders its rows via plain .map() inside a ScrollView (no
  // FlatList/FlashList/SectionList), so an unmemoised call matches
  // AddCustomFoodScreen's/FoodInsightsScreen's own precedent (batch D/E).
  const t = useTheme();
  // N7 (LOC-1074): the day pager is one row at every text size; the glyph beside the date grows with the text.
  const { fontScale: pagerFontScale } = useWindowDimensions();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  // COMP-004's "Your trend" card was removed from the Diary (founder decision
  // 2026-06-16: a weight trend has nothing to do with the food diary). The
  // card still hosts on Progress/Analytics and the Home strip tap-through;
  // only the Diary mount is gone.

  const [selectedDate, setSelectedDate] = useState(() => {
    const paramDate = route?.params?.date;
    return isValidDayKey(paramDate) ? paramDate : isoDate(new Date());
  });
  // Diary is DiaryTab's root screen, so it stays mounted across tab
  // switches; a diary-day link/notification tapped while it's already
  // focused updates route.params on the existing instance rather than
  // remounting it, so the initializer above alone would miss it. Ignores an
  // absent/invalid date (leaves the current selection alone), never crashes.
  useEffect(() => {
    const paramDate = route?.params?.date;
    if (isValidDayKey(paramDate) && paramDate !== selectedDate) {
      setSelectedDate(paramDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.params?.date]);
  // The tab stays mounted overnight. A screen that was showing "today" when it
  // was last seen moves to the new today on the next focus or foreground, so
  // food is never logged to yesterday by accident. A day the person chose (any
  // other date) stays put.
  const todaySeenRef = useRef(isoDate(new Date()));
  useEffect(() => { todaySeenRef.current = isoDate(new Date()); }, [selectedDate]);
  // The calendar day last drawn: a chosen day's "Yesterday" or "Tomorrow" changes with it.
  const [, setCalendarDay] = useState(() => isoDate(new Date()));
  const rollOver = useCallback(() => {
    const today = isoDate(new Date());
    const seen = todaySeenRef.current;
    todaySeenRef.current = today;
    setCalendarDay(today);
    if (seen !== today) setSelectedDate((day) => (day === seen ? today : day));
  }, []);
  // Midnight can also pass with the screen on and this tab open.
  useLocalDayChange(rollOver);
  useFocusEffect(useCallback(() => {
    rollOver();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') rollOver(); });
    return () => { sub?.remove?.(); };
  }, [rollOver]));
  const [entries, setEntries] = useState([]);
  // Whether the first load for the current day has resolved. Until then we show
  // a skeleton instead of the empty state, so a day that DOES have food never
  // flashes "Nothing logged yet" before it paints (food review U-M7).
  const [loaded, setLoaded] = useState(false);
  useScreenReady('Diary', loaded);
  // EP-07/UI-02 (Codex end-user-polish audit): whether the MOST RECENT load()
  // attempt for the day in view failed. A failed load never wipes whatever
  // was already on screen (see the catch branch in load() below); it only
  // flips this flag so the render layer can show a retryable error state
  // instead of either a permanent skeleton or a false "nothing logged" empty
  // state. Reset to false on the next successful load.
  const [loadError, setLoadError] = useState(false);
  const [rollup, setRollup] = useState(null);
  const [waterMl, setWaterMl] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [storedTargets, setTargets] = useState(null);
  // F4-1 (R7): an own-marked row under a set-up profile is no targets here, never coached ones.
  const targets = useMemo(() => (coachingSetUp && isOwnMarked(storedTargets) ? null : storedTargets), [coachingSetUp, storedTargets]);
  // Open ED-pattern flag disables calorie banking (CB-1 safety carve-out).
  const [syncReadAt, setSyncReadAt] = useState(null);
  // Only the phone that syncs knows which health store the rows came through.
  const [thisPhoneSyncs, setThisPhoneSyncs] = useState(false);
  // The tracker some phone is following, or null.
  const [followed, setFollowed] = useState(null);
  // A sync stamps its time after writing its rows, so the time is read again
  // when a run finishes. A phone that has stopped syncing says no time.
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    // eslint-disable-next-line global-require
    const unsubscribe = require('../lib/food/trackerSync').onTrackerSyncChange(() => {
      // eslint-disable-next-line global-require
      require('../lib/food/trackerSync/store').getState(userId)
        .then((state) => {
          if (!active) return;
          setSyncReadAt(state?.connected === 1 ? state.last_sync_at ?? null : null);
          setThisPhoneSyncs(state?.connected === 1);
        })
        .catch((e) => { logError('DiaryScreen.syncReadAt', e, { userId }); });
    });
    return () => { active = false; unsubscribe(); };
  }, [userId]);
  const [loadedFlagOpen, setEdFlagOpen] = useState(false);
  // Item 42: anything raised since the last load() withholds on this render.
  const raised = useRaisedSafety(userId);
  const edFlagOpen = loadedFlagOpen || raised.edFlag;
  // s2 / F-256 (owner answer 11 Dec 2026): calm mode also closes banking, as
  // it already closes the meal-reminder offer. Fails CLOSED on a read error.
  const [calmOn, setCalmOn] = useState(false);
  // s2 / F-257 (owner answer 11 Dec 2026, superseding D75 for these states):
  // the day's calorie and macro figures (the panel's ring and numbers, each
  // meal's subtotal, each food's figures) are withheld under the wider chain
  // (calm, a positive SCOFF score, an open flag, a failed read). Starts
  // withheld, so nothing is drawn before the reads resolve (fail CLOSED).
  const [loadedWithheld, setFiguresWithheld] = useState(true);
  const figuresWithheld = loadedWithheld || raised.scoff || raised.edFlag;
  // No bank while no deficit may be set (deficitHold.js): its other days would fall under the held target. Held until read.
  const [deficitHold, setDeficitHold] = useState({ reason: 'not_read', known: null });
  const weightReadOff = useWeightReadOff();
  const deficitHeld = deficitHold.reason || (weightReadOff ? 'pregnancy' : null);
  const [bankSheetVisible, setBankSheetVisible] = useState(false);
  // The safe per-day floor banking must never breach: max(sex floor, FFM floor)
  // (CB-1 blueprint line 90). Computed on load from latest weight + body comp.
  const [floorKcal, setFloorKcal] = useState(() => safeDayFloorKcal({ sex }));
  // D138 item 2: yesterday's rows, kept so an empty meal can offer to copy
  // just THAT meal across ("Yesterday's <meal>"). One conditional read in
  // load(), never a second query.
  const [yesterdayEntries, setYesterdayEntries] = useState([]);
  // The slot ladder currently on screen, for load()'s "is any meal empty?"
  // test. A ref, not a dep: adding mealSlots to load() would rebuild it (and
  // re-fire the focus effect) every time "Add meal" is tapped.
  const mealSlotKeysRef = useRef([]);
  // Audit item 6 (coach receipt chip): the latest coach output, read only for
  // Pro (free never reaches CoachOutputScreen so never has an applied
  // adjustment to point at). Used solely to detect a recent coach-applied
  // calorie/diet-break change and link to the exact week's receipt; nothing
  // else on this screen reads it.
  const [latestCoachOutput, setLatestCoachOutput] = useState(null);

  // BUG-1 (elite audit 2026-07-04): the day-load had no in-flight guard, so
  // rapid date navigation (or a focus-triggered load landing mid-flight)
  // could put two loads for different days in flight at once; whichever
  // resolved LAST used to win regardless of which day it was for, briefly
  // painting a stale day's calories/entries under the newer, currently-
  // selected date. loadGuardRef hands out a token per load() call; a load
  // only commits its result if it is still the most recently started one
  // when its awaits settle, so a slower stale request is silently dropped.
  const loadGuardRef = useRef(null);
  if (!loadGuardRef.current) loadGuardRef.current = createRaceGuard();

  const load = useCallback(async () => {
    if (!userId) return;
    const loadToken = loadGuardRef.current.next();
    // EP-07/UI-02: the whole body is now wrapped so a core read's rejection
    // can never leave `loaded` stuck at false (the old endless-skeleton bug)
    // nor pass silently while the day still shows stale/no data. A caught
    // failure never wipes entries/rollup/etc already on screen (see catch
    // below); only the try's own success path commits fresh values.
    try {
      const [es, r, w, targetsRow, edFlag, bodyWeight, bodyComp, coachOut, calmRaw] = await Promise.all([
        getFoodEntriesForDay(userId, selectedDate),
        getRollupForDay(userId, selectedDate),
        getWater(userId, selectedDate),
        getNutritionTargets(userId),
        // ED-safety, fail CLOSED: a transient flag read maps to the truthy
        // 'read_failed' sentinel (setEdFlagOpen(!!edFlag) below), so the banking
        // carve-out stays DISABLED at a possibly-flagged user rather than opening
        // on a read error.
        getOpenEdPatternFlag(userId).catch(() => 'read_failed'),
        getLatestBodyWeight(userId).catch(() => null),
        getLatestBodyComposition(userId).catch(() => null),
        // Audit item 6: best-effort. A read failure just hides the "Targets
        // updated" chip, it never blocks the rest of the diary load.
        getLatestCoachOutput(userId).catch(() => null),
        AsyncStorage.getItem(WELLBEING_KEY).catch(() => 'read_failed'),
      ]);
      // A newer load has started since this one began; drop this stale result
      // before doing any more work with it (never mind committing it).
      if (!loadGuardRef.current.isCurrent(loadToken)) return;
      // Safe banking floor = max(sex floor, FFM floor). FFM floor needs a body
      // weight; when present we use the engine's own computeFFMFloor (with body
      // fat if logged, else its sex-based fallback), matching the coach's RED-S
      // floor. No weight -> sex floor alone.
      let floor = safeDayFloorKcal({ sex });
      if (bodyWeight?.weightKg > 0) {
        try {
          const ffm = computeFFMFloor(bodyWeight.weightKg, {
            bodyFatPercent: bodyComp?.bodyFatPercent ?? null,
            bodyFatSource: bodyComp?.bodyFatSource ?? null,
            sex,
          });
          floor = safeDayFloorKcal({ sex, ffmFloorKcal: ffm?.floorKcal });
        } catch (_) { /* keep sex floor */ }
      }
      // D138 item 5: yesterday's entries are only READ when this day can
      // actually use them - any visible meal is empty (the per-meal
      // "Yesterday's <meal>" chip; an empty day is every meal empty). A day
      // with every meal already filled pays nothing for a fetch it cannot
      // show.
      // mealSlotKeysRef carries the currently rendered slot ladder (assigned
      // during render below).
      const loggedSlotKeys = new Set((es ?? []).map((e) => e.meal_slot));
      const needYesterday = (es ?? []).length === 0
        || (mealSlotKeysRef.current ?? []).some((k) => !loggedSlotKeys.has(k));
      // Resolve every entry's actual food name + brand from the foods /
      // custom_foods tables in ONE batched read (D138 item 6; food_entries
      // denormalises macros at log time but NOT the name, so without this
      // enrichment the row falls through to a generic "Food" label).
      const [foodMap, yEntries, syncFacts, followed, syncState, hold] = await Promise.all([
        resolveRefsBatched(userId, (es ?? []).map((e) => e.food_ref)).catch((e) => { logError('DiaryScreen.resolveRefs', e, { userId }); return new Map(); }),
        needYesterday
          ? getFoodEntriesForDay(userId, shiftDate(selectedDate, -1)).catch(() => [])
          : Promise.resolve([]),
        // Tracker sync: which synced rows came without macros. Read only on a
        // day that holds one; a failed read just drops "calories only".
        (es ?? []).some((e) => isSyncRef(e.food_ref))
          // eslint-disable-next-line global-require
          ? require('../lib/food/trackerSync/store').getSyncRowFacts(userId, selectedDate).catch(() => null)
          : Promise.resolve(null),
        // The tracker some phone follows: its rows are changed there, not here, and yesterday's are not copied.
        needYesterday || (es ?? []).some((e) => isSyncRef(e.food_ref))
          // eslint-disable-next-line global-require
          ? require('../lib/food/trackerSync/shared').followedTracker(userId)
          : Promise.resolve(null),
        // When this phone last read the tracker. A failed read just leaves the time out.
        (es ?? []).some((e) => isSyncRef(e.food_ref))
          // eslint-disable-next-line global-require
          ? Promise.resolve().then(() => require('../lib/food/trackerSync/store').getState(userId)).catch(() => null)
          : Promise.resolve(null),
        // Whether a deficit may be set for this person at all: a bank may not while one may not. A failed read closes it.
        readDeficitHold(userId, { targets: targetsRow }).catch(() => null),
      ]);
      const enriched = (es ?? []).map((entry) => {
        const food = foodMap?.get?.(entry.food_ref) ?? null;
        return {
          ...entry,
          _name: food?.name ?? null,
          _brand: food?.brand ?? null,
          // A recipe's amount in servings when its grams are not grams of
          // the cooked dish (founder ruling 2026-10-16, cooked weight).
          _portion: recipeEntryPortion(entry, food),
          _macrosKnown: syncFacts?.get(entry.id)?.macrosKnown,
          _synced: followed != null && trackerOfRef(entry.food_ref) === followed,
        };
      });
      // Check again: the enrichment await above is itself a second point where
      // a newer load could have started and already committed its own result.
      if (!loadGuardRef.current.isCurrent(loadToken)) return;
      setEntries(enriched);
      // Only a phone that is still syncing has a time worth saying.
      setSyncReadAt(syncState?.connected === 1 ? syncState.last_sync_at ?? null : null);
      setThisPhoneSyncs(syncState?.connected === 1);
      setFollowed(followed);
      setRollup(r);
      setWaterMl(w);
      setTargets(targetsRow);
      setEdFlagOpen(!!edFlag);
      setCalmOn(calmRaw === 'read_failed' || isCalm(calmRaw));
      setFiguresWithheld(withholdsFiguresWiderChain(deriveSafetyState({ mode: calmRaw, edFlag, scoffScore })));
      setFloorKcal(floor);
      // Only meaningful when the fetch actually ran (see needYesterday).
      setYesterdayEntries(yEntries ?? []);
      setDeficitHold(hold ?? { reason: 'read_failed', known: null });
      setLatestCoachOutput(coachOut ?? null);
      setLoadError(false);
    } catch (e) {
      // A stale (superseded) load failing is not news; only report/commit the
      // error for the load that is still the current one for this screen.
      if (loadGuardRef.current.isCurrent(loadToken)) {
        logError('DiaryScreen.load', e, { userId, selectedDate });
        setLoadError(true);
      }
    } finally {
      // Always settle `loaded`, success or failure, so a rejected read can
      // never leave the skeleton spinning forever (EP-07/UI-02).
      if (loadGuardRef.current.isCurrent(loadToken)) setLoaded(true);
    }
  }, [userId, selectedDate, sex, scoffScore]);

  // The refresh after a write. A toast's Undo, or a write still finishing, can outlive the day it began on: the `load`
  // it closed over reads THAT day and, being the newest call, would win the race guard and paint it under the date now
  // in view. This always runs the latest render's load, so whatever is refreshed is the day the person is looking at.
  const loadRef = useRef(load);
  loadRef.current = load;
  const loadInView = useCallback(() => loadRef.current(), []);

  // D230 R17, "load once, update in place". After a SINGLE-entry write (a usual
  // chip, a swipe delete and its Undo, the edit sheet's save) the rows and the
  // day's rollup on screen are updated from the write's own result, then ONE
  // load() runs in the background (never awaited) to reconcile. The bulk
  // paths and a date change keep the full awaited load(). `rowsRef` mirrors
  // what is on screen so two quick writes chain; a write for a day that is no
  // longer in view is not painted onto the day that is (the reconcile load
  // reads the day in view anyway). The rollup is the same plain sum the
  // database stores (diaryInPlace.rollupFromEntries).
  const rowsRef = useRef({ entries: [], date: selectedDate });
  rowsRef.current.entries = entries;
  rowsRef.current.date = selectedDate;
  const applyInPlace = useCallback((day, edit) => {
    const cur = rowsRef.current;
    if (day !== cur.date) return;
    const next = edit(cur.entries);
    cur.entries = next;
    setEntries(next);
    setRollup((prev) => rollupFromEntries(next, { userId, entryDate: day, base: prev }));
  }, [userId]);
  const reconcileInBackground = useCallback(() => {
    loadInView().catch(() => {}); // best-effort reconcile; load() reports its own failure
  }, [loadInView]);

  // Food Diary audit 2026-10-16, item 4: a write made elsewhere (the add
  // screen's Undo pressed after it closed, an import, a sync pull) changes a
  // day this screen shows without this screen knowing, so a deleted row stayed
  // on the Diary. The food lane's change feed (food/db.js
  // subscribeDiaryChanges, { userId, dates }) is answered for the day in view
  // and the day before it (whose rows feed "Yesterday's <meal>") with the
  // existing background reconcile, debounced so a burst of writes reloads
  // once. Unsubscribed on unmount. The latest day and reconcile are read
  // through a ref, so the subscription is made once per person.
  const changeFeedRef = useRef({ date: selectedDate, reconcile: reconcileInBackground });
  changeFeedRef.current.date = selectedDate;
  changeFeedRef.current.reconcile = reconcileInBackground;
  useEffect(() => {
    if (!userId || typeof subscribeDiaryChanges !== 'function') return undefined;
    let timer = null;
    let unsubscribe = null;
    try {
      unsubscribe = subscribeDiaryChanges((event) => {
        if (event?.userId && event.userId !== userId) return;
        const day = changeFeedRef.current.date;
        const dates = Array.isArray(event?.dates) ? event.dates : null;
        // No dates named: the write could touch any day, so answer it.
        if (dates && !dates.includes(day) && !dates.includes(shiftDate(day, -1))) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => { timer = null; changeFeedRef.current.reconcile(); }, DIARY_CHANGE_DEBOUNCE_MS);
      });
    } catch (e) {
      logError('DiaryScreen.subscribeDiaryChanges', e, {});
    }
    return () => {
      if (timer) clearTimeout(timer);
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [userId]);

  // Planned scaffolding from a meal plan (adherence model): shown on the one
  // planned-meals line (D231) so it counts towards adherence only once the
  // user says they ate it. "Mark all eaten" flips the day's planned meals to
  // actuals; "Clear" discards them. Future days only offer Clear (you can't
  // have eaten yet).
  // Count distinct planned MEALS (meal slots), not individual food items. A
  // day plan is ~6 meals of several foods each, so counting entries made the
  // line read "20 planned meals" for a single planned day (QA 2026-06-16).
  // deriveDiaryDayViewModel's readOnly option is a lib API outside this
  // screen's lane; Volyume is fully free, so it is always false here.
  const { viewEntries, plannedCount, plannedTotals } = useMemo(
    () => deriveDiaryDayViewModel(entries, { readOnly: false }),
    [entries],
  );
  const isFutureDay = selectedDate > isoDate(new Date());

  const confirmingPlannedRef = useRef(false); // one allergen ask at a time, however fast the taps
  const handleConfirmPlanned = useCallback(async () => {
    if (!userId || confirmingPlannedRef.current) return;
    confirmingPlannedRef.current = true;
    try {
      // The toast counts MEALS (slots), as the planned-meals line does, not
      // the rows the write changed: one meal of three foods is "1 planned
      // meal", not 3.
      // plannedCount is read before the confirm; n (rows) still gates the rest.
      const mealsConfirmed = Math.max(1, plannedCount);
      // LOC-1207 (F-260): planned food becomes logged food here, so the allergen check applies.
      if (!(await confirmPlannedBeforeEating(userId, selectedDate, mealPlanExcludeTags))) return;
      const n = await confirmPlannedDay(userId, selectedDate);
      await loadInView();
      if (n > 0) trackPlannedConfirmed('day', n);
      toast.show(n > 0 ? `${mealsConfirmed} planned ${plural(mealsConfirmed, 'meal')} marked as eaten.` : 'Nothing to confirm.', { variant: n > 0 ? 'success' : 'info' });
    } catch (e) {
      logError('DiaryScreen.confirmPlannedDay', e, { userId, plannedCount });
      toast.show('Your planned meals were not marked as eaten. Try again in a moment.', { variant: 'error' });
    } finally {
      confirmingPlannedRef.current = false;
    }
  }, [userId, selectedDate, plannedCount, loadInView, toast, mealPlanExcludeTags]);

  // Food audit item 1 ("mark planned meal eaten", one tap): confirm just ONE
  // meal's planned rows, not the whole day, so staging a plan into the diary
  // does not force an all-or-nothing choice. Same real write path as the
  // day-level confirm (confirmPlannedDay -> is_planned 1->0), scoped to a
  // meal_slot; MealSection only renders the button when that slot actually
  // holds planned rows.
  const handleConfirmPlannedSlot = useCallback(async (slotKey) => {
    if (!userId || !slotKey || confirmingPlannedRef.current) return;
    confirmingPlannedRef.current = true;
    try {
      if (!(await confirmPlannedBeforeEating(userId, selectedDate, mealPlanExcludeTags, { mealSlot: slotKey }))) return;
      const n = await confirmPlannedDay(userId, selectedDate, slotKey);
      await loadInView();
      if (n > 0) {
        trackPlannedConfirmed('meal', n);
        toast.show('Marked as eaten.', { variant: 'success' });
      }
    } catch (e) {
      logError('DiaryScreen.confirmPlannedSlot', e, { userId, slotKey });
      toast.show('That meal was not marked as eaten. Try again in a moment.', { variant: 'error' });
    } finally {
      confirmingPlannedRef.current = false;
    }
  }, [userId, selectedDate, loadInView, toast, mealPlanExcludeTags]);

  // One planned food, eaten: the flat list has no meal to mark, so each planned row carries the button. The food keeps its
  // place, and Undo plans it again.
  const handleConfirmPlannedFood = useCallback(async (entry) => {
    if (!userId || !entry?.id || confirmingPlannedRef.current) return;
    confirmingPlannedRef.current = true;
    try {
      // LOC-1207 (F-260): planned food becomes logged food here, so the allergen check applies.
      if (!(await confirmItemsBeforeLogging(userId, [entry], mealPlanExcludeTags))) return;
      const done = await confirmPlannedEntry(userId, entry.id);
      await loadInView();
      if (!done) return;
      trackPlannedConfirmed('meal', 1);
      const key = entryToastKey(entry.id);
      toast.hide?.(key);
      toast.show(`${friendlyFoodName(entry)} marked as eaten.`, {
        variant: 'undo',
        key,
        action: {
          label: 'Undo',
          onPress: async () => {
            try {
              await unconfirmPlannedEntry(userId, entry.id);
            } catch (e) {
              logError('DiaryScreen.undoConfirmPlannedFood', e, { userId });
              toast.show('That food is still marked as eaten. Try again in a moment.', { variant: 'error' });
              return;
            }
            await loadInView();
          },
        },
      });
    } catch (e) {
      logError('DiaryScreen.confirmPlannedFood', e, { userId });
      toast.show('That food was not marked as eaten. Try again in a moment.', { variant: 'error' });
    } finally {
      confirmingPlannedRef.current = false;
    }
  }, [userId, loadInView, toast, mealPlanExcludeTags]);

  // A copy's one Undo, whichever copy it was. A copied food changed since is the person's own by then, so it stays.
  const undoCopied = useCallback(async (copied) => {
    try {
      const kept = await undoCopy(userId, copied);
      if (kept > 0) toast.show(`${kept} ${plural(kept, 'food')} you changed ${kept === 1 ? 'was' : 'were'} kept.`, { variant: 'info' });
    } catch (e) {
      logError('DiaryScreen.undoCopy', e, { userId, count: copied.length });
      toast.show('The copied foods were not removed. Try again in a moment.', { variant: 'error' });
      return;
    }
    await loadInView();
  }, [userId, loadInView, toast]);

  const handleClearPlanned = useCallback(async () => {
    if (!userId) return;
    try {
      await clearPlannedDay(userId, selectedDate);
      await loadInView();
      toast.show('Planned meals cleared.', { variant: 'info' });
    } catch (e) {
      logError('DiaryScreen.clearPlanned', e, { userId });
      toast.show('Your planned meals were not cleared. Try again in a moment.', { variant: 'error' });
    }
  }, [userId, selectedDate, loadInView, toast]);

  // Calorie banking (CB-1) availability: disabled when the target was
  // floored/compressed or an ED-pattern flag is open. (The carb-cycle and
  // refeed carve-outs went with those features under the one-daily-truth law,
  // Campaign 17A: banking is now the ONLY thing that moves a single day, so
  // there is nothing left for it to collide with.) This single gate governs
  // BOTH whether the control appears AND whether a persisted bank is allowed
  // to display, so a stale bank can never apply once a carve-out closes
  // banking (review fix #2).
  // R23 (LOC-1201): the one gate Today's remaining figure also uses.
  // s2 / F-257 sweep: the wider chain (a positive SCOFF score too) also
  // closes it, as it withholds the day's figures.
  // F4-1c: a person's own typed targets are not an engine target, so the bank (and the "Higher-calorie day" door it
  // gates) stays closed until coaching is set up, exactly as before own targets existed.
  const bankingAvailable = coachingSetUp && bankingAvailableFor(targets, { edFlagOpen, calmOn, figuresWithheld, deficitHeld });

  // The banked delta to show for the day in view. Zero unless banking is
  // currently allowed, even if a bank is still persisted.
  const bankedDelta = useMemo(
    () => displayBankedDelta({
      bankingAvailable, calorieBank, dayKey: selectedDate,
      baseTargetKcal: targets?.targetKcal ?? null, floorKcal,
    }),
    [bankingAvailable, calorieBank, selectedDate, targets?.targetKcal, floorKcal],
  );

  // The effective macro target for the day: the stored nutrition target,
  // unless the athlete has banked calories onto (or off) this day themselves.
  // ONE DAILY TRUTH (Campaign 17A) - nothing else moves it.
  const effectiveTargets = useMemo(
    () => resolveEffectiveTargets(targets, { bankedDelta }),
    [targets, bankedDelta],
  );

  const dayTypeChip = dayTypeLabel({ bankedDelta, purpose: bankPurpose(calorieBank) });

  // F4-1: the targets the summary may use. Set up: the stored row as always. Not set up: only the person's own row.
  const surfaceTargets = targetsForSurface(effectiveTargets, { coachingSetUp });
  const hasOwnTargets = !coachingSetUp && isOwnTargetsRow(targets);
  // The door is never drawn under a withhold, without the Article 9 consent, or once coaching is set up.
  const ownDoor = ownTargetsDoorAvailable({ coachingSetUp, figuresWithheld, healthConsent, loaded });
  const [ownSheetOpen, setOwnSheetOpen] = useState(false);
  const saveOwn = useCallback(async ({ kcal, proteinG }) => {
    // Re-checked at the moment of the write, from the live store: consent, the withhold and the floor.
    const live = useAppStore.getState();
    if (!userId || live.healthConsent !== true || figuresWithheld || coachingSetUp) return;
    if (!(kcal >= floorKcal)) return;
    try {
      await saveNutritionTargets(userId, ownTargetsToRow({ kcal, proteinG, gdprConsented: live.healthConsent === true }));
      await enforceDeficitHold(userId); // under 18 or a low BMI: a typed deficit goes up before the day is read again
      setOwnSheetOpen(false);
      await loadInView();
      toast.show('Targets saved.', { variant: 'success' });
    } catch (e) {
      logError('DiaryScreen.saveOwnTargets', e, { userId });
      toast.show('Your targets were not saved. Try again in a moment.', { variant: 'error' });
    }
  }, [userId, figuresWithheld, coachingSetUp, floorKcal, loadInView, toast]);
  const removeOwn = useCallback(async () => {
    if (!userId || !isOwnTargetsRow(targets)) return;
    const previous = targets;
    try {
      await saveNutritionTargets(userId, clearedOwnTargetsRow(previous));
      setOwnSheetOpen(false);
      await loadInView();
      toast.show('Targets removed.', {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: async () => {
            try {
              await saveNutritionTargets(userId, ownTargetsToRow({
                kcal: Number(previous.targetKcal), proteinG: Number(previous.proteinG) > 0 ? Number(previous.proteinG) : null,
                gdprConsented: useAppStore.getState().healthConsent === true,
              }));
              await enforceDeficitHold(userId);
            } catch (e) { logError('DiaryScreen.undoRemoveOwnTargets', e, { userId }); }
            loadInView();
          },
        },
      });
    } catch (e) {
      logError('DiaryScreen.removeOwnTargets', e, { userId });
      toast.show('Your targets were not removed. Try again in a moment.', { variant: 'error' });
    }
  }, [userId, targets, loadInView, toast]);

  // Audit item 6 (coach receipt chip, size S): a quiet "Targets updated" link
  // shown ONLY when the COACH itself changed the calorie target recently, so
  // it never mis-attributes a self-made edit (Nutrition Targets screen,
  // ProGoalSetup) to the coach. `appliedAdjustments` is only ever written by
  // CoachOutputScreen's confirm-then-apply handlers (markApplied in
  // coachApply.js), so its presence IS the receipt: tapping the chip opens
  // that exact week's decision, the real "why", not a guess. No new
  // explanation engine, no new persistence, this reads the same coach_outputs
  // row YouScreen already reads via getLatestCoachOutput.
  const coachTargetsChange = latestCoachOutput?.appliedAdjustments?.calories
    ?? latestCoachOutput?.appliedAdjustments?.dietBreakReturn
    ?? latestCoachOutput?.appliedAdjustments?.dietBreak
    ?? null;
  const targetsChangedRecently = !!coachTargetsChange?.appliedAt
    && (Date.now() - coachTargetsChange.appliedAt) < TARGETS_CHANGED_WINDOW_MS;

  // Banking handlers (CB-1). bankingAvailable is computed above (governs the
  // control AND any persisted bank's display).
  const weekDates = useMemo(() => weekDatesMon(selectedDate), [selectedDate]);
  const selectedDateDetail = useMemo(() => {
    // F-268: one short date format, "Thu 17 Sep" (diaryDates.shortDateLabel).
    return shortDateLabel(selectedDate);
  }, [selectedDate]);
  const bankActiveThisWeek = bankHigherDays(calorieBank).some((d) => weekDates.includes(d));
  // Founder ruling 2026-10-16 (food audit): a new bank uses today and the rest
  // of the week only. Days already gone keep the target they had.
  const todayKey = isoDate(new Date());
  const bankDays = useMemo(() => bankableDays(weekDates, todayKey), [weekDates, todayKey]);
  const bankDefaultDay = bankDays.includes(selectedDate) ? selectedDate : (bankDays[0] ?? selectedDate);

  // Founder order 2026-09-22/23: the "Training days" FeatureRow's sub
  // line is state-aware, so it names the real planned day rather than
  // repeating a static instruction. bankActiveThisWeek (above) is the SAME
  // gate CalorieBankSheet's own existingBank prop uses, so this reads the
  // identical "planned, for THIS week" state, never a stale bank from a
  // week that has since passed. Full weekday name ("Saturday"), same
  // defensive NaN fallback shape as selectedDateDetail above.
  const bankedDayLabel = useMemo(() => {
    const d = parseLocalDay(calorieBank?.bigDayKey);
    if (Number.isNaN(d.getTime())) return calorieBank?.bigDayKey ?? '';
    return d.toLocaleDateString('en-GB', { weekday: 'long' });
  }, [calorieBank]);
  let bankingRowSub = 'Eat more on the days you train, or plan one higher-calorie day. Your weekly total stays the same.';
  if (bankActiveThisWeek) {
    bankingRowSub = bankPurpose(calorieBank) === 'training'
      ? `Training days this week: ${listDayLabels(bankHigherDays(calorieBank).map(weekdayShort))}.`
      : `Planned for ${bankedDayLabel}. Your weekly total stays the same.`;
  }

  const applyBank = useCallback(async (bank) => {
        // CB-1b: move the planned FOOD to match the new per-day targets, not just the
    // target number. The food rewrite is the write boundary: a failed rewrite
    // must not leave an applied target whose visible meals still describe the
    // ordinary week.
    const forTraining = bankPurpose(bank) === 'training';
    let perDayChanges = [];
    try {
      const res = await resyncBankedPlannedFood(userId, {
        perDayDeltaKcal: bank?.perDayDeltaKcal, floorKcal,
      });
      perDayChanges = res.perDayChanges || [];
    } catch (e) {
      logError('DiaryScreen.planBank', e, { userId });
      toast.show(forTraining
        ? 'Your training days were not set. Nothing has changed. Try again in a moment.'
        : 'Your higher-calorie day was not planned. Nothing has changed. Try again in a moment.', { variant: 'error' });
      return;
    }
    // Planning again part-way through a week: the days already gone keep the
    // target they had (both rule lists promise it). The food rewrite above and
    // the receipt below are for the new plan, which is today onwards.
    await setCalorieBank(withEarlierDaysKept(bank, calorieBank, todayKey));
    setBankSheetVisible(false);
    await loadInView();
    // Campaign 17B job 6: lead with the plain fact, in ACTUAL values, before
    // the per-day detail. "You have moved 300 calories to Saturday. Your
    // weekly total has not changed."
    const bigLabel = friendlyDate(bank?.bigDayKey);
    const setLine = forTraining
      ? 'Training days set. Your weekly total stays the same.'
      : 'Higher-calorie day planned. Your weekly total stays the same.';
    if (numbersHiddenIn(useAppStore.getState())) {
      toast.show(setLine, { variant: 'success' });
      return;
    }
    const headline = forTraining
      ? trainingHeadline({
        deltaKcal: bank?.perDayDeltaKcal?.[bank?.bigDayKey],
        dayLabels: bankHigherDays(bank).map((d) => friendlyDate(d)),
        restDays: Object.values(bank?.perDayDeltaKcal || {}).filter((v) => v < 0).length,
      })
      : bankHeadline({
        deltaKcal: bank?.perDayDeltaKcal?.[bank?.bigDayKey],
        dayLabel: bigLabel,
        otherDays: Object.keys(bank?.perDayDeltaKcal || {}).length - 1,
      });
    if (perDayChanges.length > 0) {
      const lines = perDayChanges.map(({ dayKey, change }) => {
        const n = buildPlanEditNarration(change, { register: 'supportive' });
        const detail = (n.edits && n.edits.length) ? n.edits.join(' ') : (n.body || '');
        return `${friendlyDate(dayKey)}: ${detail}`.trim();
      });
      appAlert(
        'Your week has been adjusted',
        [headline, forTraining ? trainingPlanLine() : bankPlanLine(bigLabel), '', lines.join('\n\n'), '', 'Change anything you like.']
          .filter((x) => x !== null && x !== undefined).join('\n'),
        [{ text: 'OK' }],
      );
    } else if (headline) {
      appAlert('Your week has been adjusted', headline, [{ text: 'OK' }]);
    } else {
      toast.show(setLine, { variant: 'success' });
    }
  }, [setCalorieBank, toast, userId, floorKcal, loadInView, calorieBank, todayKey]);

  const clearBank = useCallback(async () => {
        // Restore the original (un-banked) planned food before clearing the bank.
    const forTraining = bankPurpose(calorieBank) === 'training';
    try {
      await restoreUnbankedPlannedFood(userId, { perDayDeltaKcal: calorieBank?.perDayDeltaKcal });
    } catch (e) {
      logError('DiaryScreen.clearBank', e, { userId });
      toast.show(forTraining
        ? 'Your training days were not cleared. They are still set. Try again in a moment.'
        : 'Your higher-calorie day was not undone. It is still planned. Try again in a moment.', { variant: 'error' });
      return;
    }
    await setCalorieBank(null);
    setBankSheetVisible(false);
    await loadInView();
    toast.show(forTraining
      ? 'Training days cleared. Every day is back to the same target.'
      : 'Higher-calorie day cleared.', { variant: 'info' });
  }, [setCalorieBank, toast, userId, calorieBank, loadInView]);

  // Founder ruling 2026-10-16 (food audit): when the daily target changes so
  // that a planned bank would put any of its days below the safe floor, the
  // bank is cancelled, every day goes back to the same target, and a calm line
  // says why. displayBankedDelta already refuses to SHOW the breaching bank,
  // so the floor holds on screen even if this cancel fails; the ref keeps it
  // to one attempt per stored bank.
  const bankCancelRef = useRef(null);
  useEffect(() => {
    if (!coachingSetUp) return; // 2026-10-19 brief: no bank writes before coaching is set up
    if (!calorieBank || !userId) return;
    // A bank whose days have all gone changes nothing still to come (and is
    // already not shown while it breaches), so only a live bank is cancelled.
    const today = isoDate(new Date());
    if (!Object.keys(calorieBank.perDayDeltaKcal || {}).some((d) => d >= today)) return;
    // A hold the saved records give (never one that is only not read yet) cancels it too.
    if (!deficitHold.known && !bankBreachesFloor({ calorieBank, baseTargetKcal: targets?.targetKcal, floorKcal })) return;
    const key = `${calorieBank.bigDayKey}:${calorieBank.appliedAt}`;
    if (bankCancelRef.current === key) return;
    bankCancelRef.current = key;
    (async () => {
      try {
        await restoreUnbankedPlannedFood(userId, { perDayDeltaKcal: calorieBank.perDayDeltaKcal });
        await setCalorieBank(null);
        await loadInView();
        // Under an open ED flag the bank was already hidden: it is cleared
        // quietly, with no calorie message (review finding 4).
        if (deficitHold.known && !edFlagOpen) {
          toast.show(bankPurpose(calorieBank) === 'training'
            ? 'Your training days have been cancelled. Every day is back to the same target.'
            : 'Your higher-calorie day has been cancelled. Every day is back to the same target.', { variant: 'info' });
        } else if (!edFlagOpen) {
          toast.show(bankPurpose(calorieBank) === 'training'
            ? 'Your training days have been cancelled because your daily target changed. Every day is back to the same target.'
            : 'Your higher-calorie day has been cancelled because your daily target changed. Every day is back to the same target.', { variant: 'info' });
        }
      } catch (e) {
        logError('DiaryScreen.cancelBankBelowFloor', e, { userId });
      }
    })();
  }, [coachingSetUp, calorieBank, userId, targets?.targetKcal, floorKcal, setCalorieBank, loadInView, toast, edFlagOpen, deficitHold.known]);

  // BUG-1: this used to also fire from a plain `useEffect(() => { load(); },
  // [load])` alongside the useFocusEffect below. useFocusEffect already
  // re-runs on every `load` change (new selectedDate/macroCycle/refeed/sex)
  // whenever the screen is focused, same as a bare effect would, so the two
  // triggers doubled every load's concurrency for no benefit and made the
  // stale-result race easier to hit. One trigger is enough: mount, refocus,
  // and every dependency change while this tab is the one in view.
  useFocusEffect(useCallback(() => { load().catch(() => {}); }, [load])); // load() reports its own failure
  // A finished cloud pull: the day again, and the two diary preferences below.
  const [pulledTick, setPulledTick] = useState(0);
  useReloadOnPull(() => {
    setPulledTick((n) => n + 1);
    load().catch(() => {}); // load() reports its own failure
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  // The flexible numbered-meal model: a ladder of "Meal 1..N" plus the two
  // peri-workout meals, never fewer than the highest numbered meal already
  // logged, extended by the "Add meal" affordance. buildMealSlots also folds in
  // any legacy slot that has entries so existing diaries keep showing.
  // The numbered ladder honours the user's meals-per-day preference (set in
  // Nutrition targets, the same `@volyume_meals_per_day` key the suggestion
  // engine reads), defaulting to DEFAULT_MEALS_PER_DAY. "Add meal" extends it
  // for the session; the ladder is never shorter than the highest numbered
  // meal already logged that day.
  const [prefMeals, setPrefMeals] = useState(DEFAULT_MEALS_PER_DAY);
  // Founder ruling 26 Dec 2026: the day is one flat list by default; meal cards only once "Group diary by meal" is on.
  const { grouped } = useDiaryGrouping();
  const [addedMeals, setAddedMeals] = useState(0);
  useEffect(() => { setAddedMeals(0); }, [selectedDate]);

  // COMP-022 one-time OFF-consent card: offered after a first completed
  // barcode-heal chain, never mid-task. Re-checked on focus so flipping consent
  // (or dismissing) makes it disappear next time.
  const [showOffCard, setShowOffCard] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    shouldShowOffConsentCard().then((show) => { if (active) setShowOffCard(show); }).catch(() => {}); // the optional food-source card; a failed read shows no card
    return () => { active = false; };
  }, []));
  const onDismissOffCard = useCallback(() => {
    setShowOffCard(false);
    dismissOffConsentCard().catch(() => {}); // the dismissal is a convenience; the card returns next time at worst
  }, []);

  // Item 9(c) (D141): a calm, one-time, dismissible offer for the opt-in
  // meal-log reminder (Settings -> Notifications and reminders -> Meal
  // reminders), shown only on today's diary when the diary itself shows
  // the gap the reminder would help close. Pure eligibility
  // (resolveMealReminderOfferEligible) computed from facts this screen
  // already loads (targets, edFlagOpen -- both fail CLOSED per this
  // screen's own load(), see edFlagOpen's comment above) plus three small
  // reads: the existing 7-day intake summary (day-level presence, reused
  // rather than a new query), the meal-reminders AsyncStorage flag, and
  // this offer's own per-user dismissal marker. Calm mode has no existing
  // read on this screen, so it is read directly here and, like the ED
  // flag, fails CLOSED (a read failure suppresses the offer -- CLAUDE.md
  // forbids a food-adjacent nudge under either signal, on doubt or not).
  const [mealReminderOfferDue, setMealReminderOfferVisible] = useState(false);
  // Nothing new is pushed at the person just after they log: once food has been added in front of this screen the
  // offer waits for a later visit, and the water hint waits while the offer is due, so only one of the two shows.
  const [loggedThisVisit, setLoggedThisVisit] = useState(false);
  const seenEntriesRef = useRef(null);
  useEffect(() => {
    if (!loaded) return;
    const seen = seenEntriesRef.current;
    seenEntriesRef.current = { day: selectedDate, count: entries.length };
    if (seen && seen.day === selectedDate && entries.length > seen.count) setLoggedThisVisit(true);
  }, [loaded, selectedDate, entries]);
  // A later visit is the next time the tab is opened; going to Add food and back is the same one.
  useEffect(() => navigation?.getParent?.()?.addListener?.('tabPress', () => setLoggedThisVisit(false)), [navigation]);
  const mealReminderOfferVisible = mealReminderOfferDue && !loggedThisVisit;
  useEffect(() => {
    let active = true;
    if (!loaded || !userId || selectedDate !== isoDate(new Date())) {
      setMealReminderOfferVisible(false);
      return undefined;
    }
    // scheduler.js pulls in expo-notifications at module scope; a static
    // import of it here would drag that into every test that mounts this
    // whole screen (DiaryScreen.bankingAvailable.test.js,
    // DiaryScreen.dailyWorkspace.test.js), which do not mock it. Lazy
    // require, guarded, with a literal fallback that matches the exported
    // constant -- the same value either way, this only changes WHEN the
    // module graph is walked.
    let mealRemindersKey = '@volyume_meal_reminders'; // MEAL_REMINDERS_KEY, src/lib/notifications/scheduler.js
    try {
      // eslint-disable-next-line global-require
      mealRemindersKey = require('../lib/notifications/scheduler').MEAL_REMINDERS_KEY;
    } catch (_) { /* keep the literal fallback above */ }
    (async () => {
      // Best-effort, wrapped whole: any read failing (including a
      // synchronous throw, not just a rejection) must only suppress the
      // offer, never break the diary screen around it.
      try {
        const [summary, remindersRaw, wellbeingRaw, dismissedRaw] = await Promise.all([
          Promise.resolve().then(() => getRecentIntakeSummary(userId)).catch(() => null),
          AsyncStorage.getItem(mealRemindersKey).catch(() => null),
          AsyncStorage.getItem(WELLBEING_KEY).catch(() => 'read_failed'),
          AsyncStorage.getItem(MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR(userId)).catch(() => null),
        ]);
        if (!active) return;
        let mealRemindersEnabled = false;
        try {
          const parsedReminders = remindersRaw ? JSON.parse(remindersRaw) : null;
          mealRemindersEnabled = Array.isArray(parsedReminders) && parsedReminders.some((r) => r?.enabled === true);
        } catch (e) { logError('DiaryScreen.mealReminderOffer.parse', e, { userId }); mealRemindersEnabled = false; }
        // A null read (key never set) legitimately means 'unspecified', not
        // a failure; only the .catch above maps an actual read error to the
        // 'read_failed' sentinel, matching every other fail-closed read on
        // this screen (edFlagOpen above, HomeScreen's identical convention).
        const wellbeing = wellbeingRaw || 'unspecified';
        setMealReminderOfferVisible(resolveMealReminderOfferEligible({
          hasAccount: !!userId,
          hasNutritionTargets: !!targets,
          daysLoggedLast7: summary?.daysLogged,
          mealRemindersEnabled,
          calmMode: wellbeingRaw === 'read_failed' || isCalm(wellbeing),
          edFlagOpen: !!edFlagOpen,
          dismissed: dismissedRaw === 'true',
        }));
      } catch (e) {
        logError('DiaryScreen.mealReminderOffer', e, { userId });
        if (active) setMealReminderOfferVisible(false);
      }
    })();
    return () => { active = false; };
  }, [loaded, userId, targets, edFlagOpen, selectedDate]);
  // Usability round one (F2-8, N-031, 2026-12-20): ask about allergies and diet once, at the top of the Nutrition tab,
  // until it is answered ("Set dietary needs" or "None") or put away (the cross). Never when dietary needs are already
  // set. It is a safety question about food names, not a figure, so it is not hidden by calm mode or an ED flag (it states
  // no calorie or macro number). `dietaryAsked` is null until the per-user marker has been read, so the card never flashes.
  const [dietaryAsked, setDietaryAsked] = useState(null);
  useEffect(() => {
    let active = true;
    if (!userId) { setDietaryAsked(null); return undefined; }
    AsyncStorage.getItem(DIETARY_ASKED_KEY_FOR(userId))
      .then((v) => { if (active) setDietaryAsked(!!v); })
      .catch((e) => { logError('DiaryScreen.dietaryAsked', e, { userId }); if (active) setDietaryAsked(true); }); // a failed read shows no card (it returns next launch)
    return () => { active = false; };
  }, [userId]);
  const dietaryNeedsSet = (dietPreference && dietPreference !== 'omnivore')
    || (Array.isArray(mealPlanExcludeTags) && mealPlanExcludeTags.length > 0)
    || (Array.isArray(mealPlanExcludeFoods) && mealPlanExcludeFoods.length > 0);
  const dietaryPromptVisible = loaded && !!userId && dietaryAsked === false && !dietaryNeedsSet;
  const markDietaryAsked = useCallback((how) => {
    setDietaryAsked(true);
    AsyncStorage.setItem(DIETARY_ASKED_KEY_FOR(userId), how).catch(() => {}); // the marker is a convenience; the card returns at worst
  }, [userId]);
  const dismissMealReminderOffer = useCallback(() => {
    setMealReminderOfferVisible(false);
    AsyncStorage.setItem(MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR(userId), 'true').catch(() => {}); // the dismissal marker is a convenience; the offer returns at worst
  }, [userId]);
  // Tracker sync discovery: offered to a person who has not connected a tracker, until they put it away. Read on
  // focus, so it goes once they have connected. A phone that cannot share food is not offered it, and a failed read
  // shows no card. Which day, an empty day and the other prompts are decided where it is drawn.
  const [trackerOffer, setTrackerOffer] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      // eslint-disable-next-line global-require
      const sync = require('../lib/food/trackerSync');
      if (!userId || !sync.isSupportedPlatform()
        || await AsyncStorage.getItem(TRACKER_PROMPT_DISMISSED_KEY_FOR(userId))) return false;
      const state = await sync.getTrackerSyncState(userId);
      // Someone who has connected before (and stopped) has already answered.
      return !state.everConnected && !state.elsewhere && (state.available || state.reason === 'needs_install');
    })()
      .then((show) => { if (active) setTrackerOffer(show); })
      // An optional card: no card on a failed read.
      .catch((e) => { logError('DiaryScreen.trackerOffer', e); if (active) setTrackerOffer(false); });
    return () => { active = false; };
  }, [userId]));
  const dismissTrackerOffer = useCallback(() => {
    setTrackerOffer(false);
    AsyncStorage.setItem(TRACKER_PROMPT_DISMISSED_KEY_FOR(userId), 'true').catch(() => {}); // the dismissal marker is a convenience; the offer returns at worst
  }, [userId]);
  useFocusEffect(useCallback(() => {
    let active = true;
    AsyncStorage.getItem('@volyume_meals_per_day').then((v) => {
      const n = parseInt(v, 10);
      if (active && Number.isFinite(n) && n >= 1) setPrefMeals(n);
    }).catch(() => {}); // a missing preference keeps the default
    refreshDiaryGrouping();
    return () => { active = false; };
    // pulledTick re-reads what a cloud pull brought.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulledTick]));

  // NU-9: per-user daily water target (a synced preference). Defaults to
  // the old hardcoded 3.0 L; tapping the water value picks a new one. Purely
  // a hydration nudge, so it stays well away from calorie/coaching targets.
  const [waterTargetMl, setWaterTargetMl] = useState(WATER_TARGET_ML);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(WATER_TARGET_KEY).then((v) => {
      const n = parseInt(v, 10);
      if (active && Number.isFinite(n) && n >= 1000 && n <= 6000) setWaterTargetMl(n);
    }).catch(() => {}); // a missing preference keeps the default
    return () => { active = false; };
  }, [pulledTick]);
  const [waterPickerOpen, setWaterPickerOpen] = useState(false);
  const changeWaterTarget = useCallback(() => setWaterPickerOpen(true), []);
  const pickWaterTarget = useCallback((key) => {
    const n = Number(key);
    setWaterPickerOpen(false);
    setWaterTargetMl(n);
    AsyncStorage.setItem(WATER_TARGET_KEY, key).catch(() => {}); // the water target is a preference; the next change writes it again
  }, []);

  // Wave A C7 (2026-07-03): two long-press-only fast paths had no visible
  // affordance for a sighted user (accessibilityHint/accessibilityLabel only)
  //, holding a food row to edit its portion (FoodSearchScreen's "add again"
  // rows) or to start multi-select here, and holding the water +/- to move
  // 500ml instead of 250. Each gets a single one-time caption, same
  // '@volyume_seen_*' convention as ActiveWorkoutScreen's info-button tip:
  // shown until the user performs the gesture it describes (proves
  // discovery) or dismisses it directly, never again after.
  // showFoodHint state removed 2026-07-13 (founder order): the caption is
  // gone; the once-ever key + dismissFoodHint discovery write remain.
  const [waterHintUnseen, setShowWaterHint] = useState(false);
  const showWaterHint = waterHintUnseen && !mealReminderOfferDue;
  // D231 (batch 3): the two planned-meals hint captions (D12 item 3's
  // mark-eaten hint and the 2026-07-09 plan-added teach) are retired; the
  // one planned-meals line says what can be done with planned meals, at the
  // moment they are there.
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DIARY_WATER_HINT_KEY).then((v) => {
      if (active && v !== 'true') setShowWaterHint(true);
    }).catch(() => {}); // a missing hint marker shows the hint once more
    return () => { active = false; };
  }, []);
  const dismissFoodHint = useCallback(() => {
    AsyncStorage.setItem(DIARY_FOOD_HINT_KEY, 'true').catch(() => {}); // a hint marker is a convenience; the hint shows once more at worst
  }, []);
  const dismissWaterHint = useCallback(() => {
    setShowWaterHint(false);
    AsyncStorage.setItem(DIARY_WATER_HINT_KEY, 'true').catch(() => {}); // a hint marker is a convenience; the hint shows once more at worst
  }, []);

  // Food synced from a tracker has its own block at the top of the Meals card,
  // so the numbered meals hold only what was logged here.
  const ownEntries = useMemo(() => viewEntries.filter((e) => !isSyncRef(e.food_ref)), [viewEntries]);
  const syncedBlocks = useMemo(() => trackerBlocks(viewEntries), [viewEntries]);
  const mealsPerDay = Math.max(prefMeals + addedMeals, highestLoggedMeal(ownEntries));
  // Meal cards, item 22 (view only): a row stored under an old meal name
  // (Breakfast, Lunch, Dinner) is drawn inside the numbered meal it maps to
  // (Meal 1 to 3, never past the last meal), keeping its old name as a label
  // on the row group. Nothing in storage moves: the row keeps its own
  // meal_slot, the edit sheet and the cloud still see 'breakfast'. A 'snack'
  // row keeps its own card, and only while it holds food (buildMealSlots).
  const slotRows = useMemo(
    () => ownEntries.map((e) => ({ meal_slot: foldedMealSlot(e.meal_slot, mealsPerDay) })),
    [ownEntries, mealsPerDay],
  );
  // The person's own food for the day, in the order added or left in (diaryOrder.js): the one list, and each meal's.
  const flatEntries = useMemo(() => inDiaryOrder(ownEntries), [ownEntries]);
  // Bucket every entry by its (folded) slot, whatever the slot key (numbered,
  // legacy or peri-workout), so nothing logged is ever dropped.
  const entriesBySlot = useMemo(() => {
    const out = {};
    for (const e of flatEntries) {
      (out[foldedMealSlot(e.meal_slot, mealsPerDay)] ??= []).push(e);
    }
    return out;
  }, [flatEntries, mealsPerDay]);
  const mealSlots = useMemo(
    () => buildMealSlots(slotRows, mealsPerDay, periWorkoutSlots),
    [slotRows, mealsPerDay, periWorkoutSlots],
  );
  const likelyMealSlot = useMemo(() => {
    const keys = mealSlots.map((m) => m.key);
    if (selectedDate === isoDate(new Date())) return inferMealSlotForHour(new Date().getHours(), keys);
    return keys[0] ?? null;
  }, [mealSlots, selectedDate]);
  // Usability round one (F2-5, N-011): the meal "Find foods that fit what is left" opens for: the current meal if it
  // has nothing eaten yet, else the next meal after it with nothing eaten, else the first with nothing eaten, else the
  // current one. A meal holding only planned food counts as not yet eaten.
  const fitMealSlot = useMemo(() => {
    const keys = mealSlots.map((m) => m.key);
    const eatenIn = (k) => (entriesBySlot[k] ?? []).some((e) => !e.is_planned);
    const from = Math.max(0, keys.indexOf(likelyMealSlot));
    const order = [...keys.slice(from), ...keys.slice(0, from)];
    return order.find((k) => !eatenIn(k)) ?? likelyMealSlot ?? keys[0] ?? null;
  }, [mealSlots, entriesBySlot, likelyMealSlot]);
  const visibleSlots = mealSlots;
  // Where the day's doors (Log food, Scan, Saved meals, Find foods) log to. With no meal on show it is worked out as the
  // door is pressed, so a tab left open since breakfast does not file dinner under Meal 1.
  const doorSlot = (groupedSlot) => (grouped ? groupedSlot
    : flatMealSlot({ mealsPerDay: prefMeals, isToday: selectedDate === isoDate(new Date()) }));
  // D230 R17: which meals are empty, as a stable string. The two per-meal
  // query effects below key on it, not on the ladder: a write that fills a
  // meal changes it once, a write that does not leaves it alone.
  const emptyKey = emptySlotKey(mealSlots.map((m) => m.key), entriesBySlot);
  // Assigned during render (derived purely from the memo above) so load()'s
  // conditional yesterday read always tests the ladder that is actually on
  // screen, without making load() depend on it.
  mealSlotKeysRef.current = mealSlots.map((m) => m.key);
  const shownSlotKeys = mealSlotKeysRef.current.join(',');

  // GAP #5: usual-food shortcuts for empty meal slots. Each slot offers up to three
  // of the foods most logged into THAT slot (the same `food_slot_recents`
  // ranking the "Add again" list uses), resolved to current food records, so a
  // regular breakfast is a single tap rather than a search. Only ever shown on a
  // slot with no entries yet, so it reads as a prompt, never as clutter over
  // food already logged. Keyed on the memoised mealSlots so it reloads after a
  // log (recents shift) or a date change, and never on every render.
  const [slotUsuals, setSlotUsuals] = useState({});
  useEffect(() => {
    if (!userId || !grouped) { setSlotUsuals({}); return; }
    let active = true;
    (async () => {
      // Usability round one (F2-2, N-005): a started meal keeps up to 2 usual chips too, so every shown meal is read
      // (MealSection drops a food already in the meal and caps a started meal at 2; an empty one keeps 3).
      const emptyKeys = shownSlotKeys.split(',').filter(Boolean);
      // Item 10 (food Diary audit 2026-10-16): an empty numbered meal also
      // reads the recents kept under the old meal name that maps to it
      // (Breakfast for Meal 1, and so on), unless that old meal has its own
      // card today. The two lists merge by how often each food was logged.
      const shownKeys = new Set(shownSlotKeys.split(','));
      const sourcesFor = (key) => [key, ...Object.keys(LEGACY_SLOT_PLACE).filter(
        (legacy) => !shownKeys.has(legacy) && currentSlotForLegacy(legacy, mealsPerDay) === key,
      )];
      const rowsPerSlot = await Promise.all(emptyKeys.map(async (key) => {
        const lists = await Promise.all(sourcesFor(key).map((src) => getSlotRecents(userId, src, 5).catch(() => [])));
        if (lists.length === 1) return lists[0] ?? [];
        const byRef = new Map();
        lists.flat().forEach((row) => {
          if (!row?.food_ref) return;
          const prev = byRef.get(row.food_ref);
          if (!prev || (Number(row.log_count) || 0) > (Number(prev.log_count) || 0)) byRef.set(row.food_ref, row);
        });
        return [...byRef.values()]
          .sort((a, b) => (Number(b.log_count) || 0) - (Number(a.log_count) || 0))
          .slice(0, 5);
      }));
      // D138 item 6: one batched resolve for every slot's recents together,
      // instead of a resolve per row per slot (up to 3 x slots round trips).
      const refs = rowsPerSlot.flat().map((row) => row?.food_ref).filter(Boolean);
      const foodMap = await resolveRefsBatched(userId, refs).catch((e) => { logError('DiaryScreen.resolveRefs.usual', e, { userId }); return new Map(); });
      const next = {};
      emptyKeys.forEach((slotKey, i) => {
        const foods = (rowsPerSlot[i] ?? []).map((row) => {
          const food = foodMap?.get?.(row.food_ref) ?? null;
          if (!food) return null;
          // Carry the remembered portion through: it is what the chip states
          // and what a one-tap log writes (and what FoodDetailSheet opens on
          // when the user holds the chip to change it).
          return { ...food, food_ref: row.food_ref, last_quantity_g: row.last_quantity_g };
        }).filter(Boolean);
        if (foods.length) next[slotKey] = foods;
      });
      if (active) setSlotUsuals(next);
    })();
    return () => { active = false; };
    // shownSlotKeys: an old meal that gets its own card (its food loads after
    // the first paint) stops lending its recents to a numbered meal.
  }, [userId, grouped, selectedDate, emptyKey, mealsPerDay, shownSlotKeys]);

  // Hold a usual chip (or tap one with no remembered portion): the food is
  // only a preselection, and the shared detail sheet still confirms grams,
  // meal and date before its normal write path runs. This is the path that
  // existed before D138 and it stays exactly as it was.
  const onEditUsual = useCallback((food, slotKey) => {
    if (!userId || !food) return;
    haptics.selection();
    navigation.navigate('FoodSearch', {
      entryDate: selectedDate,
      mealSlot: slotKey,
      preselectedFood: food,
    });
  }, [userId, selectedDate, navigation]);

  // D138 item 1: ONE tap logs the remembered portion the chip already states.
  // The write is the diary's canonical one (buildFoodEntryPayload ->
  // logFoodEntry -> upsertSlotRecent -> reload), the same calls
  // FoodSearchScreen's confirmLog makes, followed by the undo-variant toast
  // every other log path shows. No haptic on the write itself: a diary-marking
  // moment is the recorded no-haptic exception (docs/remediation-2026-07-11/
  // FOOD-DESIGN-STANDARD.md, "Haptics vocabulary"), so only the neutral
  // navigation on hold ticks. A food with no remembered weight falls back to
  // the sheet rather than guessing one.
  const loggingUsualRef = useRef(false);
  const onLogUsual = useCallback(async (food, slotKey) => {
    if (!userId || !food) return;
    const quantityG = Math.round(Number(food.last_quantity_g) || 0);
    if (!(quantityG > 0)) { onEditUsual(food, slotKey); return; }
    if (loggingUsualRef.current) return; // a fast double tap logs once
    loggingUsualRef.current = true;
    try {
      // LOC-1207 (F-260): a usual whose name matches an allergen the person set is confirmed first.
      if (!(await confirmFoodBeforeLogging(userId, food, mealPlanExcludeTags))) return;
      audit('food.add', {
        source: food.source ?? 'unknown',
        mealSlot: slotKey,
        fromScan: false,
        surface: 'diary_usual',
      });
      const payload = buildFoodEntryPayload({
        entryDate: selectedDate,
        mealSlot: slotKey,
        foodRef: food.food_ref,
        quantityG,
        food,
      });
      const entryId = await logFoodEntry(userId, payload);
      await upsertSlotRecent(userId, buildSlotRecentPayload({
        mealSlot: slotKey,
        foodRef: food.food_ref,
        quantityG,
      })).catch(() => {}); // derived memory only; never fail the log
      // D230 R17: the row and the ring show the new entry now; one background
      // load() reconciles.
      applyInPlace(payload.entryDate, (rows) => insertEntry(rows, entryRowFromPayload({
        id: entryId, userId, payload, food, now: Date.now(),
      })));
      reconcileInBackground();
      const portion = usualPortionText({ ...food, last_quantity_g: quantityG });
      toast.show(`${food.name ?? 'Food'} logged, ${portion ?? `${quantityG} g`}.`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: async () => {
            try {
              await deleteFoodEntry(entryId, userId);
            } catch (e) {
              logError('DiaryScreen.undoLogUsual', e, { userId });
              toast.show('That food was not removed. Try again in a moment.', { variant: 'error' });
              return;
            }
            applyInPlace(payload.entryDate, (rows) => removeEntry(rows, entryId));
            reconcileInBackground();
          },
        },
      });
    } catch (e) {
      logError('DiaryScreen.logUsual', e, { userId, slotKey });
      toast.show("That food was not logged. Try again in a moment.", { variant: 'error' });
    } finally {
      loggingUsualRef.current = false;
    }
  }, [userId, selectedDate, applyInPlace, reconcileInBackground, toast, onEditUsual, mealPlanExcludeTags]);

  // D138 item 2: yesterday's rows for THIS day's view, bucketed by meal and
  // limited to real intake. A planned-but-unconfirmed row was never eaten, so
  // it is not part of "yesterday's breakfast" and is never copied forward.
  // Item 10 (food Diary audit 2026-10-16): a row kept under an old meal name
  // (Breakfast) is offered under the numbered meal it maps to (Meal 1) when
  // the old meal has no card today, so "Yesterday's Meal 1" appears for a
  // person whose yesterday is in the old names.
  const yesterdaySlotEntries = useMemo(() => {
    const out = {};
    const shownKeys = new Set(mealSlots.map((m) => m.key));
    // A followed tracker's food arrives by itself, so a yesterday holding only that offers no copy.
    for (const e of withoutFollowedRows(yesterdayEntries, followed)) {
      if (e.is_planned) continue;
      (out[shownSlotFor(e.meal_slot, shownKeys, mealsPerDay)] ??= []).push(e);
    }
    return out;
  }, [yesterdayEntries, followed, mealSlots, mealsPerDay]);

  // LOC-1024 (F-279): what of yesterday's meal is NOT already in today's same meal, by food. The chip used to
  // vanish the moment the meal had any entry, so repeating yesterday's lunch after logging one item of it was not
  // offered. It now stays while yesterday's meal has a food today's does not, offers only those foods (a second tap
  // never doubles a food already there), and goes once nothing is left to copy.
  const yesterdayLeftToCopy = useMemo(() => {
    const out = {};
    const have = loggedCopyKeys(viewEntries, { followed, slotOf: (slot) => foldedMealSlot(slot, mealsPerDay) });
    for (const [key, rows] of Object.entries(yesterdaySlotEntries)) {
      // A tracker's food is never offered as part of a meal.
      const left = rows.filter((e) => !have.has(`${key}|${copyKeyOf(e)}`) && !isSyncRef(e.food_ref));
      if (left.length > 0) out[key] = left;
    }
    return out;
  }, [yesterdaySlotEntries, viewEntries, followed, mealsPerDay]);

  // Copy ONE of yesterday's meals into the same meal today. Same batched
  // primitive as every other copy path (copyEntriesToDate -> logFoodEntries,
  // one transaction; D230 R10), so rollups, sync and telemetry stay
  // consistent; the created ids drive a single Undo that removes every copied
  // row in one transaction (MyMealsScreen's saved-meal undo pattern).
  const copyYesterdaySlot = useCallback(async (slotKey, slotLabel) => {
    const rows = yesterdayLeftToCopy[slotKey] ?? [];
    if (!userId || !rows.length) return;
    try {
      // LOC-1207 (F-260): yesterday's meal is checked against the person's allergens before it is copied.
      if (!(await confirmItemsBeforeLogging(userId, rows, mealPlanExcludeTags, { groupName: slotLabel }))) return;
      // A row that could never be logged is left out and counted (`skipped`);
      // the rest land together. Nothing here is retried: if every row was left
      // out, trying again will not help, so the sentence says so.
      // Each row lands in the meal it is offered under (an old meal name's
      // row in the numbered meal it maps to, item 10).
      const { ids, skipped, copied } = await copyEntriesToDate(
        userId, rows.map((e) => ({ ...e, meal_slot: slotKey })), selectedDate, { mealSlot: slotKey },
      );
      await loadInView();
      if (ids.length === 0) {
        if (skipped > 0) toast.show('Those foods could not be copied.', { variant: 'error' });
        return;
      }
      trackEntriesMoved('copy', ids.length);
      const left = skipped > 0 ? ` ${skipped} could not be copied.` : '';
      toast.show(`${slotLabel} copied from yesterday, ${ids.length} ${plural(ids.length, 'food')}.${left}`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: () => undoCopied(copied),
        },
      });
    } catch (e) {
      logError('DiaryScreen.copyYesterdaySlot', e, { userId, slotKey });
      toast.show("That meal was not copied. Try again in a moment.", { variant: 'error' });
    }
  }, [userId, selectedDate, yesterdayLeftToCopy, loadInView, undoCopied, toast, mealPlanExcludeTags]);

  // Founder must-fix #6 phase 2: a genuine meal suggestion for an empty
  // pre/post-workout slot, not just a visible-but-empty card. Reuses the
  // exact deterministic ranking FoodSearchScreen's "Suggested" tab already
  // uses (getCuratedCandidates filtered to the slot's preworkout/postworkout
  // tag + the user's diet/exclusions, then rankSuggestions against the day's
  // REMAINING macros, i.e. target minus what's already logged). Because the
  // candidate is scored on what's left of the day, adding it redistributes
  // within the existing day target rather than adding on top - the same
  // aggregate-safety mealPlanAssembler.js relies on, just applied to a
  // single manual pick instead of a whole generated day. Only ever computed
  // for a slot that is enabled (mealSlots already gates on periWorkoutSlots)
  // and currently empty; a slot with food already logged never shows a
  // suggestion.
  const [slotMealSuggestion, setSlotMealSuggestion] = useState({});
  useEffect(() => {
    if (!userId || !grouped) { setSlotMealSuggestion({}); return; }
    const periSlots = emptySlotKeysFromKey(emptyKey)
      .filter((k) => k === 'preworkout' || k === 'postworkout')
      .map((key) => ({ key }));
    if (!periSlots.length) { setSlotMealSuggestion({}); return; }
    let active = true;
    (async () => {
      try {
        const [targetsRow, rollup, dontSuggest] = await Promise.all([
          getNutritionTargets(userId),
          getRollupForDay(userId, selectedDate),
          // Campaign 17B job 8: a food the user marked "don't suggest" on its
          // own row must not come back through a curated peri-workout meal.
          doNotSuggestRefs(userId),
        ]);
        if (!targetsRow) { if (active) setSlotMealSuggestion({}); return; }
        // D252: the day in view's own target (the gated delta above), so a
        // training day or higher-calorie day is picked for what it really has left.
        const dayRow = resolveEffectiveTargets(targetsRow, { bankedDelta });
        const targets = {
          kcal: dayRow.targetKcal, protein: dayRow.proteinG,
          carbs: dayRow.carbsG, fat: dayRow.fatG,
        };
        const consumed = rollup
          ? { kcal: rollup.kcal_total, protein: rollup.protein_g, carbs: rollup.carbs_g, fat: rollup.fat_g }
          : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
        const loggedSlots = viewEntries.map((e) => e.meal_slot);
        const mealsLeft = mealsLeftToday(mealsPerDay, loggedSlots);
        const next = {};
        periSlots.forEach((slot) => {
          const candidates = getCuratedCandidates({
            diet: dietPreference,
            slot: slot.key,
            ...withDoNotSuggest(
              { excludeFoodKeys: mealPlanExcludeFoods, excludeTags: mealPlanExcludeTags },
              dontSuggest,
            ),
          });
          const { suggestions } = rankSuggestions({
            targets, consumed, savedMeals: candidates, foods: [], slot: slot.key, mealsLeft, limit: 1,
            sizeMeals: false, // this chip names the meal only, and logs one portion
            withheld: figuresWithheld, // ED-safety: nothing is picked by what is left, as in FoodSearchScreen
          });
          if (suggestions.length) next[slot.key] = suggestions[0];
        });
        if (active) setSlotMealSuggestion(next);
      } catch (e) {
        logError('DiaryScreen.slotMealSuggestion', e, { userId });
        if (active) setSlotMealSuggestion({});
      }
    })();
    return () => { active = false; };
    // D230 R17: keyed on the set of empty meals (emptyKey) rather than the
    // rows, plus the day's energy and row count (fresh-eyes review 2026-10-16:
    // the suggestion is scored on what is left of the day, so a write into a
    // meal that already had food must re-rank it too). Never on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    userId, selectedDate, emptyKey, mealsPerDay, rollup?.kcal_total, viewEntries.length,
    dietPreference, mealPlanExcludeFoods, mealPlanExcludeTags, figuresWithheld, bankedDelta,
  ]);

  // One-tap log of the pre/post-workout meal suggestion: fans the curated
  // meal's foods into the diary at this slot/date via the same write path
  // FoodSearchScreen's "Add to diary" uses (logCuratedMealEntries), then
  // refreshes so the day's rollup/macro rings reflect it immediately. No
  // silent retry, no partial fallback: a failure surfaces a calm toast and
  // the slot stays empty for the user to try again or pick manually.
  const loggingMealSuggestionRef = useRef(false);
  const onLogMealSuggestion = useCallback(async (suggestion, slotKey) => {
    if (!userId || !suggestion?.id || loggingMealSuggestionRef.current) return;
    loggingMealSuggestionRef.current = true;
    audit('food.suggestMeal', { surface: 'diary_periworkout', mealId: suggestion.id, mealSlot: slotKey });
    try {
      // LOC-1207 (F-260): the suggestion's foods are checked against the person's allergens before it is logged.
      const meal = CURATED_MEALS.find((m) => m.id === suggestion.id);
      const items = meal ? mealItems(meal) : [];
      if (!(await confirmItemsBeforeLogging(userId, items, mealPlanExcludeTags, { groupName: suggestion.name }))) return;
      const ids = await logCuratedMealEntries(userId, suggestion.id, { mealSlot: slotKey, entryDate: selectedDate });
      if (!ids.length) { toast.show('That meal was not added. Try again in a moment.', { variant: 'error' }); return; }
      await loadInView();
      toast.show(`${suggestion.name ?? 'Meal'} added.`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: async () => {
            try {
              await deleteFoodEntries(userId, ids);
            } catch (e) {
              logError('DiaryScreen.undoMealSuggestion', e, { count: ids.length });
              toast.show('That meal was not removed. Try again in a moment.', { variant: 'error' });
              return;
            }
            await loadInView();
          },
        },
      });
    } catch (e) {
      logError('DiaryScreen.logMealSuggestion', e, { userId, mealId: suggestion?.id, slotKey });
      toast.show('That meal was not added. Try again in a moment.', { variant: 'error' });
    } finally {
      loggingMealSuggestionRef.current = false;
    }
  }, [userId, selectedDate, loadInView, toast, mealPlanExcludeTags]);

  // Haptics completion pass (2026-07-10): the haptic lives INSIDE the
  // handler (not wrapped at the JSX callsite) so the swipe gesture, which
  // shares these exact closures via dayNavRef (daySwipe.guard.test.js),
  // gets the same feel as the chevron tap -- and the chevron's
  // onPress={gotoYesterday}/{gotoTomorrow} wiring the guard pins stays a
  // bare reference.
  function gotoYesterday() { haptics.selection(); setSelectedDate(shiftDate(selectedDate, -1)); }
  function gotoTomorrow()  { haptics.selection(); setSelectedDate(shiftDate(selectedDate, 1)); }
  function gotoToday()     { setSelectedDate(isoDate(new Date())); }

  // NAV-3 (elite audit 2026-07-04): the diary only had single-day chevrons
  // for the whole history, so correcting food from three weeks ago meant
  // ~21 chevron taps. Tapping the date label opens the native date picker
  // (DiaryDatePicker) to jump straight to any day; the chevrons and swipe
  // are untouched. A read (viewing a different day), so it stays available
  // read-only too, same as the chevrons.
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  // Haptics completion pass (2026-07-10): haptic lives inside the handler
  // (not the JSX callsite) so onPress={openDatePicker} stays a bare
  // reference (raceGuardAndDateJump.guard.test.js pins the exact wiring).
  const openDatePicker = useCallback(() => { haptics.selection(); setDatePickerVisible(true); }, []);
  const closeDatePicker = useCallback(() => setDatePickerVisible(false), []);
  const onPickDate = useCallback((iso) => setSelectedDate(iso), []);

  // C5: a horizontal swipe on the diary body is a second way to change day,
  // the chevrons (day pager row below) stay as-is. Fling only activates on a
  // fast, predominantly-horizontal flick past its own threshold, so it never
  // contests the vertical ScrollView (or its pull-to-refresh) underneath it;
  // no simultaneous/waitFor wiring needed. Swipe LEFT reads as "go forward"
  // (next day), swipe RIGHT as "go back" (previous day), the same sense as
  // paging through a calendar or photo gallery.
  //
  // Latest-ref pattern (same idiom as the VolyumeChart scrub gesture,
  // src/components/VolyumeChart.js): the Gesture.Race is built once (stable
  // deps []) so it is never rebuilt on every render, but it always calls
  // through to the CURRENT gotoTomorrow/gotoYesterday closure via the ref,
  // never a stale `selectedDate` captured when the gesture was first built.
  const dayNavRef = useRef({ next: gotoTomorrow, prev: gotoYesterday });
  dayNavRef.current.next = gotoTomorrow;
  dayNavRef.current.prev = gotoYesterday;
  //
  // Founder, 26 Dec 2026: a swipe that starts on a food or a meal belongs to that row. The day swipe used to wrap the
  // whole page, so on iOS its fling and a row's pan both received the same finger and the fling often won. It is now
  // attached to two parts of the page only, what is above the meals and what is below them. A recogniser sees only the
  // touches that land on its own view or inside it (UIKit, and the gesture library on Android), and the meals are in
  // neither part, so over a row the row's own pan is the only sideways gesture there is. One gesture can be attached
  // to one view, hence one each from the same builder.
  const [daySwipe, daySwipeBelow] = useMemo(() => {
    const next = () => dayNavRef.current.next();
    const prev = () => dayNavRef.current.prev();
    const build = () => Gesture.Race(
      Gesture.Fling().direction(Directions.LEFT).onEnd(() => { runOnJS(next)(); }),
      Gesture.Fling().direction(Directions.RIGHT).onEnd(() => { runOnJS(prev)(); }),
    );
    return [build(), build()];
  }, []);

  function addFood(slot) {
    // Search-first flow: most adds will be a known food. The search
    // screen surfaces a "create a custom food" CTA inline for misses.
    navigation.navigate('FoodSearch', { mealSlot: slot, entryDate: selectedDate });
  }

  // Food Diary audit 2026-10-16, item 14: the meal card's saved-meals picker,
  // its barcode shortcut and its quick-add sheet were unreachable (MealSection
  // never rendered the three buttons that set them, L05-D1/D6), so they and
  // their state are gone. Scan is the screen's own button; saved meals and
  // quick add are on the add screen (FoodSearchScreen's "More" tab).
  const [editSheet, setEditSheet] = useState(null); // { entry, food } | null

  // Multi-select (GAP row 26) + per-meal breakdown sheet (GAP row 27).
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [movePickerVisible, setMovePickerVisible] = useState(false);
  const [saveMealItems, setSaveMealItems] = useState(null); // captured items | null
  const [saveMealName, setSaveMealName] = useState('');
  const [savingMeal, setSavingMeal] = useState(false);
  const savingMealRef = useRef(false);
  const [breakdownVisible, setBreakdownVisible] = useState(false);
  // F-257 (LOC-1214): the breakdown lists the day's figures; when the wider
  // chain starts withholding them, an open breakdown closes.
  useEffect(() => {
    if (figuresWithheld) setBreakdownVisible(false);
  }, [figuresWithheld]);
  // F-6: jump from the macro breakdown sheet to a meal card. We capture each
  // meal section's y in the scroll content and scrollTo it.
  // The bridge also lets a food being dragged scroll the page at its edges.
  const { scrollRef, scrollOffset, onScroll: onDragScroll, onContentSizeChange } = useDragAutoScrollBridge();
  useScrollToTop(scrollRef);
  // Once the day's panel is off the top, one line of it stays (PinnedDaySummary). Its end in the page is the panel's own
  // within the page's first block, plus where that block starts.
  const pinnedRef = useRef(null);
  const panelTop = useRef(0);
  const panelEnd = useRef(null);
  const placePinned = () => { if (panelEnd.current != null) pinnedRef.current?.setEnd(panelTop.current + panelEnd.current); };
  // Each card's y is within the Meals section, whose own y is within the page.
  const mealLayoutY = useRef({});
  const mealsSectionY = useRef(0);
  const jumpToMeal = useCallback((slotKey) => {
    setBreakdownVisible(false);
    const y = mealLayoutY.current[slotKey];
    if (Number.isFinite(y)) scrollRef.current?.scrollTo({ y: Math.max(0, mealsSectionY.current + y - 8), animated: true });
  }, [scrollRef]);
  const [copyDays, setCopyDays] = useState(null); // recent logged days | null (picker hidden)

  // Leaving the day, or deselecting the last row, drops selection mode
  // so the toolbar never lingers empty. "Select none" keeps it: the next tap picks another food.
  const clearedAll = useRef(false);
  useEffect(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, [selectedDate]);
  useEffect(() => {
    if (selectedIds.size > 0) clearedAll.current = false;
    else if (selectionMode && !clearedAll.current) setSelectionMode(false);
  }, [selectionMode, selectedIds]);

  // Wave A C7: entering selection mode only ever happens via the long-press
  // this hint is teaching, so it's the discovery signal, watched here rather
  // than added inside enterSelection itself, so the long-press -> selection
  // wiring is untouched.
  useEffect(() => {
    if (selectionMode) dismissFoodHint();
  }, [selectionMode, dismissFoodHint]);

  const enterSelection = useCallback((entry) => {
    setSelectionMode(true);
    setSelectedIds(new Set([entry.id]));
  }, []);

  const toggleSelect = useCallback((entry) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(entry.id)) next.delete(entry.id);
      else next.add(entry.id);
      return next;
    });
  }, []);

  // A meal's name while selecting (grouped diary): the whole meal in, or out if it is all in already.
  const toggleSelectMeal = useCallback((rows) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const all = rows.every((e) => next.has(e.id));
      rows.forEach((e) => { if (all) next.delete(e.id); else next.add(e.id); });
      return next;
    });
  }, []);

  // Every food of the person's own on the day; a followed tracker's food is not theirs to act on here.
  const allSelected = ownEntries.length > 0 && ownEntries.every((e) => selectedIds.has(e.id));
  const toggleSelectAll = () => {
    clearedAll.current = allSelected;
    setSelectedIds(new Set(allSelected ? [] : ownEntries.map((e) => e.id)));
  };

  // A new order for one card's foods. On screen at once; only their places are written, never a figure or a time.
  const reorderFoods = useCallback(async (rows, moved = null) => {
    const changes = orderChanges(rows);
    if (changes.length === 0) return;
    // A load already reading holds the old order: it is dropped here, and the day is read again once the places are written.
    loadGuardRef.current.next();
    applyInPlace(selectedDate, (list) => reorderEntries(list, changes));
    if (moved) {
      try {
        AccessibilityInfo.announceForAccessibility(`${friendlyFoodName(moved)} moved to ${rows.indexOf(moved) + 1} of ${rows.length}.`);
      } catch (_) { /* best-effort: the row has moved either way */ }
    }
    try {
      await setFoodEntryOrder(userId, changes);
    } catch (e) {
      logError('DiaryScreen.reorder', e, { count: changes.length });
      toast.show('The new order was not saved. Try again in a moment.', { variant: 'error' });
    }
    reconcileInBackground();
  }, [applyInPlace, selectedDate, userId, toast, reconcileInBackground]);

  const exitSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const selectedEntries = useCallback(
    () => entries.filter((e) => selectedIds.has(e.id)),
    [entries, selectedIds],
  );

  // Optimistic delete + Undo (food audit F-1). Rows are soft-deleted, so the
  // toast's Undo restores them; no confirm dialog (Toast reserves Alert for
  // account-level destructive actions). If the toast times out the rows simply
  // stay deleted, the commit already happened.
  // Food Diary audit 2026-10-16, item 6: a failed delete (or a failed Undo)
  // used to reject in silence. Each now logs its cause (a count, never a food
  // or an amount) and says so in a calm full sentence; the selection stays
  // so the person can try again.
  // A newer change to a food withdraws the Undo of the change before it: pressed later, it would have put back figures the
  // person has since replaced.
  const dropEntryUndos = useCallback((rows) => { rows.forEach((e) => toast.hide?.(entryToastKey(e.id))); }, [toast]);
  const doDeleteSelected = useCallback(async () => {
    const sel = selectedEntries();
    if (sel.length === 0) return;
    const n = sel.length;
    audit('food.delete', { mealSlot: 'multi', count: n });
    try {
      await deleteEntries(userId, sel);
    } catch (e) {
      logError('DiaryScreen.deleteSelected', e, { count: n });
      toast.show(n === 1 ? 'That food was not deleted. Try again in a moment.' : 'Those foods were not deleted. Try again in a moment.', { variant: 'error' });
      return;
    }
    // Haptics completion pass (2026-07-10): data-first, mirrors the
    // single-row requestDelete's commit beat -- fires only after the
    // bulk delete has actually landed.
    haptics.commit();
    exitSelection();
    dropEntryUndos(sel);
    await loadInView();
    toast.show(`${n} ${plural(n, 'food')} deleted.`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: async () => {
          try {
            await restoreEntries(userId, sel);
          } catch (e) {
            logError('DiaryScreen.undoDeleteSelected', e, { count: n });
            toast.show(n === 1 ? 'That food was not brought back. Try again in a moment.' : 'Those foods were not brought back. Try again in a moment.', { variant: 'error' });
            return;
          }
          await loadInView();
        },
      },
    });
  }, [selectedEntries, userId, exitSelection, loadInView, toast, dropEntryUndos]);

  // Delete a whole meal in one go (founder, 26 Dec 2026): a swipe on the meal's name. Every food of the person's own
  // in that meal, in one transaction, with one Undo that brings them all back. A followed tracker's food has its own
  // card and is never in a meal, so it is not touched.
  const deleteMeal = useCallback(async (slot) => {
    const rows = entriesBySlot[slot.key] ?? [];
    if (rows.length === 0) return;
    const n = rows.length;
    audit('food.delete', { mealSlot: slot.key, count: n });
    try {
      await deleteEntries(userId, rows);
    } catch (e) {
      logError('DiaryScreen.deleteMeal', e, { count: n });
      toast.show('That meal was not deleted. Try again in a moment.', { variant: 'error' });
      return;
    }
    haptics.commit();
    dropEntryUndos(rows);
    await loadInView();
    toast.show(`${n} ${plural(n, 'food')} deleted from ${slot.label}.`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: async () => {
          haptics.selection();
          try {
            await restoreEntries(userId, rows);
          } catch (e) {
            logError('DiaryScreen.undoDeleteMeal', e, { count: n });
            toast.show('That meal was not brought back. Try again in a moment.', { variant: 'error' });
            return;
          }
          await loadInView();
        },
      },
    });
  }, [entriesBySlot, userId, loadInView, toast, dropEntryUndos]);

  // "To today" (D230 R9/R10): the batched copy, one transaction. It used to
  // duplicate in silence while today was in view; now every day shows the
  // toast, and its Undo removes every row this copy wrote. A planned row in
  // the selection is not copied (the lib filters it), so the toast counts what
  // was written, not what was selected.
  const doCopySelectedToToday = useCallback(async () => {
    const sel = selectedEntries();
    if (sel.length === 0) return;
    const today = isoDate(new Date());
    try {
      // A followed tracker's food arrives by itself, so it is never copied (as the whole-day copy does).
      const followed = sel.some((e) => isSyncRef(e.food_ref))
        // eslint-disable-next-line global-require
        ? await require('../lib/food/trackerSync/shared').followedTracker(userId)
        : null;
      const source = withoutFollowedRows(sel, followed);
      if (source.length < sel.length && !source.some((e) => !e.is_planned)) {
        exitSelection();
        toast.show(`Food from ${TRACKER_LABEL[followed]} syncs on its own.`, { variant: 'info' });
        return;
      }
      if (!(await confirmItemsBeforeLogging(userId, source, mealPlanExcludeTags))) return;
      const { ids, skipped, copied } = await copyEntriesToDate(userId, source, today);
      exitSelection();
      if (selectedDate === today) await loadInView();
      if (ids.length === 0) {
        // Every eaten row was unloggable (retrying will not help), or the
        // selection held only planned meals (never copied).
        if (skipped > 0) toast.show('Those foods could not be copied.', { variant: 'error' });
        else toast.show('Nothing was added. Planned meals are not copied.', { variant: 'info' });
        return;
      }
      trackEntriesMoved('copy', ids.length);
      const left = skipped > 0 ? ` ${skipped} could not be copied.` : '';
      toast.show(`${ids.length} ${plural(ids.length, 'food')} copied to today.${left}`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: () => undoCopied(copied),
        },
      });
    } catch (e) {
      logError('DiaryScreen.copyToToday', e, { userId, count: sel.length });
      toast.show('Those foods were not copied. Try again in a moment.', { variant: 'error' });
    }
  }, [selectedEntries, userId, selectedDate, exitSelection, loadInView, undoCopied, toast, mealPlanExcludeTags]);

  // Food Diary audit 2026-10-16, item 6: a move says what it did, with an
  // Undo that puts each row back in the meal it came from (one batched
  // write of each row's own patch), and a failure is logged and said.
  const doMoveSelected = useCallback(async (slot) => {
    const sel = selectedEntries();
    setMovePickerVisible(false);
    if (sel.length === 0) return;
    // A followed tracker's meals are changed there, so a move leaves them.
    const moved = sel.filter((e) => e.meal_slot !== slot && !e._synced);
    if (sel.every((e) => e._synced)) toast.show('Meals from your tracker stay where they are. Change them there.', { variant: 'info' });
    try {
      await moveEntriesToSlot(userId, sel, slot);
    } catch (e) {
      logError('DiaryScreen.moveSelected', e, { count: sel.length, mealSlot: slot });
      toast.show(sel.length === 1 ? 'That food was not moved. Try again in a moment.' : 'Those foods were not moved. Try again in a moment.', { variant: 'error' });
      return;
    }
    exitSelection();
    await loadInView();
    if (moved.length === 0) return;
    const n = moved.length;
    trackEntriesMoved('move', n);
    toast.show(`Moved ${n} ${plural(n, 'food')} to ${mealSlotLabel(slot)}.`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: async () => {
          try {
            // Only the meal goes back: an edit made after the move stays
            // (review finding 6). The rest of the patch is the row as it is
            // now, read fresh.
            const now = new Map((await getFoodEntriesForDay(userId, selectedDate)).map((r) => [r.id, r]));
            // A food moved again, moved to another day or deleted since is left where it now is.
            const still = moved.filter((e) => now.get(e.id)?.meal_slot === slot);
            if (still.length > 0) await updateFoodEntries(userId, still.map((e) => ({
              id: e.id, patch: entryToPatch(now.get(e.id), { mealSlot: e.meal_slot }),
            })));
          } catch (e) {
            logError('DiaryScreen.undoMoveSelected', e, { count: n });
            toast.show(n === 1 ? 'That food was not moved back. Try again in a moment.' : 'Those foods were not moved back. Try again in a moment.', { variant: 'error' });
            return;
          }
          await loadInView();
        },
      },
    });
  }, [selectedEntries, userId, selectedDate, exitSelection, loadInView, toast]);

  // "Save as meal": snapshot the selected entries into a reusable saved
  // meal. Capture the items now (before the name prompt) so exiting
  // selection mid-prompt can't lose them.
  const mealItemsOf = (sel) => sel.map((e) => ({
      // A saved meal is the person's own: no tracker follows what it logs.
      foodRef: isSyncRef(e.food_ref) ? 'quick:adhoc' : e.food_ref,
      name: friendlyFoodName(e),
      quantityG: e.quantity_g,
      kcal: e.kcal,
      proteinG: e.protein_g,
      carbsG: e.carbs_g,
      fatG: e.fat_g,
      fibreG: e.fibre_g ?? null,
    }));
  const openSaveMeal = useCallback(() => {
    const sel = selectedEntries();
    if (sel.length === 0) return;
    setSaveMealItems(mealItemsOf(sel));
    setSaveMealName('');
  }, [selectedEntries]);
  // F2-6 (N-010): "Save as meal" on a meal's last line: that meal's foods, through the same sheet and writer.
  const openSaveMealForSlot = useCallback((slotKey) => {
    const sel = (entriesBySlot[slotKey] ?? []).filter((e) => !e.is_planned);
    if (sel.length < 2) return;
    setSaveMealItems(mealItemsOf(sel));
    setSaveMealName('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entriesBySlot]);

  const submitSaveMeal = useCallback(async () => {
    const name = saveMealName.trim();
    const items = saveMealItems;
    if (!name || !items || items.length === 0) { setSaveMealItems(null); return; }
    if (savingMealRef.current) return;
    // The sheet stays open until the write succeeds, so a failure keeps the name and the selection.
    savingMealRef.current = true;
    setSavingMeal(true);
    try {
      const mealId = await createSavedMeal(userId, { name, items });
      audit('food.saveMeal', { count: items.length });
      setSaveMealItems(null);
      exitSelection();
      toast.show(`"${name}" is in Saved meals.`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: async () => {
            try {
              await deleteSavedMeal(userId, mealId);
            } catch (e) {
              logError('DiaryScreen.undoSaveMeal', e, { userId });
              toast.show('That meal was not removed. You can delete it in Saved meals.', { variant: 'error' });
            }
          },
        },
      });
    } catch (e) {
      logError('DiaryScreen.saveMeal', e, { userId, count: items.length });
      toast.show('That meal was not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      savingMealRef.current = false;
      setSavingMeal(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveMealName, saveMealItems, userId, exitSelection]);

  // Wave 4 review, item 3 (data loss): a 'quick:*' entry (a quick add, or a
  // day imported from MyFitnessPal) has no food behind it and stores 0 g, so
  // the stand-in food below would carry 0 kcal per 100 g and any scaled save
  // would write 0 kcal over the entry. Such an entry is edited as FIXED: the
  // sheet hides its Amount block, and saveEditSheet keeps the entry's own
  // quantity, energy and macros; only the meal, the time and the note change.
  // (QuickAddSheet, which creates quick adds from typed figures, has no meal
  // time, day or delete, so the edit sheet stays the one place to change them.)
  // An entry with no grams to scale from (0 g, an older row) is edited the
  // same way: its figures are kept (item 1 of the 2026-10-16 audit).
  const isFixedEntry = (entry) => (typeof entry?.food_ref === 'string' && entry.food_ref.startsWith('quick:'))
    || !(Number(entry?.quantity_g) > 0);

  // A meal from another tracker is changed there, so a tap opens its own short sheet, not the editor.
  const [syncedEntry, setSyncedEntry] = useState(null);

  async function openEditSheet(entry) {
    // A row of the followed tracker is never edited here, on any phone.
    if (entry?._synced) { setSyncedEntry(entry); return; }
    const fixed = isFixedEntry(entry);
    const current = fixed ? null : await resolveFoodRef(userId, entry.food_ref).catch(() => null);
    // Item 1 (food Diary audit 2026-10-16): the sheet's figures are the
    // entry's own; the current food lends only its name, units and portions.
    setEditSheet({ entry, fixed, food: editFoodFromEntry(entry, current) });
  }

  async function saveEditSheet({ quantityG: sheetQuantityG, mealSlot, entryDate, weightState, eatenAt, note }) {
    const { entry, food } = editSheet;
    // A fixed entry keeps its own grams and figures whatever the sheet sends,
    // and (item 1) so does an entry whose grams are unchanged: a meal, time
    // or note edit writes the stored figures back exactly. Only a changed
    // amount is scaled, from the entry's own per-100 g figures.
    const fixed = isFixedEntry(entry);
    const sameGrams = !fixed && Math.round(Number(sheetQuantityG)) === Math.round(Number(entry.quantity_g));
    const keep = fixed || sameGrams;
    const quantityG = keep ? entry.quantity_g : sheetQuantityG;
    const scaled = keep
      ? {
        kcal: entry.kcal, proteinG: entry.protein_g, carbsG: entry.carbs_g,
        fatG: entry.fat_g, fibreG: entry.fibre_g ?? null,
      }
      // Founder ruling 2026-10-19: macros of the grams as weighed in the
      // entry's weight state (cookYield.js).
      : scaleMacrosAsWeighed(food, quantityG, weightState ?? entry.weight_state); // { kcal, proteinG, carbsG, fatG, fibreG }
    const patch = {
      entryDate,
      mealSlot,
      foodRef: entry.food_ref,
      quantityG,
      ...scaled,
      // Ultimate-Audit item 12: the sheet always sends the current basis label
      // (untouched or user-chosen); falls back to the entry's existing value
      // so a food with no raw/cooked choice never loses its prior label.
      weightState: weightState ?? entry.weight_state,
      // Item 15 data layer (kept after the meal-card layout restoration,
      // founder 2026-07-10): the sheet's optional eaten-at edit persists.
      // undefined leaves the stored value untouched (updateFoodEntry
      // preserves omitted fields); an explicit value or null writes through.
      ...(eatenAt !== undefined ? { eatenAt } : null),
      // D230 R20: the note ('' clears it; undefined leaves it).
      ...(note !== undefined ? { note } : null),
    };
    const written = await updateFoodEntry(entry.id, userId, patch);
    // D230 R17: update the row and the ring in place (a row moved to another
    // day leaves this one), then reconcile once in the background.
    // updateFoodEntry returns false for a row that no longer exists.
    if (written !== false) {
      applyInPlace(selectedDate, (rows) => patchEntry(rows, entry.id, {
        entry_date: entryDate,
        meal_slot: mealSlot,
        quantity_g: quantityG,
        kcal: scaled.kcal,
        protein_g: scaled.proteinG,
        carbs_g: scaled.carbsG,
        fat_g: scaled.fatG,
        fibre_g: scaled.fibreG ?? null,
        weight_state: weightState ?? entry.weight_state,
        ...(eatenAt !== undefined ? { eaten_at: eatenAt } : null),
        ...(note !== undefined ? { note: note === '' ? null : note } : null),
      }, selectedDate));
    }
    reconcileInBackground();
    sayEdited(entry, food, written, patch, keep ? null : { quantityG, kcal: scaled.kcal });
  }

  // What a save from the edit sheet did, with an Undo that writes the entry back exactly as it was. The amount only, never
  // energy or macros, so the words are the same while figures are withheld.
  function sayEdited(entry, food, written, patch, amount) {
    dropEntryUndos([entry]);
    if (written === false) {
      toast.show('That food is no longer in your diary, so nothing was changed.', { variant: 'info' });
      return;
    }
    const words = amount ? amountWords(food, amount.quantityG, amount.kcal) : null;
    const name = friendlyFoodName(entry);
    toast.show(words ? `${name} changed to ${words}.` : `${name} changed.`, {
      variant: 'undo',
      key: entryToastKey(entry.id),
      action: {
        label: 'Undo',
        onPress: async () => {
          try {
            if (!(await undoEntryEdit(userId, entry, patch))) {
              toast.show(`${name} has changed since, so it was left as it is.`, { variant: 'info' });
            }
          } catch (e) {
            logError('DiaryScreen.undoEdit', e, { mealSlot: entry.meal_slot ?? 'unknown' });
            toast.show('That change was not undone. Try again in a moment.', { variant: 'error' });
            return;
          }
          await loadInView();
        },
      },
    });
  }

  // Item 6 (food Diary audit 2026-10-16): a failed Remove is logged here and
  // re-thrown, so the sheet says so and stays open (it used to swallow the
  // failure and close as if the entry had gone). A failed Undo is said too.
  async function deleteFromEditSheet() {
    if (!editSheet?.entry) return;
    const removed = editSheet.entry;
    try {
      await deleteFoodEntry(removed.id, userId);
    } catch (e) {
      logError('DiaryScreen.deleteFromEditSheet', e, { mealSlot: removed.meal_slot ?? 'unknown' });
      throw e;
    }
    dropEntryUndos([removed]);
    applyInPlace(selectedDate, (rows) => removeEntry(rows, removed.id));
    reconcileInBackground();
    toast.show(`${friendlyFoodName(removed)} deleted.`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: async () => {
          try {
            await restoreFoodEntry(removed.id, userId);
          } catch (e) {
            logError('DiaryScreen.undoDeleteFromEditSheet', e, { mealSlot: removed.meal_slot ?? 'unknown' });
            toast.show('That food was not brought back. Try again in a moment.', { variant: 'error' });
            return;
          }
          applyInPlace(selectedDate, (rows) => insertEntry(rows, removed));
          reconcileInBackground();
        },
      },
    });
  }

  function lightTap() {
    // D2: routed through the vocabulary so reduce-motion silences it too.
    haptics.press();
  }

  // D230 R14: the write carries the DELTA and the database applies it in one
  // statement (adjustWaterMl), so two taps inside one await window both land;
  // the old closure read of `waterMl` wrote the same base twice. The screen
  // shows what the database returns, only for the day it was written to (a
  // day change mid-write must not paint one day's water on another), and
  // never an older write's total over a newer one's.
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const waterWriteSeqRef = useRef(0);
  const waterShownSeqRef = useRef(0);
  async function logWaterDelta(deltaMl) {
    if (deltaMl > 0) lightTap();
    const day = selectedDate;
    const seq = ++waterWriteSeqRef.current;
    try {
      const next = await adjustWaterMl(userId, day, deltaMl);
      if (selectedDateRef.current === day && seq > waterShownSeqRef.current) {
        waterShownSeqRef.current = seq;
        setWaterMl(next);
      }
    } catch (e) {
      logError('DiaryScreen.adjustWater', e, { userId, selectedDate: day, deltaMl });
      toast.show('That water was not saved. Try again in a moment.', { variant: 'error' });
    }
  }

  // Swipe-to-delete handler used by EntryRow. Optimistic delete + Undo toast
  // (food audit F-1): a swipe removes the row immediately and the toast offers
  // an 8s window to restore it, rather than a confirm dialog on every swipe.
  const requestDelete = useCallback(async (entry, closeSwipe) => {
    audit('food.delete', { mealSlot: entry?.mealSlot ?? 'unknown' });
    try {
      await deleteFoodEntry(entry.id, userId);
      // D2: a delete is a commit beat; the Undo restores with a light
      // selection tick. Fires AFTER the delete succeeds so a thrown delete
      // never gives a felt commit with nothing deleted (hostile review).
      haptics.commit();
      dropEntryUndos([entry]);
      // D230 R17: the row leaves the list and the ring moves now; one
      // background load() reconciles.
      applyInPlace(selectedDate, (rows) => removeEntry(rows, entry.id));
      reconcileInBackground();
      toast.show(`${friendlyFoodName(entry)} deleted.`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: async () => {
            haptics.selection();
            try {
              await restoreFoodEntry(entry.id, userId);
            } catch (e) {
              logError('DiaryScreen.undoSwipeDelete', e, { mealSlot: entry.meal_slot ?? 'unknown' });
              toast.show('That food was not brought back. Try again in a moment.', { variant: 'error' });
              return;
            }
            applyInPlace(selectedDate, (rows) => insertEntry(rows, entry));
            reconcileInBackground();
          },
        },
      });
    } catch (e) {
      // D138 contract: no optimistic removal happened above (the row only
      // leaves the list after the delete has SUCCEEDED, in place since D230
      // R17), so on failure there is nothing to revert - the row is still in
      // the list and the swipe panel just needs to close.
      logError('DiaryScreen.deleteFoodEntry', e, { entryId: entry?.id, mealSlot: entry?.mealSlot ?? 'unknown' });
      closeSwipe?.();
      toast.show('That food was not deleted. Try again in a moment.', { variant: 'error' });
    }
  }, [userId, selectedDate, applyInPlace, reconcileInBackground, toast, dropEntryUndos]);

  // Every whole-day copy is one batched, all-or-nothing write (copyEntriesToDate -> logFoodEntries, D230 R9/R10) of the
  // rows that CAN be logged; a legacy row that never can be is left out and counted. Planned meals are not copied, each
  // row keeps its time of day, and the toast's Undo removes exactly the rows written.
  // In-flight guard (release audit 2026-12, P2): a second call while one is running (a double tap, or a button then a
  // sheet row) would write the day twice, because the button stays up until load() refreshes. It is held from the first
  // read until the reload after the write has finished, whichever door called it, and is always released.
  const copyingRef = useRef(false);

  // Copying a day, in two steps shared by its two doors: a hold on the date and "Copy yesterday" copy INTO the day in
  // view; "Copy to today", on a past day, copies that day into today. This step reads both days and leaves out what must
  // not be copied; null when there is nothing to do, and the person has been told why.
  const prepareDayCopy = useCallback(async (sourceDate, targetDate) => {
    const srcEntries = await getFoodEntriesForDay(userId, sourceDate).catch(() => []);
    if (!srcEntries || srcEntries.length === 0) {
      toast.show('Nothing logged that day to copy.', { variant: 'info' });
      return null;
    }
    // Usability round one (F2-1, N-004, 2026-12-20): the whole-day copy never doubles a food. A food already
    // eaten in the same meal on the day it goes to (copyChecker; with the day as one list, the same food in the same amount) is left out and counted.
    // The rows on screen stand in for a failed read only when they are that day's rows; otherwise the copy fails
    // rather than risk doubling a food.
    const inView = targetDate === selectedDate;
    let here = null;
    try {
      here = await getFoodEntriesForDay(userId, targetDate);
    } catch (e) {
      logError('DiaryScreen.prepareDayCopy.target', e, { userId, inView });
      if (!inView) throw e;
    }
    here = here ?? (inView ? viewEntries : []);
    // A followed tracker's food arrives by itself, so it is never copied.
    const followed = [...srcEntries, ...here].some((e) => isSyncRef(e.food_ref))
      // eslint-disable-next-line global-require
      ? await require('../lib/food/trackerSync/shared').followedTracker(userId)
      : null;
    const isHere = copyChecker(here, { grouped, followed, slotOf: (slot) => foldedMealSlot(slot, mealsPerDay) });
    const isDuplicate = (e) => !e.is_planned && isHere(e);
    const source = withoutFollowedRows(srcEntries, followed);
    const trackerOnly = source.length < srcEntries.length
      ? `Food from ${TRACKER_LABEL[followed]} syncs on its own.` : null;
    const fresh = source.filter((e) => !isDuplicate(e));
    const already = source.filter((e) => !e.is_planned).length - fresh.filter((e) => !e.is_planned).length;
    if (fresh.filter((e) => !e.is_planned).length === 0 && trackerOnly) {
      toast.show(trackerOnly, { variant: 'info' });
      return null;
    }
    if (fresh.filter((e) => !e.is_planned).length === 0 && already > 0) {
      toast.show(inView ? 'Everything from that day is already logged.' : 'Everything from this day is already in today.', { variant: 'info' });
      return null;
    }
    return { fresh, already };
  }, [userId, selectedDate, toast, viewEntries, mealsPerDay, grouped]);

  // What the person is told once a day has been copied, with one Undo for all of it.
  const finishDayCopy = useCallback(async ({ ids, skipped, copied, already, where = '' }) => {
    await loadInView();
    if (ids.length === 0) {
      if (skipped > 0) {
        // Every eaten row on that day is one that can never be logged, so
        // "try again" would be a dead end; say plainly that it cannot.
        toast.show('That day could not be copied.', { variant: 'error' });
      } else {
        // The day held only planned meals, which are never copied.
        toast.show('Nothing logged that day to copy.', { variant: 'info' });
      }
      return;
    }
    // D88: one word for one thing. The rows of the diary are "foods" in every sentence.
    trackEntriesMoved('copy', ids.length);
    const left = (skipped > 0 ? ` ${skipped} could not be copied.` : '')
      + (already > 0 ? ` ${already} ${already === 1 ? 'was' : 'were'} already logged.` : '');
    toast.show(`Copied ${ids.length} ${plural(ids.length, 'food', 'foods')}${where}.${left}`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: () => undoCopied(copied),
      },
    });
  }, [loadInView, undoCopied, toast]);

  // Copy an earlier day into the day in view.
  const copyFromDate = useCallback(async (sourceDate) => {
    if (!userId || !sourceDate) return;
    if (copyingRef.current) return;
    copyingRef.current = true;
    try {
      const prepared = await prepareDayCopy(sourceDate, selectedDate);
      if (!prepared) return;
      const { fresh, already } = prepared;
      if (!(await confirmItemsBeforeLogging(userId, fresh, mealPlanExcludeTags))) return;
      const { ids, skipped, copied } = await copyEntriesToDate(userId, fresh, selectedDate);
      await finishDayCopy({ ids, skipped, copied, already });
    } catch (e) {
      logError('DiaryScreen.copyFromDate', e, { userId, sourceDate });
      toast.show('That day was not copied. Try again in a moment.', { variant: 'error' });
    } finally {
      copyingRef.current = false;
    }
  }, [userId, selectedDate, prepareDayCopy, finishDayCopy, toast, mealPlanExcludeTags]);

  // "Copy to today", on a past day (founder, 26 Dec 2026): that day's own foods into today's same meals.
  const copyDayToToday = useCallback(async () => {
    if (!userId || copyingRef.current) return;
    copyingRef.current = true;
    try {
      const today = isoDate(new Date());
      const prepared = await prepareDayCopy(selectedDate, today);
      if (!prepared) return;
      const { fresh, already } = prepared;
      if (!(await confirmItemsBeforeLogging(userId, fresh, mealPlanExcludeTags))) return;
      const { ids, skipped, copied } = await copyEntriesToDate(userId, fresh, today);
      await finishDayCopy({ ids, skipped, copied, already, where: ' to today' });
    } catch (e) {
      logError('DiaryScreen.copyDayToToday', e, { userId, sourceDate: selectedDate });
      toast.show('That day was not copied. Try again in a moment.', { variant: 'error' });
    } finally {
      copyingRef.current = false;
    }
  }, [userId, selectedDate, prepareDayCopy, finishDayCopy, toast, mealPlanExcludeTags]);

  // "Copy a previous day" picker (food audit F-3): open a list of recent days
  // with food logged, before the day in view, newest first (so the day before
  // the one in view leads when it has food); tapping one copies it in. Opened by holding the date (and by the date's
  // screen-reader action); the visible doors are "Copy yesterday" on today and "Copy to today" on a past day.
  const openCopyPicker = useCallback(async () => {
    if (!userId) return;
    haptics.selection();
    // Closed first, so a hold always opens the sheet: were it still counted as open, new days alone would not bring it up.
    setCopyDays(null);
    const days = await getRecentLoggedDays(userId, selectedDate, 14).catch(() => []);
    setCopyDays(days || []);
  }, [userId, selectedDate]);

  // Nutrition targets, in this tab's own stack (as the no-targets state opens
  // it), so the Nutrition tab stays lit and Back returns here.
  const openNutritionTargets = useCallback(() => {
    haptics.selection();
    navigation.navigate('NutritionTargets');
  }, [navigation]);

  const todayIso = isoDate(new Date());
  const isViewingToday = selectedDate === todayIso;
  // "Copy yesterday" (owner standard 2026-12-19, extended 26 Dec 2026): offered while the day before holds an eaten food
  // this day lacks (copyChecker), on any empty day, past or to come, and on today once it is started.
  const isInDay = copyChecker(viewEntries, { grouped, followed, slotOf: (slot) => foldedMealSlot(slot, mealsPerDay) });
  const canCopyYesterday = !selectionMode && Object.keys(yesterdaySlotEntries).length > 0
    && withoutFollowedRows(yesterdayEntries, followed).some((e) => !e.is_planned && !isInDay(e));
  // On any day with nothing in it the one list offers the copy inside its own empty card, under "Nothing logged yet.".
  const emptyCardCopies = !grouped && entries.length === 0;
  const showCopyYesterday = canCopyYesterday && !emptyCardCopies && (isViewingToday || entries.length === 0);
  const copyYesterdayLabel = isViewingToday
    ? 'Copy everything you ate yesterday into this day' : 'Copy everything you ate the day before into this day';
  const dayHasEaten = viewEntries.some((e) => !e.is_planned);
  // On a past day with food of the person's own, the same line offers that day's foods for today.
  const showCopyToToday = !selectionMode && selectedDate < todayIso
    && withoutFollowedRows(ownEntries, followed).some((e) => !e.is_planned);
  // "To today" is not offered where all it would act on is a followed tracker's food.
  const canCopySelection = viewEntries
    .filter((e) => !selectedIds.size || selectedIds.has(e.id))
    .some((e) => !e._synced);
  // What covers the page while a food is dragged: the pinned figures above, the selection bar below. The page moves briskly.
  const scrollEdges = { top: redesignTokens.hit.min, bottom: selectionMode ? 140 : 0, zone: 110, speed: 22 };
  const showDayChips = loaded && !selectionMode;
  const stackActions = useStackAtLargeText();
  const dateHeading = isViewingToday ? 'Today' : friendlyDate(selectedDate);
  // Item 12 (food Diary audit 2026-10-16): a day further back than yesterday
  // is already named by its date ("Tue 15 Sept"), so the line under it is not
  // repeated; Today, Yesterday and Tomorrow keep the date beneath them.
  const dateSubCopy = selectedDateDetail === dateHeading ? null : selectedDateDetail;
  const bottomInset = Math.max(0, Number(insets?.bottom) || 0);
  // Nothing is selected yet, so no action has anything to act on: each looks it and says it.
  const selAction = selectedIds.size > 0 ? { style: styles.selAction }
    : { style: [styles.selAction, styles.selActionOff], disabled: true, accessibilityState: { disabled: true } };
  const selectionBarStyle = useMemo(
    () => [styles.selectionBar, { backgroundColor: t.colors.surface, borderTopColor: t.colors.borderSubtle, paddingHorizontal: t.screenPadding, paddingBottom: redesignTokens.space.xl + bottomInset }],
    [bottomInset, t],
  );

  // The coach receipt chip (audit item 6), shared by the summary's footer and the target-less rings' footer:
  // shown only when the coach itself recently changed the calorie target, linking to that week's decision.
  const summaryFooter = coachingSetUp && targetsChangedRecently ? (
    <Press
      style={styles.targetsChangedRow}
      onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'CoachOutput', { weekStart: latestCoachOutput.weekStart, returnToTab: 'DiaryTab' }); }}
      label="Targets updated. See why."
    >
      <Icon name="information-circle-outline" role="inline" color={t.colors.textSecondary} />
      <Type role="detail" tone="muted" style={styles.targetsChangedText}>Targets updated. See why</Type>
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </Press>
  ) : null;
  // A past day the coach leaves out of its average says so (food/fullDays.js). Withheld with the day's figures.
  const partLogged = !figuresWithheld && coachingSetUp && !!targets?.targetKcal && selectedDate < todayIso
    && viewEntries.some((e) => !e.is_planned && e.kcal > 0)
    && !isFullDayOfEntries(selectedDate, viewEntries, { targetKcal: targets.targetKcal, todayKey: todayIso });

  // N7 round 2 (LOC-1074 review): at large text the row keeps "‹ date ›" and the tools on one line, so the calendar
  // glyph is dropped (the date is still the jump-to-date control) and the "Today" jump sits on its own line under
  // the row; with both inline, "Yesterday," / "Tomorrow," did not fit the room left and broke mid-word.
  const pagerLarge = pagerFontScale > 1.3;
  const jumpToToday = (
    <Button
      variant="secondary"
      size="sm"
      fullWidth={false}
      title="Today"
      onPress={() => { haptics.selection(); gotoToday(); }}
      accessibilityLabel="Jump to today"
    />
  );

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <View style={styles.scroll}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        onScroll={(e) => { onDragScroll(e); pinnedRef.current?.setScroll(e?.nativeEvent?.contentOffset?.y ?? 0); }}
        onContentSizeChange={onContentSizeChange}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: t.screenPadding }, tabRootContentStyle(t)]}
        // D230 R2: the pull-to-refresh spinner is ink; the scan button is
        // the Diary's one amber.
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.textSecondary} />}
      >
        {/* C5: a sideways flick here or below the meals changes day, as the arrows do; never over the meals, where a
            sideways drag is a row's own (see `daySwipe`). */}
        <GestureDetector gesture={daySwipe}>
        <View collapsable={false} onLayout={(e) => { panelTop.current = e.nativeEvent.layout.y; placePinned(); }}>
        {/* LOC-865 piece 8: the approved Diary header is the title alone. "Trends"
            (a labelled header action since the founder's 2026-09-22/23 order) is
            a row near the foot of the page with "Nutrition targets", as in the
            approved Diary frame; same destination (FoodInsights) and spoken label. */}
        <ScreenHeader title="Nutrition" />

        {/* F2-8 (N-031): the one allergy and diet question, above everything else on the tab (it takes the slot first, and
            nothing else here is a prompt at the top, so only one shows). */}
        {dietaryPromptVisible ? (
          <PromptCard
            style={styles.dietaryCard}
            title="Any allergies or foods you avoid?"
            line="Set them once and Volyume flags matching foods in search, scans and meal plans."
            actionLabel="Set dietary needs"
            actionKind="button"
            actionAccessibilityLabel="Set dietary needs"
            accessibilityLabel="Any allergies or foods you avoid? Set them once and Volyume flags matching foods in search, scans and meal plans."
            // Not marked as asked here: the card hides itself once a need is saved, and returns if they leave with none.
            onAction={() => navigateCrossTab(navigation, 'ProfileTab', 'SettingsDietary', { returnToTab: 'DiaryTab' })}
            // Usability round one (R1-4): "None" read as the current value of "Set dietary needs"; it is an answer to the question.
            secondaryLabel="No, none"
            secondaryAccessibilityLabel="No allergies or foods to avoid"
            onSecondary={() => markDietaryAsked('none')}
            onDismiss={() => markDietaryAsked('later')}
            dismissLabel="Not now"
            testID="diary-dietary-prompt"
            actionTestID="diary-dietary-set"
            secondaryTestID="diary-dietary-none"
            dismissTestID="diary-dietary-dismiss"
          />
        ) : null}

        {/* Founder decision 2026-10-20 ("Open the diary"): a person who has not
            set coaching up logs food and sees the day's totals; Meal plans and
            Targets stay behind setup. F-262: no set-up row here, the offer is
            made on the Coach screen only. */}

        {/* Day pager + compact options. Sits under the standard
            ScreenHeader so the Nutrition tab now matches Today, Train,
            Progress and You at the top, with day navigation as a
            secondary row rather than the whole header bar. */}
        {/* N7 (LOC-1074, approved frame): "‹ date ›" is one row at every text size. The date takes
            the room the 48 dp targets leave and wraps inside it (between the arrows) when it must; the arrows never
            drop to a second row. */}
        <View style={styles.dayPagerCard}>
          <Press label="Previous day" onPress={gotoYesterday} style={styles.dayPagerNav}>
            <Icon name="chevron-back" role="control" color={t.colors.textMuted} />
          </Press>
          {/* NAV-3: the date itself is the jump-to-date affordance, opening the native date picker so any day is
              reachable directly. Item 21 (the approved frame): a plain row, "Today, Tue 24 Nov". */}
          <Press
            label={`${dateSubCopy ? `${dateHeading}, ${dateSubCopy}` : dateHeading}. Jump to a date`}
            onPress={openDatePicker}
            onLongPress={openCopyPicker}
            accessibilityHint="Hold to copy food from another day."
            accessibilityActions={[{ name: 'copyDay', label: 'Copy from another day' }]}
            onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'copyDay') openCopyPicker(); }}
            style={styles.dateRow}
          >
            {pagerLarge ? null : <Icon name="calendar" role="inline" scale={textIconScale(pagerFontScale)} color={t.colors.textMuted} />}
            <Type role="label" style={styles.dateLabel}>{dateSubCopy ? `${dateHeading}, ${dateSubCopy}` : dateHeading}</Type>
          </Press>
          <Press label="Next day" onPress={gotoTomorrow} style={styles.dayPagerNav}>
            <Icon name="chevron" role="control" color={t.colors.textMuted} />
          </Press>
        </View>
        {/* "Today" jumps back from another day. */}
        {!isViewingToday ? <View style={styles.jumpTodayRow}>{jumpToToday}</View> : null}

        <View
          style={styles.macroRingsWrap}
          onLayout={(e) => { const { y, height } = e.nativeEvent.layout; panelEnd.current = y + height; placePinned(); }}
        >
          {/* The day's summary is the one approved panel in every state (LOC-1119, D2): the target form when
              coaching is set up and targets exist, the totals form (eaten, nothing remaining) otherwise. The
              legacy rings card is gone from the Diary. Nothing is painted before the day has loaded, so the
              approved loading frame is the pager and the skeleton only. A new user still sees the ring and the
              macro figures (founder device verdict 2026-07-12, D75), except under the wider safety chain, where the panel withholds them (owner answer 11 Dec 2026, F-257); a no-target user is offered the way out below.
              The "by meal" breakdown opens from a tap on the panel once anything is logged. */}
          {/* A day that failed to load and has nothing cached draws no summary: "0 kcal, nothing logged yet" would be
              false about a day that never loaded; the load-error state below says so instead. */}
          {loaded && !(loadError && viewEntries.length === 0) ? (
            <NutritionSummary
              rollup={rollup}
              targets={surfaceTargets}
              planned={plannedTotals}
              dayTypeLabel={coachingSetUp ? dayTypeChip : null}
              // As one list the day has no meals to split by, so the breakdown is offered only when it has more to say than
              // the card: meals when grouped, or what a tracker sent.
              onOpenBreakdown={(grouped ? viewEntries.length > 0 : mealBreakdown(viewEntries).rows.some((r) => r.key.startsWith('sync:')))
                ? () => setBreakdownVisible(true) : undefined}
              footer={summaryFooter}
              // F2-5: the card's last row, only when targets are set and the figures are shown (the panel itself
              // also draws nothing here in its withheld and totals-only forms).
              lastRow={surfaceTargets && !figuresWithheld ? (
                <NavRow
                  inPanel
                  label="Find foods that fit what is left"
                  accessibilityLabel="Find foods that fit what is left of today"
                  onPress={() => navigation.navigate('FoodSearch', { mealSlot: doorSlot(fitMealSlot), entryDate: selectedDate, initialTab: 'suggested' })}
                />
              ) : null}
              withheld={figuresWithheld}
            />
          ) : null}
          {loaded && partLogged ? (
            <Type role="detail" tone="muted" style={styles.partLogged}>Part logged, so your coach leaves this day out of your average.</Type>
          ) : null}
          {/* D138 item 4: a user with no nutrition targets sees rings with
              nothing to aim at and, until now, no way out of that state from
              the diary at all. Same copy and same destination as the "no
              targets" empty state in food search's Suggested tab
              (FoodSearchScreen.js renderSuggested), so the one way out reads
              identically wherever it is met. MacroRings' own target-less
              render is untouched: the rings still show the day's intake. */}
          {loaded && coachingSetUp && !effectiveTargets && !loadError ? (
            <View style={styles.noTargetsWrap}>
              <EmptyState
                compact
                icon="restaurant-outline"
                text="Set your targets first and Volyume can suggest meals that fit them."
                actionLabel="Set nutrition targets"
                onAction={() => navigation.navigate('NutritionTargets')}
                actionAccessibilityLabel="Set nutrition targets"
              />
            </View>
          ) : null}
          {/* F4-1e: one door for a person with no coaching and no own targets: the kit prompt, no dismiss. */}
          {ownDoor && !hasOwnTargets && !loadError ? (
            <PromptCard
              style={styles.noTargetsWrap}
              line="Set a calorie and protein target to log against."
              actionLabel="Set my own targets"
              actionKind="button"
              actionAccessibilityLabel="Set my own targets"
              accessibilityLabel="Set a calorie and protein target to log against."
              onAction={() => { haptics.selection(); setOwnSheetOpen(true); }}
              testID="diary-own-targets-prompt"
              actionTestID="diary-own-targets-set"
            />
          ) : null}
          {/* Founder device order 2026-08-17: the C5-P21-03 (D96) "New to
              macros? Read the 5-minute guide" row under the rings is
              removed. The guide itself (NutritionEducation) and its other
              two doors (NutritionTargetsScreen education card,
              ProSetupCompleteScreen) are untouched. Never re-add a standing
              education row to the Diary without a founder order. */}
        </View>

        {loaded && !selectionMode ? (
          // LOC-742 Step 7 (S9): the day's two doors sit under the summary,
          // one charcoal "Log food" and an outlined "Scan". They replace the
          // floating scan button (hidden below) so a food and a scan are
          // reached from the same place at every text size.
          <>
          <Button
            title="Log food"
            icon="add"
            onPress={() => { lightTap(); addFood(doorSlot(likelyMealSlot)); }}
            accessibilityLabel="Log food"
            style={styles.actionRow}
          />
          {showDayChips ? (
            // One row of equal-width secondary doors under the one primary: Scan and Saved meals, and, when it applies,
            // "Copy yesterday" (or, on a past day with food, "Copy to today") on its own full-width line beneath (three
            // across wrap their labels). "Copy yesterday" is offered when yesterday has food, on today or on an empty
            // day (never a future day); copying has its Undo toast and the in-flight guard in copyFromDate.
            // At large text each takes its own line, full width.
            <View style={styles.dayChips}>
              <View style={stackActions ? styles.actionCellStacked : styles.actionCell}>
                <Button
                  title="Scan"
                  icon="barcode-outline"
                  variant="secondary"
                  size="sm"
                  onPress={() => {
                    haptics.selection();
                    navigation.navigate('ScanBarcode', { entryDate: selectedDate, mealSlot: doorSlot(likelyMealSlot) });
                  }}
                  accessibilityLabel="Scan barcode"
                  // D230 R16: say what the tap does before it opens the camera.
                  accessibilityHint="Opens the camera to scan a barcode."
                />
              </View>
              <View style={stackActions ? styles.actionCellStacked : styles.actionCell}>
                <Button
                  title="Saved meals"
                  icon="restaurant-outline"
                  variant="secondary"
                  size="sm"
                  onPress={() => { lightTap(); navigation.navigate('MyMeals', { mealSlot: doorSlot(likelyMealSlot), entryDate: selectedDate }); }}
                  accessibilityLabel="Saved meals: log a meal you have saved into this day"
                  testID="diary-saved-meals"
                />
              </View>
              {showCopyYesterday ? (
                <View style={styles.actionCellStacked}>
                  <Button
                    // F2-1: on a day that already has food the same door adds only what is not there yet.
                    title={dayHasEaten ? 'Add the rest of yesterday' : 'Copy yesterday'}
                    icon="copy-outline"
                    variant="secondary"
                    size="sm"
                    onPress={() => copyFromDate(shiftDate(selectedDate, -1))}
                    accessibilityLabel={dayHasEaten
                      ? "Add the foods you ate yesterday that are not in this day yet"
                      : copyYesterdayLabel}
                    testID="diary-copy-yesterday"
                  />
                </View>
              ) : null}
              {showCopyToToday ? (
                <View style={styles.actionCellStacked}>
                  <Button
                    title="Copy to today"
                    icon="copy-outline"
                    variant="secondary"
                    size="sm"
                    onPress={copyDayToToday}
                    accessibilityLabel="Copy everything you ate on this day into today"
                    testID="diary-copy-to-today"
                  />
                </View>
              ) : null}
            </View>
          ) : null}
          </>
        ) : null}

        </View>
        </GestureDetector>

        {!loaded ? (
          <View style={{ gap: redesignTokens.space.sm }}>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : loadError && viewEntries.length === 0 ? (
          // EP-09/P-06: a load that FAILED must never read as "nothing logged
          // this day". Only shown when there is nothing already on screen to
          // preserve (a refresh failure with existing entries keeps showing
          // them, per the loadError branch not gating that case).
          <View>
            <EmptyState
              icon="cloud-offline-outline"
              title="Could not load this day"
              text="Your food log is safe on this phone."
              actionLabel="Try again"
              onAction={load}
              actionAccessibilityLabel="Try loading this day again"
            />
          </View>
        ) : (
          // D230 R1: the workspace is the same on every day. An empty day
          // renders these same meal cards, each in its empty state with its
          // one-tap usual foods, "Copy yesterday's <meal>" and the hour's
          // suggestion (MealSection), so the first food of the day is one
          // tap. The EmptyDiary card that used to replace them is retired;
          // its "Meal builder" is a door in the tools list below.
          <>
            {/* D231 (batch 3): ONE planned-meals line at the top of the meals
                ("3 planned meals . Mark all eaten . Clear"). It replaces the
                banner that sat at the foot of the page and the two one-time
                hint captions (D12 item 3's mark-eaten hint and the
                2026-07-09 plan-added teach). Same gating as the banner:
                planned meals present, not selecting. "Mark all eaten" is the
                banner's "Mark as eaten" (confirms the day's planned meals) and
                is not offered on a future day, where nothing can have been
                eaten yet (food Diary audit 2026-10-16, item 11); "Clear" is
                as before. Per-meal "Mark as eaten" stays on each meal card.
                A hold-to-select caption was removed 2026-07-13 (founder
                order) and is not re-added: the gesture still works and its
                once-ever key is still written on first use. */}
            <View style={styles.section} onLayout={(e) => { mealsSectionY.current = e.nativeEvent.layout.y; }}>
            {/* The unit of the figures below, so no row repeats it; nothing to name on a day with no food of their own. */}
            {grouped ? <SectionHeader title="Meals" /> : (
              <SectionHeader title="Food" meta={flatEntries.length > 0 ? <FlatFoodUnit figuresWithheld={figuresWithheld} /> : null} />
            )}
            {syncedBlocks.map((block) => (
              <View
                key={block.tracker}
                onLayout={(e) => { mealLayoutY.current[`sync:${block.tracker}`] = e.nativeEvent.layout.y; }}
              >
                <SyncedTrackerBlock
                  block={block}
                  syncedAt={isViewingToday ? syncReadAt : null}
                  // Links are kept only on the phone that made them, so a row without one came from another phone.
                  thisPhoneSyncs={thisPhoneSyncs && block.entries.every((e) => e._macrosKnown !== undefined)}
                  onOpen={openEditSheet}
                  onDelete={requestDelete}
                  selectionMode={selectionMode}
                  selectedIds={selectedIds}
                  onLongPressEntry={enterSelection}
                  onToggleSelect={toggleSelect}
                  figuresWithheld={figuresWithheld}
                />
              </View>
            ))}
            {plannedCount > 0 && !selectionMode ? (
              <View style={styles.plannedLineRow}>
                <PlannedMealsLine
                  count={plannedCount}
                  canMarkEaten={!isFutureDay}
                  onMarkAllEaten={handleConfirmPlanned}
                  onClear={handleClearPlanned}
                />
              </View>
            ) : null}
            {/* The flat list. A day whose only food came from a tracker has that tracker's card, so the empty line
                is not said under it. */}
            {!grouped && (flatEntries.length > 0 || syncedBlocks.length === 0) ? (
              <FlatFoodCard
                entries={flatEntries}
                copyYesterday={emptyCardCopies && canCopyYesterday
                  ? { onPress: () => copyFromDate(shiftDate(selectedDate, -1)), accessibilityLabel: copyYesterdayLabel } : null}
                // Nothing can have been eaten yet on a day to come.
                onMarkEaten={isFutureDay ? undefined : handleConfirmPlannedFood}
                onEdit={openEditSheet}
                onDelete={requestDelete}
                selectionMode={selectionMode}
                selectedIds={selectedIds}
                onLongPressEntry={enterSelection}
                onToggleSelect={toggleSelect}
                onReorder={reorderFoods}
                scrollRef={scrollRef}
                scrollOffset={scrollOffset}
                scrollEdges={scrollEdges}
                figuresWithheld={figuresWithheld}
              />
            ) : null}
            {grouped ? visibleSlots.map((slot) => (
              <View
                key={slot.key}
                onLayout={(e) => { mealLayoutY.current[slot.key] = e.nativeEvent.layout.y; }}
              >
                <MealSection
                  slot={slot}
                  entries={entriesBySlot[slot.key] ?? []}
                  usuals={slotUsuals[slot.key] ?? null}
                  onLogUsual={(food) => onLogUsual(food, slot.key)}
                  onEditUsual={(food) => onEditUsual(food, slot.key)}
                  /* D138 item 2: only on an empty meal, and only when
                     yesterday actually had food in this same meal. */
                  yesterdayCopy={
                    !(yesterdayLeftToCopy[slot.key]?.length)
                      ? null
                      : { label: `Yesterday's ${slot.label}`, count: yesterdayLeftToCopy[slot.key].length }
                  }
                  onCopyYesterday={() => copyYesterdaySlot(slot.key, slot.label)}
                  mealSuggestion={(entriesBySlot[slot.key]?.length) ? null : (slotMealSuggestion[slot.key] ?? null)}
                  onLogMealSuggestion={(suggestion) => onLogMealSuggestion(suggestion, slot.key)}
                  onAdd={() => addFood(slot.key)}
                  onEdit={openEditSheet}
                  onDelete={requestDelete}
                  selectionMode={selectionMode}
                  selectedIds={selectedIds}
                  onLongPressEntry={enterSelection}
                  onToggleSelect={toggleSelect}
                  onToggleSelectMeal={toggleSelectMeal}
                  onReorder={reorderFoods}
                  scrollRef={scrollRef}
                  scrollOffset={scrollOffset}
                  scrollEdges={scrollEdges}
                  onSaveAsMeal={() => openSaveMealForSlot(slot.key)}
                  onDeleteMeal={() => deleteMeal(slot)}
                  // "Add another meal" adds an empty meal to the day in view only, never to the standing count, so the
                  // same swipe on the last of those takes one away.
                  onRemoveMeal={addedMeals > 0 && prefMeals + addedMeals === mealsPerDay && slot.key === `meal_${mealsPerDay}`
                    ? () => setAddedMeals((n) => Math.max(0, n - 1)) : undefined}
                  // readOnly is a MealSection prop outside this screen's
                  // lane; Volyume is fully free, so it is always false.
                  readOnly={false}
                  figuresWithheld={figuresWithheld}
                  // One-tap "mark eaten" per meal (food audit item 1). Only
                  // offered when the day has happened; MealSection itself
                  // decides whether THIS slot has any planned rows to
                  // confirm.
                  onConfirmPlanned={!isFutureDay ? () => handleConfirmPlannedSlot(slot.key) : undefined}
                />
              </View>
            )) : null}
            {/* D230 R11: "Add another meal" keeps its words (it no longer shares a label with MyMeals' "Add meal", log
                a saved meal). It adds one meal to the day in view, always the next one on the page; the standing number
                is set in Nutrition targets. */}
            {grouped && !selectionMode ? (
              <View style={styles.addMealRow}>
                <Button
                  variant="tertiary"
                  size="sm"
                  fullWidth={false}
                  icon="add"
                  title="Add another meal"
                  onPress={() => { lightTap(); setAddedMeals(mealsPerDay + 1 - prefMeals); }}
                  accessibilityLabel="Add another meal"
                />
              </View>
            ) : null}
            </View>
          </>
        )}

        <GestureDetector gesture={daySwipeBelow}>
        <View collapsable={false}>
        <View style={styles.section}>
        <SectionHeader title="Water" />
        <WaterRow
          ml={waterMl}
          targetMl={waterTargetMl}
          onAdd={(amount) => { logWaterDelta(amount); if (amount >= 500) dismissWaterHint(); }}
          onSub={(amount) => { logWaterDelta(-amount); if (amount >= 500) dismissWaterHint(); }}
          onEditTarget={changeWaterTarget}
          showHint={showWaterHint}
          onDismissHint={dismissWaterHint}
        />
        </View>

        {/* RE-ANCHORED 2026-09-22/23 (founder order, live screenshot of the
            Nutrition tab: the day-tools Chips read as "ugly pills... only
            to one side", not features in their own right). The chip row
            (D138 item 3) is gone. The day's doors are full-width FeatureRow
            rows -- the SAME shared component and anatomy (icon tile, title,
            sub, chevron), never a copy -- flush in ONE bordered surface as a
            short list, a hairline between them, never cards inside a card,
            never confined to one side. "Trends" moved into the header's
            right slot (HeaderAction, in the ScreenHeader above); it is not
            repeated here.
            D230 R1 (the workspace is the same on every day): the list renders
            on every loaded day, empty or not. "Meal builder" is always a
            door; "Training days" keeps the EXACT banking gate
            (bankingAvailable: targets present, not floored, no open ED flag)
            so the ED-safety carve-out reads and tests the same.
            D231 (batch 3): the tools sit BELOW Water. */}
        {loaded && !selectionMode ? (
          <View style={styles.section}>
          <SectionHeader title="Plan" />
          <View style={[styles.featureRows, { backgroundColor: t.colors.surface }]}>
            {/* F4-2 (N-026): the meal builder's page is closed until coaching is set up, so the door is not drawn
                (the page keeps its closed line for a deep link). */}
            {coachingSetUp ? (
              <FeatureRow
                icon="nutrition"
                title="Meal builder"
                sub="Build a day or week from your targets."
                onPress={() => { lightTap(); navigation.navigate('MealPlan', { entryDate: selectedDate }); }}
                accessibilityLabel="Open meal builder for this day or week"
                divider
              />
            ) : null}
            {bankingAvailable ? (
              <FeatureRow
                icon="trendUp"
                title="Training days"
                sub={bankingRowSub}
                onPress={() => setBankSheetVisible(true)}
                accessibilityLabel="Plan training days or a higher-calorie day"
                divider
              />
            ) : null}
            {/* Design audit 2026-12-19 (#16): "Trends" and "Nutrition targets" were a second panel with no heading
                after Plan. They are rows of the Plan panel, in its row style; the same doors and spoken names.
                LOC-865 piece 8: Trends is the header action it used to be, moved; Nutrition targets exists only
                once coaching is set up (the condition the summary card's link had). */}
            <FeatureRow
              icon="calendar"
              title="Trends"
              accessibilityLabel="Open nutrition trends and export"
              onPress={() => { lightTap(); navigation.navigate('FoodInsights'); }}
              divider={coachingSetUp || (ownDoor && hasOwnTargets)}
            />
            {coachingSetUp ? <FeatureRow icon="list" title="Nutrition targets" onPress={openNutritionTargets} /> : null}
            {/* F4-1e: for a person with no coaching the same row opens their own numbers (edit or remove). Drawn
                only once numbers exist: before that the prompt above the Log food button is the one door. */}
            {ownDoor && hasOwnTargets ? (
              <FeatureRow
                icon="list"
                title="Nutrition targets"
                sub="Your own numbers"
                accessibilityLabel="Nutrition targets, your own numbers"
                onPress={() => { haptics.selection(); setOwnSheetOpen(true); }}
              />
            ) : null}
          </View>
          </View>
        ) : null}

        {/* D231 (batch 3): ONE offer at a time, below the tools instead of
            above the meals: the meal-reminder offer, else the barcode-fixes
            offer. Each keeps its own conditions and gates: the reminder offer
            is today only and resolveMealReminderOfferEligible hides it under
            calm mode or an open ED flag (both fail closed, see the effect
            above); the barcode offer is today only, once a first barcode-heal
            chain has completed and consent is still pending. While the
            reminder offer shows, the barcode offer waits.
            Item 9(c) (D141): the reminder offer is a calm, dismissible,
            one-time discovery offer for the opt-in meal-log reminder; its
            card shape is the barcode offer's (offCard styles reused, not
            duplicated) with a title line added since it needs one. D230 R4:
            both offers sit on the house Card. */}
        {/* Design audit 2026-12-19 (#15): both offers are the one dismissible prompt card (PromptCard): the panel's
            16 inset (they were 12, with their buttons 12 in), the action word, and "Not now" as the card's cross. */}
        {/* F2-8: one prompt at a time; the dietary question (safety) takes the slot first. */}
        {dietaryPromptVisible ? null : mealReminderOfferVisible ? (
          <PromptCard
            style={styles.offCard}
            title="Want a nudge to log?"
            line="A gentle reminder at your usual meal times can make logging easier. You choose the times, and you can turn it off any time."
            actionLabel="Set up reminders"
            // Design round 5 (X-024, 2026-12-20): the action is the kit's compact outlined button under the copy, not a bare link.
            actionKind="button"
            actionAccessibilityLabel="Set up meal reminders"
            accessibilityLabel="Set up meal reminders"
            // NotificationSettings lives in ProfileStack, so this diary
            // (DiaryStack) must cross-tab, same idiom as the OFF-consent
            // card's "Sharing settings" just below. Navigate first, then
            // dismiss, so the tap is never lost. F-282: it opens at the Meal
            // reminders section, not the top of the screen.
            onAction={() => {
              navigateCrossTab(navigation, 'ProfileTab', 'NotificationSettings', { section: 'meals', returnToTab: 'DiaryTab' });
              dismissMealReminderOffer();
            }}
            onDismiss={dismissMealReminderOffer}
            dismissLabel="Not now"
          />
        ) : showOffCard && selectedDate === isoDate(new Date()) ? (
          <PromptCard
            style={styles.offCard}
            line="Share barcode fixes? This helps food searches improve for everyone. It is off by default and you choose."
            actionLabel="Sharing settings"
            accessibilityLabel="Open sharing settings"
            // F4 (audit NAV-3): SettingsPrivacy lives in ProfileStack; the
            // old bare navigate silently no-opped AFTER dismissing the card,
            // destroying the affordance. Navigate first (cross-tab), and only
            // dismiss once the navigation has been issued.
            onPress={() => {
              navigateCrossTab(navigation, 'ProfileTab', 'SettingsPrivacy', { returnToTab: 'DiaryTab' });
              onDismissOffCard();
            }}
            onDismiss={onDismissOffCard}
            dismissLabel="Not now"
          />
        ) : trackerOffer && loaded && !loadError && dietaryAsked !== null && entries.length === 0 && selectedDate === isoDate(new Date())
          && !(ownDoor && !hasOwnTargets) && !calmOn && !edFlagOpen ? (
          // Tracker sync discovery: the last offer in the one slot, so it never sits beside another prompt. Quiet
          // under calm mode or an open ED flag, like the reminder offer.
          <PromptCard
            style={styles.offCard}
            title="Already logging in MyFitnessPal or Cronometer?"
            line="Volyume can read it for you, so there is nothing to enter twice."
            actionLabel="Set it up"
            accessibilityLabel="Set up tracker sync"
            onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'TrackerSync', { returnToTab: 'DiaryTab' })}
            onDismiss={dismissTrackerOffer}
            dismissLabel="Not now"
            testID="diary-tracker-prompt"
          />
        ) : null}
        </View>
        </GestureDetector>
      </ScrollView>
      <PinnedDaySummary
        ref={pinnedRef}
        rollup={rollup}
        targets={surfaceTargets}
        withheld={figuresWithheld}
        // Shown on the panel's own condition, so never over a day that did not load.
        ready={loaded && !(loadError && viewEntries.length === 0)}
        onPress={() => { haptics.selection(); scrollRef.current?.scrollTo({ y: 0, animated: true }); }}
      />
      </View>
      {/* The toast takes its own height out of the page instead of lying over it, so it never covers the food just added. */}
      {selectionMode ? null : <ToastSlot inline navigation={navigation} />}

      <OwnTargetsSheet
        visible={ownSheetOpen && ownDoor}
        onClose={() => setOwnSheetOpen(false)}
        row={hasOwnTargets ? targets : null}
        floorKcal={floorKcal}
        energyUnit={energyUnit}
        onSave={saveOwn}
        onRemove={removeOwn}
      />

      <SyncedMealSheet
        entry={syncedEntry}
        onClose={() => setSyncedEntry(null)}
        onOpenSync={() => { setSyncedEntry(null); navigateCrossTab(navigation, 'ProfileTab', 'TrackerSync', { returnToTab: 'DiaryTab' }); }}
        onRemove={() => { const entry = syncedEntry; setSyncedEntry(null); requestDelete(entry); }}
      />

      <FoodDetailSheet
        visible={!!editSheet}
        mode="edit"
        // F-257 (LOC-1214): the row this sheet opens from withholds its
        // figures under the wider chain, so the sheet withholds them too.
        figuresWithheld={figuresWithheld}
        food={editSheet?.food}
        initialQuantityG={editSheet?.entry?.quantity_g}
        initialMealSlot={editSheet?.entry?.meal_slot ?? 'snack'}
        initialEntryDate={editSheet?.entry?.entry_date ?? selectedDate}
        initialWeightState={editSheet?.entry?.weight_state}
        initialEatenAt={editSheet?.entry?.eaten_at ?? null}
        initialNote={editSheet?.entry?.note ?? null}
        // Item 7 (food Diary audit 2026-10-16): the sheet's meal chips are the
        // meals this Diary shows (the person's meals per day, any meal added
        // today, an old meal name that has food); the sheet adds the entry's
        // own meal if it is not among them.
        mealSlots={mealSlots}
        fixedMacros={editSheet?.fixed ? {
          kcal: editSheet.entry.kcal, protein: editSheet.entry.protein_g, carbs: editSheet.entry.carbs_g,
          fat: editSheet.entry.fat_g, fibre: editSheet.entry.fibre_g ?? null,
        } : null}
        onSave={saveEditSheet}
        onDelete={deleteFromEditSheet}
        // Phase 10 finding #2 (discoverability audit 2026-08-10): the only
        // way into multi-select was an undisclosed long press on the row.
        // A normal tap already opens this sheet, so its "Select entries"
        // action closes the sheet and enters the SAME selection mode
        // (enterSelection, :1010) pre-selecting the entry the user was
        // just looking at. No new state, no new writer.
        onSelectEntries={() => {
          const entry = editSheet?.entry;
          setEditSheet(null);
          if (entry) enterSelection(entry);
        }}
        onClose={() => setEditSheet(null)}
      />

      <MacroBreakdownSheet
        visible={breakdownVisible}
        entries={viewEntries}
        noMacrosRef={rollup?.calories_only_ref ?? null}
        dateLabel={friendlyDate(selectedDate)}
        onClose={() => setBreakdownVisible(false)}
        onSelectMeal={jumpToMeal}
        // D230 R3 (lane 1B): the one on-demand line about planned food, where
        // the rings card's standing line used to be.
        hasPlanned={plannedCount > 0}
      />

      {/* The floating scan button of the old layout is gone: "Scan" is the outlined
          button beside "Log food" under the summary (the approved frame, S9). */}

      {/* LOC-1016 (L1): the selection bar and the toast slot above it share one bottom-pinned column, so a
          failed delete, copy or move says so above the bar's actions, never on them. */}
      {selectionMode ? (
        <View style={styles.selectionDock} pointerEvents="box-none">
        <ToastSlot inline navigation={navigation} />
        <View style={selectionBarStyle}>
          <View style={styles.selTopRow}>
            <Press onPress={() => { haptics.selection(); exitSelection(); }} style={styles.selCancel} label="Cancel selection">
              <Icon name="close" role="control" />
            </Press>
            <Type role="labelStrong">{selectedIds.size === 0 ? 'Tap foods to select them' : `${selectedIds.size} selected`}</Type>
            {ownEntries.length > 0 ? (
              <Button
                variant="tertiary"
                size="sm"
                fullWidth={false}
                title={allSelected ? 'Select none' : 'Select all'}
                onPress={() => { haptics.selection(); toggleSelectAll(); }}
                style={styles.selAll}
                testID="diary-select-all"
              />
            ) : null}
          </View>
          <View style={styles.selActions}>
            {/* One list has no meals to move between. */}
            {grouped ? (
              <Press onPress={() => { haptics.selection(); setMovePickerVisible(true); }} {...selAction} label="Move to another meal">
                <Icon name="swap-vertical" role="row" />
                <Type role="detail">Move</Type>
              </Press>
            ) : null}
            {/* Haptics completion pass (2026-07-10): copying to today is a
                bulk food-log write (diary-marking), excluded per the
                campaign's ED-pattern-detection rule -- left without an
                added haptic. */}
            {canCopySelection && !isViewingToday ? (
              <Press onPress={doCopySelectedToToday} {...selAction} label="Copy to today">
                <Icon name="copy-outline" role="row" />
                <Type role="detail">To today</Type>
              </Press>
            ) : null}
            <Press onPress={() => { haptics.selection(); openSaveMeal(); }} {...selAction} label="Save selected as a meal">
              <Icon name="bookmark-outline" role="row" />
              <Type role="detail">Save meal</Type>
            </Press>
            <Press onPress={doDeleteSelected} {...selAction} label="Delete selected">
              <Icon name="trash-outline" role="row" color={t.colors.error} />
              <Type role="detail">Delete</Type>
            </Press>
          </View>
        </View>
        </View>
      ) : null}

      {/* D230 R4 (4.7): the four sheets this screen used to define inline
          are named components now, same behaviour and same state here. */}
      <DiaryMoveSheet
        visible={grouped && movePickerVisible}
        onClose={() => setMovePickerVisible(false)}
        mealSlots={mealSlots}
        onMove={doMoveSelected}
      />

      <SaveAsMealSheet
        busy={savingMeal}
        visible={!!saveMealItems}
        count={saveMealItems?.length ?? 0}
        name={saveMealName}
        onChangeName={setSaveMealName}
        onClose={() => setSaveMealItems(null)}
        onSave={submitSaveMeal}
      />

      <ChoiceSheet
        visible={waterPickerOpen}
        onClose={() => setWaterPickerOpen(false)}
        title="Daily water target"
        options={[2000, 2500, 3000, 3500, 4000].map((n) => ({ key: String(n), label: `${(n / 1000).toFixed(1)} L` }))}
        selectedKey={String(waterTargetMl)}
        onSelect={pickWaterTarget}
      />

      {/* Haptics completion pass (2026-07-10): copying a day's foods is a
          direct diary-write (food-logging), excluded per the campaign's
          ED-pattern-detection rule -- the rows carry no haptic. */}
      <CopyFromDaySheet
        days={copyDays}
        onClose={() => setCopyDays(null)}
        onPick={(day) => { setCopyDays(null); copyFromDate(day); }}
        energyUnit={energyUnit}
        figuresWithheld={figuresWithheld}
      />
      <CalorieBankSheet
        visible={bankSheetVisible}
        onClose={() => setBankSheetVisible(false)}
        weekDates={bankDays}
        weekStartKey={weekDates[0]}
        defaultBigDay={bankDefaultDay}
        baseTargetKcal={targets?.targetKcal ?? 0}
        floorKcal={floorKcal}
        bandMaxKcal={Math.round((targets?.targetKcal ?? 0) * 1.1)}
        existingBank={bankActiveThisWeek ? calorieBank : null}
        onApply={applyBank}
        onClear={clearBank}
        dayLabel={weekdayShort}
      />
      {/* NAV-3: date-jump. A read (viewing a different day), available in
          read-only too, same as the chevrons it sits beside. */}
      <DiaryDatePicker
        visible={datePickerVisible}
        valueIso={selectedDate}
        onChange={onPickDate}
        onClose={closeDatePicker}
      />
    </SafeAreaView>
  );
}

// Default daily hydration target; NU-9 made it a per-user preference (tap the
// value to change it; the key is in sync.js's synced pref list) instead of a
// hardcoded 3.0 L. WaterRow itself lives in src/components/food/ (D230 R4).
const WATER_TARGET_ML = 3000;
// Food Diary audit 2026-10-16, item 4: a burst of diary writes elsewhere
// reloads the day once.
export const DIARY_CHANGE_DEBOUNCE_MS = 250;
const WATER_TARGET_KEY = '@volyume_water_target_ml';

// Wave A C7 (2026-07-03): one-time hint flags, same convention as
// '@volyume_seen_workout_info' (ActiveWorkoutScreen).
const DIARY_FOOD_HINT_KEY = '@volyume_seen_diary_food_hint';
const DIARY_WATER_HINT_KEY = '@volyume_seen_diary_water_hint';
// Growth telemetry: counts only, bucketed; never blocks the diary.
function trackDiary(event, payload) {
  try { trackNow(event, payload); } catch (_) { /* telemetry never blocks the diary */ }
}
// One toast at a time speaks for a food (dropEntryUndos).
const entryToastKey = (id) => `diary-food:${id}`;
const trackPlannedConfirmed = (scope, n) => trackDiary('planned_meal_confirmed', { scope, items: toBucket('count', n) });
const trackEntriesMoved = (action, n) => trackDiary('diary_entries_moved', { action, items: toBucket('count', n) });

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  // The approved date row (item 21): chevron, calendar, "Today, Tue 24 Nov", chevron, all
  // plain (no boxes), each a 48 dp target.
  // The pager row is 48 tall and its first glyph (the chevron) sits 2 dp nearer the title than a heading's text, so
  // it takes 2 dp on top: the title-to-content gap is then the same as the other four tabs.
  dayPagerCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: redesignTokens.space.xxs, marginBottom: redesignTokens.space.sm },
  dayPagerNav: { minWidth: touchTarget.minimum, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  dateRow: { flex: 1, minWidth: 0, minHeight: touchTarget.minimum, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: redesignTokens.space.sm },
  jumpTodayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: redesignTokens.space.sm, marginBottom: redesignTokens.space.sm },
  dateLabel: { flexShrink: 1, textAlign: 'center' },
  selCancel: { width: touchTarget.minimum, height: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  selAction: { flex: 1, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center', gap: redesignTokens.space.xs },
  // Audit item 6: the quiet coach-receipt chip, a full touch target on one row.
  targetsChangedRow: { flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.xs, minHeight: touchTarget.minimum },
  targetsChangedText: { flexShrink: 1 },
  partLogged: { marginTop: redesignTokens.space.xs },
  // Two rows so a wide selection ("5 selected") and four labelled actions never
  // collide on a narrow screen the way a single row did: count + cancel on top,
  // the action set spread evenly beneath.
  selectionDock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  selectionBar: {
    paddingHorizontal: redesignTokens.space.lg,
    paddingTop: redesignTokens.space.md,
    paddingBottom: redesignTokens.space.xl,
    backgroundColor: colors.surface,
    borderTopWidth: 1, borderTopColor: colors.border,
    gap: redesignTokens.space.md,
  },
  selTopRow: { flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.sm },
  // A Button sits at the top of its row unless told otherwise; this one shares a line with the count.
  selAll: { marginLeft: 'auto', alignSelf: 'center' },
  selActionOff: { opacity: 0.5 },
  selActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  scroll: { flex: 1 },
  // Bottom padding clears the 56pt scan FAB (bottom: redesignTokens.space.sm) plus a gap,
  // so the water card / last food rows always scroll out from under it.
  scrollContent: { padding: redesignTokens.space.lg, paddingBottom: redesignTokens.space.tabBottom },
  macroRingsWrap: { marginBottom: redesignTokens.space.lg },
  // D138 item 4: the no-targets way out, tucked under the rings.
  noTargetsWrap: { marginTop: redesignTokens.space.md },
  // RE-ANCHORED 2026-09-22/23 (founder order), restyled LOC-865: the day's doors are ONE grey panel holding a
  // short list of flush FeatureRow children (the approved Diary frame's Panel of RowLinks); the colour is set at
  // the use site from the theme.
  featureRows: {
    borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
    paddingHorizontal: redesignTokens.space.lg,
    overflow: 'hidden',
  },
  // One section of the page: its heading, then ONE panel (the rule on Coach, Settings, Train and Progress).
  section: { marginTop: redesignTokens.space.sectionGap, gap: redesignTokens.space.headingGap },
  plannedLineRow: { paddingVertical: redesignTokens.space.sm },
  // The prompt card owns the surface, radius and inset (design audit 2026-12-19, #15); this is its place on the page.
  dietaryCard: { marginBottom: redesignTokens.space.lg },
  offCard: {
    marginTop: redesignTokens.space.sectionGap,
    marginBottom: redesignTokens.space.lg,
  },
  // Under the last card, on the same left edge as the text inside the cards.
  addMealRow: { minHeight: touchTarget.minimum, justifyContent: 'center', paddingHorizontal: redesignTokens.space.lg },
  actionRow: { marginBottom: redesignTokens.space.sm },
  dayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: redesignTokens.space.sm },
  // Equal-width cells: they share the row and wrap whole (never mid-button); at large text each is a full line.
  actionCell: { flexGrow: 1, flexBasis: touchTarget.minimum * 2, minWidth: 0 },
  actionCellStacked: { flexBasis: '100%' },
});

// CP-10 batch E (2026-07-10): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, shared
// by this file's two function-component scopes (DiaryScreen, WaterRow) so
// they can never drift out of step with each other or the frozen block.
// Pure layout keys (flex/gap/padding/width, no token) are correctly omitted
// -- there is nothing to unfreeze for them. Same pattern as
// AddCustomFoodScreen.js's buildLiveStyles (batch D). fontWeight.* is not
// part of useTheme()'s returned shape (src/hooks/useTheme.js -- it derives
// colors/fontSize/shadow/resolvedTheme/type only) because it never varies by
// theme/contrast, so it stays frozen wherever the source style spreads it.
// scanFab's shadow.lg DOES vary by theme (shadowOpacity only -- see
// src/styles/theme.js's lightShadowOpacity table), so that one opacity
// value is mirrored the same way a colour would be; the rest of the shadow
// shape (offset/radius/elevation/colour) is theme-invariant and stays
// frozen. The `selActionLabel`/`{ color: colors.error }` inline override on
// the Delete action is theme-neutral factual state (a destructive-action
// colour), not an ED-gated valence mapping, so it converts mechanically
// like every other colour token here.

function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    // Item 21 (redesign): the date row is a plain row, no box around it or
    // around its Today and tools controls.
  };
}
