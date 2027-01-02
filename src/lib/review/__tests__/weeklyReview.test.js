import assert from 'node:assert/strict';
import {runWeeklyCoach} from '../../weeklyCoach';
import {computeCalorieTargets,computeVolumeApply,markApplied,markDeclined} from '../../coachApply';
import {coachFoodAnswer,fullDaysOf} from '../../food/fullDays';
import {allocations,snapshot,shift,day} from '../evidence.js';
import {buildReview,interpret} from '../answers.js';
const nowMs=Date.parse("2026-12-27T12:00:00Z");
const make=(d=0)=>Array.from({length:28},(_,i)=>({weightKg:90+(i-27)*d,loggedAt:nowMs-(27-i)*86400000-3600000}));
const base={nowMs,checkin:{energyScore:4,sorenessScore:1,stressScore:2,sleepHours:8,calsAdherence:"hit",trainingPerformance:"hit"},currentCalTarget:2600,currentProteinG:180,currentFatG:80,currentCarbsG:290,sex:'male',ageYears:34,bodyweightKg:90,heightCm:180,goalPhase:'maint',weeksInPhase:5,priorWeekRates:[0,0],morningWeights:make(),sessionsPlanned:4,sessionsCompleted:4,prsThisWeek:2,recentIntakeAvgKcal:2600,recentIntakeDaysLogged:7,fullDayIntakeAvgKcal:2600,fullDaysLogged:7,lastCheckinAt:nowMs,stepsEnabled:false,calmMode:false,scoffPositive:false};
const run=(patch={},c={})=>runWeeklyCoach({...base,...patch,checkin:{...base.checkin,...c}});
const owner='fixture', cut={goalPhase:'mild_cut',consecutiveOffTargetWeeks:3,lastOffTargetDirection:1};
const nutrition={targetKcal:2600,proteinG:180,carbsG:290,fatG:80};
const proposed=computeCalorieTargets(nutrition,-125,'male',90).targets;
const preview={newKcal:proposed.targetKcal,macros:proposed};
const muscles=[{muscle:'back',planned_sets:12,mrv:16},{muscle:'chest',planned_sets:10,mrv:11},{muscle:'quads',planned_sets:8,mrv:16}];
const allocation=allocations(muscles,computeVolumeApply(muscles,2,['quads']),['quads']);
function fixture({weeks=0,patch={},check={},protein=181,intake=[2600,2600,2600,2600,2600,2600,2600],split=false,records=[],stats={}}={}) {
  const at=nowMs-weeks*7*86400000;
  const weekStart=Date.parse(shift(day(at),-6)+'T00:00:00');
  const fullStart=day(weekStart), fullEnd=day(at);
  const rows=intake.map((kcal_total,i)=>({kcal_total,entry_date:shift(fullStart,i),meals_logged:1}));
  const full=fullDaysOf(rows,{targetKcal:2600,todayKey:shift(fullEnd,1)});
  const totals=list=>({daysLogged:list.length,avgKcal:list.length?Math.round(list.reduce((n,r)=>n+r.kcal_total,0)/list.length):null});
  const diary={...totals(rows),full:totals(full),reviewWindow:{fullStart,fullEnd,start:fullStart,end:fullEnd,
    days:Array.from({length:7},(_,i)=>({date:shift(fullStart,i),full:full.includes(rows[i]),targetKcal:intake[i],
      proteinG:protein,target:split&&i>=4?proposed:nutrition}))}};
  const checkin={...base.checkin,...check};
  const result={...run({...patch,fullDaysLogged:full.length,fullDayIntakeAvgKcal:diary.full.avgKcal,
    recentIntakeDaysLogged:rows.length,recentIntakeAvgKcal:diary.avgKcal},check),weekStart};
  result.reviewEvidence=snapshot({userId:owner,weekStart,at,checkin,stats:{finished:4,finishedWorkouts:4,completed:4,planned:4,plannedIsEstimate:false,...stats},
    intake:diary,nutrition,answer:coachFoodAnswer(checkin.calsAdherence,diary,2600),records,result});
  return result;
}
const view=(output,opts={})=>buildReview({output,owner,...opts});
const answer=(model,question,context)=>model.answer(interpret(question,context));
const words=(model,question)=>answer(model,question).text;
test('01 dated target periods and fully supported follow-ups',()=>{
 const output=fixture({split:true,intake:[2600,2600,2600,2600,2475,2475,2475]});
 const v=view(output,{history:[fixture({weeks:1,protein:174}),fixture({weeks:2,protein:177})]});
 assert.match(v.opening.text,/2546/);
 assert.match(words(v,'How did I eat on target?'),/10400.*7425/);
 assert.match(v.opening.details.join(' '),/17825.*17825/);
 const q=answer(v,'Was my protein better than last week?');
 assert.match(q.text,/7 g higher/);
 assert.match(answer(v,'And the week before?',q.context).text,/177 g/);
 output.reviewEvidence.current.food.days[0].target=null;
 assert.equal(view(output).opening,null);
});
test('02 actual engine distinguishes the safety check from full days',()=>{
 const input={patch:cut,intake:[2600,2600,2600,2600,400,400]};
 const out=fixture(input);
 assert.equal(out.ffmFloorHeld,true);
 const text=words(view(out),'I logged six days. Why did you only count four and did that affect my calories?');
 for(const x of ['6 days','4 full','2600','1867','2106','blocked'])assert.ok(text.includes(x),text);
 assert.equal(fixture({...input,intake:[2600,2600,2600,2600,1500,1500]}).ffmFloorHeld,false);
});
test('03 Apply preview, accepted, declined, reversed and replaced',()=>{
 const o=fixture({patch:cut});
 assert.equal(o.adjustments.calories.change,-125);
 const v=view(o,{offered:['calories'],preview});
 assert.match(words(v,'Would my protein change?'),/180 g.*268 g.*76 g/);
 assert.match(words(v,'Why fewer calories?'),/2475.*waiting/);
 const saved=markApplied(o,'calories',{newKcal:2475,after:proposed,before:nutrition});
 assert.match(words(view(saved,{live:{targetKcal:2500}}),'Why fewer calories?'),/accepted 2475.*2500/);
 assert.match(words(view(markDeclined(o,'calories')),'Why fewer calories?'),/kept/);
 assert.match(words(view({...o,reviewUndo:{calories:{at:nowMs}}}),'Why fewer calories?'),/reversed/);
});
test('04 high stress and low recovery cannot collapse to one reason',()=>{
 const stress=view(fixture({check:{stressScore:4}}));
 const sore=view(fixture({check:{sorenessScore:4}}));
 assert.match(words(stress,'Why no more sets?'),/stress.*4/);
 assert.match(words(sore,'Why no more sets?'),/recovery/);
 assert.doesNotMatch(words(sore,'Why no more sets?'),/stress/);
 assert.ok(!stress.suggestions.some(q=>q.ids.includes('records')));
 assert.match(words(stress,'Which records?'),/doesn’t identify/);
});
test('05 suggested and scheduled recovery use different evidence',()=>{
 const out=fixture({patch:{consecutivePoorRecoveryWeeks:2},check:{energyScore:2,sorenessScore:4}});
 assert.match(words(view(out),'Why recovery?'),/2 check-ins/);
 assert.match(words(view(fixture(),{scheduled:true}),'Why recovery?'),/already included/);
});
test('06 actual capped allocations, protected areas and decline',()=>{
 const o=fixture();
 const v=view(markApplied(o,'training',{allocation}));
 assert.match(words(v,'What happened to chest?'),/30 → 33.*chest 10 → 11.*limit.*quads 8 → 8.*held/);
 assert.match(words(view(markDeclined(o,'training')),'What happened to sets?'),/kept/);
});
test('07 pause vs no extra offer',()=>{
 const o=fixture({check:{stressScore:4}});
 assert.match(view(o,{offered:['training'],sets:{before:42,after:40}}).opening.text,/42.*40/);
 assert.doesNotMatch(words(view(o),'Why no sets?'),/optional/);
});
test('08 comparable outcomes use the original goal and preserve uncertainty',()=>{
 const o=fixture({patch:cut}), then=fixture({weeks:2,patch:cut});
 o.reviewEvidence.current.rate=-0.30;
 const v=view(o,{history:[then],outcome:'Closer to goal.',assessment:{outcome:'improved'},intervention:{kind:'calorie_target',weekStart:then.weekStart}});
 assert.match(words(v,'Did the change help?'),/0.375.*0.075.*cannot prove/);
});
test('09 mixed outcome and missing recovery',()=>{
 const o=fixture(),opts={outcome:'Unchanged.',assessment:{outcome:'unchanged'},intervention:{kind:'volume_start'}};
 o.context.recovery.systemic.signal='poor';
 assert.match(words(view(o,opts),'Did that help?'),/Unchanged.*good.*poor/);
 o.context.recovery.systemic.signal='unknown';
 assert.doesNotMatch(words(view(o,opts),'Did that help?'),/Unchanged/);
});
test('10 two days with and without a usable check-in answer',()=>{
 const input={patch:cut,intake:[2600,2600]};
 const o=fixture({...input,check:{calsAdherence:'untracked'}});
 assert.match(words(view(o),'Why no calorie change?'),/couldn’t verify/);
 assert.equal(fixture(input).adjustments.calories.change,-125);
});
test('11 first check-in stays quiet and permits direct questions',()=>{
 const v=view(fixture({patch:{weeksInPhase:1}}));
 assert.equal(v.opening,null);assert.equal(v.suggestions.length,0);
 assert.match(words(v,'My sessions?'),/4 of 4/);
 assert.match(words(v,'Last week protein?'),/can’t verify/);
});
test('12 routine hold, missing macro, extras and estimates',()=>{
 const v=view(fixture({protein:null}));
 assert.equal(v.opening,null);assert.equal(v.suggestions.length,0);
 assert.match(words(v,'What was my protein?'),/can’t verify/);
 const extra=view(fixture({stats:{finishedWorkouts:5,completed:5}}));
 assert.match(words(extra,'How many sessions?'),/4 of 4.*1 extra/);
 assert.doesNotMatch(words(view(fixture({stats:{plannedIsEstimate:true}})),'How many sessions?'),/of 4/);
});
test('13 two independent offers and one accepted',()=>{
 const o=fixture({patch:cut,check:{energyScore:3,sorenessScore:2}});
 assert.ok(o.volumeSignal>0 && o.adjustments.calories.change<0);
 const v=view(markApplied(o,'calories',{newKcal:2475}),{offered:['training'],sets:{allocation}});
 assert.match(words(v,'What have I accepted?'),/Food target • accepted.*Sets • pending/);
 assert.match(words(v,'How many sets?'),/30 → 33/);
});
test('question eligibility, ambiguity, account isolation, limited disclosure and no edits',()=>{
 const o=fixture({records:['A','B']});
 assert.equal(view(o,{owner:'other'}),null);
 const v=view(o);
 for(const q of v.suggestions)assert.doesNotMatch(v.answer(q).text,/can’t verify/);
 const q=answer(v,'Why no more sets, and was my protein better?');
 assert.deepEqual(answer(v,'Did that change help?',q.context).choices,['sets','protein']);
 assert.match(words(v,'Apply the new targets'),/controls/);
 const closed=view(o,{hidden:true});
 assert.equal(closed.suggestions.length,0);
 for(const id of ['coverage','records','food','sets','sessions','calories','recovery','trend']){
   const response=closed.answer({ids:[id]});assert.doesNotMatch(response.text,/\d/);assert.deepEqual(response.details,[]);
 }
});
test('edited diary preserves original counts, expired choices and missed weeks stay distinct',()=>{
 const o=fixture(),prev=fixture({weeks:2,protein:174});
 const e=o.reviewEvidence;
 e.original={...e.current,food:{...e.current.food,full:{daysLogged:4}}};
 const v=view(o,{history:[prev,prev]});
 assert.match(words(v,'How many days counted?'),/original review only 4/);
 assert.doesNotMatch(words(v,'Protein last week?'),/174/);
 assert.match(words(v,'Protein last time?'),/174/);
 assert.doesNotMatch(words(v,'Was my protein better than last week?'),/174/);
 assert.equal(view({...o,edPatternFired:true}),null);
 assert.equal(view({...o,safetyHold:true}),null);
 assert.equal(view({...o,weekStart:prev.weekStart}),null);
});
test('no prior target substitution, date drift, invented records or duplicate opening',()=>{
 const o=fixture({records:['Only one'],split:true,intake:[2600,2600,2600,2600,2475,2475,2475]});
 const v=view(o);
 assert.ok(!v.suggestions.some(s=>s.ids.includes('records')));
 assert.equal(view(o,{visible:[v.opening.text]}).opening,null);
 assert.equal(shift('2026-03-29',1),'2026-03-30');
 assert.equal(shift('2026-10-25',1),'2026-10-26');
 assert.equal(allocations(muscles,[{muscle:'other',plannedSets:99}]),null);
 const wrong=view(o,{history:[fixture({weeks:1})]});
 assert.match(words(wrong,'What are the last four check-ins for protein?'),/can’t verify/);
});
test('period change, live target supersession, and local answers do not mutate a plan',()=>{
 const o=fixture({patch:cut});
 const before=JSON.stringify(o);
 const v=view(o,{offered:['training','calories'],preview,sets:{allocation}});
 assert.match(words(v,'What if I only accept the calories?'),/2475.*separate/);
 assert.match(words(v,'What if I keep the calorie target?'),/2600/);
 assert.equal(JSON.stringify(o),before);
 assert.match(words(view(o,{preview:{kind:'floor_hold'}}),'Why lower calories?'),/blocked/);
 assert.ok(!view(o,{preview:{kind:'floor_hold'}}).suggestions.some(q=>q.ids.includes('targets')));
});
test('compound conversation retains the last topic, dates and clarification',()=>{
 const v=view(fixture({check:{stressScore:4}}),{history:[fixture({weeks:1,protein:174}),fixture({weeks:2,protein:177})]});
 const first=answer(v,'I hit my calories. Why no more sets, and was my protein better?');
 for(const text of ['2600','stress','181 g','174 g','180 g'])assert.ok(first.text.includes(text));
 const next=answer(v,'And the week before?',first.context);
 assert.match(next.text,/177 g/);
 assert.doesNotMatch(next.text,/stress/);
 const ambiguous=answer(v,'Did that change help?',next.context);
 assert.ok(ambiguous.choices.includes('protein'));
 assert.match(answer(v,'Protein.',ambiguous.context).text,/cannot show/);
});

