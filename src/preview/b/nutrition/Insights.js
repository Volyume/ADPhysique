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
import { T, Page, Panel, RowLink, SectionHead, SecondaryButton, TextAction, MacroBar, BarRows, formatCount, formatGrams, joinSep, pv } from '../../kit';
import { BackHeader, Chip } from './common';
import { LineChart } from '../../screens2a/ProgressScreens';
import * as W from '../../sampleWorld';

// Everything on this screen is read from the persona's one food log (sampleWorld `FOOD_LOG`): the seven days ending today.
const FOOD = W.TRAILING_FOOD;
const DAYS_LOGGED = W.foodDaysIn(W.TRAILING_WEEK);
const PRIOR_FOOD = W.foodSummary({ from: W.TRAILING_WEEK.from - 7, to: W.TRAILING_WEEK.from - 1 });
const dayWord = (n) => (n === 1 ? 'day' : 'days');
const WEEK_BARS = W.KCAL_WEEK.map((d) => ({ key: String(d.at), label: d.day, value: d.kcal, valueText: formatCount(d.kcal), accessibilityLabel: `${d.day}, ${formatCount(d.kcal)} kcal` }));
// The live charts start at zero and leave room above the target (FoodInsightsScreen.js:108-114 `axisTop`), with three sections.
const axisTop = (v) => Math.ceil(v * 1.15);
const sectionTicks = (top) => [0, Math.round(top / 3), Math.round((top * 2) / 3), top];
const MACRO_ROWS = [['Calories', FOOD.kcalDays], ['Protein', FOOD.proteinDays], ['Carbs', FOOD.carbDays], ['Fat', FOOD.fatDays], ['Fibre', 0]];
const AVERAGES = [['Protein', `${FOOD.avgP} g/day`], ['Carbs', `${FOOD.avgC} g/day`], ['Fat', `${FOOD.avgF} g/day`], ['Fibre', '0 g/day']];
const dateAt = (at) => W.shortAt(at);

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
        <T role="label">{`You have logged ${FOOD.days} of the last 7 days.`}</T>
        <T role="detail" tone="muted" style={styles.tight}>That is not enough yet for the figures below to mean much. They will fill in as you log.</T>
      </Card>
      <Card title="This week">
        <T role="stat">{`${formatCount(FOOD.avgKcal)} kcal/day`}</T>
        <T role="detail" tone="muted" style={styles.tight}>{`Average over ${FOOD.days} ${dayWord(FOOD.days)} logged this week.`}</T>
        {quiet ? null : <T role="detail" tone="muted" style={styles.tight}>{PRIOR_FOOD.days === 0 ? 'No logged days before that to compare.' : `${formatCount(Math.abs(FOOD.avgKcal - PRIOR_FOOD.avgKcal))} kcal/day ${FOOD.avgKcal >= PRIOR_FOOD.avgKcal ? 'more' : 'less'} than the week before.`}</T>}
      </Card>
      <Card title="Calorie trend">
        {DAYS_LOGGED.length >= 2 ? (
          <>
            <LineChart
              points={DAYS_LOGGED.map((d) => d.kcal)}
              unit=""
              domain={{ min: 0, max: axisTop(W.TARGETS.kcal) }}
              ticks={sectionTicks(axisTop(W.TARGETS.kcal))}
              formatTick={formatCount}
              target={W.TARGETS.kcal}
              xLabels={[dateAt(DAYS_LOGGED[0].at), dateAt(DAYS_LOGGED[DAYS_LOGGED.length - 1].at)]}
              summaryLabel="Daily calories trend"
            />
            <T role="detail" tone="muted" style={styles.tight}>{`Each point is a logged day. Faint line is your ${formatCount(W.TARGETS.kcal)} kcal target.`}</T>
          </>
        ) : <T role="sub" tone="muted">Log at least two days to see your calorie trend.</T>}
      </Card>
      <Card title="Calories">
        <BarRows rows={WEEK_BARS} max={W.TARGETS.kcal} />
        <T role="detail" tone="muted" style={styles.tight}>{`Target: ${formatCount(W.TARGETS.kcal)} kcal.`}</T>
      </Card>
      <Card title="Protein">
        {quiet ? null : <T role="label">{`You hit your protein on ${FOOD.proteinDays} of ${FOOD.days} ${dayWord(FOOD.days)} you logged.`}</T>}
        {DAYS_LOGGED.length >= 2 ? (
          <LineChart
            points={DAYS_LOGGED.map((d) => d.p)}
            unit=""
            domain={{ min: 0, max: axisTop(W.TARGETS.p) }}
            ticks={sectionTicks(axisTop(W.TARGETS.p))}
            target={W.TARGETS.p}
            xLabels={[dateAt(DAYS_LOGGED[0].at), dateAt(DAYS_LOGGED[DAYS_LOGGED.length - 1].at)]}
            summaryLabel="Daily protein trend in grams"
          />
        ) : null}
        <T role="detail" tone="muted" style={styles.tight}>{`Faint line is your ${W.TARGETS.p} g target.`}</T>
      </Card>
      {quiet ? null : (
        <Card title="Macro balance">
          {MACRO_ROWS.map(([r, hit]) => (
            <View key={r} style={styles.adh}><T role="body">{r}</T><T role="detail" tone="muted">{`${hit}/${FOOD.days}`}</T></View>
          ))}
          <T role="detail" tone="muted" style={styles.tight}>{`Out of ${FOOD.days} ${dayWord(FOOD.days)} logged. The bars fill in once there are a few days to read a pattern from.`}</T>
          <T role="detail" tone="muted" style={styles.tight}>Fibre counts on days you reached 30 g or more. More is fine.</T>
        </Card>
      )}
      <Card title="Averages">
        {AVERAGES.map(([l, v]) => <View key={l} style={styles.adh}><T role="body">{l}</T><T role="value">{v}</T></View>)}
        <T role="detail" tone="muted" style={styles.tight}>{`Average over ${FOOD.days} ${dayWord(FOOD.days)} logged.`}</T>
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
            <T role="label">{joinSep(W.PERSON.sex, W.AGE, W.PERSON.heightText, W.load(W.LAST_WEIGH_IN.kg), 'lean gain')}</T>
            <View style={styles.adjust}><TextAction label="Adjust" icon="settings" /></View>
          </View>
        </Panel>
      </View>
      <View style={styles.gap}>
        <Panel>
          <View style={styles.hero}>
            <T role="eyebrow" tone="muted">Daily energy target</T>
            <T role="stat" style={styles.heroKcal}>{`${formatCount(W.TARGETS.kcal)} kcal`}</T>
            <T role="detail" tone="muted">{`Estimated range: ${formatCount(W.KCAL_RANGE.low)} to ${formatCount(W.KCAL_RANGE.high)} kcal`}</T>
            {quiet ? null : (
              <View style={styles.slider} accessible accessibilityRole="adjustable" accessibilityLabel="Daily energy target">
                <View style={styles.track}><View style={[styles.fill, { width: `${Math.round(((W.TARGETS.kcal - W.KCAL_SLIDER.low) / (W.KCAL_SLIDER.high - W.KCAL_SLIDER.low)) * 100)}%` }]} /></View>
                <View style={styles.ends}><T role="detail" tone="muted">{formatCount(W.KCAL_SLIDER.low)}</T><T role="detail" tone="muted">{formatCount(W.KCAL_SLIDER.high)}</T></View>
              </View>
            )}
            <T role="detail" tone="muted" style={styles.tight}>Worked out from your profile and the research, then adjusted as your weigh-ins and food logging build up.</T>
          </View>
        </Panel>
      </View>
      <View style={styles.gap}>
        <Panel>
          <MacroBar label="Protein" figures={joinSep(formatGrams(W.TARGETS.p), `${W.PROTEIN_PER_KG} g/kg`, `~${W.MACRO_SHARE.p}% of kcal`)} value={W.MACRO_SHARE.p} max={100} />
          <MacroBar label="Carbs" figures={joinSep(formatGrams(W.TARGETS.c), `~${W.MACRO_SHARE.c}% of kcal`)} value={W.MACRO_SHARE.c} max={100} />
          <MacroBar label="Fat" figures={joinSep(formatGrams(W.TARGETS.f), `~${W.MACRO_SHARE.f}% of kcal`)} value={W.MACRO_SHARE.f} max={100} />
          <View style={styles.pad} />
        </Panel>
      </View>
      <Card title="Per meal">
        <T role="stat">{formatGrams(W.PROTEIN_PER_MEAL)}</T>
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
  track: { flex: 1, height: 5, backgroundColor: pv.color.track, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: pv.color.amber },
  adh: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 34 },
  hero: { paddingVertical: 14 },
  heroKcal: { marginVertical: 4 },
  slider: { marginTop: 14 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});
