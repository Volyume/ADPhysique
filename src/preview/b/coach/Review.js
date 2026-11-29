/**
 * Coach review screens in the kit: the weekly volume review (CoachReviewScreen),
 * the weekly story (WeeklyStoryScreen) and the coaching history
 * (CoachHeldHistoryScreen). Figures and sentences are the persona's current
 * renders (./data.js). Design note: the review ends with a row to this week's
 * decision, using the line the Coach home card already carries.
 */
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { T, Page, Panel, SectionHead, RowLink, Icon, pv, titleCardWidth } from '../../kit';
import { BackHeader } from './common';
import { REVIEW as R, STORY as S, HELD as H, THIS_WEEK_DECISION_TITLE } from './data';

/**
 * One figure cell's own minimum width: the widest word of ITS OWN label and ITS OWN figure at the size they are drawn
 * (LOC-768 item 62, then item 64). Cells are unequal content, so each takes the room it needs and no more, and keeps
 * flexGrow: a row that fits fills evenly, and a cell that cannot fit moves whole to the next row, never clipped.
 */
export const statCellWidth = ([value, label], fontScale) => Math.max(
  titleCardWidth([label], 'detail', fontScale, 0),
  titleCardWidth([value], 'big', fontScale, 0),
);

export function CoachReview({ navigation }) {
  const { fontScale } = useWindowDimensions();
  return (
    <Page header={<BackHeader title={R.title} navigation={navigation} />}>
      <T role="sub" tone="muted">{R.date}</T>

      <Panel style={styles.card}>
        <T role="eyebrow" tone="muted" style={styles.cardTitle}>{R.statsTitle}</T>
        <View style={styles.stats}>
          {R.stats.map(([v, l]) => {
            const w = statCellWidth([v, l], fontScale);
            return (
              <View key={l} style={[styles.stat, { flexBasis: w, minWidth: w }]} accessible accessibilityLabel={`${v} ${l}`}>
                <T role="big" numberOfLines={1}>{v}</T>
                <T role="detail" tone="muted">{l}</T>
              </View>
            );
          })}
        </View>
      </Panel>

      <View style={styles.section}>
        <SectionHead title={R.volumeTitle} />
        <T role="sub" tone="muted">{R.volumeSub}</T>
        <Panel style={styles.list}>
          {R.muscles.map(([name, sets, label], i) => (
            <View key={name} style={[styles.muscle, i > 0 && styles.rule]} accessible accessibilityLabel={`${name}, ${sets} sets, ${label}`}>
              <View style={styles.muscleTop}>
                <T role="label" style={styles.muscleName}>{name}</T>
                <T role="label" tone="muted">{`${sets} sets`}</T>
              </View>
              <T role="detail" tone="muted">{label}</T>
            </View>
          ))}
        </Panel>
      </View>

      <View style={styles.section}>
        <SectionHead title={R.wellTitle} />
        <T role="sub" tone="muted">{R.winSub}</T>
        <Panel style={styles.list}>
          {R.wins.map((w, i) => (
            <View key={w} style={[styles.win, i > 0 && styles.rule]}>
              <Icon name="check" size={18} color={pv.color.muted} />
              <View style={styles.winCopy}>
                <T role="label">{w}</T>
              </View>
            </View>
          ))}
        </Panel>
      </View>

      <View style={styles.section}>
        <SectionHead title={R.stoodTitle} />
        <Panel style={styles.stood}><T role="body" tone="muted">{R.stood}</T></Panel>
      </View>

      <View style={styles.section}>
        <RowLink first label={THIS_WEEK_DECISION_TITLE} accessibilityLabel="This week's decision, See why" onPress={() => navigation.navigate('CoachOutput')} />
      </View>
    </Page>
  );
}

export function WeeklyStory({ navigation }) {
  return (
    <Page header={<BackHeader title={S.title} navigation={navigation} />}>
      <T role="sub" tone="muted">{S.intro}</T>
      {S.chapters.map(([h, b]) => (
        <Panel key={h} style={styles.chapter}>
          <T role="eyebrow" tone="muted" accessibilityRole="header">{h}</T>
          <T role="body" style={styles.chapterBody}>{b}</T>
        </Panel>
      ))}
    </Page>
  );
}

export function CoachHeldHistory({ navigation }) {
  return (
    <Page header={<BackHeader title={H.title} navigation={navigation} />}>
      <T role="sub" tone="muted">{H.intro}</T>
      <Panel style={styles.chapter}>
        <T role="eyebrow" tone="muted" accessibilityRole="header">{H.week}</T>
        <View style={styles.win} accessible accessibilityLabel={`${H.label}. ${H.detail}`}>
          <Icon name="check" size={18} color={pv.color.muted} />
          <View style={styles.winCopy}>
            <T role="label">{H.label}</T>
            <T role="detail" tone="muted" style={styles.winSub}>{H.detail}</T>
          </View>
        </View>
      </Panel>
      <T role="detail" tone="muted" style={styles.footer}>{H.footer}</T>
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14, paddingVertical: 14 },
  cardTitle: { marginBottom: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  stat: { flexGrow: 1 },
  section: { marginTop: 22 },
  list: { marginTop: 10 },
  muscle: { paddingVertical: 10 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.lineInPanel },
  muscleTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  muscleName: { flexShrink: 1 },
  win: { flexDirection: 'row', gap: 10, paddingVertical: 10, alignItems: 'flex-start', marginTop: 2 },
  winCopy: { flex: 1, minWidth: 0 },
  winSub: { marginTop: 3 },
  stood: { paddingVertical: 14, marginTop: 10 },
  chapter: { marginTop: 14, paddingVertical: 14 },
  chapterBody: { marginTop: 6 },
  footer: { marginTop: 16 },
});
