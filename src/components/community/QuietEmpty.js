/**
 * QuietEmpty for the Community screens. The quiet empty state itself lives in src/components/QuietEmpty.js
 * (owner order 19 Dec 2026). This wrapper holds the one thing Community adds (D255): a failed load and the offline
 * state are drawn by the shared EmptyState with its compact outlined "Try again" (no card, no filled button), and
 * offline is one sentence everywhere.
 */
import QuietEmpty from '../QuietEmpty';
import EmptyState from '../EmptyState';

/** The one safe sentence under a failed Community read that is not offline (D255). */
export const COMMUNITY_SAFE_LINE = 'Your training is unaffected.';
export const COMMUNITY_OFFLINE_TITLE = 'You are offline';
export const COMMUNITY_OFFLINE_LINE = 'Community needs a connection. Your training is unaffected.';

export default function CommunityQuietEmpty(props) {
  if (props.title === COMMUNITY_OFFLINE_TITLE) {
    return (
      <EmptyState
        icon="cloud-offline-outline"
        title={COMMUNITY_OFFLINE_TITLE}
        text={COMMUNITY_OFFLINE_LINE}
        actionLabel={props.onAction ? 'Try again' : undefined}
        onAction={props.onAction}
        actionAccessibilityLabel={props.actionAccessibilityLabel}
      />
    );
  }
  if (props.actionLabel === 'Try again') return <EmptyState {...props} />;
  return <QuietEmpty {...props} />;
}
