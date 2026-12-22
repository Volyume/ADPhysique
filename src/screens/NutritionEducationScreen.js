/**
 * NutritionEducationScreen
 *
 * 5-minute friendly explainer for someone who's never thought about
 * calories or macros, what they are, why each matters, how to
 * actually put a diet together, and what level of accuracy is enough.
 *
 * Linked from NutritionTargetsScreen so it's the
 * first thing a new Pro user reads before fiddling with numbers.
 *
 * LOC-865 piece 8 (the approved "Nutrition basics" frame, `Info.js` at tag
 * loc742-samples): flat sections, no card and no icon disc around each, a
 * section heading, the paragraphs in the body role, the macro and phase lists
 * as hairline rows, and the tip letters in an ink disc. The copy is the
 * screen's own, with F-292 fixed: no full stop as a number separator
 * ("1. Calories. Your energy budget" is "Calories: your energy budget", and the
 * sections are numbered by their order) and no ">" inside a sentence.
 */
import { useState } from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Type from '../components/Type';
import SectionLabel from '../components/SectionLabel';
import { NavRow } from '../components/NavRow';
import Card from '../components/Card';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';

const pv = redesignTokens;

const SECTIONS = [
  { h: 'Calories: your energy budget', p: [
    'Your body burns energy every day just existing, plus more on top for training and movement. That total is your maintenance.',
    "Eat below maintenance over time and you lose weight. Eat above and you gain. The body composition change follows the weekly average, not any single day. One big meal won't undo a week of progress.",
    'The trend over weeks matters more than perfection on any single day.',
    'Cardio and steps are part of that maintenance number already, whether or not you track them elsewhere.',
    'Other apps add exercise calories back on top. Volyume never does. Your weight trend already counts everything you burn, so nothing is counted twice.'] },
  { h: 'The three macros', p: ['All food is made of three macronutrients. Each does a different job.'], rows: [
    ['Protein', '4 kcal/g', 'Builds and protects muscle. The non-negotiable. Get this right and the rest is much more forgiving.'],
    ['Fat', '9 kcal/g', "Hormones, vitamins, joint health. Keep above a minimum. Don't go ultra-low."],
    ['Carbs', '4 kcal/g', 'Training fuel. Higher carbs mean better performance in the gym, especially in a bulk.']] },
  { h: 'How to set your numbers', p: ['Volyume calculates a starting point for you from your goal, age, weight and activity. The rough idea:'], rows: [
    ['Cut', 'lose 0.5 to 0.8% bodyweight per week', 'calories down, protein up to protect muscle'],
    ['Maintain', 'weight steady', 'calories at maintenance, protein moderate'],
    ['Lean gain', 'gain 0.25 to 0.5% per week', 'small surplus, slow tissue gain, minimal fat'],
    ['Bulk', 'gain 0.5 to 1% per week', 'larger surplus, faster growth, some fat comes with it']],
  after: ["You don't have to do the maths. Log your morning weight and weekly check-in. Your coach watches the trend and nudges these numbers up or down for you when there's a clear enough change to act on."] },
  { h: 'How to actually track', p: ["You don't need to weigh every gram. Pick what fits your life:"], tips: [
    ['A', 'Log it in the app.', 'Open your food diary, scan a barcode, snap a label, or pick a saved meal. The first week is the slowest; after that most meals are repeats.'],
    ['B', 'Weigh the protein source dry/raw,', 'eyeball the rest. A palm of chicken is roughly 25 to 30 g protein. A cupped hand of rice is about 40 g carbs. A thumb of oil or butter is about 10 g fat.'],
    ['C', 'Or repeat meals.', "The simplest plan is 3 to 5 meals you already know the totals for, eaten in the same proportions every day. No tracking needed once you've measured them once."]] },
  { h: 'Adherence beats perfection', p: [
    "Hitting your protein every day matters more than hitting your calories to the gram. If you can stay within 100 kcal either side of your target on most days, you're doing it right.",
    "Miss a day? Don't double up the next day. Pick up where you left off. The weekly average is what counts."] },
  { h: 'Your coach does the adjustments', p: [
    "You don't need to second-guess the numbers each week. At each weekly check-in, your coach looks at your morning weight trend, compares it to the target rate for your phase, and shifts your calories up or down when there's a clear enough change to act on. It ignores one-off swings from a single week (water, salt, sleep, time of month).",
    "Two safety nets are built in: a 5% cap on any single change so it never swings too hard, and a 2-week cooldown after each change so the trend has time to react before the next one. The result you'll see is small, infrequent nudges, not weekly churn.",
    'Your job: log your morning weight most days and fill in the weekly check-in. Your coach does the rest.',
    "Volyume's starting numbers are estimates. The 2 to 4 week trend is what counts. That's exactly what your coach watches for you."] },
];

