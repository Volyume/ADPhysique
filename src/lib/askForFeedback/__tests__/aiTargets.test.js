/**
 * aiTargets: where "Send to AI" goes (founder 25 Dec 2026). Pins the three named targets and their order, and that the
 * message is put in the web address only when it may be: never with body weight in it, never when the address would be
 * too long to be accepted.
 */
import { AI_TARGETS, MAX_FILLED_LINK, androidShareIntent, buildAiLink } from '../aiTargets';

const FILL = { chatgpt: 'https://chatgpt.com/?q=', claude: 'https://claude.ai/new?q=' };
const BASE = { chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/app', claude: 'https://claude.ai/new' };

test('ChatGPT, Gemini and Claude, in that order', () => {
  expect(AI_TARGETS.map((t) => [t.id, t.name, t.base, t.fill])).toEqual([
    ['chatgpt', 'ChatGPT', BASE.chatgpt, FILL.chatgpt],
    ['gemini', 'Gemini', BASE.gemini, null],
    ['claude', 'Claude', BASE.claude, FILL.claude],
  ]);
});

test.each(['chatgpt', 'claude'])('%s takes the message in its address', (id) => {
  expect(buildAiLink(id, 'hello there')).toEqual({ url: `${FILL[id]}hello%20there`, filled: true });
});

test('gemini opens its plain address', () => {
  expect(buildAiLink('gemini', 'hello')).toEqual({ url: BASE.gemini, filled: false });
});

test.each(['chatgpt', 'gemini', 'claude'])('%s: body weight keeps the message out of the address', (id) => {
  expect(buildAiLink(id, 'Body weight 80 kg', { includesBodyWeight: true })).toEqual({ url: BASE[id], filled: false });
});

test.each(['chatgpt', 'claude'])('%s: an address up to the limit is filled, one past it is not', (id) => {
  const room = MAX_FILLED_LINK - FILL[id].length;
  expect(buildAiLink(id, 'a'.repeat(room)).filled).toBe(true);
  expect(buildAiLink(id, 'a'.repeat(room + 1))).toEqual({ url: BASE[id], filled: false });
});

test('the limit is measured on the encoded address', () => {
  expect(buildAiLink('chatgpt', '×'.repeat(2000))).toEqual({ url: BASE.chatgpt, filled: false });
});

test.each(['chatgpt', 'claude'])('%s: awkward characters survive the address', (id) => {
  const text = 'A & B # C? d=e%\nnext line\n3 × 8 at café';
  const { url } = buildAiLink(id, text);
  const query = url.slice(FILL[id].length);
  expect(query).not.toMatch(/[&#?\n ]/);
  expect(decodeURIComponent(query)).toBe(text);
});

test('an unknown id is null', () => {
  expect(buildAiLink('other', 'hello')).toBeNull();
  expect(androidShareIntent('other', 'hello')).toBeNull();
});

test.each([
  ['chatgpt', 'com.openai.chatgpt', 'com.openai.chatgpt.MainActivity'],
  ['gemini', 'com.google.android.apps.bard', 'com.google.android.apps.bard.shellapp.BardEntryPointActivity'],
  ['claude', 'com.anthropic.claude', 'com.anthropic.claude.deeplink.DeepLinkActivity'],
])('%s: the Android intent names the app and its screen for shared text, so Android never asks which app', (id, packageName, className) => {
  expect(AI_TARGETS.find((t) => t.id === id).androidPackage).toBe(packageName);
  expect(androidShareIntent(id, 'A & B\n3 × 8')).toEqual({
    action: 'android.intent.action.SEND',
    params: { type: 'text/plain', packageName, className, extra: { 'android.intent.extra.TEXT': 'A & B\n3 × 8' } },
  });
});
