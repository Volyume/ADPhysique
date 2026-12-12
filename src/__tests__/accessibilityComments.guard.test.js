/**
 * accessibilityComments.guard.test.js (LOC-873, F-364)
 *
 * Two code comments about accessibility settings once said the opposite of what
 * the code does (Chip.js said the 1.3 text cap was gone while line 45 applied
 * it; haptics.js described a haptics/reduce-motion coupling the code does not
 * have). They were rewritten on main; the rewrite had been pinned only on a
 * branch that never merged. This pins the true statement next to the code it
 * describes, so a later edit that changes one and not the other fails here.
 *
 * Not covered: any other comment in the tree; this pins these two facts.
 */
const fs = require('fs');
const path = require('path');

const { stripComments } = require('../../scripts/redesign-sweep/design-system-sweep.js');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
// The comment text with the line prefixes (`//`, ` * `) removed and the lines joined, so a sentence
// that wraps over lines can be matched as one.
const prose = (src) => src.split('\n').map((l) => l.replace(/^\s*(\/\*\*?|\*\/|\*|\/\/)\s?/, '')).join(' ').replace(/\s+/g, ' ');

describe('Chip.js: the comment about the text-size cap matches the default it describes', () => {
  const src = read('components/Chip.js');

  // RE-POINTED (LOC-1095 combine): LOC-1024 (F-310) moved the chip's default from the chrome cap (1.3) to the
  // reading cap (2.0) so a chip label follows the phone's text size to 200%. The pin still holds the comment and
  // the code to the same fact.
  test('the code applies the reading cap as its default', () => {
    expect(src).toMatch(/const labelCap = maxFontSizeMultiplier \?\? fontScaleCaps\.reading;/);
    expect(src).not.toMatch(/maxFontSizeMultiplier = fontScaleCaps\.chrome,/);
  });

  test('the comment gives the history and the reading cap, with its table value, and not that it is gone', () => {
    const text = prose(src);
    expect(text).toMatch(/AX-05 .*removed the old 1\.3 default/);
    expect(text).toMatch(/D104-1 .*put a cap back by design/);
    expect(text).toMatch(/LOC-1024 \(F-310\) moved it to the reading cap \(2\.0\)/);
    // the stale claim was "no cap" with the cap in force one line below
    expect(text).not.toMatch(/Chip text is uncapped|no cap on chip text|chips are not capped/i);
  });
});

describe('haptics.js: the comment about reduce motion matches what the code reads', () => {
  const src = read('lib/haptics.js');

  test('the only setting read is the haptics switch', () => {
    const code = stripComments(src);
    expect(code).toMatch(/accessibility\?\.hapticsEnabled === false/);
    expect(code).not.toMatch(/accessibility\??\.reduceMotion/);
  });

  test('the comment says reduce motion does not touch haptics, and that haptics have their own switch', () => {
    const text = prose(src);
    expect(text).toMatch(/Reduce motion, the app's own or the phone's, does not touch haptics/);
    expect(text).toMatch(/haptics their own switch/);
  });

  test('the pin fails on the old wording (a deliberately broken fixture)', () => {
    const oldComment = '// haptics follow reduce motion: when reduce motion is on, all haptics no-op';
    expect(/does not touch haptics/.test(oldComment)).toBe(false);
  });
});
