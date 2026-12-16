// F-167: the swap sheet's own state, lifted out of ActiveWorkoutScreen
// verbatim (same names, same initial values, same comments), so the logger
// component holds less state of its own. The handlers that read it stay in
// the screen.
import { useState } from 'react';
import { SWAP_SCOPE } from '../../lib/exercise/swapScope';

export default function useSwapSheetState() {
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [swapCandidates, setSwapCandidates] = useState([]);
  // T2-08 (D112 R5, closes audit T2-08): how many structurally-valid
  // candidates the capability lane alone narrowed out of the ranked list
  // just built, so the sheet can say so instead of silently narrowing.
  const [swapNarrowedCount, setSwapNarrowedCount] = useState(0);
  // EL-11 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md): when
  // this routine's plan carries a style:<pool> tag, swapStylePoolKey names
  // it and the sheet restricts candidates to the pool by default.
  // swapStyleShowAll is the explicit per-open relaxation ("Show all
  // exercises"); it resets to false every time the sheet is (re)opened.
  const [swapStylePoolKey, setSwapStylePoolKey] = useState(null);
  const [swapStyleShowAll, setSwapStyleShowAll] = useState(false);
  // Register D227 (spec F1): true while the sheet shows an AUTHORED plan's
  // closed list (that exercise's listed substitutions only): the sheet then
  // offers no way out to the full library.
  const [swapClosedList, setSwapClosedList] = useState(false);
  // Review fix 4: true when the plan's kind or facts could not be read, so no swap is offered.
  const [swapUnavailable, setSwapUnavailable] = useState(false);
  // D219 lane A4 (design 4.12, founder R10): every swap asks once, "Just this
  // session" or "From now on". swapScope is the choice (the segmented control
  // reads the state); the refs are what handleConfirmSwap reads, because the
  // sheet's FlashList cells and the full-library picker call it from closures
  // that outlive a re-render. swapScopeOffered is false where a permanent swap
  // has no plan row to write (a freeform exercise) and on the "I can't do
  // this" route, which already asked "just for today, or from now on".
  // swapPlanFactsRef holds the plan's facts (version 2 only), read when the
  // sheet opens, for the muscle note and the focus allowance.
  const [swapScope, setSwapScope] = useState(SWAP_SCOPE.SESSION);
  const [swapScopeOffered, setSwapScopeOffered] = useState(false);
  return {
    showSwapModal,
    setShowSwapModal,
    swapCandidates,
    setSwapCandidates,
    swapNarrowedCount,
    setSwapNarrowedCount,
    swapStylePoolKey,
    setSwapStylePoolKey,
    swapStyleShowAll,
    setSwapStyleShowAll,
    swapClosedList,
    setSwapClosedList,
    swapUnavailable,
    setSwapUnavailable,
    swapScope,
    setSwapScope,
    swapScopeOffered,
    setSwapScopeOffered,
  };
}
