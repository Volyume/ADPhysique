// @ts-nocheck: the logic below is plain JavaScript, the same text as in the app's src/lib/askCoach/facts.js.
// Never edit it here: change the app's file and copy that part again (coachQuestion.parity.guard.test.js).

const LINK = /https?:|\w:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|co|uk|io|app|ai|gov|edu|info|de|fr|eu|nl|ie|ly|tv|gg|xyz|dev)\b|\b[a-z0-9-]+\.[a-z]{2,}\/\S/i;
const CONTACT = new RegExp(`@|${LINK.source}`, 'i');
// "3x8 @ 60" and "60kg @8" are sets. An address has a name before the sign and a word after it.
const EMAIL = /[\w.+-]\s?@\s?[a-z0-9-]+\s?\.\s?[a-z]{2,}|[a-z][\w.+-]*@[a-z]{4,}/i;
const DIGIT_RUN = /[+(]?\d(?:[\s().-]*\d){6,}/g;
const DECIMAL = /(?<![\d.])\d{1,3}\.\d{1,2}(?![\d.])/g;

/** Seven digits or more in one run. Sets and weights in a row ("100 100 100", "12 12 10 10") are not one: each is short. */
function phoneLike(text) {
  return (text.replace(DECIMAL, ' , ').match(DIGIT_RUN) ?? []).some((run) => {
    const groups = run.match(/\d+/g);
    return /^\+|^\(\d{2,5}\)/.test(run) || groups.some((g) => g.length > 3 || (g.length > 1 && g.startsWith('0')))
      || (groups.every((g) => g.length === 3) && groups.some((g) => !/[05]$/.test(g)));
  });
}

/** Does a typed question hold an email address, a link or a phone number? Then it never leaves the phone. */
export function holdsContact(question) {
  const text = String(question ?? '').normalize('NFKC').replace(/[\u2010-\u2015]/g, '-');
  return LINK.test(text) || EMAIL.test(text) || phoneLike(text);
}
