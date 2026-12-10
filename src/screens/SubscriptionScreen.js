/**
 * SubscriptionScreen
 *
 * DORMANT SINCE D137 (F-396): Volyume is fully free (CLAUDE.md section 1), so this
 * file is not registered in any navigator and nothing reaches it at runtime.
 * It stays on disk on purpose: re-arming monetisation is a deliberate two-step
 * (flip FULL_ACCESS_FOR_ALL and re-register the billing surfaces). Do not delete
 * it or design against it.
 *
 * Reached from You > Subscription. Surfaces current tier + cascade
 * stage + locked-in price + days remaining + manage CTAs.
 *
 * Locked in UI_FLOWS_LOCKED.md line 195 and
 * SUBSCRIPTION_AND_PAYMENT_LOCKED.md lines 143-162 (cancellation flow)
 * and 328-333 (restore purchases).
 *
 * Reads the locally-synced users_profile mirror (trial_state,
 * locked_in_price_tier, complete_trial_ends_at, pro_trial_ends_at).
 */
import { useState, useCallback, useMemo } from 'react';
import { View, StyleSheet, ScrollView, Platform, Linking } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, fontSize, fontWeight, type, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import Button from '../components/Button';
import Card from '../components/Card';
import CancelReasonSheet from '../components/CancelReasonSheet';
import TierComparisonStrip from '../components/TierComparisonStrip';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../components/Toast';
import { isPaidTier } from '../lib/proGate';
import * as cascade from '../lib/payments/cascade';
import { restorePurchases } from '../lib/payments/restore';
import { skuFor } from '../lib/payments/catalogue';
import { usePlayPrices } from '../lib/payments/usePlayPrices';
import { logError, logInfo } from '../lib/errorLog';
import { audit } from '../lib/observability';
import { storeName } from '../lib/storeName';
import { DOT_JOIN } from '../lib/format';

const STAGE_LABEL = {
  unstarted:       'Not started',
  pro_trial:       'Pro trial',
  paid:            'Paid',
  free:            'Free',
};

