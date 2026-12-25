// The writer's and checker's prompts were tuned against the real model, so each string sent is pinned by its SHA-256.
// A change to any of them is a change to what was tuned: try it on the model again before the hash is updated.
const crypto = require('crypto');
const path = require('path');

const FN = path.join(__dirname, '..', '..', 'supabase', 'functions', 'coach-question');
const { answerRules, judgeRules, textRules } = require(path.join(FN, 'rules.ts'));
const sha = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

test.each([
  ['note straight', '53d1534274e8aada5b0bb9a712a38f9112ceee29a4f10bcc841535093084485f'],
  ['note encouraging', 'efaf069eb8b864c175f0682454406ffa83f017c0f526d741c11b5ccedb9b8eb7'],
  ['note strict', 'a62d6815aad82d6722d03a3bae69b382f68878fa9318e3068ccb780c7e873dcf'],
  ['review straight', '27c5005a56d38d0ecedd846323f2c136dbb11b81ecd0934e2d22b0294e1617bd'],
  ['review encouraging', '2f815ee6654f9c36be381e67e7bead6dc353ac355bc02c56c9e287ba1195d38e'],
  ['review strict', '43e96f4bdbdd8de02d648640213cd3d5aa5ce756e47ab5d6b066a45e427a704e'],
  ['change straight', '4cac5e47cd73a79781882b7aaf58bc5d543b85ea2c4c4f70c6c28df4b5cb4c24'],
  ['change encouraging', 'bd8870291af17bbe3fdd0f07f8462ea0a0f5a2dd3505b67c6a2d5d21385c0e26'],
  ['change strict', '1f427aa4b361129f9e194f5366f0f773073265ea58d7e674e350f5239c7392f8'],
])('the rules for a text: %s', (name, hash) => {
  const [kind, voice] = name.split(' ');
  expect(sha(textRules(kind, voice))).toBe(hash);
});

test.each([
  ['straight', '158c46899e511ece81ab928aaab0a9a6ea01fadacad26644d80d2a41a48f6c46'],
  ['encouraging', 'd528673f5546fae4cd35a4b5486840836d0d5fa6b1d49262e7316373ab0697a9'],
  ['strict', 'd88d50d758ccbffcd4e0b16c6bf0b8c8637152566455ade10be48d15564b2a58'],
])('the rules for an answer: %s', (voice, hash) => {
  expect(sha(answerRules(voice))).toBe(hash);
});

test.each([
  ['question straight', 'abb8690c125cea8b108d33194e0851d180b6fc286a1af64f565651caa382c895'],
  ['question encouraging', '16cacda705a92844b4d17b7552cfcf6a56e82ab8e19d3c80d162896912dcdc42'],
  ['question strict', '16cacda705a92844b4d17b7552cfcf6a56e82ab8e19d3c80d162896912dcdc42'],
  ['note straight', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['note encouraging', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['note strict', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['review straight', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['review encouraging', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['review strict', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['change straight', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['change encouraging', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
  ['change strict', '1789fb988c150532a13650c89aa356467929bb0b32f153e571d00bd291f992e4'],
])('the rules for the check: %s', (name, hash) => {
  const [kind, voice] = name.split(' ');
  expect(sha(judgeRules(kind === 'question' ? null : kind, voice))).toBe(hash);
});

test('a voice that is not one of the three is worded as straight', () => {
  for (const voice of [undefined, 'rude', 'constructor']) {
    expect(answerRules(voice)).toBe(answerRules('straight'));
    expect(textRules('note', voice)).toBe(textRules('note', 'straight'));
  }
});