// The actual sentences in the proposal, tested as free text rather than button identifiers.
function proposalModels() {
  const split=fixture({split:true,intake:[2600,2600,2600,2600,2475,2475,2475]});
  const held=fixture({check:{stressScore:4}});
  const then=fixture({weeks:2,patch:cut}), now=fixture({patch:cut});
  now.reviewEvidence.current.rate=-0.30;
  for(const row of now.reviewEvidence.current.food.days){
    row.targetSince='2026-12-14';
    row.target=proposed;
  }
  now.reviewEvidence.current.target=proposed;
  const mixed=fixture();
  mixed.context.recovery.systemic.signal='poor';
  const change={kind:'calorie_target',weekStart:then.weekStart};
  return [
    view(split,{history:[fixture({weeks:1,protein:174})]}),
    view(fixture({patch:cut,intake:[2600,2600,2600,2600,400,400]})),
    view(fixture({patch:cut}),{offered:['calories'],preview}),
    view(held,{history:[fixture({weeks:1})]}),
    view(fixture({patch:{consecutivePoorRecoveryWeeks:2},check:{energyScore:2,sorenessScore:4}}),{offered:['deload']}),
    view(markApplied(fixture(),'training',{allocation})),
    view(held,{offered:['training'],sets:{before:42,after:40,allocation:[{muscle:'back',before:42,after:40}]}}),
    view(now,{history:[then],outcome:'Closer to goal.',assessment:{outcome:'improved'},intervention:change}),
    view(mixed,{outcome:'Unchanged.',assessment:{outcome:'unchanged'},intervention:{kind:'volume_start'}}),
    view(fixture({patch:cut,check:{calsAdherence:'untracked'},intake:[2600,2600]})),
    view(fixture({patch:{weeksInPhase:1}})),
    view(fixture({protein:null,intake:Array(7).fill(2590)}),{history:[fixture({weeks:1,protein:null,intake:Array(7).fill(2580)})]}),
    view(fixture({patch:cut,check:{energyScore:3,sorenessScore:2}}),{offered:['calories','training'],preview,sets:{allocation}}),
  ];
}
const reviews=proposalModels();
const examples=[
  [1, "How did the two targets add up?", "17825"],
  [1, "Has the lower target worked yet?", "too soon"],
  [1, "Was my protein better than last week?", "7 g higher"],
  [2, "Why did my calories stay the same?", "1867"],
  [2, "What did I actually average?", "2600"],
  [2, "Which entries were incomplete?", "partial"],
  [3, "Would my protein change?", "268 g"],
  [3, "Why change calories if I met my target?", "2475"],
  [3, "What if I keep my current plan?", "2600"],
  [4, "What changed since last week?", "Stress went from 2 to 4"],
  [4, "Did eating on target make a difference?", "stress"],
  [4, "Which personal bests did I set?", "doesn’t identify"],
  [5, "Was this already in my plan?", "suggested"],
  [5, "Was one sore week enough?", "2 check-ins"],
  [5, "Is next week different yet?", "waiting"],
  [6, "Why did chest only get one?", "weekly limit"],
  [6, "What happened to my quads?", "held"],
  [6, "Did every muscle get more work?", "30 → 33"],
  [7, "What happens if I do nothing?", "42"],
  [7, "What would accepting do?", "40"],
  [7, "Would the pause cancel future increases?", "one week"],
  [8, "How much closer am I?", "0.075"],
  [8, "Did the calorie change cause that?", "cannot prove"],
  [8, "How many days were at the new target?", "14 days"],
  [9, "Have the extra sets helped?", "Unchanged"],
  [9, "Why look at recovery as well?", "Both count"],
  [9, "What if I changed my plan myself?", "manual change"],
  [10, "Why wasn’t two days enough?", "four full"],
  [10, "Does that mean I missed my target?", "2 full"],
  [10, "Would four days guarantee a change?", "No change is guaranteed"],
  [11, "Can you tell if I’m improving?", "previous verified"],
  [11, "When will my targets change?", "No change is guaranteed"],
  [12, "How did my food compare with last week?", "10 kcal higher"],
  [12, "Has my protein intake changed?", "can’t verify"],
  [13, "Did I do something wrong with my food?", "2600"],
  [13, "What if I only accept the calories?", "separate"],
  [13, "Why only three more sets?", "30 → 33"],
 ];
