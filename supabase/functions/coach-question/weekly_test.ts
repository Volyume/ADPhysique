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
