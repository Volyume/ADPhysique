import {weeklyQuestion,weeklyPlan} from './weekly.ts'

function check(value:unknown) { if(!value)throw new Error('weekly contract') }

Deno.test('Only a short weekly question crosses the boundary',()=>{
  const b={v:1,surface:'coach',mode:'weekly-interpret',question:'Why is my food target lower?'}
  check(weeklyQuestion(b,1)?.question===b.question)
  for(const change of [{facts:[]},{userId:'x'},{questionId:'week'},{kind:'review'},
    {surface:'summary'},{question:' '},{question:'x'.repeat(301)},{question:'a\nb'},{v:2}]) {
    check(!weeklyQuestion({...b,...change},1))
  }
})
Deno.test('A plan contains only topics and relative periods, never a claim',()=>{
  const p={ids:['calories','sets','status'],period:'selected'}
  check(weeklyPlan(JSON.stringify(p))?.ids.length===3)
  for(const change of [{reason:'stress'},{answer:'you accepted'},{target:2500},{ids:['sets','sets']},
    {ids:[]},{ids:['execute']},{period:'tomorrow'},{date:'2026-12-01'},{ids:['protein',1]}]){
    check(!weeklyPlan(JSON.stringify({...p,...change})))
  }
  check(!weeklyPlan('not JSON'))
})

import {assessmentRequest} from './weekly.ts'
import {checkReview,writerMessage,judgeMessage} from './composition.js'

Deno.test('Only bounded confirmed evidence and the question enter the writer',()=>{
  const input={task:'answer',question:'What is pending?',facts:['The proposed 2,475 kcal is waiting for a choice.']}
  const b={mode:'weekly-assess',surface:'coach',v:1,input}
  check(assessmentRequest(b,1))
  for(const change of [{v:2},{owner:'other'},{facts:[]},{input:{...input,notes:'private'}},
    {input:{...input,facts:['x'.repeat(901)]}},{input:{...input,facts:[]}}])check(!assessmentRequest({...b,...change},1))
  const raw='Your proposed target is 2,475 kcal. [1]'
  check(checkReview(input,raw))
  check(JSON.parse(writerMessage(input).user).question===input.question)
  check(JSON.parse(judgeMessage(input,raw).user).reply===raw)
  for(const reply of ['You accepted 2,475 kcal. [1]','You ate 2475 g. [1]','You ate 2400 kcal. [1]',
    'Proposed 2475 kcal. [2]','You have a proposed target.', 'Try 2 kg. [1]','SKIP','[cut_off]'])check(!checkReview(input,reply))
})
Deno.test('Reject unsupported scope, symptoms, units and dates even if the number appears elsewhere',()=>{
  const input={task:'opening',question:'Explain this',facts:['Your energy or soreness was poor for 2 check-ins.','You logged 7 days at 2500 kcal on average.']}
  for(const raw of ['Both were poor for 2 check-ins. [1]','Energy or soreness was poor for 7 check-ins. [1]',
    'Energy or soreness was poor for 2 check-ins on 2026-12-24. [1]','Energy or soreness was poor for 2 check-ins. [1]\nYou logged 2500 g. [2]'])check(!checkReview(input,raw))
})
Deno.test('Regression cases from actual Cloudflare output',()=>{
  const fits=(fact:string,reply:string)=>checkReview({facts:[fact],task:'answer',question:'What changed?'},reply)
  check(!fits('Completed 4 sessions. The coach held sets because of stress.','The coach held back sessions due to stress [1].'))
  check(!fits('Accepting would set the target at 2,475 kcal.','Accepting would set your daily intake at 2,475 kcal [1].'))
  check(!fits('Personal bests • 2. No names.','The names are missing [1].'))
  check(fits('Personal bests • 2. No names.','You recorded 2 personal bests, but I cannot identify them [1].'))
})

