/**
 * The per-screen error page (A5): components/ScreenBoundary.js, drawn with its
 * words today. A render throw in one screen shows this in that screen's place
 * while the tab bar and every other screen keep working (so the frame carries
 * the tab bar). "Try again" re-renders the screen and counts; after two failed
 * retries a quiet "Go to Home" appears so nobody is trapped (MAX_QUIET_RETRIES 2).
 * route.params: { retries?: number } (the count so far; the default is 0).
 * In the preview "Try again" counts a retry (the real screen would throw
 * again), and "Go to Home" goes to the app.
 */
import { useState } from 'react';
import { PrimaryButton, TextAction } from '../../kit';
import { CentredPage, CentredCopy, Glyph, Stretch } from './common';

const MAX_QUIET_RETRIES = 2; // ScreenBoundary.js

export default function ErrorPage({ navigation, route }) {
  const [retries, setRetries] = useState(route?.params?.retries || 0);
  return (
    <CentredPage testID="shell-error-page">
      <Glyph name="alertCircle" />
      <CentredCopy title="This screen hit a problem." body="Your data is safe. Try again, or come back in a moment." />
      <Stretch><PrimaryButton label="Try again" onPress={() => setRetries((n) => n + 1)} /></Stretch>
      {retries >= MAX_QUIET_RETRIES ? <TextAction label="Go to Home" icon={null} onPress={() => navigation.navigate('Tabs')} /> : null}
    </CentredPage>
  );
}
