// Mistral's chat endpoint on its EU regional host. Checked against Mistral's public documentation on 25 Dec 2026
// ("Chat", "Regional inference", "Reasoning", "Mistral Small 4", "Pricing"):
//   - api.eu.mistral.ai is the host whose inference runs in the EU (Mistral lists data centres in EU and EFTA
//     countries). The general host, api.mistral.ai, makes no promise about where a request runs, so it is never used.
//   - The model is named by its release, not by the "latest" alias, so it cannot change under the app unannounced.
//   - reasoning_effort 'none' makes message.content a plain string with no thinking in it.
// Nothing here is logged, and an error carries the status only, never what the service said.
import { CUT_OFF, MAX_OUTPUT_TOKENS, type WordRequest } from './types.ts'

const URL_EU = 'https://api.eu.mistral.ai/v1/chat/completions'
const MODEL = 'mistral-small-2603'
const TEMPERATURE = 0.2

export async function word({ system, user, signal, maxTokens = MAX_OUTPUT_TOKENS }: WordRequest): Promise<string> {
  const key = Deno.env.get('MISTRAL_API_KEY')
  if (!key) throw new Error('no key')
  let res: Response
  try {
    res = await fetch(URL_EU, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      temperature: TEMPERATURE,
      max_tokens: maxTokens,
      reasoning_effort: 'none',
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
  const choice = (await res.json())?.choices?.[0]
  // Cut off at the token ceiling: half a sentence is not an answer.
  if (choice?.finish_reason === 'length') return CUT_OFF
  const content = choice?.message?.content
  if (typeof content !== 'string') throw new Error('service answered without words')
  return content
}
