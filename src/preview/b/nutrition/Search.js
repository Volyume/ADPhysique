/**
 * Food search with its amount-and-meal step (LOC-767). route.params:
 *   state  'default' | 'no-results' | 'offline'
 *   tab    'recents' | 'suggested' | 'favourites' | 'frequents' | 'custom'
 *   chosen true: the amount sheet is open over the list (FoodDetailSheet today)
 *   failed true: the sheet shows the app's failed-save toast
 * Strings: SEARCH_TABS (searchTabs.js), EmptyState copy and CTA labels
 * (FoodSearchScreen.js), FoodDetailSheet.js (amount, summary line, meal chips,
 * note, buttons, failed-save toast).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  T, Page, Panel, RowLink, PrimaryButton, SecondaryButton, SheetSurface, Toast, Icon, pv,
} from '../../kit';
import { ModalBar, SearchBox, Chip, FoodItem, Field } from './common';
import { RECENTS, TAB_COPY, SAMPLE_QUERY, CHICKEN, FAILED_SAVE, FIRST_FOOD } from './data';

// FoodSearchScreen.js: the offline empty state (the one drawing of it; the Shell lane's offline frame mounts this screen).
const OFFLINE_LINE = 'You are offline, so live search cannot check the food library. Saved foods still work, or add a custom food.';
const DEFAULT_MEAL = FIRST_FOOD.meal;

const TABS = [
  { key: 'recents', label: 'Recent' }, { key: 'suggested', label: 'Suggested' }, { key: 'favourites', label: 'Favourites' },
  { key: 'frequents', label: 'Often' }, { key: 'custom', label: 'More' },
];
const SLOTS = ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4'];
const r1 = (n) => Math.round(n * 10) / 10;

function Tabs({ active, onSelect }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.map((t) => (
        <Pressable key={t.key} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: active === t.key }} onPress={() => onSelect(t.key)} style={styles.tab}>
          <T role={active === t.key ? 'labelStrong' : 'label'} tone={active === t.key ? 'ink' : 'muted'}>{t.label}</T>
          <View style={[styles.rule, active === t.key && styles.ruleOn]} />
        </Pressable>
      ))}
    </View>
  );
}

function Empty({ text, action, onAction, second, onSecond }) {
  return (
    <View style={styles.empty}>
      <T role="sub" tone="muted">{text}</T>
      {action ? <View style={styles.emptyBtn}><PrimaryButton label={action} onPress={onAction} /></View> : null}
      {second ? <View style={styles.emptyBtn}><SecondaryButton label={second} onPress={onSecond} /></View> : null}
    </View>
  );
}

function AmountSheet({ navigation, failed }) {
  const [g, setG] = useState(CHICKEN.grams);
  const [slot, setSlot] = useState(DEFAULT_MEAL);
  const k = g / 100;
  const line = [`${Math.round(CHICKEN.kcal * k)} kcal`, `${r1(CHICKEN.protein * k)} g protein`, `${r1(CHICKEN.carbs * k)} g carbs`, `${r1(CHICKEN.fat * k)} g fat`].join(' · ');
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={styles.scrim} />
      <SheetSurface title={CHICKEN.name} onClose={() => navigation.goBack()}>
        {failed ? <View style={styles.toast}><Toast message={FAILED_SAVE} /></View> : null}
        <T role="detail" tone="muted" accessibilityLabel="Source: Volyume">{`${CHICKEN.source}. A basic food from Volyume's own list of everyday staples.`}</T>
        <T role="label" style={styles.sheetHead}>Amount</T>
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button" accessibilityLabel="Decrease amount" onPress={() => setG((v) => Math.max(10, v - 10))} style={styles.stepBtn}><T role="value">−</T></Pressable>
          <T role="value" accessibilityLabel="Amount in grams" style={styles.stepValue}>{`${g} g`}</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Increase amount" onPress={() => setG((v) => v + 10)} style={styles.stepBtn}><Icon name="plus" size={20} /></Pressable>
        </View>
        <T role="detail" accessibilityLiveRegion="polite" style={styles.summary}>{line}</T>
        <T role="label" style={styles.sheetHead}>Meal</T>
        <View style={styles.chips}>{SLOTS.map((s) => <Chip key={s} label={s} accessibilityLabel={`Meal: ${s}`} selected={slot === s} onPress={() => setSlot(s)} />)}</View>
        <Field label="Note" placeholder="Anything worth remembering" />
        <View style={styles.sheetBtns}>
          <SecondaryButton label="Cancel" onPress={() => navigation.goBack()} style={styles.cancel} />
          <View style={styles.grow}><PrimaryButton label={`Add to ${slot}`} onPress={() => navigation.navigate('Nutrition', { state: 'added', meal: slot })} /></View>
        </View>
      </SheetSurface>
    </View>
  );
}

export default function FoodSearch({ navigation, route }) {
  const p = route?.params || {};
  const state = p.state || 'default';
  const [tab, setTab] = useState(p.tab || 'recents');
  const [chosen, setChosen] = useState(!!p.chosen);
  const [cleared, setCleared] = useState(false);
  const { fontScale } = useWindowDimensions();
  const live = cleared ? 'default' : state;
  const searching = live === 'no-results' || live === 'offline';

  let body;
  if (live === 'offline') {
    body = <Empty text={OFFLINE_LINE} action="Add custom food" onAction={() => navigation.navigate('AddCustomFood')} second="Clear search" onSecond={() => setCleared(true)} />;
  } else if (live === 'no-results') {
    body = <Empty text={`No matches for "${SAMPLE_QUERY}".`} action="Add custom food" onAction={() => navigation.navigate('AddCustomFood')} second="Clear search" onSecond={() => setCleared(true)} />;
  } else if (tab === 'recents') {
    body = <View>{RECENTS.map((f, i) => <FoodItem key={f.name} first={i === 0} name={f.name} meta={f.meta} macros={f.macros} onPress={() => setChosen(true)} />)}</View>;
  } else if (tab === 'custom') {
    body = (
      <Panel>
        <RowLink first inPanel label="Add custom food" onPress={() => navigation.navigate('AddCustomFood')} />
        <RowLink inPanel label="Scan barcode" onPress={() => navigation.navigate('ScanBarcode')} />
        <RowLink inPanel label="Recipes" onPress={() => navigation.navigate('MyRecipes')} />
        <RowLink inPanel label="Saved meals" onPress={() => navigation.navigate('MyMeals')} />
      </Panel>
    );
  } else {
    body = <Empty text={TAB_COPY[tab]} />;
  }

  return (
    <View style={[styles.fill, p.chosen && { minHeight: 900 * Math.max(1, fontScale) }]}>
      <Page header={<ModalBar title={`Add to ${DEFAULT_MEAL}`} navigation={navigation} />} testID="nutrition-search">
        <Tabs active={tab} onSelect={(k) => { setTab(k); }} />
        <View style={styles.gap}><SearchBox value={searching ? SAMPLE_QUERY : ''} placeholder="Search foods or brands" /></View>
        <View style={styles.gap}>{body}</View>
      </Page>
      {chosen ? <AmountSheet navigation={navigation} failed={!!p.failed} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gap: { marginTop: 14 },
  grow: { flex: 1 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', borderBottomWidth: 1, borderBottomColor: pv.color.line },
  tab: { minHeight: pv.hit.min, justifyContent: 'center', paddingHorizontal: 5, paddingTop: 6 },
  rule: { height: 2, marginTop: 6, backgroundColor: 'transparent' },
  ruleOn: { backgroundColor: pv.color.ink },
  empty: { paddingTop: 6 },
  emptyBtn: { marginTop: 14 },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: pv.color.scrim },
  toast: { marginBottom: 10 },
  sheetHead: { marginTop: 14, marginBottom: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stepBtn: { width: pv.hit.min, height: pv.hit.min, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.button },
  stepValue: { flex: 1, textAlign: 'center' },
  summary: { marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheetBtns: { flexDirection: 'row', gap: 8, marginTop: 16 },
  cancel: { minWidth: 96 },
});
