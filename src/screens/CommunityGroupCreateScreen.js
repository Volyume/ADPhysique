/**
 * CommunityGroupCreateScreen (community product audit `docs/community-
 * product-audit-2026-09-07/60-DESIGN-PROGRESS-COMMUNITY.md` section 3-4;
 * server contract `community_group_create(_name, _blurb, _access)`;
 * gap-closure `40-GAP-CLOSURE.md` §1 "Group edit" adds edit mode via
 * `community_group_update(_group_id, _name, _blurb, _access)`).
 *
 * Name (<= 40), blurb (<= 140), access chips (Open / Invite only), Create.
 * Minors are refused server-side and this screen never opens for one
 * (fails closed on `me.is_minor` before it is reachable -- see the Hub's
 * "Your groups" chip row and CommunitySearchScreen's group search, the
 * two entry points).
 *
 * Edit mode: `route.params.mode === 'edit'` with `route.params.group`
 * (`{id, name, blurb, access}`, reached from the admin-only "Edit" row on
 * `CommunityGroupScreen`'s MenuSheet). Prefills the same three fields;
 * Save calls `updateGroup` and replaces back to the group instead of
 * creating a new one.
 */

import { useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import Type from '../components/Type';
import { usePageSide } from '../components/Page';
import { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import Button from '../components/Button';
import TextField from '../components/TextField';
import Band, { BandGap, BandBody } from '../components/community/Band';
import SectionHeader from '../components/community/SectionHeader';
import Chip from '../components/Chip';
import { useToast } from '../components/Toast';
import { spacing } from '../styles/theme';
import {
  createGroup, updateGroup, GROUP_NAME_MAX, GROUP_BLURB_MAX, GROUP_ACCESS, GROUP_ACCESS_ORDER,
  GROUP_PURPOSE_LINE,
} from '../lib/community';
import { RESTRICTION_REFUSALS } from '../lib/community/restriction';

const REFUSALS = {
  offline: 'You are offline. Try again when you have a connection.',
  ...RESTRICTION_REFUSALS,
  minor_restricted: 'Groups are not available under 18.',
  invalid_input: 'Check the name and the About line, then try again.',
  rate_limited: 'That is a lot of new groups for one hour. Try again later.',
  not_found: 'This group is no longer available.',
  not_admin: 'Only an admin can edit this group.',
};

export default function CommunityGroupCreateScreen({ navigation, route }) {
  const side = usePageSide();
  const toast = useToast();
  const editing = route?.params?.mode === 'edit';
  const editGroup = editing ? route?.params?.group ?? null : null;
  const [name, setName] = useState(editGroup?.name ?? '');
  const [blurb, setBlurb] = useState(editGroup?.blurb ?? '');
  const [access, setAccess] = useState(editGroup?.access ?? 'open');
  const [busy, setBusy] = useState(false);

  const canSubmit = name.trim().length > 0 && name.trim().length <= GROUP_NAME_MAX && !busy
    && (!editing || !!editGroup?.id);

  async function send() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      if (editing) {
        const group = await updateGroup(editGroup.id, {
          name: name.trim(), blurb: blurb.trim() || null, access,
        });
        toast.show('Group updated.');
        navigation.replace('CommunityGroup', { id: group?.id ?? editGroup.id });
      } else {
        const group = await createGroup({ name: name.trim(), blurb: blurb.trim() || null, access });
        toast.show(`${group.name} created.`);
        navigation.replace('CommunityGroup', { id: group.id });
      }
    } catch (e) {
      const fallback = editing ? 'Could not update that group just now.' : 'Could not create that group just now.';
      toast.show(REFUSALS[e?.code] ?? fallback, { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <CommunityListScreen title={editing ? 'Edit group' : 'New group'}>
      <ScrollView contentContainerStyle={listContent(side)} keyboardShouldPersistTaps="handled">
        {/* Founder order 2026-09-22 item 8 (audit A-13): what a group is
            FOR, in CREATE mode only -- an editor already knows. Plain muted
            copy under the title (F-436), as the approved frame draws it. */}
        {!editing ? <Type role="sub" tone="muted">{GROUP_PURPOSE_LINE}</Type> : null}

        <Band>
          <SectionHeader title="The group" />
          <BandBody>
            <TextField
              label="Group name"
              value={name}
              onChangeText={(v) => setName(v.slice(0, GROUP_NAME_MAX))}
              placeholder="e.g. Monday leg day crew"
              well
              accessibilityLabel="Group name"
            />
            {/* One counter format across the app: "N of MAX" (Compose's). */}
            <Type role="detail" tone="muted" style={styles.counter}>
              {`${name.length} of ${GROUP_NAME_MAX}`}
            </Type>

            <TextField
              label="About this group (optional)"
              value={blurb}
              onChangeText={(v) => setBlurb(v.slice(0, GROUP_BLURB_MAX))}
              placeholder="What is this group about?"
              multiline
              well
              accessibilityLabel="About this group"
            />
            <Type role="detail" tone="muted" style={styles.counter}>
              {`${blurb.length} of ${GROUP_BLURB_MAX}`}
            </Type>
          </BandBody>
        </Band>

        <Band>
          <SectionHeader title="Who can join" />
          <BandBody>
            <View style={styles.chipRow} accessibilityLabel="Access">
              {GROUP_ACCESS_ORDER.map((key) => (
                <Chip
                  key={key}
                  label={GROUP_ACCESS[key]}
                  selected={access === key}
                  accessibilityRole="radio"
                  onPress={() => setAccess(key)}
                />
              ))}
            </View>
            <Type role="sub" tone="muted">
              {access === 'open'
                ? 'Anyone can join straight away.'
                : 'People request to join and an admin approves them.'}
            </Type>
          </BandBody>
        </Band>

        <BandGap />
        <Button
          variant="primary"
          title={editing ? 'Save' : 'Create'}
          disabled={!canSubmit}
          disabledReason="Add a group name to continue"
          loading={busy}
          onPress={send}
          accessibilityLabel={editing ? 'Save group' : 'Create group'}
        />
      </ScrollView>
    </CommunityListScreen>
  );
}

const styles = StyleSheet.create({
  counter: { textAlign: 'right' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
});
