// Edge Function: coach-question ("Ask your coach", register D303)
//
// ON BY DEFAULT in the app (the owner, 25 Dec 2026). It needs the model service's key in this function's settings to answer, and
// EXPO_PUBLIC_ASK_COACH=0 in a build turns it off there. A person asks about their training; the app sends the coach's own sentences as facts; a small
// language model words an answer from them. It decides nothing and works out no figure.
//
// Sent to the service: the fixed rules, the question, the training facts, the units and which page it was asked from.
// Never an id, a name, an email or any body, food or health data. Nothing is stored but the count of uses. One line
// is logged per request, by done() and nowhere else: the status, which way it went and, for an answer that was not
// shown, the code of the rule it broke. Never the question, a fact, the answer, a topic or who asked.
//
// ORDER (pinned by coachQuestion.order.guard.test.js): running in the EU, sign-in, body and shape, topic screen, a
// service is set up, closed states, not too late, take one use, call the service, check the words, have the service
// judge them, answer. Everything before "take one use" refuses without using one up.
//
// THE USE IS GIVEN BACK only when the writing call itself failed before producing anything: not reached, timed out, or
// answered 4xx or 5xx. IT STAYS TAKEN once the service has been consumed, whatever became of the answer: shown, cut off
// at its output cap, empty, off topic, declined by the model, refused by the check, judged anything but PASS, or the
// judging call failing. Otherwise a question built to be refused could be asked again free for ever.
//
// A question is one of the closed list (limits.ts QUESTIONS): the request names its id and the words are taken from here.
// Text of the caller's own is a bad request.
//
// The person's own rows are read with their own sign-in. The service role does one thing here: it takes and gives back a
// use, for the id that sign-in proved.
//
// The same path words three texts nobody types a question for (limits.ts TEXT_KINDS): the note on a finished workout,
// the opening of the weekly review and why the plan changed. The request names the `kind` instead of a question, and
// has its own monthly count. `voice` is how the person likes the coach to word things.
//
// Needs migrate_212 applied first. Deploys with JWT verification on. The service is Cloudflare Workers AI on its free plan,
// default model @cf/google/gemma-4-26b-a4b-it: the owner's choice, 25 Dec 2026. Cloudflare does not promise where a request
// is processed. Secrets (founder action):
//   COACH_QUESTION_PROVIDER = cloudflare, with CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN
//   Optional, to compare models without a redeploy: COACH_QUESTION_WRITER_MODEL and COACH_QUESTION_JUDGE_MODEL, an id from
//     the list in providers/cloudflare.ts. Unset or unlisted: the writer is the default model, the judge the writer's.
// mistral and bedrock remain as untested alternatives:
//   COACH_QUESTION_PROVIDER = mistral, with MISTRAL_API_KEY
//     First check, with that key, that the model named in providers/mistral.ts is in the EU host's own list of models:
//     Mistral's public pages say regional hosts carry only some models and do not say which.
//   COACH_QUESTION_PROVIDER = bedrock, with BEDROCK_API_KEY and, if not eu-west-1, BEDROCK_REGION
//     First set the AWS account's data retention to "none" in that region (providers/bedrock.ts).
// COACH_QUESTION_JUDGE = 0 turns the second call off on a local stack only; a hosted project always judges.
// Until the service and its key are set, or when the region is not an allowed one, it answers 503 before it reads any row
// or takes a use, and the app shows the coach's own notes instead. So it is safe to deploy before the key is set.
//
// Every refusal is { error: <one word> }: not_signed_in 401, bad_request and refused_topic 400, withheld 403, cap 429,
// unavailable 503.
//
// For whoever tests it signed in, beside what the app reads: a 200 fallback carries `reason` (empty, model_refused,
// judge_fail, judge_unclear, judge_error, or the code of the rule the words broke); the 503 of a service that failed
// carries `reason` (service_<status>, service_timeout, service_unreached or service_failed); an answer carries `ms`, the time since the
// request arrived, and `tokens` for the write and judge calls when the adapter reports them. Never any words or prompt.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.4'
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { readBoundedJson } from '../_shared/boundedJson.ts'
import { checkAnswer, checkCoachText } from './checkAnswer.ts'
import { figuresWithheld } from './closedStates.ts'
import { holdsContact } from './contact.ts'
import {
  MAX_BODY_BYTES, MAX_FACT_CHARS_TOTAL, MAX_FACTS, MAX_LABEL_CHARS, MAX_VALUE_CHARS,
  QUESTIONS, SERVICE_TIMEOUT_MS, SURFACES, TEXT_KINDS, UNITS, VOICES, WIRE_VERSION,
} from './limits.ts'
import { bedrockRegion, word as bedrock } from './providers/bedrock.ts'
import { cloudflareModel, word as cloudflare } from './providers/cloudflare.ts'
import { word as mistral } from './providers/mistral.ts'
import { word as stub } from './providers/stub.ts'
import { CUT_OFF, JUDGE_OUTPUT_TOKENS, REFUSED, type Usage, type Word, type WordRequest } from './providers/types.ts'
import {
  answerRules, buildJudgeMessage, buildUserMessage, type CoachQuestion, type Fact, judgeRules, liftNames, textRules,
} from './rules.ts'
import { screenTopic } from './screenTopic.ts'

