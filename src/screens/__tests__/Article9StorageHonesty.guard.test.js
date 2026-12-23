/**
 * The Article 9 consent gate does not claim encryption the app knows it has not
 * got (adversarial audit 2026-08-26, finding 10).
 *
 * WHAT WAS WRONG. The consent screen stated, unconditionally, that health data
 * lives "on your phone, in encrypted local storage". The database does not
 * always get to be encrypted: dbCrypto opens it plaintext, deliberately, when
 * SQLCipher is unavailable, when the key cannot be read, or when the
 * plaintext-to-encrypted migration fails (F-002). That fallback is the right
 * call and is not changed here, because bricking the app or losing someone's
 * training history would be worse than the weaker protection.
 *
 * The defect was that the app already KNEW. isLocalDbEncrypted() was written
 * for exactly this, its own comment saying "a surface can read
 * isLocalDbEncrypted() to keep privacy copy honest", and it had no callers at
 * all. So the one screen where accuracy is legally load-bearing carried on
 * making a claim the code could already contradict.
 *
 * WHAT IS DELIBERATELY NOT CHANGED. The gate itself: same position in the flow,
 * same un-skippable structure, same explicit act of agreeing (a tick box until
 * the founder's ruling D257, 2026-12-23; since then the button "Agree and
 * continue" under the agreement sentence), same withdrawal notice. Only the
 * storage sentence varies, and only when the answer is a definite false. This
 * strengthens the gate rather than weakening it, which is the direction
 * Section 2 requires.
 */

const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(
  path.join(__dirname, '..', 'Article9ConsentScreen.js'), 'utf8',
);
const code = SRC.split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');

describe('the screen reads the real encryption state', () => {
  test('it imports isLocalDbEncrypted', () => {
    expect(code).toMatch(/import \{ isLocalDbEncrypted \} from '\.\.\/lib\/database'/);
  });

  test('it actually calls it, rather than importing and ignoring it', () => {
    // The whole defect was an unused reporter. An unused import would be the
    // same bug with extra steps.
    expect(code).toMatch(/const dbEncrypted = isLocalDbEncrypted\(\);/);
  });

  test('the storage bullet is derived, not a hard-coded string', () => {
    expect(code).toMatch(/storageLine,/);
    expect(code).not.toMatch(/'On your phone, in encrypted local storage\. Progress photo image files stay on this device unless you choose to share or export them',/);
  });
});

describe('only a definite false changes what the user is told', () => {
  test('the test is === false, not falsy', () => {
    // null means the database has not been opened yet, which is not the same
    // as "not encrypted". A falsy check would show the weaker copy to everyone
    // who reaches this screen before the database opens.
    expect(code).toMatch(/dbEncrypted === false/);
    expect(code).not.toMatch(/!dbEncrypted\s*\?/);
  });

  test('the encrypted wording is unchanged for the normal case', () => {
    expect(code).toMatch(/On your phone, in encrypted local storage\./);
  });

  test('the progress-photo sentence stays contiguous in the source', () => {
    // privacyTruth.guard.test.js reads this file as text and checks for that
    // exact sentence. Splitting it across a string concatenation broke that
    // privacy invariant, which is precisely the kind of thing it exists to
    // catch, so the shape is pinned here too rather than only there.
    expect(code).toMatch(/const PHOTO_SENTENCE = 'Progress photo image files stay on this device unless you choose to share or export them';/);
  });
});

describe('the plaintext wording is accurate and calm', () => {
  const fallback = code.slice(code.indexOf('dbEncrypted === false'), code.indexOf('storageLine,'));

  test('it does not claim the encryption layer it has not got', () => {
    const firstBranch = fallback.slice(0, fallback.indexOf(': '));
    expect(firstBranch).not.toMatch(/in encrypted local storage/);
  });

  const assembled = fallback;

  test('it says what IS protecting the data, not just what is not', () => {
    // "Not encrypted" alone would frighten someone without telling them
    // anything useful. Device-level protection is still real protection.
    expect(assembled).toMatch(/device's own security/);
  });

  test('it keeps the progress-photo sentence, which is true either way', () => {
    // Interpolated from PHOTO_SENTENCE, so both branches carry it by
    // construction; that constant's own text is pinned above.
    expect(assembled).toMatch(/\$\{PHOTO_SENTENCE\}/);
    const branches = assembled.split(': `');
    expect(branches).toHaveLength(2);
    expect(branches.every((b) => b.includes('${PHOTO_SENTENCE}'))).toBe(true);
  });

  test('it stays in the coaching voice: no alarm, no blame, no jargon', () => {
    expect(fallback).not.toMatch(/\b(WARNING|Error|failed|insecure|unsafe|vulnerable|at risk)\b/i);
    // British English, and no em dash in user-facing copy (lint enforces the
    // second, asserted here so this file's own copy is covered too).
    expect(fallback).not.toMatch(/—/);
  });
});

describe('the gate itself is untouched', () => {
  // Re-pinned 2026-12-23 (founder ruling D257): the tick box is gone. Consent is still an explicit act, now the
  // tap on a button whose own words say "Agree", drawn directly under the agreement sentence. A bare
  // "Continue" would not be an express statement of consent, so this pins the words as well as the control.
  test('consent is still an explicit act: a button that says Agree, under the agreement sentence', () => {
    const footer = code.slice(code.indexOf('</ScrollView>'));
    expect(footer.length).toBeGreaterThan(0);
    const sentence = footer.indexOf('I agree to Volyume using my health and nutrition data to coach me.');
    const button = footer.indexOf('title="Agree and continue"');
    expect(sentence).toBeGreaterThan(-1);
    expect(button).toBeGreaterThan(sentence);
    expect(code).not.toMatch(/title=\{[^}]*'Continue'/);
    expect(footer).toMatch(/onPress=\{handleContinue\}/);
  });

  // Re-pinned 2026-12-23 (D257). The right to withdraw is said twice before the button that gives consent: in the
  // summary at the top of the screen (on screen with the button, before any scrolling) and in full in the note.
  test('the Article 7(3) withdrawal notice is still shown before consent', () => {
    const summary = code.indexOf('you can withdraw at any time');
    const note = code.indexOf('You can withdraw this consent at any time in Settings');
    const button = code.indexOf('title="Agree and continue"');
    expect(summary).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(summary);
    expect(button).toBeGreaterThan(note);
    expect(code).toMatch(/withdrawing means closing your account and deleting your data/);
  });

  test('the EU residency and deletion bullets are unchanged', () => {
    expect(code).toMatch(/In Supabase in the EU region/);
    expect(code).toMatch(/backup copies are purged within 30 days/);
  });

  // Re-pinned 2026-12-23 (D257). Un-skippable used to mean "Continue is disabled until the box is ticked". It
  // now means: the only thing on this screen that records consent or lets the app go on is the agree button's
  // own handler, and nothing else calls it. (The behaviour is tested in Article9ConsentScreen.layout.test.js.)
  test('there is one way past the gate, the agree button, which is what un-skippable means', () => {
    expect(code.match(/handleContinue\b/g)).toHaveLength(2); // its definition and the one button
    expect(code.match(/healthConsentGranted\?\.\(\)/g)).toHaveLength(1);
    expect(code.match(/record_health_consent/g)).toHaveLength(1);
    const handler = code.slice(code.indexOf('async function handleContinue'), code.indexOf('function openPrivacyPolicy'));
    expect(handler).toMatch(/healthConsentGranted\?\.\(\)/);
    expect(handler).toMatch(/record_health_consent/);
    expect(code).not.toMatch(/useEffect/); // nothing can run it without a tap
  });
});
