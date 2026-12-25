// What every service adapter takes and gives back: the raw words, or a throw when the service did not answer. CUT_OFF
// means it stopped at its output cap, empty words that it said nothing, REFUSED that the model itself declined; none can
// pass the answer check, and all three used the service.
export const REFUSED = '[refused]'
export const CUT_OFF = '[cut_off]'
// The service's own count of one call's tokens, and the model it was asked of.
export interface Usage { model: string; input: number; output: number }
// `model` and `onUsage` are for an adapter that offers a choice of models and reports tokens (cloudflare.ts); the others
// ignore both.
export interface WordRequest {
  system: string; user: string; signal: AbortSignal; maxTokens?: number; model?: string; onUsage?: (usage: Usage) => void
}
export type Word = (request: WordRequest) => Promise<string>

// The most a service may write, in its own tokens, for every adapter that is not told otherwise. Room for 90 words (MAX_ANSWER_WORDS) and six
// [[f12]] tokens on a tokenizer that splits English finely, so an answer the check would let through is never cut.
export const MAX_OUTPUT_TOKENS = 280

// The second call answers with one word.
export const JUDGE_OUTPUT_TOKENS = 8
