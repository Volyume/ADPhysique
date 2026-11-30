/**
 * The house Text primitive under the redesign flag (LOC-742 Step 2; review
 * items 60 and 61). With the flag on, copy drawn through Text keeps a figure
 * with its unit (a no-break space) and a web address breaks beside its dots.
 * With the flag off, children pass through untouched. The flag module is
 * mocked per case, the real Text is rendered.
 */
const NBSP = ' ';
const children = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text')[0].props.children;

function renderWith(flag, el) {
  jest.resetModules();
  jest.doMock('../../lib/redesign', () => ({ REDESIGN_ENABLED: flag }));
  const { create: c, act: a } = require('react-test-renderer');
  const Text = require('../Text').default;
  let r;
  a(() => { r = c(el(Text)); });
  return r;
}

describe('Text with the redesign on', () => {
  test('a figure and its unit are joined, whether the text is one string or {n} kg pieces', () => {
    expect(children(renderWith(true, (T) => <T>Weight 92.4 kg</T>))).toBe(`Weight 92.4${NBSP}kg`);
    expect(children(renderWith(true, (T) => <T>{92.4}{' kg'}</T>))).toBe(`92.4${NBSP}kg`);
  });

  test('a web address gets break points beside its dots', () => {
    expect(children(renderWith(true, (T) => <T>beatingeatingdisorders.org.uk</T>))).toBe('beatingeatingdisorders.​org.​uk');
  });

  test('nested elements are left alone; their own text is shaped when it is drawn through Text', () => {
    const r = renderWith(true, (T) => <T>Total <T>92.4 kg</T></T>);
    const texts = r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text');
    expect(texts).toHaveLength(2);
    expect(texts[1].props.children).toBe(`92.4${NBSP}kg`);
  });

  test('the reading cap is still the default', () => {
    const r = renderWith(true, (T) => <T>Hello</T>);
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text')[0].props.maxFontSizeMultiplier).toBe(2);
  });
});

describe('Text with the redesign off', () => {
  test('children pass through exactly as given', () => {
    expect(children(renderWith(false, (T) => <T>Weight 92.4 kg</T>))).toBe('Weight 92.4 kg');
    expect(children(renderWith(false, (T) => <T>beatingeatingdisorders.org.uk</T>))).toBe('beatingeatingdisorders.org.uk');
    const r = renderWith(false, (T) => <T>{92.4}{' kg'}</T>);
    expect(children(r)).toEqual([92.4, ' kg']);
  });
});
