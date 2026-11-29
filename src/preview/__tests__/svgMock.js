// react-native-svg cannot load under this repo's preset-less Jest; the same
// element mock the screen tests use (screen-mount.test.js), as a module.
const React = require('react');

const mk = (name) => (props) => React.createElement(name, props, props.children);

module.exports = {
  __esModule: true,
  Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), Polyline: mk('Polyline'),
  default: mk('Svg'),
};