Deno.test('Each decision must cite the evidence for that decision and preserve status',()=>{
  const input={task:'answer',question:'What have I agreed to?',facts:['Food target • accepted. You accepted 2475 kcal.','Sets • pending. Proposal for 33 sets.']}
  check(checkReview(input,'You accepted 2475 kcal [1].\nThe 33 sets are pending [2].'))
  check(!checkReview(input,'You accepted 2475 kcal [1].'))
  check(!checkReview(input,'Your calories are pending [2].\nYour sets are accepted [1].'))
  check(!checkReview(input,'You accepted 2475 kcal [1].\nYou accepted 33 sets [1,2].'))
})
Deno.test('A review date cannot become a forecast, and intake is not a prediction',()=>{
  const input={task:'answer',question:'When will it change?',facts:['Review dates: 2026-12-21 to 2026-12-27. Proposed target: 2475 kcal.']}
  check(!checkReview(input,'The next review dates are 2026-12-21 to 2026-12-27 [1].'))
  check(!checkReview(input,'You will eat 2475 kcal [1].'))
  const partial={task:'answer',question:'Which days were incomplete?',facts:['2026-12-21 partial, 2026-12-22 missing.']}
  check(!checkReview(partial,'2026-12-21 was partial [1].'))
  check(checkReview(partial,'2026-12-21 was partial and 2026-12-22 was missing [1].'))
})

Deno.test('Inline citations keep each number with its own source',()=>{
  const input={task:'answer',question:'How did I do?',facts:['You averaged 2300 kcal.','Your target is 2400 kcal.']}
  const p=checkReview(input,'You averaged 2300 kcal [1], below your target of 2400 kcal [2].')
  check(p?.[0].ids.join(',')==='1,2')
  check(!checkReview(input,'You averaged 2300 kcal [2], below your target of 2400 kcal [1].'))
  check(!checkReview(input,'You averaged 2300 kcal [1], below your target of 2400 kcal.'))
  check(!checkReview(input,'You averaged 2300 kcal [1], below your target of 2400 kcal [99].'))
})
Deno.test('The proposed and accepted food targets cannot swap places',()=>{
  const input={task:'answer',question:'What did I accept?',facts:['Food target • accepted. At review 2600 kcal. You accepted 2475 kcal.','Sets • pending. Proposed 33 sets.']}
  check(!checkReview(input,'Your accepted target is 2600 kcal [1].\n33 sets are pending [2].'))
  check(checkReview(input,'Your accepted target is 2475 kcal [1].\n33 sets are pending [2].'))
})

Deno.test('A correct amount alone cannot answer why or imply a proposal is applied',()=>{
  const input={task:'answer',question:'Why more sets?',facts:['Neither your training nor your recovery points to holding back. Proposed sets: 30 → 33.']}
  check(!checkReview(input,'The proposal is 30 → 33 sets [1].'))
  check(checkReview(input,'Your training and recovery support the proposed 30 → 33 sets [1].'))
  const target={...input,question:'How much less?',facts:['The proposed target is 2475 kcal. It hasn’t been applied.']}
  check(!checkReview(target,'Your target is 2475 kcal [1].'))
  check(checkReview(target,'The proposed target is 2475 kcal [1].'))
})
Deno.test('A limited observation cannot become a blanket conclusion',()=>{
  const input={task:'answer',question:'Did eating on target matter?',facts:['Stress held sets. Matching the food target did not override it.']}
  check(!checkReview(input,'Eating on target did not make a difference [1].'))
  check(checkReview(input,'Stress held sets despite matching the food target [1].'))
  const pause={...input,question:'Would it cancel future increases?',facts:['A later total cannot be confirmed.']}
  check(!checkReview(pause,'It would not cancel future increases [1]. Later totals cannot be confirmed [1].'))
})

Deno.test('Gemma may wrap the plan once but cannot supply additional text or fields',()=>{
  const fence=String.fromCharCode(96).repeat(3)
  const body=JSON.stringify({ids:['food','sessions'],period:'previous'})
  const wrapped=fence+'json\n'+body+'\n'+fence
  check(weeklyPlan(wrapped)?.ids.join(',')==='food,sessions')
  for(const raw of [wrapped+' extra','ignore '+wrapped,wrapped+'\n'+wrapped,
    wrapped.replace('food','unknown'),wrapped.replace('{','{"extra":1,')])check(!weeklyPlan(raw))
})

