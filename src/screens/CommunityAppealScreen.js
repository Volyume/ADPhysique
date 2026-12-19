/**
 * CommunityAppealScreen (LOC-1024, LOC-855 piece 20b, p12; register F-359)
 *
 * The in-app route to ask for a moderation decision to be looked at again. Before this
 * there was no appeal or statement-of-reasons surface: a person whose post was hidden or
 * whose access was restricted could read the rules and nothing more.
 *
 * What it does: shows the reason the app already holds for the person's own account
 * (`community_my_status`, the same read the Hub notice uses), says what to put in an
 * appeal, and opens a message to the published contact address with the decision and a
 * short template filled in. Nothing is sent from here and no new table, column or
 * function is involved: the appeal is a message the person writes and sends themselves.
 *
 * Reached from the Hub notice on a restricted or suspended account and from the contact
 * section of the Community rules.
 */
import { useEffect, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import Press from '../components/Press';
import EntryRow from '../components/community/EntryRow';
import Type from '../components/Type';
import { useToast } from '../components/Toast';
import Button from '../components/Button';
import CommunityScreen from '../components/community/CommunityScreen';
import Band, { BandBody } from '../components/community/Band';
import SectionHeader from '../components/community/SectionHeader';
import { myStatus, isModeratedStatus, REPORT_REASONS } from '../lib/community';
import { COMMUNITY_RULES_TEXT } from './CommunityRulesScreen';
import { breakAtDots } from '../lib/displayFormat';

export const COMMUNITY_APPEAL_TEXT = Object.freeze({
  title: 'Ask us to look again',
  intro:
    'If a moderator hid your post, restricted your account or suspended it, '
    + 'and you think that was a mistake, you can ask us to look at the decision again.',
  decision: {
    heading: 'The decision on your account',
    restricted: 'Some of your Community access is restricted.',
    suspended: 'Your Community access is suspended.',
    none: 'Nothing on your Community account is restricted right now. If a post or comment of yours was removed, you can still ask us to look at it.',
    reason: 'Reason given:',
  },
  include: {
    heading: 'What to include',
    body: 'Say what happened, which post or comment it was if you know, and why you think the decision should change. One message is enough.',
  },
  action: 'Write your appeal',
  actionHint: 'Opens a message to support with the decision and a short template filled in.',
  rules: 'Read the Community rules',
  mailFailed: (address) => `Could not open your mail app. You can write to ${address} instead.`,
  subject: 'Community decision appeal',
});

/** The text the appeal message starts with: the decision on record, then what to fill in. */
export function appealBody(status) {
  const t = COMMUNITY_APPEAL_TEXT;
  const lines = [];
  if (isModeratedStatus(status?.status)) {
    lines.push(`Decision on my account: ${status.status === 'suspended' ? 'suspended' : 'restricted'}.`);
    if (status.reason_class && REPORT_REASONS[status.reason_class]) lines.push(`${t.decision.reason} ${REPORT_REASONS[status.reason_class]}.`);
  }
  lines.push('', 'What happened:', '', '', 'Why I think the decision should change:', '', '');
  return lines.join('\n');
}

export function appealUrl(address, status) {
  const t = COMMUNITY_APPEAL_TEXT;
  return `mailto:${address}?subject=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(appealBody(status))}`;
}

export default function CommunityAppealScreen({ navigation }) {
  const t = COMMUNITY_APPEAL_TEXT;
  const address = COMMUNITY_RULES_TEXT.contact.address;
  const [status, setStatus] = useState(null);
  const toast = useToast();

  // CLAUDE.md section 3: a failure the person can see gets a calm toast. With no mail app the button would otherwise do
  // nothing and say nothing; the address printed under it is the way out, so the toast points to it.
  async function openAppeal() {
    try {
      await Linking.openURL(appealUrl(address, status));
    } catch (_) {
      toast.show(t.mailFailed(address), { variant: 'error' });
    }
  }

  useEffect(() => {
    let alive = true;
    myStatus().then((s) => { if (alive) setStatus(s); }).catch(() => { /* best effort: the template just has no decision line */ });
    return () => { alive = false; };
  }, []);

  const moderated = isModeratedStatus(status?.status);
  const reason = moderated && status.reason_class ? REPORT_REASONS[status.reason_class] : null;

  return (
    <CommunityScreen title={t.title} onBack={() => navigation?.goBack?.()} testID="community-appeal">
      <Band>
        <BandBody>
          <Type role="body">{t.intro}</Type>
        </BandBody>
      </Band>

      <Band>
        <SectionHeader title={t.decision.heading} />
        <BandBody>
          <Type role="sub" tone="muted">
            {moderated ? (status.status === 'suspended' ? t.decision.suspended : t.decision.restricted) : t.decision.none}
          </Type>
          {reason ? <Type role="sub" tone="muted">{`${t.decision.reason} ${reason}.`}</Type> : null}
        </BandBody>
      </Band>

      <Band>
        <SectionHeader title={t.include.heading} />
        <BandBody>
          <Type role="sub" tone="muted">{t.include.body}</Type>
          <Button
            title={t.action}
            onPress={openAppeal}
            accessibilityLabel={t.action}
            accessibilityHint={t.actionHint}
          />
          {/* Design audit r13 V-141: the address is a link, not plain text. */}
          <Press
            label={`Write to ${address}`}
            accessibilityRole="link"
            onPress={() => Linking.openURL(`mailto:${address}`).catch(() => toast.show(t.mailFailed(address), { variant: 'error' }))}
            style={styles.addressLink}
          >
            <Type role="detail" style={styles.addressText}>{breakAtDots(address)}</Type>
          </Press>
        </BandBody>
      </Band>

      {/* The way on to the rules is a row of a panel, not a bare text button. */}
      <Band panel>
        <EntryRow
          first
          title={t.rules}
          onPress={() => navigation?.navigate?.('CommunityRules')}
          accessibilityLabel={t.rules}
        />
      </Band>
    </CommunityScreen>
  );
}

const styles = StyleSheet.create({
  addressLink: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center' },
  addressText: { textDecorationLine: 'underline' },
});