for (const [index,question,required] of examples) {
  test('Proposal '+index+' • '+question,()=>{
    const reply=answer(reviews[index-1],question);
    assert.ok(reply.text.includes(required),reply.text);
    assert.doesNotMatch(reply.text,/NaN|undefined|couldn’t match/);
  });
}
test('split week distinguishes actual intake from the dated plan',()=>{
  const v=view(fixture({split:true}));
  assert.match(v.opening.text,/averaged 2600/);
  assert.doesNotMatch(v.opening.text,/met the average/);
  assert.match(words(v,'How did my targets add up?'),/18200 kcal against 17825 kcal/);
});

import {validReview} from '../../../../supabase/functions/coach-question/composition.js';

test('all eleven material openings support checked wording and both quiet cases stay quiet',()=>{
  for(const [i,review] of reviews.entries()){
    if(i===10||i===11){assert.equal(review.opening,null);continue;}
    assert.ok(validReview({task:'opening',question:'Explain my review',facts:review.opening.evidence}),String(i+1));
    assert.doesNotMatch(review.opening.evidence.join(' '),/NaN|undefined|fixture/);
  }
  assert.match(reviews[7].opening.text,/0.375 to 0.075.*cannot prove/);
  assert.match(reviews[12].opening.text,/2600.*pending.*2475.*pending.*30 → 33/);
  assert.match(words(reviews[12],'What if I only accept the calories?'),/2475.*separate.*30.*33/);
});
test('accepted calories and pending sets keep their own figures and reasons',()=>{
  const o=markApplied(fixture({patch:cut}),'calories',{before:nutrition,newKcal:2475,decisionNote:'The trend was behind your goal.'});
  const v=view(o,{offered:['training'],sets:{allocation}});
  assert.match(v.opening.text,/accepted.*2600 kcal → 2475 kcal.*behind your goal.*Sets • pending.*30 → 33/);
  assert.equal(view(o,{offered:['deload']}).opening,null);
  assert.equal(view(o,{offered:['training'],hidden:true}).opening,null);
});

