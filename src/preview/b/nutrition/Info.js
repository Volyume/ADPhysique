/**
 * Nutrition education, Dietary needs and Credits (LOC-767). Fixed app copy only,
 * taken word for word from the current renders (NutritionEducationScreen,
 * SettingsDietaryScreen, CreditsScreen); no figures of the person's, so the
 * frames are sample free. Dietary choices toggle locally in the preview.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T, Page, Panel, SectionHead, pv } from '../../kit';
import { BackHeader, Chip } from './common';

const SECTIONS = [
  { h: '1. Calories. Your energy budget', p: [
    'Your body burns energy every day just existing, plus more on top for training and movement. That total is your maintenance.',
    "Eat below maintenance over time and you lose weight. Eat above and you gain. The body composition change follows the weekly average, not any single day. One big meal won't undo a week of progress.",
    'Trend over weeks > perfection on any day.',
    'Cardio and steps are part of that maintenance number already, whether or not you track them elsewhere.',
    'Other apps add exercise calories back on top. Volyume never does. Your weight trend already counts everything you burn, so nothing is counted twice.'] },
  { h: '2. The three macros', p: ['All food is made of three macronutrients. Each does a different job.'], rows: [
    ['Protein', '4 kcal/g', 'Builds and protects muscle. The non-negotiable. Get this right and the rest is much more forgiving.'],
    ['Fat', '9 kcal/g', "Hormones, vitamins, joint health. Keep above a minimum. Don't go ultra-low."],
    ['Carbs', '4 kcal/g', 'Training fuel. Higher carbs = better performance in the gym, especially in a bulk.']] },
  { h: '3. How to set your numbers', p: ['Volyume calculates a starting point for you from your goal, age, weight and activity. The rough idea:'], rows: [
    ['Cut', 'lose 0.5 to 0.8% bodyweight per week', 'calories down, protein up to protect muscle'],
    ['Maintain', 'weight steady', 'calories at maintenance, protein moderate'],
    ['Lean gain', 'gain 0.25 to 0.5% per week', 'small surplus, slow tissue gain, minimal fat'],
    ['Bulk', 'gain 0.5 to 1% per week', 'larger surplus, faster growth, some fat comes with it']],
    after: ["You don't have to do the maths. Log your morning weight and weekly check-in. Your coach watches the trend and nudges these numbers up or down for you when there's a clear enough change to act on."] },
  { h: '4. How to actually track', p: ["You don't need to weigh every gram. Pick what fits your life:"], rows: [
    ['A', 'Log it in the app.', 'Open your food diary, scan a barcode, snap a label, or pick a saved meal. The first week is the slowest; after that most meals are repeats.'],
    ['B', 'Weigh the protein source dry/raw,', 'eyeball the rest. A palm of chicken is roughly 25 to 30g protein. A cupped hand of rice ≈ 40g carbs. A thumb of oil/butter ≈ 10g fat.'],
    ['C', 'Or repeat meals.', "The simplest plan is 3 to 5 meals you already know the totals for, eaten in the same proportions every day. No tracking needed once you've measured them once."]] },
  { h: '5. Adherence beats perfection', p: [
    "Hitting your protein every day matters more than hitting your calories to the gram. If you can stay within ±100 kcal of your target on most days, you're doing it right.",
    "Miss a day? Don't double up the next day. Pick up where you left off. The weekly average is what counts."] },
  { h: '6. Your coach does the adjustments', p: [
    "You don't need to second-guess the numbers each week. At each weekly check-in, your coach looks at your morning weight trend, compares it to the target rate for your phase, and shifts your calories up or down when there's a clear enough change to act on. It ignores one-off swings from a single week (water, salt, sleep, time of month).",
    "Two safety nets are built in: a 5% cap on any single change so it never swings too hard, and a 2-week cooldown after each change so the trend has time to react before the next one. The result you'll see is small, infrequent nudges, not weekly churn.",
    'Your job: log your morning weight most days and fill in the weekly check-in. Your coach does the rest.',
    "Volyume's starting numbers are estimates. The 2 to 4 week trend is what counts. That's exactly what your coach watches for you."] },
];

export function NutritionEducation({ navigation }) {
  return (
    <Page header={<BackHeader title="Nutrition basics" navigation={navigation} sample={false} />}>
      <T role="sub" tone="muted">If you've never tracked calories or macros, this is the 5-minute version of why they matter and how to use them without it taking over your life.</T>
      {SECTIONS.map((s) => (
        <View key={s.h} style={styles.sect}>
          <T role="section" accessibilityRole="header">{s.h}</T>
          {s.p.map((x) => <T key={x} role="body" style={styles.para}>{x}</T>)}
          {(s.rows || []).map(([a, b, c]) => (
            <View key={a} style={styles.row}>
              <View style={styles.rowHead}><T role="labelStrong">{a}</T><T role="detail" tone="muted" style={styles.rowTag}>{b}</T></View>
              <T role="body" style={styles.rowBody}>{c}</T>
            </View>
          ))}
          {(s.after || []).map((x) => <T key={x} role="body" style={styles.para}>{x}</T>)}
        </View>
      ))}
    </Page>
  );
}

const DIETS = ['Omnivore', 'Pescatarian', 'Vegetarian', 'Vegan'];
const ALLERGENS = ['Celery', 'Cereals containing gluten', 'Crustaceans', 'Eggs', 'Fish', 'Lupin', 'Milk', 'Molluscs', 'Mustard', 'Tree nuts', 'Peanuts', 'Sesame', 'Soya', 'Sulphur dioxide and sulphites'];

export function SettingsDietary({ navigation }) {
  const [diet, setDiet] = useState('Omnivore');
  const [avoid, setAvoid] = useState([]);
  const toggle = (a) => setAvoid((v) => (v.includes(a) ? v.filter((x) => x !== a) : [...v, a]));
  return (
    <Page header={<BackHeader title="Dietary needs" navigation={navigation} sample={false} />}>
      <SectionHead title="Diet" />
      <T role="detail" tone="muted">Filters the meals Volyume suggests and the plans it builds.</T>
      <View style={styles.chips}>{DIETS.map((d) => <Chip key={d} label={d} selected={diet === d} onPress={() => setDiet(d)} />)}</View>
      <View style={styles.sect}><SectionHead title="Allergens to avoid" /></View>
      <T role="detail" tone="muted">Meals and plan suggestions leave these out.</T>
      <View style={styles.chips}>{ALLERGENS.map((a) => <Chip key={a} label={a} selected={avoid.includes(a)} onPress={() => toggle(a)} />)}</View>
      <T role="detail" tone="muted" style={styles.para}>Volyume filters the foods and meals it knows about. Packaged food data can be incomplete, so always check the label.</T>
      <View style={styles.sect}><SectionHead title="Foods we will not suggest" /></View>
      <T role="detail" tone="muted">Foods you have told us not to suggest. You can still search for them and log them whenever you like.</T>
      <T role="sub" tone="muted" style={styles.para}>Nothing here yet. You can tell us not to suggest a food from any meal plan.</T>
    </Page>
  );
}

const CREDITS = [
  ['Open Food Facts', 'Branded UK food data, both bundled (weekly snapshot) and live (barcode misses fall through to OFF\'s API).', 'Data licensed under the Open Database License (ODbL) 1.0. Derivative works are licensed under the same terms.', 'world.openfoodfacts.org'],
  ["McCance and Widdowson's Composition of Foods (CoFID)", 'Generic UK foods (raw chicken breast, plain oats, etc.) bundled into Volyume from the 7th edition (2021) dataset published by Public Health England / OHID.', 'Contains public sector information licensed under the Open Government Licence v3.0.', 'gov.uk - CoFID'],
  ['USDA FoodData Central', 'North-American food data, hit only when both the bundled snapshot and Open Food Facts miss. Used for imported items and occasional UK gaps.', 'Public domain data published by the U.S. Department of Agriculture, Agricultural Research Service.', 'fdc.nal.usda.gov'],
];

export function Credits({ navigation }) {
  return (
    <Page header={<BackHeader title="Credits" navigation={navigation} sample={false} />}>
      <T role="sub" tone="muted">The food data Volyume uses comes from open datasets and APIs published by the people and organisations below. Where their licence calls for it, the required attribution is shown verbatim.</T>
      {CREDITS.map(([name, what, licence, link]) => (
        <View key={name} style={styles.sect}>
          <Panel style={styles.credit}>
            <T role="label" accessibilityRole="header">{name}</T>
            <T role="detail" tone="muted" style={styles.tight}>{what}</T>
            <T role="detail" style={styles.tight}>{licence}</T>
            <T role="detail" tone="muted" style={styles.tight}>{link}</T>
          </Panel>
        </View>
      ))}
      <T role="detail" tone="muted" style={styles.para}>Research, design, and code by the Volyume team. Bug reports and missing-product reports are welcome at support@volyume.app.</T>
    </Page>
  );
}

const styles = StyleSheet.create({
  sect: { marginTop: 22 },
  para: { marginTop: 10 },
  tight: { marginTop: 4 },
  row: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: pv.color.line },
  rowHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  rowTag: { flexShrink: 1 },
  rowBody: { marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  credit: { paddingVertical: 12 },
});
