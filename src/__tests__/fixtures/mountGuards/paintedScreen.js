// Fixture for src/__tests__/screenMountHarness.blank.test.js (F-378): a "screen" that paints a line of text.
const React = require('react');

function PaintedScreen() {
  return React.createElement('View', null, React.createElement('Text', null, 'hello'));
}

module.exports = { __esModule: true, default: PaintedScreen };
