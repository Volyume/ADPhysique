/**
 * Activity and messages (F4, G): the Activity inbox, the Messages list, one
 * conversation and the group chat. The current renders show the persona with
 * nothing in them (the harness server answers nothing), so each draws the
 * app's own empty state or empty thread word for word. Messages are only
 * between people who both said yes, as the Messages empty copy says.
 */
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { EmptyBlock, SecondaryButton, TextAction, pv } from '../../kit';
import { Screen, Field, Copy, Gap } from './common';
import { OTHER, GROUP, ACTIVITY, CONVERSATIONS, CONVERSATION, CHAT } from './data';

export function Activity({ navigation }) {
  return (
    <Screen title={ACTIVITY.title} navigation={navigation}>
      <EmptyBlock title={ACTIVITY.emptyTitle} sub={ACTIVITY.emptySub} actionLabel={ACTIVITY.action} onAction={() => navigation.navigate('CommunityFindPeople')} />
    </Screen>
  );
}

export function Conversations({ navigation }) {
  return (
    <Screen title={CONVERSATIONS.title} navigation={navigation}>
      <EmptyBlock title={CONVERSATIONS.emptyTitle} sub={CONVERSATIONS.emptySub} actionLabel={CONVERSATIONS.action} onAction={() => navigation.navigate('CommunityFindPeople')} />
    </Screen>
  );
}

/** The message composer (MessageComposer.js): an empty field with its placeholder and Send, set under the thread (a pinned footer is cut off in the fixed-height pictures). Typing is not drawn. */
function Composer({ placeholder, send, chip, onChip }) {
  const stacked = useWindowDimensions().fontScale >= 1.3; // S2: the field and Send stack once text is large
  return (
    <View style={styles.composer}>
      {chip ? <TextAction label={chip} icon={null} accessibilityLabel="Suggest a training session" onPress={onChip} /> : null}
      <View style={stacked ? styles.composerStack : styles.composerRow}>
        <View style={styles.composerField}><Field placeholder={placeholder} /></View>
        <View style={styles.send}><SecondaryButton label={send} onPress={() => {}} /></View>
      </View>
    </View>
  );
}

export function Conversation({ navigation }) {
  return (
    <Screen title={`@${OTHER.handle}`} navigation={navigation}>
      <Gap n={10} />
      <Copy>{CONVERSATION.empty}</Copy>
      <Gap n={24} />
      <Composer placeholder={CONVERSATION.placeholder} send={CONVERSATION.send} chip={CONVERSATION.suggest} onChip={() => {}} />
    </Screen>
  );
}

export function GroupChat({ navigation }) {
  return (
    <Screen title={GROUP} navigation={navigation}>
      <Gap n={10} />
      <Copy>{CHAT.empty}</Copy>
      <Gap n={24} />
      <Composer placeholder={CHAT.placeholder} send={CHAT.send} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  composer: { paddingBottom: 12, borderTopWidth: 1, borderTopColor: pv.color.line, backgroundColor: pv.color.paper },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  composerStack: { gap: 8 },
  composerField: { flex: 1, minWidth: 0 },
  send: { marginBottom: 0 },
});
