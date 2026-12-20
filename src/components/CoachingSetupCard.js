/**
 * CoachingSetupCard
 *
 * The calm, non-blocking offer a quick-start person sees until they set up
 * coaching (founder brief 2026-10-19, "coaching-first onboarding with an
 * optional quick start"). Since F-262 (ruled by ceo-fable-1, 11 Dec 2026) the
 * offer is ONE quiet row, on ONE surface: the Coach screen ('coach_home'),
 * drawn in the hairline row grammar like the rows around it. A page coaching
 * has closed shows one plain line with no button, and every other surface
 * renders nothing. Which role a surface has is src/lib/coachingSetup.js's call
 * (coachingSetupSurfaceRole), so the row cannot be dropped onto a new screen
 * and repeat the offer. Copy comes from src/lib/coachingSetup.js.
 */

import { useEffect } from 'react';
import Card from './Card';
import EmptyState from './EmptyState';
import { NavRow } from './NavRow';
import { COACHING_SETUP_COPY, coachingSetupSurfaceRole } from '../lib/coachingSetup';
import { trackNow, trackOncePerDay, trackFeatureSeen } from '../lib/telemetry/growth';

export default function CoachingSetupCard({ onPress, surface = 'unknown' }) {
  // F-262: the offer is made on one surface only (src/lib/coachingSetup.js).
  const role = coachingSetupSurfaceRole(surface);
  useEffect(() => {
    if (role !== 'offer') return;
    try {
      trackOncePerDay('coaching_setup_card_shown', { surface, mode: 'compact' }, `${surface}:compact`);
      trackFeatureSeen('coaching_setup_card');
    } catch (_) { /* telemetry never blocks the row */ }
  }, [surface, role]);
  if (role === 'none') return null;
  if (role === 'gate') {
    // Design audit r8 V-054: a page coaching has closed used to end on one plain line with no way on. It is the kit
    // empty state now, with the one action that opens coaching setup the way the Coach tab's own row does (the caller
    // passes that navigation; with none, it keeps the plain line and offers nothing to press).
    return (
      <EmptyState
        icon="fitness-outline"
        title={COACHING_SETUP_COPY.gateTitle}
        text={onPress ? COACHING_SETUP_COPY.gateText : COACHING_SETUP_COPY.closedNote}
        actionLabel={onPress ? COACHING_SETUP_COPY.title : undefined}
        onAction={onPress ? () => {
          try { trackNow('coaching_setup_started', { entry: surface }); } catch (_) { /* telemetry only */ }
          onPress();
        } : undefined}
        actionAccessibilityLabel="Set up coaching"
        // Design round 3 (2026-12-20, X-031): the one action of a not-set-up page is the kit primary, on every surface alike.
        primary
      />
    );
  }
  return (
    <Card padding="md" testID="coaching-setup-row">
      <NavRow
        first
        inPanel
        icon="coach"
        label={COACHING_SETUP_COPY.title}
        sub={COACHING_SETUP_COPY.compact}
        onPress={() => {
          try { trackNow('coaching_setup_started', { entry: surface }); } catch (_) { /* telemetry only */ }
          if (onPress) onPress();
        }}
        accessibilityLabel="Coaching isn't set up yet. Set up coaching"
      />
    </Card>
  );
}
