// Claude Haiku 5.5 on Amazon Bedrock, kept inside the EU. NEVER CALLED YET: written from the documentation on
// 25 Dec 2026, with no key to try it against. AWS pages: "Claude Haiku 5.5", "Use an Amazon Bedrock API key",
// "InvokeModel", "Request and Response", "Adaptive thinking", "Data retention".
//   - The "eu." profile routes a request by the region it is sent to. From each region listed below it can only run in
//     Frankfurt, Stockholm, Milan, Spain, Ireland or Paris. The same profile also takes requests in London and Zurich,
//     and then may run there, outside the EU, so those two are refused although their names start with "eu-".
//   - A Bedrock API key goes in a plain Authorization header. No request signing is needed.
//   - This model thinks unless told not to, and thinking would use up the output cap, so it is turned off.
//   - temperature, top_p and top_k are left out: Anthropic documents that this model refuses any but the defaults.
//   - Whether AWS keeps what is sent is a setting on the AWS account, per region, not part of a request. The founder sets
//     it to "none" in BEDROCK_REGION before this is switched on.
// Nothing here is logged, and an error carries the status only, never what the service said.
import { CUT_OFF, MAX_OUTPUT_TOKENS, REFUSED, type WordRequest } from './types.ts'

const MODEL = 'eu.anthropic.claude-haiku-5-5'
const DEFAULT_REGION = 'eu-west-1'
const EU_REGIONS = [
  'eu-central-1', // Frankfurt
  'eu-north-1', // Stockholm
  'eu-south-1', // Milan
  'eu-south-2', // Spain
  'eu-west-1', // Ireland
  'eu-west-3', // Paris
]

// The region to call, or null when the one named is not in the list. index.ts asks before anything is read or used.
export function bedrockRegion(): string | null {
  const region = Deno.env.get('BEDROCK_REGION') || DEFAULT_REGION
  return EU_REGIONS.includes(region) ? region : null
}

export async function word({ system, user, signal, maxTokens = MAX_OUTPUT_TOKENS }: WordRequest): Promise<string> {
  const key = Deno.env.get('BEDROCK_API_KEY')
  if (!key) throw new Error('no key')
  const region = bedrockRegion()
  if (!region) throw new Error('region not allowed')
  let res: Response
  try {
    res = await fetch(`https://bedrock-runtime.${region}.amazonaws.com/model/${MODEL}/invoke`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: maxTokens,
      thinking: { type: 'disabled' },
      system,
      messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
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
  const reply = await res.json()
  // Only a finished answer counts. A refusal ("refusal") may hold part of one, and cut off at the cap ("max_tokens") is
  // half a sentence, so the words of either are dropped.
  if (typeof reply?.stop_reason !== 'string') throw new Error('service answered without words')
  if (reply.stop_reason === 'refusal') return REFUSED
  if (reply.stop_reason === 'max_tokens') return CUT_OFF
  if (reply.stop_reason !== 'end_turn') return ''
  const words = Array.isArray(reply?.content)
    ? reply.content.filter((b: { type?: string; text?: unknown }) => b?.type === 'text' && typeof b.text === 'string')
    : []
  if (!words.length) throw new Error('service answered without words')
  return words.map((b: { text: string }) => b.text).join('')
}
