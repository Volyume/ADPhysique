/**
 * Nutrition tab root, the Diary (LOC-767). One component for every state; the
 * state comes from route.params.state: 'empty' | 'full' | 'calm' | 'flag' |
 * 'loading'. Gates are today's (DiaryScreen.js): the meal-reminder offer is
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
import { DAY_EMPTY, DAY_FULL, MEALS, EMPTY_MEAL_TITLES, TOOLS, WATER_TARGET_L } from './data';
import { DATE_DAY } from '../../sampleWorld';

function DatePager() {
  return (
    <View style={styles.pager} accessible accessibilityLabel={`Today, ${DATE_DAY}`}>
      <LeftChevron size={19} color={pv.color.muted} />
      <View style={styles.pagerMid}>
        <T role="label">Today</T>
        <T role="detail" tone="muted">{DATE_DAY}</T>
      </View>
      <Icon name="chevron" size={19} color={pv.color.muted} />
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
  const logged = state === 'full' || state === 'calm' || state === 'flag';
  const showOffer = offerOpen && state !== 'calm' && state !== 'flag';
  const showBank = state !== 'flag';
  const day = logged ? DAY_FULL : DAY_EMPTY;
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
            {logged ? MEALS.map((m, i) => <MealRow key={m.title} first={i === 0} title={m.title} detail={m.detail} actionLabel="Add food" items={m.items} onAction={() => navigation.navigate('FoodSearch')} />) : null}
            {(logged ? EMPTY_MEAL_TITLES.slice(3) : EMPTY_MEAL_TITLES).map((t) => <EmptyMeal key={t} title={t} />)}
            {Array.from({ length: extra }, (_, i) => <EmptyMeal key={`x${i}`} title={`Meal ${EMPTY_MEAL_TITLES.length + i + 1}`} />)}
            <TextAction label="Add another meal" accessibilityLabel="Add another meal" onPress={() => setExtra((n) => n + 1)} />
          </View>
          <View style={styles.gap}><Water /></View>
          <View style={styles.gap}>
            <Panel>
              <RowLink first inPanel leadingIcon="nutrition" label={TOOLS.builder.label} detail={TOOLS.builder.detail} accessibilityLabel="Open meal builder for this day or week" onPress={() => navigation.navigate('MealPlan')} />
              {showBank ? <RowLink inPanel leadingIcon="progress" label={TOOLS.bank.label} detail={TOOLS.bank.detail} accessibilityLabel="Plan a higher-calorie day" /> : null}
            </Panel>
          </View>
          {showOffer ? <View style={styles.gap}><Offer navigation={navigation} onDismiss={() => setOfferOpen(false)} /></View> : null}
          <View style={styles.gap}>
            <RowLink first label="Trends" accessibilityLabel="Open nutrition trends and export" onPress={() => navigation.navigate('FoodInsights')} />
            <RowLink label="Nutrition targets" onPress={() => navigation.navigate('NutritionTargets')} />
          </View>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: 14 },
  pager: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button, paddingHorizontal: 12 },
  pagerMid: { alignItems: 'center' },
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