// Where Supabase may run this function: its three regions inside the EU (Ireland, Paris, Frankfurt). eu-west-2 is London
// and eu-central-2 is Zurich, so neither is here.
const EU_REGIONS = ['eu-west-1', 'eu-west-3', 'eu-central-1']

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type Branch =
  | 'method' | 'outside_eu' | 'no_env' | 'not_signed_in' | 'bad_request' | 'refused_topic' | 'no_service' | 'withheld'
  | 'too_late' | 'claim_failed' | 'cap' | 'app_cap' | 'service_failed' | 'off_topic' | 'fallback' | 'answered' | 'error'

// The one way out, and the one line logged. `reason` is a code from checkAnswer, judgedAgainst or here, never any words.
function done(branch: Branch, status: number, body: unknown, reason?: string | null): Response {
  console.log(JSON.stringify({ fn: 'coach-question', status, branch, reason: reason ?? undefined }))
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Supabase runs a function in the region nearest the caller unless the call names one, and says which in SB_REGION. The
// app names eu-west-1; this is the second lock. Not set, as on a local stack, is allowed.
function outsideEu(): boolean {
  const region = Deno.env.get('SB_REGION')
  return Boolean(region) && !EU_REGIONS.includes(region as string)
}

// Local means Supabase's own address for this function is a plain-http one on this machine or inside the local Docker
// stack. A hosted project's is always https://<ref>.supabase.co, and Supabase refuses a secret named SUPABASE_*, so no
// setting on a hosted project can make this true.
function runningLocally(): boolean {
  try {
    const url = new URL(Deno.env.get('SUPABASE_URL') ?? '')
    return url.protocol === 'http:'
      && (['localhost', '127.0.0.1', 'kong'].includes(url.hostname) || url.hostname.startsWith('supabase_kong_'))
  } catch (_) {
    return false
  }
}

// The service that words the answers, or null when none is set up.
function chosenService(): Word | null {
  const name = Deno.env.get('COACH_QUESTION_PROVIDER')
  if (name === 'cloudflare' && Deno.env.get('CLOUDFLARE_ACCOUNT_ID') && Deno.env.get('CLOUDFLARE_API_TOKEN')) return cloudflare
  if (name === 'mistral' && Deno.env.get('MISTRAL_API_KEY')) return mistral
  if (name === 'bedrock' && Deno.env.get('BEDROCK_API_KEY') && bedrockRegion()) return bedrock
  if (name === 'stub' && runningLocally()) return stub
  return null
}

// One budget, SERVICE_TIMEOUT_MS (6 s), from the request arriving to the answer: sign-in, the rows, taking the use, writing
// and judging. The writer has what is left less the judge's least; the judge has what is left, and never under that least.
const JUDGE_MIN_MS = 1500
const WRITE_MIN_MS = 1000

// A use is only taken while both calls still fit. Everything before that is raced against the same moment, because none of
// it has a timeout of its own.
const CLAIM_BY_MS = SERVICE_TIMEOUT_MS - JUDGE_MIN_MS - WRITE_MIN_MS
const TOO_LATE = new Error('too late')

function before<T>(deadline: number, work: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(TOO_LATE), Math.max(0, deadline - Date.now()))
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

// The shared check is plain JavaScript; this is what it takes, for Deno's checker.
type Checked = { ok: boolean; offTopic: boolean; reason: string | null }
const check = checkAnswer as unknown as (answer: string, factIds: string[], labels: string[], factValues: string[]) => Checked
const checkText = checkCoachText as unknown as (kind: string, answer: string, factIds: string[], labels: string[], factValues: string[]) => Checked

async function within(ms: number, word: Word, request: Omit<WordRequest, 'signal'>): Promise<string> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), ms)
  try {
    return await word({ ...request, signal: abort.signal })
  } catch (e) {
    throw abort.signal.aborted ? new Error('service timed out') : e
  } finally {
    clearTimeout(timer)
  }
}

