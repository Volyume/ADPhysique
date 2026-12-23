/**
 * CommunityGymAddScreen (gym database blueprint `docs/gym-database-2026-09-06/
 * 20-BLUEPRINT.md`, "## App"; GD-11).
 *
 * "Can't find your gym? Add it." Name, address line, town, postcode
 * (checked against the UK postcode pattern before it is ever sent to the
 * server), optional website and operator. A duplicate found at
 * submission (GD-06) is offered back rather than silently creating a
 * second row for the same venue: "Use this gym" selects the existing one
 * instead. A genuine new submission is `pending` until a second
 * independent person confirms it or a moderator verifies it (GD-11);
 * this screen selects it immediately for its own submitter and says so
 * in calm, plain terms.
 *
 * Route params:
 *   typed     whatever text was already typed in the search field, so
 *             the name field starts pre-filled rather than empty.
 *   onSelect  optional (venue) callback the caller pushed this route
 *             with, so the picker that opened this can receive the
 *             result directly rather than re-reading navigation state.
 */

import { useState, useRef } from 'react';
import Type from '../components/Type';
import { usePageSide } from '../components/Page';
import { CommunityListScreen, listContent } from '../components/community/CommunityScreen';
import Band, { BandGap, BandBody } from '../components/community/Band';
import SectionHeader from '../components/community/SectionHeader';
import Button from '../components/Button';
import TextField from '../components/TextField';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { spacing } from '../styles/theme';
import { useToast } from '../components/Toast';
import useTheme from '../hooks/useTheme';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import { submit, isFullPostcode, normalisePostcode } from '../lib/gyms';
import { RESTRICTION_REFUSALS } from '../lib/community/restriction';

const NAME_MAX = 80;
const ADDRESS_MAX = 120;
const TOWN_MAX = 60;
const WEBSITE_MAX = 200;
const OPERATOR_MAX = 60;

const REFUSALS = {
  offline: 'You are offline. Try again when you have a connection.',
  ...RESTRICTION_REFUSALS,
  rate_limited: 'That is a lot of new gyms for one day. Try again tomorrow.',
  invalid_postcode: 'Check the postcode, then try again.',
  invalid: 'Check what you have typed, then try again.',
};

