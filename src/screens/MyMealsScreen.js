/**
 * MyMealsScreen
 *
 * The user's saved meals. A saved meal is a named
 * bundle of foods logged together; tapping one opens a confirmation for the
 * slot + date the screen was opened with. Reached from
 * the food search Saved meals entry, like Recipes.
 *
 * Create happens elsewhere: from the diary multi-select toolbar's "Save
 * as meal". This screen lists, logs, renames, and deletes.
 *
 * Data: listSavedMeals / logFoodEntries / deleteFoodEntries / renameSavedMeal /
 * deleteSavedMeal / updateSavedMeal from src/lib/food/db.js. The sync layer
 * keeps the cloud saved_meals table in step (migration 015).
 *
 * A saved meal shortcut is preselection, not evidence that the remembered
 * portions were eaten. The sheet shows the foods and writes only from its
 * explicit button. A saved meal fans out into MULTIPLE food_entries rows, so
 * the write is ONE logFoodEntries call (one transaction) and Undo removes
 * every row it returned in one deleteFoodEntries call.
 *
 * D230 R12, R15, R16 and R18 (food level-up 2026-10-16): tapping a meal (or
 * its info button) opens SavedMealDetailSheet, which lists each food with its
 * grams, a house Stepper and a remove control (Undo inside the sheet), and
 * logs the foods AS SHOWN with "Add to Breakfast". The sheet replaces the
 * old "Add saved meal?" confirmation and its "Add this meal" button, and the
 * meal itself is never changed by logging. "Edit this meal" turns the same
 * list into SavedMealEditSheet (rename, grams, remove, "Add a food" through a
 * FoodSearch round trip in route params, as the recipe builder adds an
 * ingredient), and Save writes the new name and items in one updateSavedMeal
 * call. The log toast names the meal it went to ("Your usual breakfast added
 * to Breakfast.") and its Undo removes every row the write returned; every
 * failure is a full sentence and logs its cause first; the info and more
 * icons are 48 dp (24 dp glyph plus the house 12 dp hit slop); sheet titles
 * carry the header role. Nothing here reads a safety state.
 *
 * Voice rules from CLAUDE.md: no em dashes, plain spoken, British English.
 */
import { todayLocalKey } from '../lib/dayKey';
import { appAlert } from '../components/AppAlert';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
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
import { energyUnitLabel, formatEnergy, joinDot } from '../lib/format';
import ModalHeader from '../components/ModalHeader';
import BottomSheet from '../components/BottomSheet';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import QuietEmpty from '../components/QuietEmpty';
import SavedMealDetailSheet from '../components/food/SavedMealDetailSheet';
import SavedMealEditSheet from '../components/food/SavedMealEditSheet';
import { SkeletonRow } from '../components/Skeleton';
import TextField from '../components/TextField';
import { useToast } from '../components/Toast';
import {
  listSavedMeals, logFoodEntries, deleteFoodEntries, renameSavedMeal, deleteSavedMeal, updateSavedMeal, createSavedMeal,
  upsertSlotRecent,
} from '../lib/food/db';
import { resolveFoodRefs } from '../lib/food/sources/localCache';
import { draftFromFood, draftsToEntries } from '../lib/food/savedMealItems';
import useAppStore from '../store/useAppStore';
import { confirmItemsBeforeLogging, allergenTagsOf } from '../lib/food/allergenGuard';
import { useShallow } from 'zustand/react/shallow';
import { audit } from '../lib/observability';
import { logError } from '../lib/errorLog';
import { mealSlotLabel } from '../lib/food/mealSlots';
import * as haptics from '../lib/haptics';
import { plural } from '../lib/displayFormat';

