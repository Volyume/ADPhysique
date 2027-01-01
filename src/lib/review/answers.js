import {day, shift, periods} from './evidence.js';

const measures = {protein:'proteinG',carbs:'carbsG',fat:'fatG',food:'targetKcal'};
export const topics = [...Object.keys(measures),'coverage','calories','targets','sets','sessions','records','recovery','trend','status','result','compare','break'];
const testTopics = [
  ['food',/\bate\b|eating|food|intake|averag|hit my|stuck to|over by|on target/],
  ['coverage',/partial|incomplete|days|logg|counted|diary|tracking|entries/],
  ['calories',/calori|kcal|less food|more food|cut my|reduce my/],
  ['protein',/protein/],['carbs',/carb/],['fat',/\bfats?\b/],
  ['targets',/macros?|new targets?|would .*change|split/],
  ['sessions',/workouts?|sessions?|attendance|finish/],
  ['records',/personal best|records?|\bprs?\b/],
  ['sets',/\bsets?\b|volume|training|chest|quad|muscle|pause|stress/],
  ['recovery',/recover|deload|sore|energy|sleep/],
  ['trend',/trend|goal|pace|on track|progress/],
  ['status',/accept|declin|appl|undo|undid|agreed|pending|decide|doing nothing|do nothing|keep as is/],
  ['result',/help|worked|effect|improv|since i|result/],
  ['break',/diet break|return to/],
];
export function interpret(text,context={}) {
  const t=text.toLowerCase().trim();
  if(/\b(tomorrow|next month|last year)\b|\bsince (monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(t))
    return {stop:'I can check saved reviews and their diary dates. I can’t verify that separate period.'};
  if (!t || t.length>300 || /diagnos|medicin|medicat|drug|pain|injur|disorder|illness|symptom|steroid|unwell|purge|starv|self.harm/.test(t)) return {stop:'I can explain this check-in, but I can’t assess health concerns.'};
  if (/^(please )?(accept|apply|undo|decline|change|reduce|increase|lower|raise|set)\b/.test(t)) return {stop:'Use the controls on your coaching decision to make a change. Asking here leaves your plan alone.'};
  let ids=testTopics.filter(([,re])=>re.test(t)).map(([id])=>id);
  if (/what changed|compare.*review|since.*check.in/.test(t)) ids.push('compare');
  if (/would.*(protein|carbs?|fat)|proposed.*macro/.test(t)) ids=['targets'];
  if (/did that|did it|that change|which change/.test(t) && context.ids?.length>1)
    return {clarify:context.ids};
  if (ids.length===0 || (context.focus && ids.length===1 && ids[0]==='result' && /that|did it/.test(t))) {
    if (/before|last|previous|earlier|that|did it|this week|instead|ago/.test(t)) ids=context.focus?[context.focus]:[];
  }
  if(/(and the|what about|show me the) week before/.test(t)&&context.focus)ids=[context.focus];
  if (/^(no[, ]+)?(i meant |i mean )?(protein|carbs|fat)[.?!]*$/.test(t)&&context.clarifying)
    return {ids:[ids[0],'result'],text:t};
  const count=/last (four|4) (reviews|check.ins|weeks)/.test(t)?4:1;
  if (/days.*(new|lower|higher) target|since (i )?accepted/.test(t))ids=['duration'];
  if (/what if|would|what happens/.test(t)&&/accept|decline|keep/.test(t)) {
    if(/calorie|food/.test(t))ids=['choice'];
    else if(/sets?|pause|increase/.test(t))ids=['sets'];
  }
  if (/hit my calories/.test(t)&&!/why.*calori|change.*calori|lower.*calori/.test(t)) ids=ids.filter(id=>id!=='calories');
  if (/targets?.*add up|really over|two targets/.test(t))ids=['food'];
  if (/^what (about|if) (last|the previous)/.test(t)&&context.focus)ids=[context.focus];
  if (!ids.length && count===4)ids=['sessions','food'];
  // Resolve plans and hypothetical choices separately from requests to make edits.
  if (/already (in|on)|already scheduled|next week different|do nothing|would accepting|keep my (current )?plan|leave .*alone/.test(t)) ids=['plan'];
  if (/how (much )?closer|did .*cause|impact of|since the change|look at recovery/.test(t)) ids=['result'];
  if (/chang.*(myself|manually)|edited .*myself/.test(t)) ids=['override'];
  if (/when.*targets?.*chang|guarantee.*chang/.test(t)) ids=['criteria'];
  if (/missed my target|met my target|hit my target|wrong with my food/.test(t)) ids=['food','calories'];
  if (/eat.*target.*difference/.test(t)) ids=['food','sets'];
  if (/personal bests?.*i set/.test(t)) ids=ids.filter(id=>id!=='sets');
  if (/protein intake|fat intake|carb.* intake/.test(t)&&!/calori|food/.test(t)) ids=ids.filter(id=>id!=='food');
  if (/improving/.test(t)&&!context.focus)ids=['compare','sessions'];
  if (/since last week|since.*check.in/.test(t)&&ids.includes('compare'))ids=['compare'];
  const position=id=>{
    const pattern=testTopics.find(([name])=>name===id)?.[1];
    return pattern?t.search(pattern):-1;
  };
  if(ids.every(id=>position(id)>=0))ids.sort((x,y)=>position(x)-position(y));
  const compare=/better|compar|than last|changed|improv|up or down/.test(t);
  const offset=/week before|one before|earlier again/.test(t)?(context.cursor||0)+1:
    /two weeks ago|2 weeks ago/.test(t)?2:/last week|last time|previous/.test(t)&&!compare?1:0;
  return {ids:[...new Set(ids)],count,offset,compare,calendar:/week/.test(t),text:t,priorSubjects:context.ids};
}
const valid=(row,owner)=>!row?.rapidWeightLossFlag && !row?.rapidLossCorrectionApplied &&
  !row?.edPatternFired && !row?.safetyHold &&
  !row?.heldDecisions?.some(h=>['ed_pattern_lockout','ed_pattern_cleared','rapid_loss_corrected'].includes(h.type)) &&
  row?.reviewEvidence?.version===1 && row.reviewEvidence.owner===owner &&
  row.reviewEvidence.weekStart===row.weekStart && !!row.reviewEvidence.current;
const line=(s)=>typeof s==='string' && !/\d|\blift|\bload\b|weights|heavier/i.test(s)?s:'';
const dated=(stamp)=>Number.isFinite(stamp)?' on '+day(stamp):'';
const sum=(rows,key)=>rows.reduce((total,r)=>total+r[key],0);
const round=n=>Math.round(n*1000)/1000;
export function buildReview({owner,output,history=[],offered=[],preview,sets,live,hidden=false,scheduled=false,outcome,assessment,intervention,energy=n=>Math.round(n)+' kcal',visible=[]}) {
  if (!owner || !valid(output,owner)) return null;
  const rows=[output,...history.filter(r=>r.weekStart<output.weekStart).sort((a,b)=>b.weekStart-a.weekStart)]
    .filter((r,i,all)=>all.findIndex(x=>x.weekStart===r.weekStart)===i);
  const available=i=>valid(rows[i],owner);
  const label=i=>day(rows[i].weekStart)+' to '+shift(day(rows[i].weekStart),6);
  const state=(r,k,i)=>r.appliedAdjustments?.[k]?'accepted':r.declinedAdjustments?.[k]?'declined':
    r.reviewUndo?.[k]?'undone':!i&&offered.includes(k)?'pending':'no confirmed change';
  function read(id,i,q={}) {
    if(!available(i))return null;
    const r=rows[i], e=r.reviewEvidence, a=e.current, f=a.food, att=a.attendance;
    const result=(text,details=[],safe='Figures are hidden. You can still see the decision in your review.')=>
      ({id,text:hidden?safe:text,details:hidden?[]:[label(i),...details].filter(Boolean)});
    const status=k=>state(r,k,i);
    const receipt=r.appliedAdjustments?.calories;
    const cal=status('calories'), training=status('training');
    const proposed=!i&&cal==='pending'&&preview?.newKcal;
    const old=receipt?.before||a.target;
    const macro=t=>['proteinG','carbsG','fatG'].map(k=>Number.isFinite(t?.[k])?t[k]+' g '+k.slice(0,-1):null).filter(Boolean).join(', ');
    const foodDetails=f?[f.fullStart+' to '+f.fullEnd+' • complete days',...f.days.map(d=>d.date+' • '+(d.targetKcal==null?'no entry':energy(d.targetKcal)+(d.full?'':' (partial)'))),
      f.start+' to '+f.end+' • all logged days',f.daysLogged+' days'+(f.avgKcal!=null?' • '+energy(f.avgKcal)+' daily':'')]:[];
    if(id==='plan') {
      if(r.deloadSuggested || (!i && scheduled)) {
        if(!i && scheduled)return result('The plan already includes a recovery week. This is separate from any change proposed here.');
        const decision=status('deload');
        return result('This review suggested recovery. '+(decision==='pending'?'It is still waiting for you. The existing plan remains in place.':
          decision==='accepted'?'You accepted the recovery week.':decision==='declined'?'You kept the existing plan.':'There is no confirmed change in this record.'));
      }
      if(training==='pending'&&proposed&&!/keep|nothing/.test(q.text||''))return result('There are separate decisions about food and sets. You can choose each independently.');
      const choices=[];
      if(proposed&&old?.targetKcal)choices.push('Keeping your plan leaves the target at '+energy(live?.targetKcal??old.targetKcal)+' per day. '+energy(proposed)+' is only a proposal.');
      if(training==='pending'&&Number.isInteger(sets?.before)&&Number.isInteger(sets?.after))choices.push('Without acceptance the scheduled '+sets.before+' sets remain. Accepting would give you '+sets.after+' sets next week.');
      return choices.length?result(choices.join(' '),[cal,training]):read('status',i,q);
    }
    if(id==='override')return result('A manual change to the same plan during the comparison would make it impossible to isolate the coach’s original change. This question has not edited your plan.');
    if(id==='criteria')return result((f&&f.full.daysLogged<4?'Four full days can make the diary usable. ':'')+'No change is guaranteed. The coach also checks your goal, trend and the evidence available at the next check-in.');
    if (id==='coverage') {
      if (!f) return null;
      const n=f.full.daysLogged;
      const incomplete=f.days.filter(d=>!d.full).map(d=>d.date+(d.targetKcal==null?' missing':
        ' partial ('+energy(d.targetKcal)+(d.meals===1?', one entry':'')+')'));
      if(/which.*(incomplete|partial|missing)/.test(q.text||'')&&incomplete.length)
        return result(incomplete.join(', ')+'. Missing entries don’t count as zero.',foodDetails);

      const changed=e.original?.food;
      const diff=changed && changed.fullStart===f.fullStart && changed.full.daysLogged!==n;
      return result('Food was logged on '+f.daysLogged+' days'+(f.avgKcal!=null?' averaging '+energy(f.avgKcal):'')+'. '+n+' full days qualified'+(n?' at '+energy(f.full.avgKcal)+' a day':'')+'. '+
        (f.end!==f.fullEnd?'The full-day window ended on '+f.fullEnd+'. ':'')+
        (a.calsAdherence==='no'&&f.answer==='yes'?'Your original food answer was revised after checking full days. ':'')+
        (n<4?'Fewer than four full days cannot establish the weekly average. A separate check-in answer can still count. ':'')+
        (diff?'At the original review only '+changed.full.daysLogged+' days qualified. ':'')+
        'Missing entries don’t count as zero.'+(/which|incomplete/.test(q.text||'')&&incomplete.length?' '+incomplete.join(', ')+'.':''),foodDetails,'Only complete days count towards the full-day average. Partial days can still affect a safety check.');
    }
    if (measures[id]) {
      if(!f)return null;
      const key=measures[id], fmt=id==='food'?energy:n=>round(n)+' g';
      const days=f.days.filter(d=>(id!=='food'||d.full)&&Number.isFinite(d[key]));
      if(!days.length)return result('I can’t verify '+id+' intake for this period. Missing entries are not zero.',[f.fullStart+' to '+f.fullEnd]);
      const parts=periods(f,key), average=sum(days,key)/days.length;
      const exact=parts.length&&parts.every(p=>p.total===p.target*p.count);
      const coverage=id==='food'?'full':'recorded';
      const proof=parts.map(p=>p.from+' to '+p.to+' • '+fmt(p.total)+' logged / '+fmt(p.target*p.count)+' planned');
      const total=parts.reduce((n,p)=>n+p.target*p.count,0);
      const split=parts.length>1;
      const details=id==='food'?foodDetails:[f.fullStart+' to '+f.fullEnd,...days.map(d=>d.date+' • '+fmt(d[key]))];
      const unverified=id==='food'&&days.length<7?
        'I can’t verify a full week. '+(7-days.length)+' days are incomplete or missing. That doesn’t establish a missed target.':
        'I can’t verify a full week against dated targets.';
      return result('Your '+(id==='food'?'intake':id)+' averaged '+fmt(average)+' across '+days.length+' '+coverage+' days. '+
        (parts.length?(split?'The target changed. '+proof.join('. ')+'. ':'Your daily target was '+fmt(parts[0].target)+'. ')+
          (exact?(split?'Across the week you logged '+fmt(total)+' against '+fmt(total)+' planned. ':'')+'You matched the average for each period.':'You logged '+fmt(sum(days,key))+' against '+fmt(total)+' planned.') :
          unverified)+
        (id!=='food'?' This comparison didn’t decide your check-in.':''),
        [...proof,...(parts.length?['Total • '+fmt(sum(days,key))+' / '+fmt(total)]:[]),...details],
        exact?'You met the average target for each period.':'I can show the diary comparison when figures are visible.');
    }
    if(id==='choice'&&proposed) {
      const keep=/decline|keep/.test(q.text||'');
      const next=keep?live?.targetKcal||old?.targetKcal:proposed;
      if(!next)return null;
      const proposal=training==='pending'?sets?.allocation:null;
      const prior=proposal?.length?sum(proposal,'before'):sets?.before;
      const after=proposal?.length?sum(proposal,'after'):sets?.after;
      const detail=Number.isInteger(prior)&&Number.isInteger(after)?
        ' The plan stays at '+prior+' sets across the areas shown until you separately accept '+after+'.':'';
      return result((keep?'Keeping your plan would leave ':'Accepting would set ')+energy(next)+' per day.'+
        (training==='pending'?' The sets would still need a separate decision.'+detail:''),[cal]);
    }
    if(id==='duration') {
      const row=f?.days?.[6];
      if(!row?.targetSince||!row.target?.targetKcal)return null;
      const n=1+Math.round((Date.parse(row.date)-Date.parse(row.targetSince))/86400000);
      if(!(n>0))return null;
      return result('The recorded target of '+energy(row.target.targetKcal)+' covered '+n+' days from '+row.targetSince+' to '+row.date+'. That measures time on the target, not intake.',[row.targetSince,row.date]);
    }
    if(id==='calories') {
      const undo=r.reviewUndo?.calories;
      const hold=r.heldDecisions?.find(x=>x.type==='calories');
      const why=r.ffmFloorHeld&&r.ffmFloorContext?.heldBy!=='target'&&Number.isFinite(r.ffmFloorContext?.floorKcal)?
        'The logged-day average of '+energy(r.ffmFloorContext.recentIntakeAvgKcal)+' was at or below the coach’s estimate of '+energy(r.ffmFloorContext.floorKcal)+'. That blocked a reduction.':
        hold?.code==='food_not_tracked'?'The coach couldn’t verify the week from the diary or your check-in answer.':
        line(receipt?.decisionNote||hold?.reason||a.calorieNote)||
        (Number.isFinite(a.rate)&&Number.isFinite(a.goal)&&r.trend?.inBand===false?
          'The review recorded '+round(a.rate)+'% per week against a goal of '+round(a.goal)+'%.':'');
      let text=old?'At review your target was '+energy(old.targetKcal)+'. ':'';
      if(receipt?.newKcal) text+='You accepted '+energy(receipt.newKcal)+dated(receipt.appliedAt)+'. ';
      else if(cal==='declined')text+='You kept your plan'+dated(r.declinedAdjustments.calories.declinedAt)+'. ';
      else if(cal==='undone') text+='You reversed the change'+dated(undo.at)+'. '+(undo.restored?.targetKcal?'The restored target was '+energy(undo.restored.targetKcal)+'. ':'');
      else if(proposed)text+='The suggested '+energy(proposed)+' is still waiting for your choice. ';
      else if(!i&&/hold/.test(preview?.kind))text+='The proposed change is blocked by the current limit. ';
      else if(!r.adjustments?.calories?.change)text+='This review made no calorie change. ';
      else text+='There is no confirmed application of this suggestion. ';
      if(!i&&live?.targetKcal && live.targetKcal!==(receipt?.newKcal||old?.targetKcal))text+='Your target now reads '+energy(live.targetKcal)+'. ';
      return result(text+(why||'I can’t verify a more specific reason.'),[...foodDetails,cal], 'Food target • '+cal+'.');
    }
    if(id==='targets') {
      const t=receipt?.after||(proposed?preview.macros:null);
      if(!macro(old)&&!macro(t))return null;
      return result((macro(old)?'At review • '+macro(old)+'. ':'')+(macro(t)?(receipt?'Accepted':'Proposed')+' • '+macro(t)+'. ':'')+
        (cal==='declined'?'You kept your plan.':'These are targets, separate from intake.'),[cal]);
    }
    if(id==='sessions') {
      const {finished:n,planned:p,plannedIsEstimate,finishedWorkouts:all,completed:c,constraintExcusedSessions:x}=att;
      if(!Number.isInteger(n))return null;
      return result((!plannedIsEstimate&&p>=n&&p>0?'You finished '+n+' of '+p+' planned sessions.':'You finished '+n+' sessions.'+(plannedIsEstimate?' The plan count was an estimate.':''))+
        (all>n?' You finished '+(all-n)+' extra.':'')+(Number.isInteger(c)&&c!==all?' The coach assessed '+c+'.':'')+(x?' Excused sessions • '+x+'.':''),['Training week • '+label(i)]);
    }
    if(id==='records') {
      if(!Number.isInteger(r.prsThisWeek))return null;
      if(!r.prsThisWeek)return result('No personal bests were recorded for this week.');
      return result('Personal bests • '+r.prsThisWeek+'. '+(a.records?.length===r.prsThisWeek?a.records.join(', '):'The saved count doesn’t identify them.'));
    }
    if(id==='sets') {
      const saved=r.appliedAdjustments?.training;
      const parts=saved?.allocation||(!i&&training==='pending'?sets?.allocation:null);
      const facts=parts?.map(p=>p.muscle+' '+p.before+' → '+p.after+(p.held?' (held)':p.after===p.limit&&p.after>p.before?' (weekly limit)':''));
      const before=parts?sum(parts,'before'):null,after=parts?sum(parts,'after'):null;
      const why=saved?.decisionNote||a.trainingNote;
      const reason= !saved&&r.reviewReasons?.stress&&a.stressScore?'The recorded reason was stress, rated '+a.stressScore+' out of 5.':
        a.reason==='recovery_lagging'?'The coach recorded recovery as the limiting factor.':line(why);
      const description=training==='declined'?'You kept the scheduled plan.':training==='accepted'?'You accepted the set change'+dated(saved.appliedAt)+'.':
        training==='pending'?(r.volumeSignal===0?'The pause is optional. Until you accept it the scheduled plan continues.':'The proposal is waiting for your decision.'):'No extra set change is confirmed.';
      const explanation = parts && training==='pending' && r.volumeSignal===0 ?
        'The scheduled '+before+' sets stay in place unless you accept. Accepting would hold the week at '+after+' sets.' : description;
      const detail=parts?.find(p=>q.text?.includes(String(p.muscle).toLowerCase()));
      const whyArea=detail?.held?'This area was held out of the increase.':detail&&detail.after===detail.limit&&detail.after>detail.before?
        'There was room for '+(detail.after-detail.before)+' more before the weekly limit of '+detail.limit+'.':'';
      const later=r.volumeSignal===0&&training==='pending'&&/future|cancel/.test(q.text||'')?'This pause is for one week. A later total cannot be confirmed from this review.':'';
      return result([whyArea,explanation,later,parts?'Across the areas shown, '+before+' → '+after+' sets. '+facts.join(', ')+'.':'',reason].filter(Boolean).join(' '),facts||[],description.split(' on ')[0]);
    }
    if(id==='status')return result(['calories','training','deload','dietBreak','dietBreakReturn'].map(k=>[k,status(k)]).filter(([,s])=>s!=='no confirmed change').map(([k,s])=>({calories:'Food target',training:'Sets',deload:'Recovery week',dietBreak:'Diet break',dietBreakReturn:'Return from break'})[k]+' • '+s).join('. ')||'There’s no confirmed choice in this record.');
    if(id==='recovery'&&!r.deloadSuggested&&!(!i&&scheduled)&&!a.energyScore&&!a.sorenessScore&&!a.stressScore)return null;
    if(id==='recovery')return result((r.deloadSuggested?'Recovery week suggested • '+status('deload')+'. ':!i&&scheduled?'The plan already included recovery. ':'')+
      (r.deloadSuggested&&r.reviewReasons?.recovery&&r.whyThisWeek?r.whyThisWeek:'')+
      [a.energyScore?' Energy '+a.energyScore+'/5.':'',a.sorenessScore?' Soreness '+a.sorenessScore+'/5.':'',a.stressScore?' Stress '+a.stressScore+'/5.':''].join(''));
    if(id==='break' && (r.dietBreakSuggested||r.dietBreakReturn))return result(r.dietBreakReturn?'Return from diet break • '+status('dietBreakReturn'):'Diet break • '+status('dietBreak'));
    if(id==='trend'&&[a.rate,a.goal].every(Number.isFinite))return result('The coach used '+round(a.rate)+'% per week against your goal of '+round(a.goal)+'%. The gap was '+round(Math.abs(a.goal-a.rate))+' percentage points.');
    if(id==='result'&&q.text?.includes('protein')&&!i)return result('Your intake can be compared with the target. These figures cannot show whether protein caused a change in recovery.');
    if(id==='result'&&!i&&/lower target|higher target|new target/.test(q.text||'')) {
      const parts=periods(f);
      if(parts.length>1) {
        const latest=parts[parts.length-1];
        return result('The latest target applied for '+latest.count+' days in this review. That is too soon to judge its effect. The coach needs at least two weeks to assess a calorie change.',[latest.from+' to '+latest.to]);
      }
    }
    if(id==='result'&&!i&&outcome&&assessment&&intervention) {
      if(intervention.kind==='volume_start' && r.reviewManualVolume)return null;
      if(intervention.weekStart>output.weekStart || intervention.appliedAt>a.at)return null;
      if(assessment.outcome==='confounded')return result('The coach couldn’t isolate the effect of the original change. '+outcome);
      if(assessment.because==='still_within_observation_window')return result('It is too soon to judge this change. '+outcome);
      let extra='';
      if(intervention.kind==='calorie_target'){
        const then=rows.find(row=>valid(row,owner)&&row.weekStart===intervention.weekStart)?.reviewEvidence;
        const base=then?.owner===owner ? then.original : null;
        if(base&&base.goal===a.goal&&[a.rate,base.rate,a.goal].every(Number.isFinite) &&
          ['improved','unchanged','worsened'].includes(assessment.outcome)){
          const before=Math.abs(base.rate-base.goal),after=Math.abs(a.rate-a.goal);
          extra=' The gap to your goal went from '+round(Math.abs(base.rate-base.goal))+' to '+round(Math.abs(a.rate-a.goal))+' percentage points.';
          if(before>after&&assessment.outcome==='improved'&&/closer/.test(q.text||'')){
            const closed=round(100*(before-after)/before);
            if(closed>0&&closed<=100)extra+=' You closed '+closed+'% of that gap.';
          }
        }
      }
      if(intervention.kind==='volume_start'){
        const progress=r.context?.training?.progress?.signal, recovery=r.context?.recovery?.systemic?.signal;
        if(!progress||!recovery||[progress,recovery].includes('unknown'))return result('Both training progress and recovery are needed. I can’t verify the overall result.');
        extra=' Training progress • '+progress+'. Recovery • '+recovery+'. Both count towards the result.';
      }
      return result(outcome+extra+' The timing alone cannot prove cause.', ['Accepted'+dated(intervention.appliedAt)]);
    }
    if(id==='compare'&&!available(i+1))return result('I don’t have a previous verified review for comparison.');
    if(id==='compare'&&available(i+1)) {
      const b=rows[i+1].reviewEvidence.current;
      const gap=Math.round((Date.parse(day(a.at))-Date.parse(day(b.at)))/86400000);
      return result(gap+' days between reviews. '+
        (Number.isInteger(b.attendance?.finished)&&Number.isInteger(att.finished)?'Sessions finished • '+b.attendance.finished+' then '+att.finished+'. ':'')+
        (r.reviewReasons?.stress?'The coach held back because of reported stress. ':'')+(a.stressScore&&b.stressScore?'Stress went from '+b.stressScore+' to '+a.stressScore+' out of 5. ':'')+
        (a.goal!==b.goal?'The goal changed, so these trends aren’t directly comparable.':''),[label(i+1)]);
    }
    return null;
  }
  function answer(q) {
    if(q.stop)return {text:q.stop,details:[]};
    if(q.clarify)return {text:'Which part of the review do you mean?',choices:q.clarify,context:{...q,clarifying:true},details:[]};
    const ids=q.ids||[],start=q.offset||0, claims=[];
    if(!hidden && start===0 && q.count===1 && q.compare && ids.length===1 && measures[ids[0]] && available(1)) {
      const key=measures[ids[0]], nutrient=ids[0]!=='food';
      const current=rows[0].reviewEvidence.current.food, prior=rows[1].reviewEvidence.current.food;
      const comparable=(!q.calendar||day(rows[1].weekStart)===shift(day(output.weekStart),-7)) &&
        current?.fullStart && prior?.fullEnd && shift(prior.fullEnd,1)===current.fullStart &&
        [current,prior].every(f=>f.days.length===7&&f.days.every(d=>Number.isFinite(d[key])&&(nutrient||d.full)));
      if(nutrient&&current&&prior&&[current,prior].every(f=>f.days.length===7&&f.days.every(d=>!Number.isFinite(d[key])))&&
        shift(prior.fullEnd,1)===current.fullStart&&(!q.calendar||day(rows[1].weekStart)===shift(day(output.weekStart),-7))){
        return {text:'I can’t verify a '+ids[0]+' comparison. Neither week has recorded '+ids[0]+' figures.',
          details:[current,prior].map(f=>f.fullStart+' to '+f.fullEnd+' • no '+ids[0]+' recorded'),context:{ids,focus:ids[0],cursor:1}};
      }
      if(comparable) {
        const now=sum(current.days,key)/7, was=sum(prior.days,key)/7;
        const fmt=nutrient?n=>round(n)+' g':energy;
        const goal=current.days[0].target?.[key];
        const stable=Number.isFinite(goal)&&[...current.days,...prior.days].every(d=>d.target?.[key]===goal);
        const diff=now-was;
        const delta=diff===0?'unchanged':fmt(Math.abs(diff))+(diff>0?' higher':' lower');
        const name=nutrient?ids[0]:'intake';
        return {text:'Your '+name+' averaged '+fmt(now)+' a day, '+delta+' compared with '+fmt(was)+' the previous week. '+
          (stable?'Your target was '+fmt(goal)+' in both weeks. ':'')+'Both averages cover 7 days.',
          details:[current,prior].flatMap((f,i)=>[f.fullStart+' to '+f.fullEnd+' • '+fmt(i?was:now),...read(ids[0],i,q).details]),
          context:{ids,focus:ids[0],cursor:1}};
      }
    }
    // Compare each requested nutrient once. Keep unrelated decisions in the selected week.
    const compareNutrients=q.compare&&ids.length>1&&ids.some(k=>['protein','carbs','fat'].includes(k));
    let cursor=start;
    for(const id of ids) {
      if(compareNutrients && ['protein','carbs','fat'].includes(id) && !hidden && !start && q.count===1) {
        const pair=answer({...q,ids:[id]});
        claims.push({id,text:pair.text,details:pair.details});
        cursor=Math.max(cursor,pair.context.cursor);
        continue;
      }
      const count=q.count>1?q.count:q.compare&&measures[id]&&
        (id!=='food'||!ids.some(k=>['protein','carbs','fat'].includes(k)))?2:1;
      for(let i=start;i<start+count;i++) {
        const sameWeek=available(i)&&(!q.calendar||day(rows[i].weekStart)===shift(day(output.weekStart),-7*i));
        const claim=sameWeek?read(id,i,q):null;
        cursor=Math.max(cursor,i);
        const prefix=!hidden&&sameWeek&&(i||count>1)?label(i)+' • ':'';
        claims.push(claim?{...claim,text:prefix+claim.text}:{text:prefix+'I can’t verify '+id+' for '+(i?'that earlier period':'this review')+'.',details:[]});
      }
    }
    if(q.compare && !compareNutrients && !hidden && available(start+1) && available(start)) {
      const id=ids.find(k=>['protein','carbs','fat'].includes(k))||ids.find(k=>k==='food');
      if(id) {
        const key=measures[id];
        const pair=[start,start+1].map(i=>rows[i].reviewEvidence.current.food);
        const clean=(!q.calendar||[start,start+1].every(i=>day(rows[i].weekStart)===shift(day(output.weekStart),-7*i)))&&pair.every(f=>f?.days?.length===7&&f.days.every(d=>(id!=='food'||d.full)&&Number.isFinite(d[key])));
        if(clean&&shift(pair[1].fullEnd,1)===pair[0].fullStart) {
          const diff=round((sum(pair[0].days,key)-sum(pair[1].days,key))/7);
          claims.unshift({text:diff?'Your daily average was '+(id==='food'?energy(Math.abs(diff)):Math.abs(diff)+' g')+(diff>0?' higher.':' lower.'):'Your daily average was the same.',details:[]});
        }else claims.unshift({text:'These records don’t give two comparable full weeks.',details:[]});
      }
    }
    const subjects=(/week before|earlier again|one before/.test(q.text||'') && q.priorSubjects?.length) ? q.priorSubjects : ids;
    const parts=!hidden&&!start&&claims.length>1&&claims.every(c=>c.id&&c.text&&!/can’t verify/.test(c.text))?
      claims.map(c=>({id:c.id,values:{fact:c.text}})):null;
    return {parts,text:claims.map(c=>c.text).join('\n\n')||'I couldn’t match that to this check-in. Try asking about food, sessions, recovery or decisions.',
      details:[...new Set(claims.flatMap(c=>c.details))],context:{ids:subjects,focus:ids[ids.length-1],cursor}};
  }
  const a=output.reviewEvidence.current,f=a.food;
  const suggestions=[];
  const add=(title,ids,ok)=>{
    if(!ok || suggestions.length>=3)return;
    const parts=ids.map(id=>read(id,0)?.text?.trim());
    if(parts.every(t=>t&&!t.includes('can’t verify a more specific reason')) &&
       !parts.every(t=>visible.some(line=>typeof line==='string'&&line.includes(t))))suggestions.push({title,ids});
  };
  const split=periods(f).length>1;
  const mismatch=f&&f.full.daysLogged!==f.daysLogged;
  const setState=state(output,'training',0);
  const calState=state(output,'calories',0);
  const mixed=(calState==='pending'||setState==='pending')&&
    [calState,setState].every(state=>['pending','accepted','declined','undone'].includes(state));
  const earlier=intervention?.kind==='calorie_target'&&outcome&&
    ['improved','unchanged','worsened'].includes(assessment?.outcome)&&
    intervention.weekStart<output.weekStart&&!(intervention.appliedAt>a.at)?
    rows.find(row=>valid(row,owner)&&row.weekStart===intervention.weekStart)?.reviewEvidence.original:null;
  const comparable=earlier&&earlier.goal===a.goal&&[a.goal,a.rate,earlier.rate].every(Number.isFinite);
  const gap=rate=>round(Math.abs(rate-a.goal));
  const held=output.heldDecisions?.some(h=>h.code==='food_not_tracked');
  const stress=output.reviewReasons?.stress&&a.stressScore;
  const reason=output.deloadSuggested&&output.reviewReasons?.recovery&&output.whyThisWeek;
  if(output.hasEnoughData&&!hidden) {
    add('How did my different targets add up?',['food'],split);
    add('What counted towards my calorie decision?',['coverage','calories'],(mismatch||held)&&f&&f.daysLogged>0&&(held||output.ffmFloorHeld||a.calorieNote));
    add('How much closer am I to my goal?',['result'],comparable&&gap(earlier.rate)>gap(a.rate)&&assessment.outcome==='improved');
    add('Which changes still need a decision?',['status'],mixed);
    add('Was this recovery week already scheduled?',['recovery'],scheduled&&!output.deloadSuggested);
    add('Why recovery now?',['recovery'],reason);
    add('How would my macros change?',['targets'],offered.includes('calories')&&preview?.newKcal&&
      ['proteinG','fatG','carbsG'].every(k=>Number.isFinite(a.target?.[k])&&Number.isFinite(preview?.macros?.[k])));
    add(setState==='accepted'?'Where did the sets go?':setState==='declined'?'What stayed in my plan?':output.volumeSignal===0?'What would pausing the increase do?':'What would change in my plan?',['sets'],
      setState==='accepted'?output.appliedAdjustments.training.allocation?.length:setState==='declined'||(setState==='pending'&&sets?.allocation?.length));
    add('Why did the coach hold sets after a full week?',['sessions','sets'],stress&&output.volumeSignal===0&&a.attendance.finished===a.attendance.planned&&!a.attendance.plannedIsEstimate);
    add('How did the number assessed differ from the sessions I finished?',['sessions'],a.attendance.finishedWorkouts!==a.attendance.completed);
    add('Which personal bests did I set?',['records'],a.records?.length&&a.records.length===output.prsThisWeek);
  }
  let opening=null, parts=[], sources=[];
  const put=(id,values)=>parts.push({id,values});
  const fact=(id,text)=>{if(text)put(id,{fact:text});};
  if(output.hasEnoughData&&!hidden) {
    if(split) {
      const parts=periods(f);
      // Diary rows store logged intake at row.targetKcal and the plan at row.target.targetKcal.
      const average=sum(parts,'total')/7;
      const last=parts[parts.length-1];
      sources=['food'];
      put('intakeAverage',{average:energy(average)});
      put('changedTarget',{target:energy(last.target),date:last.from});
      if(parts.every(p=>p.total===p.target*p.count))put('matchedPeriods',{});
      opening='You averaged '+energy(average)+'. The latest target of '+energy(last.target)+' started on '+last.from+
        ', so comparing the whole week against it would be misleading.'+
        (parts.every(p=>p.total===p.target*p.count)?' You met the average in each period.':'');
    }
    else if(mismatch&&output.ffmFloorHeld&&output.reviewReasons?.calorieHold==='intake'&&Number.isFinite(f.full.avgKcal)){
      sources=['coverage','calories'];
      put('fullAverage',{average:energy(f.full.avgKcal)});
      put('allLogged',{days:String(f.daysLogged)});
      fact('calories',read('calories',0).text);
      opening='The full-day average was '+energy(f.full.avgKcal)+'. The coach also checked all '+f.daysLogged+' logged days before deciding. '+read('calories',0).text;
    }
    else if(reason&&!scheduled&&a.energyScore&&a.sorenessScore){
      sources=['recovery'];
      put('recoveryScores',{energy:String(a.energyScore),soreness:String(a.sorenessScore)});
      fact('recoveryReason',output.whyThisWeek);
      opening='You reported energy of '+a.energyScore+' out of 5 and soreness of '+a.sorenessScore+' out of 5. '+output.whyThisWeek;
    }
    else if(mixed){
      sources=['status','calories','sets'];
      const receipt=output.appliedAdjustments?.calories;
      const prior=receipt?.before?.targetKcal||a.target?.targetKcal;
      const next=receipt?.newKcal||(calState==='pending'?preview?.newKcal:null);
      const allocation=output.appliedAdjustments?.training?.allocation||(setState==='pending'?sets?.allocation:null);
      const before=allocation?.length?sum(allocation,'before'):sets?.before;
      const after=allocation?.length?sum(allocation,'after'):sets?.after;
      const describe=(name,state,from,to)=>name+' • '+state+(from&&to?' ('+from+' → '+to+')':'')+'.';
      const food=describe('Food target',calState,prior&&energy(prior),next&&energy(next));
      const training=describe('Sets',setState,Number.isInteger(before)&&String(before),
        ['pending','accepted'].includes(setState)&&Number.isInteger(after)&&String(after));
      const foodWhy=line(receipt?.decisionNote||(calState==='pending'?a.calorieNote:null));
      const setsWhy=line(output.appliedAdjustments?.training?.decisionNote||(setState==='pending'?a.trainingNote:null));
      if(f?.full?.daysLogged===7&&prior&&periods(f).every(p=>p.target===prior)&&periods(f).length&&
        sum(f.days,'targetKcal')===prior*7) {
        sources.push('food');
        fact('food','You averaged your target of '+energy(prior)+' across seven full days.');
      }
      fact('calories',[food,foodWhy].filter(Boolean).join(' '));
      fact('sets',[training,setsWhy].filter(Boolean).join(' '));
      opening=parts.map(p=>p.values.fact).join(' ');
    }
    else if(held && f?.full.daysLogged>0 && f.full.daysLogged<4){
      sources=['coverage'];
      put('fullAverage',{average:energy(f.full.avgKcal)});
      put('sparse',{days:String(f.full.daysLogged)});
      opening='The '+f.full.daysLogged+' full days averaged '+energy(f.full.avgKcal)+'. The coach could not use that alone to judge the week.';
    }
    else if(offered.includes('training')&&output.volumeSignal===0&&Number.isInteger(sets?.before)&&Number.isInteger(sets?.after)&&sets.before!==sets.after){
      sources=['sets'];
      put('scheduledSets',{before:String(sets.before)});
      put('optionalPause',{after:String(sets.after)});
      opening='Next week already has '+sets.before+' sets scheduled. Accepting the pause would leave '+sets.after+'.';
    }
    else if(comparable && gap(earlier.rate)!==gap(a.rate)) {
      sources=['result','trend'];
      const rates='Your weekly trend went from '+round(earlier.rate)+'% to '+round(a.rate)+'% against the same goal of '+round(a.goal)+'%.';
      const difference='The gap went from '+gap(earlier.rate)+' to '+gap(a.rate)+' percentage points. This comparison cannot prove what caused the change.';
      fact('trend',rates);
      fact('result',difference);
      opening=rates+' '+difference;
    }
    else if(outcome&&!output.reviewManualVolume&&!(intervention?.weekStart>output.weekStart)&&!(intervention.appliedAt>a.at)&&assessment?.outcome==='unchanged'&&intervention?.kind==='volume_start'&&output.context?.training?.progress?.signal==='good'&&output.context?.recovery?.systemic?.signal==='poor'){
      sources=['result','recovery'];
      put('mixedRecovery',{});
      put('unchangedResult',{});
      opening='Training progress was good, but recovery was low. The coach considers both before marking the result as improved.';
    }
    else if(offered.includes('calories')&&preview?.newKcal&&a.target?.targetKcal===f?.full?.avgKcal&&f?.full?.daysLogged===7&&output.trend?.inBand===false&&[a.rate,a.goal].every(Number.isFinite)) {
      sources=['food','trend','calories'];
      put('matchedIntake',{average:energy(a.target.targetKcal)});
      put('trendGoal',{rate:round(a.rate)+'%',goal:round(a.goal)+'%'});
      put('pendingCalories',{target:energy(preview.newKcal)});
      opening='Your full days averaged the target of '+energy(a.target.targetKcal)+'. Your trend was '+round(a.rate)+'% per week against a goal of '+round(a.goal)+'%. The proposed '+energy(preview.newKcal)+' is waiting for your choice.';
    }
    else if(stress&&output.volumeSignal===0&&a.attendance.finished===a.attendance.planned&&!a.attendance.plannedIsEstimate){
      sources=['sessions','sets','recovery'];
      fact('sessions',read('sessions',0).text);
      put('stressHold',{stress:String(a.stressScore)});
      opening=read('sessions',0).text+' The coach held sets because you reported stress at '+a.stressScore+' out of 5.';
    }
    else if(setState==='accepted'&&output.appliedAdjustments.training.allocation?.some(p=>p.after>p.before&&p.after===p.limit)) {
      const parts=output.appliedAdjustments.training.allocation;
      const cap=parts.find(p=>p.after>p.before&&p.after===p.limit);
      sources=['sets'];
      put('acceptedSets',{before:String(sum(parts,'before')),after:String(sum(parts,'after'))});
      put('weeklyLimit',{muscle:cap.muscle,limit:String(cap.limit)});
      opening='The plan went from '+sum(parts,'before')+' to '+sum(parts,'after')+' sets across these areas. '+cap.muscle+' reached its weekly limit of '+cap.limit+'.';
    }
    if(opening) {
      const clean=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
      const shown=clean(visible.join(' '));
      if(shown.includes(clean(opening))||opening.split(/[.!?] +/).every(part=>shown.includes(clean(part))))opening=null;
    }
  }
  if(opening) {
    const key=sources[0];
    const details=[...new Set(sources.flatMap(id=>read(id,0)?.details||[]))];
    if(sources.includes('result')&&comparable)details.push(day(intervention.weekStart)+' • previous weekly trend '+round(earlier.rate)+'%');
    opening={text:opening,parts,details};
    const repeated=suggestions.findIndex(q=>q.ids.length===1&&q.ids[0]===key);
    if(repeated>=0&&!split&&read(key,0)?.text===opening.text)suggestions.splice(repeated,1);
  }
  return {label:hidden?'Selected review':label(0),answer,suggestions,opening};
}
