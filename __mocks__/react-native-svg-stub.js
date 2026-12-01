// Shared Jest stub for react-native-svg (LOC-852). With the redesign on, the
// Today, Diary and chart parts reach it through components/Indicators.js, and
// the real module needs the native view manager Jest does not have. Each part
// draws as a plain element named after the shape, so a test can still find it.
// A suite that needs more calls jest.mock('react-native-svg', ...) itself; that
// call wins over this mapping.
const React = require('react');

const mk = (name) => {
  const Shape = (props) => React.createElement(name, props, props.children);
  Shape.displayName = name;
  return Shape;
};

module.exports = {
  // Babel hands `import Svg from 'react-native-svg'` the whole object without it.
  __esModule: true,
  default: mk('Svg'),
  Svg: mk('Svg'),
  Circle: mk('Circle'),
  ClipPath: mk('ClipPath'),
  Defs: mk('Defs'),
  Ellipse: mk('Ellipse'),
  G: mk('G'),
  Line: mk('Line'),
  LinearGradient: mk('LinearGradient'),
  Path: mk('Path'),
  Polygon: mk('Polygon'),
  Polyline: mk('Polyline'),
  Rect: mk('Rect'),
  Stop: mk('Stop'),
  Text: mk('Text'),
  TSpan: mk('TSpan'),
};
