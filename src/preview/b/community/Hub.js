/**
 * Community hub (CommunityHubScreen) in the stage 2 kit. Community sits on the
 * root stack above the tabs, so there is no tab bar: a back control, the
 * header glyphs (search, activity, messages) and the Feed / People / Groups /
 * You switch. State comes from `route.params`:
 *   segment    'feed' | 'people' | 'groups' | 'you'
 *   scope      'following' (default) | 'gym' | 'groups' | 'everyone'
 *   challenge  false hides the gym challenge row (a member with no challenge)
 *   groups     true draws the persona's one group in My groups
 *   presence   true draws "N people you follow trained today" (F10)
 *   newCount   true draws the S14 new-count badge and dots
 *   joined     false draws the reader who has no profile yet (the "empty" state:
 *              hero, receipt and the Everyone feed with nothing posted)
 * Strings: ./data.js (HUB, GLYPHS, PRESENCE).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  T, Page, SectionHead, Panel, RowLink, SegmentedSwitch, Sheet, SheetChoice, Icon, TextAction, PrimaryButton, CountBadge, pv,
} from '../../kit';
import { Arrow, GlyphButton, Gap, PersonRow, Receipt } from './common';
import { HUB, GLYPHS, PRESENCE, GROUP, GROUP_PAGE, RECEIPT } from './data';

const SEGMENT_KEYS = { feed: 'Feed', people: 'People', groups: 'Groups', you: 'You' };
const SCOPE_LABELS = { following: 'Following', gym: 'My gym', groups: 'My groups', everyone: 'Everyone' };
// CommunityHubScreen scopeEmpty: the one line and action per scope.
const SCOPE_EMPTY = {
  following: { line: HUB.feedEmptyFollowing, action: HUB.feedEmptyFollowingAction },
  gym: { line: 'Set your gym to see who trains there', action: 'Set gym' },
  groups: { line: 'Join or start a group', action: 'Groups' },
  everyone: { line: HUB.feedEmptyEveryone, action: HUB.feedEmptyEveryoneAction },
};

function Header({ navigation, newCount, joined }) {
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  return (
    <View>
      <View style={[styles.top, { paddingHorizontal: side }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.back} hitSlop={pv.hit.slop(pv.hit.min)}>
          <Arrow dir="left" size={22} />
        </Pressable>
        <View style={styles.glyphs}>
          <GlyphButton name="search" label={GLYPHS.search} onPress={() => navigation.navigate('CommunitySearch')} />
          {joined ? <GlyphButton name="bell" label={newCount ? GLYPHS.activityNew : GLYPHS.activity} dot={newCount} onPress={() => navigation.navigate('CommunityActivity')} /> : null}
          {joined ? (
            <GlyphButton
              name="chat"
              label={newCount ? GLYPHS.messagesNew(GLYPHS.unread) : GLYPHS.messages}
              count={newCount ? GLYPHS.unread : 0}
              onPress={() => navigation.navigate('CommunityConversations')}
            />
          ) : null}
        </View>
      </View>
      <T role="pageTitle" accessibilityRole="header" style={[styles.title, { paddingHorizontal: side }]}>{HUB.title}</T>
      <T role="link" tone="muted" style={[styles.sampleLine, { paddingHorizontal: side }]}>Sample data</T>
    </View>
  );
}

function ChallengeBlock({ navigation }) {
  return (
    <View style={styles.section}>
      <SectionHead title={HUB.challengeHeader} />
      <RowLink
        first
        label={HUB.challengeTitle}
        detail={HUB.challengeLine}
        onPress={() => navigation.navigate('Challenge')}
      />
    </View>
  );
}

function PresenceLine() {
  return (
    <Panel style={styles.presence} testID="presence-line">
      <View style={styles.presenceRow} accessible accessibilityLabel={PRESENCE.line}>
        <Icon name="community" size={20} />
        <T role="sub" style={styles.presenceText}>{PRESENCE.line}</T>
      </View>
    </Panel>
  );
}

function Hero({ navigation }) {
  const [browsing, setBrowsing] = useState(false);
  if (browsing) {
    return (
      <View style={styles.browsing}>
        <T role="detail" tone="muted" style={styles.browsingLine}>{HUB.notJoined}</T>
        <TextAction label={HUB.joinCta} icon={null} onPress={() => navigation.navigate('CommunityJoin')} />
      </View>
    );
  }
  return (
    <View>
      <Panel style={styles.hero}>
        <T role="section" accessibilityRole="header">{HUB.heroTitle}</T>
        <T role="sub" tone="muted" style={styles.heroBody}>{HUB.heroBody}</T>
        <View style={styles.heroActions}>
          <PrimaryButton label={HUB.joinCta} icon="community" onPress={() => navigation.navigate('CommunityJoin')} />
          <TextAction label={HUB.browseFirst} icon={null} accessibilityLabel="Browse Community first" onPress={() => setBrowsing(true)} />
        </View>
      </Panel>
      <View style={styles.receipt}><Receipt data={RECEIPT} /></View>
    </View>
  );
}

function Feed({ navigation, params, scope, onScope, onSegment }) {
  const [sheet, setSheet] = useState(false);
  const joined = params.joined !== false;
  const empty = SCOPE_EMPTY[joined ? scope : 'everyone'];
  const emptyPress = {
    following: () => navigation.navigate('CommunityFindPeople'),
    gym: () => navigation.navigate('CommunityEditProfile'),
    groups: () => onSegment('Groups'),
    everyone: () => navigation.navigate(joined ? 'CommunityCompose' : 'CommunityJoin'),
  }[joined ? scope : 'everyone'];
  return (
    <View>
      {joined ? null : <Hero navigation={navigation} />}
      {joined && params.challenge !== false ? <ChallengeBlock navigation={navigation} /> : null}
      {joined && params.presence ? <PresenceLine /> : null}
      <View style={styles.section}>
        {joined ? (
          <>
            <RowLink
              first
              leadingIcon="settings"
              label={SCOPE_LABELS[scope]}
              detail={HUB.sort}
              accessibilityLabel={`Showing ${SCOPE_LABELS[scope]}, newest first. Change what you see`}
              onPress={() => setSheet(true)}
            />
            <Panel style={styles.well}>
              <RowLink first inPanel label={HUB.well} accessibilityLabel={HUB.well} onPress={() => navigation.navigate('CommunityCompose')} />
            </Panel>
          </>
        ) : (
          <RowLink first label={HUB.joinToInteract} accessibilityLabel={HUB.joinToInteract} onPress={() => navigation.navigate('CommunityJoin')} />
        )}
      </View>
      <View style={styles.empty}>
        <T role="sub" tone="muted">{empty.line}</T>
        <TextAction label={empty.action} icon={null} onPress={emptyPress} />
      </View>
      <Sheet visible={sheet} title="What you see" onClose={() => setSheet(false)}>
        {Object.entries(SCOPE_LABELS).map(([key, label], i) => (
          <SheetChoice key={key} first={i === 0} label={scope === key ? `${label}, showing now` : label} onPress={() => { onScope(key); setSheet(false); }} />
        ))}
      </Sheet>
    </View>
  );
}

function People({ navigation }) {
  return (
    <View>
      <RowLink
        first
        leadingIcon="community"
        label={HUB.peopleFind}
        detail={HUB.peopleFindSub}
        accessibilityLabel={HUB.peopleFind}
        onPress={() => navigation.navigate('CommunityFindPeople')}
      />
      <View style={styles.section}>
        <SectionHead title={HUB.peopleGymHeader} />
        <RowLink first leadingIcon="calendar" label={HUB.peopleSetGym} detail={HUB.peopleSetGymSub} onPress={() => navigation.navigate('CommunityEditProfile')} />
      </View>
    </View>
  );
}

function Groups({ navigation, params }) {
  return (
    <View>
      <SectionHead title={HUB.groupsHeader} />
      {params.groups ? (
        <PersonRow
          first
          name={GROUP}
          detail={GROUP_PAGE.rowLine}
          accessibilityLabel={params.newCount ? `${GROUP}, ${GROUP_PAGE.rowLine}, ${GLYPHS.unread} unread` : GROUP}
          onPress={() => navigation.navigate('CommunityGroup')}
          trailing={params.newCount ? <CountBadge count={GLYPHS.unread} /> : null}
        />
      ) : (
        <T role="sub" tone="muted" style={styles.line}>{HUB.groupsPurpose}</T>
      )}
      <View style={styles.section}>
        <RowLink first leadingIcon="plus" label={HUB.groupNew} detail={HUB.groupNewSub} onPress={() => navigation.navigate('CommunityGroupCreate')} />
        <RowLink leadingIcon="search" label={HUB.groupBrowse} detail={HUB.groupBrowseSub} onPress={() => navigation.navigate('CommunitySearch', { mode: 'groups' })} />
      </View>
    </View>
  );
}

function You({ navigation }) {
  const routes = ['CommunityFollowers', 'CommunityPrivacy', 'CommunityTrainingProfile', 'CommunityRules'];
  return (
    <View>
      <PersonRow
        first
        size={48}
        name="My profile"
        detail="@alexlifts"
        accessibilityLabel="My profile"
        onPress={() => navigation.navigate('CommunityProfile', { me: true })}
        trailing={<Icon name="chevron" size={17} color={pv.color.muted} />}
      />
      <View style={styles.section}>
        {HUB.youRows.map((label, i) => (
          <RowLink key={label} first={i === 0} label={label} onPress={() => navigation.navigate(routes[i])} />
        ))}
      </View>
    </View>
  );
}

export default function Hub({ navigation, route }) {
  const params = route?.params || {};
  const [segment, setSegment] = useState(SEGMENT_KEYS[params.segment] || 'Feed');
  const [scope, setScope] = useState(params.scope || 'following');
  return (
    <Page header={<Header navigation={navigation} newCount={!!params.newCount} joined={params.joined !== false} />} testID="community-hub">
      <SegmentedSwitch
        options={HUB.segments}
        value={segment}
        onChange={setSegment}
        dots={params.newCount ? { Groups: true } : {}}
      />
      {segment === 'Feed' ? <Feed navigation={navigation} params={params} scope={scope} onScope={setScope} onSegment={setSegment} /> : null}
      {segment === 'People' ? <People navigation={navigation} /> : null}
      {segment === 'Groups' ? <Groups navigation={navigation} params={params} /> : null}
      {segment === 'You' ? <You navigation={navigation} /> : null}
      <Gap n={8} />
    </Page>
  );
}

const styles = StyleSheet.create({
  top: { minHeight: pv.hit.min, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: pv.hit.min, height: pv.hit.min, justifyContent: 'center' },
  glyphs: { flexDirection: 'row', alignItems: 'center' },
  title: { marginTop: 2 },
  sampleLine: { marginBottom: 14 },
  section: { marginTop: 14 },
  well: { marginTop: 12 },
  presence: { marginTop: 14, paddingVertical: 12 },
  presenceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  presenceText: { flex: 1 },
  empty: { marginTop: 18 },
  browsing: { minHeight: pv.hit.min, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  browsingLine: { flexShrink: 1 },
  hero: { marginTop: 4, paddingVertical: 14 },
  heroBody: { marginTop: 6 },
  heroActions: { marginTop: 14, gap: 4 },
  receipt: { marginTop: 14 },
  line: { marginTop: 4 },
});
