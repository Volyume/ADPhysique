/**
 * KitGallery: one page that draws every shared building block once, in the
 * states the design system names, so the kit can be seen and reviewed on a
 * single render sheet (and walked in the preview). Sample figures are the
 * approved screens' own numbers (Nutrition 3,802 kcal remaining, 228 / 547 /
 * 78 g; "Week 3 of 8"); the logged-day figures are plain arithmetic on those
 * targets, labelled as sample. No coaching engine, no data layer.
 */
import { StyleSheet, View } from 'react-native';
import {
  T, Page, ScreenHeader, CommunityEntry, Eyebrow, SectionHead, Panel, RowLink, PrimaryButton, SecondaryButton,
  TextAction, Ring, SegmentBar, NutritionSummary, MealRow, TabBar, SheetSurface, SheetChoice, SkeletonPage,
  OfflineNotice, Toast, EmptyBlock, AttentionLine, CalmNote, ClampedName, SegmentedSwitch, CountBadge, Dot, pv,
} from './kit';

const EMPTY_MACROS = [
  { key: 'p', label: 'Protein', figures: '0 / 228 g', remaining: '228 g left', value: 0, max: 228 },
  { key: 'c', label: 'Carbs', figures: '0 / 547 g', remaining: '547 g left', value: 0, max: 547 },
  { key: 'f', label: 'Fat', figures: '0 / 78 g', remaining: '78 g left', value: 0, max: 78 },
];
const LOGGED_MACROS = [
  { key: 'p', label: 'Protein', figures: '62 / 228 g', remaining: '166 g left', value: 62, max: 228 },
  { key: 'c', label: 'Carbs', figures: '171 / 547 g', remaining: '376 g left', value: 171, max: 547 },
  { key: 'f', label: 'Fat', figures: '28 / 78 g', remaining: '50 g left', value: 28, max: 78 },
];

function Block({ name, children }) {
  return (
    <View style={styles.block}>
      <T role="detailSmall" tone="muted" style={styles.blockName}>{name}</T>
      {children}
    </View>
  );
}

export default function KitGallery({ onOpenSheet }) {
  return (
    <Page header={<ScreenHeader title="Kit" date="Sample data" trailing={<CommunityEntry unread={3} onPress={() => {}} />} />}>
      <Block name="Buttons: one primary per screen, outlined Scan beside it">
        <View style={styles.buttons}>
          <View style={styles.grow}><PrimaryButton label="Log food" icon="plus" /></View>
          <SecondaryButton label="Scan" icon="scan" style={styles.scan} />
        </View>
        <View style={styles.gap}><PrimaryButton label="Start workout" icon="play" /></View>
        <View style={styles.inline}><TextAction label="Log weight" /><TextAction label="Add food" /></View>
      </Block>

      <Block name="Eyebrow, subject, section head with link">
        <Eyebrow>Next workout</Eyebrow>
        <T role="subject" style={styles.gapSm}>Upper Chest & Arms</T>
        <T role="sub" tone="muted">7 exercises</T>
        <View style={styles.gap}><SectionHead title="Your week" linkLabel="View progress" /></View>
      </Block>

      <Block name="Rings and the week bar (S5 start state on the empty ring)">
        <View style={styles.rings}>
          <Ring value={1} max={4} /><T role="value">1 of 4</T>
          <Ring value={0} max={4} startTick /><T role="value">Nothing logged yet</T>
        </View>
        <T role="detail" tone="muted" style={styles.gapSm}>Week 3 of 8</T>
        <SegmentBar total={8} done={2} />
      </Block>

      <Block name="Grey panel and hairline rows">
        <Panel>
          <RowLink first inPanel leadingIcon="weight" label="Morning weight" detail="Not logged today" trailing={<TextAction label="Log weight" />} />
          <RowLink inPanel leadingIcon="nutrition" label="3,802 kcal remaining" detail="Nutrition" />
        </Panel>
        <View style={styles.gapSm}>
          <RowLink first label="Nutrition trends" />
          <RowLink label="Nutrition settings" />
        </View>
      </Block>

      <Block name="Nutrition summary: empty day (full), then logged day (compact, numbers kept)">
        <NutritionSummary loggedAnything={false} ringValue={0} ringMax={3802} hero="3,802" heroLabel="kcal remaining" sub="0 kcal logged" emptyNote="Nothing logged yet" macros={EMPTY_MACROS} />
        <View style={styles.gap}>
          <NutritionSummary loggedAnything ringValue={1184} ringMax={3802} hero="2,618" heroLabel="kcal remaining" sub="1,184 kcal logged" macros={LOGGED_MACROS} />
        </View>
        <View style={styles.gap}>
          <MealRow first title="Meal 1" detail="440 kcal" actionLabel="Add food" items={[{ name: 'Porridge oats', detail: '320 kcal' }, { name: 'Whey protein', detail: '120 kcal' }]} />
        </View>
      </Block>

      <Block name="Long and look-alike names (two lines, variant shown, full name read out)">
        <ClampedName role="section" name="Upper Body Strength A, long variant with extra volume for week three" siblings={['Upper Body Strength A, long variant with extra volume for week three', 'Upper Body Strength B, long variant with extra volume for week three']} />
        <View style={styles.gapSm} />
        <ClampedName role="section" name="Upper Body Strength B, long variant with extra volume for week three" siblings={['Upper Body Strength A, long variant with extra volume for week three', 'Upper Body Strength B, long variant with extra volume for week three']} />
      </Block>

      <Block name="Community switch and badges (S14)">
        <SegmentedSwitch options={['Feed', 'People', 'Groups', 'You']} value="Groups" onChange={() => {}} dots={{ You: true }} />
        <View style={styles.inline}><CountBadge count={3} /><Dot /></View>
      </Block>

      <Block name="Tab bar: five tabs, Community off the bar">
        <TabBar active="Today" onSelect={() => {}} dots={{ Coach: true }} />
      </Block>

      <Block name="Sheet (named options, S6)">
        <SheetSurface title="Workout options" onClose={onOpenSheet}>
          <SheetChoice first label="View workout" />
          <SheetChoice label="Start a blank workout" />
          <SheetChoice label="Skip this workout" />
        </SheetSurface>
      </Block>

      <Block name="States: loading, offline, failed save, empty, attention, calm">
        <SkeletonPage />
        <OfflineNotice>Offline. Changes are saved on this phone.</OfflineNotice>
        <Toast message="Could not save. We will try again." />
        <EmptyBlock title="Choose your programme" sub="Build a plan or pick one from the library." actionLabel="Choose programme" />
        <View style={styles.gap}><AttentionLine actionLabel="Check in">Weekly check-in due in 5 days.</AttentionLine></View>
        <View style={styles.gap}><CalmNote title="Bodyweight">This figure is not shown while calm mode is on.</CalmNote></View>
      </Block>
    </Page>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 22, paddingTop: 10, borderTopWidth: 1, borderTopColor: pv.color.line },
  blockName: { marginBottom: 10 },
  buttons: { flexDirection: 'row', gap: 8 },
  grow: { flex: 1 },
  scan: { minWidth: 100, flexShrink: 0 },
  inline: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginTop: 8 },
  rings: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  gap: { marginTop: 14 },
  gapSm: { marginTop: 8 },
});
