// Google's Gemma 4 26B on Cloudflare Workers AI, on the free plan: the owner's choice, 25 December 2026. NEVER CALLED
// YET: written from Cloudflare's documentation that day, with no token to try it against. Pages under
// developers.cloudflare.com/workers-ai: "gemma-4-26b-a4b-it", "OpenAI compatible API endpoints", "Pricing", "Errors".
//   - Cloudflare does not promise where a request is processed, so it may be processed outside the EU. This is not the
//     EU guarantee that mistral.ts and bedrock.ts give.
//   - Free: 10,000 Neurons a day, reset at 00:00 UTC (this model: 9,091 per million input tokens, 27,273 per million
//     output). When they are used up the service answers 429 (code 3036) until the reset; a busy service answers 429
//     too (3040). Either is a service failure like any other: the use is given back and the app shows the coach's own
//     sentences.
//   - The default model thinks unless told not to, and thinking would use up the output cap, so enable_thinking is
//     false. The switch is documented in the model's input schema and binding examples, not on the compatible endpoint's
//     page. Only message.content is ever read, so reasoning returned in any other field is dropped.
//   - max_tokens is marked deprecated for that model, so the cap is sent as max_completion_tokens.
// OTHER MODELS, to compare against it (MODELS below; no other id is ever sent). Neurons per million tokens, in / out:
//   - gpt-oss-20b (18,182 / 27,273): cannot have reasoning switched off (low is the least, and its input schema has no
//     field for the level). Reasoning counts against the cap, so it gets REASONING_ALLOWANCE on top, as max_tokens, the
//     one cap its schema has.
//   - qwen3.8-27b (40,909 / 290,909): enable_thinking false, as the default.
//   - inkling-2-small (27,273 / 90,909): reasoning_effort none. PAID ONLY: not available on the free plan.
// Nothing here is logged, and an error carries the status only: never what the service said, and never the address,
// which holds the account id.
import { CUT_OFF, MAX_OUTPUT_TOKENS, REFUSED, type Usage, type WordRequest } from './types.ts'

const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it'
const TEMPERATURE = 0.2
const REASONING_ALLOWANCE = 1024

// Each model's own part of the request: its output cap and how its thinking is switched off.
const noThinking = (cap: number) => ({ max_completion_tokens: cap, chat_template_kwargs: { enable_thinking: false } })
const MODELS: Record<string, (cap: number) => Record<string, unknown>> = {
  [DEFAULT_MODEL]: noThinking,
  '@cf/openai/gpt-oss-20b': (cap) => ({ max_tokens: cap + REASONING_ALLOWANCE }),
  '@cf/qwen/qwen3.8-27b': noThinking,
  '@cf/thinkingmachines/inkling-2-small': (cap) => ({ max_completion_tokens: cap, reasoning_effort: 'none' }),
}

// Neurons per million tokens, in and out, for the day's count (migrate_215).
const NEURONS_PER_MILLION: Record<string, [number, number]> = {
  [DEFAULT_MODEL]: [9091, 27273],
  '@cf/openai/gpt-oss-20b': [18182, 27273],
  '@cf/qwen/qwen3.8-27b': [40909, 290909],
  '@cf/thinkingmachines/inkling-2-small': [27273, 90909],
}

// An estimate of what one call used of the allowance; nothing for a model that is not in the list.
export function neurons({ model, input, output }: Usage): number {
  const rate = NEURONS_PER_MILLION[model]
  return rate ? (input * rate[0] + output * rate[1]) / 1_000_000 : 0
}

// The model named, when it is one of those above; else `fallback`.
export function cloudflareModel(name: string | undefined, fallback: string = DEFAULT_MODEL): string {
  return name && Object.prototype.hasOwnProperty.call(MODELS, name) ? name : fallback
}

export async function word(
  { system, user, signal, maxTokens = MAX_OUTPUT_TOKENS, model, onUsage }: WordRequest,
): Promise<string> {
  const asked = cloudflareModel(model)
  const account = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
  const token = Deno.env.get('CLOUDFLARE_API_TOKEN')
  if (!account || !token) throw new Error('no key')
  let res: Response
  try {
    res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/v1/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        model: asked,
        temperature: TEMPERATURE,
        ...MODELS[asked](maxTokens),
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
      signal,
    })
  } catch (_) {
    throw new Error('service not reached')
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => {})
    throw new Error(`service answered ${res.status}`)
  }
  const data = await res.json().catch(() => null)
  const input = data?.usage?.prompt_tokens
  const output = data?.usage?.completion_tokens
  if (typeof input === 'number' && typeof output === 'number') onUsage?.({ model: asked, input, output })
  const choice = data?.choices?.[0]
  // Cut off at the token ceiling: half a sentence is not an answer.
  if (choice?.finish_reason === 'length') return CUT_OFF
  // The model or a filter declined: marked as bedrock.ts marks a refusal, whatever part of an answer it holds.
  if (choice?.finish_reason === 'content_filter' || choice?.message?.refusal) return REFUSED
  const content = choice?.message?.content
  if (typeof content !== 'string') throw new Error('service answered without words')
  return content
}
