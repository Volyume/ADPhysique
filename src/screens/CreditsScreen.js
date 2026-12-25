/**
 * CreditsScreen
 *
 * Attribution surface required by the licences of the bundled and
 * live food data sources:
 *
 *   - OpenFoodFacts: Open Database License (ODbL) 1.0, requires
 *     attribution and share-alike for derivative works.
 *   - CoFID / McCance and Widdowson's: Open Government Licence v3.0
 *    , requires the verbatim attribution string (line 81 of
 *     FOOD_DATA_STRATEGY_LOCKED.md).
 *   - USDA FoodData Central: U.S. public domain, no attribution
 *     legally required but acknowledged here as a courtesy.
 *
 * Reached from You → Credits. Locked in UI_FLOWS_LOCKED.md lines
 * 205-207.
 */
import {
  StyleSheet, ScrollView, Linking,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SUPPORT_EMAIL } from '../lib/brand';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import Card from '../components/Card';
import { NavRow } from '../components/NavRow';
import { themedStyles } from '../hooks/useThemedStyles';

function openUrl(url) {
  Linking.openURL(url).catch(() => {});
}

export default function CreditsScreen() {
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <PageHeader><BackHeader title="Credits" /></PageHeader>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingHorizontal: t.screenPadding }]}>

        <Text style={styles.intro}>
          The food data Volyume uses comes from open data published by the people and organisations below. Where their licence calls for it, the required attribution is shown verbatim.
        </Text>

        {/* OpenFoodFacts */}
        <Card borderless style={[styles.card, styles.endsInRow]}>
          <Text style={styles.cardTitle}>Open Food Facts</Text>
          <Text style={styles.body}>
            Branded UK food data. Some is stored in Volyume and refreshed weekly. A barcode that is not found there is looked up in Open Food Facts.
          </Text>
          <Text style={styles.attribution}>
            Data licensed under the Open Database License (ODbL) 1.0. Derivative works are licensed under the same terms.
          </Text>
          {/* Design audit r13 R1: the way out to the source is the card's last row, not an outlined button inside it. */}
          <NavRow inPanel label="Open Food Facts website" onPress={() => openUrl('https://world.openfoodfacts.org/')} accessibilityLabel="Open Food Facts website" />
        </Card>

        {/* CoFID */}
        <Card borderless style={[styles.card, styles.endsInRow]}>
          <Text style={styles.cardTitle}>McCance and Widdowson's Composition of Foods (CoFID)</Text>
          <Text style={styles.body}>
            Generic UK foods (raw chicken breast, plain oats, etc.) bundled into Volyume from the 7th edition (2021) dataset published by Public Health England / OHID.
          </Text>
          <Text style={styles.attribution}>
            Contains public sector information licensed under the Open Government Licence v3.0.
          </Text>
          {/* Design audit r13 R1: the way out to the source is the card's last row, not an outlined button inside it. */}
          <NavRow inPanel label="gov.uk · CoFID" onPress={() => openUrl('https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid')} accessibilityLabel="CoFID dataset on gov.uk" />
        </Card>

        {/* USDA */}
        <Card borderless style={[styles.card, styles.endsInRow]}>
          <Text style={styles.cardTitle}>USDA FoodData Central</Text>
          <Text style={styles.body}>
            North-American food data, looked up only when neither the data stored in Volyume nor Open Food Facts has a match. Used for imported items and occasional UK gaps.
          </Text>
          <Text style={styles.attribution}>
            Public domain data published by the U.S. Department of Agriculture, Agricultural Research Service.
          </Text>
          {/* Design audit r13 R1: the way out to the source is the card's last row, not an outlined button inside it. */}
          <NavRow inPanel label="fdc.nal.usda.gov" onPress={() => openUrl('https://fdc.nal.usda.gov/')} accessibilityLabel="USDA FoodData Central website" />
        </Card>

        {/* Design round 4 (2026-12-20, Z-024): the support address is a mail row in its own panel, not bare text. */}
        <Card borderless style={[styles.card, styles.endsInRow]}>
          <Text style={styles.body}>
            Research, design, and code by the Volyume team. Bug reports and missing-product reports are welcome.
          </Text>
          <NavRow inPanel label={SUPPORT_EMAIL} onPress={() => openUrl(`mailto:${SUPPORT_EMAIL}`)} accessibilityLabel={`Email ${SUPPORT_EMAIL}`} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.background },
    scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
    intro: { lineHeight: 22, marginBottom: spacing.lg, color: t.colors.textSecondary, fontSize: t.fontSize.md },
    card: {
      marginBottom: spacing.md,
    },
    endsInRow: { paddingBottom: 0 },
    cardTitle: { marginBottom: spacing.sm, ...t.type.bodyStrong, color: t.colors.textPrimary },
    body: { marginBottom: spacing.sm, ...t.type.bodySm, color: t.colors.textSecondary },
    attribution: { fontStyle: 'italic', marginBottom: spacing.sm, ...t.type.bodySm, color: t.colors.textPrimary },
  });
}


