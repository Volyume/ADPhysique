/**
 * Gym challenges are hidden for launch (owner decision 27 Dec 2026), so no copy
 * of the privacy policy (the in-app screen, the website page and its mirrors,
 * the Markdown copy) mentions them, prizes or free for life. The disclosure
 * comes back with the feature.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\s+/g, ' ');

const COPIES = {
  app: read('src', 'components', 'PrivacyPolicyBody.js'),
  web: read('public', 'privacy.html'),
  webIndex: read('public', 'privacy', 'index.html'),
  docsWeb: read('docs', 'web', 'privacy.html'),
  markdown: read('public', 'privacy-policy.md'),
};

describe.each(Object.entries(COPIES))('%s privacy copy', (name, text) => {
  it('says nothing about gym challenges, prizes or free for life while they are hidden', () => {
    expect(text).not.toMatch(/gym challenge/i);
    expect(text).not.toMatch(/prize/i);
    expect(text).not.toMatch(/free for life/i);
    expect(/—/.test(text)).toBe(false);
  });
});
