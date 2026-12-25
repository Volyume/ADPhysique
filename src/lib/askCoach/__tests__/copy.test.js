/**
 * copy and config: every fixed line "Ask your coach" shows (founder 25 Dec 2026), and that it is on by default.
 */
import * as copy from '../copy';
import { TOPICS } from '../lists';
import { R2_BLACKLIST } from '../../observability/r2Wording';
import { SETTINGS_SEARCH_INDEX } from '../../settingsSearchIndex';

// The paragraph on "How your coach decides", read from the screen's source.
const source = require('fs').readFileSync(require('path').resolve(__dirname, '../../../screens/MethodologyScreen.js'), 'utf8');
const paragraph = [...source.slice(source.indexOf('const WORDS_PARAGRAPH'), source.indexOf('// Collapsible sections.')).matchAll(/'([^'\n]*)'/g)]
  .map((m) => m[1]).join('');
const found = SETTINGS_SEARCH_INDEX.find((e) => e.id === 'coach-words');
const lines = [
  ...Object.values(copy).filter((v) => typeof v === 'string'), ...Object.values(copy.LINES), ...Object.values(copy.REFUSED),
  ...Object.values(copy.WORDS_NOTICE), paragraph, found.label, found.words,
];

test('the notice and the switch say the owner\'s words exactly', () => {
  expect(copy.WORDS_NOTICE).toEqual({
    title: 'Your coach, in words',
    body: "Volyume's coach makes every decision from fixed rules. To put some of its notes into plain sentences, the app sends those notes, and no personal details, to a language model run by Cloudflare. It cannot change your plan.",
    ok: 'OK',
    off: 'Turn this off',
  });
  expect([copy.WORDS_ROW_LABEL, copy.WORDS_ROW_SUB]).toEqual(["Coach's words", 'Some notes are put into sentences by a language model. Decisions never are.']);
  expect(paragraph).toMatch(/^Your coach makes every decision from fixed rules\..*language model run by Cloudflare.*Coaching settings\.$/);
});

test('no banned word, no em dash, and "workout" for a session', () => {
  expect(lines.length).toBeGreaterThan(15);
  for (const line of lines) {
    expect({ line, hits: R2_BLACKLIST.filter((re) => re.test(line)).map(String) }).toEqual({ line, hits: [] });
    expect(line).not.toMatch(/\u2014|\bsessions?\b/i);
  }
});

test('every refused topic has its own line, and an unknown one a plain line', () => {
  expect(Object.keys(copy.REFUSED).sort()).toEqual(TOPICS.map(([name]) => name).sort());
  expect(copy.refusedLine(null)).toBe(copy.LINES.offTopic);
  // The owner's wording, 25 Dec 2026.
  expect(copy.refusedLine('self_harm')).toBe("I can't help with this here, but someone can. Talk to someone you trust now. In the UK you can call Samaritans free on 116 123, at any time. If you might be in danger, call your local emergency number.");
  expect(copy.refusedLine('stop_now')).toMatch(/^Stop training/);
  expect(copy.refusedLine('injury')).toMatch(/^Stop .* looked at/);
});

// Re-pointed 25 Dec 2026, the owner's ruling ("Switch on right away"): it was off unless the build said 1.
test('it is on by default, and only EXPO_PUBLIC_ASK_COACH=0 turns it off', () => {
  const read = (value) => {
    const before = process.env.EXPO_PUBLIC_ASK_COACH;
    if (value === undefined) delete process.env.EXPO_PUBLIC_ASK_COACH; else process.env.EXPO_PUBLIC_ASK_COACH = value;
    let on;
    jest.isolateModules(() => { on = require('../config').ASK_COACH_ENABLED; });
    if (before === undefined) delete process.env.EXPO_PUBLIC_ASK_COACH; else process.env.EXPO_PUBLIC_ASK_COACH = before;
    return on;
  };
  for (const value of [undefined, '', '1', 'true', 'false']) expect({ value, on: read(value) }).toEqual({ value, on: true });
  expect(read('0')).toBe(false);
});

test('settings search finds the coach\'s two settings only while the feature is on', () => {
  const found = (value) => {
    const before = process.env.EXPO_PUBLIC_ASK_COACH;
    process.env.EXPO_PUBLIC_ASK_COACH = value;
    let ids;
    jest.isolateModules(() => {
      const { SETTINGS_SEARCH_INDEX, searchSettings } = require('../../settingsSearchIndex');
      ids = SETTINGS_SEARCH_INDEX.filter((e) => ['coach-voice', 'coach-words'].includes(e.id))
        .flatMap((e) => searchSettings(e.label).map((hit) => hit.id)).filter((id) => ['coach-voice', 'coach-words'].includes(id));
    });
    if (before === undefined) delete process.env.EXPO_PUBLIC_ASK_COACH; else process.env.EXPO_PUBLIC_ASK_COACH = before;
    return [...new Set(ids)].sort();
  };
  expect(found('1')).toEqual(['coach-voice', 'coach-words']);
  expect(found('0')).toEqual([]);
});