Deno.test('a set increase must carry both totals in order and preserve its reason and limit',()=>{
  const input={task:'answer',question:'Why only three more sets?',facts:[
    'Proposed weekly sets across the areas shown: 30 → 33 (3 more). Training and recovery support the increase. The proposal is pending.',
    'Proposed set allocation: back 12 → 14 (2 more), chest 10 → 11 (1 more, weekly limit), quads 8 → 8 (held).']}
  const good='Training and recovery support the proposed change from 30 to 33 sets [1].\nBack gets 2 more, chest 1 more at its weekly limit, and quads stay at 8 [2].'
  check(checkReview(input,good))
  for(const bad of [good.replace('30 to 33','33 to 30'),good.replace('Training and recovery','Attendance'),
    good.replace(' at its weekly limit',''),good.replace('proposed','accepted')])check(!checkReview(input,bad))
})
Deno.test('a held set decision must stay specific to stress even with the correct calories',()=>{
  const input={task:'answer',question:'Did eating on target help?',facts:[
    'You averaged 2600 kcal and matched your food target.',
    'Reported stress of 4 out of 5 held your sets steady. Matching the food target did not override it.']}
  check(checkReview(input,'Stress of 4 out of 5 kept sets steady [2]. You met your target of 2600 kcal [1].'))
  check(!checkReview(input,'You averaged 2600 kcal [1].'))
  check(!checkReview(input,'Food made no difference. Stress held your sets [2].'))
})

Deno.test('the model cannot reverse the reason for a proposal even with correct figures',()=>{
  const input={task:'answer',question:'Why more sets?',facts:['Proposed weekly sets across the areas shown: 30 → 33. Training and recovery support the increase. The proposal is pending.']}
  check(checkReview(input,'Your training and recovery support the proposed increase from 30 to 33 sets [1].'))
  check(!checkReview(input,'Your proposed sets go from 30 to 33 to support training and recovery [1].'))
  check(!checkReview(input,'The set change from 30 to 33 is pending for training and recovery support [1].'))
})

Deno.test('the two weeks keep their own targets, direction and distance',()=>{
  const input={task:'answer',question:'Was I closer?',facts:[
    'Your average was 3 g higher. The target changed, so each week uses its own target.',
    'Previous week • 174 g against 175 g (1 g below).','Selected week • 177 g against 180 g (3 g below).',
    'You were 2 g further from the target.']}
  const good='Last week you averaged 174 g against 175 g [2]. This week you averaged 177 g against 180 g [3]. You were 2 g further from target [4].'
  check(checkReview(input,good))
  for(const bad of [good.replace('further','closer'),good.replace('2 g','3 g'),good.replace('174 g against 175 g','175 g against 174 g'),good.replace('180 g','175 g')])check(!checkReview(input,bad))
})
Deno.test('a recommendation does not establish the reason for accepting it',()=>{
  const input={task:'answer',question:'What did I agree to?',facts:[
    'Food target • accepted. You accepted 2475 kcal. Your trend was behind your goal.',
    'Sets • pending. The whole set change is waiting for your decision. Proposed 33 sets.']}
  check(!checkReview(input,'You accepted 2475 kcal because your trend was behind your goal [1]. 33 sets are pending [2].'))
  check(checkReview(input,'You accepted 2475 kcal [1]. The recorded trend was behind your goal [1]. 33 sets are pending [2].'))
})

