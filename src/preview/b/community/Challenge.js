/**
 * The gym challenge (F9, G): the join screen and the entrant's score and
 * board. Figures are the paper-render harness's own challenge mock
 * (scripts/paper-render/paper-render.test.js: 64 of 100, the eight board
 * names) exactly as the current renders print them. State `calm` is the
 * device's own wellbeing gate (calm mode or an open ED flag): joinScoring and
 * partRows (lib/challenges) leave out the food and weigh-in rows, the join note
 * speaks only of the weekly check-in, and the score screen shows no board and
 * no counts. Consent text, the age confirmation and the free-for-life line are
 * the app's own words, unchanged.
 */
import { StyleSheet, View } from 'react-native';
import { T, Panel, PrimaryButton, TextAction, RowLink, pv } from '../../kit';
import { Screen, Section, Field, ChipChoice, ToggleRow, PersonRow, Copy, Gap, Block } from './common';
import { CHALLENGE as C, ME } from './data';

function ScoreRows({ rows }) {
  return (
    <View>
      {rows.map(([label, pts], i) => (
        <View key={label} style={[styles.scoreRow, i > 0 && styles.rule]} accessible accessibilityLabel={`${label}, ${pts} points`}>
          <T role="label" style={styles.scoreLabel}>{label}</T>
          <T role="value">{String(pts)}</T>
        </View>
      ))}
    </View>
  );
}

export function ChallengeJoin({ navigation, route }) {
  const calm = route?.params?.state === 'calm';
  const coaching = calm ? [C.coaching[0]] : C.coaching;
  return (
    <Screen title={C.title} navigation={navigation}>
      <Copy tone="muted" role="label">{C.where}</Copy>
      <Section title={C.scoreHeader}>
        <Block>
          <ScoreRows rows={[...C.core, ...coaching]} />
        </Block>
        <Copy style={styles.after}>{calm ? C.noteCalm : C.note}</Copy>
        <TextAction label={C.terms} icon={null} onPress={() => {}} />
      </Section>
      <Section title={C.appearHeader}>
        <ChipChoice options={C.modes} initial="My name" />
        <Field value={C.nameValue} />
      </Section>
      <Gap n={12} />
      <Panel>
        <ToggleRow first inPanel title={C.adult} value />
      </Panel>
      <Copy style={styles.after}>{C.consent}</Copy>
      <Copy style={styles.after}>{C.freeForLife}</Copy>
      <Gap n={18} />
      <PrimaryButton label={C.join} onPress={() => navigation.navigate('Challenge')} />
      <Gap n={6} />
      <TextAction label={C.notNow} icon={null} onPress={() => navigation.navigate('Community')} />
      <Gap n={8} />
    </Screen>
  );
}

export function Challenge({ navigation, route }) {
  const calm = route?.params?.state === 'calm';
  const coaching = calm ? [C.coachingRows[0]] : C.coachingRows;
  return (
    <Screen title={C.screenTitle} navigation={navigation}>
      <T role="labelStrong">{C.title}</T>
      <Copy tone="muted" role="label">{C.where}</Copy>
      <Copy>{C.daysLeft}</Copy>
      <View style={styles.total}>
        <T role="stat">{C.total}</T>
        <T role="label" tone="muted">{C.outOf}</T>
      </View>
      {C.draw.map((l) => <T key={l} role="body" style={styles.drawLine}>{l}</T>)}
      <Copy style={styles.after}>{C.thresholds}</Copy>
      <Section title={C.pointsHeader}>
        {C.pointRows.map(([label, detail, pts], i) => <RowLink key={label} first={i === 0} label={label} detail={detail} trailing={<T role="value">{pts}</T>} accessibilityLabel={`${label}. ${detail}. ${pts} points`} />)}
      </Section>
      <Section title={C.coachingHeader}>
        {coaching.map(([label, detail, pts], i) => <RowLink key={label} first={i === 0} label={label} detail={detail} trailing={<T role="value">{pts}</T>} accessibilityLabel={`${label}. ${detail}. ${pts} points`} />)}
      </Section>
      {calm ? null : (
        <Section title={C.boardHeader}>
          {C.board.map(([handle, score], i) => (
            <PersonRow key={handle} first={i === 0} name={handle} you={handle === ME.handle} rank={i + 1} trailing={<T role="value">{String(score)}</T>} onPress={() => navigation.navigate('CommunityProfile')} accessibilityLabel={`${i + 1}, ${handle}, ${score}`} />
          ))}
          <Copy style={styles.after}>{C.counts}</Copy>
        </Section>
      )}
      <Gap n={14} />
      <RowLink first label={C.termsRow} onPress={() => {}} />
      <RowLink label={C.leave} onPress={() => navigation.navigate('Community')} />
      <Gap n={8} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  after: { marginTop: 10 },
  scoreRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  scoreLabel: { flex: 1, minWidth: 0 },
  rule: { borderTopWidth: 1, borderTopColor: pv.color.lineInPanel },
  total: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 },
  drawLine: { marginTop: 4 },
});
