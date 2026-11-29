/**
 * Settings > Profile (SettingsProfileScreen), render 083: the persona's own
 * values (Alex, Male, 5 ft 11 in, age 31, Omnivore) and the screen's words.
 * Biological sex has no default in onboarding and is shown chosen, as for the
 * persona. The sex and diet choices work locally; the boxes are drawn, not
 * editable. The picture row opens the avatar picker, which is not drawn.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Page, Panel, T, pv } from '../../kit';
import { BackHeader, ChoiceBlock, ChoiceChips, ValueBox, Note } from './common';
import { PERSON, AGE } from '../../sampleWorld';

const SAVED_ACCOUNT = 'Saved to your Volyume account so it comes back if you change phone. No other Volyume user can see it.';

export default function Profile({ navigation }) {
  const [sex, setSex] = useState('male');
  const [diet, setDiet] = useState('omnivore');
  return (
    <Page header={<BackHeader title="Profile" navigation={navigation} />}>
      <Panel>
        <View style={styles.pic} accessible accessibilityLabel="Profile picture, Add a photo or a Volyume avatar">
          <View style={styles.avatar}><T role="section">{PERSON.name.slice(0, 1)}</T></View>
          <View style={styles.picCopy}>
            <T role="label">Profile picture</T>
            <T role="detail" tone="muted">Add a photo or a Volyume avatar</T>
          </View>
        </View>
        <View style={styles.name}><ValueBox value={PERSON.name} label="Name" /></View>
        <ChoiceBlock title="Biological sex" sub="Used for calorie floors and nutrition targets. Changes apply on your next weekly check-in.">
          <ChoiceChips groupLabel="Biological sex" value={sex} onChange={setSex} options={[['male', 'Male'], ['female', 'Female']]} />
          <Note style={styles.tight}>{SAVED_ACCOUNT}</Note>
        </ChoiceBlock>
        <ChoiceBlock title="Height" sub="Used for calorie floors and nutrition targets.">
          <View style={styles.pair}>
            <ValueBox value={String(PERSON.heightFt)} suffix="ft" flex />
            <ValueBox value={String(PERSON.heightIn)} suffix="in" flex />
          </View>
          <Note style={styles.tight}>{SAVED_ACCOUNT}</Note>
        </ChoiceBlock>
        <ChoiceBlock title="Age" sub="Enter your age. Used for calorie floors and nutrition targets.">
          <ValueBox value={String(AGE)} />
          <Note style={styles.tight}>Saved to your account as a date of birth worked out from your age, so it comes back if you change phone. No other Volyume user can see it.</Note>
        </ChoiceBlock>
        <ChoiceBlock title="Diet preference" sub="Filters the meals Volyume suggests.">
          <ChoiceChips groupLabel="Diet preference" value={diet} onChange={setDiet} options={[['omnivore', 'Omnivore'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan']]} />
        </ChoiceBlock>
      </Panel>
    </Page>
  );
}

const styles = StyleSheet.create({
  pic: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: pv.color.track, alignItems: 'center', justifyContent: 'center' },
  picCopy: { flex: 1, minWidth: 0 },
  name: { paddingBottom: 8 },
  pair: { flexDirection: 'row', gap: 10 },
  tight: { marginTop: 8 },
});