test('answers include the substantive evidence, not just a matching number',()=>{
  assert.match(words(reviews[1],'Which entries were incomplete?'),/partial .*400 kcal.*partial .*400 kcal.*missing/);
  assert.match(words(reviews[7],'How many days were at the new target?'),/2475 kcal.*14 days.*2026-12-14.*2026-12-27/);
  assert.match(words(reviews[7],'How much closer am I?'),/80% of that gap/);
  assert.match(words(reviews[12],'Did I do something wrong with my food?'),/7 full days.*matched.*trend/s);
  assert.match(words(reviews[11],'Has my protein intake changed?'),/Neither week/);
});

test('paired decisions and alternate wording remain conditional and use the scheduled totals',()=>{
  const v=reviews[12];
  assert.match(words(v,'What if I accept both?'),/2600.*2475.*30.*33.*separately/);
  assert.match(words(v,'What if I just accept the sets?'),/30.*33.*2600/);
  assert.match(words(v,'What happens if I do nothing?'),/2600.*30/);
  assert.match(words(reviews[6],'What if I say no?'),/42.*40/);
  assert.match(words(reviews[2],'How much less will I eat each day?'),/125 kcal less/);
  assert.match(words(reviews[0],'How far over was I?'),/matched.*17825/);
  const saved=markApplied(fixture({patch:cut}),'calories',{newKcal:2475});
  const partial=view(saved,{offered:['training'],sets:{allocation}});
  assert.match(words(partial,'What if I accept both?'),/can’t verify two pending.*accepted.*pending/);
});
test('a retrospective question never gets a fresh set proposal as its explanation',()=>{
  const q=answer(reviews[8],'Have the extra sets helped?');
  assert.match(q.text,/Unchanged.*good.*poor/);
  assert.doesNotMatch(q.evidence.join(' '),/bigger step|proposal|No extra/);
});
test('the writer sees no record names, hidden review, unrelated user input or unverified earlier facts',()=>{
  const v=view(fixture({records:['Name A','Name B']}));
  assert.equal(answer(v,'Which personal bests did I set?').evidence,null);
  assert.equal(answer(view(fixture(),{hidden:true}),'What did I eat?').evidence,null);
  assert.equal(answer(v,'Medical diagnosis?').evidence,null);
  assert.doesNotMatch(answer(v,'Protein last week?').evidence.join(' '),/181 g|Name A/);
});
test('all typed proposal examples have scoped evidence for the model',()=>{
  for(const [i,question] of examples){
    const facts=answer(reviews[i-1],question).evidence;
    assert.ok(validReview({task:'answer',question,facts}),question);
    assert.doesNotMatch(facts.join(' '),/fixture|NaN|undefined/);
  }
});

