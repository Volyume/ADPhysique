
import { getActiveBlock } from './database';
import { appAlert } from '../components/AppAlert';
import { getBlockStatus } from './mesocycle';
import { BLOCK_START_SENTENCE, ACTIVATION_MEANING_SENTENCE } from './blockExplain';
import { planChangeMustWait } from './sync/historyHold';

/**
 * While a new phone's restore is still bringing the past blocks back, a plan change or a new block is refused
 * (setActivePlan). Says so, and answers true, when that is the case.
 */
export async function saidHistoryIsArriving(userId) {
  if (!(await planChangeMustWait(userId))) return false;
  appAlert(
    'Your data is still arriving',
    'Volyume uses your past blocks to set up the next one, and they are not all on this phone yet. You can change plan or start a new block once they are. Today shows how it is going.',
    [{ text: 'Got it', style: 'cancel' }],
  );
  return true;
}

/**
 * D139: the athlete's block position, read exactly the way the mid-block
 * confirm below reads it, so a plan preview and the dialogue that follows it
 * can never disagree about which week the block is in. Returns null when
 * there is no user, no active block, or the read fails.
 *
 * @returns {Promise<{status: string, currentWeek: number, totalWeeks: number}|null>}
 */
export async function readActiveBlockStatus(userId) {
  if (!userId) return null;
  let block;
  try { block = await getActiveBlock(userId); }
  catch { return null; }
  if (!block) return null;
  return getBlockStatus(
    block.startDate ?? block.createdAt ?? Date.now(),
    // Wave 2 (2026-07-30): plannedWeeks is authoritative; durationWeeks is
    // kept in lockstep as a fallback only, never a hardcoded default (see
    // blockAdvisor.js's identical comment -- getBlockStatus no longer
    // accepts one).
    block.plannedWeeks ?? block.durationWeeks ?? 5,
  );
}

// Asks the user to confirm before activating a new plan when the current
// training block has meaningful progress. `activatePlanWithBlock` always
// kicks off a fresh 6-week mesocycle, so switching at week 3 of 6 silently
// resets the RIR ladder and week structure, workout history and PRs are
// kept, but the block-level plan is lost.
//
// Returns true (proceed silently) when:
//   - no userId
//   - getActiveBlock throws or returns null
//   - the block is in recovery or completed_awaiting_decision (about to roll
//     over anyway; anything not 'active' passes)
//
// D139: week 1 no longer passes silently. With a block in week 1 the athlete
// gets the first-activation dialogue PlansScreen writes ("Make this your
// active plan?"), so no plan is ever replaced without an explicit yes.
//
// Otherwise shows an Alert and resolves to the user's choice.
export async function confirmPlanSwitchMidBlock(userId, opts = {}) {
  // Register D227 lane B (H5): `blockSentence` lets an authored plan's
  // activation state its own true block length; every other caller gets the
  // shared sentence, unchanged.
  const { newPlanName, mode = 'switch', keepBlock = false, blockSentence = BLOCK_START_SENTENCE } = opts;
  if (!userId) return true;
  if (await saidHistoryIsArriving(userId)) return false;

  const status = await readActiveBlockStatus(userId);
  if (!status) return true;

  // D140 (founder decision 2026-09-03): a rebuild that keeps every exercise
  // keeps the running block, so there is no block-level loss to warn about
  // and the preview sheet's own confirm is the explicit yes. Only a block
  // that is genuinely running can be kept; a finished block waiting on its
  // decision falls through to its own dialogue below, which is honest
  // because the commit starts a new block in that state.
  if (keepBlock && (status.status === 'active' || status.status === 'recovery')) return true;

  // D139: week 1 used to pass SILENTLY, so the one moment where a plan is
  // replaced with nothing yet lost was also the one moment nothing was said.
  // Silence is now reserved for "there is no block at all" (handled above);
  // in week 1 the athlete gets the same first-activation dialogue PlansScreen
  // shows, in the same wording, so activation is always an explicit choice.
  if (status.currentWeek <= 1) {
    // A rebuild has already been confirmed on the preview sheet, which names the block and the plan it replaces;
    // in week 1 nothing is lost, so a second question only repeats it.
    if (mode === 'rebuild' && status.status === 'active') return true;
    return new Promise(resolve => {
      appAlert(
        'Make this your active plan?',
        `${blockSentence} ${ACTIVATION_MEANING_SENTENCE}`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Set as active', onPress: () => resolve(true) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  }
  // C6 P9-07 (D97): the old blanket "anything not 'active' passes" was
  // justified as "about to roll over anyway" - but nothing rolls over on
  // its own (no automatic transitions), so a switch during the recovery
  // week or the open decision window silently dropped the pending
  // decision. Those two states now get their own honest dialogue; the
  // block's evidence itself survives either way (the P9-01 backfill
  // judges switched-away finished blocks when history is next read).
  // D140: getBlockStatus reports the recovery week as 'recovery' (never
  // 'in_recovery', which is blockAdvisor's ACTION name). This branch matched
  // the wrong string, so a recovery-week switch fell through to the
  // "anything not 'active' passes" line and went silent after all.
  if (status.status === 'recovery' || status.status === 'completed_awaiting_decision') {
    const stateBody = status.status === 'recovery'
      ? `You're in your recovery week. Switching now starts a new block today${newPlanName ? ` on "${newPlanName}"` : ''}, and this block's results will still appear under Past blocks. Your workout history and PRs are kept.`
      : `You haven't chosen what comes after your finished block yet. Switching now starts a new block today${newPlanName ? ` on "${newPlanName}"` : ''} instead; what this block showed stays available under Past blocks. Your workout history and PRs are kept.`;
    return new Promise(resolve => {
      appAlert(
        status.status === 'recovery' ? 'Switch during your recovery week?' : 'Skip choosing your next block?',
        stateBody,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Switch plan', onPress: () => resolve(true) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  }
  if (status.status !== 'active') return true;

  const body =
    `You're in week ${status.currentWeek} of ${status.totalWeeks} of your current block. ` +
    (mode === 'rebuild'
      ? 'Going through plan setup again creates a new plan and starts a fresh block from week 1.'
      : `Activating ${newPlanName ? `"${newPlanName}"` : 'this plan'} starts a fresh block from week 1.`) +
    ' Your workout history and PRs are kept.';

  return new Promise(resolve => {
    appAlert(
      'Restart your training block?',
      body,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Switch plan', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
