/**
 * Community set-up screens (F2): Join, Rules, Privacy and sharing, Training
 * profile, Edit profile. Privacy (G): every default, line and consent word is
 * the current screen's own (./data.js names the source). Defaults as today:
 * sessions, lifts and experience shared; days, time, age and consistency not;
 * "Share what I did" on with the Everyone audience; Anyone may follow. The
 * preview does not take typing, so fields show their placeholder or the
 * persona's value; Create profile is drawn ready (the app keeps it off until a
 * username is valid).
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T, RowLink, Panel, PrimaryButton, SecondaryButton, TextAction } from '../../kit';
import {
  Screen, Section, Block, Receipt, Field, ChipChoice, ChipMulti, ToggleRow, ToggleList, AvatarPicker, Copy, Gap,
} from './common';
import {
  RECEIPT, JOIN, BANDS, DISCIPLINES, AVATARS, PRIVACY, PRIVACY_SHARE, TRAINING, TRAINING_BANDS, EDIT, RULES, ME,
} from './data';

const bandsWithSentence = () => BANDS.map((b) => (b.key === 'share' ? { ...b, sub: PRIVACY_SHARE.sessions.sub } : b));

function AudienceChips({ withGroupsOff = true }) {
  return (
    <View>
      <ChipChoice options={JOIN.audienceLabels} initial="Everyone" disabled={withGroupsOff ? ['My groups'] : []} />
      {withGroupsOff ? <Copy style={styles.after}>{JOIN.noGroups}</Copy> : null}
    </View>
  );
}

export function Join({ navigation }) {
  return (
    <Screen title={JOIN.title} navigation={navigation}>
      <Receipt data={RECEIPT} />
      <Section title={JOIN.aboutHeader}>
        <Field label={JOIN.username} placeholder="" hint={JOIN.usernameHint} />
        <Field label={JOIN.name} />
      </Section>
      <Section title={JOIN.avatar}>
        <AvatarPicker labels={AVATARS} initial={AVATARS[0]} />
      </Section>
      <Section title={JOIN.whereHeader}>
        <Copy>{JOIN.whereBody}</Copy>
        <Gap n={10} />
        <SecondaryButton label={JOIN.useLocation} onPress={() => {}} />
        <Field placeholder={JOIN.gymField} />
        <TextAction label={JOIN.notNow} icon={null} accessibilityLabel="Skip choosing a gym for now" onPress={() => {}} />
      </Section>
      <Section title={JOIN.trainForHeader}>
        <Copy>{JOIN.trainForBody}</Copy>
        <ChipMulti options={DISCIPLINES} />
      </Section>
      <Section title={JOIN.followHeader}>
        <ChipChoice options={JOIN.followOptions} initial="Anyone" />
        <Copy style={styles.after}>{JOIN.followAnyone}</Copy>
      </Section>
      <Section title={JOIN.tpHeader}>
        <Copy>{JOIN.tpBody}</Copy>
        <Block style={styles.preview}>
          <T role="detail" tone="muted">{JOIN.tpPreviewLabel}</T>
          <T role="body">{JOIN.tpPreview}</T>
        </Block>
        <Gap n={10} />
        <ToggleList rows={BANDS} />
        <AudienceChips />
      </Section>
      <Section title={JOIN.rulesHeader}>
        {JOIN.rules.map((r) => <Copy key={r} style={styles.rule}>{r}</Copy>)}
        <Gap n={8} />
        <SecondaryButton label={JOIN.rulesLink} onPress={() => navigation.navigate('CommunityRules')} accessibilityHint="Opens the Community rules" />
      </Section>
      <Gap n={18} />
      <PrimaryButton label={JOIN.create} onPress={() => navigation.navigate('Community')} />
      <Gap n={8} />
    </Screen>
  );
}

export function Rules({ navigation }) {
  return (
    <Screen title={RULES.title} navigation={navigation} sample={false}>
      <Copy role="body">{RULES.intro}</Copy>
      {RULES.items.map(([head, body]) => (
        <Section key={head} title={head} top={16}><Copy>{body}</Copy></Section>
      ))}
      <Section title={RULES.privateHeader}>
        <Copy>{RULES.privateIntro}</Copy>
        {RULES.privateList.map((l) => <T key={l} role="sub" style={styles.rule}>{l}</T>)}
        <Copy style={styles.rule}>{RULES.privateNote1}</Copy>
        <Copy style={styles.rule}>{RULES.privateNote2}</Copy>
      </Section>
      <Section title={RULES.reportHeader}>
        <Copy>{RULES.report1}</Copy>
        <Copy style={styles.rule}>{RULES.report2}</Copy>
        <Copy style={styles.rule}>{RULES.report3}</Copy>
      </Section>
      <Section title={RULES.modHeader}><Copy>{RULES.mod}</Copy></Section>
      <Section title={RULES.contactHeader}>
        <Copy>{RULES.contactBody}</Copy>
        <Gap n={6} />
        <SecondaryButton label={RULES.email} onPress={() => {}} accessibilityHint="Opens your email app" />
      </Section>
      <Copy role="detail" style={styles.rule}>{RULES.version}</Copy>
      <Copy role="detail" style={styles.rule}>{RULES.change}</Copy>
      <Gap n={8} />
    </Screen>
  );
}

export function Privacy({ navigation }) {
  const go = ['CommunityEditProfile', 'CommunityFollowers', 'CommunityConnections', 'CommunityRules', 'Community'];
  return (
    <Screen title={PRIVACY.title} navigation={navigation}>
      <Receipt data={RECEIPT} />
      <Section title={PRIVACY.followHeader}>
        <ChipChoice options={PRIVACY.followOptions} initial="Anyone" />
        <Copy style={styles.after}>{PRIVACY.followAnyone}</Copy>
      </Section>
      <Section title={PRIVACY.connectHeader}>
        <ChipChoice options={PRIVACY.connectOptions} initial="Anyone" />
        <Copy style={styles.after}>{PRIVACY.connectAnyone}</Copy>
      </Section>
      <Gap n={14} />
      <Panel>
        <ToggleRow first inPanel title={PRIVACY.gym} detail={PRIVACY.gymSub} value />
        <ToggleRow inPanel title={PRIVACY.place} detail={PRIVACY.placeSub} value />
      </Panel>
      <Gap n={14} />
      <Panel>
        <ToggleRow first inPanel title={PRIVACY_SHARE.sessions.label} detail={PRIVACY_SHARE.sessions.sub} value />
        <View style={styles.inPanelChips}><AudienceChips /></View>
        <ToggleRow inPanel title={PRIVACY_SHARE.consistency.label} detail={PRIVACY_SHARE.consistency.sub} />
        <ToggleRow inPanel title={PRIVACY_SHARE.age.label} detail={PRIVACY_SHARE.age.sub} />
        <ToggleRow inPanel title={PRIVACY_SHARE.training.label} detail={PRIVACY_SHARE.training.sub} />
        <RowLink inPanel label={PRIVACY.training} detail={PRIVACY.trainingSub} onPress={() => navigation.navigate('CommunityTrainingProfile')} />
      </Panel>
      <Section title={PRIVACY.blockedHeader}><Copy>{PRIVACY.blocked}</Copy></Section>
      <Section title={PRIVACY.mutedHeader}><Copy>{PRIVACY.muted}</Copy></Section>
      <Gap n={14} />
      {PRIVACY.rows.map((label, i) => (
        <RowLink key={label} first={i === 0} label={label} onPress={() => navigation.navigate(go[i])} />
      ))}
      <Gap n={8} />
    </Screen>
  );
}

export function TrainingProfile({ navigation }) {
  const [open, setOpen] = useState(false);
  return (
    <Screen title={TRAINING.title} navigation={navigation}>
      <Copy>{TRAINING.intro}</Copy>
      <Section title={TRAINING_BANDS.header}>
        <ToggleList rows={bandsWithSentence()} />
        <AudienceChips />
        <TextAction label={TRAINING_BANDS.recalc} icon={null} accessibilityLabel="Work out my training profile again" onPress={() => {}} />
      </Section>
      <Section title={TRAINING.togetherHeader}>
        <Panel>
          <ToggleRow first inPanel title={TRAINING.together} detail={TRAINING.togetherSub} value={open} onChange={setOpen} />
        </Panel>
        <Copy style={styles.after}>{TRAINING.togetherNote}</Copy>
      </Section>
      <Gap n={8} />
    </Screen>
  );
}

export function EditProfile({ navigation }) {
  return (
    <Screen title={EDIT.title} navigation={navigation}>
      <Section title={JOIN.avatar} top={4}>
        <AvatarPicker labels={AVATARS} initial={AVATARS[0]} />
      </Section>
      <Section title={EDIT.aboutHeader}>
        <Field label={JOIN.username} value={ME.handle} hint={EDIT.usernameHint} />
        <Field label={JOIN.name} value={ME.name} />
        <Field label={EDIT.bio} tall />
      </Section>
      <Section title={EDIT.goalHeader}><ChipChoice options={EDIT.goals} /></Section>
      <Section title={EDIT.whereHeader}><ChipChoice options={EDIT.settings} /></Section>
      <Section title={EDIT.placeHeader}>
        <Field label={EDIT.placeHeader} placeholder={EDIT.placeField} hint={EDIT.placeHint} />
      </Section>
      <Section title={EDIT.trainsAt}>
        <SecondaryButton label={JOIN.useLocation} onPress={() => {}} />
        <Field placeholder={JOIN.gymField} hint={EDIT.gymHint} />
      </Section>
      <Section title={EDIT.otherHeader}>
        <Copy>{EDIT.otherBody}</Copy>
        <TextAction label={EDIT.addOther} icon="plus" onPress={() => navigation.navigate('CommunityGymAdd')} />
      </Section>
      <Section title={EDIT.trainForHeader}>
        <Copy>{EDIT.trainForBody}</Copy>
        <ChipMulti options={DISCIPLINES} />
      </Section>
      <Gap n={14} />
      <RowLink first label={PRIVACY.training} detail={PRIVACY.trainingSub} onPress={() => navigation.navigate('CommunityTrainingProfile')} />
      <Section title={PRIVACY.followHeader}>
        <ChipChoice options={PRIVACY.followOptions} initial="Anyone" />
        <Copy style={styles.after}>{PRIVACY.followAnyone}</Copy>
      </Section>
      <Gap n={18} />
      <PrimaryButton label={EDIT.save} onPress={() => navigation.navigate('Community')} />
      <Gap n={8} />
      <SecondaryButton label={EDIT.leave} onPress={() => navigation.navigate('Community')} />
      <Gap n={8} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  after: { marginTop: 10 },
  rule: { marginTop: 8 },
  preview: { marginTop: 12 },
  inPanelChips: { paddingBottom: 10 },
});
