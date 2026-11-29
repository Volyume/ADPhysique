/**
 * My recipes, Recipe builder, My meals and Meal plan (LOC-767). The persona has
 * no recipes and no saved meals, so the list screens draw the app's own empty
 * states (MyRecipesScreen.js, MyMealsScreen.js); the builder is its blank form
 * (RecipeBuilderScreen.js). The meal plan is the render's "Review day meals"
 * (MealPlanScreen.js): the seasoning lines are the render's own; the foods, grams, kcal
 * and P/C/F are the plan scaled to the persona's targets in sampleWorld.js.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T, Page, Panel, SectionHead, EmptyBlock, PrimaryButton, SecondaryButton, TextAction, Divider, formatCount, pv } from '../../kit';
import { ModalBar, BackHeader, Field, Chip } from './common';
import { MEAL_PLAN, MEAL_PLAN_TOTAL, MEAL_PLAN_TOTAL_TEXT, TARGETS } from '../../sampleWorld';

export function MyRecipes({ navigation }) {
  return (
    <Page header={<ModalBar title="Recipes" navigation={navigation} />}>
      <EmptyBlock title="Create your first recipe" sub="Save the ingredients once, then log the recipe in one tap whenever you eat it." actionLabel="Create a recipe" onAction={() => navigation.navigate('RecipeBuilder')} />
    </Page>
  );
}

export function MyMeals({ navigation }) {
  return (
    <Page header={<ModalBar title="Saved meals" navigation={navigation} />}>
      <EmptyBlock title="Save your go-to meals" sub={'Tap an entry in your diary and choose Select entries, or press and hold one, then tap "Save as meal".'} actionLabel="Back to diary" onAction={() => navigation.navigate('Nutrition')} />
    </Page>
  );
}

export function RecipeBuilder({ navigation }) {
  return (
    <Page header={<ModalBar title="New recipe" navigation={navigation} />}>
      <View style={styles.top}><TextAction label="Save" icon={null} onPress={() => navigation.goBack()} /></View>
      <SectionHead title="Import from web" />
      <Field placeholder="Paste a recipe link" />
      <View style={styles.gap}><SecondaryButton label="Import" /></View>
      <T role="detail" tone="muted" style={styles.gap}>Each ingredient is matched to a food with a rough amount. Check the amounts after importing.</T>
      <Field label="Name" placeholder="e.g. Sunday chilli" />
      <Field label="Total servings" value="4" />
      <Field label="Cooked weight in grams" placeholder="Optional" />
      <T role="detail" tone="muted" style={styles.gap}>Weigh the whole dish once it is cooked to log it in grams. Without it, the recipe is logged in servings.</T>
      <Field label="Notes" placeholder="Optional" />
      <View style={styles.gapLg}><SectionHead title="Ingredients" linkLabel="Add ingredient" onLinkPress={() => navigation.navigate('FoodSearch')} /></View>
      <T role="sub" tone="muted">No ingredients yet. Add foods and the recipe macros will appear here.</T>
      <View style={styles.gapLg}>
        <Panel>
          <T role="detail" tone="muted" style={styles.pad}>Per serving</T>
          <T role="big">0 kcal</T>
          <T role="label" style={styles.gap}>0 g P · 0 g C · 0 g F</T>
          <T role="detail" tone="muted" style={styles.pad}>Whole recipe: 0 kcal · P 0 g · C 0 g · F 0 g</T>
        </Panel>
      </View>
    </Page>
  );
}

// MealPlanScreen "Review day meals": the day's four meals, built to the persona's targets (sampleWorld.js MEAL_PLAN).
const PLAN = MEAL_PLAN;

function Weighed({ initial }) {
  const [v, setV] = useState(initial);
  return (
    <View style={styles.weighed}>
      <T role="detail" tone="muted">Weighed</T>
      <Chip label="Raw" accessibilityLabel="Weighed raw" selected={v === 'raw'} onPress={() => setV('raw')} />
      <Chip label="Cooked" accessibilityLabel="Weighed cooked" selected={v === 'cooked'} onPress={() => setV('cooked')} />
    </View>
  );
}

function PlanMeal({ m }) {
  return (
    <Panel style={styles.planMeal}>
      <View style={styles.planHead}>
        <T role="eyebrow" tone="muted" accessibilityRole="header">{m.title}</T>
        <T role="value">{m.kcalText}</T>
      </View>
      <T role="section" style={styles.planName}>{m.name}</T>
      {m.foods.map(([f, w], i) => (
        <View key={f} style={[styles.food, i > 0 && styles.foodRule]}>
          <T role="body">{f}</T>
          {w === 'listed' ? <T role="detail" tone="muted">Weigh as listed</T> : w ? <Weighed initial={w} /> : null}
        </View>
      ))}
      <T role="detail" tone="muted" style={styles.gap}>{m.macros}</T>
      <Divider inPanel />
      <T role="detail" tone="muted" style={styles.seasonHead}>Season to taste</T>
      {m.season.map(([a, b]) => <T key={a} role="detail" style={styles.season}><T role="labelStrong">{`${a} `}</T>{b}</T>)}
      <View style={styles.planBtns}>
        <View style={styles.grow}><SecondaryButton label="Swap" accessibilityHint={`Swap a food in ${m.title}`} /></View>
        <View style={styles.grow}><SecondaryButton label="Keep" accessibilityHint={`Keep ${m.title}`} /></View>
      </View>
    </Panel>
  );
}

export function MealPlan({ navigation }) {
  const [gotIt, setGotIt] = useState(false);
  return (
    <Page header={<BackHeader title="Review day meals" navigation={navigation} />}>
      <View style={styles.dayRow}>
        <T role="label">Today</T>
        <T role="value" accessibilityLabel={`${formatCount(MEAL_PLAN_TOTAL.kcal)} kcal of ${formatCount(TARGETS.kcal)}`}>{`${formatCount(MEAL_PLAN_TOTAL.kcal)} kcal `}<T role="detail" tone="muted">{`of ${formatCount(TARGETS.kcal)}`}</T></T>
      </View>
      <T role="sub" tone="muted" style={styles.gap}>There is not enough history yet, so these are simple options that fit your preferences and your target.</T>
      <View style={styles.chipRow}>
        <T role="detail" tone="muted">Show weights</T>
        <Chip label="Raw or dry" selected={false} />
        <Chip label="Cooked" selected={false} />
      </View>
      <View style={styles.gap}><SecondaryButton label="Dietary needs" onPress={() => navigation.navigate('SettingsDietary')} /></View>
      {gotIt ? null : (
        <View style={styles.hintRow}>
          <T role="detail" tone="muted" style={styles.hintText}>Tap to set your diet, your allergens, and foods you do not want suggested.</T>
          <TextAction label="Got it" icon={null} onPress={() => setGotIt(true)} />
        </View>
      )}
      <View style={styles.gap}>
        <Panel><View style={styles.prefs}><T role="label">Meal preferences</T><T role="detail" tone="muted">4 meals, easy to repeat</T><T role="detail" tone="muted" style={styles.gapSm}>Set these before you add the plan. Changes update the meals around the same targets.</T></View></Panel>
      </View>
      <View style={styles.gapLg}><SectionHead title="Review meals" /></View>
      <T role="sub" tone="muted">Tap a food to swap it. Hold a swappable food, or open its swap list, and choose "Don't suggest again" to leave it out of future plans.</T>
      <T role="sub" tone="muted" style={styles.gap}>Optional extras. Add any you fancy for flavour. They will not change the meal's numbers.</T>
      {PLAN.map((m) => <PlanMeal key={m.title} m={m} />)}
      <View style={styles.dayRow}>
        <T role="label">Day total</T>
        <T role="detail" tone="muted" style={styles.total}>{MEAL_PLAN_TOTAL_TEXT}</T>
      </View>
      <View style={styles.gap}>
        <Panel>
          <View style={styles.prefs}>
            <T role="section">Ready to add today</T>
            <T role="detail" tone="muted" style={styles.gapSm}>Adds the meals that are still empty on today. Food you have logged stays, and planned meals already there are replaced.</T>
            <View style={styles.gap}><PrimaryButton label="Add this day" onPress={() => navigation.navigate('Nutrition')} /></View>
            <View style={styles.planBtns}>
              <View style={styles.grow}><SecondaryButton label="Refresh meals" /></View>
              <View style={styles.grow}><SecondaryButton label="Shopping list" /></View>
            </View>
            <View style={styles.gap}><SecondaryButton label="Create week" /></View>
          </View>
        </Panel>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'flex-end' },
  gap: { marginTop: 12 },
  gapSm: { marginTop: 6 },
  gapLg: { marginTop: 22 },
  pad: { marginTop: 8, marginBottom: 4 },
  grow: { flex: 1 },
  dayRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8, marginTop: 8 },
  total: { flexShrink: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 12 },
  hintRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, marginTop: 6 },
  hintText: { flexShrink: 1 },
  prefs: { paddingVertical: 12 },
  planMeal: { marginTop: 14, paddingVertical: 12 },
  planHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8 },
  planName: { marginTop: 2, marginBottom: 6 },
  food: { paddingVertical: 8 },
  foodRule: { borderTopWidth: 1, borderTopColor: pv.color.lineInPanel },
  weighed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
  seasonHead: { marginTop: 10, marginBottom: 4 },
  season: { marginBottom: 4 },
  planBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
