/**
 * RestAlertOffer (usability round one, 2026-12-20, A3 / U-009)
 *
 * The prompt under the rest panel that asks for the rest alert in context: what it is for, one compact outlined
 * "Turn on alerts" (the only thing that raises the OS prompt) and the cross that puts it away for two weeks. It is
 * the kit's one dismissible prompt (PromptCard), the same panel every other prompt in the app is, so the logger has
 * no loose text or bare links. The screen owns when it is drawn (a rest running, the phone not yet asked, not
 * dismissed in the last 14 days, no keypad) and what the two actions do.
 */
import { View } from 'react-native';
import PromptCard from '../../PromptCard';
import { usePageSide } from '../../Page';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;

export const REST_ALERT_OFFER_TEXT = 'Get an alert when your rest ends, even with the phone locked.';

export default function RestAlertOffer({ onTurnOn, onNotNow }) {
  const side = usePageSide();
  return (
    <View style={{ marginHorizontal: side, marginBottom: pv.space.md }}>
      <PromptCard
        testID="volyume-rest-alert-offer"
        line={REST_ALERT_OFFER_TEXT}
        actionKind="button"
        actionLabel="Turn on alerts"
        actionAccessibilityLabel="Turn on rest alerts"
        actionTestID="volyume-rest-alert-turn-on"
        onAction={onTurnOn}
        onDismiss={onNotNow}
        dismissLabel="Not now, ask again in two weeks"
        dismissTestID="volyume-rest-alert-not-now"
      />
    </View>
  );
}