test('stable nutrient targets give a signed comparison, moving and missing targets do not',()=>{
 const question='How did my protein compare with the previous week?';
 const v=reviews[0];
 assert.match(answer(v,question).evidence.join(' '),/6 g below.*1 g above/);
 const prior=fixture({weeks:1,protein:174});
 prior.reviewEvidence.current.food.days[0].target={...nutrition,proteinG:170};
 const changed=view(fixture(),{history:[prior]});
 assert.doesNotMatch(answer(changed,question).evidence.join(' '),/6 g below|both weeks.*target/);
 assert.ok(!answer(view(fixture(),{hidden:true}),question).evidence);
});
test('weekly totals, actual dates and status are kept separate',()=>{
 const split=reviews[0].opening;
 assert.match(split.evidence.join(' '),/4 days at 2600 kcal.*3 days at 2475 kcal.*17825 kcal/);
 assert.doesNotMatch(split.evidence.join(' '),/Review dates:/);
 assert.equal(reviews[1].opening.highlights.length,2);
 assert.match(reviews[6].opening.highlights.flat().join(' '),/scheduled 42 sets.*accept 40 sets/);
 assert.match(reviews[12].opening.highlights.flat().join(' '),/pending 2600 kcal → 2475 kcal.*pending 30 → 33/);
});
test('each paired decision carries its own evidence after partial acceptance',()=>{
 const saved=markApplied(fixture({patch:cut}),'calories',{appliedAt:nowMs,before:nutrition,newKcal:2475,decisionNote:'Your trend was behind your goal.',after:proposed});
 const model=view(saved,{offered:['training'],sets:{allocation}});
 const {evidence}=answer(model,'I stuck to the food plan. Why less food and more sets? And what have I actually agreed to?');
 assert.equal(evidence.length,2);
 assert.match(evidence[0],/Food target • accepted.*2475.*trend/);
 assert.doesNotMatch(evidence[0],/Sets • pending/);
 assert.match(evidence[1],/Sets • pending.*30 → 33/);
 assert.doesNotMatch(evidence[1],/accepted/);
 assert.match(model.opening.headline,/sets still need/);
});
test('suggestions answer their actual wording and the choice remains hypothetical',()=>{
 for(const review of reviews){
   assert.ok(review.suggestions.length<=3);
   for(const suggestion of review.suggestions){
     assert.equal(suggestion.text,suggestion.title.toLowerCase());
     assert.doesNotMatch(review.answer(suggestion).text,/undefined|NaN|couldn’t match/);
   }
 }
 assert.match(words(reviews[12],'What happens if I just accept the sets?'),/30.*33.*2600/);
 assert.match(words(reviews[12],'What if I leave both alone?'),/2600.*30/);
 assert.match(words(reviews[3],'I finished every session. Why did my sets stay the same?'),/4 of 4.*stress/s);
});

