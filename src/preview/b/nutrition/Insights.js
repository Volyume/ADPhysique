/**
 * Food insights (Trends) and Nutrition targets (LOC-767). Figures and strings
 * are the persona render's (FoodInsightsScreen, NutritionTargetsScreen).
 *
 * route.params.state 'calm' draws today's quiet reading:
 *  - FoodInsightsScreen.js:125 `quiet = safety.suppressed` (calm, open ED flag, failed read): the
 *    "vs the period before" line, the protein hit count and the whole Macro balance block go,
 *    every total and average stays, nothing is said in their place (screen header comment).
 *  - NutritionTargetsScreen.js:1277 `chooseActive`: the energy slider and its two ends are hidden
 *    when suppressed (calm or open flag). The target, range, macros and text stay.
 * The floor lines ("Held at your safe minimum", the floor banner) draw only when the engine raised a
 * target; the persona's is not raised, so no frame shows them (see the report).
 */
import { StyleSheet, View } from 'react-native';
import { T, Page, Panel, RowLink, SectionHead, SecondaryButton, TextAction, MacroBar, pv } from '../../kit';
import { BackHeader, Chip } from './common';

const WEEK = [['Fri', 0], ['Sat', 0], ['Sun', 0], ['Mon', 0], ['Tue', 0], ['Wed', 0], ['Thu', 1625]];
const MACRO_ROWS = ['Calories', 'Protein', 'Carbs', 'Fat', 'Fibre'];
const AVERAGES = [['Protein', '127 g/day'], ['Carbs', '186 g/day'], ['Fat', '43 g/day'], ['Fibre', '0 g/day']];

function Card({ title, children }) {
  return (
    <View style={styles.sect}>
      <SectionHead title={title} />
      <Panel style={styles.card}>{children}</Panel>
    </View>
  );
}

export function FoodInsights({ navigation, route }) {
  const quiet = route?.params?.state === 'calm';
  return (
    <Page header={<BackHeader title="Trends" navigation={navigation} />} testID="nutrition-insights">
      <View style={styles.chips} accessibilityLabel="Nutrition window">
        <Chip label="7 days" selected /><Chip label="14 days" /><Chip label="30 days" /><Chip label="90 days" />
      </View>
      <Card title="What the week shows">
        <T role="label">You have logged 1 of the last 7 days.</T>
        <T role="detail" tone="muted" style={styles.tight}>That is not enough yet for the figures below to mean much. They will fill in as you log.</T>
      </Card>
      <Card title="This week">
        <T role="stat">1,625 kcal/day</T>
        <T role="detail" tone="muted" style={styles.tight}>Average over 1 day logged this week.</T>
        {quiet ? null : <T role="detail" tone="muted" style={styles.tight}>No logged days before that to compare.</T>}
      </Card>
      <Card title="Calorie trend"><T role="sub" tone="muted">Log at least two days to see your calorie trend.</T></Card>
      <Card title="Calories">
        {WEEK.map(([d, k]) => (
          <View key={d} style={styles.bar} accessible accessibilityLabel={`${d}, ${k} kcal`}>
            <T role="detail" tone="muted" style={styles.barDay}>{d}</T>
            <View style={styles.track}><View style={[styles.fill, { width: `${Math.round((k / 2650) * 100)}%` }]} /></View>
            <T role="detail" style={styles.barVal}>{String(k)}</T>
          </View>
        ))}
        <T role="detail" tone="muted" style={styles.tight}>Target: 2650 kcal.</T>
      </Card>
      <Card title="Protein">
        {quiet ? null : <T role="label">You hit your protein on 0 of 1 day you logged.</T>}
        <T role="detail" tone="muted" style={styles.tight}>Faint line is your 170 g target.</T>
      </Card>
      {quiet ? null : (
        <Card title="Macro balance">
          {MACRO_ROWS.map((r) => (
            <View key={r} style={styles.adh}><T role="body">{r}</T><T role="detail" tone="muted">0/1</T></View>
          ))}
          <T role="detail" tone="muted" style={styles.tight}>Out of 1 day logged. The bars fill in once there are a few days to read a pattern from.</T>
          <T role="detail" tone="muted" style={styles.tight}>Fibre counts on days you reached 30 g or more. More is fine.</T>
        </Card>
      )}
      <Card title="Averages">
        {AVERAGES.map(([l, v]) => <View key={l} style={styles.adh}><T role="body">{l}</T><T role="value">{v}</T></View>)}
        <T role="detail" tone="muted" style={styles.tight}>Average over 1 day logged.</T>
      </Card>
      <Card title="Vitamins and minerals"><T role="sub" tone="muted">Not enough foods with known values yet to show an average.</T></Card>
      <View style={styles.btn}><SecondaryButton label="Export 7 days as CSV" /></View>
      <View style={styles.btn}><SecondaryButton label="Export as PDF report" /></View>
    </Page>
  );
}

