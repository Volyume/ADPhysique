/**
 * aiTargets.js: the AI apps "Send to AI" lists by name, the web address that opens each one and the Android intent that
 * hands it the message. Pure: no I/O.
 *
 * Where a service takes the message in its address (`fill`), the message is put there; the sheet also copies it, so the
 * person can paste it where the address cannot carry it.
 *
 * Two cases always open the plain address (`base`) instead:
 *   1. The message includes body weight. A personal figure never goes into a web address.
 *   2. The finished address is longer than MAX_FILLED_LINK. A very long address may be refused, and the copied text is
 *      the safety net.
 *
 * Android: the intent launcher sets the target app only when it is given the screen's class name as well as the
 * package (seen on a phone, 25 Dec 2026: with the package alone Android asked which app to use). `androidActivity` is
 * each app's own screen for shared text. If an app ever renames it, the launch fails at once and the sheet falls back
 * to the web address, then to the phone's share sheet.
 */
export const AI_TARGETS = [
  { id: 'chatgpt', name: 'ChatGPT', base: 'https://chatgpt.com/', fill: 'https://chatgpt.com/?q=', androidPackage: 'com.openai.chatgpt', androidActivity: 'com.openai.chatgpt.MainActivity' },
  { id: 'gemini', name: 'Gemini', base: 'https://gemini.google.com/app', fill: null, androidPackage: 'com.google.android.apps.bard', androidActivity: 'com.google.android.apps.bard.shellapp.BardEntryPointActivity' },
  { id: 'claude', name: 'Claude', base: 'https://claude.ai/new', fill: 'https://claude.ai/new?q=', androidPackage: 'com.anthropic.claude', androidActivity: 'com.anthropic.claude.deeplink.DeepLinkActivity' },
];

export const MAX_FILLED_LINK = 8000;

/** The intent that hands the message straight to the target's Android app, or null for an id that is not listed. */
export function androidShareIntent(id, text) {
  const target = AI_TARGETS.find((t) => t.id === id);
  if (!target) return null;
  return {
    action: 'android.intent.action.SEND',
    params: {
      type: 'text/plain',
      packageName: target.androidPackage,
      className: target.androidActivity,
      extra: { 'android.intent.extra.TEXT': text },
    },
  };
}

/** `{ url, filled }` for the target and message, or null for an id that is not listed. */
export function buildAiLink(id, text, { includesBodyWeight = false } = {}) {
  const target = AI_TARGETS.find((t) => t.id === id);
  if (!target) return null;
  if (target.fill && !includesBodyWeight) {
    const url = target.fill + encodeURIComponent(text);
    if (url.length <= MAX_FILLED_LINK) return { url, filled: true };
  }
  return { url: target.base, filled: false };
}
