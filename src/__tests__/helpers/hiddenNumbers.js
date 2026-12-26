/**
 * "Hide numbers" (src/lib/hideNumbers.js) on a real mounted screen: with the switch off the fixture's calorie, macro or
 * body-weight figures are drawn (the control: a screen that draws none proves nothing), and with it on none is, in the
 * text, a spoken label, a value, a placeholder or a title, while what the person logs with is still there.
 */
const FIGURE = new RegExp([
  '\\d[\\d,.]*\\s?(?:kcal|kJ|kilocalories|kilojoules|calories|[PCF])(?![A-Za-z])',
  '\\d[\\d,.]*\\s?g(?:rams)?(?: of)? (?:protein|carbs|fat)\\b',
  // A meal's macro line, "P 51 g · C 86 g · F 9 g" (26 Dec 2026).
  '\\b[PCF]\\s\\d[\\d,.]*\\s?g\\b',
  '(?:[Pp]rotein|[Cc]arbs|[Ff]at),? \\d[\\d,.]*\\s?g',
  '\\d[\\d,.]*\\s?(?:kg|st|lbs?|stone|pounds|kilograms)(?![A-Za-z])',
].join('|'), 'g');
const SPOKEN = ['accessibilityLabel', 'accessibilityHint', 'placeholder', 'value', 'title', 'label'];

/** Every string the mounted tree draws or speaks, in order. */
function drawnStrings(tree) {
  const out = [];
  const walk = (n) => {
    if (n == null) return;
    if (typeof n === 'string') { out.push(n); return; }
    if (Array.isArray(n)) { n.forEach(walk); return; }
    for (const k of SPOKEN) if (typeof n.props?.[k] === 'string') out.push(n.props[k]);
    if (n.props?.accessibilityValue) out.push(Object.values(n.props.accessibilityValue).join(' '));
    const kids = n.children ?? [];
    if (kids.length && kids.every((c) => typeof c === 'string')) out.push(kids.join('')); else walk(kids);
  };
  walk(tree.toJSON());
  return out.map((s) => s.replace(/[\u00a0\u202f]/g, ' '));
}

/** The body, calorie and macro figures it draws. `allow`: figures that are not these (a gym weight). */
function figuresIn(tree, allow = null) {
  const strings = drawnStrings(tree).filter((s) => !(allow && allow.test(s)));
  // Joined as well, for a figure drawn beside its unit ("81.5", "kg").
  return [...strings, strings.join(' ')].flatMap((s) => s.match(FIGURE) ?? []);
}

/**
 * @param {{ mount: (hidden: boolean) => Promise<object>, allow?: RegExp, keeps?: string[], also?: RegExp[] }} args
 *   `also`: this screen's other figures (a tape measurement, body fat, the size of a deficit), each drawn and then not.
 */
async function expectNumbersHidden({ mount, allow = null, keeps = [], also = [] }) {
  const off = await mount(false);
  expect(figuresIn(off, allow).length).toBeGreaterThan(0);
  const offWords = drawnStrings(off).join('\n');
  for (const figure of also) expect(offWords).toMatch(figure);
  const on = await mount(true);
  expect(figuresIn(on, allow)).toEqual([]);
  const words = drawnStrings(on).join('\n');
  for (const figure of also) expect(words).not.toMatch(figure);
  for (const kept of keeps) expect(words).toContain(kept);
  return on;
}

module.exports = { drawnStrings, figuresIn, expectNumbersHidden };