export function NutritionTargets({ navigation, route }) {
  const quiet = route?.params?.state === 'calm';
  return (
    <Page header={<BackHeader title="Nutrition targets" navigation={navigation} />} testID="nutrition-targets">
      <T role="sub" tone="muted">Calculate your personalised daily calorie and protein targets.</T>
      <View style={styles.gap}>
        <RowLink first label="How these numbers are worked out" />
        <RowLink label="New to calories and macros?" detail="5-minute guide to what these numbers mean and how to actually use them." onPress={() => navigation.navigate('NutritionEducation')} />
      </View>
      <View style={styles.gap}>
        <Panel>
          <View style={styles.pad}>
            <T role="label">Male · 31 · 5 ft 11 in · 82.4 kg · lean gain</T>
            <View style={styles.adjust}><TextAction label="Adjust" icon="settings" /></View>
          </View>
        </Panel>
      </View>
      <View style={styles.gap}>
        <Panel>
          <View style={styles.hero}>
            <T role="eyebrow" tone="muted">Daily energy target</T>
            <T role="stat" style={styles.heroKcal}>2,650 kcal</T>
            <T role="detail" tone="muted">Estimated range: 2,385 to 2,915 kcal</T>
            {quiet ? null : (
              <View style={styles.slider} accessible accessibilityRole="adjustable" accessibilityLabel="Daily energy target">
                <View style={styles.track}><View style={[styles.fill, { width: '50%' }]} /></View>
                <View style={styles.ends}><T role="detail" tone="muted">2,400</T><T role="detail" tone="muted">2,900</T></View>
              </View>
            )}
            <T role="detail" tone="muted" style={styles.tight}>Worked out from your profile and the research, then adjusted as your weigh-ins and food logging build up.</T>
          </View>
        </Panel>
      </View>
      <View style={styles.gap}>
        <Panel>
          <MacroBar label="Protein" figures="170g · 2.06 g/kg · ~26% of kcal" value={26} max={100} />
          <MacroBar label="Carbs" figures="313g · ~47% of kcal" value={47} max={100} />
          <MacroBar label="Fat" figures="80g · ~27% of kcal" value={27} max={100} />
          <View style={styles.pad} />
        </Panel>
      </View>
      <Card title="Per meal">
        <T role="stat">43g</T>
        <T role="detail" tone="muted">protein per meal</T>
        <T role="label" style={styles.gapSm}>Diary meals per day</T>
        <T role="detail" tone="muted" style={styles.tight}>Sets how many meal slots your diary shows and how suggestions split what is left today. Also splits the protein target above.</T>
        <View style={styles.chips}>{[3, 4, 5, 6, 7, 8].map((n) => <Chip key={n} label={String(n)} accessibilityLabel={`${n} meals per day`} selected={n === 4} />)}</View>
        <T role="detail" tone="muted" style={styles.tight}>meals per day</T>
        <T role="detail" tone="muted" style={styles.tight}>Recommended: 4 meals per day for this protein target</T>
      </Card>
      <Card title="Why these targets">
        <T role="label">lean gain</T>
        <T role="detail" tone="muted" style={styles.tight}>A modest calorie surplus to gain muscle slowly while keeping fat gain low.</T>
        <RowLink inPanel label="Open the full calculation" />
        <T role="detail" tone="muted" style={styles.tight}>High confidence. Body fat measured by a precise method.</T>
      </Card>
      <View style={styles.gap}><RowLink first label="How was this calculated?" /></View>
      <View style={styles.btn}><SecondaryButton label="Recalculate" /></View>
    </Page>
  );
}

const styles = StyleSheet.create({
  sect: { marginTop: 14 },
  card: { paddingVertical: 12 },
  tight: { marginTop: 4 },
  gap: { marginTop: 14 },
  gapSm: { marginTop: 10 },
  btn: { marginTop: 12 },
  pad: { paddingVertical: 10 },
  adjust: { alignItems: 'flex-start', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  barDay: { width: 34 },
  barVal: { width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 5, backgroundColor: pv.color.track, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: pv.color.amber },
  adh: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 34 },
  hero: { paddingVertical: 14 },
  heroKcal: { marginVertical: 4 },
  slider: { marginTop: 14 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});
