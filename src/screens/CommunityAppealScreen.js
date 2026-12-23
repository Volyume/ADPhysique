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
import { Linking, View, StyleSheet } from 'react-native';
import { spacing } from '../styles/theme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { WORD_JOINER } from '../lib/displayFormat';
import EntryRow from '../components/community/EntryRow';
import Type from '../components/Type';
import { useToast } from '../components/Toast';
import Button from '../components/Button';
import CommunityScreen from '../components/community/CommunityScreen';
import EmptyState, { COMMUNITY_SAFE_LINE, COMMUNITY_OFFLINE_TITLE } from '../components/community/QuietEmpty';
import { Skeleton } from '../components/Skeleton';
import Band, { BandBody, BandGap } from '../components/community/Band';
import SectionHeader from '../components/community/SectionHeader';
import { myStatus, isModeratedStatus, REPORT_REASONS } from '../lib/community';
import { COMMUNITY_RULES_TEXT } from './CommunityRulesScreen';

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
    failed: 'Could not load your account status',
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

// R2-7: Text breaks a web address after each dot at large text (displayFormat.breakAtDots); a word joiner (zero width, no break either
// side) after each dot keeps this one address whole. The spoken label and the mailto: link use the plain address.
const unbroken = (a) => a.replace(/\./g, `.${WORD_JOINER}`);

export default function CommunityAppealScreen({ navigation }) {
  const t = COMMUNITY_APPEAL_TEXT;
  const address = COMMUNITY_RULES_TEXT.contact.address;
  const [status, setStatus] = useState(null);
  // What is said about the account is said only from a status really read.
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const toast = useToast();
  const stackAtLargeText = useStackAtLargeText();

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
    setError(null);
    myStatus({ throwOnError: true })
      .then((s) => { if (alive) setStatus(s); })
      // The template just has no decision line; the page says the read failed.
      .catch((e) => { if (alive) setError(e?.code ?? 'unavailable'); });
    return () => { alive = false; };
  }, [attempt]);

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
        {error ? (
          <EmptyState
            title={error === 'offline' ? COMMUNITY_OFFLINE_TITLE : t.decision.failed}
            text={COMMUNITY_SAFE_LINE}
            actionLabel="Try again"
            onAction={() => setAttempt((n) => n + 1)}
            actionAccessibilityLabel="Try loading your account status again"
          />
        ) : !status ? (
          <BandBody>
            <Skeleton width="80%" />
          </BandBody>
        ) : (
          <BandBody>
            <Type role="sub" tone="muted">
              {moderated ? (status.status === 'suspended' ? t.decision.suspended : t.decision.restricted) : t.decision.none}
            </Type>
            {reason ? <Type role="sub" tone="muted">{`${t.decision.reason} ${reason}.`}</Type> : null}
          </BandBody>
        )}
      </Band>

      <Band>
        <SectionHeader title={t.include.heading} />
        <BandBody>
          <Type role="sub" tone="muted">{t.include.body}</Type>
          {/* R2-7 (usability round one): the button sits one section gap (16) under the paragraph, not the 8 of a body's own rhythm. */}
          <View style={styles.action}>
            <Button
              title={t.action}
              onPress={openAppeal}
              accessibilityLabel={t.action}
              accessibilityHint={t.actionHint}
            />
          </View>
        </BandBody>
      </Band>
      <BandGap />

      {/* Design round 4 (2026-12-20, Z-011): the address is a row of a panel with a mail glyph, not bare underlined text. */}
      <Band panel>
        <EntryRow
          first
          // R2-7: at large text the glyph gives its width to the address, so the address stays whole on its own line.
          icon={stackAtLargeText ? undefined : 'mail-outline'}
          // R2-7: the address is the row's own second line, so it is never broken inside by the title's wrap.
          title="Write to us"
          subtitle={unbroken(address)}
          onPress={() => Linking.openURL(`mailto:${address}`).catch(() => toast.show(t.mailFailed(address), { variant: 'error' }))}
          accessibilityLabel={`Write to ${address}`}
        />
      </Band>
      <BandGap />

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
  action: { marginTop: spacing.sm },
});
