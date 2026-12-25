// A stand-in for the model service, for proving the whole path on a developer's own machine with no key. It calls
// nothing. index.ts refuses to run it anywhere but a local stack.
//
// Asked to judge an answer (only that message has a line starting "Answer: ") it says PASS, or FAIL when the question
// holds zz-judge-fail, so both ways through the second check can be seen.
import type { WordRequest } from './types.ts'

export async function word({ user }: WordRequest): Promise<string> {
  if (/^Answer: /m.test(user)) return /^Question: .*zz-judge-fail/m.test(user) ? 'FAIL' : 'PASS'
  const first = /^(f\d+) \|/m.exec(user)?.[1] ?? 'f1'
  const said = `Your coach looked at your recent workouts and decided from them. [[${first}]]`
  // A text with no question: two sentences, the fewest a workout note may hold.
  return /^Question: /m.test(user) ? said : `${said} That is what the coach works from next. [[${first}]]`
}
