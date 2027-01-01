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

import {compositionRequest,checkedComposition} from './weekly.ts'
import {optionsFor,renderComposition} from './composition.js'

Deno.test('Only approved labels reach the writer, without question, notes or values',()=>{
  const b={v:1,surface:'coach',mode:'weekly-compose',subjects:['sessions','stressHold']}
  check(compositionRequest(b,1)?.length===2)
  for(const change of [{facts:[]},{question:'text'},{v:3},{subjects:['sets']},{subjects:['sets','sets']},
    {subjects:['sessions','my note']},{subjects:['food','constructor']},{subjects:['food',{}]},
    {subjects:['sets','food','fat','trend','calories','records','result']}])check(!compositionRequest({...b,...change},1))
})

Deno.test('Every sentence and placeholder must match its own evidence, once and in order',()=>{
  const ids=['sessions','stressHold']
  const parts=[{id:'sessions',values:{fact:'You finished 4 sessions.'}},{id:'stressHold',values:{stress:'4'}}]
  const lines=optionsFor(ids).map((row:string[])=>row[1])
  check(checkedComposition(ids,JSON.stringify(lines)))
  check(renderComposition(parts,lines)?.includes('4 out of five'))
  check(!renderComposition([parts[0],{id:'stressHold',values:{}}],lines))
  for(const change of [null,{},[...lines,'Extra'],lines.slice(1),lines.slice().reverse(),
    [lines[0],lines[0]],[lines[0],lines[1].replace('{stress}','3')],['You accepted it.',lines[1]]]){
    check(!checkedComposition(ids,JSON.stringify(change)))
    check(!renderComposition(parts,change))
  }
})
