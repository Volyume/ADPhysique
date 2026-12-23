/**
 * MessageComposer — the field that writes one message (discovery
 * blueprint section 2; SD-21).
 *
 * The field starts EMPTY, always. The placeholder is a prompt, not a
 * draft: opening a conversation from someone's post suggests what to
 * ask ("Say something about this session"), and the person writes their
 * own words. Nothing is ever pre-written or sent on anyone's behalf.
 *
 * The counter appears only near the ceiling. A character count sitting
 * on screen from the first letter reads as a limit being policed; at
 * 900 of 1,000 it is simply useful.
 *
 * D221 V9 (lane 2B): the field is a well on a `surface` band.
 *
 * Props:
 *   placeholder  from `placeholderFor(ref)` in the client library
 *   onSend       (body: string) => Promise<boolean>, true clears the field
 *   disabled     the thread cannot take a message just now
 *   maxLength    the ceiling; defaults to the DM ceiling, a group chat passes 500
 */

import { useContext, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Button from '../Button';
import ComposerInput from './ComposerInput';
import useTheme from '../../hooks/useTheme';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import { PageSideContext } from '../Page';
import { spacing, radius } from '../../styles/theme';
import { touchTarget } from '../../styles/layout';
import { MESSAGE_MAX } from '../../lib/community';
import useThreadDraft from './drafts';

/** The count appears here, and not before. */
export const MESSAGE_COUNTER_FROM = 900;

export default function MessageComposer({
  placeholder = 'Write a message', onSend, disabled = false, maxLength = MESSAGE_MAX, draftKey,
}) {
  const t = useTheme();
  // Round 4 (Q-008): at large text the field is a few words wide, so a long prompt falls back to "Message" and Send is 56 high.
  const large = useStackAtLargeText();
  const drawnPlaceholder = large && String(placeholder).length > 14 ? 'Message' : placeholder;
  // Inside the kit page the composer takes the page side; outside it keeps its own gutter.
  const pageSide = useContext(PageSideContext);
  const [body, setBody, sent] = useThreadDraft(draftKey);
  const [sending, setSending] = useState(false);
  const trimmed = body.trim();
  const showCount = body.length >= Math.min(MESSAGE_COUNTER_FROM, Math.floor(maxLength * 0.9));

  async function send() {
    if (!trimmed || sending || disabled) return;
    setSending(true);
    let ok = false;
    try {
      ok = await onSend?.(trimmed);
    } finally {
      setSending(false);
    }
    if (ok) sent(trimmed);
  }

  return (
    <View style={[styles.composer, {
      borderTopColor: t.colors.borderSubtle, backgroundColor: t.colors.background, paddingHorizontal: pageSide ?? t.screenPadding,
    }]}
    >
      <View style={styles.field}>
        <ComposerInput
          well
          value={body}
          onChangeText={(v) => setBody(v.slice(0, maxLength))}
          placeholder={drawnPlaceholder}
          maxLength={maxLength}
          minHeight={touchTarget.minimum}
          editable={!disabled}
          accessibilityLabel="Message"
        />
        {showCount ? (
          <Type role="detail" tone="muted" style={styles.count}>
            {`${body.length} of ${maxLength}`}
          </Type>
        ) : null}
      </View>
      {/* sweep-allow disabled-no-reason: Send is dimmed while the field above it is empty, which is the reason, in view */}
      {/* Design audit 2026-12-19 (#82): Send is the field's height (48), not a 36 px compact beside a 50 px well. */}
      {/* Design round 6 (V6-008 / X-038, 2026-12-20): the field and Send read as one control: Send is the kit primary button at the
          field's height (48) and corner (the well's radius), with the kit's own disabled treatment while the field is empty,
          where round 4 swapped it between an outline and a fill. */}
      <Button
        variant="primary"

        title="Send"
        fullWidth={false}
        style={[styles.send, large && styles.sendLarge]}
        onPress={send}
        disabled={!trimmed || disabled}
        loading={sending}
        accessibilityLabel="Send message"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  field: { flex: 1, gap: spacing.xxs },
  // Round 7 (V7-007, 2026-12-20): the well draws its 1 px edge round its 48 dp input, so the field is 50; Send is 50 too (same height and radius).
  send: { minHeight: touchTarget.minimum + 2 * spacing.hair, borderRadius: radius.md },
  // Round 5 (LQ-003, Q-008): at large text Send stretches to the field's height, so the pair is one block, not a 65 dp
  // button beside a 97 dp well.
  sendLarge: { minHeight: 56, alignSelf: 'stretch' },
  count: { textAlign: 'right' },
});