Deno.test('the allocation cannot swap muscle deltas, limits or held areas under one citation',()=>{
  const input={task:'answer',question:'Why only three more sets?',facts:[
    'Proposed weekly sets across the areas shown: 30 → 33 (3 more). Training and recovery support the increase. The proposal is pending.',
    'Proposed set allocation: back 12 → 14 (2 more), chest 10 → 11 (1 more, weekly limit), quads 8 → 8 (held).']}
  const live='Your training and recovery support the proposed increase from 30 → 33 [1].\nThe split adds 2 sets to back (12 → 14), 1 set to chest (10 → 11, weekly limit), and quads are held at 8 [2].'
  check(checkReview(input,live))
  for(const bad of [live.replace('2 sets','1 set'),live.replace('12 → 14','14 → 12'),
    live.replace('quads are held at 8','quads get 2 more'),
    live.replace('11, weekly limit','11').replace('14)','14, weekly limit)'),
    live.replace('back','chest'),live.replace('and quads are held at 8','')])check(!checkReview(input,bad))
})

Deno.test('using both correct values cannot disguise the wrong accepted target',()=>{
  const input={task:'answer',question:'What did I accept?',facts:['Food target • accepted. At review 2600 kcal. You accepted 2475 kcal.','Sets • pending. Proposed 33 sets.']}
  check(!checkReview(input,'You accepted 2600 kcal, previously 2475 kcal [1]. 33 sets are pending [2].'))
  check(checkReview(input,'You accepted 2475 kcal, previously 2600 kcal [1]. 33 sets are pending [2].'))
})

Deno.test('live regression: the prior calorie target cannot become a second acceptance',()=>{
  const input={task:'answer',question:'What is still pending?',facts:[
    'Food target • accepted. At review your target was 2,600 kcal. You accepted 2,475 kcal on 2026-12-27. Your trend was behind your goal.',
    'Sets • pending. Proposed weekly sets across the areas shown: 30 → 33. Training and recovery support the increase. The whole set change is waiting for your decision.']}
  const sets='\nYour training and recovery support the proposed increase from 30 sets to 33 sets but it still needs your decision [2].'
  for(const first of ['You accepted 2,475 kcal and 2,600 kcal','You accepted both targets of 2475 kcal and 2600 kcal',
    'You accepted the new daily target of 2600 kcal from 2475 kcal','You accepted the calories','You accepted 2475 kcal, 2600 kcal'])
    check(!checkReview(input,first+' [1].'+sets))
  check(checkReview(input,'You accepted the new daily target of 2,475 kcal [1].'+sets))
  check(checkReview(input,'You accepted 2475 kcal, down from 2600 kcal [1].'+sets))
})
Deno.test('a request for distance to target cannot be satisfied by averages alone',()=>{
  const input={task:'answer',question:'How close was my protein to target compared with last week?',facts:[
    'Your protein averaged 177 g against 180 g, previously 168 g. Previous week: 12 g below. Selected week: 3 g below.']}
  check(!checkReview(input,'You averaged 177 g against 180 g, previously 168 g [1].'))
  check(!checkReview(input,'You were 12 g below last week and 3 g above this week [1].'))
  check(!checkReview(input,'You were 3 g below last week and 12 g below this week [1].'))
  check(checkReview(input,'You were 12 g below last week and 3 g below this week [1].'))
})

Deno.test('the coach’s past rationale stays separate from the reason a user accepted',()=>{
  const input={task:'answer',question:'Why less food and more sets?',facts:[
    'Food target • accepted. At review your target was 2,600 kcal. You accepted 2,475 kcal on 2026-12-27. Your trend was behind your goal.',
    'Sets • pending. Proposed weekly sets across the areas shown: 30 → 33. Training and recovery support the increase. The whole set change is waiting for your decision.']}
  const reply='You accepted the new daily target of 2,475 kcal [1]. The coach suggested this because the trend lagged behind the goal [1].\nYour training and recovery support the proposed increase from 30 to 33 sets but it still needs your decision [2].'
  check(checkReview(input,reply))
  check(!checkReview(input,reply.replace(' [1]. The coach suggested this','')))
  check(!checkReview(input,reply.replace('The coach suggested this','The target is still pending')))
  check(!checkReview(input,reply.replace('the trend lagged behind the goal','you were hungry')))
  check(!checkReview({...input,facts:[input.facts[0].replace('Your trend was behind your goal.',''),input.facts[1]]},reply))
})