export default function MyMealsScreen({ navigation, route }) {
  const { user, allergenTags } = useAppStore(useShallow((s) => ({ user: s.user, allergenTags: allergenTagsOf(s.userProfile) })));
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const userId = user?.id;
  const toast = useToast();
  // Live theme (src/hooks/useTheme.js) for the page colour, and the page's own side
  // padding (the shared token: 24, or 16 at 360 wide and under) so the rows, the empty
  // state and the header line up on one edge.
  const t = useTheme();
  const side = usePageSide();

  // The slot and the day this screen was opened for. A round trip through the
  // food search returns here with only the food in the params (navigate replaces
  // them), so they are kept the first time they are seen and a later param can
  // only update them, never blank them.
  const paramsRef = useRef({
    mealSlot: route?.params?.mealSlot ?? 'snack',
    entryDate: route?.params?.entryDate ?? todayLocalKey(),
  });
  if (route?.params?.mealSlot) paramsRef.current.mealSlot = route.params.mealSlot;
  if (route?.params?.entryDate) paramsRef.current.entryDate = route.params.entryDate;
  const { mealSlot, entryDate } = paramsRef.current;

  const [meals, setMeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [renaming, setRenaming] = useState(null); // { id, name } | null
  const [renameText, setRenameText] = useState('');
  // The saved meal whose foods are open in the log sheet (D230 R12). Holds the
  // already-loaded list item, so no extra read is needed to open it.
  const [opened, setOpened] = useState(null); // saved meal | null
  const [logging, setLogging] = useState(false);
  // Resolved names for the open meal's foods: one batched read per opening.
  const [names, setNames] = useState(null); // Map<foodRef, food> | null
  // "Edit this meal": the state the edit sheet starts from. It survives the
  // trip to the food search (the sheet is hidden while the search is open).
  const [editSeed, setEditSeed] = useState(null); // { mealId, name, drafts } | null
  const [editVisible, setEditVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const editSeedRef = useRef(null);
  editSeedRef.current = editSeed;

  // Meals deleted inside their Undo window (B18): out of the list now, removed for good when the window closes.
  const [hiddenMealIds, setHiddenMealIds] = useState(() => new Set());
  const visibleMeals = hiddenMealIds.size ? meals.filter((m) => !hiddenMealIds.has(m.id)) : meals;

  const reload = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    setLoadError(false);
    try {
      setMeals(await listSavedMeals(userId));
    } catch (e) {
      logError('MyMeals.listSavedMeals', e, { userId });
      setMeals([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  // A recent-meal shortcut can route here with an exact template identity.
  // It opens the same confirmation as a row tap and never logs on arrival.
  useEffect(() => {
    const id = route?.params?.confirmMealId;
    if (!id || loading) return;
    const meal = meals.find((m) => m.id === id);
    if (meal) setOpened(meal);
    navigation.setParams({ confirmMealId: undefined });
  }, [route?.params?.confirmMealId, loading, meals, navigation]);

  // One batched name read per opening (the stored name stands in until it
  // lands, and for a food the library no longer holds).
  useEffect(() => {
    if (!opened || !userId) return undefined;
    const refs = (opened.items ?? []).map((it) => it?.foodRef).filter(Boolean);
    if (refs.length === 0) { setNames(null); return undefined; }
    let cancelled = false;
    resolveFoodRefs(userId, refs)
      .then((map) => { if (!cancelled) setNames(map); })
      .catch((e) => { logError('MyMeals.resolveNames', e, { count: refs.length }); });
    return () => { cancelled = true; };
  }, [opened, userId]);

  // The sheet's button is the write boundary. loggingRef guards a fast
  // double-tap from minting the meal twice. The foods are written AS SHOWN
  // (changed grams scaled, removed foods absent) in ONE logFoodEntries call;
  // the saved meal itself is not touched.
  const loggingRef = useRef(null);
  const confirmLog = useCallback(async (drafts) => {
    const meal = opened;
    if (!userId || !meal || loggingRef.current) return;
    const entries = draftsToEntries(drafts, { mealSlot, entryDate });
    if (entries.length === 0) {
      toast.show('This meal has no foods in it.', { variant: 'info' });
      return;
    }
    // LOC-1207 (F-260): the foods as shown (a removed food is not in `entries`) are checked against the
    // person's allergens before the meal is written.
    const stored = new Map((meal.items ?? []).map((it) => [it?.foodRef, it?.name]));
    const asked = entries.map((e) => ({ foodRef: e.foodRef, name: stored.get(e.foodRef) ?? null }));
    // Claim the tap before the ask: the lookup is async, so a second tap must not pass the guard above.
    loggingRef.current = meal.id;
    setLogging(true);
    let go = false;
    try {
      go = await confirmItemsBeforeLogging(userId, asked, allergenTags, { groupName: meal.name });
    } catch (e) {
      logError('MyMeals.allergenCheck', e, { mealSlot });
    }
    if (!go) {
      loggingRef.current = null;
      setLogging(false);
      return;
    }
    audit('food.savedMeal', { mealId: meal.id, mealSlot, itemCount: entries.length });
    try {
      const entryIds = await logFoodEntries(userId, entries);
      // Derived memory for "Add again"; the meal as a whole has no grams.
      await upsertSlotRecent(userId, { mealSlot, foodRef: `meal:${meal.id}`, quantityG: 0 })
        .catch((e) => { logError('MyMeals.slotRecent', e, { mealSlot }); });
      toast.show(`${meal.name ?? 'Meal'} added to ${mealSlotLabel(mealSlot)}.`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: async () => {
            // A saved meal fans out into several food_entries rows; Undo
            // removes every one in one call.
            try {
              await deleteFoodEntries(userId, entryIds);
            } catch (e) {
              logError('MyMeals.undoSavedMeal', e, { count: entryIds.length });
              toast.show('That meal was not removed. You can remove its foods from the diary.', { variant: 'error' });
            }
          },
        },
      });
      setOpened(null);
      // Item 28: this screen is opened over the add-food screen, so a plain
      // goBack left the person on the add-food screen needing one more close.
      // When that screen is directly beneath (and is not in its pick-a-food
      // mode), close both and land on the diary, as a plate log does.
      let popped = false;
      try {
        const routes = navigation.getState?.()?.routes ?? [];
        const idx = routes.findIndex((r) => r.key === route?.key);
        const below = idx > 0 ? routes[idx - 1] : null;
        if (below?.name === 'FoodSearch' && !below.params?.pickMode && typeof navigation.pop === 'function') {
          navigation.pop(2);
          popped = true;
        }
      } catch (err) {
        logError('MyMeals.closeBoth', err); // falls back to the single close below
      }
      if (!popped) navigation.goBack();
    } catch (e) {
      logError('MyMeals.applySavedMeal', e, { mealSlot, itemCount: entries.length });
      toast.show('That meal was not added. Try again in a moment.', { variant: 'error' });
    } finally {
      loggingRef.current = null;
      setLogging(false);
    }
  }, [opened, userId, mealSlot, entryDate, navigation, route?.key, toast, allergenTags]);

  // "Edit this meal": the list as shown becomes the editor's starting state.
  function startEdit(drafts) {
    if (!opened) return;
    setEditSeed({ mealId: opened.id, name: opened.name, drafts });
    setEditVisible(true);
    setOpened(null);
  }

  // "Add a food": the edit sheet hands over its state, steps aside, and the
  // food search returns the pick in route params (the recipe builder's shape).
  function onEditAddFood({ name, drafts }) {
    if (!editSeed) return;
    setEditSeed({ ...editSeed, name, drafts });
    setEditVisible(false);
    navigation.push('FoodSearch', {
      pickMode: 'recipe',
      returnTo: 'MyMeals',
      mealSlot, entryDate,
    });
  }

  // Back from the food search (a pick, or closed without one): bring the
  // edit sheet back. A pick arrives as `addedIngredient` and is appended once.
  useFocusEffect(useCallback(() => {
    if (editSeedRef.current) setEditVisible(true);
  }, []));
  const incoming = route?.params?.addedIngredient;
  useEffect(() => {
    if (!incoming) return;
    const seed = editSeedRef.current;
    if (seed) {
      const grams = Number(incoming.quantity_g) || 0;
      const food = { ...(incoming.food ?? {}), food_ref: incoming.food_ref, name: incoming.name ?? incoming.food?.name };
      if (grams > 0 && food.food_ref) {
        const draft = draftFromFood(food, grams);
        setEditSeed({ ...seed, drafts: [...seed.drafts, draft] });
        setEditVisible(true);
      }
    }
    navigation.setParams({ addedIngredient: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  const savingRef = useRef(false);
  async function saveEdit({ name, items }) {
    const seed = editSeed;
    if (!userId || !seed || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if (seed.mealId) await updateSavedMeal(userId, seed.mealId, { name, items });
      else await createSavedMeal(userId, { name, items });
    } catch (e) {
      logError(seed.mealId ? 'MyMeals.updateSavedMeal' : 'MyMeals.createSavedMeal', e, { itemCount: items.length });
      toast.show('That meal was not saved. Try again in a moment.', { variant: 'error' });
      return;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    haptics.commit();
    setEditSeed(null);
    setEditVisible(false);
    toast.show(`${name} saved.`, { variant: 'success' });
    reload();
  }

  // B16: "Create a saved meal" opens the same sheet as "Edit this meal", empty: a name, then foods through the food
  // search. Nothing is written until Save.
  function startCreate() {
    setEditSeed({ mealId: null, name: '', drafts: [] });
    setEditVisible(true);
  }

  function startRename(meal) { setRenaming(meal); setRenameText(meal.name); }

  // B18: the one delete route, shared by the "More actions" menu and the row's swipe. Undo only, no confirm (the house
  // rule food entries and plans follow): the meal leaves the list at once and an Undo toast holds the real delete for
  // five seconds. Anything already logged from it stays in the diary. Leaving the screen inside the window commits it.
  const pendingMealDeletesRef = useRef(new Map());
  const commitMealDeleteRef = useRef(null);
  async function commitMealDelete(meal) {
    try {
      await deleteSavedMeal(userId, meal.id);
    } catch (e) {
      logError('MyMeals.deleteSavedMeal', e, { hasId: !!meal.id });
      toast.show('That meal was not deleted. Try again in a moment.', { variant: 'error' });
    }
    setHiddenMealIds((prev) => { const next = new Set(prev); next.delete(meal.id); return next; });
    reload();
  }
  commitMealDeleteRef.current = commitMealDelete;
  useEffect(() => () => {
    for (const [, held] of pendingMealDeletesRef.current) {
      clearTimeout(held.timer);
      commitMealDeleteRef.current?.(held.meal);
    }
    pendingMealDeletesRef.current.clear();
  }, []);
  function confirmDeleteMeal(meal) {
    if (pendingMealDeletesRef.current.has(meal.id)) return;
    const timer = setTimeout(() => {
      pendingMealDeletesRef.current.delete(meal.id);
      commitMealDelete(meal);
    }, 5000);
    pendingMealDeletesRef.current.set(meal.id, { timer, meal });
    setHiddenMealIds((prev) => new Set(prev).add(meal.id));
    // Haptics completion pass (2026-07-10): this removes the saved-meal TEMPLATE (past diary entries logged from it are
    // unaffected), so it carries none of the diary-marking exclusion.
    haptics.commit();
    toast.show(`${meal.name ?? 'Meal'} deleted.`, {
      variant: 'undo',
      duration: 5000,
      action: {
        label: 'Undo',
        onPress: () => {
          const held = pendingMealDeletesRef.current.get(meal.id);
          if (!held) return;
          clearTimeout(held.timer);
          pendingMealDeletesRef.current.delete(meal.id);
          setHiddenMealIds((prev) => { const next = new Set(prev); next.delete(meal.id); return next; });
        },
      },
    });
  }

  function openMenu(meal) {
    appAlert(
      meal.name,
      undefined,
      [
        { text: 'Rename', onPress: () => startRename(meal) },
        { text: 'Delete', style: 'destructive', onPress: () => confirmDeleteMeal(meal) },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  }

  async function submitRename() {
    const name = renameText.trim();
    const target = renaming;
    setRenaming(null);
    if (!target || !name) return;
    try {
      await renameSavedMeal(userId, target.id, name);
    } catch (e) {
      logError('MyMeals.renameSavedMeal', e, { hasId: !!target.id });
      toast.show('That meal was not renamed. Try again in a moment.', { variant: 'error' });
      return;
    }
    reload();
  }

  function renderItem({ item }) {
    // The one macro format of the app (the diary's "50 P · 0 C · 6 F"), whole numbers.
    const { protein = 0, carbs = 0, fat = 0 } = item.totals ?? {};
    // Swipe left: Rename and Delete, the menu's own routes (Delete keeps its confirmation, so no full swipe).
    // Adding stays the row's tap, which opens the foods to check first.
    const swipeActions = [
      { key: 'rename', label: `Rename ${item.name}`, shortLabel: 'Rename', icon: 'create-outline', onPress: () => startRename(item) },
      { key: 'delete', label: `Delete ${item.name}`, shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: () => confirmDeleteMeal(item) },
    ];
    return (
      <SwipeActionsRow actions={swipeActions} rowBackground={t.colors.background}>
      <Press
        style={[styles.row, { paddingHorizontal: side }]}
        onPress={() => setOpened(item)}
        onLongPress={() => openMenu(item)}
        label={`Add ${item.name}`}
        accessibilityHint="Opens the foods in this meal so you can change them before adding. Use more actions to rename or delete"
        {...swipeAccessibilityProps(swipeActions)}
      >
        <View style={styles.rowText}>
          <T role="label" numberOfLines={1}>{item.name}</T>
          <T role="detail" tone="muted">
            {joinDot(`${item.itemCount} ${plural(item.itemCount, 'food')}`, `${formatEnergy(item.totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`, `${Math.round(protein)} P`, `${Math.round(carbs)} C`, `${Math.round(fat)} F`)}
          </T>
        </View>
        <View style={styles.rowActions}>
          <Icon name="add-circle-outline" role="control" color={t.colors.textPrimary} />
          <Press
            onPress={() => { haptics.selection(); setOpened(item); }}
            visual={24}
            label={`View ${item.name}`}
          >
            <Icon name="information-circle-outline" role="control" color={t.colors.textMuted} />
          </Press>
          <Press
            onPress={() => { haptics.selection(); openMenu(item); }}
            visual={24}
            label={`More actions for ${item.name}`}
          >
            <Icon name="ellipsis-horizontal-circle-outline" role="control" color={t.colors.textMuted} />
          </Press>
        </View>
      </Press>
      </SwipeActionsRow>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      {/* Coherence pass: presented as a modal (RootNavigator DiaryStack),
          so it uses the shared ModalHeader like its sibling food modals. */}
      <ModalHeader title="Saved meals" onClose={() => navigation.goBack()} />

      {loading ? (
        <View style={{ paddingHorizontal: side }}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : loadError ? (
        <View style={[styles.empty, { paddingHorizontal: side }]}>
          <EmptyState
            icon="warning-outline"
            title="Your saved meals did not load"
            text="These could not be loaded. Please try again."
            actionLabel="Try again"
            onAction={reload}
          />
        </View>
      ) : visibleMeals.length === 0 ? (
        <View style={[styles.empty, { paddingHorizontal: side }]}>
          {/* Design round 4 (2026-12-20, X-042): a panel with its one primary action, not a floating heading over an outline button. */}
          <QuietEmpty
            title="Save your go-to meals"
            // D94 (Campaign 3, Phase 10): the only creation path is the
            // diary long-press, and this line never said so - the one
            // instruction for a gesture-only flow must name the gesture.
            // F-291: the button names are quoted so the sentence reads as a sentence.
            text={'Create one here, or tap an entry in your diary and choose “Select entries”, or press and hold one, then tap “Save as meal”.'}
            actionLabel="Create a saved meal"
            onAction={startCreate}
          />
        </View>
      ) : (
        <FlashList
          data={visibleMeals}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
        />
      )}

      <BottomSheet
        visible={!!renaming}
        onClose={() => setRenaming(null)}
        keyboardAvoiding
        accessibilityLabel="Rename meal"
      >
        <T role="sheetTitle" accessibilityRole="header">Rename meal</T>
        <TextField
          value={renameText}
          onChangeText={setRenameText}
          placeholder="Meal name"
          placeholderTextColor={t.colors.textMuted}
          autoFocus
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={submitRename}
          accessibilityLabel="Meal name"
        />
        <View style={styles.sheetActions}>
          <Button title="Cancel" variant="secondary" onPress={() => setRenaming(null)} fullWidth={false} />
          <Button title="Save" onPress={submitRename} fullWidth={false} />
        </View>
      </BottomSheet>

      <SavedMealDetailSheet
        visible={!!opened}
        meal={opened}
        names={names}
        energyUnit={energyUnit}
        mealLabel={mealSlotLabel(mealSlot)}
        busy={logging}
        onClose={() => { if (!logging) setOpened(null); }}
        onConfirm={confirmLog}
        onEdit={startEdit}
      />

      <SavedMealEditSheet
        visible={!!editSeed && editVisible}
        seed={editSeed}
        title={editSeed && !editSeed.mealId ? 'Create a saved meal' : undefined}
        names={names}
        energyUnit={energyUnit}
        saving={saving}
        onClose={() => { if (!saving) { setEditSeed(null); setEditVisible(false); } }}
        onAddFood={onEditAddFood}
        onSave={saveEdit}
      />
    </SafeAreaView>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  // Hairline rows (the approved list grammar): one rule above each row, 56 high at least.
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: S.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: redesignTokens.color.rule,
    minHeight: 64,
  },
  rowText: { flex: 1, minWidth: 0, gap: S.xs },
  // 24 dp glyphs with a 12 dp hit slop are 48 dp targets; the 24 dp gap puts their
  // centres 48 dp apart, so neighbouring targets meet without overlapping (D230 R16).
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: S.xl, marginLeft: S.md },
  // F-291: the empty state sits at the top like every other empty state (the shared
  // EmptyState is left-aligned under the header); it is not centred in the screen.
  empty: { flex: 1, paddingTop: S.sectionGap },
  listContent: { paddingBottom: S.xl },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: S.sm },
});
