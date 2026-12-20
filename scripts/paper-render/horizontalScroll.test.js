/**
 * Usability round one (R1-9a): a horizontal ScrollView is drawn as a clipped strip, so a page that holds one is never wider
 * than the viewport (FoodSearchScreen drew 415 at 412 and 757 at font scale 2; SessionEditScreen's picker 1184). A vertical
 * ScrollView is unchanged.
 *   npx jest --config scripts/paper-render/jest.config.js scripts/paper-render/horizontalScroll.test.js
 */
const { treeToHtml } = require('./treeToHtml');

const render = (node) => treeToHtml(node, { theme: 'dark', title: 't' }).html;
const chip = (n) => ({ type: 'View', props: { style: { width: 300, height: 30 } }, children: [`chip ${n}`] });
const scroller = (extra) => ({
  type: 'ScrollView',
  props: { style: { flexGrow: 0 }, contentContainerStyle: { flexDirection: 'row', gap: 8 }, ...extra },
  children: [chip(1), chip(2), chip(3), chip(4)],
});

test('a horizontal scroller clips to its parent and keeps its content as one natural-width row', () => {
  const html = render(scroller({ horizontal: true }));
  expect(html).toMatch(/data-pr-hscroll="1" style="[^"]*overflow-x:hidden[^"]*max-width:100%/);
  expect(html).toMatch(/data-pr-scroll-content="1" style="display:flex;flex-direction:row;width:max-content;min-width:100%"/);
  expect(html).toMatch(/min-width:0/);
});

test('a vertical scroller is drawn as before', () => {
  const html = render(scroller({}));
  expect(html).not.toContain('data-pr-hscroll');
  expect(html).toContain('<div data-pr-scroll-content="1">');
});

// R1-9b: the camera-permission frames draw the real not-granted state. The variant sets 'denied' and the camera mock keeps
// it denied when the screen asks again (the barcode scanner asks for ANY non-granted status), so neither frame is
// pixel-identical to its base frame any more.
test('the cameraPermission variant is "denied" and a repeat request stays denied', () => {
  const fs = require('fs');
  const path = require('path');
  const plan = fs.readFileSync(path.join(__dirname, 'paper-render.test.js'), 'utf8');
  const mock = fs.readFileSync(path.join(__dirname, 'mockPreamble.js'), 'utf8');
  expect(plan).toMatch(/async function prepareCameraPermission\(\) \{ global\.__PAPER_RENDER_CAMERA_PERMISSION__ = 'denied'; \}/);
  expect(mock).toMatch(/requestCameraPermission = \(\) => Promise\.resolve\(global\.__PAPER_RENDER_CAMERA_PERMISSION__ === 'denied' \? 'denied' : 'granted'\)/);
});
