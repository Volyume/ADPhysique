/**
 * Text width, estimated from the real advance widths of the app's face (LOC-768 round 3d, LOC-800; ported to production by LOC-742 Step 2).
 *
 * A layout that gives a word a column of its own (a bar chart's day label, a card grid's title column) must
 * give it at least the width the word is drawn at, or the word runs past its box. An average-glyph guess
 * ("0.62 of the size per character") is too narrow for a word led by a wide capital ("Wed" is 5 px short at
 * 2.0x). These are the advance widths of Inter Regular and SemiBold at 1 em, measured in Chromium from
 * assets/fonts (`measureText`); each glyph takes the WIDER of the two weights and every digit the widest digit
 * (tabular figures), so the estimate never undershoots whichever weight a role uses. A glyph not in the table
 * takes the widest value, so an unknown character can only make a column roomier.
 */
const GROUPS = [
  [0.26, 'ijl'],
  [0.28, 'I'],
  [0.32, '!,.:·'],
  [0.33, '\';'],
  [0.35, '`t'],
  [0.36, '|'],
  [0.37, '()[]'],
  [0.38, '/\\'],
  [0.39, 'f'],
  [0.40, 'r'],
  [0.42, '‑'],
  [0.45, '{}'],
  [0.47, '-_'],
  [0.48, '^'],
  [0.50, '–'],
  [0.52, '"'],
  [0.54, '*?'],
  [0.55, 's'],
  [0.56, '•'],
  [0.57, 'Lakxz'],
  [0.58, 'Jc'],
  [0.59, 'Fevy'],
  [0.61, 'Ehnou'],
  [0.62, 'bdpq'],
  [0.63, 'g'],
  [0.64, '#'],
  [0.65, '$PRSZ'],
  [0.66, '&BT'],
  [0.67, '+0123456789<=>~×−'],
  [0.70, 'K'],
  [0.71, 'Y'],
  [0.72, 'DX'],
  [0.73, 'AV'],
  [0.74, 'CU'],
  [0.75, 'GH'],
  [0.76, 'N'],
  [0.77, 'OQ'],
  [0.84, 'w'],
  [0.90, 'm'],
  [0.92, 'M'],
  [1.00, '%@'],
  [1.02, 'W'],
];

const SPACE_EM = 0.28;
const ADVANCE = new Map();
for (const [em, chars] of GROUPS) for (const ch of chars) ADVANCE.set(ch, em);
const WIDEST_EM = Math.max(...ADVANCE.values());

/**
 * The width in px of `text` on one line at `fontSize`.
 * @param {string} text
 * @param {number} fontSize the size actually drawn (role size times the text scale, capped)
 */
export function textWidth(text, fontSize) {
  let em = 0;
  for (const ch of String(text)) em += ch === ' ' ? SPACE_EM : (ADVANCE.get(ch) ?? WIDEST_EM);
  return em * fontSize;
}
