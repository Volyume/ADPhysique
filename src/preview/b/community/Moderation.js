/**
 * Moderation queue (F8, S and G). Two states, both today's: the page a person
 * who is not a moderator reaches (the current render: "This is not available
 * right now", "The moderator queue is only open to moderators.") and the
 * moderator's queue with its three tabs and the screen's own empty copy. No
 * report, name or reason is drawn: reports hold other people's content and the
 * harness has none. Every moderator action is recorded server-side (screen
 * header comment); nothing here changes who can open it.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyBlock } from '../../kit';
import { Screen, Section, Chip, Gap } from './common';
import { MODERATION as M } from './data';

export default function Moderation({ navigation, route }) {
  const queue = route?.params?.state === 'queue';
  const [tab, setTab] = useState('Open');
  if (!queue) {
    return (
      <Screen title={M.title} navigation={navigation} sample={false}>
        <EmptyBlock title={M.refusedTitle} sub={M.refusedSub} />
      </Screen>
    );
  }
  const body = {
    Open: [M.openHeader, M.emptyTitle, M.emptySub],
    'Actioned (audit log)': [M.actionedHeader, M.actionedTitle, M.actionedSub],
    Gyms: [M.gymsHeader, M.gymsTitle, null],
  }[tab];
  return (
    <Screen title={M.title} navigation={navigation} sample={false}>
      <View style={styles.chips}>
        {M.chips.map((c) => <Chip key={c} label={c} selected={tab === c} onPress={() => setTab(c)} />)}
      </View>
      <Section title={body[0]}>
        <EmptyBlock title={body[1]} sub={body[2] || ''} />
      </Section>
      <Gap n={8} />
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
