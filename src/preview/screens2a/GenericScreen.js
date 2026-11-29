/**
 * Renders one entry of `specs.js`. In the preview app the navigator draws the
 * tab bar and the back action; in a render frame (`tab` given) the frame draws
 * its own tab bar.
 */
import { Screen, Blocks, SheetRows } from './parts';
import SCREENS from './specs';

export default function GenericScreen({ id, navigation, tab, overrides }) {
  const spec = { ...SCREENS[id](), ...(overrides || {}) };
  const go = navigation ? (to) => { if (to) navigation.navigate(to); } : undefined;
  const sheet = spec.sheet ? { title: spec.sheet.title, children: <SheetRows rows={spec.sheet.rows} /> } : null;
  return (
    <Screen
      title={spec.title}
      back={spec.back || undefined}
      onBack={navigation && navigation.canGoBack && navigation.canGoBack() ? () => navigation.goBack() : undefined}
      tab={tab ? (spec.tab || undefined) : undefined}
      sheet={sheet}
      dialog={spec.dialog}
      offline={spec.offline}
      testID={`screen-${id}`}
    >
      <Blocks blocks={spec.blocks} go={go} />
    </Screen>
  );
}
