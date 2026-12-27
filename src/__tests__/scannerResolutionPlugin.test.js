const fs = require('fs');
const path = require('path');
const { patchScannerResolution } = require('../../plugins/withScannerResolution');

const SOURCE = [
  '    Log.i(CameraSession.TAG, "Creating CodeScanner output...")',
  '    val analyzer = ImageAnalysis.Builder().build()',
  '    val pipeline = CodeScannerPipeline(codeScannerConfig.config, callback)',
  '',
].join('\n');

test('the code-scanner analysis is given a 1080p 16:9 selector, once', () => {
  const out = patchScannerResolution(SOURCE);
  expect(out).toContain('android.util.Size(1920, 1080)');
  expect(out).toContain('RATIO_16_9_FALLBACK_AUTO_STRATEGY');
  expect(out).not.toContain('ImageAnalysis.Builder().build()');
  expect(out).toContain('  .build()\n    val pipeline = CodeScannerPipeline(');
  expect(patchScannerResolution(out)).toBe(out);
});

test('unrecognised source is left alone', () => {
  const other = 'val analyzer = ImageAnalysis.Builder().build()\nval pipeline = FrameProcessorPipeline(callback)\n';
  expect(patchScannerResolution(other)).toBe(other);
});

test('the installed library still has the line this patches (fails when an update moves it)', () => {
  const file = path.join(__dirname, '../../node_modules/react-native-vision-camera/android/src/main/java/com/mrousavy/camera/core/CameraSession+Configuration.kt');
  expect(patchScannerResolution(fs.readFileSync(file, 'utf8'))).toContain('// volyume:scanner-resolution');
});