export default function CommunityGymAddScreen({ navigation, route }) {
  const t = useTheme();
  const side = usePageSide();
  const toast = useToast();
  const typed = route?.params?.typed ?? '';
  const onSelect = route?.params?.onSelect ?? null;

  // Next on the keyboard walks the form field by field.
  const addressRef = useRef(null);
  const townRef = useRef(null);
  const postcodeRef = useRef(null);
  const websiteRef = useRef(null);
  const operatorRef = useRef(null);
  const [name, setName] = useState(typed);
  const [addressLine, setAddressLine] = useState('');
  const [town, setTown] = useState('');
  const [postcode, setPostcode] = useState('');
  const [website, setWebsite] = useState('');
  const [operator, setOperator] = useState('');
  const [busy, setBusy] = useState(false);
  // { id, displayName } once gyms_submit answers back a duplicate.
  const [duplicate, setDuplicate] = useState(null);

  const dirty = name !== typed || [addressLine, town, postcode, website, operator].some((v) => v.length > 0);
  const { allowLeave } = useUnsavedChangesGuard(navigation, dirty, {
    title: 'Discard this gym?', message: 'The details you typed will not be sent.',
  });

  const postcodeValid = isFullPostcode(postcode);
  const canSubmit = name.trim().length > 0
    && addressLine.trim().length > 0
    && town.trim().length > 0
    && postcodeValid
    && !busy;
  // What the button is waiting for, said under it while it is disabled (F-353, F-439).
  const missing = name.trim().length === 0 ? 'Add a gym name to continue'
    : addressLine.trim().length === 0 ? 'Add the address line to continue'
      : town.trim().length === 0 ? 'Add the town to continue'
        : 'Add a full UK postcode to continue';

  function selectVenue(id) {
    onSelect?.({ id });
    allowLeave();
    navigation.goBack();
  }

  async function send() {
    if (!canSubmit) return;
    setBusy(true);
    setDuplicate(null);
    try {
      const out = await submit({
        name,
        addressLine,
        town,
        postcode: normalisePostcode(postcode) ?? postcode,
        website: website.trim() || null,
        operator: operator.trim() || null,
      });
      if (out.duplicate) {
        setDuplicate({ id: out.id, displayName: out.displayName });
        return;
      }
      toast.show('Added. It shows for everyone once a second person confirms it.');
      selectVenue(out.id);
    } catch (e) {
      toast.show(REFUSALS[e?.code] ?? 'Could not add that gym just now.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <CommunityListScreen title="Add your gym">
      {/* Keeps the focused field above the keyboard, the last two optional boxes included. */}
      <KeyboardAwareScrollView contentContainerStyle={listContent(side)} keyboardShouldPersistTaps="handled" bottomOffset={spacing.lg}>
        {duplicate ? (
          <Band>
            <SectionHeader title="Already in the directory" />
            <BandBody>
              <Type role="labelStrong">{`Did you mean ${duplicate.displayName}?`}</Type>
              <Type role="sub" tone="muted">This looks like a gym already in the directory.</Type>
            </BandBody>
          </Band>
        ) : (
          <>
            {/* Plain copy on the page, not a card (F-439). Same meaning as before:
                only the person who added it sees it until it is confirmed. */}
            <Type role="sub" tone="muted">
              When you add a gym, only you can see it at first. It shows for everyone once a
              second person confirms it, or a moderator verifies it.
            </Type>

            {/* Design round 6 (V6-001, 2026-12-20): each labelled field group is a heading over ONE filled panel. */}
            <SectionHeader title="The gym" />
            <Band form>
              <BandBody>
                <TextField
                  label="Gym name"
                  size="sm"
                  well
                  value={name}
                  onChangeText={(v) => setName(v.slice(0, NAME_MAX))}
                  maxLength={NAME_MAX}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => addressRef.current?.focus()}
                  accessibilityLabel="Gym name"
                />
                <TextField
                  label="Address line"
                  size="sm"
                  well
                  value={addressLine}
                  ref={addressRef}
                  onChangeText={(v) => setAddressLine(v.slice(0, ADDRESS_MAX))}
                  maxLength={ADDRESS_MAX}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => townRef.current?.focus()}
                  accessibilityLabel="Address line"
                />
                <TextField
                  label="Town"
                  size="sm"
                  well
                  value={town}
                  ref={townRef}
                  onChangeText={(v) => setTown(v.slice(0, TOWN_MAX))}
                  maxLength={TOWN_MAX}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => postcodeRef.current?.focus()}
                  accessibilityLabel="Town"
                />
                <TextField
                  label="Postcode"
                  size="sm"
                  well
                  value={postcode}
                  ref={postcodeRef}
                  onChangeText={(v) => setPostcode(v.toUpperCase())}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => websiteRef.current?.focus()}
                  autoCapitalize="characters"
                  accessibilityLabel="Postcode"
                />
                {postcode.trim().length > 0 && !postcodeValid ? (
                  <Type role="detail" style={{ color: t.colors.error }}>
                    That does not look like a UK postcode.
                  </Type>
                ) : null}
              </BandBody>
            </Band>

            {/* "Optional" is said once, by the section; the fields do not repeat it (F-439). */}
            <SectionHeader title="Optional" />
            <Band form>
              <BandBody>
                <TextField
                  ref={websiteRef}
                  label="Website"
                  size="sm"
                  well
                  value={website}
                  onChangeText={(v) => setWebsite(v.slice(0, WEBSITE_MAX))}
                  maxLength={WEBSITE_MAX}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => operatorRef.current?.focus()}
                  keyboardType="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel="Website"
                />
                <TextField
                  label="Gym company"
                  size="sm"
                  well
                  value={operator}
                  ref={operatorRef}
                  onChangeText={(v) => setOperator(v.slice(0, OPERATOR_MAX))}
                  maxLength={OPERATOR_MAX}
                  accessibilityLabel="Gym company"
                />
              </BandBody>
            </Band>
          </>
        )}

        {/* The screen's one main button: "Use this gym" when the gym is already
            in the directory, otherwise "Add gym". */}
        <BandGap />
        <Button
          variant="primary"
          title={duplicate ? 'Use this gym' : 'Add gym'}
          disabled={duplicate ? false : !canSubmit}
          disabledReason={duplicate ? undefined : missing}
          loading={busy}
          onPress={duplicate ? () => selectVenue(duplicate.id) : send}
          accessibilityLabel={duplicate ? `Use ${duplicate.displayName}` : 'Add this gym'}
        />
        {duplicate ? (
          <Button
            variant="secondary"
            title="Add it anyway"
            onPress={() => setDuplicate(null)}
            accessibilityLabel="Add a new gym anyway"
          />
        ) : null}
      </KeyboardAwareScrollView>
    </CommunityListScreen>
  );
}
