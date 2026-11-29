/**
 * Compose a post and the post thread (F5, G). The preview post is the
 * persona's last session in the shape the current compose render prints it
 * (013-CommunityComposeScreen: name, "Today", session, "PR", minutes, sets, load, PRs;
 * the figures are the sample world's); the thread draws that same post with the screen's
 * own empty comments copy. The current post render is the screen's error page
 * (the harness has no server), so the thread is drawn from the code's loaded
 * state. Audience defaults as today: Followers, and the line says who sees it.
 */
import { StyleSheet, View } from 'react-native';
import { T, PrimaryButton, TextAction, formatCount, joinSep } from '../../kit';
import { Screen, Section, Block, Receipt, Field, ChipChoice, Avatar, Copy, Gap, Footer } from './common';
import { ME, RECEIPT, COMPOSE, POST } from './data';

/** PostRow (components/community/PostRow.js): author line, the session, its figures. */
function PostCard({ onRespect }) {
  const l = COMPOSE.sessionLine;
  return (
    <Block style={styles.post}>
      <View style={styles.author}>
        <Avatar label={ME.name} size={40} />
        <View style={styles.authorCopy}>
          <T role="labelStrong">{ME.name}</T>
          <T role="detail" tone="muted">{COMPOSE.when}</T>
        </View>
      </View>
      <View style={styles.sessionHead}>
        <T role="label">{COMPOSE.session}</T>
        <T role="valueSmall" tone="muted">{COMPOSE.sessionTag}</T>
      </View>
      <T role="sub" tone="muted" style={styles.sessionLine}>{joinSep(`${l.minutes} min`, `${l.sets} sets`, `${formatCount(l.loadKg)} kg`, `${l.prs} PR${l.prs === 1 ? '' : 's'}`)}</T>
      {onRespect ? <TextAction label="Respect" icon={null} accessibilityLabel="Give this post Respect" onPress={onRespect} /> : null}
    </Block>
  );
}

export function Compose({ navigation }) {
  return (
    <Screen title={COMPOSE.title} navigation={navigation}>
      <Section title={COMPOSE.previewHeader} top={4}><PostCard /></Section>
      <Section title={COMPOSE.captionHeader}>
        <Field placeholder={COMPOSE.captionPlaceholder} tall />
        <T role="detail" tone="muted" style={styles.counter}>{COMPOSE.counter}</T>
      </Section>
      <Section title={COMPOSE.whoHeader}>
        <ChipChoice options={COMPOSE.audiences} initial="Followers" />
        <Copy style={styles.line}>{COMPOSE.audienceLine}</Copy>
        <Copy tone="muted" style={styles.line}>{COMPOSE.nobody}</Copy>
      </Section>
      <Gap n={14} />
      <Receipt data={RECEIPT} />
      <Gap n={18} />
      <PrimaryButton label={COMPOSE.post} onPress={() => navigation.navigate('CommunityPost')} />
      <Gap n={8} />
    </Screen>
  );
}

export function Post({ navigation }) {
  return (
    <Screen title={POST.title} navigation={navigation} footer={<Footer><Field placeholder={POST.composerPlaceholder} /></Footer>}>
      <PostCard onRespect={() => {}} />
      <Section title={POST.commentsHeader}>
        <Copy>{POST.noComments}</Copy>
        <TextAction label={POST.firstReply} icon={null} onPress={() => {}} />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  post: { paddingVertical: 14 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  authorCopy: { flex: 1, minWidth: 0 },
  sessionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 12, gap: 8 },
  sessionLine: { marginTop: 4 },
  counter: { marginTop: 6, textAlign: 'right' },
  line: { marginTop: 10 },
});
