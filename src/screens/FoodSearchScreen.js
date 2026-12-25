/**
 * FoodSearchScreen - the food picker (Move #1).
 *
 * Locked in UI_FLOWS_LOCKED.md and FOOD_DATA_STRATEGY_LOCKED.md.
 *
 * Sits between the Diary "Add food" tap and the actual log write. The
 * top is a browse subnav (GAP row 28): Recent, Suggested, Favourites,
 * Often, More. The search box under it searches the food database
 * from any tab (250ms-debounced waterfall: local cache first, then live
 * OFF + USDA), nothing shown until a 2+ char query. With no query each
 * tab shows its own list. Suggested lists what fits today: curated meals,
 * the person's own recipes and saved meals (each at the size that fits) and
 * single-food top-ups.
 *
 * Tap a row -> ServingPicker sheet -> "Add to diary". Long-press a row
 * to cycle its preference (favourite / "don't suggest"). Custom-food creation
 * lives on the Custom tab and as a fallback under the search results.
 *
 * Voice rules from COACHING_VOICE_SYNTHESIS_LOCKED.md.
 */
import { todayLocalKey } from '../lib/dayKey';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import useReturnToTab from '../hooks/useReturnToTab';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import useRaisedSafety from '../hooks/useRaisedSafety';
import {
  View, StyleSheet, Keyboard,
  ActivityIndicator, ScrollView, useWindowDimensions,
} from 'react-native';
import Type from '../components/Type';
import Icon, { textIconScale } from '../components/Icon';
import Press from '../components/Press';
import { NavRow, NavGroup } from '../components/NavRow';
import Chip from '../components/Chip';
import ChoiceSheet from '../components/ChoiceSheet';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import DismissButton from '../components/DismissButton';
import { usePageSide } from '../components/Page';
import { FlashList } from '@shopify/flash-list';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
// The list inside the sheet is gesture-handler's: react-native's own lost every
// drag to the sheet's pan gesture and could not be scrolled (2026-12-24).
import { ScrollView as SheetScrollView } from 'react-native-gesture-handler';
import { useFocusEffect } from '@react-navigation/native';
import { spacing, redesignTokens, withAlpha } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import SectionLabel from '../components/SectionLabel';
import { logError } from '../lib/errorLog';
import { SkeletonRow } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import {
  logFoodEntry, logFoodEntries, deleteFoodEntry, deleteFoodEntries, getFavourites,
  getDislikes, cycleFoodPreference, getAllCustomFoods, getFoodFrequents, getLocalFoodFrequents,
  getRollupForDay, getLoggedMealSlotsForDay, applyRecipeToDiary,
  upsertSlotRecent, getSlotRecents, getSlotRecentQuantities, resolveSlotRecentRefs,
  getEntriesForClockWindow,
} from '../lib/food/db';
import { rankAroundThisTime } from '../lib/food/aroundThisTime';
import { entryDateLine, shiftDate } from '../lib/food/diaryDates';
import { getNutritionTargets } from '../lib/database';
import { getCuratedCandidates, CURATED_MEALS, mealItems } from '../lib/food/curatedMeals';
import { withCuratedServing } from '../lib/food/curatedFoods';
import { rankSuggestions, mealsLeftToday, portionWords, scaleCuratedItems } from '../lib/food/mealSuggest';
import { loadOwnMealCandidates } from '../lib/food/ownMealCandidates';
// F1-4 (usability round one): the same remaining-today read and withhold the Diary and Today use.
import { readRemainingToday } from '../lib/food/remainingToday';
import { targetsForSurface } from '../lib/ownTargets';
import { isCoachingSetUp } from '../lib/coachingSetup';
// The diet, exclusions and allergen question a curated meal is offered and
// logged under, shared with the recipe ideas.
import { curatedCandidateFilters, confirmCuratedMeal, saveCuratedMealAsRecipe } from '../lib/food/curatedMealActions';
import { refreshFrequentsIfStale, mergeFrequents } from '../lib/food/frequents';
import {
  SEARCH_TABS, selectTabRows, rankByPersonalHistory, mergePersonalMatches,
} from '../lib/food/searchTabs';
import { searchFoods } from '../lib/food/waterfall';
import { searchNotice } from '../lib/food/searchOutcome';
import NetInfo from '@react-native-community/netinfo';
import { resolveFoodRefs } from '../lib/food/sources/localCache';
// Campaign 17A job 6: the ONE exclusion predicate, at the food-ref level.
import { foodRefExcluded } from '../lib/food/foodRoles';
import { usePackTagsVersion } from '../lib/food/packAllergenStore';
import { LOOKUP_DISCLOSURE } from '../lib/food/lookupDisclosure';
import {
  allergenHits, allergenHitDetails, allergenWarningText, splitByAllergen,
  ALLERGEN_SEARCH_NOTE_FILTERED, ALLERGEN_SEARCH_NOTE_PLAIN,
} from '../lib/food/allergenMatch';
import { audit } from '../lib/observability';
import { trackNow } from '../lib/telemetry/growth';
import { toBucket } from '../lib/telemetry/schema';
import * as haptics from '../lib/haptics';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { energyUnitLabel, formatEnergy, formatNumber, formatWithUnit, spokenEnergy } from '../lib/format';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import KeyboardAvoid from '../components/KeyboardAvoid';
import ModalHeader from '../components/ModalHeader';
import Button from '../components/Button';
import FoodDetailSheet from '../components/food/FoodDetailSheet';
import { confirmFoodBeforeLogging, confirmItemsBeforeLogging } from '../lib/food/allergenGuard';
import FoodLineReviewSheet from '../components/food/FoodLineReviewSheet';
import QuickAddSheet from '../components/food/QuickAddSheet';
import CuratedMealSheet from '../components/food/CuratedMealSheet';
import BottomSheet from '../components/BottomSheet';
import FoodRow from '../components/food/FoodRow';
import SwipeActionsRow, { swipeAccessibilityProps } from '../components/SwipeActionsRow';
import SearchBar from '../components/SearchBar';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { mealSlotLabel, foldedMealSlot, buildMealSlots, inferMealSlotForHour, DEFAULT_MEALS_PER_DAY } from '../lib/food/mealSlots';
import { mealSlotChoices } from '../components/food/useMealSlotChoices';
import { scaleMacros, resolveServingG } from '../lib/food/macros';
import { nativeGramsForRef, scaleMacrosAsWeighed } from '../lib/food/cookYield';
import { buildFoodEntryPayload, buildSlotRecentPayload } from '../lib/food/loggingPayloads';
import { parseFoodLine, isFoodLine, portionFor, matchFoodLineParts } from '../lib/food/foodLine';
import useScreenReady from '../lib/telemetry/useScreenReady';
import { plural } from '../lib/displayFormat';
import useHideNumbers from '../hooks/useHideNumbers';
import { shown } from '../lib/hideNumbers';

// F1-2: the quiet heading over the other meals' recents.
const OTHER_MEALS_HEADING = 'From other meals';

const EMPTY_COPY = {
  recents: 'Your recent foods will appear here after you log them.',
  favourites: 'No favourites yet. Hold a food to star it.',
  frequents: 'Foods you log often will appear here.',
};

const EMPTY_ICON = {
  recents: 'time-outline',
  favourites: 'star-outline',
  frequents: 'repeat-outline',
};

// D230 R7: "Around this time" looks back over the last 60 days (other days
// only), so a habit counts while it is still a habit.
// The quiet kind label on a suggestion that is the person's own.
const OWN_KIND_LABEL = { recipe: 'Your recipe', saved: 'Your meal' };

const AROUND_LOOKBACK_DAYS = 60;
// F1-1: at least this many recents at the opened meal and the list leads, with the search box left unfocused.
const REPEATS_FIRST_MIN = 3;
// F1-2: the Recent tab's whole list, this meal's rows and the other meals' together.
const RECENT_LIST_CAP = 30;

// LOC-865 (F-258): the lookup sentence lives in lib/food/lookupDisclosure.js so the barcode scanner says the same
// thing (LOC-1024); re-exported here for the callers that import it from the screen.
export { LOOKUP_DISCLOSURE };
// LOC-1024 (F-260): the typed search now hides foods whose name matches an allergen the person set, and says so.

