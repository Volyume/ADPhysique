/**
 * Nutrition tab root, the Diary (LOC-767). One component for every state; the
 * state comes from route.params.state: 'empty' | 'full' | 'calm' | 'flag' |
 * 'added' | 'loading'. 'added' is the day after the food logging journey's one food (route.params.meal
 * names the meal it went to): the figures are the target less that food (sampleWorld `FIRST_FOOD`). Gates are today's (DiaryScreen.js): the meal-reminder offer is
 * withheld under calm mode and under an open ED flag (resolveMealReminderOfferEligible,
 * DiaryScreen.js:849-850); the "Higher-calorie day" row is withheld under an open
 * flag only (bankingAvailable, DiaryScreen.js:570); the kcal and macro figures have
 * no calm or flag gate in the screen (S15 table, LOC-754). Nothing is drawn in place
 * of a withheld item.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  T, Page, ScreenHeader, Panel, RowLink, PrimaryButton, SecondaryButton, TextAction, NutritionSummary, MealRow, SkeletonPage, Icon, pv,
} from '../../kit';
import { LeftChevron } from './common';
import {
  DAY_EMPTY, DAY_FULL, DAY_AFTER_ADD, FIRST_MEAL, MEALS, EMPTY_MEAL_TITLES, TOOLS, WATER_TARGET_L, daysLoggedWith, mealReminderOfferEligible,
} from './data';
import { DATE_TODAY } from '../../sampleWorld';

/** The approved date control (item 21): a plain row, chevron, calendar icon, "Today, 24 Nov", chevron; no box. */
function DatePager() {
  return (
    <View style={styles.pager}>
      <View style={styles.pagerNav} accessible accessibilityRole="button" accessibilityLabel="Previous day"><LeftChevron size={21} color={pv.color.muted} /></View>
      <View style={styles.pagerMid} accessible accessibilityRole="button" accessibilityLabel={`${DATE_TODAY}. Jump to a date`}>
        <Icon name="calendar" size={17} color={pv.color.muted} />
        <T role="label">{DATE_TODAY}</T>
      </View>
      <View style={styles.pagerNav} accessible accessibilityRole="button" accessibilityLabel="Next day"><Icon name="chevron" size={21} color={pv.color.muted} /></View>
    </View>
  );
}

function EmptyMeal({ title }) {
  return (
    <View style={styles.emptyMeal}>
      <T role="label" accessibilityRole="header" style={styles.emptyMealTitle}>{title}</T>
      <TextAction label="Add food" accessibilityLabel={`Add food, ${title}`} />
    </View>
  );
}

