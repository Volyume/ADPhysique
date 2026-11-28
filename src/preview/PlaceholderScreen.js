/**
 * Placeholder for a tab root or the Community stack that a later piece fills.
 * Draws the real kit header and, on Today, the Community entry; on Coach, the
 * Community row; and a link to the kit gallery, so the shell can be clicked
 * through. It says plainly that nothing is built here yet and shows no data.
 */
import { View, StyleSheet } from 'react-native';
import { T, Page, ScreenHeader, CommunityEntry, Panel, RowLink, SectionHead, pv } from './kit';

/** @param {{ title: string, navigation: any }} props */
export default function PlaceholderScreen({ title, navigation }) {
  // Bubbles up to the root stack, where Community is registered.
  const toCommunity = () => navigation.navigate('Community');
  const header = (
    <ScreenHeader
      title={title}
      trailing={title === 'Today' ? <CommunityEntry unread={0} onPress={toCommunity} /> : null}
    />
  );
  return (
    <Page header={header} testID={`placeholder-${title}`}>
      <View style={styles.body}>
        <Panel>
          <View style={styles.panelPad}>
            <T role="label">{title} is built in a later piece</T>
            <T role="detail" tone="muted" style={styles.sub}>This is the five-tab shell. The shared building blocks are on the kit page.</T>
          </View>
        </Panel>
        <View style={styles.gap}><SectionHead title="Preview" /></View>
        <RowLink first label="Kit gallery" detail="Every shared building block" onPress={() => navigation.navigate('KitGallery')} />
        {title === 'Coach' ? <RowLink label="Community" detail="Groups, messages and challenges" leadingIcon="community" onPress={toCommunity} /> : null}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: pv.space.md },
  panelPad: { paddingVertical: pv.space.md },
  sub: { marginTop: 4 },
  gap: { marginTop: pv.space.lg },
});