export default function SubscriptionScreen({ navigation, route }) {
  const toast = useToast();
  const { userProfile, billingPeriod, storeTier, userId } = useAppStore(useShallow((s) => ({
    userProfile: s.userProfile,
    billingPeriod: s.billingPeriod,
    storeTier: s.tier,
    userId: s.user?.id,
  })));

  // CP-10 batch G lane 1 (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // M-1 (audit): resolve the Pro/Free value from store.tier, the same source
  // every feature gate uses, so this screen can't disagree with the gates.
  // stage / daysRemaining stay derived from trial_state (trial-progress display,
  // not an entitlement gate). isPaidTier(userProfile) is the fallback before the
  // store tier has been hydrated.
  const tier = storeTier ?? isPaidTier(userProfile);
  const stage = cascade.stageOf(userProfile);
  const daysLeft = cascade.daysRemaining(userProfile);
  // Flat pricing (2026-06-06): no more pricing windows. The billing period
  // (monthly/annual) is set by the Play webhook on purchase and read here
  // via refreshTierFromCloud -> store.billingPeriod. Null/unknown shows the
  // monthly price. Only show a price once the user is actually paying.
  const period = billingPeriod === 'annual' ? 'annual' : 'monthly';
  const currentSku = stage === 'paid' ? skuFor('pro', period) : null;
  // C-2: localised store price, catalogue text as the pre-load fallback.
  const priceFor = usePlayPrices();
  const platformStore = storeName();

  const [busy, setBusy] = useState(false);
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false);

  const handleCancel = useCallback(() => {
    // COMP-025-A: one optional reason question before the store handoff,
    // replacing the bare confirm alert. The sheet never gates the exit.
    setCancelSheetVisible(true);
  }, []);

  const handleStoreHandoff = useCallback(() => {
    // Apple + Google both require their own UI for actual cancellation.
    // We can't cancel server-side.
    const url = Platform.OS === 'ios'
      ? 'itms-apps://apps.apple.com/account/subscriptions'
      : 'https://play.google.com/store/account/subscriptions';
    Linking.openURL(url).catch((e) => {
      logError('Subscription.openCancelUrl', e);
      toast.show("Couldn't open subscription settings", { variant: 'error' });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRestore = useCallback(async () => {
    audit('subscription.restore.tap');
    setBusy(true);
    try {
      const result = await restorePurchases({
        currentTrialState: userProfile?.trialState ?? userProfile?.trial_state ?? null,
      });
      if (!result.ok) {
        toast.show(
          result.error === 'no_client'
            ? 'Cloud unavailable, try again later'
            : 'Could not restore, try again',
          { variant: 'error' },
        );
      } else if (!result.tier) {
        toast.show('No active subscription on this account', { variant: 'info' });
      } else if (result.alreadyCurrent) {
        toast.show(`Your ${result.tier} subscription is already active`, { variant: 'info' });
      } else {
        logInfo('Subscription.restored', `tier=${result.tier}`);
        toast.show(`${result.tier} subscription restored`, { variant: 'success' });
      }
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile]);

  const handleUpgrade = useCallback(() => {
    audit('subscription.upgrade.tap', { from: 'subscription_screen' });
    // A user mid pro-trial taps "Stay on Pro" to lock in, which is the
    // day14 purchase gate. A free / never-started user is going Pro for the
    // first time: send them through ProUpgrade, which starts the 14-day
    // cardless trial and routes into the full Pro setup, rather than the
    // CascadeGate purchase sheet (which would charge them and skip setup).
    if (stage === 'pro_trial') {
      navigation?.navigate?.('CascadeGate', { variant: 'day14', period });
    } else {
      // COMP-025-B: carry the win-back arrival through so the resubscribe
      // prefers the win-back Play offer (inert when none is configured).
      navigation?.navigate?.('ProUpgrade', { fromWinback: !!route?.params?.fromWinback });
    }
  }, [navigation, period, stage, route]);

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <BackHeader title="Subscription" />

      <ScrollView contentContainerStyle={styles.scroll}>

        {/* Current state card */}
        <Card borderless style={styles.card}>
          <Text style={[styles.cardLabel, live.cardLabel]}>Your plan</Text>
          <Text style={[styles.cardValue, live.cardValue]}>
            {tier === 'pro' ? 'Pro' : 'Free'}
          </Text>
          <Text style={[styles.cardSub, live.cardSub]}>
            {STAGE_LABEL[stage] ?? '-'}
            {daysLeft != null ? `${DOT_JOIN}${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining` : ''}
          </Text>
        </Card>

        {/* Item 11 (campaign 2026-07-10): Paywall/ProUpgrade already show the
            Free-vs-Pro comparison strip; Subscription showed only a bare
            "Upgrade" button to a free/lapsed viewer. Display only -- reuses
            the existing `tier` read above (proGate/store.tier, unchanged),
            no purchase/restore/entitlement logic touched. Never shown to a
            Pro viewer, who already has everything the strip is selling. */}
        {tier !== 'pro' ? (
          <View style={styles.comparisonWrap}>
            <TierComparisonStrip pricingWindow={period} highlighted="pro" />
          </View>
        ) : null}

        {currentSku ? (
          <Card borderless style={styles.card}>
            <Text style={[styles.cardLabel, live.cardLabel]}>Price</Text>
            {/* PLAY-002: the store's localised price, or a short placeholder
                until the active store responds. Never a hardcoded fallback. */}
            <Text style={[styles.cardValue, live.cardValue]}>{priceFor('pro', period) ?? '...'}</Text>
            <Text style={[styles.cardSub, live.cardSub]}>
              {period === 'annual' ? 'Billed yearly' : 'Billed monthly'}
            </Text>
          </Card>
        ) : null}

        {/* Manage actions */}
        <View style={styles.actionGroup}>
          {tier === 'free' || stage === 'pro_trial' ? (
            <Button
              title={tier === 'free' ? 'Upgrade' : 'Stay on Pro'}
              size="lg"
              onPress={handleUpgrade}
            />
          ) : null}

          <Button
            title="Restore purchases"
            variant="secondary"
            loading={busy}
            onPress={handleRestore}
          />

          {tier === 'pro' ? (
            <Button
              title="Cancel subscription"
              variant="tertiary"
              textStyle={{ color: t.colors.error }}
              onPress={handleCancel}
            />
          ) : null}
        </View>

        <Text style={[styles.footnote, live.footnote]}>
          Billing is handled by {platformStore}.
          To change your payment method or cancel, open subscription settings in
          {` ${platformStore}`}.
        </Text>
      </ScrollView>

      <CancelReasonSheet
        visible={cancelSheetVisible}
        onClose={() => setCancelSheetVisible(false)}
        onStoreHandoff={handleStoreHandoff}
        storeLabel={platformStore}
        userId={userId}
        surface="pre_store_handoff"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  card: {
    marginBottom: spacing.md,
  },
  comparisonWrap: {
    marginBottom: spacing.md,
  },
  cardLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    marginBottom: spacing.xs,
  },
  cardValue: {
    color: colors.textPrimary,
    fontSize: fontSize.xxl,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    marginBottom: spacing.xs,
  },
  cardSub: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  actionGroup: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  footnote: {
    ...type.bodySm,
    color: colors.textMuted,
    marginTop: spacing.xl,
  },
});

// CP-10 batch G lane 1 (2026-07-11): the frozen `styles` block above stays
// byte-identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (padding/margin/gap, no token) and fontWeight (not part of
// useTheme()'s shape) are correctly omitted. Cancel-subscription flow,
// restore flow and every price/product read are untouched -- colours only.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    cardLabel: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    cardValue: { color: t.colors.textPrimary, fontSize: t.fontSize.xxl },
    cardSub: { color: t.colors.textSecondary, fontSize: t.fontSize.sm },
    footnote: { ...t.type.bodySm, color: t.colors.textMuted },
  };
}
