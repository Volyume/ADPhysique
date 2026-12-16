/**
 * LOC-1168: the harness honours textAlignVertical (top, center, bottom) on a TextInput and a Text, at the producer.
 * Before the fix renderTextInput dropped the style, so the focused reps well drew its "7" at the top of its box.
 *   npx jest --config scripts/paper-render/jest.config.js scripts/paper-render/verticalAlign.test.js
 */
const { treeToHtml } = require('./treeToHtml');

const render = (node) => treeToHtml(node, { theme: 'dark', title: 't' }).html;
const input = (extra) => ({ type: 'TextInput', props: { value: '7', style: { height: 60, fontSize: 20, color: '#fff', ...extra } }, children: [] });
const text = (extra) => ({ type: 'Text', props: { style: { height: 60, fontSize: 20, color: '#fff', ...extra } }, children: ['7'] });

describe.each([['TextInput', input], ['Text', text]])('%s textAlignVertical', (_name, make) => {
  test.each([['top', 'flex-start'], ['center', 'center'], ['bottom', 'flex-end']])('%s maps to justify-content:%s', (v, j) => {
    const html = render(make({ textAlignVertical: v }));
    expect(html).toMatch(new RegExp(`display:flex;[^"]*flex-direction:column;[^"]*justify-content:${j}[^"]*"><div[^>]*>7</div>`));
  });
  test('no textAlignVertical leaves the box unchanged', () => {
    expect(render(make({}))).not.toMatch(/justify-content:(flex-start|flex-end|center)[^"]*"><div/);
  });
});
