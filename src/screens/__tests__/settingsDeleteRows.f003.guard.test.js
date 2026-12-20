/**
 * F-003 (LOC-870 piece 13): "Delete account" (Account) and "Delete account and
 * withdraw consent" (Privacy and legal) run the same wipe, so each row says
 * plainly that it does the same thing and where the other one is. Both rows
 * open the one hook (useAccountActions) whose dialogs are pinned behaviourally
 * in hooks/__tests__/useAccountActions.deviceOnlyMedia.test.js; this guard pins
 * only the words and the wiring on the two rows, so neither can drift back to
 * describing a separate action.
 */
import fs from 'fs';
import path from 'path';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8').replace(/\s+/g, ' ');
const ACCOUNT = read('screens/SettingsAccountScreen.js');
const PRIVACY = read('screens/SettingsPrivacyScreen.js');

describe('the two delete rows say they are the same action and point at each other', () => {
  test('Account: Delete account names Privacy and legal as the other door', () => {
    expect(ACCOUNT).toMatch(/sub="Permanently removes your account, app data and Community profile\. Withdrawing consent in Privacy and legal does the same\."/);
    expect(ACCOUNT).toMatch(/onPress=\{deletingAccount \|\| backingUp \? undefined : handleDeleteAccount\}/);
  });

  test('Privacy: the withdraw row names Delete account in Account as the same action', () => {
    // Re-pinned 2026-12-20: founder-approved presentation change (shorter row text and a reordered label; same action).
    expect(PRIVACY).toMatch(/label=\{healthConsent === true \? 'Withdraw consent and delete account'/);
    expect(PRIVACY).toMatch(/'Withdraws health-data consent and permanently deletes your account, cloud data and local data\.'/);
    // The wipe behind it is unchanged: still the one hook, still only when consent is held.
    expect(PRIVACY).toMatch(/onPress=\{healthConsent === true && !withdrawing \? handleWithdrawConsent : undefined\}/);
  });

  test('neither row line uses an em dash', () => {
    expect(ACCOUNT + PRIVACY).not.toMatch(/—/);
  });
});
