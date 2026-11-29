/**
 * People screens (F3): another person's profile, Search, Find people, People
 * list, Followers and Connections. The current renders of these show the
 * persona with nobody to list (the harness server answers nothing), so lists
 * draw the app's own empty states word for word; the one person shown is
 * @iron_mara, the handle the harness opens the profile with (screenPlan.js).
 * Privacy (G): the profile of a person who is not followed shows only what
 * the screen shows today (their handle, Follow, Connect, and "Follow to see
 * their training posts."); nothing about their body, food or coaching exists
 * on these screens.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T, RowLink, PrimaryButton, SecondaryButton, EmptyBlock } from '../../kit';
import { Screen, Section, Field, Chip, Avatar, PersonRow, Copy, Gap } from './common';
import { OTHER, ME, PROFILE, SEARCH, FIND, PEOPLE_LIST, FOLLOWERS, CONNECTIONS } from './data';

export function Profile({ navigation, route }) {
  const me = !!route?.params?.me;
  const handle = me ? ME.handle : OTHER.handle;
  // The handle is written once (item 36). A person with a name shows the name over the handle; one with only a
  // handle (the harness's other person) shows it once, beside the avatar. The title is the screen's own "Profile"
  // (CommunityProfileScreen.js:585 falls back to it), not a third copy of the handle.
  const name = me ? ME.name : null;
  return (
    <Screen title="Profile" navigation={navigation} onBack={me ? undefined : () => navigation.navigate('Community')}>
      <View style={styles.hero}>
        <Avatar label={name || handle} size={56} />
        <View style={styles.heroBody}>
          {name ? <T role="labelStrong">{name}</T> : null}
          <T role={name ? 'sub' : 'labelStrong'} tone={name ? 'muted' : 'ink'}>{`@${handle}`}</T>
        </View>
      </View>
      <View style={styles.actions}>
        {me ? (
          <>
            <PrimaryButton label={PROFILE.edit} icon="plus" onPress={() => navigation.navigate('CommunityEditProfile')} accessibilityHint={PROFILE.editLabel} />
            <SecondaryButton label={PROFILE.share} onPress={() => {}} accessibilityHint={PROFILE.shareLabel} />
          </>
        ) : (
          <>
            <PrimaryButton label={PROFILE.follow} onPress={() => {}} />
            <SecondaryButton label={PROFILE.connect} onPress={() => {}} />
          </>
        )}
      </View>
      <Section title={PROFILE.activityHeader}>
        <Copy>{me ? PROFILE.mineActivity : PROFILE.line}</Copy>
      </Section>
      <Gap n={8} />
    </Screen>
  );
}

export function Search({ navigation, route }) {
  const [mode, setMode] = useState(route?.params?.mode === 'groups' ? 'groups' : 'people');
  const groups = mode === 'groups';
  return (
    <Screen title={SEARCH.title} navigation={navigation}>
      <Field placeholder={groups ? SEARCH.placeholderGroups : SEARCH.placeholder} />
      <View style={styles.chips}>
        <Chip label={SEARCH.chips[0]} selected={!groups} onPress={() => setMode('people')} />
        <Chip label={SEARCH.chips[1]} selected={groups} onPress={() => setMode('groups')} />
      </View>
      <EmptyBlock title={groups ? SEARCH.promptTitleGroups : SEARCH.promptTitle} sub={groups ? SEARCH.promptSubGroups : SEARCH.promptSub} />
    </Screen>
  );
}

export function FindPeople({ navigation }) {
  // An unavailable door opens the screen that fixes it (CommunityFindPeopleScreen header note); the rest open the list.
  const go = ['CommunityEditProfile', 'CommunityEditProfile', 'CommunityPeopleList', 'CommunityEditProfile', 'CommunityPeopleList'];
  return (
    <Screen title={FIND.title} navigation={navigation}>
      <Field placeholder={FIND.placeholder} />
      <Gap n={8} />
      {FIND.doors.map(([label, sub], i) => (
        <RowLink key={label} first={i === 0} label={label} detail={sub} onPress={() => navigation.navigate(go[i], i === 2 ? { mode: 'like_me' } : i === 4 ? { mode: 'train_together' } : undefined)} />
      ))}
      <Section title={FIND.suggestHeader}>
        <Copy>{FIND.suggestSub}</Copy>
        <PersonRow first name={OTHER.handle} accessibilityLabel={`@${OTHER.handle}`} onPress={() => navigation.navigate('CommunityProfile', { handle: OTHER.handle })} />
      </Section>
      <Copy role="detail" style={styles.hint}>{FIND.hint}</Copy>
    </Screen>
  );
}

export function PeopleList({ navigation }) {
  return (
    <Screen title={PEOPLE_LIST.title} navigation={navigation}>
      <EmptyBlock title={PEOPLE_LIST.emptyTitle} sub={PEOPLE_LIST.emptySub} actionLabel={PEOPLE_LIST.action} onAction={() => {}} />
    </Screen>
  );
}

export function Followers({ navigation }) {
  return (
    <Screen title={FOLLOWERS.title} navigation={navigation}>
      <EmptyBlock title={FOLLOWERS.emptyTitle} sub={FOLLOWERS.emptySub} />
    </Screen>
  );
}

export function Connections({ navigation }) {
  return (
    <Screen title={CONNECTIONS.title} navigation={navigation}>
      <EmptyBlock title={CONNECTIONS.emptyTitle} sub={CONNECTIONS.emptySub} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 },
  heroBody: { flex: 1, minWidth: 0 },
  actions: { marginTop: 16, gap: 10 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 12 },
  hint: { marginTop: 14 },
});