test('mixed choices bind each verb to the right decision in either order',()=>{
  const v=reviews[12];
  for(const q of ['What happens if I take the calories but leave my sets alone?',
    'What if I keep my sets and accept the calories?']){
    assert.match(words(v,q),/2475.*30.*33/);
  }
  assert.match(words(v,'What happens if I keep my calories and take the sets?'),/30.*33.*2600/);
  for(const q of ['If I leave both as they are, what happens?', 'What if I don’t accept either?'])
    assert.match(words(v,q),/2600.*30/);
});
test('a protein goal stays separate from body mass and includes both gaps',()=>{
  const a=answer(reviews[0],'How far away from my protein goal was I this week compared to last week?');
  assert.match(a.text,/181 g.*174 g.*180 g.*6 g below.*1 g above/);
  assert.doesNotMatch(a.evidence.join(' '),/per week|percentage points/);
});
test('midweek calorie budget uses the dated plan and the two means keep their denominators',()=>{
  const a=answer(reviews[0],'Did I go over my calorie budget when it changed midweek?');
  assert.match(a.text,/17825 kcal against 17825 kcal/);
  assert.doesNotMatch(a.text,/previous week/);
  assert.match(words(reviews[1],'Why do the two calorie averages differ?'),/6 days.*1867.*4 full days.*2600/s);
});
test('set comparison gives named differences and does not infer a reason from attendance',()=>{
  assert.match(words(reviews[5],'Did my back and chest get the same number of extra sets?'),/differ.*back.*2 more.*chest.*1 more.*limit/);
  const a=answer(reviews[12],'Why only three more sets?');
  assert.match(a.text,/30 → 33.*training.*recovery.*back 2 more.*chest 1 more.*quads unchanged/);
  assert.doesNotMatch(a.evidence.join(' '),/planned sessions/);
});
test('follow-up choices are grounded and disappear for hidden or historical questions',()=>{
  const v=reviews[12],a=answer(v,'What if I accept both?');
  assert.equal(a.followUps.length,1);
  assert.match(v.answer(a.followUps[0]).text,/30.*33.*2600/);
  assert.ok(answer(reviews[0],'How did my food add up?').followUps.some(q=>q.ids[0]==='protein'));
  assert.deepEqual(answer(reviews[0],'What did I eat last week?').followUps,[]);
  assert.deepEqual(answer(view(fixture(),{hidden:true}),'Why my calories?').followUps,[]);
});
test('meals and attendance compare both reviews even when one has fewer sessions',()=>{
  const v=view(fixture(),{history:[fixture({weeks:1,patch:{sessionsCompleted:2},stats:{finished:2,finishedWorkouts:2,completed:2}})]});
  const a=answer(v,'How did I get on with my meals and gym attendance compared with the previous review?');
  assert.match(a.text,/intake/);
  assert.match(a.text,/4 of 4.*2 of 4/s);
});
test('a missed food target cannot be presented as matched when discussing stress',()=>{
  const v=view(fixture({check:{stressScore:4},intake:Array(7).fill(2200)}));
  assert.doesNotMatch(answer(v,'Did eating on target make a difference?').evidence.join(' '),/matching the food target/i);
});

