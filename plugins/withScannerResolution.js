/**
 * withScannerResolution: makes the Android barcode reader look at about 1080p.
 *
 * react-native-vision-camera builds its code-scanner ImageAnalysis with no size, which CameraX takes
 * as 640x480: too few pixels for a small or distant barcode. At prebuild this rewrites that one line
 * of the library's Kotlin in node_modules. iOS is not touched.
 *
 * If the line is not found (library updated) it warns and changes nothing, so a build never fails
 * because of it. Removing the plugin from app.json does not undo a patch already made: reinstall
 * react-native-vision-camera for that.
 */
const fs = require('fs');
const path = require('path');

const MARKER = '// volyume:scanner-resolution';
const ANCHOR = /^([ \t]*)val analyzer = ImageAnalysis\.Builder\(\)\.build\(\)(\r?\n)(?=[ \t]*val pipeline = CodeScannerPipeline\()/m;

const RESOLUTION = 'androidx.camera.core.resolutionselector';
const REPLACEMENT = [
  MARKER,
  'val analyzer = ImageAnalysis.Builder()',
  '  .setResolutionSelector(',
  '    ResolutionSelector.Builder()',
  `      .setAspectRatioStrategy(${RESOLUTION}.AspectRatioStrategy.RATIO_16_9_FALLBACK_AUTO_STRATEGY)`,
  '      .setResolutionStrategy(',
  `        ${RESOLUTION}.ResolutionStrategy(`,
  '          android.util.Size(1920, 1080),',
  `          ${RESOLUTION}.ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER`,
  '        )',
  '      )',
  '      .build()',
  '  )',
  '  .build()',
];

/** Kotlin source in, patched source out; the input unchanged when already patched or not recognised. */
function patchScannerResolution(source) {
  if (source.includes(MARKER)) return source;
  return source.replace(ANCHOR, (_line, indent, eol) => REPLACEMENT.map((l) => `${indent}${l}`).join(eol) + eol);
}

function patchLibrary(projectRoot) {
  try {
    const root = path.dirname(require.resolve('react-native-vision-camera/package.json', { paths: [projectRoot] }));
    const file = path.join(root, 'android/src/main/java/com/mrousavy/camera/core/CameraSession+Configuration.kt');
    const source = fs.readFileSync(file, 'utf8');
    const patched = patchScannerResolution(source);
    if (patched !== source) fs.writeFileSync(file, patched);
    else if (!source.includes(MARKER)) {
      console.warn('[withScannerResolution] The line to patch was not found; the barcode reader keeps its default size.');
    }
  } catch (e) {
    console.warn(`[withScannerResolution] Not applied: ${e.message}`);
  }
}

module.exports = function withScannerResolution(config) {
  // Loaded here so the text transform can be tested without Expo.
  const { withDangerousMod } = require('expo/config-plugins');
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      patchLibrary(cfg.modRequest.projectRoot);
      return cfg;
    },
  ]);
};
module.exports.patchScannerResolution = patchScannerResolution;