function Water() {
  const [ml, setMl] = useState(0);
  const [hint, setHint] = useState(true);
  const step = (d) => setMl((v) => Math.max(0, v + d));
  return (
    <Panel style={styles.water}>
      <T role="label" accessibilityRole="header" style={styles.waterHead}>Water</T>
      <View style={styles.waterRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Remove 250 millilitres of water. Hold to remove 500." onPress={() => step(-250)} style={styles.stepBtn}>
          <T role="value">−</T>
        </Pressable>
        <T role="value" accessibilityLabel="Water intake" style={styles.waterValue}>{`${(ml / 1000).toFixed(1)} of ${WATER_TARGET_L} litres`}</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Add 250 millilitres of water. Hold to add 500." onPress={() => step(250)} style={styles.stepBtn}>
          <Icon name="plus" size={20} />
        </Pressable>
      </View>
      {hint ? (
        <View style={styles.hintRow}>
          <T role="detail" tone="muted" style={styles.hintText}>Hold to add 500 ml.</T>
          <TextAction label="Got it" icon={null} onPress={() => setHint(false)} />
        </View>
      ) : null}
    </Panel>
  );
}

function Offer({ onDismiss, navigation }) {
  return (
    <Panel style={styles.offer} testID="meal-reminder-offer">
      <T role="label" style={styles.offerTitle}>Want a nudge to log?</T>
      <T role="detail" tone="muted">A gentle reminder at your usual meal times can make logging easier. You choose the times, and you can turn it off any time.</T>
      <View style={styles.offerRow}>
        <TextAction label="Not now" icon={null} onPress={onDismiss} />
        <SecondaryButton label="Set up reminders" accessibilityHint="Opens notification settings" onPress={() => { navigation.navigate('NotificationSettings'); onDismiss(); }} style={styles.offerBtn} />
      </View>
    </Panel>
  );
}

export default function Diary({ navigation, route }) {
  const state = route?.params?.state || 'empty';
  const { fontScale } = useWindowDimensions();
  const [extra, setExtra] = useState(0);
  const [offerOpen, setOfferOpen] = useState(true);
  const loading = state === 'loading';
  const added = state === 'added';
  const logged = state === 'full' || state === 'calm' || state === 'flag' || added;
  // Meal-reminder offer (item 23): the rule's own days, withheld under calm mode and an open flag (DiaryScreen.js:849-850).
  const showOffer = offerOpen && state !== 'calm' && state !== 'flag' && state !== 'loading' && mealReminderOfferEligible(daysLoggedWith(logged));
  const showBank = state !== 'flag';
  const day = added ? DAY_AFTER_ADD : logged ? DAY_FULL : DAY_EMPTY;
  const addedMeal = route?.params?.meal || FIRST_MEAL.title;
  const stackButtons = fontScale >= 1.6;

  return (
    <Page header={<ScreenHeader title="Nutrition" />} testID="nutrition-diary">
      <DatePager />
      {loading ? (
        <View style={styles.gap}><SkeletonPage /></View>
      ) : (
        <>
          <View style={styles.gap}>
            <NutritionSummary loggedAnything={logged} ringValue={day.ringValue} ringMax={day.ringMax} hero={day.hero} heroLabel={day.heroLabel} sub={day.sub} emptyNote={day.emptyNote} macros={day.macros} />
          </View>
          <View style={[styles.actions, stackButtons && styles.actionsStack]}>
            <View style={styles.grow}><PrimaryButton label="Log food" icon="plus" onPress={() => navigation.navigate('FoodSearch')} /></View>
            <SecondaryButton label="Scan" icon="scan" accessibilityHint="Opens the camera to scan a barcode." onPress={() => navigation.navigate('ScanBarcode')} style={styles.scan} />
          </View>
          <View style={styles.gap}>
            {EMPTY_MEAL_TITLES.map((title, i) => {
              // A full day holds three meals; after one add only that meal holds a food; an empty day holds none.
              const m = added ? (title === addedMeal ? { ...FIRST_MEAL, items: FIRST_MEAL.rows } : null) : logged ? MEALS.find((x) => x.title === title) : null;
              return m
                ? <MealRow key={title} first={i === 0} title={m.title} detail={m.detail} actionLabel="Add food" items={m.items} onAction={() => navigation.navigate('FoodSearch')} />
                : <EmptyMeal key={title} title={title} />;
            })}
            {Array.from({ length: extra }, (_, i) => <EmptyMeal key={`x${i}`} title={`Meal ${EMPTY_MEAL_TITLES.length + i + 1}`} />)}
            <TextAction label="Add another meal" accessibilityLabel="Add another meal" onPress={() => setExtra((n) => n + 1)} />
          </View>
          <View style={styles.gap}><Water /></View>
          <View style={styles.gap}>
            <Panel>
              <RowLink first inPanel leadingIcon="nutrition" label={TOOLS.builder.label} detail={TOOLS.builder.detail} accessibilityLabel="Open meal builder for this day or week" onPress={() => navigation.navigate('MealPlan')} />
              {showBank ? <RowLink inPanel leadingIcon="trendUp" label={TOOLS.bank.label} detail={TOOLS.bank.detail} accessibilityLabel="Plan a higher-calorie day" /> : null}
            </Panel>
          </View>
          <View style={styles.gap}>
            <RowLink first label="Trends" accessibilityLabel="Open nutrition trends and export" onPress={() => navigation.navigate('FoodInsights')} />
            <RowLink label="Nutrition targets" onPress={() => navigation.navigate('NutritionTargets')} />
          </View>
          {showOffer ? <View style={styles.gap}><Offer navigation={navigation} onDismiss={() => setOfferOpen(false)} /></View> : null}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: 14 },
  pager: { minHeight: pv.hit.min, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pagerNav: { width: pv.hit.min, height: pv.hit.min, alignItems: 'center', justifyContent: 'center' },
  pagerMid: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minHeight: pv.hit.min },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionsStack: { flexDirection: 'column' },
  grow: { flex: 1 },
  scan: { minWidth: 100, flexShrink: 0 },
  emptyMeal: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, minHeight: 54, borderTopWidth: 1, borderTopColor: pv.color.line },
  emptyMealTitle: { flexShrink: 1, paddingVertical: 6 },
  water: { paddingVertical: 12 },
  waterHead: { marginBottom: 4 },
  waterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stepBtn: { width: pv.hit.min, height: pv.hit.min, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button, backgroundColor: pv.color.paper },
  waterValue: { flexShrink: 1, textAlign: 'center' },
  hintRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  hintText: { flexShrink: 1 },
  offer: { paddingVertical: 12 },
  offerTitle: { marginBottom: 3 },
  offerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  offerBtn: { minHeight: pv.hit.min, flexShrink: 1 },
});