export default function FoodSearchScreen({ navigation, route }) {
  const { user, userProfile, energyUnit } = useAppStore(useShallow((s) => ({
    user: s.user,
    userProfile: s.userProfile,
    energyUnit: s.accessibility?.energyUnit ?? 'kcal',
  })));
  const userId = user?.id;
  // Energy DISPLAY unit (kcal | kj): display-only, applied at the render sites
  // below. plateKcal and every macros.kcal stay kcal for the maths/log writes.
  const toast = useToast();
  const t = useTheme();
  // F1-3: the three doors stack one to a line from the kit's earlier switch (1.15), because "Saved meals" wraps inside a third of the row from about 1.2x.
  const { fontScale } = useWindowDimensions();
  const doorsStacked = useStackAtLargeText('pointScale');
  // The page's side padding, from the token (24, or 16 at 360 wide and under).
  const side = usePageSide();
  // This screen is a root-stack modal outside the tab navigator (RootNavigator.js),
  // so nothing else absorbs the bottom system inset for the sticky plateBar footer.
  const insets = useSafeAreaInsets();
  const entryDate = route?.params?.entryDate ?? todayLocalKey();
  // F3: a route that names no meal used to file the food under the old 'snack'
  // key, which draws a separate Snacks card. It now defaults to the numbered
  // meal for the time of day on today (the same pick the diary's barcode
  // button makes), or Meal 1 on another day, over the person's own meals per
  // day. A route that names a meal is untouched.
  const routeMealSlot = route?.params?.mealSlot ?? null;
  const [prefMeals, setPrefMeals] = useState(DEFAULT_MEALS_PER_DAY);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem('@volyume_meals_per_day').then((v) => {
      const n = parseInt(v, 10);
      if (active && Number.isFinite(n) && n >= 1) setPrefMeals(n);
    }).catch(() => {}); // no preference keeps the default ladder, as the diary does
    return () => { active = false; };
  }, []);
  // Memoised so the default does not drift across an hour boundary while the
  // screen is open (it feeds several effect dependencies below).
  const defaultMealSlot = useMemo(() => {
    if (routeMealSlot) return routeMealSlot;
    const keys = buildMealSlots([], prefMeals, false).map((m) => m.key);
    return entryDate === todayLocalKey() ? inferMealSlotForHour(new Date().getHours(), keys) : keys[0];
  }, [routeMealSlot, prefMeals, entryDate]);
  // F1-2 (usability round one, N-002): the meal this add logs to is shown in the header and is one tap to change
  // (the meal chooser below). A choice made there wins over the route's or the clock's pick; every list reloads for it
  // because they all read `mealSlot`. It is stored only in this screen: nothing is written until a food is logged.
  const [slotOverride, setSlotOverride] = useState(null);
  const [showMealChooser, setShowMealChooser] = useState(false);
  const mealSlot = slotOverride ?? defaultMealSlot;

  // LOC-882 D4 (R241): the name of a meal is the one the diary draws. The diary shows a Breakfast, Lunch or Dinner
  // entry under the numbered card it folds into (foldedMealSlot), so a route that names the old key still reads
  // "Meal 2", not "Lunch", here. The stored slot key is unchanged.
  const slotName = useCallback((key) => mealSlotLabel(foldedMealSlot(key, prefMeals)), [prefMeals]);

  // F1-1 (usability round one): a caller that wants the keyboard says so with `focusSearch: true`, or by handing in a
  // typed `initialQuery`. Either keeps the search box focused on open whatever the lists hold.
  const routeQuery = typeof route?.params?.initialQuery === 'string' ? route.params.initialQuery : '';
  const searchIntent = route?.params?.focusSearch === true || routeQuery.trim().length > 0;
  const [query, setQuery] = useState(routeQuery);
  // Round 2 (M-008): the tab strip scrolls where the tabs do not fit (360, or large text); a fade on the right edge says
  // there is more, and goes once the strip is scrolled to its end.
  const [tabsMore, setTabsMore] = useState(false);
  const tabsDims = useRef({ content: 0, view: 0, x: 0 });
  const syncTabsMore = () => {
    const d = tabsDims.current;
    setTabsMore(d.content > d.view + 4 && d.x + d.view < d.content - 4);
  };
  // Open straight on a chosen tab when routed in with one (the empty-diary
  // "What should I eat?" CTA and the diary macro-finish strip pass
  // initialTab: 'suggested' to land on the deterministic suggestion list).
  const [activeTab, setActiveTab] = useState(route?.params?.initialTab ?? 'recents');
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  // LOC-1024 (F-260): a typed search hides foods whose name matches an allergen the person set; this shows them.
  const [showAllergenMatches, setShowAllergenMatches] = useState(false);
  const quickSavedRef = useRef(false);
  // Multi-add plate: tap a row's + to drop a default serving here, then
  // log the whole plate in one pass. Disabled in recipe pick mode (which
  // returns a single ingredient). Mirrors MacroFactor's fastest workflow.
  const [plate, setPlate] = useState([]);
  const loggingPlateRef = useRef(false); // CALC-3: prevents double-tap double-log
  const [showPlate, setShowPlate] = useState(false);
  // Foods picked but not yet logged are not dropped by the cross, back or a swipe without asking.
  const { allowLeave } = useUnsavedChangesGuard(navigation, plate.length > 0, {
    title: 'Discard these foods?',
    message: 'The foods you picked have not been added to your diary.',
  });
  const isRecipePick = route?.params?.pickMode === 'recipe';
  const [results, setResults] = useState([]);
  const [recents, setRecents] = useState([]);
  // D138: the search box should grab the keyboard for a new-food user (an
  // empty recents list means there is nothing to tap instead), but keep the
  // repeat path showing its list untouched. Starts false so a first render
  // never steals focus before loadBrowse has actually reported back.
  const [recentsLoaded, setRecentsLoaded] = useState(false);
  // The last read of the browse lists failed: an empty list is then unknown, not empty.
  const [browseFailed, setBrowseFailed] = useState(false);
  // F1-1 (usability round one, N-001; RE-RULES LOC-865 "focused on open, always"): REPEATS FIRST. When the opened
  // meal's Recent list holds 3 or more foods the screen opens with that list in view and the search box NOT focused
  // (a tap on the box brings the keyboard); with fewer than 3 it opens focused, as before. An explicit search intent
  // (`focusSearch`, `initialQuery`), a recipe pick (no meal, no recents to repeat) and a screen opened on a tab other
  // than Recent (`initialTab`, e.g. 'suggested') decide on their own: intent and pick stay focused, a chosen tab stays
  // unfocused. The choice is made ONCE, when the first load reports back; a later reload never moves the keyboard.
  const browseTabAsked = !!route?.params?.initialTab && route.params.initialTab !== 'recents';
  const [autoFocusSearch, setAutoFocusSearch] = useState(searchIntent || isRecipePick);
  const focusDecidedRef = useRef(searchIntent || isRecipePick || browseTabAsked);
  const recentCountRef = useRef(0);
  // Recents from the person's OTHER meals (F1-2): shown under "From other meals" below this meal's own.
  const [otherRecents, setOtherRecents] = useState([]);
  // Bumped by the empty Recent tab's "Search for a food": a new key remounts the search box, which focuses on mount.
  const [searchFocusKey, setSearchFocusKey] = useState(0);
  useScreenReady('FoodSearch', recentsLoaded);
  // C8: Today's "Log food" passes `returnToTab`, so Back goes to Today rather than the diary this stack roots on.
  useReturnToTab(navigation, route);
  // food_ref -> last portion used in THIS slot (Campaign 17B job 2).
  const [slotPortions, setSlotPortions] = useState(() => new Map());
  // D230 R7: the foods eaten around this clock time on other days, resolved,
  // each carrying the portion last eaten (last_quantity_g) so its "+" and its
  // sheet both start from that portion. Empty unless adding to today.
  const [aroundRows, setAroundRows] = useState([]);
  const [favouriteRows, setFavouriteRows] = useState([]);
  const [favouriteRefs, setFavouriteRefs] = useState(new Set());
  const [dislikeRefs, setDislikeRefs] = useState(new Set());
  const [customRows, setCustomRows] = useState([]);
  const [frequentRows, setFrequentRows] = useState([]);
  const [searching, setSearching] = useState(false);
  // Distinguish "no live results because you're offline" from a genuine miss.
  // The waterfall returns [] for both (live sources time out to [] silently),
  // so on an empty result we probe connectivity, mirroring ScanBarcodeScreen.
  const [searchOffline, setSearchOffline] = useState(false);
  // null | 'online' (the online library did not answer) | 'error' (the search
  // did not finish). Either way the list is not the whole answer (searchNotice).
  const [searchFailure, setSearchFailure] = useState(null);
  const [searchAttempt, setSearchAttempt] = useState(0); // bumped by Try again
  const [picker, setPicker] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [loadedMeta, setSuggestMeta] = useState(null);
  // Item 42: a score or flag raised since these reads withholds what is left on this render.
  const raised = useRaisedSafety(userId);
  const raisedAny = raised.scoff || raised.edFlag;
  const suggestMeta = useMemo(
    () => (raisedAny && loadedMeta?.hasTargets ? { ...loadedMeta, figuresWithheld: true, remainingKcal: null } : loadedMeta),
    [raisedAny, loadedMeta],
  );
  const [loggingMealId, setLoggingMealId] = useState(null);
  const [savingMeal, setSavingMeal] = useState(false);
  const savingMealRef = useRef(false);
  // The suggested curated meal opened in the detail sheet (its items + the free
  // "add to taste" suggestions). Tapping a meal opens this rather than logging
  // instantly, so the user can see what's in it and what they can add.
  const [mealSheet, setMealSheet] = useState(null);

  const debounceRef = useRef(null);
  const searchRequestRef = useRef(0);

  // D230 R7: "Around this time". What the person has eaten within 90 minutes
  // of this clock time on other days in the last 60 days, ranked by how
  // often (aroundThisTime.js, pure), the slot recents left out so no food is
  // offered twice, then resolved in ONE batched call. Shown only when adding
  // to today: the clock time says nothing about another day. Local data and
  // a pure ranking only: no network, no randomness.
  const loadAroundThisTime = useCallback(async (slotRecentRefs) => {
    const today = todayLocalKey();
    if (!userId || entryDate !== today) { setAroundRows([]); return; }
    try {
      const entries = await getEntriesForClockWindow(userId, {
        fromDate: shiftDate(today, -AROUND_LOOKBACK_DAYS),
        toDate: shiftDate(today, -1),
      });
      const ranked = rankAroundThisTime(entries, { nowMs: Date.now(), excludeRefs: slotRecentRefs });
      if (!ranked.length) { setAroundRows([]); return; }
      const refMap = await resolveFoodRefs(userId, ranked.map((r) => r.foodRef));
      const rows = [];
      for (const r of ranked) {
        const food = refMap.get(r.foodRef);
        if (food) rows.push({ ...food, last_quantity_g: r.quantityG });
      }
      setAroundRows(rows);
    } catch (e) {
      logError('FoodSearchScreen.loadAroundThisTime', e, { mealSlot });
      setAroundRows([]);
    }
  }, [userId, entryDate, mealSlot]);

  // F1-2 (usability round one, N-002): the Recent tab lists THIS meal's recents first and then, under a quiet heading,
  // foods the person logged at their other meals that are not already shown (most logged first). The whole list is
  // capped at 30 rows. Local reads only (the same per-meal table, one read per other meal, one batched resolve); a
  // failure leaves the group out and never the list.
  const loadOtherRecents = useCallback(async (ownRefs) => {
    if (!userId || isRecipePick) { setOtherRecents([]); return; }
    try {
      const keys = new Set([
        ...buildMealSlots([], prefMeals, true).map((m) => m.key),
        'breakfast', 'lunch', 'dinner', 'snack',
      ]);
      keys.delete(mealSlot);
      const lists = await Promise.all([...keys].map((k) => getSlotRecents(userId, k, 10).catch(() => [])));
      const best = new Map();
      for (const rows of lists) {
        for (const r of rows || []) {
          if (!r?.food_ref || ownRefs.has(r.food_ref)) continue;
          const prev = best.get(r.food_ref);
          if (!prev || (Number(r.log_count) || 0) > (Number(prev.log_count) || 0)) best.set(r.food_ref, r);
        }
      }
      const room = Math.max(0, RECENT_LIST_CAP - ownRefs.size);
      const ranked = [...best.values()]
        .sort((a, b) => (Number(b.log_count) || 0) - (Number(a.log_count) || 0))
        .slice(0, room);
      const refMap = ranked.length
        ? await resolveSlotRecentRefs(userId, ranked.map((r) => r.food_ref))
        : new Map();
      const out = [];
      for (const r of ranked) {
        const food = refMap.get(r.food_ref);
        if (food) out.push({ ...food, last_quantity_g: r.last_quantity_g });
      }
      setOtherRecents(out);
    } catch (e) {
      logError('FoodSearchScreen.loadOtherRecents', e, { mealSlot });
      setOtherRecents([]);
    }
  }, [userId, mealSlot, prefMeals, isRecipePick]);

  // Browse lists (Recents / Favourites / Custom) + the preference ref
  // sets that drive each row's star/exclude icon. Reloaded on focus so
  // a log or a long-press toggle since last visit shows fresh.
  const loadBrowse = useCallback(async () => {
    if (!userId) return;
    try {
      const [recentRows, favRows, disRows, customRaw] = await Promise.all([
        // "Add again" (COMP-002): this slot's most-logged foods, not the
        // global recency list. last_quantity_g rides along so the detail
        // sheet pre-fills the portion the user used here last time. T1
        // (world-class audit 2026-07-03): a saved meal or recipe that has
        // earned its own slot-recent row (via applySavedMealToDiary /
        // applyRecipeToDiary) ranks in this exact same list, by the exact
        // same log_count/last_logged_at order, no separate pool.
        getSlotRecents(userId, mealSlot, 10),
        getFavourites(userId),
        getDislikes(userId),
        getAllCustomFoods(userId),
      ]);
      // D138 latency ruling: one batched resolve for every recent ref instead
      // of a round-trip per row. resolveSlotRecentRefs mirrors
      // resolveSlotRecentRef row-for-row, including the saved meal's
      // synthetic 'meal:<id>' branch (no per-100g profile to resolve) and
      // deferring everything else, a recipe's 'recipe:<id>' ref included, to
      // the same resolution resolveFoodRefs would give it.
      const recentRefMap = recentRows.length
        ? await resolveSlotRecentRefs(userId, recentRows.map((r) => r.food_ref))
        : new Map();
      const recentResolved = [];
      for (const r of recentRows) {
        const food = recentRefMap.get(r.food_ref);
        if (food) recentResolved.push({ ...food, last_quantity_g: r.last_quantity_g });
      }
      setRecents(recentResolved);
      recentCountRef.current = recentResolved.length;
      const otherLoad = loadOtherRecents(new Set(recentRows.map((r) => r.food_ref)));
      // D230 R7: excludes this slot's own recents (the raw list, so a food
      // that failed to resolve above is still never offered twice). Runs
      // beside the loads below and is awaited before this reports back, so
      // the search box's autofocus (below) knows whether there is anything
      // to tap.
      const aroundLoad = loadAroundThisTime(recentRows.map((r) => r.food_ref));
      // Campaign 17B job 2: the remembered portion for EVERY food in this
      // slot, not just the ten in the list above. A food reached through
      // search, favourites, frequents or custom now opens the sheet at the
      // portion the user actually used for that exact food here last time.
      // Preselected only - never auto-submitted; the sheet still confirms.
      getSlotRecentQuantities(userId, mealSlot)
        .then((m) => setSlotPortions(m))
        .catch((e) => { logError('FoodSearchScreen.loadSlotPortions', e, { mealSlot }); });

      setFavouriteRefs(new Set(favRows.map((f) => f.food_ref)));
      // D138 latency ruling: one batched resolve instead of one round-trip
      // per favourite row.
      const favSlice = favRows.slice(0, 50);
      const favRefMap = favSlice.length
        ? await resolveFoodRefs(userId, favSlice.map((f) => f.food_ref))
        : new Map();
      const favResolved = [];
      for (const f of favSlice) {
        const food = favRefMap.get(f.food_ref);
        if (food) favResolved.push(food);
      }
      setFavouriteRows(favResolved);

      setDislikeRefs(new Set(disRows.map((d) => d.food_ref)));

      setCustomRows((customRaw || []).map((c) => ({
        ...c,
        food_ref: `custom:${c.id}`,
        source: 'custom',
      })));
      await aroundLoad;
      await otherLoad;
      setBrowseFailed(false);
    } catch (e) {
      // Tolerated: the tabs say the list did not load and search still works.
      setBrowseFailed(true);
      logError('FoodSearchScreen.loadBrowse', e, { mealSlot });
    } finally {
      // D138: gate the search box's autoFocus on this having actually
      // reported back (success or failure), never on the pre-load empty
      // state, so a genuine "no recents" case autofocuses exactly once.
      setRecentsLoaded(true);
      // F1-1: decided once, from this meal's own Recent list. Fewer than 3 repeats: nothing to tap, so the keyboard is
      // the useful first move (the box remounts focused, because autoFocus only acts on mount). 3 or more: leave it.
      if (!focusDecidedRef.current) {
        focusDecidedRef.current = true;
        if (recentCountRef.current < REPEATS_FIRST_MIN) setAutoFocusSearch(true);
      }
    }
  }, [userId, mealSlot, loadAroundThisTime, loadOtherRecents]);

  // Frequents is server-computed; pull a fresh snapshot if the local
  // cache is stale, then resolve the refs for display. Lazy: only runs
  // when the Frequents tab is actually opened.
  const loadFrequents = useCallback(async () => {
    if (!userId) return;
    try {
      await refreshFrequentsIfStale(userId);
      // The device's own counts rank first; the server snapshot only fills the
      // places the local diary cannot (a fresh install or a new phone).
      const [local, server] = await Promise.all([
        getLocalFoodFrequents(userId, { days: 30, limit: 20 }).catch((e) => {
          logError('FoodSearchScreen.loadFrequents.local', e);
          return [];
        }),
        getFoodFrequents(userId, 20).catch(() => []),
      ]);
      const rows = mergeFrequents(local, server, 20);
      // D138 latency ruling: one batched resolve instead of one round-trip
      // per frequent row.
      const refMap = rows.length
        ? await resolveFoodRefs(userId, rows.map((r) => r.food_ref))
        : new Map();
      const resolved = [];
      for (const r of rows) {
        const food = refMap.get(r.food_ref);
        if (food) resolved.push(food);
      }
      setFrequentRows(resolved);
    } catch (e) {
      // Tolerated: the tab shows the last cache or its empty state.
      logError('FoodSearchScreen.loadFrequents', e);
    }
  }, [userId]);

  // The user's own foods (favourites, frequents, this slot's "add again"
  // recents) normalised into the ranker's single-food candidate shape, so the
  // Suggested tab can offer a single-food top-up ("Add 150g chicken breast")
  // beside the curated meals, not meals alone. De-duped by food_ref (a food
  // can appear in more than one list) and with disliked + quick-add refs
  // dropped (a long-pressed "hidden" food must not resurface as a suggestion).
  // Pure mapping of already-loaded rows; no extra fetch, fully deterministic.
  // The standing exclusions the suggestion list must honour: the user's
  // "never show me this" foods and their allergen tags, the same two lists
  // the meal-plan layer reads.
  const suggestExclusions = useMemo(() => ({
    excludeFoodKeys: userProfile?.mealPlanExcludeFoods,
    excludeTags: userProfile?.mealPlanExcludeTags,
  }), [userProfile?.mealPlanExcludeFoods, userProfile?.mealPlanExcludeTags]);
  // LOC-1024 (F-260): the person's allergen tags, [] when none are set.
  const packVersion = usePackTagsVersion(); // F5-5: rows re-check when stored pack tags finish loading
  const allergenTags = useMemo(
    () => (Array.isArray(userProfile?.mealPlanExcludeTags) ? userProfile.mealPlanExcludeTags : []),
    [userProfile?.mealPlanExcludeTags],
  );

  const suggestFoodCandidates = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const f of [...favouriteRows, ...frequentRows, ...recents, ...customRows]) {
      const ref = f?.food_ref;
      if (!ref || seen.has(ref)) continue;
      if (dislikeRefs.has(ref)) continue;
      // ALLERGENS AND DIETARY RULES ARE ABSOLUTE (Campaign 17A job 6). This
      // list is built from the user's OWN favourites, frequents, recents and
      // custom foods, and it honoured dislikes but not the standing
      // exclusions - so a food they had loved, then excluded, kept appearing
      // as a suggestion. "A previously loved food that becomes excluded
      // disappears from future suggestions/plans immediately."
      if (foodRefExcluded(ref, suggestExclusions)) continue;
      // Their own foods carry no allergen tags, so the name and pack data are matched.
      if (allergenTags.length && allergenHits(f, allergenTags).length) continue;
      if (typeof ref === 'string' && ref.startsWith('quick:')) continue; // quick-add has no real macros
      // Recipes and saved meals come from loadOwnMealCandidates, which checks every ingredient.
      if (typeof ref === 'string' && (ref.startsWith('recipe:') || ref.startsWith('meal:'))) continue;
      seen.add(ref);
      out.push({
        foodRef: ref,
        name: f.name,
        kcal100: f.kcal_100g,
        protein100: f.protein_100g,
        carbs100: f.carbs_100g,
        fat100: f.fat_100g,
        // carried through for the one-tap log of a suggested food
        fibre100: f.fibre_100g ?? null,
        source: f.source ?? null,
        servingG: f.serving_g ?? null,
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- packVersion: the name check reads stored pack data
  }, [favouriteRows, frequentRows, recents, customRows, dislikeRefs, suggestExclusions, allergenTags, packVersion]);

  // Meal suggestions + single-food top-ups, sized to one meal's share of what's
  // left today. Pulls the day's targets + intake, works out how many meals
  // remain, filters the curated library to the user's diet + this slot, then
  // ranks the curated meals, the user's own recipes and saved meals AND their
  // own foods together, each meal at the size that fits. Lazy: only runs when
  // the Suggested tab is open.
  const loadSuggested = useCallback(async () => {
    if (!userId) return;
    setSuggestLoading(true);
    try {
      const [storedTargetsRow, rollup, loggedSlots, mealsPerRaw, left, ownMeals] = await Promise.all([
        getNutritionTargets(userId),
        getRollupForDay(userId, entryDate),
        getLoggedMealSlotsForDay(userId, entryDate),
        AsyncStorage.getItem('@volyume_meals_per_day'),
        // F1-4: what is left today, with the Diary's own withhold (calm mode, an open ED flag, a positive screening
        // score, a failed read). Null (a failed read) is treated as withheld below: the figures fail closed.
        readRemainingToday({
          userId,
          dayKey: entryDate,
          sex: userProfile?.sex ?? null,
          calorieBank: userProfile?.calorieBank ?? null,
          scoffScore: userProfile?.scoffScore,
          coachingSetUp: isCoachingSetUp(userProfile),
        }).catch(() => null),
        // The person's own recipes and saved meals, with the same avoid list, allergens and "don't suggest" foods.
        loadOwnMealCandidates(userId, curatedCandidateFilters(userProfile, dislikeRefs)),
      ]);
      // F4-1c: a person who has not set coaching up has targets only when the row is their own typed one.
      const targetsRow = targetsForSurface(storedTargetsRow, { coachingSetUp: isCoachingSetUp(userProfile) });
      if (!targetsRow) {
        setSuggestions([]);
        setSuggestMeta({ hasTargets: false });
        return;
      }
      // "Plan a bigger day": size from the day's target as the Diary shows it (bank included), when it may show.
      const targets = (left && left.withheld !== true && left.effective) || {
        kcal: targetsRow.targetKcal,
        protein: targetsRow.proteinG,
        carbs: targetsRow.carbsG,
        fat: targetsRow.fatG,
      };
      const consumed = rollup
        ? { kcal: rollup.kcal_total, protein: rollup.protein_g, carbs: rollup.carbs_g, fat: rollup.fat_g }
        : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
      const parsedMeals = parseInt(mealsPerRaw, 10);
      const mealsPerDay = (parsedMeals >= 3 && parsedMeals <= 8) ? parsedMeals : 4;
      const mealsLeft = mealsLeftToday(mealsPerDay, loggedSlots);
      // Dietary-needs build 2026-07-09: suggestions share the plan layer's
      // hard exclusions (avoid list + allergens), the user's own foods, recipes
      // and saved meals included. Their lists and history are not filtered.
      //
      // Campaign 17B job 8: and a food marked "don't suggest" on its own row
      // counts here too. The curated meals were filtered by the profile's
      // avoid list only, so a curated meal could reintroduce the very food
      // the user had just told us not to suggest. Search RESULTS and history
      // are untouched - this is the choosing path, not the looking path.
      const candidates = getCuratedCandidates({
        slot: mealSlot,
        ...curatedCandidateFilters(userProfile, dislikeRefs),
      });
      const figuresWithheld = !left || left.withheld === true;
      const { suggestions: ranked, remaining, perMeal } = rankSuggestions({
        targets, consumed, savedMeals: [...candidates, ...ownMeals], foods: suggestFoodCandidates, slot: mealSlot, mealsLeft, limit: 12,
        // A sized meal also stays within the figure the line above the list states, when it is shown.
        maxKcal: figuresWithheld ? null : left.remainingKcal,
        // Withheld: nothing is sized or ordered by what is left.
        withheld: figuresWithheld,
      });
      setSuggestions(ranked);
      // F1-4 / ED-safety: every figure that states what is LEFT (the header line and the per-meal share) is drawn only
      // when the Diary's own rule lets the day's figures show. `figuresWithheld` is true unless that read said otherwise.
      setSuggestMeta({
        hasTargets: true, remaining, perMeal, figuresWithheld,
        remainingKcal: figuresWithheld ? null : left.remainingKcal,
      });
    } catch (e) {
      logError('FoodSearchScreen.loadSuggested', e, { mealSlot });
      setSuggestions([]);
      setSuggestMeta({ failed: true });
    } finally {
      setSuggestLoading(false);
    }
  // raisedAny: sized and ordered again, without what is left, once something is raised.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, userProfile, entryDate, mealSlot, suggestFoodCandidates, dislikeRefs, raisedAny]);

  useFocusEffect(useCallback(() => { loadBrowse(); }, [loadBrowse]));
  // ED-safety: the Suggested tab is named for what is left only when the day's figures may show. It reads
  // "Meal ideas" until readRemainingToday says so, and stays that way on a withheld or failed read.
  const [loadedShown, setFiguresShown] = useState(false);
  const figuresShown = loadedShown && !raisedAny;
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      try {
        const left = await readRemainingToday({
          userId,
          dayKey: entryDate,
          sex: userProfile?.sex ?? null,
          calorieBank: userProfile?.calorieBank ?? null,
          scoffScore: userProfile?.scoffScore,
          coachingSetUp: isCoachingSetUp(userProfile),
        });
        if (active) setFiguresShown(!!left && left.withheld !== true);
      } catch (e) {
        // Fails closed: with no reading, nothing is sized from the energy left.
        logError('FoodSearchScreen.figuresShown', e);
        if (active) setFiguresShown(false);
      }
    })();
    return () => { active = false; };
  }, [userId, userProfile, entryDate]));
  useEffect(() => { if (activeTab === 'frequents') loadFrequents(); }, [activeTab, loadFrequents]);
  useEffect(() => { if (activeTab === 'suggested') loadSuggested(); }, [activeTab, loadSuggested]);
  // Coming back from Nutrition targets: read again while the list is still waiting for them.
  const needsTargetsRef = useRef(false);
  needsTargetsRef.current = activeTab === 'suggested' && suggestMeta?.hasTargets === false;
  useFocusEffect(useCallback(() => { if (needsTargetsRef.current) loadSuggested(); }, [loadSuggested]));
  // Close the plate review once the last item is removed.
  useEffect(() => { if (showPlate && plate.length === 0) setShowPlate(false); }, [showPlate, plate.length]);

  // Debounced waterfall search. The search box searches the food database
  // from any browse tab (250ms debounce), Suggested included (NU-9: it was
  // the one tab that hid the box). With no query each tab shows its own list.
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 2) {
      searchRequestRef.current += 1;
      setResults([]);
      setSearching(false);
      setSearchOffline(false);
      setSearchFailure(null);
      return;
    }
    const requestId = searchRequestRef.current + 1;
    searchRequestRef.current = requestId;
    setSearching(true);
    setSearchFailure(null);
    // A newer query, or leaving the screen, cancels this one's online request.
    const abort = new AbortController();
    debounceRef.current = setTimeout(async () => {
      let failure = null;
      let own = []; // the phone's matches, kept if the rest fails
      try {
        const rows = await searchFoods(userId, q, {
          limit: 25,
          signal: abort.signal,
          typed: true,
          onLocal: (rows) => { own = rows; if (rows.length > 0 && searchRequestRef.current === requestId) setResults(rows); },
          onOnlineFailure: () => { failure = 'online'; },
        });
        if (searchRequestRef.current !== requestId) return;
        setResults(rows);
        setSearchFailure(failure);
        // Only a no-hit or failed search is ambiguous. A saved-food (local) hit
        // that needed no network is never flagged offline.
        if (rows.length === 0 || failure) {
          let offline = false;
          try {
            const state = await NetInfo.fetch();
            offline = state?.isConnected === false || state?.isInternetReachable === false;
          } catch (e) {
            // Connectivity probe itself failed: leave the generic miss copy.
            logError('FoodSearchScreen.connectivityProbe', e);
          }
          if (searchRequestRef.current === requestId) {
            setSearchOffline(offline);
            // Growth telemetry (adversarial review, minor): one event per
            // settled query, and only when the device was online. An empty
            // result with no network says nothing about the food database.
            // Length only, never text.
            // Nor does one the online library did not answer.
            if (!offline) {
              try { if (!failure) trackNow('food_search_empty', { query_length: toBucket('count', q.length) }); } catch (_) { /* telemetry never blocks search */ }
            }
          }
        } else if (searchRequestRef.current === requestId) {
          setSearchOffline(false);
        }
      } catch (e) {
        logError('FoodSearchScreen.search', e, { queryLength: q.length });
        if (searchRequestRef.current !== requestId) return;
        setResults(own);
        setSearchOffline(false);
        setSearchFailure('error');
      } finally {
        if (searchRequestRef.current === requestId) setSearching(false);
      }
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abort.abort();
    };
  }, [query, userId, searchAttempt]);

  // LOC-865 (F-269): the search box is focused the moment the screen opens (so typing is
  // the first move), which means the keyboard can be up when a food is chosen. It is put
  // away here, before the sheet opens, so the amount sheet never sits over or behind it
  // and the sheet's own field takes the keyboard when it is wanted. Still one tap on the
  // row, one on "Add to <meal>": the tap budget is unchanged.
  function openPicker(food) {
    Keyboard.dismiss();
    setPicker({ food });
  }

  // Add one serving of a food to the plate (no sheet). Tapping the row still
  // opens the detail sheet for a custom quantity. Food audit F-2: prefer the
  // user's LAST logged portion for this slot+food when the row carries one (the
  // "Add again" recents list does), so one-tap re-add uses the remembered
  // portion, matching the prefill the detail sheet already shows, instead of a
  // generic serving. Falls back to the default serving, then 100 g.
  // LOC-1024 / LOC-1207 (F-260): a food that matches an allergen the person set (a recipe by its
  // ingredients) is confirmed before it is logged or added, through the one shared guard.
  const confirmAllergen = (food) => confirmFoodBeforeLogging(userId, food, allergenTags);

  async function addToPlate(food) {
    if (!(await confirmAllergen(food))) return;
    const servingG = resolveServingG(food);
    const macros = scaleMacros(food, servingG); // { kcal, proteinG, carbsG, fatG, fibreG }
    const item = {
      key: `${food.food_ref}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      food,
      quantityG: servingG,
      ...macros,
    };
    setPlate((p) => [...p, item]);
  }

  // One-tap re-log (the owner's 2026-12-19 standard: a repeat is ONE tap). On the
  // Recent, Favourites and Often tabs (no typed search, nothing already on the
  // plate) the row's "+" logs that food NOW at the amount the row states (the
  // last-used portion for this meal, else one serving), into the meal and day
  // this screen was opened for, with the house undo toast, and the screen STAYS
  // OPEN so several can be added in a row. Everywhere else (a typed search, the
  // Suggested and More tabs, a plate already started) "+" still adds to the plate
  // for a deliberate multi-pick, and "Log N" writes it. The row body still opens
  // the amount sheet. The allergen guard runs FIRST, exactly as for the plate and
  // the sheet, so a food that shows a warning is still confirmed before it is
  // written. The toast carries no figures (calm mode shows the same words), and
  // the tap makes no haptic: it writes the diary (diary-marking exception).
  const isOneTapLog = () => !isRecipePick
    && (activeTab === 'recents' || activeTab === 'favourites' || activeTab === 'frequents')
    && query.trim().length < 2
    && plate.length === 0
    && !(lineParked && lineParked.length > 0);

  async function quickLogFood(food) {
    if (!userId || loggingPlateRef.current) return; // in-flight guard: a double-tap never logs twice
    loggingPlateRef.current = true;
    try {
      if (!(await confirmAllergen(food))) return;
      const quantityG = resolveServingG(food);
      audit('food.add', {
        source: food.source ?? 'unknown',
        mealSlot,
        fromScan: false,
        surface: 'oneTapRelog',
      });
      const entryId = await logFoodEntry(userId, buildFoodEntryPayload({
        entryDate,
        mealSlot,
        foodRef: food.food_ref,
        quantityG,
        food,
      }));
      await upsertSlotRecent(userId, buildSlotRecentPayload({
        mealSlot,
        foodRef: food.food_ref,
        quantityG,
      })).catch((e) => { logError('FoodSearchScreen.quickLogFood.slotRecent', e, { mealSlot }); }); // derived memory only; never fail the log
      toast.show(`${food.name ?? 'Food'} added to ${slotName(mealSlot)}.`, {
        variant: 'undo',
        action: { label: 'Undo', onPress: async () => { await deleteFoodEntry(entryId, userId); } },
      });
    } catch (e) {
      logError('FoodSearchScreen.quickLogFood', e, { mealSlot });
      toast.show('That food was not added. Try again in a moment.', { variant: 'error', duration: 5000 });
    } finally {
      loggingPlateRef.current = false;
    }
  }

  function removeFromPlate(key) {
    setPlate((p) => p.filter((it) => it.key !== key));
  }

  const plateKcal = useMemo(() => plate.reduce((s, it) => s + (it.kcal || 0), 0), [plate]);

  // Log every plate item to the meal, then return to the diary.
  // D230 R6: the plate closes with the house undo toast ("3 foods added to
  // Breakfast.", one food: "Oats added to Breakfast."), and its Undo removes
  // every row this log wrote: the ids come back from the one write.
  // D230 R10: the whole plate is ONE logFoodEntries call (one transaction, one
  // rollup, one sync schedule, each row validated as a single write is), so it
  // is all or nothing. A failure leaves the diary and the plate exactly as
  // they were, which is why the old "2 of 3 foods were added" sentence is gone:
  // that half-state can no longer happen.
  async function logPlate() {
    const plateSize = plate.length;
    const written = await writeItems(plate, () => { setPlate([]); setShowPlate(false); });
    // Growth telemetry: several foods logged in one go (the plate flow).
    if (written && plateSize >= 2) {
      try { trackNow('food_plate_logged', { items: toBucket('count', plateSize) }); } catch (_) { /* telemetry never blocks logging */ }
    }
  }

  // The one write behind the plate AND the typed-line review (D230 R13): the
  // same single logFoodEntries call, the same slot-recent memory, the same
  // toast with its Undo, the same failure copy. `items` carry
  // { food, quantityG, kcal, proteinG, carbsG, fatG, fibreG }; `onWritten`
  // clears whatever the rows came from, after a successful write only.
  async function writeItems(items, onWritten, { rethrow = false, scanNext = null } = {}) {
    if (!items.length) return false;
    // CALC-3: in-flight guard so a double-tap can't log the whole plate twice
    // (each write mints fresh ids, so duplicates can't be deduped).
    if (loggingPlateRef.current) return false;
    loggingPlateRef.current = true;
    const total = items.length;
    // An item may carry its own meal, day, basis and note (a food added from
    // the sheet chose them there); the plate's own items use this screen's.
    const slotOf = (it) => it.mealSlot ?? mealSlot;
    const slots = [...new Set(items.map(slotOf))];
    try {
      const writtenIds = await logFoodEntries(userId, items.map((it) => ({
        entryDate: it.entryDate ?? entryDate,
        mealSlot: slotOf(it),
        foodRef: it.food.food_ref,
        quantityG: it.quantityG,
        kcal: it.kcal,
        proteinG: it.proteinG,
        carbsG: it.carbsG,
        fatG: it.fatG,
        fibreG: it.fibreG,
        ...(it.weightState !== undefined ? { weightState: it.weightState } : null),
        ...(it.note ? { note: it.note } : null),
      })));
      for (const it of items) {
        if (it.skipSlotRecent) continue; // quick adds and curated meals keep no per-food memory
        // eslint-disable-next-line no-await-in-loop
        await upsertSlotRecent(userId, {
          mealSlot: slotOf(it),
          foodRef: it.food.food_ref,
          quantityG: it.quantityG,
          weightState: it.weightState,
        }).catch((e) => { logError('FoodSearchScreen.logPlate.slotRecent', e, { mealSlot }); }); // derived memory only; never fail the log
      }
      const where = slots.length === 1 ? ` to ${slotName(slots[0])}` : '';
      const message = total === 1
        ? `${items[0].food?.name ?? 'Food'} added${where}.`
        : `${total} foods added${where}.`;
      // The toast provider is app-level, so it survives the goBack below.
      toast.show(message, {
        variant: 'undo',
        action: { label: 'Undo', onPress: () => undoPlate(writtenIds) },
        ...(scanNext ? { secondaryAction: scanNext } : null),
      });
      onWritten?.();
      allowLeave();
      navigation.goBack();
      return true;
    } catch (e) {
      // FF-007: a failed plate write must be reported, never silent. Nothing
      // was written (one transaction), so the plate stays up for a retry
      // that cannot double-log.
      logError('FoodSearchScreen.logPlate', e, { mealSlot, total });
      // A caller whose own sheet reports the failure (and stays open to retry)
      // asks for the cause back instead of a second toast.
      if (rethrow) throw e;
      toast.show(
        total === 1
          ? 'That food was not added. Try again in a moment.'
          : 'Those foods were not added. Try again in a moment.',
        { variant: 'error', duration: 5000 },
      );
      return false;
    } finally {
      loggingPlateRef.current = false;
    }
  }

  // Everything already waiting to be logged: the plate and the rows parked
  // from a typed line. Any single-food add below writes these WITH the new
  // food, in one write with one Undo, because the screen closes afterwards
  // and nothing on the plate may be lost on the way out (food audit
  // 2026-10-16, item 5).
  function pendingItems() {
    const parked = (lineParked || []).filter((r) => r.food).map((r) => ({
      food: r.food, quantityG: r.grams, ...scaleMacros(r.food, r.grams),
    }));
    return [...plate, ...parked];
  }
  function clearPending() { setPlate([]); setShowPlate(false); setLineParked(null); }

  // The plate toast's Undo: every row the log wrote, removed in one
  // transaction (D230 R10), under the one toast.
  async function undoPlate(ids) {
    try {
      await deleteFoodEntries(userId, ids);
    } catch (e) {
      logError('FoodSearchScreen.undoPlate', e, { count: ids.length });
      // One transaction: either every row went or none did.
      toast.show('Those foods were not removed. You can remove them from the diary.', { variant: 'error', duration: 5000 });
    }
  }

  // ---- D230 R13: several foods in one typed line -------------------------
  // The search box's text, split into parts (foodLine.js, pure). With two or
  // more parts the screen offers to turn them into separate foods; the review
  // sheet lists each part's best match and portion, and nothing is written
  // until its one button.
  const lineParts = useMemo(() => (isFoodLine(query) ? parseFoodLine(query) : []), [query]);
  const [lineReview, setLineReview] = useState(null); // null | [{ key, part, food, grams, basis }]
  const [lineEdit, setLineEdit] = useState(null); // the review row open in the food's own sheet
  const [lineMatching, setLineMatching] = useState(false);
  const [lineAdding, setLineAdding] = useState(false);

  // The existing search, then the person's own history first (the same two
  // steps the search results use), for one part's name. The first food it
  // returns is the match.
  async function searchForLinePart(name) {
    // R13: the person's own foods and the local library only (lane 3D's
    // localOnly), so a typed line never waits on the network per part.
    const rows = await searchFoods(userId, name, { limit: 25, localOnly: true });
    return rankByPersonalHistory(
      mergePersonalMatches(rows, { personal: personalPool, query: name }),
      { favouriteRefs, recentRefs, frequentRefs },
    ).map(withCuratedServing);
  }

  async function openLineReview() {
    if (lineMatching || lineParts.length < 2) return;
    setLineParked(null);
    setLineMatching(true);
    try {
      const matches = await matchFoodLineParts(lineParts, searchForLinePart);
      setLineReview(matches.map(({ part, food }, i) => {
        // The person's own amount for this food at this meal comes first, then
        // the food's serving, then the generic guess (portionFor).
        const personalG = food ? (food.last_quantity_g > 0 ? food.last_quantity_g : slotPortions.get(food.food_ref)) : undefined;
        const portion = food ? portionFor(part, food, { personalG }) : null;
        return {
          key: `line-${i}-${part.name}`,
          part,
          food,
          grams: portion ? portion.grams : 0,
          basis: portion ? portion.basis : 'default',
        };
      }));
    } catch (e) {
      logError('FoodSearchScreen.openLineReview', e, { parts: lineParts.length });
      toast.show('Those foods could not be checked. Try again in a moment.', { variant: 'error', duration: 5000 });
    } finally {
      setLineMatching(false);
    }
  }

  // The rows kept aside while a "No match" part is searched for by hand
  // (fresh-eyes review 2026-10-16: the person should not have to retype the
  // line). A button under the box brings them back; the food found by hand
  // goes on the plate and is written with them.
  const [lineParked, setLineParked] = useState(null);
  function onLineRowPress(item) {
    if (item.food) { setLineEdit(item); return; }
    setLineParked((lineReview || []).filter((r) => r.key !== item.key));
    setLineReview(null);
    setQuery(item.part.name);
  }
  function resumeLineReview() {
    if (!lineParked?.length) return;
    setLineReview(lineParked);
    setLineParked(null);
  }

  function removeLineRow(key) {
    setLineReview((rows) => {
      const next = (rows || []).filter((r) => r.key !== key);
      return next.length ? next : null;
    });
  }

  // The food's own sheet changed this row's amount: the row takes it. The
  // sheet's meal and day choices do not apply here, the whole line goes to
  // the meal this screen is logging to.
  // The row holds grams with no raw or cooked choice, so grams weighed the
  // other way are kept as the same amount on the food's own basis.
  async function onLineEditSave({ quantityG, weightState }) {
    const editing = lineEdit;
    if (!editing) return;
    setLineReview((rows) => (rows || []).map((r) => (
      r.key === editing.key ? { ...r, grams: nativeGramsForRef(r.food?.food_ref, quantityG, weightState), basis: 'typed_g' } : r
    )));
  }

  async function addLineReview() {
    const rows = (lineReview || []).filter((r) => r.food);
    if (!rows.length || lineAdding) return;
    setLineAdding(true);
    try {
      // LOC-1207 (F-260): typed lines are foods too; any whose name matches an allergen is confirmed first.
      if (!(await confirmFoodBeforeLogging(userId, rows.map((r) => r.food), allergenTags))) return;
      // Foods already on the plate go in the same write (fresh-eyes review
      // 2026-10-16: the screen closes after the add, so the plate must never
      // be dropped on the way out).
      await writeItems([
        ...plate,
        ...rows.map((r) => ({
          food: r.food,
          quantityG: r.grams,
          ...scaleMacros(r.food, r.grams),
        })),
      ], () => { setLineReview(null); setLineParked(null); setQuery(''); setPlate([]); setShowPlate(false); });
    } finally {
      setLineAdding(false);
    }
  }

  // Quick add: log calories (and optional macros) with no food lookup.
  // food_ref 'quick:adhoc' has no resolvable name, so the diary shows it
  // as "Quick add" with no gram weight. Logs, then returns to the diary.
  async function confirmQuickAdd({ kcal, protein, carbs, fat, mealSlot: slot, note }) {
    const pending = pendingItems();
    if (pending.length > 0) {
      // The write closes the screen itself, so quickSavedRef stays false and
      // the sheet's close does not go back a second time.
      await writeItems([...pending, {
        food: { food_ref: 'quick:adhoc', name: (note && String(note).trim()) || 'Quick add' },
        quantityG: 0, kcal, proteinG: protein, carbsG: carbs, fatG: fat, fibreG: null,
        mealSlot: slot, note, skipSlotRecent: true,
      }], clearPending, { rethrow: true });
      return;
    }
    const entryId = await logFoodEntry(userId, {
      entryDate,
      mealSlot: slot,
      foodRef: 'quick:adhoc',
      quantityG: 0,
      kcal,
      proteinG: protein,
      carbsG: carbs,
      fatG: fat,
      fibreG: null,
      note, // D230 R20: the name a quick add never had
    });
    quickSavedRef.current = true;
    // A2 (first-week trust): every log gets the same success + Undo feedback,
    // matching DiaryScreen's onLogUsual. The toast provider is app-level, so
    // it survives the goBack the caller triggers on sheet close.
    toast.show(note && String(note).trim() ? `${String(note).trim()} added to ${slotName(slot)}.` : `Added to ${slotName(slot)}.`, {
      variant: 'undo',
      action: { label: 'Undo', onPress: async () => { await deleteFoodEntry(entryId, userId); } },
    });
  }

  // Auto-open the detail sheet for a scanner result or an exact remembered
  // food. Both are preselection only: the user still confirms grams, meal and
  // date in the sheet before anything is written.
  const scannedFood = route?.params?.scannedFood;
  const preselectedFood = route?.params?.preselectedFood;
  useEffect(() => {
    const routedFood = scannedFood ?? preselectedFood;
    // A scan started from this screen's More tab comes back by replacing the
    // scanner with a NEW add screen, leaving two on the stack. When an earlier
    // add screen exists, hand the food to it and drop this one, so the plate
    // and the search are still there.
    if (routedFood && !picker) {
      try {
        const routes = navigation.getState?.()?.routes ?? [];
        const idx = routes.findIndex((r) => r.key === route?.key);
        const earlier = idx > 0 ? routes.slice(0, idx).reverse().find((r) => r.name === 'FoodSearch') : null;
        if (earlier) {
          navigation.navigate({
            key: earlier.key,
            params: { scannedFood, preselectedFood },
            merge: true,
          });
          return;
        }
      } catch (e) {
        logError('FoodSearchScreen.dedupeScan', e); // fall through: open the food here
      }
    }
    if (routedFood && !picker) {
      Keyboard.dismiss();
      setPicker({ food: routedFood, fromScan: !!scannedFood });
      navigation.setParams({ scannedFood: undefined, preselectedFood: undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannedFood, preselectedFood]);

  // F1-5 (usability round one, N-006): a food that came from the barcode scanner is confirmed with a second toast
  // action, "Scan next", which reopens the scanner for the SAME meal and day the food was just added to. The Undo stays
  // the toast's main action. Without a scanned food there is no such action and nothing changes.
  function scanNextAction(slot, day) {
    return {
      label: 'Scan next',
      a11y: 'Scan the next barcode',
      onPress: () => navigation.navigate('ScanBarcode', { mealSlot: slot, entryDate: day }),
    };
  }

  async function confirmLog({ quantityG, mealSlot: chosenSlot, entryDate: chosenDate, weightState, note }) {
    if (!picker?.food) return;
    const food = picker.food;
    const scanNext = picker.fromScan ? scanNextAction(chosenSlot, chosenDate) : null;
    if (route?.params?.pickMode !== 'recipe' && !(await confirmAllergen(food))) return;
    // Recipe builder reuse: hand the picked food back instead of logging.
    if (route?.params?.pickMode === 'recipe') {
      const returnTo = route?.params?.returnTo ?? 'RecipeBuilder';
      navigation.navigate(returnTo, {
        addedIngredient: {
          food_ref: food.food_ref,
          name: food.name,
          // An ingredient has no raw or cooked choice: grams on the food's own basis.
          quantity_g: nativeGramsForRef(food.food_ref, quantityG, weightState),
          food,
        },
      });
      return;
    }
    audit('food.add', {
      source: food.source ?? 'unknown',
      mealSlot: chosenSlot,
      fromScan: !!picker?.fromScan,
      surface: 'sheet',
    });
    const pending = pendingItems();
    if (pending.length > 0) {
      await writeItems([...pending, {
        food, quantityG, ...scaleMacrosAsWeighed(food, quantityG, weightState),
        entryDate: chosenDate, mealSlot: chosenSlot, weightState, note, // D230 R20
      }], clearPending, { rethrow: true, scanNext });
      return;
    }
    const entryId = await logFoodEntry(userId, buildFoodEntryPayload({
      entryDate: chosenDate,
      mealSlot: chosenSlot,
      foodRef: food.food_ref,
      quantityG,
      food,
      weightState,
      note, // D230 R20
    }));
    await upsertSlotRecent(userId, buildSlotRecentPayload({
      mealSlot: chosenSlot,
      foodRef: food.food_ref,
      quantityG,
      weightState,
    })).catch((e) => { logError('FoodSearchScreen.confirmLog.slotRecent', e, { mealSlot: chosenSlot }); }); // derived memory only; never fail the log
    // A2 (first-week trust): the FIRST food log (and every log after) gets the
    // same success + Undo toast as a re-log or a diary "usual", previously
    // this path (the sheet's "Add to diary") showed nothing at all. Exact
    // pattern from DiaryScreen.onLogUsual; the toast survives the goBack
    // below because the Toast provider is mounted at the app root.
    toast.show(`${food.name ?? 'Food'} added to ${slotName(chosenSlot)}.`, {
      variant: 'undo',
      action: { label: 'Undo', onPress: async () => { await deleteFoodEntry(entryId, userId); } },
      ...(scanNext ? { secondaryAction: scanNext } : null),
    });
    navigation.goBack();
  }

  // The house Undo toast for a meal logged from this list, under its own name.
  function mealToast(name, onUndo) {
    toast.show(`${name ?? 'Meal'} added to ${slotName(mealSlot)}.`, {
      variant: 'undo',
      action: { label: 'Undo', onPress: onUndo },
    });
  }

  // Log a whole curated meal at the size offered: fan its items into the diary
  // at this slot/date in one write, then close back to the diary.
  async function logCuratedMeal(s) {
    if (!userId || !s?.id || loggingMealId) return;
    setLoggingMealId(s.id);
    try {
      // LOC-1207 (F-260): a suggested meal's foods are checked against the person's allergens before it is logged.
      if (!(await confirmCuratedMeal(userId, s, { mealSlot, allergenTags }))) {
        setLoggingMealId(null);
        return;
      }
      const meal = CURATED_MEALS.find((m) => m.id === s.id);
      const mealRows = (meal ? scaleCuratedItems(mealItems(meal), s.factor ?? 1) : [])
        .filter((it) => it?.foodRef && Number(it.quantityG) > 0)
        .map((it) => ({
          food: { food_ref: it.foodRef, name: it.name },
          quantityG: Number(it.quantityG),
          kcal: Number(it.kcal) || 0,
          proteinG: Number(it.proteinG) || 0,
          carbsG: Number(it.carbsG) || 0,
          fatG: Number(it.fatG) || 0,
          fibreG: null,
          skipSlotRecent: true,
        }));
      if (!mealRows.length) {
        toast.show('That meal was not added. Try again in a moment.', { variant: 'error', duration: 4000 });
        setLoggingMealId(null);
        return;
      }
      const pending = pendingItems();
      if (pending.length > 0) {
        if (await writeItems([...pending, ...mealRows], clearPending)) setMealSheet(null);
        else setLoggingMealId(null);
        return;
      }
      const ids = await logFoodEntries(userId, mealRows.map(({ food, skipSlotRecent, ...row }) => ({
        entryDate, mealSlot, foodRef: food.food_ref, ...row,
      })));
      setMealSheet(null);
      mealToast(s.name, () => undoPlate(ids));
      navigation.goBack();
    } catch (e) {
      // FF-007: surface the failure instead of only resetting the spinner.
      logError('FoodSearchScreen.logCuratedMeal', e, { mealId: s.id });
      toast.show('That meal was not added. Try again in a moment.', { variant: 'error', duration: 4000 });
      setLoggingMealId(null);
    }
  }

  // Keep the library meal open in the sheet as one of the person's own recipes.
  async function saveMealIdea(s) {
    if (!userId || !s?.id || savingMealRef.current) return;
    savingMealRef.current = true;
    setSavingMeal(true);
    try {
      if (await saveCuratedMealAsRecipe(userId, s.id) === 'exists') {
        toast.show('Already in your recipes.', { variant: 'info' });
        return;
      }
      haptics.commit();
      // A recipe is one serving: a sized row saves its one-portion weights, and says so.
      toast.show(s.factor && s.factor !== 1 ? 'Saved to your recipes as one portion.' : 'Saved to your recipes.', { variant: 'success' });
      await loadSuggested();
    } catch (e) {
      logError('FoodSearchScreen.saveCuratedMeal', e, { mealId: s.id });
      toast.show('That meal was not saved. Try again in a moment.', { variant: 'error' });
    } finally {
      savingMealRef.current = false;
      setSavingMeal(false);
    }
  }

  // Log the person's own recipe or saved meal at the size offered, exactly as
  // a manual log of that size writes it: a recipe by servings
  // (applyRecipeToDiary), a saved meal as its sheet writes it (scaleDrafts).
  async function logOwnMeal(s) {
    if (!userId || !s?.id || loggingMealId) return;
    setLoggingMealId(s.id);
    const factor = s.factor ?? 1;
    const isRecipe = s.kind === 'recipe';
    try {
      // LOC-1207 (F-260): checked against the person's allergens before it is logged.
      if (!(await confirmItemsBeforeLogging(userId, s.askItems, allergenTags, { groupName: s.name }))) {
        setLoggingMealId(null);
        return;
      }
      const entries = isRecipe ? [] : s.entriesAt(factor, { mealSlot, entryDate });
      if (!isRecipe) audit('food.savedMeal', { mealId: s.id, mealSlot, itemCount: entries.length });
      // Derived memory for "Add again"; a saved meal as a whole has no grams.
      const remember = () => upsertSlotRecent(userId, { mealSlot, foodRef: `meal:${s.id}`, quantityG: 0 })
        .catch((e) => { logError('FoodSearchScreen.logOwnMeal.slotRecent', e, { mealSlot }); });
      const pending = pendingItems();
      if (pending.length > 0) {
        const rows = isRecipe
          ? [s.rowAt(factor)]
          : entries.map(({ foodRef, entryDate: day, mealSlot: slot, ...row }) => ({
            food: { food_ref: foodRef }, ...row, skipSlotRecent: true,
          }));
        if (await writeItems([...pending, ...rows], clearPending)) {
          if (!isRecipe) await remember();
          setMealSheet(null);
        } else setLoggingMealId(null);
        return;
      }
      let undo;
      if (isRecipe) {
        const entryId = await applyRecipeToDiary(userId, s.id, { mealSlot, entryDate, servings: factor });
        if (!entryId) throw new Error('recipe has nothing to log');
        undo = async () => { await deleteFoodEntry(entryId, userId); };
      } else {
        const ids = await logFoodEntries(userId, entries);
        await remember();
        undo = () => undoPlate(ids);
      }
      setMealSheet(null);
      mealToast(s.name, undo);
      navigation.goBack();
    } catch (e) {
      logError('FoodSearchScreen.logOwnMeal', e, { kind: s.kind, mealId: s.id });
      toast.show('That meal was not added. Try again in a moment.', { variant: 'error', duration: 4000 });
      setLoggingMealId(null);
    }
  }

  // Log a single suggested food at the quantity the ranker chose to fill the
  // gap (e.g. "Add 150g chicken breast"). Re-scales from the original per-100g
  // candidate so the logged macros match the diary's own scaling exactly, then
  // closes back to the diary. Same write + slot-recent path as a normal add.
  async function logSuggestedFood(s) {
    if (!userId || !s?.foodRef || loggingMealId) return;
    const cand = suggestFoodCandidates.find((c) => c.foodRef === s.foodRef);
    if (!cand) return;
    setLoggingMealId(s.foodRef);
    try {
      // LOC-1207 (F-260): a suggested food is confirmed like a searched one.
      if (!(await confirmFoodBeforeLogging(userId, { food_ref: s.foodRef, name: cand.name }, allergenTags))) {
        setLoggingMealId(null);
        return;
      }
      const per100 = {
        kcal_100g: cand.kcal100,
        protein_100g: cand.protein100,
        carbs_100g: cand.carbs100,
        fat_100g: cand.fat100,
        fibre_100g: cand.fibre100,
      };
      audit('food.suggestFood', { source: cand.source ?? 'unknown', mealSlot, quantityG: s.quantityG });
      const pending = pendingItems();
      if (pending.length > 0) {
        await writeItems([...pending, {
          food: { food_ref: s.foodRef, name: cand.name },
          quantityG: s.quantityG, ...scaleMacros(per100, s.quantityG),
        }], clearPending);
        setLoggingMealId(null);
        return;
      }
      const entryId = await logFoodEntry(userId, buildFoodEntryPayload({
        entryDate,
        mealSlot,
        foodRef: s.foodRef,
        quantityG: s.quantityG,
        food: per100,
      }));
      await upsertSlotRecent(userId, buildSlotRecentPayload({
        mealSlot,
        foodRef: s.foodRef,
        quantityG: s.quantityG,
      })).catch((err) => { logError('FoodSearchScreen.logSuggestedFood.slotRecent', err, { mealSlot }); }); // derived memory only; never fail the log
      toast.show(`${cand.name ?? 'Food'} added to ${slotName(mealSlot)}.`, {
        variant: 'undo',
        action: { label: 'Undo', onPress: async () => { await deleteFoodEntry(entryId, userId); } },
      });
      navigation.goBack();
    } catch (e) {
      logError('FoodSearchScreen.logSuggestedFood', e, { foodRef: s.foodRef });
      toast.show('That food was not added. Try again in a moment.', { variant: 'error', duration: 4000 });
      setLoggingMealId(null);
    }
  }

  async function onLongPress(food) {
    try {
      const next = await cycleFoodPreference(userId, food.food_ref);
      setFavouriteRefs((prev) => {
        const set = new Set(prev);
        if (next === 'fav') set.add(food.food_ref);
        else set.delete(food.food_ref);
        return set;
      });
      setDislikeRefs((prev) => {
        const set = new Set(prev);
        if (next === 'dislike') set.add(food.food_ref);
        else set.delete(food.food_ref);
        return set;
      });
      // The long-press preference cycle is otherwise invisible; confirm
      // the new state so the gesture has feedback.
      // Campaign 17B job 8: the same words the meal plan uses for the same
      // instruction, and the reassurance that the food itself is still here.
      const msg = next === 'fav' ? 'Added to favourites'
        : next === 'dislike' ? 'This will not be suggested again. It stays in your search and your diary.'
        : 'Preference cleared';
      toast.show(msg);
      loadBrowse();
    } catch (e) {
      logError('FoodSearchScreen.cyclePreference', e, { foodRef: food.food_ref });
      toast.show('That choice was not saved. Try again in a moment.', { variant: 'error', duration: 4000 });
    }
  }

  // Database "no match" fallback replaces the screen so Back lands on
  // the Diary, not an empty search. The Custom tab CTA pushes instead,
  // so the user can return to the picker.
  // With foods waiting (the plate, parked typed-line rows) the screen is
  // pushed instead and the waiting foods travel with it, so "Save and add"
  // writes them with the new food in one write and a close keeps them here.
  function customFoodParams() {
    const carry = pendingItems().map((it) => ({
      foodRef: it.food.food_ref, name: it.food.name ?? null, quantityG: it.quantityG,
      kcal: it.kcal, proteinG: it.proteinG, carbsG: it.carbsG, fatG: it.fatG, fibreG: it.fibreG ?? null,
    }));
    // Recipe pick mode travels with the form, so "Save and add to recipe" hands
    // the new food back to the builder through the same returnTo a picked
    // search result uses (food audit follow-up 2026-10-16).
    const pick = isRecipePick
      ? { pickMode: 'recipe', returnTo: route?.params?.returnTo ?? 'RecipeBuilder' }
      : null;
    return { mealSlot, entryDate, ...(carry.length ? { carryItems: carry } : null), ...pick };
  }
  function gotoCustomReplace() {
    const params = customFoodParams();
    if (params.carryItems) navigation.navigate('AddCustomFood', params);
    else navigation.replace('AddCustomFood', params);
  }
  function newCustomFood() {
    navigation.navigate('AddCustomFood', customFoodParams());
  }

  // Lift the user's own foods (favourited / logged here recently / logged often)
  // above the generic database matches for a typed query, so "search" surfaces
  // what they actually eat first (MFP/Cronometer parity). Pure re-rank over the
  // already-loaded personal sets, no extra fetch. recents/frequents are resolved
  // food rows; map them to their refs for the membership test.
  const recentRefs = useMemo(() => new Set(recents.map((r) => r.food_ref)), [recents]);
  const frequentRefs = useMemo(() => new Set(frequentRows.map((f) => f.food_ref)), [frequentRows]);

  // Campaign 17B job 1: the ranker above can only re-order what the query
  // returned, so a mature user's exact food that sat below the result cap was
  // never promoted - it was simply absent. Their own foods are matched against
  // the query directly and merged in FIRST, then the same single ranker
  // decides the order. Exclusions are honoured here for the same reason they
  // are on the Suggested tab: a food the user asked us never to suggest must
  // not be re-injected by a helpful shortcut. (It stays findable by typing its
  // name - the waterfall is untouched - because history is never hidden.)
  const personalPool = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const f of [...favouriteRows, ...frequentRows, ...recents, ...customRows]) {
      const ref = f?.food_ref;
      if (!ref || seen.has(ref)) continue;
      if (dislikeRefs.has(ref)) continue;
      if (foodRefExcluded(ref, suggestExclusions)) continue;
      seen.add(ref);
      out.push(f);
    }
    return out;
  }, [favouriteRows, frequentRows, recents, customRows, dislikeRefs, suggestExclusions]);

  const rankedResults = useMemo(
    () => rankByPersonalHistory(
      mergePersonalMatches(results, { personal: personalPool, query }),
      { favouriteRefs, recentRefs, frequentRefs },
    ),
    [results, personalPool, query, favouriteRefs, recentRefs, frequentRefs],
  );

  const tabRows = useMemo(() => selectTabRows({
    activeTab,
    query,
    lists: { recents, favourites: favouriteRows, frequents: frequentRows, custom: customRows },
    results: rankedResults,
  }), [activeTab, query, recents, favouriteRows, frequentRows, customRows, rankedResults]);

  // The "From other meals" rows: only on the Recent tab with no typed search, and never a food this meal's own recents or
  // "Around this time" already show.
  const otherRows = useMemo(() => {
    if (activeTab !== 'recents' || query.trim().length >= 2 || isRecipePick) return [];
    const shownRefs = new Set(recents.map((r) => r.food_ref));
    if (entryDate === todayLocalKey()) for (const r of aroundRows) shownRefs.add(r.food_ref);
    return otherRecents.filter((r) => r?.food_ref && !shownRefs.has(r.food_ref));
  }, [activeTab, query, isRecipePick, recents, aroundRows, otherRecents, entryDate]);

  const listData = useMemo(() => {
    const out = [];
    if (activeTab === 'custom') {
      out.push({ type: 'cta', key: 'cta-new-custom', label: 'Add custom food', icon: 'add-circle-outline', action: 'custom' });
      if (!isRecipePick) {
        out.push({ type: 'cta', key: 'cta-scan-barcode', label: 'Scan barcode', icon: 'barcode-outline', action: 'scan' });
      }
      // F1-3 (usability round one, N-003): "Saved meals" and "Recipes" are no longer rows in here; they are two of the
      // three doors under the search field (one door each, never a second).
    }
    // F-260: only a typed search on the foods tabs is filtered; the person's own Custom tab and the
    // browse lists are theirs and are never hidden (a row there still carries its warning line).
    const filterTyped = activeTab !== 'custom' && query.trim().length >= 2 && allergenTags.length > 0;
    const { shown, hidden } = filterTyped
      ? splitByAllergen(tabRows, allergenTags)
      : { shown: tabRows, hidden: [] };
    for (const f of (showAllergenMatches ? tabRows : shown)) out.push({ type: 'row', key: `${activeTab}-${f.food_ref}`, food: f });
    if (hidden.length > 0) out.push({ type: 'allergenNote', key: 'allergen-note', rev: packVersion, count: hidden.length, viaPack: hidden.some((f) => allergenHitDetails(f, allergenTags).some((d) => d.source !== 'name')) });
    // F1-2: under this meal's recents, a quiet group of foods from the other meals not already shown above
    // (not repeated from this meal's list, nor from "Around this time"). Browse only: a typed search lists results.
    if (otherRows.length > 0) {
      out.push({ type: 'heading', key: 'recents-other-heading', label: OTHER_MEALS_HEADING });
      for (const f of otherRows) out.push({ type: 'row', key: `recents-other-${f.food_ref}`, food: f });
    }
    return out;
  }, [activeTab, tabRows, isRecipePick, query, allergenTags, packVersion, showAllergenMatches, otherRows]);

  // LOC-865 (F-270): Quick add calories has its own door on the add screen's top area (below the
  // search box, always visible, and by name); its sheet is unchanged.
  function openQuickAdd() {
    haptics.selection();
    quickSavedRef.current = false;
    setShowQuickAdd(true);
  }

  // F1-3: the three doors under the search field.
  const DOORS = [
    { key: 'quick', label: 'Quick add', spoken: 'Quick add calories' },
    { key: 'meals', label: 'Saved meals', spoken: 'Saved meals' },
    { key: 'recipes', label: 'Recipes', spoken: 'Recipes' },
  ];
  function openDoor(key) {
    if (key === 'quick') { openQuickAdd(); return; }
    haptics.selection();
    navigation.navigate(key === 'meals' ? 'MyMeals' : 'MyRecipes', { mealSlot, entryDate });
  }

  function renderItem({ item }) {
    if (item.type === 'cta') {
      // The approved hairline rows (NavRow), one panel for the run: the first cta draws the whole run
      // (owner order 19 Dec 2026: rows on the bare page read as loose text), the rest draw nothing.
      // NavRow ticks the selection haptic itself.
      const run = listData.filter((x) => x.type === 'cta');
      if (run[0].key !== item.key) return null;
      return (
        <NavGroup style={styles.ctaPanel}>
          {run.map((cta, i) => (
            <NavRow
              key={cta.key}
              first={i === 0}
              icon={cta.icon}
              label={cta.label}
              onPress={() => {
                if (cta.action === 'custom') return newCustomFood();
                return navigation.navigate('ScanBarcode', { mealSlot, entryDate });
              }}
            />
          ))}
        </NavGroup>
      );
    }
    if (item.type === 'heading') {
      return <SectionLabel heading style={styles.sectionLabel}>{item.label}</SectionLabel>;
    }
    if (item.type === 'allergenNote') {
      return (
        <View style={styles.allergenNote}>
          <Type role="detail" tone="muted">
            {showAllergenMatches
              ? `${item.count} ${item.count === 1 ? 'food matches' : 'foods match'} an allergen you set. They are shown, each with a note.`
              : `${item.count} ${item.count === 1 ? 'food is' : 'foods are'} hidden because the ${item.viaPack ? 'name or pack data matches' : 'name matches'} an allergen you set.`}
          </Type>
          <Button
            title={showAllergenMatches ? 'Hide them again' : 'Show them'}
            variant="tertiary"
            size="sm"
            fullWidth={false}
            trailingIcon={showAllergenMatches ? 'chevron-up' : 'chevron-down'}
            accessibilityState={{ expanded: showAllergenMatches }}
            onPress={() => setShowAllergenMatches((v) => !v)}
            accessibilityLabel={showAllergenMatches ? 'Hide the foods that match an allergen you set' : 'Show the foods that match an allergen you set'}
          />
        </View>
      );
    }
    return renderFoodRow(item.food);
  }

  // One food row, the same grammar wherever it appears (a tab's list, the
  // search results, "Around this time"): a tap opens the sheet, the "+" adds
  // the shown portion to the foods to log, a hold cycles the preference.
  function renderFoodRow(rawFood, key) {
    // The row, its "+" and the sheet it opens start from ONE amount: the
    // person's usual amount at this meal when there is one (the same source
    // the sheet reads), else the food's own serving (food audit 2026-10-16,
    // item 15). FoodRow and addToPlate read last_quantity_g first.
    const usualG = rawFood?.last_quantity_g > 0 ? 0 : slotPortions.get(rawFood?.food_ref);
    let food = usualG > 0
      ? { ...withCuratedServing(rawFood), last_quantity_g: usualG }
      : withCuratedServing(rawFood);
    // A servings-only recipe never carries a gram amount: its row, "+" and
    // sheet all start from its one serving.
    if (food?.servings_only === true && Number(food.serving_g) > 0) {
      food = { ...food, last_quantity_g: Number(food.serving_g) };
    }
    // A saved meal has no single-food gram editor. Open its confirmation
    // surface with the exact meal preselected; never fan it out from a row tap.
    if (typeof food.food_ref === 'string' && food.food_ref.startsWith('meal:')) {
      return (
        <FoodRow
          key={key}
          food={food}
          preference={null}
          onPress={() => navigation.navigate('MyMeals', {
            mealSlot, entryDate, confirmMealId: food.savedMealId,
          })}
        />
      );
    }
    const preference = favouriteRefs.has(food.food_ref) ? 'fav'
      : dislikeRefs.has(food.food_ref) ? 'dislike'
      : null;
    // D138: a custom food is the user's own, so it stays editable from the
    // More tab it lives on -- a trailing pencil that opens AddCustomFood in
    // edit mode, never gated behind the row's own long-press (already the
    // favourite/exclude preference cycle).
    const isEditableCustomFood = activeTab === 'custom' && food.source === 'custom' && !!food.id;
    const editCustomFood = isEditableCustomFood
      ? () => navigation.navigate('AddCustomFood', { mealSlot, entryDate, editFoodId: food.id })
      : undefined;
    const oneTapLog = isOneTapLog();
    const addFood = isRecipePick ? undefined : () => (oneTapLog ? quickLogFood(food) : addToPlate(food));
    // Swipe left: Add (the row's "+") and, on the Custom tab, Edit (its pencil). The same handlers, a faster route.
    // A "don't suggest" row has no "+", so no Add here either.
    const swipeActions = [
      ...(addFood && preference !== 'dislike' ? [{ key: 'add', label: `Add ${food.name}`, shortLabel: 'Add', icon: 'plus', onPress: addFood }] : []),
      ...(editCustomFood ? [{ key: 'edit', label: `Edit ${food.name}`, shortLabel: 'Edit', icon: 'create-outline', onPress: editCustomFood }] : []),
    ];
    return (
      <SwipeActionsRow key={key} actions={swipeActions} rowBackground={t.colors.background}>
        <FoodRow
            food={food}
            preference={preference}
            allergenLine={allergenWarningText(allergenHitDetails(food, allergenTags))}
            onPress={() => openPicker(food)}
            onLongPress={() => onLongPress(food)}
            onAdd={addFood}
            addAccessibilityLabel={oneTapLog ? `Add ${food.name} to ${slotName(mealSlot)}` : undefined}
            addMode={oneTapLog ? 'log' : 'plate'}
            onEdit={editCustomFood}
            swipeA11y={swipeAccessibilityProps(swipeActions)}
          />
      </SwipeActionsRow>
    );
  }

  const retrySearch = () => setSearchAttempt((n) => n + 1);

  // Over the matches found when the online library could not be asked: the list
  // stands, and says it may not be all of it. (With no rows, renderEmpty says so.)
  function renderSearchNotice() {
    if (query.trim().length < 2 || searching || listData.length === 0) return undefined;
    const notice = searchNotice({ failure: searchFailure, offline: searchOffline, hasRows: true });
    if (!notice) return undefined;
    return (
      <EmptyState
        compact
        icon={notice.icon}
        title={notice.title}
        text={notice.text}
        actionLabel="Try again"
        onAction={retrySearch}
        actionAccessibilityLabel="Try the food search again"
      />
    );
  }

  function renderEmpty() {
    // A live search with no hits: offer the custom-food fallback.
    if (query.trim().length >= 2) {
      if (searching) return null;
      // A line of several foods has its own offer above; the whole line is
      // also searched, so "No matches" for it would only contradict the offer.
      // "Add custom food" stays reachable here.
      if (!isRecipePick && lineParts.length >= 2) {
        return (
          <Button
            title="Add custom food"
            icon="add"
            onPress={gotoCustomReplace}
            variant="secondary"
            style={styles.footer}
            accessibilityLabel="Add custom food"
          />
        );
      }
      const notice = searchNotice({ failure: searchFailure, offline: searchOffline });
      if (notice) {
        return (
          <EmptyState
            icon={notice.icon}
            title={notice.title}
            text={notice.text}
            actionLabel="Try again"
            onAction={retrySearch}
            actionAccessibilityLabel="Try the food search again"
            secondaryLabel="Add custom food"
            secondaryKind="action"
            onSecondary={gotoCustomReplace}
            secondaryAccessibilityLabel="Add custom food"
          />
        );
      }
      return (
        <EmptyState
          icon="search-outline"
          text={`No matches for "${query.trim()}".`}
          actionLabel="Add custom food"
          onAction={gotoCustomReplace}
          actionAccessibilityLabel="Add custom food"
          secondaryLabel="Clear search"
          secondaryKind="action"
          onSecondary={() => setQuery('')}
          secondaryAccessibilityLabel="Clear food search"
        />
      );
    }
    const copy = EMPTY_COPY[activeTab];
    if (!copy) return null;
    if (browseFailed && (activeTab === 'recents' || activeTab === 'favourites')) {
      return (
        <EmptyState
          icon="warning-outline"
          title={activeTab === 'recents' ? 'Could not load your recent foods' : 'Could not load your favourites'}
          text="Your foods are safe on this phone."
          actionLabel="Try again"
          onAction={loadBrowse}
        />
      );
    }
    // B8: the first thing a new person sees when logging food is this tab, so it says what will fill it and offers the
    // two ways to log something now: type, or scan. (The search box takes focus again by remounting; SearchBar takes no ref.)
    if (activeTab === 'recents') {
      return (
        <EmptyState
          icon={EMPTY_ICON[activeTab]}
          text={copy}
          actionLabel={isRecipePick ? 'Search for a food' : 'Scan a barcode'}
          onAction={isRecipePick ? () => setSearchFocusKey((k) => k + 1) : () => navigation.navigate('ScanBarcode', { mealSlot, entryDate })}
          actionAccessibilityLabel={isRecipePick ? 'Search for a food' : 'Scan a barcode'}
          stretch
          // Design audit r8 V-057: no second "Search for a food" door; the search box is on the line above it.
        />
      );
    }
    return <EmptyState icon={EMPTY_ICON[activeTab]} text={copy} />;
  }

  // F1-4 (usability round one, N-011): one plain line over the "Fits today" list saying what is left, "Fits what is
  // left today: 43 g protein, 1,025 kcal". Only a figure that is still to eat is named. ED-safety: it is null (nothing
  // drawn, nothing spoken) whenever the day's figures are withheld or could not be read; that is decided in
  // loadSuggested from readRemainingToday, the rule the Diary and Today use.
  const hideNumbers = useHideNumbers();
  const leftLine = (() => {
    if (hideNumbers || !suggestMeta || !suggestMeta.hasTargets || suggestMeta.figuresWithheld) return null;
    const parts = [];
    const spoken = [];
    const protein = Math.round(Number(suggestMeta.remaining?.protein) || 0);
    if (protein > 0) { parts.push(`${formatNumber(protein)} g protein`); spoken.push(`${formatNumber(protein)} grams of protein`); }
    const kcal = Number(suggestMeta.remainingKcal);
    if (Number.isFinite(kcal) && kcal > 0) {
      parts.push(`${formatEnergy(kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`);
      spoken.push(spokenEnergy(kcal, energyUnit));
    }
    if (!parts.length) return null;
    return { text: `Fits what is left today: ${parts.join(', ')}`, spoken: `Fits what is left today: ${spoken.join(', ')}` };
  })();
  // The share for this meal gets its own line, except at the last meal of the day: its share is then everything
  // left, which the line above has just said, and the same figures are not said twice.
  const perMealRepeatsLeft = !!leftLine && !!suggestMeta?.perMeal
    && Math.round(Number(suggestMeta.perMeal.protein) || 0) === Math.round(Number(suggestMeta.remaining?.protein) || 0)
    && Math.round(Number(suggestMeta.perMeal.kcal) || 0) === Math.round(Number(suggestMeta.remainingKcal) || 0);
  const showPerMealLine = !hideNumbers && !!suggestMeta?.perMeal && !suggestMeta.figuresWithheld && !perMealRepeatsLeft;

  function renderSuggested() {
    if (suggestLoading) {
      // Content-shaped skeleton rather than a bare spinner (premium loading).
      return (
        <View style={{ paddingHorizontal: side }}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      );
    }
    if (suggestMeta?.failed) {
      return (
        <View style={{ paddingHorizontal: side }}>
          <EmptyState
            icon="cloud-offline-outline"
            title="Suggestions did not load"
            text="Please try again in a moment."
            actionLabel="Try again"
            onAction={loadSuggested}
            actionAccessibilityLabel="Try loading suggestions again"
          />
        </View>
      );
    }
    if (suggestMeta && !suggestMeta.hasTargets) {
      return (
        <View style={{ paddingHorizontal: side }}>
          <EmptyState
            icon="restaurant-outline"
            text="Set your targets first and Volyume can suggest meals that fit them."
            actionLabel="Set nutrition targets"
            onAction={() => navigateCrossTab(navigation, 'ProfileTab', 'NutritionTargets', { returnToTab: 'DiaryTab' })}
            actionAccessibilityLabel="Set nutrition targets"
          />
        </View>
      );
    }
    if (!suggestions.length) {
      // The meal builder is closed until coaching is set up, so neither the sentence nor the button is drawn then.
      const builder = isCoachingSetUp(userProfile);
      return (
        <View style={{ paddingHorizontal: side }}>
          <EmptyState
            icon="restaurant-outline"
            text={builder ? 'No suggestions ready for this meal. Try search, or create meals from your targets.' : 'No suggestions ready for this meal. Try search.'}
            actionLabel={builder ? 'Open meal builder' : undefined}
            onAction={builder ? () => navigation.navigate('MealPlan', { entryDate }) : undefined}
          />
        </View>
      );
    }
    return (
      <FlashList
        // Dragging the results puts the keyboard away (owner report 22 Dec 2026: a search keyboard never left the screen).
        keyboardDismissMode="on-drag"
        data={suggestions}
        // Food and meal suggestions share one list, so the key must cover both
        // kinds: a food carries foodRef (no id), a meal carries id.
        keyExtractor={(s) => (s.kind === 'food' ? `food:${s.foodRef}` : `${s.kind}:${s.id}`)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: spacing.xxxl, paddingHorizontal: side }}
        // D230 R3 (food level-up 2026-10-16): explanation is on demand. The
        // standing additions note that sat here (Founder 2026-06-30: a
        // suggested meal is a base to build on) now lives only where the
        // additions themselves are shown, the meal's own sheet
        // (CuratedMealSheet, ADDITIONS_INTRO from mealAdditions.js, the one
        // source), so this list carries no second copy of it.
        ListHeaderComponent={(leftLine || showPerMealLine) ? (
          <View>
            {leftLine ? (
              <Type
                role="detail"
                tone="muted"
                style={styles.suggestHint}
                accessibilityLabel={leftLine.spoken}
                testID="fits-today-left-line"
              >
                {leftLine.text}
              </Type>
            ) : null}
            {showPerMealLine ? (
            <Type
              role="detail"
              tone="muted"
              style={styles.suggestHint}
              accessibilityLabel={`Sized for this meal: around ${Math.round(suggestMeta.perMeal.protein)} grams of protein, ${spokenEnergy(suggestMeta.perMeal.kcal, energyUnit)}.`}
            >
              Sized for this meal: around {Math.round(suggestMeta.perMeal.protein)} g protein, {formatEnergy(suggestMeta.perMeal.kcal, energyUnit)} {energyUnitLabel(energyUnit)}.
            </Type>
            ) : null}
          </View>
        ) : undefined}
        renderItem={({ item }) => {
          const isFood = item.kind === 'food';
          const busyKey = isFood ? item.foodRef : item.id;
          // Whose it is, and its size when that is not one portion, in words before the figures.
          const words = isFood ? [] : [
            OWN_KIND_LABEL[item.kind],
            item.factor && item.factor !== 1 ? portionWords(item.factor, item.kind === 'recipe' ? 'serving' : 'portion') : null,
          ].filter(Boolean);
          return (
            // A suggestion is a borderless grey panel (no box edge, no amber bar).
            <Press
              // The row's own energy and protein, as shown; never the day's remaining figures.
              label={[
                isFood ? `Add ${item.quantityG} grams ${item.name}` : `Open ${item.name}`,
                ...words.map((w) => w.toLowerCase()),
                ...shown(hideNumbers, [spokenEnergy(item.macros.kcal, energyUnit), `${item.macros.protein} grams of protein`], []),
              ].join(', ')}
              style={[styles.suggestCard, { backgroundColor: t.colors.surface }]}
              onPress={() => (isFood ? logSuggestedFood(item) : setMealSheet(item))}
              disabled={!!loggingMealId}
            >
              <View style={styles.suggestText}>
                <Type role="label">
                  {isFood ? `${item.name} · ${formatWithUnit(formatNumber(item.quantityG), 'g')}` : item.name}
                </Type>
                {hideNumbers ? (words.length ? <Type role="detail" tone="muted" style={styles.suggestMacros}>{words.join(' · ')}</Type> : null) : (
                <Type role="detail" tone="muted" style={styles.suggestMacros}>
                  {words.map((w) => `${w} · `).join('')}{formatEnergy(item.macros.kcal, energyUnit)} {energyUnitLabel(energyUnit)} · {item.macros.protein} g protein · {item.macros.carbs} g carbs · {item.macros.fat} g fat
                </Type>
                )}
              </View>
              {loggingMealId === busyKey
                ? <ActivityIndicator size="small" color={t.colors.textPrimary} />
                : <Icon name={isFood ? 'plus' : 'chevron'} role={isFood ? 'control' : 'inline'} color={t.colors.textPrimary} />}
            </Press>
          );
        }}
      />
    );
  }

  // D230 R5: the day this add lands on, said once under the tabs when it is
  // not today ("For Tuesday 14 October."), in the add sheet's own words
  // (diaryDates.entryDateLine, null on today so the line is absent then).
  const dateLine = entryDateLine(entryDate);
  // D230 R7: "Around this time" sits above the slot recents on the Recent tab,
  // only while adding to today and only when it has something to offer.
  const showAround = activeTab === 'recents'
    && query.trim().length < 2
    && entryDate === todayLocalKey()
    && aroundRows.length > 0;
  const aroundHeader = showAround ? (
    <View>
      <SectionLabel heading style={styles.sectionLabel}>Around this time</SectionLabel>
      {aroundRows.map((food) => renderFoodRow(food, `around-${food.food_ref}`))}
      {recents.length > 0 ? (
        <SectionLabel heading style={styles.sectionLabel}>{`Recent at ${slotName(mealSlot)}`}</SectionLabel>
      ) : null}
    </View>
  ) : undefined;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      {/* The app draws edge to edge, so the window does not shrink for the keyboard: without this the plate bar
          ("1 to log") sat behind it and "+" gave no visible answer while searching. */}
      <KeyboardAvoid style={{ flex: 1 }}>
      {/* D230 R5: the header says where this add is logging, by the meal's
          own name (mealSlotLabel, so a renamed meal shows its name). */}
      {/* In pick mode (a recipe's or a saved meal's "Add a food") nothing is
          logged from here: the header says so (fresh-eyes review 2026-10-16). */}
      <ModalHeader title={isRecipePick ? 'Choose a food' : 'Add food'} onClose={() => navigation.goBack()} titleAlign="left" />

      {/* F1-2 (usability round one, N-002): the meal this add logs to, by the person's own name for it, as the header's
          one control. A tap opens the meal chooser; picking a meal reloads every list for it. Not in recipe pick mode,
          where nothing is logged from here. */}
      {!isRecipePick ? (
        <View style={[styles.mealRow, { paddingHorizontal: side }]}>
          <Press
            label={`Adding to ${slotName(mealSlot)}. Change meal`}
            accessibilityRole="button"
            accessibilityHint="Opens the list of meals."
            onPress={() => { haptics.selection(); setShowMealChooser(true); }}
            style={styles.mealControl}
            testID="food-search-meal-control"
          >
            <Type role="label" tone="ink">{slotName(mealSlot)}</Type>
            <Icon name="chevron-down" role="inline" scale={textIconScale(fontScale)} color={t.colors.textPrimary} />
          </Press>
        </View>
      ) : null}

      {/* LOC-1198 (R143, the approved nutrition-search-default frame): the five tabs are one left-aligned
          row that wraps when the text size needs it, never a sideways scroll that hides a tab off screen. */}
      {/* Design audit r8 V-056: five tabs do not fit one row at 360 with "My foods" kept, so the strip is one
          horizontal scroll with no wrapping (the fifth tab used to drop to a row of its own); at 412 they share the row. */}
      <View style={styles.tabBarWrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        style={[styles.tabBar, { borderBottomColor: t.colors.borderSubtle }]}
        contentContainerStyle={[styles.tabBarContent, { paddingHorizontal: side }]}
        scrollEventThrottle={32}
        onLayout={(e) => { tabsDims.current.view = e.nativeEvent.layout.width; syncTabsMore(); }}
        onContentSizeChange={(w) => { tabsDims.current.content = w; syncTabsMore(); }}
        onScroll={(e) => { tabsDims.current.x = e.nativeEvent.contentOffset.x; syncTabsMore(); }}
      >
        {/* The approved tab strip: a label with a rule under the chosen one. Still a tab strip
            (role tab, selected state), each tab a full 48 dp target, the chosen one in SemiBold
            ink with an ink rule (the shared selected grammar: never colour alone). The names are
            the approved frame's own (Recent, Suggested, Favourites, Often, More). */}
        {SEARCH_TABS.map((entry) => (entry.key === 'suggested' && !figuresShown ? { ...entry, label: 'Meal ideas' } : entry)).map((tab) => (
          <Press
            key={tab.key}
            label={tab.label}
            style={styles.tab}
            onPress={() => { haptics.selection(); setActiveTab(tab.key); }}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: activeTab === tab.key }}
          >
            <Type role={activeTab === tab.key ? 'labelStrong' : 'label'} tone={activeTab === tab.key ? 'ink' : 'muted'}>{tab.label}</Type>
            <View style={[styles.tabUnderline, activeTab === tab.key && { backgroundColor: t.colors.textPrimary }]} />
          </Press>
        ))}
      </ScrollView>
      {tabsMore ? (
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha(t.colors.background, 0), t.colors.background]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.tabFade}
          testID="food-search-tabs-fade"
        />
      ) : null}
      </View>

      {dateLine ? <Type role="sub" tone="muted" style={[styles.dateLine, { paddingHorizontal: side }]}>{dateLine}</Type> : null}

      {/* NU-9: the search box renders on EVERY tab, including Suggested. The
          locked design intent (searchTabs.js header) is a persistent search
          bar over browse lists; Suggested was the one tab that hid it. A live
          2+ char query is a database search from any tab (selectTabRows), so
          typing here shows results and clearing returns to the suggestions. */}
      <SearchBar
        key={`search-${searchFocusKey}-${autoFocusSearch ? 'f' : 'n'}`}
        value={query}
        onChangeText={setQuery}
        placeholder="Search foods or brands"
        accessibilityLabel="Search foods or brands"
        loading={searching}
        // F1-1 (usability round one, N-001; re-rules LOC-865 "focused on open, always"): REPEATS FIRST. With 3 or more
        // recents at the opened meal the list leads and the box is left for a tap; with fewer, an explicit search
        // intent, or a recipe pick, it is focused on open. See autoFocusSearch above. The keyboard is still put away
        // when a food is chosen (openPicker).
        autoFocus={autoFocusSearch}
        outlined
        style={[styles.searchBar, { marginHorizontal: side }]}
      />

      {/* LOC-865 (F-270): Quick add calories, a door by its own name where it is seen on every
          tab, instead of a row under "More". Not in recipe pick mode, which returns one food. */}
      {/* F1-3 (usability round one, N-003): ONE row of three equal quiet doors under the search field, "Quick add",
          "Saved meals", "Recipes" (each a 48 dp chip, so a 44 dp target at least). They stack in a column at large text.
          Saved meals and Recipes were rows inside "My foods"; they live here only. Not in recipe pick mode, which
          returns one food. */}
      {!isRecipePick ? (
        <View style={[styles.door, { paddingHorizontal: side }, doorsStacked ? styles.doorsStacked : styles.doors]}>
          {DOORS.map((d) => (
            <View key={d.key} style={doorsStacked ? null : styles.doorCell}>
              <Chip
                label={d.label}
                accessibilityRole="button"
                accessibilityLabel={d.spoken}
                onPress={() => openDoor(d.key)}
                style={styles.doorChip}
                testID={`food-search-door-${d.key}`}
              />
            </View>
          ))}
        </View>
      ) : null}

      {/* D230 R13: a line of several foods ("2 eggs, toast and a tea") is
          offered as separate foods; the review sheet below lists them and
          nothing is written until its one button. Not in recipe pick mode,
          which returns a single ingredient. */}
      {!isRecipePick && lineParts.length >= 2 ? (
        <Button
          title={`Add these ${lineParts.length} as separate foods`}
          onPress={openLineReview}
          variant="secondary"
          loading={lineMatching}
          style={[styles.lineOffer, { marginHorizontal: side }]}
          accessibilityLabel={`Add these ${lineParts.length} as separate foods`}
        />
      ) : null}
      {!isRecipePick && lineParts.length < 2 && lineParked?.length ? (
        <Button
          title={`Back to the ${lineParked.length} ${plural(lineParked.length, 'food')} you were checking`}
          onPress={resumeLineReview}
          variant="secondary"
          style={[styles.lineOffer, { marginHorizontal: side }]}
          accessibilityLabel={`Back to the ${lineParked.length} ${plural(lineParked.length, 'food')} you were checking`}
        />
      ) : null}

      {/* D230 R3: the standing provenance line that sat here ("Saved foods
          work offline...") is gone; the offline fact is said where it
          matters, in the offline empty state of a search. */}
      {activeTab === 'suggested' && query.trim().length < 2 ? renderSuggested() : (
      <>
      <FlashList
        // Dragging the results puts the keyboard away (owner report 22 Dec 2026: a search keyboard never left the screen).
        keyboardDismissMode="on-drag"
        data={listData}
        extraData={slotPortions}
        keyExtractor={(i) => i.key}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: spacing.xxxl, paddingHorizontal: side }}
        ListHeaderComponent={aroundHeader ?? renderSearchNotice()}
        ListEmptyComponent={renderEmpty()}
        ListFooterComponent={
          activeTab !== 'custom' && query.trim().length >= 2 && results.length > 0 ? (
            <View style={styles.footerNotes}>
              <Type role="detail" tone="muted">{allergenTags.length > 0 ? ALLERGEN_SEARCH_NOTE_FILTERED : ALLERGEN_SEARCH_NOTE_PLAIN}</Type>
              <Type role="detail" tone="muted">{LOOKUP_DISCLOSURE}</Type>
              <Button
                title="Add custom food"
                icon="add"
                onPress={gotoCustomReplace}
                variant="secondary"
                style={styles.footer}
                accessibilityLabel="Add custom food"
              />
            </View>
          ) : null
        }
      />
      </>
      )}

      {/* LOC-1016 (L1): a toast sits in the flow directly above the plate bar (and above the bottom edge when there
          is none), never on the bar's Log button. */}
      <ToastSlot inline navigation={navigation} />

      {!isRecipePick && plate.length > 0 ? (
        <View style={[styles.plateBar, { borderTopColor: t.colors.borderSubtle, backgroundColor: t.colors.background, paddingHorizontal: side, paddingBottom: Math.max(spacing.md, insets.bottom + spacing.sm) }]}>
          <Press
            label={`Review selected foods, about ${spokenEnergy(plateKcal, energyUnit)}`}
            {...(hideNumbers ? { label: 'Review selected foods' } : null)}
            style={styles.plateInfo}
            onPress={() => { haptics.selection(); setShowPlate(true); }}
          >
            <Type role="labelStrong">{plate.length} to log</Type>
            <Type role="detail" tone="muted" style={styles.plateKcalLine}>{hideNumbers ? 'Tap to review' : <>About {formatEnergy(plateKcal, energyUnit)} {energyUnitLabel(energyUnit)} · tap to review</>}</Type>
          </Press>
          <Button
            title={`Log ${plate.length}`}
            onPress={logPlate}
            variant="primary"
            fullWidth={false}
            accessibilityLabel={`Log ${plate.length} ${plural(plate.length, 'food')} to ${slotName(mealSlot)}`}
          />
        </View>
      ) : null}
      </KeyboardAvoid>

      <BottomSheet
        visible={showPlate}
        onClose={() => setShowPlate(false)}
        accessibilityLabel="Selected foods"
        sheetStyle={styles.plateModalSheet}
      >
        <View style={styles.plateModalHeader}>
          <Type role="sheetTitle" style={styles.plateModalTitle} accessibilityRole="header">Selected foods ({plate.length})</Type>
          <DismissButton box label="Close" onPress={() => setShowPlate(false)} />
        </View>
        <SheetScrollView style={styles.plateList}>
          {plate.map((it) => (
            <View key={it.key} style={[styles.plateItem, { borderBottomColor: t.colors.borderSubtle }]}>
              <View style={styles.plateItemText}>
                <Type role="label" numberOfLines={2}>{it.food.name}</Type>
                <Type
                  role="detail"
                  tone="muted"
                  style={styles.plateItemMeta}
                  accessibilityLabel={`${formatNumber(Math.round(it.quantityG))} grams, ${spokenEnergy(it.kcal, energyUnit)}`}
                  {...(hideNumbers ? { accessibilityLabel: `${formatNumber(Math.round(it.quantityG))} grams` } : null)}
                >{formatNumber(Math.round(it.quantityG))} g{hideNumbers ? null : <> · {formatEnergy(it.kcal, energyUnit)} {energyUnitLabel(energyUnit)}</>}</Type>
              </View>
              <DismissButton box label={`Remove ${it.food.name}`} onPress={() => removeFromPlate(it.key)} />
            </View>
          ))}
        </SheetScrollView>
        <View style={styles.plateModalActions}>
          <Button
            title="Clear"
            onPress={() => { setPlate([]); setShowPlate(false); }}
            variant="secondary"
            fullWidth={false}
            accessibilityLabel="Clear selected foods"
          />
          {/* sweep-allow competing-primary: the review sheet is its own surface over the page; the bar's "Log N" button is under its scrim and is the same action */}
          <Button
            title="Log selected"
            onPress={logPlate}
            variant="primary"
            fullWidth={false}
            style={styles.plateLogWide}
            accessibilityLabel={`Log ${plate.length} to ${slotName(mealSlot)}`}
          />
        </View>
      </BottomSheet>

      {/* F1-2: the meal chooser (the kit's ChoiceSheet over the person's own meals, as the add sheets list them). */}
      <ChoiceSheet
        visible={showMealChooser}
        onClose={() => setShowMealChooser(false)}
        title="Add to which meal?"
        options={mealSlotChoices({ current: foldedMealSlot(mealSlot, prefMeals), mealsPerDay: prefMeals })}
        selectedKey={foldedMealSlot(mealSlot, prefMeals)}
        onSelect={(key) => {
          haptics.selection();
          setShowMealChooser(false);
          if (key !== foldedMealSlot(mealSlot, prefMeals)) setSlotOverride(key);
        }}
      />

      <FoodDetailSheet
        visible={!!picker}
        mode="add"
        saveTitle={isRecipePick ? 'Use this food' : null}
        food={picker?.food}
        // Campaign 17B job 2: the row's own remembered portion when it has
        // one (the Add-again rows carry it), otherwise the portion this exact
        // food was last logged at in THIS slot. Keyed on food_ref, so a
        // portion is never carried across a merely similar food.
        initialQuantityG={picker?.food?.last_quantity_g
          ?? (picker?.food?.food_ref ? slotPortions.get(picker.food.food_ref) : undefined)}
        initialMealSlot={foldedMealSlot(mealSlot, prefMeals)}
        initialEntryDate={entryDate}
        onSave={confirmLog}
        onClose={() => setPicker(null)}
      />

      {/* D230 R13: the typed line's review. It steps aside while one food's
          own sheet is open to change an amount, then returns with the row
          updated; the line's rows are kept the whole time. */}
      <FoodLineReviewSheet
        visible={!!lineReview && !lineEdit}
        mealName={slotName(mealSlot)}
        items={lineReview || []}
        energyUnit={energyUnit}
        adding={lineAdding}
        onRowPress={onLineRowPress}
        onRemove={removeLineRow}
        onAdd={addLineReview}
        onClose={() => setLineReview(null)}
      />
      <FoodDetailSheet
        visible={!!lineEdit}
        mode="add"
        food={lineEdit?.food}
        initialQuantityG={lineEdit?.grams}
        initialMealSlot={foldedMealSlot(mealSlot, prefMeals)}
        initialEntryDate={entryDate}
        saveTitle="Use this amount"
        onSave={onLineEditSave}
        onClose={() => setLineEdit(null)}
      />

      <QuickAddSheet
        visible={showQuickAdd}
        initialMealSlot={foldedMealSlot(mealSlot, prefMeals)}
        onSave={confirmQuickAdd}
        onClose={() => {
          setShowQuickAdd(false);
          // Only a genuine save-then-settle returns to the diary. The ref is
          // reset to false when the sheet OPENS (see the Quick add button), so
          // a save that resolves after an early cancel cannot strand it true
          // and surprise-navigate on a later, unrelated close.
          if (quickSavedRef.current) { quickSavedRef.current = false; navigation.goBack(); }
        }}
      />

      <CuratedMealSheet
        visible={!!mealSheet}
        meal={mealSheet}
        logging={!!mealSheet && loggingMealId === mealSheet.id}
        energyUnit={energyUnit}
        mealLabel={slotName(mealSlot)}
        saving={savingMeal}
        onSave={mealSheet && !OWN_KIND_LABEL[mealSheet.kind] ? () => saveMealIdea(mealSheet) : undefined}
        onLog={(factor) => {
          if (!mealSheet) return;
          // The size chosen in the sheet's Portions control.
          const sized = { ...mealSheet, factor: factor ?? mealSheet.factor };
          if (OWN_KIND_LABEL[sized.kind]) logOwnMeal(sized); else logCuratedMeal(sized);
        }}
        onClose={() => setMealSheet(null)}
      />
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  safe: { flex: 1 },

  tabBarWrap: { flexGrow: 0, flexShrink: 0 },
  tabFade: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 40 },
  tabBar: {
    // flexShrink: 0 so the strip keeps its intrinsic height and never gets
    // squished by the list below (which was clipping the tab labels).
    flexGrow: 0, flexShrink: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Design round 2 (2026-12-19, V-056/W-019): the tabs keep their own widths and an even 24 dp between them, so the
  // strip is never crammed to fit; where the five do not fit it scrolls, showing part of the next tab.
  tabBarContent: {
    flexGrow: 0,
    flexDirection: 'row',
    alignItems: 'center',
    // Design round 3 (2026-12-20, X-019): 16 dp between the tabs (it was 24), so the five share one row at 412 and, at 360, the strip
    // scrolls with "My foods" part visible (never cut exactly at a tab boundary). All five stay reachable.
    columnGap: spacing.md,
    // Usability round one (2026-12-20, N-003): "Most eaten" and "Fits today" are longer than "Often" and "Suggested", so the
    // five no longer share one row at 412 and the strip scrolls there too. The gap is 12 (was 16) so that at 360 "My foods" shows
    // about a third of itself at the edge, never cut exactly at a tab boundary (X-019); all five stay reachable by scrolling.
  },
  // Every tab is at least the 48 dp touch target by its own height, the label centred and
  // the rule on the bottom edge.
  // Design audit 2026-12-19 (#42): the five tabs share the row evenly, as every other tab row in the app does
  // (SegmentedControl), instead of packing to the left; they still wrap whole at a large text size.
  tab: {
    minHeight: touchTarget.minimum,
    justifyContent: 'center',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
  },
  tabUnderline: {
    alignSelf: 'stretch',
    height: 2, marginTop: spacing.xs2, backgroundColor: 'transparent',
  },

  // D230 R5: the add screen's day line.
  dateLine: { paddingTop: spacing.sm },

  searchBar: { marginTop: spacing.md, marginBottom: spacing.xs },
  // F1-2: the meal control's row under the header, left-aligned with the page.
  mealRow: { alignItems: 'flex-start' },
  mealControl: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    minHeight: touchTarget.minimum, paddingRight: spacing.sm,
  },
  // F1-3: the three doors under the search box: three equal cells in one row, one column at large text.
  door: { marginBottom: spacing.sm },
  doors: { flexDirection: 'row', gap: spacing.sm },
  doorsStacked: { flexDirection: 'column', gap: spacing.sm },
  doorCell: { flex: 1, minWidth: 0 },
  // A third of the row at 360 is 104 dp: with the chip's own padding "Saved meals" wrapped from 1.1x, so the padding is 4 each side.
  doorChip: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: spacing.xs },

  // D230 R13: the typed line's offer, a full 48 dp row under the box.
  lineOffer: {
    minHeight: touchTarget.minimum,
    marginBottom: spacing.sm,
  },

  sectionLabel: {
    paddingTop: spacing.md, paddingBottom: spacing.xs,
  },

  suggestHint: {
    paddingTop: spacing.md, paddingBottom: spacing.sm,
  },
  // A suggestion: a borderless grey panel, text then a glyph.
  suggestCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderRadius: redesignTokens.round.panel,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  suggestText: { flex: 1, minWidth: 0 },
  suggestMacros: { marginTop: spacing.xxs },

  // Under a list of results: the two notes (F-258, F-260), then the fallback, the outlined secondary button.
  ctaPanel: { marginBottom: spacing.md },
  allergenNote: { paddingVertical: spacing.md, gap: spacing.xs, alignItems: 'flex-start' },
  footerNotes: { gap: spacing.sm, paddingTop: spacing.md },
  footer: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },

  plateBar: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  plateInfo: { flex: 1, minHeight: touchTarget.minimum, justifyContent: 'center' },
  plateKcalLine: { marginTop: spacing.xxs },
  plateModalSheet: {
    paddingTop: spacing.lg,
  },
  plateModalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  plateModalTitle: { flex: 1 },
  plateList: { maxHeight: 360 },
  plateItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  plateItemText: { flex: 1 },
  plateItemMeta: { marginTop: spacing.xxs },
  plateModalActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  plateLogWide: { flex: 1 },
});
