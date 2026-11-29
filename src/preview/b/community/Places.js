/**
 * Dimension page, Board and Add a gym (F7, G). The dimension and board are the
 * harness's gym "Ironworks Gym, Leeds" (screenPlan.js params), drawn as the
 * current renders show them (nobody listed yet, the screen's own empty copy).
 * The calm variant is the code's task 6(b): a physique-division page under
 * calm mode or an open ED flag keeps only the Beat UK signpost and one calm
 * line, exactly as CommunityDimensionScreen does today.
 */
import { StyleSheet } from 'react-native';
import { T, EmptyBlock, RowLink, PrimaryButton } from '../../kit';
import { Screen, Section, Field, ChipChoice, Copy, Gap } from './common';
import { GYM, DIMENSION, DIMENSION_CALM, BOARD, GYM_ADD } from './data';

export function Dimension({ navigation, route }) {
  if (route?.params?.state === 'calm') {
    return (
      <Screen title={DIMENSION_CALM.title} navigation={navigation}>
        <RowLink first label={DIMENSION_CALM.beat} accessibilityLabel={DIMENSION_CALM.beat} onPress={() => {}} />
        <Copy style={styles.line}>{DIMENSION_CALM.line}</Copy>
      </Screen>
    );
  }
  return (
    <Screen title={GYM} navigation={navigation}>
      {DIMENSION.count ? <T role="label" tone="muted">{DIMENSION.count}</T> : null}
      <Section title={DIMENSION.peopleHeader}>
        <EmptyBlock title={DIMENSION.emptyTitle} sub={DIMENSION.emptySub} actionLabel={DIMENSION.action} onAction={() => navigation.navigate('CommunityFindPeople')} />
      </Section>
      <Gap n={8} />
      <RowLink first label={DIMENSION.boardRow} onPress={() => navigation.navigate('CommunityBoard')} />
    </Screen>
  );
}

export function Board({ navigation }) {
  return (
    <Screen title={GYM} navigation={navigation}>
      <ChipChoice options={BOARD.scopes} initial="My gym" />
      <ChipChoice options={BOARD.windows} initial="This week" />
      <Section title={BOARD.metric}>
        <EmptyBlock title={BOARD.emptyTitle} sub={BOARD.emptySub} actionLabel={BOARD.action} onAction={() => navigation.navigate('CommunityTrainingProfile')} />
      </Section>
    </Screen>
  );
}

export function GymAdd({ navigation }) {
  return (
    <Screen title={GYM_ADD.title} navigation={navigation}>
      <Copy>{GYM_ADD.intro}</Copy>
      <Section title={GYM_ADD.header}>
        {GYM_ADD.fields.map((f) => <Field key={f} label={f} />)}
      </Section>
      <Section title={GYM_ADD.optionalHeader}>
        {GYM_ADD.optional.map((f) => <Field key={f} label={f} />)}
      </Section>
      <Gap n={18} />
      <PrimaryButton label={GYM_ADD.add} onPress={() => navigation.navigate('CommunityEditProfile')} />
      <Gap n={8} />
    </Screen>
  );
}

const styles = StyleSheet.create({ line: { marginTop: 12 } });