test('the saved coaching decision selects the reason even when its wording changes',()=>{
  const row=fixture({patch:cut,check:{energyScore:3,sorenessScore:2}});
  row.reviewEvidence.current.trainingNote='Your recovery and training support this proposal.';
  const plan=()=>view(row,{offered:['training'],sets:{allocation}});
  const facts=()=>answer(plan(),'Why only three more sets?').evidence;
  assert.match(facts()[0],/30 → 33.*Training and recovery support the increase/);
  assert.match(facts()[1],/back 12 → 14.*chest 10 → 11.*weekly limit.*quads 8 → 8/);
  assert.doesNotMatch(facts().join(' '),/sessions/i);
  row.exceededEscalationApplied=true;
  assert.doesNotMatch(facts().join(' '),/Training and recovery support the increase/);
});
test('stress is scoped to the set decision and cannot displace a pending pause',()=>{
  const question='I matched my food target. Why no more sets?';
  const a=answer(reviews[3],question);
  assert.match(a.evidence.join(' '),/2600.*stress of 4 out of 5.*did not override/);
  const b=answer(reviews[6],question);
  assert.match(b.evidence.join(' '),/scheduled 42 sets.*40 sets/);
  assert.doesNotMatch(b.evidence.join(' '),/held your sets steady/);
});
test('a decision question includes the whole pending change and an allocation question keeps the detail',()=>{
  const saved=markApplied(fixture({patch:cut,check:{energyScore:3,sorenessScore:2}}),'calories',
    {appliedAt:nowMs,before:nutrition,newKcal:2475,decisionNote:'Your trend was behind your goal.',after:proposed});
  const v=view(saved,{offered:['training'],sets:{allocation}});
  const facts=answer(v,'I stuck to the food plan. Why less food and more sets? And what have I actually agreed to?').evidence;
  assert.match(facts[0],/accepted.*2600.*2475/);
  assert.match(facts[1],/pending.*30 → 33.*whole set change/);
  assert.doesNotMatch(facts[1],/quads/);
  assert.match(answer(v,'How many extra sets for my chest?').evidence.join(' '),/chest 10 → 11/);
});

test('the saved answer shows both choices if an AI explanation cannot be shown',()=>{
  const saved=markApplied(fixture({patch:cut,check:{energyScore:3,sorenessScore:2}}),'calories',
    {appliedAt:nowMs,before:nutrition,newKcal:2475,decisionNote:'Your trend was behind your goal.',after:proposed});
  const opts={offered:['training'],sets:{allocation}};
  const ask=extra=>answer(view(saved,{...opts,...extra}),'What have I agreed to and what is still pending?');
  assert.deepEqual(ask({}).highlights,[['Daily target · accepted','2600 kcal → 2475 kcal'],['Weekly sets · pending','30 → 33']]);
  assert.match(ask({}).sections.join(' '),/still need to decide/);
  assert.equal(ask({hidden:true}).highlights,undefined);
  assert.equal(ask({live:{targetKcal:2700}}).highlights,undefined);
});

