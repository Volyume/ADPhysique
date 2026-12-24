import { useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../../store/useAppStore';
import { colors, spacing, type } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { settingsStyles, useSettingsStyles, SectionHeader } from '../SettingsPrimitives';
import Chip from '../Chip';
import Press from '../Press';
import BottomSheet from '../BottomSheet';
import TextField from '../TextField';
import Icon from '../Icon';
import { designRole } from '../../styles/designRole';
import { DIETS } from '../../lib/food/curatedMeals';
import { ALLERGENS } from '../../lib/food/foodRoles';
import { CURATED_FOODS } from '../../lib/food/curatedFoods';
import * as haptics from '../../lib/haptics';
import { touchTarget } from '../../styles/layout';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';

const DIET_LABELS = {
  omnivore: 'Omnivore',
  pescatarian: 'Pescatarian',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
};

// F-046 (LOC-870): two FSA names are too long to sit evenly in a half-width
// chip. They are shortened for DISPLAY only: the stored tag is unchanged and
// the chip's accessible label stays the full FSA wording (ALLERGENS label).
const ALLERGEN_DISPLAY_LABELS = {
  // Design audit r13 R2: "Cereals with gluten" wrapped to two lines in a half chip at 360, so it reads "Gluten" on screen; the tag and the full FSA wording (the accessible label) are unchanged.
  cereals_gluten: 'Gluten',
  sulphites: 'Sulphites',
};

const DIET_OPTIONS = DIETS.map((value) => ({ value, label: DIET_LABELS[value] || value }));

// A longer leave-out list narrows what the meal engine can suggest from; this is
// a quiet nudge, not a limit (founder decision 2026-07-09: tier-blind, no
// cap, never mentions weight or calories).
const AVOID_LIST_NUDGE_THRESHOLD = 15;

// Dietary needs: diet preference, the FSA-14 allergen excludes, and the list
// of individual foods a user has flagged from a meal plan.
//
// Extracted out of SettingsDietaryScreen (founder ask 2026-07-10: the meal
// builder's "meal preferences" must offer this SAME selection inline, not
// just a link to Settings) so there is exactly one implementation of the
// selection UI, reading and writing the exact same store fields/actions from
// both call sites (SettingsDietaryScreen and MealPlanScreen's inline
// dietary sheet) -- one source of truth, no duplicated state, no second
// store. This component owns only the selection content; the page chrome
// (BackHeader / sheet title) stays with whichever screen renders it.
export default function DietaryPreferencesEditor({ sectioned = false }) {
  const {
    userProfile, setDietPreference, setAllergenExcludes, removeMealPlanExcludedFood, addMealPlanExcludedFood,
  } = useAppStore(
    useShallow(s => ({
      userProfile: s.userProfile,
      setDietPreference: s.setDietPreference,
      setAllergenExcludes: s.setAllergenExcludes,
      removeMealPlanExcludedFood: s.removeMealPlanExcludedFood,
      addMealPlanExcludedFood: s.addMealPlanExcludedFood,
    })),
  );

  const [diet, setDiet] = useState(userProfile?.dietPreference ?? 'omnivore');
  // Design audit r13 V-113: the list has its own way in, the last row of its panel ("Add a food"), a filterable sheet of the foods Volyume suggests.
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  // CP-10 stage 3: live theme (src/hooks/useTheme.js). `live` is the shared
  // settingsStyles override (SettingsPrimitives.js); `liveText` covers this
  // component's OWN colour/type-bearing style keys the same way.
  const t = useTheme();
  const largeText = useStackAtLargeText();
  const live = useSettingsStyles();
  // F-046: the notes and the empty-state line are the small `detail` role, the
  // same one the section sub lines use, so none is bigger than the sub line
  // above it (the empty line was the body role).
  const detail = designRole('detail', t.colors.textMuted);
  const liveText = {
    block: { borderBottomColor: t.colors.borderSubtle },
    chipText: { ...t.type.label },
    caption: detail.style,
    emptyRow: detail.style,
    foodName: { ...t.type.body, color: t.colors.textPrimary },
    removeChipText: { ...t.type.label, color: t.colors.error },
  };

  const excludedTags = Array.isArray(userProfile?.mealPlanExcludeTags)
    ? userProfile.mealPlanExcludeTags : [];
  const excludedFoods = Array.isArray(userProfile?.mealPlanExcludeFoods)
    ? userProfile.mealPlanExcludeFoods : [];

  function toggleAllergen(tag) {
    haptics.selection();
    const isSelected = excludedTags.includes(tag);
    const next = isSelected
      ? excludedTags.filter((tt) => tt !== tag)
      : [...excludedTags, tag];
    setAllergenExcludes(next);
  }

  function addFood(foodKey) {
    haptics.selection();
    addMealPlanExcludedFood?.(foodKey);
    setAdding(false);
    setQuery('');
  }

  const addable = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.keys(CURATED_FOODS)
      .filter((k) => !excludedFoods.includes(k))
      .map((k) => ({ key: k, name: CURATED_FOODS[k]?.name ?? k }))
      .filter((f) => !q || f.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 40);
  // excludedFoods is derived from userProfile each render; the profile is the real dependency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, userProfile?.mealPlanExcludeFoods]);

  function removeFood(foodKey) {
    haptics.commit();
    removeMealPlanExcludedFood(foodKey);
  }

  // `sectioned` (the Settings page): each group is the Settings pattern, a muted label above its own panel
  // with no icon tile (owner order 19 Dec 2026). The meal builder's sheet keeps its one panel with icon heads.
  const group = (key, title, icon, sub, children, last) => {
    const body = (
      <View key={key} style={[styles.block, sectioned ? styles.lastBlock : liveText.block, !sectioned && last && styles.lastBlock]}>
        {sectioned ? (
          <Text style={[settingsStyles.settingSub, live.settingSub, styles.groupSub]}>{sub}</Text>
        ) : (
          <View style={styles.blockHeader}>
            <View style={[settingsStyles.settingIcon, live.settingIcon]}>
              <Icon name={icon} role="row" color={t.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[settingsStyles.settingLabel, live.settingLabel]}>{title}</Text>
              <Text style={[settingsStyles.settingSub, live.settingSub]}>{sub}</Text>
            </View>
          </View>
        )}
        {children}
      </View>
    );
    if (!sectioned) return body;
    return (
      <View key={key}>
        <SectionHeader title={title} />
        <View style={[settingsStyles.section, live.section]}>{body}</View>
      </View>
    );
  };

  const dietBody = (
    <View style={styles.chipGrid}>
      {DIET_OPTIONS.map(opt => {
        const active = diet === opt.value;
        return (
          <Chip
            key={opt.value}
            label={opt.label}
            selected={active}
            onPress={() => { haptics.selection(); setDiet(opt.value); setDietPreference(opt.value); }}
            accessibilityRole="radio"
            accessibilityLabel={`Diet preference ${opt.label}`}
            style={[styles.gridChip, largeText && styles.gridChipLarge]}
            labelStyle={[styles.chipText, liveText.chipText]}
          />
        );
      })}
    </View>
  );

  const allergenBody = (
    <>
      <View style={styles.chipGrid}>
        {ALLERGENS.map(({ tag, label }) => {
          const checked = excludedTags.includes(tag);
          return (
            <Chip
              key={tag}
              label={ALLERGEN_DISPLAY_LABELS[tag] ?? label}
              selected={checked}
              onPress={() => toggleAllergen(tag)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={label}
              style={[styles.gridChip, largeText && styles.gridChipLarge]}
              labelStyle={[styles.chipText, liveText.chipText]}
            />
          );
        })}
      </View>
      <Text maxFontSizeMultiplier={detail.maxFontSizeMultiplier} style={[styles.caption, liveText.caption]}>
        Volyume filters the foods and meals it knows about. Packaged food data can be incomplete, so always check the label.
      </Text>
    </>
  );

  const foodsBody = (
    <>
      {excludedFoods.length > AVOID_LIST_NUDGE_THRESHOLD ? (
        <Text maxFontSizeMultiplier={detail.maxFontSizeMultiplier} style={[styles.caption, liveText.caption]}>
          A longer list narrows what Volyume can suggest. Keep it to foods you really won't eat.
        </Text>
      ) : null}
      {excludedFoods.length === 0 ? (
        <Text maxFontSizeMultiplier={detail.maxFontSizeMultiplier} style={[styles.emptyRow, liveText.emptyRow]}>Nothing here yet. You can leave a food out from any meal plan.</Text>
      ) : (
        excludedFoods.map((foodKey) => {
          const name = CURATED_FOODS[foodKey]?.name ?? foodKey;
          return (
            <View key={foodKey} style={styles.foodRow}>
              <Text style={[styles.foodName, liveText.foodName]}>{name}</Text>
              <Chip
                label="Remove"
                onPress={() => removeFood(foodKey)}
                accessibilityRole="button"
                accessibilityLabel={`Suggest ${name} again`}
                style={styles.removeChip}
                labelStyle={[styles.removeChipText, liveText.removeChipText]}
              />
            </View>
          );
        })
      )}
      <Press
        label="Add a food to leave out"
        onPress={() => { haptics.selection(); setAdding(true); }}
        style={[styles.addRow, { borderTopColor: t.colors.borderSubtle }]}
        testID="dietary-add-food"
      >
        <Icon name="add-circle-outline" role="row" color={t.colors.textMuted} />
        <Text style={[styles.foodName, liveText.foodName]}>Add a food</Text>
      </Press>
      <BottomSheet visible={adding} onClose={() => { setAdding(false); setQuery(''); }} keyboardAvoiding scroll accessibilityLabel="Add a food to leave out">
        <Text style={[styles.foodName, liveText.foodName, styles.sheetTitle]}>Add a food to leave out</Text>
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder="Search foods"
          accessibilityLabel="Search foods"
          autoCapitalize="none"
          autoCorrect={false}
          surface="surface2"
        />
        {addable.length === 0 ? (
          <Text maxFontSizeMultiplier={detail.maxFontSizeMultiplier} style={[styles.emptyRow, liveText.emptyRow, styles.sheetEmpty]}>No foods match that.</Text>
        ) : addable.map((f) => (
          <Press key={f.key} label={`Leave out ${f.name}`} onPress={() => addFood(f.key)} style={[styles.foodRow, { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth }]}>
            <Text style={[styles.foodName, liveText.foodName]}>{f.name}</Text>
          </Press>
        ))}
      </BottomSheet>
    </>
  );

  const groups = [
    group('diet', 'Diet', 'nutrition-outline', 'Filters the meals Volyume suggests and the plans it builds.', dietBody),
    group('allergens', 'Allergens to avoid', 'warning-outline', 'Meals and plan suggestions leave these out.', allergenBody),
    group('foods', 'Foods to leave out', 'close-circle-outline', 'Volyume will not suggest these. You can still search for them and log them whenever you like.', foodsBody, true),
  ];
  return sectioned ? <View>{groups}</View> : <View style={[settingsStyles.section, live.section]}>{groups}</View>;
}

const styles = StyleSheet.create({
  block: {
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  lastBlock: {
    borderBottomWidth: 0,
  },
  blockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.md,
  },
  groupSub: { marginBottom: spacing.md },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  // F-046: an even two-column grid. One basis and no growing, so a lone last
  // chip stays half a row; `stretch` so a chip whose label wraps to two lines
  // does not leave its neighbour shorter (Chip is `flex-start` by default).
  gridChip: {
    // Spacing pass (lead ruling 2026-12-23): the pair fills the panel, so the inset is equal both sides; the cap
    // under half keeps a lone last chip at half a row.
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: '49%',
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touchTarget.minimum,
  },
  // Large text (L-013): one chip to a line, so no label wraps to three lines or touches its edge.
  gridChipLarge: { flexBasis: '100%', maxWidth: '100%' },
  chipText: {
    ...type.label,
    textAlign: 'center',
  },
  caption: {
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  emptyRow: {
    color: colors.textMuted,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: touchTarget.minimum,
  },
  foodName: {
    ...type.body,
    color: colors.textPrimary,
    flex: 1,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.minimum,
    marginTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: { marginBottom: spacing.md },
  sheetEmpty: { paddingVertical: spacing.md },
  removeChip: {
    minHeight: touchTarget.minimum,
    justifyContent: 'center',
  },
  removeChipText: {
    ...type.label,
    color: colors.error,
  },
});
