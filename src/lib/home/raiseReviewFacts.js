/**
 * raiseReviewFacts: Today's loaded facts with anything raised since (src/hooks/useRaisedSafety.js) added, as
 * HomeScreen's loadFirstReviewFacts would have set them (ux-review item 42). `edFlagOpen` there is the wider verdict
 * (calm, an open flag, a failed read, a positive screening score); `weightFiguresWithheld` is the figures arm, which
 * an open flag trips and the score alone does not. Only ever adds a withhold. Pure.
 */
export function raiseReviewFacts(facts, { scoff = false, edFlag = false } = {}) {
  if (!facts || (!scoff && !edFlag)) return facts;
  return { ...facts, edFlagOpen: true, weightFiguresWithheld: facts.weightFiguresWithheld || edFlag };
}