test('a higher protein average can be further from the target in force that week',()=>{
  const prior=fixture({weeks:1,protein:174});
  for(const d of prior.reviewEvidence.current.food.days)d.target={...nutrition,proteinG:175};
  const current=fixture({protein:177});
  const q='How close was my protein to target compared with last week?';
  const compare=()=>answer(view(current,{history:[prior]}),q);
  const a=compare();
  assert.match(a.text,/3 g higher.*174 g.*175 g.*1 g below.*177 g.*180 g.*3 g below.*2 g further/);
  assert.equal(a.evidence.length,4);
  assert.equal(answer(view(current,{history:[prior],hidden:true}),q).evidence,null);
  prior.reviewEvidence.current.food.days[0].full=false;
  assert.doesNotMatch(compare().text,/further|closer|each week uses/);
  prior.reviewEvidence.current.food.days[0].full=true;
  prior.reviewEvidence.current.food.days[0].target=null;
  assert.doesNotMatch(compare().text,/further|closer|each week uses/);
});
test('an intake comparison uses both calorie targets and does not pull in a calorie decision',()=>{
  const prior=fixture({weeks:1,intake:Array(7).fill(2450)});
  for(const d of prior.reviewEvidence.current.food.days)d.target={...nutrition,targetKcal:2400};
  const a=answer(view(fixture(),{history:[prior]}),'Was my calorie intake closer to my target than last week?');
  assert.match(a.text,/2450 kcal.*2400 kcal.*50 kcal above.*2600 kcal.*on target.*50 kcal closer/);
  assert.doesNotMatch(a.text,/calorie change/);
  assert.ok(a.evidence.every(line=>!line.includes('decision')));
});

test('missing diary data cannot suppress two decisions or validate the question premise',()=>{
  const o=markApplied(fixture({patch:cut,check:{energyScore:3,sorenessScore:2}}),'calories',
    {before:nutrition,newKcal:2475,decisionNote:'Your trend was behind your goal.'});
  o.reviewEvidence.current.food=null;
  const model=view(o,{offered:['training'],sets:{allocation}});
  const a=answer(model,'I stuck to the food plan. Why less food and more sets? And what have I actually agreed to?');
  assert.match(a.sections.join(' '),/does not establish/);
  assert.match(a.evidence[0],/does not establish/);
  assert.match(a.evidence[1],/Sets • pending/);
  assert.doesNotMatch(a.evidence.join(' '),/matched your/);
});

test('saved figures remain distinct from AI evidence for a partially accepted check-in',()=>{
  const o=markApplied(fixture({patch:cut,check:{energyScore:3,sorenessScore:2}}),'calories',
    {before:nutrition,newKcal:2475,decisionNote:'Your trend was behind your goal.'});
  const opts={offered:['training'],sets:{allocation}};
  const ask=extra=>answer(view(o,{...opts,...extra}),'I stuck to the food plan. Why less food and more sets? And what have I actually agreed to?');
  const a=ask({});
  assert.match(a.reviewFacts.flat().join(' '),/7 full days.*2600.*accepted.*2475.*pending.*30 → 33.*0%.*-0.375%/);
  assert.doesNotMatch(a.evidence.join(' '),/0.375%/);
  assert.equal(ask({hidden:true}).reviewFacts,undefined);
  assert.equal(ask({live:{targetKcal:3000}}).reviewFacts,undefined);
  o.reviewEvidence.current.food.days[0].full=false;
  assert.doesNotMatch(ask({}).reviewFacts.flat().join(' '),/on target/);
});

test('paired check-in explains the actual net increase without changing the saved facts',()=>{
  const o=fixture({patch:cut,check:{energyScore:3,sorenessScore:2}});
  const saved=JSON.stringify(o);
  const opts={offered:['calories','training'],preview,sets:{allocation}};
  const v=view(o,opts);
  assert.match(v.opening.sections.join(' '),/adding 3 sets next week.*separately/);
  assert.match(v.opening.evidence.join(' '),/30 → 33/);
  assert.equal(JSON.stringify(o),saved);
  const single=view(o,{...opts,sets:{allocation:[allocation[1]]}});
  assert.match(single.opening.sections.join(' '),/adding 1 set next week/);
  assert.equal(view(o,{...opts,hidden:true}).opening,null);
});
