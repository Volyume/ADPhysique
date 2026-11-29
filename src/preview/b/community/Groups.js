/**
 * Groups (F6, G): create, the group page and its members. 'Browse' is the hub
 * Groups segment and Search in Groups mode. The group is the harness's own
 * "Leeds lifters" (screenPlan.js params, myRole 'admin'): the persona is the
 * admin and so its one member, which is how the one-member line and the
 * admin-only rows (Start a challenge, Invite people) arise. The current group
 * render is the not-a-member state ("0 members · open", Join) because the
 * harness server answers nothing; the member page is drawn from the code.
 * No presence or training-now line is drawn: the server withholds it and a
 * calm mode or open ED flag hides it (CommunityGroupScreen).
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { T, RowLink, PrimaryButton } from '../../kit';
import {
  Screen, Section, Field, ChipChoice, PersonRow, GlyphButton, Copy, Gap,
} from './common';
import { ME, GROUP, GROUP_CREATE, GROUP_PAGE, GROUP_MEMBERS } from './data';

export function GroupCreate({ navigation }) {
  const [access, setAccess] = useState('Open');
  return (
    <Screen title={GROUP_CREATE.title} navigation={navigation}>
      <Copy>{GROUP_CREATE.intro}</Copy>
      <Section title={GROUP_CREATE.header}>
        <Field label={GROUP_CREATE.nameLabel} placeholder={GROUP_CREATE.namePlaceholder} />
        <T role="detail" tone="muted" style={styles.counter}>{GROUP_CREATE.nameCount}</T>
        <Field label={GROUP_CREATE.aboutLabel} placeholder={GROUP_CREATE.aboutPlaceholder} tall />
        <T role="detail" tone="muted" style={styles.counter}>{GROUP_CREATE.aboutCount}</T>
      </Section>
      <Section title={GROUP_CREATE.whoHeader}>
        <ChipChoice options={GROUP_CREATE.options} initial="Open" onChange={setAccess} />
        <Copy style={styles.line}>{access === 'Open' ? GROUP_CREATE.openLine : GROUP_CREATE.inviteLine}</Copy>
      </Section>
      <Gap n={18} />
      <PrimaryButton label={GROUP_CREATE.create} accessibilityHint="Create group" onPress={() => navigation.navigate('CommunityGroup')} />
      <Gap n={8} />
    </Screen>
  );
}

export function Group({ navigation }) {
  return (
    <Screen title={GROUP} navigation={navigation}>
      <Copy tone="muted" role="label">{GROUP_PAGE.line}</Copy>
      <Section title={GROUP_PAGE.chatHeader} top={18}>
        <RowLink first label={GROUP_PAGE.openChat} detail={GROUP_PAGE.chatEmpty} accessibilityLabel={GROUP_PAGE.openChat} onPress={() => navigation.navigate('CommunityGroupChat')} />
      </Section>
      <Section title={GROUP_PAGE.challengeHeader}>
        <RowLink first leadingIcon="calendar" label={GROUP_PAGE.startChallenge} detail={GROUP_PAGE.startChallengeSub} onPress={() => {}} />
      </Section>
      <Section title={GROUP_PAGE.membersHeader} linkLabel={GROUP_PAGE.seeAll} onLinkPress={() => navigation.navigate('CommunityGroupMembers')}>
        <PersonRow first name={ME.name} you />
        <RowLink leadingIcon="plus" label={GROUP_PAGE.invite} accessibilityLabel="Invite people to this group" onPress={() => {}} />
        <RowLink label={GROUP_PAGE.respectAll} onPress={() => {}} />
      </Section>
      <Section title={GROUP_PAGE.activityHeader}>
        <RowLink first leadingIcon="train" label={GROUP_PAGE.shareLatest} onPress={() => navigation.navigate('CommunityCompose')} />
      </Section>
      <Gap n={8} />
    </Screen>
  );
}

export function GroupMembers({ navigation }) {
  return (
    <Screen title={`${GROUP} ${GROUP_MEMBERS.suffix}`} navigation={navigation}>
      <Section title={GROUP_MEMBERS.header} top={4}>
        <PersonRow
          first
          name={ME.name}
          detail={GROUP_MEMBERS.role}
          trailing={<GlyphButton name="more" label={`More actions for ${ME.name}`} onPress={() => {}} />}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  counter: { marginTop: 4, textAlign: 'right' },
  line: { marginTop: 10 },
});
