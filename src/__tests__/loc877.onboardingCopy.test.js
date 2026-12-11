/**
 * LOC-877 piece 20a, p3 (owner decision 11 Dec 2026), the rows that are copy or
 * ordering rather than behaviour:
 *   F-049  plain words for technical terms in the privacy policy
 *   F-026  Apple and Google first, email beneath (already true; pinned here)
 *   F-051  the "Volyume is free" challenge line reads as approved (unchanged)
 *   F-402  the first wizard screen has a back control that never passes consent
 *          (already true since LOC-870; pinned here)
 * The consent screen's own locked wording is NOT touched by any of these.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

// The processors list still NAMES Supabase (a disclosure the law asks for); what
// goes is the jargon around how data is stored.
const TECH_TERMS = [/Supabase's EU region/, /stored in Supabase/, /row-level security/i, /Auth tokens/i, /EncryptedSharedPreferences/, /Keychain/, /leanness band/i];

describe('F-049: the privacy policy uses plain words', () => {
  test.each([
    ['in-app policy', ['src', 'components', 'PrivacyPolicyBody.js']],
    ['web policy', ['public', 'privacy.html']],
    ['web policy index', ['public', 'privacy', 'index.html']],
    ['docs web policy', ['docs', 'web', 'privacy.html']],
    ['markdown policy', ['public', 'privacy-policy.md']],
  ])('%s carries none of the internal terms', (_name, file) => {
    const text = read(...file);
    // The policy text itself, not the comments the app copy keeps for maintainers.
    const body = text.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/<!--[\s\S]*?-->/g, '');
    for (const term of TECH_TERMS) expect(body).not.toMatch(term);
    expect(body).toMatch(/secure cloud storage in Dublin, Ireland/);
  });

  test('the Article 9 consent wording is unchanged by this piece (its version stamp is the lock)', () => {
    const consent = read('src', 'screens', 'Article9ConsentScreen.js');
    expect(consent).toMatch(/const CONSENT_VERSION = '2026-08-10';/);
    expect(consent).toMatch(/In Supabase in the EU region for cloud-backed account data, with row-level security so only you and the team supporting your account can see it/);
  });
});

describe('F-026: Apple and Google come first, email beneath', () => {
  const sheet = read('src', 'components', 'auth', 'AuthSheet.js');
  test('the provider buttons render before the email form', () => {
    expect(sheet.indexOf('<OAuthButtons')).toBeGreaterThan(-1);
    expect(sheet.indexOf('<OAuthButtons')).toBeLessThan(sheet.indexOf('<View style={styles.emailForm}>'));
  });
  test('create-account mode hides the email fields behind "Continue with email"', () => {
    expect(sheet).toMatch(/Continue with email/);
    expect(sheet).not.toMatch(/the second, equal way in/);
  });
});

describe('F-051: the free-for-life line is the approved wording, untouched', () => {
  const copy = read('src', 'lib', 'challenges', 'copy.js');
  test('landing and join lines, and the consent version, are as approved', () => {
    expect(copy).toMatch(/FREE_FOR_LIFE_LANDING_LINE = 'Volyume is free\. Completing a challenge with a final score of 50 or more earns free for life\.'/);
    expect(copy).toMatch(/FREE_FOR_LIFE_JOIN_LINE = 'Completing a challenge with a final score of 50 or more earns free for life\.'/);
    expect(copy).toMatch(/CHALLENGE_CONSENT_VERSION = 'challenge_consent_v2'/);
  });
});

describe('F-402: the first wizard screen goes back to the start choice, never past consent', () => {
  const wiz = read('src', 'screens', 'ProOnboardingScreen.js');
  test('step 2 back returns to StartChoice and the hardware back does the same', () => {
    expect(wiz).toMatch(/onBack=\{coachingMode \? \(\) => navigation\.goBack\(\) : backToStartChoice\}/);
    expect(wiz).toMatch(/if \(step === 2 && !coachingMode\) \{ backToStartChoiceRef\.current\(\); return true; \}/);
    expect(wiz).toMatch(/navigation\.replace\('StartChoice', \{ revisit: true \}\)/);
  });
});