// Usability round one (R1-6): the first note shows about three lines of whole sentences (X10-004); the rest of the section,
// every word of it, is behind the panel's last row, a chevron NavRow (the pattern Recovery's "Show all muscles" and the
// FAQ use), 48 dp tall, whose spoken state is expanded or collapsed. It replaces the bare "Show more" text link.
const PREVIEW_LINES = 3;
const CHARS_PER_LINE = 34;

// Usability round two (X10-004): the closed teaser is whole sentences, never a cut ending in an ellipsis. It holds the
// leading sentences that fit `limit` characters, and always at least the first one, whole. Display only: the full
// paragraph stays the spoken label and is what the disclosure row opens.
export function leadingSentences(text, limit) {
  const s = String(text || '').trim();
  const parts = s.match(/[\s\S]+?[.!?](?=\s|$)|[\s\S]+$/g) || [s];
  let out = (parts[0] || '').trim();
  for (let i = 1; i < parts.length; i += 1) {
    const next = `${out} ${parts[i].trim()}`;
    if (limit < next.length) break;
    out = next;
  }
  return out;
}
function Section({ s, borderColor, tipFill }) {
  const [open, setOpen] = useState(false);
  const { fontScale } = useWindowDimensions();
  const first = s.p[0];
  const limit = Math.floor(PREVIEW_LINES * CHARS_PER_LINE / Math.max(1, Number(fontScale) || 1));
  return (
    <View>
      <Type role="body" paragraph style={styles.para} accessibilityLabel={first}>
        {open ? first : leadingSentences(first, limit)}
      </Type>
      {open ? (
        <View>
          {s.p.slice(1).map((x) => <Type key={x} role="body" paragraph style={styles.para}>{x}</Type>)}
          {(s.rows || []).map(([name, tag, body]) => (
            <View key={name} style={[styles.row, { borderTopColor: borderColor }]}>
              <View style={styles.rowHead}>
                <Type role="labelStrong">{name}</Type>
                <Type role="detail" tone="muted" style={styles.rowTag}>{tag}</Type>
              </View>
              <Type role="body" paragraph>{body}</Type>
            </View>
          ))}
          {(s.tips || []).map(([letter, lead, rest]) => (
            <View key={letter} style={styles.tip}>
              <View style={[styles.tipMark, { backgroundColor: tipFill }]} accessibilityElementsHidden importantForAccessibility="no">
                <Type role="detailSmall" tone="onInk">{letter}</Type>
              </View>
              <Type role="body" paragraph style={styles.tipBody}><Type role="labelStrong">{lead}</Type>{` ${rest}`}</Type>
            </View>
          ))}
          {(s.after || []).map((x) => <Type key={x} role="body" paragraph style={styles.para}>{x}</Type>)}
        </View>
      ) : null}
      <View style={styles.disclose}>
        <NavRow
          inPanel
          label={open ? 'Show less' : 'Show more'}
          onPress={() => setOpen((o) => !o)}
          expanded={open}
          accessibilityLabel={open ? `Show less of ${s.h}` : `Show more of ${s.h}`}
        />
      </View>
    </View>
  );
}

export default function NutritionEducationScreen() {
  const t = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Nutrition basics" /></PageHeader>

      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]} showsVerticalScrollIndicator={false}>
        <Type role="sub" tone="muted">
          If you've never tracked calories or macros, this is the 5-minute
          version of why they matter and how to use them without it taking
          over your life.
        </Type>

        {SECTIONS.map((s, i) => (
          <View key={s.h} style={styles.sect}>
            {/* Owner order 19 Dec 2026: the section label above a filled panel, as the Settings screens do. */}
            <SectionLabel variant="title" heading accessibilityLabel={`${i + 1} of ${SECTIONS.length}. ${s.h}`} style={styles.label}>{s.h}</SectionLabel>
            <Card style={styles.panel}>
            <Section s={s} borderColor={t.colors.borderSubtle} tipFill={t.colors.primaryFill} />
            </Card>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingTop: pv.space.sm, paddingBottom: pv.space.xl * 2 },
  sect: { marginTop: pv.space.xl },
  label: { marginBottom: pv.space.sm },
  panel: { gap: 0 },
  para: { marginTop: pv.space.sm },
  row: { marginTop: pv.space.md, paddingTop: pv.space.md, borderTopWidth: StyleSheet.hairlineWidth },
  rowHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: pv.space.sm },
  rowTag: { flexShrink: 1 },
  tip: { flexDirection: 'row', alignItems: 'flex-start', columnGap: pv.space.md, marginTop: pv.space.md },
  tipMark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tipBody: { flex: 1, minWidth: 0 },
  disclose: { marginTop: pv.space.sm },
});