// The writer's failure as a code. An adapter's error carries the status only, and only the status is taken from it.
function serviceReason(e: unknown): string {
  const message = e instanceof Error ? e.message : ''
  const status = /^service answered (\d{3})$/.exec(message)
  if (status) return `service_${status[1]}`
  if (message === 'service timed out') return 'service_timeout'
  return message === 'service not reached' ? 'service_unreached' : 'service_failed'
}

// Why the service, asked to judge the answer, does not let it through, or null when it does. Only PASS does.
async function judgedAgainst(
  word: Word, { facts, question, kind, voice }: CoachQuestion, answer: string, ms: number, extra: Pick<WordRequest, 'model' | 'onUsage'>,
): Promise<string | null> {
  if (Deno.env.get('COACH_QUESTION_JUDGE') === '0' && runningLocally()) return null
  try {
    const verdict = (await within(ms, word, {
      system: judgeRules(kind, voice), user: buildJudgeMessage({ facts, question, answer }), maxTokens: JUDGE_OUTPUT_TOKENS,
      ...extra,
    })).trim()
    if (/^pass\.?$/i.test(verdict)) return null
    return /^fail\.?$/i.test(verdict) ? 'judge_fail' : 'judge_unclear'
  } catch (_) {
    return 'judge_error'
  }
}

const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max

// The request when every part of it is the shape the app sends, else null.
function readQuestion(body: unknown): CoachQuestion | null {
  const b = body as Record<string, unknown> | null
  if (!b || typeof b !== 'object' || b.v !== WIRE_VERSION) return null
  if (!SURFACES.includes(b.surface as string) || !UNITS.includes(b.units as string)) return null
  // A text nobody asked for names its kind; a question names its id from the list. Neither brings words of its own.
  const kind = b.kind == null ? null : b.kind as string
  if (b.question != null) return null
  if (kind !== null && (!TEXT_KINDS.includes(kind) || b.questionId != null)) return null
  const listed = typeof b.questionId === 'string' && Object.prototype.hasOwnProperty.call(QUESTIONS, b.questionId)
  if (kind === null && !listed) return null
  if (b.voice != null && !VOICES.includes(b.voice as string)) return null
  if (!Array.isArray(b.facts) || b.facts.length < 1 || b.facts.length > MAX_FACTS) return null

  const facts: Fact[] = []
  const ids = new Set<string>()
  let chars = 0
  for (const f of b.facts) {
    const n = /^f([1-9]\d?)$/.exec(typeof f?.id === 'string' ? f.id : '')
    if (!n || Number(n[1]) > MAX_FACTS || ids.has(f.id)) return null
    if (!text(f.label, MAX_LABEL_CHARS) || !text(f.value, MAX_VALUE_CHARS)) return null
    ids.add(f.id)
    chars += f.label.length + f.value.length
    facts.push({ id: f.id, label: f.label, value: f.value })
  }
  if (chars > MAX_FACT_CHARS_TOTAL) return null
  return { surface: b.surface as string, units: b.units as string, question: kind ? '' : (QUESTIONS as Record<string, string>)[b.questionId as string], facts, kind, voice: (b.voice as string) ?? 'straight' }
}

serve(async (req) => {
  const arrived = Date.now()
  const claimBy = arrived + CLAIM_BY_MS
  const answerBy = arrived + SERVICE_TIMEOUT_MS
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return done('method', 405, { error: 'bad_request' })

  // Before anything the person sent is read.
  if (outsideEu()) return done('outside_eu', 503, { error: 'unavailable' })

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !anonKey || !serviceRoleKey) return done('no_env', 503, { error: 'unavailable' })

    // 1. Sign-in.
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return done('not_signed_in', 401, { error: 'not_signed_in' })
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: { user }, error: userErr } = await before(claimBy, userClient.auth.getUser())
    if (userErr || !user) return done('not_signed_in', 401, { error: 'not_signed_in' })

    // 2. Body and shape. Too large, not JSON and the wrong shape all read the same to the app.
    const body = await before(claimBy, readBoundedJson<unknown>(req, MAX_BODY_BYTES).catch(() => null))
    const asked = readQuestion(body)
    if (!asked) return done('bad_request', 400, { error: 'bad_request' })

    // 3. Topic screen, over the question (which must also be in English) and every fact. Any topic it names is refused, and
    // so is an email address, a phone number or a link: none of them may reach the service.
    const factTexts = asked.facts.flatMap((f) => [f.label, f.value])
    if ((!asked.kind && screenTopic(asked.question, { question: true }) !== null) || factTexts.some((t) => screenTopic(t) !== null)
      || [asked.question, ...factTexts].some(holdsContact)) {
      return done('refused_topic', 400, { error: 'refused_topic' })
    }

    // 4. A service is set up.
    const word = chosenService()
    if (!word) return done('no_service', 503, { error: 'unavailable' })

    // 5. Closed states, from the person's own rows.
    if (await before(claimBy, figuresWithheld(userClient, user.id))) return done('withheld', 403, { error: 'withheld' })

    // 6. Take one use, unless the app would have given up before the answer came. The person's own sign-in may not do this
    // (migrate_212), so the service role does, and only for the id proved in step 1.
    if (Date.now() > claimBy) throw TOO_LATE
    const counter = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })
    // The texts nobody asked for are counted apart from the questions; both count against the whole app's month.
    const { data: claim, error: claimErr } = await counter.rpc(asked.kind ? 'coach_note_claim' : 'coach_question_claim', { _user_id: user.id })
    if (claimErr || !claim) return done('claim_failed', 503, { error: 'unavailable' })
    if (claim.granted !== true) {
      return claim.refusal === 'cap'
        ? done('cap', 429, { error: 'cap', resetsOn: claim.resets_on })
        : done('app_cap', 503, { error: 'unavailable' })
    }

    // Gives the use back, and says how many are left. One that could not be given back is not counted as if it were.
    const giveBack = async (): Promise<number> => {
      const { data } = await counter.rpc(asked.kind ? 'coach_note_release' : 'coach_question_release', { _user_id: user.id, _receipt: claim.receipt })
      return data === true ? claim.remaining + 1 : claim.remaining
    }
    const fallback = (remaining: number, reason: string | null) => (
      done('fallback', 200, { v: WIRE_VERSION, fallback: true, remaining, reason }, reason)
    )

    // 7. The service writes, once. No second try: a retry would double the cost of every bad answer.
    const writer = cloudflareModel(Deno.env.get('COACH_QUESTION_WRITER_MODEL'))
    const judge = cloudflareModel(Deno.env.get('COACH_QUESTION_JUDGE_MODEL'), writer)
    const tokens: { write?: Usage; judge?: Usage } = {}
    let words: string
    try {
      const system = asked.kind ? textRules(asked.kind, asked.voice) : answerRules(asked.voice)
      words = await within(Math.max(0, answerBy - JUDGE_MIN_MS - Date.now()), word, {
        system, user: buildUserMessage(asked), model: writer, onUsage: (u) => { tokens.write = u },
      })
    } catch (e) {
      const reason = serviceReason(e)
      // Given back only when nothing was produced: the call did not get through, ran out of time or was turned away.
      if (/^service_(\d{3}|timeout|unreached)$/.test(reason)) await giveBack()
      return done('service_failed', 503, { error: 'unavailable', reason }, reason)
    }
    if (words === CUT_OFF) return fallback(claim.remaining, 'cut_off')
    if (!words.trim()) return fallback(claim.remaining, 'empty')
    if (words === REFUSED) return fallback(claim.remaining, 'model_refused')

    // 8. The words are checked before they leave; the app checks them again.
    const { facts } = asked
    const ids = facts.map((f) => f.id)
    const values = facts.map((f) => f.value)
    const checked = asked.kind
      ? checkText(asked.kind, words, ids, liftNames(facts), values)
      : check(words, ids, liftNames(facts), values)
    if (checked.offTopic) return done('off_topic', 200, { v: WIRE_VERSION, offTopic: true, remaining: claim.remaining })
    if (!checked.ok) return fallback(claim.remaining, checked.reason)

    // 9. Words that pass are judged by the service, in a second call.
    const judgeMs = Math.max(JUDGE_MIN_MS, answerBy - Date.now())
    const refusedFor = await judgedAgainst(word, asked, words, judgeMs, { model: judge, onUsage: (u) => { tokens.judge = u } })
    if (refusedFor) return fallback(claim.remaining, refusedFor)
    const ms = Date.now() - arrived
    const counted = tokens.write ? { tokens } : null
    return done('answered', 200, { v: WIRE_VERSION, answer: words.trim(), remaining: claim.remaining, ms, ...counted })
  } catch (e) {
    return done(e === TOO_LATE ? 'too_late' : 'error', 503, { error: 'unavailable' })
  }
})
