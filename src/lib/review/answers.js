import {day, shift, periods} from './evidence.js';

const measures = {protein:'proteinG',carbs:'carbsG',fat:'fatG',food:'targetKcal'};
export const topics = [...Object.keys(measures),'coverage','calories','targets','sets','sessions','records','recovery','trend','status','result','compare','break'];
const testTopics = [
  ['food',/\bate\b|eating|food|meals?|intake|averag|hit my|stuck to|over by|on target/],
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
  if (/what changed|since.*check.in/.test(t)||(!ids.length&&/compare.*review/.test(t))) ids.push('compare');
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
  if (/eat.*target.*difference/.test(t)||(/(?:met|hit|stuck to|matched|on target)/.test(t)&&
      ids.every(id=>['food','calories','sets'].includes(id))&&/food|calories|eating|target/.test(t)&&/sets|training volume/.test(t)&&!/accept|agreed|less food|more food/.test(t))) ids=['food','sets'];
  if (/personal bests?.*i set/.test(t)) ids=ids.filter(id=>id!=='sets');
  if (/protein intake|fat intake|carb.* intake/.test(t)&&!/calori|food/.test(t)) ids=ids.filter(id=>id!=='food');
  if (/improving/.test(t)&&!context.focus)ids=['compare','sessions'];
  if (/since last week|since.*check.in/.test(t)&&ids.includes('compare'))ids=['compare'];
  if (/how (far|much) (over|under)|over (my |the )?(budget|target) by/.test(t)&&!/(protein|carbs?|fat)/.test(t))ids=['food'];
  if (/how (much|many) (less|more|fewer).*(eat|kcal|calori)|daily calorie difference/.test(t))ids=['difference'];
  if (/say no|turn (it|them) down|accept (them )?both|decline (them )?both|asked to change|accept neither|accept everything|accept (the )?(food|calories) and (the )?sets/.test(t))ids=['plan'];
  if (/what (if|happens if).*(only|just).*sets/.test(t))ids=['setsOnly'];
  if(/(sets?|training|calori\w*).*(helped|made a difference|worked)|did .*sets.*help/.test(t)&&ids.includes('result')&&!/\band\b/.test(t))ids=['result'];
  if(/(agreed to|accepted|still pending|still need to decide)/.test(t)&&/food|calori|sets/.test(t)&&/and|why/.test(t)&&!/what if/.test(t))
    ids=[...ids,'status'];
  if(/(kept|hit|met|stuck to|followed).*(food|calori|target)/.test(t)&&/less food|lower|cut|fewer calori|reduce/.test(t))
    ids=[...ids,'food','calories'];
  if(/what.*(stays|remains) the same|leave (both|everything) alone|don.t accept (either|anything)/.test(t))ids=['plan'];
  if(/(which|what).*days.*(partial|missing|incomplete)/.test(t))ids=['coverage'];
  if(/(just|only).*(accept|take|choose|agree to).*(food|calorie)/.test(t)&&!/what have i|did i/.test(t))ids=['choice'];
  if(/(why|how come).*sets/.test(t)&&/finished|made it|attended|completed/.test(t))ids=['sessions','sets'];
  if(/(both|two).*(different|separate).*average|why.*average.*different/.test(t))ids=['coverage','calories'];
  if(/(what|which).*still.*(pending|decide|decision)|have i agreed/.test(t)&&!/(food|sets|calori)/.test(t))ids=['status'];
  // Resolve the object of each choice before interpreting generic words like "leave".
  const hypothetical=/\bif\b|would|what happens/.test(t);
  if(hypothetical){
    const foodOnly=/\b(accept|take|choose|agree to) (only |just )?(the |my )?(food|calories?|kcal)\b/.test(t);
    const setsOnly=/\b(accept|take|choose|agree to) (only |just )?(the |my )?(sets?|volume)\b/.test(t);
    const keepFood=/(leave|keep|skip|decline) (the |my )?(food|calories?|kcal)/.test(t);
    const keepSets=/(leave|keep|skip|decline) (the |my )?(sets?|volume)/.test(t);
    if(/leave (both|everything) (as|unchanged)|don.t accept (either|anything)/.test(t))ids=['plan'];
    if(foodOnly&&keepSets&&!setsOnly)ids=['foodOnly'];
    if(setsOnly&&keepFood&&!foodOnly)ids=['setsOnly'];
  }
  if(/(protein|carbs?|fat|calorie) goal/.test(t)&&!/body (mass|weight)|trend|pace/.test(t))
    ids=ids.filter(id=>id!=='trend');
  if(/\b(over|under) (my |the )?(calorie |food |kcal )?(budget|target)\b/.test(t)&&
     !/protein|carb|fat|sets|why.*(change|lower|raise)/.test(t))ids=['food'];
  if(/averages? (differ|disagree|don.t match)/.test(t)&&/calorie|food|logged|full day/.test(t))ids=['coverage','calories'];
  if(/calorie intake|average calories|calories (?:i )?(?:ate|logged|consumed)/.test(t)&&
      /compare|than last|closer|how close|previous week/.test(t)&&!/why|decision|suggest|accept|propos/.test(t))
    ids=[...ids.filter(id=>id!=='calories'),'food'];
  const position=id=>{
    const pattern=testTopics.find(([name])=>name===id)?.[1];
    return pattern?t.search(pattern):-1;
  };
  if(ids.every(id=>position(id)>=0))ids.sort((x,y)=>position(x)-position(y));
  const compare=/better|compar|than last|changed|improv|up or down/.test(t)&&!(/mid.?week/.test(t)&&!/last week|previous|compar/.test(t));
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
    if(id==='difference'&&proposed&&old?.targetKcal) {
      const delta=proposed-old.targetKcal;
      const amount=delta?energy(Math.abs(delta))+(delta<0?' less than':' more than'):'the same as';
      return result('The proposed target is '+energy(proposed)+' a day, '+amount+' the '+energy(old.targetKcal)+' target at review. It hasn’t been applied.',[cal]);
    }
    if(id==='plan'||id==='setsOnly') {
      if(r.deloadSuggested || (!i && scheduled)) {
        if(!i && scheduled)return result('The plan already includes a recovery week. This is separate from any change proposed here.');
        const decision=status('deload');
        return result((decision==='pending'&&!i&&scheduled===false?'A recovery week is not currently scheduled. ':'')+'This review suggested recovery. '+(decision==='pending'?'It is still waiting for you. The existing plan remains in place.':
          decision==='accepted'?'You accepted the recovery week.':decision==='declined'?'You kept the existing plan.':'There is no confirmed change in this record.'));
      }
      const allocation=training==='pending'?sets?.allocation:null;
      const before=allocation?.length?sum(allocation,'before'):sets?.before;
      const after=allocation?.length?sum(allocation,'after'):sets?.after;
      const known=training==='pending'&&Number.isInteger(before)&&Number.isInteger(after);
      const current=live?.targetKcal??old?.targetKcal;
      const both=proposed&&known;
      const wantsBoth=/both|everything|calories and (the )?sets/.test(q.text||'');
      const keep=/keep|nothing|neither|decline|say no|leave .*alone|leave (both|everything) (as|unchanged)|don.t accept (either|anything)|turn .*down/.test(q.text||'');
      if(wantsBoth&&!both)return result('I can’t verify two pending changes with figures. '+read('status',i).text);
      if(id==='setsOnly'&&both&&current)return result('Accepting only the set change would take you from '+before+' to '+after+' sets. Your target would stay at '+energy(current)+' a day. The food change would still need a decision.',[cal,training]);
      if(both&&current){
        const action=keep?'Without accepting either change, you keep '+energy(current)+' a day and '+before+' sets next week.':
          'Accepting both would take your daily target from '+energy(current)+' to '+energy(proposed)+' and next week’s sets from '+before+' to '+after+'.';
        return result(action+' You can decide on each separately.',[cal,training]);
      }
      const choices=[];
      if(proposed&&current)choices.push('Keeping your plan leaves the target at '+energy(current)+' per day. '+energy(proposed)+' is only a proposal.');
      if(known)choices.push('Without acceptance the scheduled '+before+' sets remain. Accepting would give you '+after+' sets next week.');
      else if(training==='pending')choices.push('There is a separate set proposal. I can’t verify the totals.');
      if(receipt?.newKcal&&training==='pending')choices.push('You already accepted '+energy(receipt.newKcal)+' a day.');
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
      if(parts.length&&/how (far|much) (over|under)|over .*by/.test(q.text||'')){
        const diff=sum(days,key)-total;
        return result((diff?'You logged '+fmt(Math.abs(diff))+(diff>0?' over':' under')+' your weekly target.':'You matched your weekly target.')+
          ' You logged '+fmt(sum(days,key))+' against '+fmt(total)+' planned.'+(split?' This accounts for the change of target.':''),[...proof,...details]);
      }
      const unverified=id==='food'&&days.length<7?
        'I can’t verify a full week. '+(7-days.length)+' days are incomplete or missing. That doesn’t establish a missed target.':
        'I can’t verify a full week against dated targets.';
      if(exact&&!split)return result('Your '+(id==='food'?'intake':id)+' averaged '+fmt(average)+' across '+days.length+' '+coverage+' days. You matched your daily target on average.'+
        (id==='food'?'':' This comparison didn’t decide your check-in.'),[...proof,...details],'You met the average target.');
      return result('Your '+(id==='food'?'intake':id)+' averaged '+fmt(average)+' across '+days.length+' '+coverage+' days. '+
        (parts.length?(split?'The target changed. '+proof.join('. ')+'. ':'Your daily target was '+fmt(parts[0].target)+'. ')+
          (exact?(split?'Across the week you logged '+fmt(total)+' against '+fmt(total)+' planned. ':'')+'You matched the average for each period.':'You logged '+fmt(sum(days,key))+' against '+fmt(total)+' planned.') :
          unverified)+
        (id!=='food'?' This comparison didn’t decide your check-in.':''),
        [...proof,...(parts.length?['Total • '+fmt(sum(days,key))+' / '+fmt(total)]:[]),...details],
        exact?'You met the average target for each period.':'I can show the diary comparison when figures are visible.');
    }
    if(id==='foodOnly'&&!proposed)return read('status',i);
    if((id==='choice'||id==='foodOnly')&&proposed) {
      const keep=id==='choice'&&/decline|keep/.test(q.text||'');
      const next=keep?live?.targetKcal||old?.targetKcal:proposed;
      if(!next)return null;
      const proposal=training==='pending'?sets?.allocation:null;
      const prior=proposal?.length?sum(proposal,'before'):sets?.before;
      const after=proposal?.length?sum(proposal,'after'):sets?.after;
      const detail=Number.isInteger(prior)&&Number.isInteger(after)?
        ' The plan stays at '+prior+' sets across the areas shown until you separately accept '+after+'.':'';
      return result((keep?'Keeping your plan would leave ':'Accepting would set your target at ')+energy(next)+' per day.'+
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
      return result('You recorded '+r.prsThisWeek+' personal bests. '+(a.records?.length===r.prsThisWeek?a.records.join(', '):'The saved count doesn’t identify them.'));
    }
    if(id==='sets') {
      const saved=r.appliedAdjustments?.training;
      const parts=saved?.allocation||(!i&&training==='pending'?sets?.allocation:null);
      const facts=parts?.map(p=>p.muscle+' '+p.before+' → '+p.after+(p.held?' (held)':p.after===p.limit&&p.after>p.before?' (weekly limit)':''));
      const before=parts?sum(parts,'before'):null,after=parts?sum(parts,'after'):null;
      const why=saved?saved.decisionNote:a.trainingNote;
      const reason= !saved&&r.reviewReasons?.stress&&a.stressScore?'The recorded reason was stress, rated '+a.stressScore+' out of 5.':
        a.reason==='recovery_lagging'?'The coach recorded recovery as the limiting factor.':line(why);
      const description=training==='declined'?'You kept the scheduled plan.':training==='accepted'?'You accepted the set change'+dated(saved.appliedAt)+'.':
        training==='pending'?(r.volumeSignal===0?'The pause is optional. Until you accept it the scheduled plan continues.':'The proposal is waiting for your decision.'):'No extra set change is confirmed.';
      const explanation = parts && training==='pending' && r.volumeSignal===0 ?
        'The scheduled '+before+' sets stay in place unless you accept. Accepting would hold the week at '+after+' sets.' : description;
      const named=parts?.filter(p=>q.text?.split(/[^a-z]+/).includes(String(p.muscle).toLowerCase()))||[];
      const detail=named[0]||parts?.find(p=>q.text?.includes(String(p.muscle).toLowerCase()));
      if(named.length>1&&/same|extra|compare|difference|more/.test(q.text)&&['accepted','pending'].includes(training)){
        const changes=named.map(p=>p.after-p.before);
        const equal=changes.every(n=>n===changes[0]);
        const summary=named.map((p,j)=>p.muscle+' '+p.before+' → '+p.after+' ('+
          (!changes[j]?'unchanged':Math.abs(changes[j])+(changes[j]>0?' more':' fewer'))+
          (p.after===p.limit&&changes[j]>0?', weekly limit':'')+')').join(', ');
        return result(description+' '+(equal?'The changes are equal.':'The changes differ.')+' '+summary+'.',facts,description.split(' on ')[0]);
      }
      const whyArea=detail?.held?'This area was held out of the increase.':detail&&detail.after===detail.limit&&detail.after>detail.before?
        'There was room for '+(detail.after-detail.before)+' more before the weekly limit of '+detail.limit+'.':'';
      const later=r.volumeSignal===0&&training==='pending'&&/future|cancel/.test(q.text||'')?'This pause is for one week. A later total cannot be confirmed from this review.':'';
      if(training==='pending'&&parts?.length&&after>before&&/why|how come/.test(q.text||'')&&!detail&&reason){
        const changes=parts.filter(p=>p.after!==p.before||p.held).map(p=>p.muscle+' '+
          (p.after===p.before?'unchanged at '+p.before:Math.abs(p.after-p.before)+(p.after>p.before?' more':' fewer'))+
          (p.after>p.before&&p.after===p.limit?' (weekly limit of '+p.limit+')':''));
        return result('The proposed '+(after-before)+' extra sets would take you from '+before+' → '+after+'. '+reason+
          ' The split is '+changes.join(', ')+'. You still decide whether to accept.',facts);
      }
      const scope=parts?.length&&/every|all (my )?muscle/.test(q.text||'')?
        parts.some(p=>p.after<=p.before)?'No. Some areas stayed the same or decreased.':'All the areas shown increased.':'';
      return result([scope,whyArea,explanation,later,parts?'Across the areas shown, '+before+' → '+after+' sets. '+facts.join(', ')+'.':'',detail||scope?'':reason].filter(Boolean).join(' '),facts||[],description.split(' on ')[0]);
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
        (r.reviewReasons?.stress?'The coach held sets because of reported stress. ':'')+(a.stressScore&&b.stressScore?'Stress went from '+b.stressScore+' to '+a.stressScore+' out of 5. ':'')+
        (a.goal!==b.goal?'The goal changed, so these trends aren’t directly comparable.':''),[label(i+1)]);
    }
    return null;
  }
  function localAnswer(q) {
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
        const stable=Number.isFinite(goal)&&goal>0&&[...current.days,...prior.days].every(d=>d.full&&d.target?.[key]===goal);
        const diff=now-was;
        const distance=value=>Math.abs(value-goal)<0.00001?'on target':fmt(Math.abs(value-goal))+(value>goal?' above':' below');
        const comparison=stable?'Previous week: '+distance(was)+'. Selected week: '+distance(now)+'.':null;
        const askedGap=/away|how far|closer|how close|gap/.test(q.text||'');
        const delta=diff===0?'unchanged':fmt(Math.abs(diff))+(diff>0?' higher':' lower');
        const name=nutrient?ids[0]:'intake';
        // Two complete weeks may each have a different target. Never score the
        // previous week against today's figure or treat a partial day as a miss.
        const oldGoal=prior.days[0].target?.[key];
        if(!stable&&[goal,oldGoal].every(g=>Number.isFinite(g)&&g>0)&&
           [current,prior].every((week,i)=>week.days.every(d=>d.full&&d.target?.[key]===(i?oldGoal:goal)))){
          const gaps=[now-goal,was-oldGoal].map(round);
          const diffInGap=round(Math.abs(gaps[0])-Math.abs(gaps[1]));
          const explain=(avg,target,gap)=>fmt(avg)+' a day against '+fmt(target)+
            (gap===0?' (on target)':' ('+fmt(Math.abs(gap))+(gap>0?' above)':' below)'));
          const summary='Your '+name+' average was '+delta+'. The target changed, so each week uses its own target.';
          const lines=['Previous week • '+explain(was,oldGoal,gaps[1])+'.',
            'Selected week • '+explain(now,goal,gaps[0])+'.'];
          const result=diffInGap===0?'The gap stayed the same.':
            'You were '+fmt(Math.abs(diffInGap))+(diffInGap<0?' closer to':' further from')+' the target.';
          return {text:[summary,...lines,result].join(' '),sections:[summary,...lines,result],separateTargets:true,
            details:[prior,current].flatMap((week,i)=>[week.fullStart+' to '+week.fullEnd+' • '+lines[i],...read(ids[0],i?0:1,q).details]),
            context:{ids,focus:ids[0],cursor:1}};
        }
        return {text:'Your '+name+' averaged '+fmt(now)+' a day, '+delta+' compared with '+fmt(was)+' the previous week. '+
          (stable?'Your target was '+fmt(goal)+' in both weeks. ':'')+'Both averages cover 7 days.'+(askedGap&&comparison?' '+comparison:''),
          details:[current,prior].flatMap((f,i)=>[f.fullStart+' to '+f.fullEnd+' • '+fmt(i?was:now),...read(ids[0],i,q).details]),
          comparison,context:{ids,focus:ids[0],cursor:1}};
      }
    }
    // Compare each requested nutrient once. Keep unrelated decisions in the selected week.
    const compareNutrients=q.compare&&ids.length>1&&ids.some(k=>['protein','carbs','fat'].includes(k));
    let cursor=start;
    for(const id of ids) {
      if(compareNutrients && ['protein','carbs','fat'].includes(id) && !hidden && !start && q.count===1) {
        const pair=localAnswer({...q,ids:[id]});
        claims.push({id,text:pair.text,details:pair.details});
        cursor=Math.max(cursor,pair.context.cursor);
        continue;
      }
      const count=q.count>1?q.count:q.compare&&id==='sessions'&&/compar|last week|previous review/.test(q.text||'')?2:q.compare&&measures[id]&&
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
    return {text:claims.map(c=>c.text).join('\n\n')||'I couldn’t match that to this check-in. Try asking about food, sessions, recovery or decisions.',
      details:[...new Set(claims.flatMap(c=>c.details))],context:{ids:subjects,focus:ids[ids.length-1],cursor}};
  }
  const a=output.reviewEvidence.current,f=a.food;
  const suggestions=[];
  const add=(title,ids,ok)=>{
    if(!ok || suggestions.length>=3)return;
    const parts=ids.map(id=>read(id,0,{text:title.toLowerCase()})?.text?.trim());
    if(parts.every(t=>t&&!t.includes('can’t verify a more specific reason')) &&
       !parts.every(t=>visible.some(line=>typeof line==='string'&&line.includes(t))))suggestions.push({title,ids,text:title.toLowerCase()});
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
    add('Which entries were incomplete?',['coverage'],mismatch&&f.days.some(d=>!d.full)&&f.daysLogged>0);
    add('What counted towards my calorie decision?',['coverage','calories'],(mismatch||held)&&f&&f.daysLogged>0&&(held||output.ffmFloorHeld||a.calorieNote));
    add('How much closer am I to my goal?',['result'],comparable&&gap(earlier.rate)>gap(a.rate)&&assessment.outcome==='improved');
    const paired=calState==='pending'&&setState==='pending'&&preview?.newKcal&&
      (sets?.allocation?.length||(Number.isInteger(sets?.before)&&Number.isInteger(sets?.after)));
    add('What if I accept both?',['plan'],paired&&!output.deloadSuggested&&!scheduled);
    add('Which changes still need a decision?',['status'],mixed&&!paired);
    add('What if I only accept the calories?',['choice'],paired);
    add('Was this recovery week already scheduled?',['recovery'],scheduled&&!output.deloadSuggested);
    add('Why recovery now?',['recovery'],reason);
    add('How would my macros change?',['targets'],offered.includes('calories')&&preview?.newKcal&&
      ['proteinG','fatG','carbsG'].every(k=>Number.isFinite(a.target?.[k])&&Number.isFinite(preview?.macros?.[k])));
    add(setState==='accepted'?'Where did the sets go?':setState==='declined'?'What stayed in my plan?':output.volumeSignal===0?'What would pausing the increase do?':'Where would my sets change?',['sets'],
      setState==='accepted'?output.appliedAdjustments.training.allocation?.length:setState==='declined'||(setState==='pending'&&sets?.allocation?.length));
    add('Why did the coach hold sets after a full week?',['sessions','sets'],stress&&output.volumeSignal===0&&a.attendance.finished===a.attendance.planned&&!a.attendance.plannedIsEstimate);
    add('How did the number assessed differ from the sessions I finished?',['sessions'],a.attendance.finishedWorkouts!==a.attendance.completed);
    add('Which personal bests did I set?',['records'],a.records?.length&&a.records.length===output.prsThisWeek);
  }
  let opening=null, openingSections=null, sources=[], headline='', highlights=[];

  if(output.hasEnoughData&&!hidden) {
    if(split) {
      const parts=periods(f);
      // Diary rows store logged intake at row.targetKcal and the plan at row.target.targetKcal.
      const average=sum(parts,'total')/7;
      const last=parts[parts.length-1];
      sources=['food'];
      headline='Your target changed midweek';
      highlights=[['Daily average',energy(average)],['Latest target',energy(last.target)+' from '+last.from]];
      opening='You averaged '+energy(average)+'. The latest target of '+energy(last.target)+' started on '+last.from+
        ', so comparing the whole week against it would be misleading.'+
        (parts.every(p=>p.total===p.target*p.count)?' You met the average in each period.':'');
    }
    else if(mismatch&&output.ffmFloorHeld&&output.reviewReasons?.calorieHold==='intake'&&Number.isFinite(f.full.avgKcal)){
      sources=['coverage','calories'];
      headline='Why your calorie target stayed put';
      highlights=[[f.full.daysLogged+' full days',energy(f.full.avgKcal)+' a day'],[f.daysLogged+' logged days',energy(f.avgKcal)+' a day']];
      opening='The full-day average was '+energy(f.full.avgKcal)+'. The coach also checked all '+f.daysLogged+' logged days before deciding. '+read('calories',0).text;
    }
    else if(reason&&!scheduled&&a.energyScore&&a.sorenessScore){
      sources=['recovery'];
      headline='Why the coach suggested recovery';
      opening='You reported energy of '+a.energyScore+' out of 5 and soreness of '+a.sorenessScore+' out of 5. '+output.whyThisWeek;
    }
    else if(mixed){
      sources=['status','calories','sets'];
      headline=calState==='pending'&&setState==='pending'?'Two changes to consider':calState==='pending'?'Your food target still needs a decision':'Your sets still need a decision';
      const sections=[];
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
      highlights=[['Daily target · '+calState,prior&&next?energy(prior)+' → '+energy(next):''],
        ['Weekly sets · '+setState,Number.isInteger(before)&&Number.isInteger(after)&&['pending','accepted'].includes(setState)?before+' → '+after:'']].filter(row=>row[1]);
      const foodWhy=line(receipt?.decisionNote||(calState==='pending'?a.calorieNote:null));
      const setsWhy=line(output.appliedAdjustments?.training?.decisionNote||(setState==='pending'?a.trainingNote:null));
      if(f?.full?.daysLogged===7&&prior&&periods(f).every(p=>p.target===prior)&&periods(f).length&&
        sum(f.days,'targetKcal')===prior*7) {
        sources.push('food');
        sections.push('You averaged your target of '+energy(prior)+' across seven full days.');
      }
      sections.push([food,foodWhy].filter(Boolean).join(' '));
      sections.push([training,setsWhy].filter(Boolean).join(' '));
      opening=sections.join(' ');
      // Keep each decision and its own reason together when the UI wraps.
      openingSections=sections;

    }
    else if(held && f?.full.daysLogged>0 && f.full.daysLogged<4){
      sources=['coverage'];
      headline='Too few full days to judge the week';
      opening='The '+f.full.daysLogged+' full days averaged '+energy(f.full.avgKcal)+'. The coach could not use that alone to judge the week.';
    }
    else if(offered.includes('training')&&output.volumeSignal===0&&Number.isInteger(sets?.before)&&Number.isInteger(sets?.after)&&sets.before!==sets.after){
      sources=['sets'];
      headline='A pause is optional';
      highlights=[['Already scheduled',sets.before+' sets'],['If you accept',sets.after+' sets']];
      opening='Next week already has '+sets.before+' sets scheduled. Accepting the pause would leave '+sets.after+'.';
    }
    else if(comparable && gap(earlier.rate)!==gap(a.rate)) {
      sources=['result','trend'];
      headline='How close you are to your goal';
      highlights=[['Previous gap',gap(earlier.rate)+' percentage points'],['Current gap',gap(a.rate)+' percentage points']];
      const rates='Your weekly trend went from '+round(earlier.rate)+'% to '+round(a.rate)+'% against the same goal of '+round(a.goal)+'%.';
      const difference='The gap went from '+gap(earlier.rate)+' to '+gap(a.rate)+' percentage points. This comparison cannot prove what caused the change.';
      opening=rates+' '+difference;
    }
    else if(outcome&&intervention&&!output.reviewManualVolume&&!(intervention?.weekStart>output.weekStart)&&!(intervention.appliedAt>a.at)&&assessment?.outcome==='unchanged'&&intervention?.kind==='volume_start'&&output.context?.training?.progress?.signal==='good'&&output.context?.recovery?.systemic?.signal==='poor'){
      sources=['result','recovery'];
      headline='Progress and recovery tell different stories';
      opening='The overall result was unchanged. Training progress was good, but recovery was low. Both count towards the result.';
    }
    else if(offered.includes('calories')&&preview?.newKcal&&a.target?.targetKcal===f?.full?.avgKcal&&f?.full?.daysLogged===7&&output.trend?.inBand===false&&[a.rate,a.goal].every(Number.isFinite)) {
      sources=['food','trend','calories'];
      headline='Why meeting your target can still mean a change';
      highlights=[['Current proposal',energy(preview.newKcal)+' a day'],['Weekly trend',round(a.rate)+'% vs '+round(a.goal)+'% goal']];
      opening='Your full days averaged the target of '+energy(a.target.targetKcal)+'. Your trend was '+round(a.rate)+'% per week against a goal of '+round(a.goal)+'%. The proposed '+energy(preview.newKcal)+' is waiting for your choice.';
    }
    else if(stress&&output.volumeSignal===0&&a.attendance.finished===a.attendance.planned&&!a.attendance.plannedIsEstimate){
      sources=['sessions','sets','recovery'];
      headline='Why your sets stayed the same';
      opening=read('sessions',0).text+' The coach held sets because you reported stress at '+a.stressScore+' out of 5.';
    }
    else if(setState==='accepted'&&output.appliedAdjustments.training.allocation?.some(p=>p.after>p.before&&p.after===p.limit)) {
      const parts=output.appliedAdjustments.training.allocation;
      const cap=parts.find(p=>p.after>p.before&&p.after===p.limit);
      sources=['sets'];
      headline='Where the extra sets went';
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
    opening={text:opening,sections:openingSections,details,headline,highlights};
    const repeated=suggestions.findIndex(q=>q.ids.length===1&&q.ids[0]===key);
    if(repeated>=0&&!split&&read(key,0)?.text===opening.text)suggestions.splice(repeated,1);
  }
  // Match the coach's push branch, independently of the wording of its note.
  // A proposal that has since been applied, withdrawn or superseded is ineligible.
  const pendingIncrease=setState==='pending'&&output.adjustments?.training?.signal==='push'&&
    output.volumeSignal>=2&&!output.exceededEscalationApplied&&sets?.allocation?.length&&
    sum(sets.allocation,'after')>sum(sets.allocation,'before');
  const totalsOnly=q=>pendingIncrease&&q&&
    !/where|which muscle|which area|split|limit|each|only|allocation/.test(q.text||'')&&
    !sets.allocation.some(p=>q.text?.includes(p.muscle.toLowerCase()));
  // Never serialise the snapshot, user identifiers, diary rows, notes or conversation.
  // Include only the selected topic and corroborating coach facts. Past questions
  // must not borrow today's decision, targets or reasons.
  function evidence(entry,q,openingTopics) {
    if(hidden||entry.choices||q?.stop||(!openingTopics&&!q?.ids?.length))return null;
    const ids=openingTopics||q.ids;
    if(ids.includes('records')&&rows.some(row=>row.reviewEvidence?.current?.records?.length))return null;
    const facts=[];
    const add=value=>{
      if(!value)return;
      const flat=value.replace(/\s+/g,' ').trim();
      if(flat&&!facts.includes(flat))facts.push(flat);
    };
    const past=q?.offset||q?.count>1;
    // Review dates belong to the screen. Only include dates tied to specific facts.
    if(!past&&q&&!q.compare&&ids.length===1&&ids[0]==='sets'&&pendingIncrease&&
       /why|how come/.test(q.text||'')&&!sets.allocation.some(p=>q.text?.includes(p.muscle.toLowerCase()))){
      const parts=sets.allocation;
      const before=sum(parts,'before'),after=sum(parts,'after');
      const breakdown=parts.filter(p=>p.held||p.before!==p.after).map(p=>
        p.muscle+' '+p.before+' → '+p.after+' ('+(p.held&&p.after===p.before?'held':Math.abs(p.after-p.before)+(p.after>p.before?' more':' fewer'))+
        (p.after>p.before&&p.after===p.limit?', weekly limit':'')+')');
      if(breakdown.length&&breakdown.length<=6)return [
        'Proposed weekly sets across the areas shown: '+before+' → '+after+' ('+(after-before)+' more). Training and recovery support the increase. The proposal is pending.',
        'Proposed set allocation: '+breakdown.join(', ')+'.'
      ];
    }
    const previous=entry.comparison;
    const portions=periods(f);
    for(const value of entry.sections||entry.text.split('\n\n'))add(value);
    if(previous&&!entry.text.includes(previous))add(previous);
    if(entry.separateTargets)return facts;
    if(!past&&ids.includes('coverage')&&/which.*(partial|missing|incomplete)/.test(q?.text||''))return facts;
    if(!past){
      if(ids.includes('food')&&split&&portions.length<=4){
        const total=sum(portions,'total'),planned=portions.reduce((n,r)=>n+r.target*r.count,0);
        add('Dated food targets: '+portions.map(r=>r.count+' days at '+energy(r.target)).join(', ')+'. Week: '+energy(total)+' logged, '+energy(planned)+' planned.');
      }
      if(ids.includes('recovery')&&reason&&!scheduled)add('Recovery week: '+state(output,'deload',0)+'. Scores are for this check-in only. The repeated signal can be either low energy or soreness.');
      if(ids.includes('food')||ids.includes('coverage')||ids.includes('calories')){
        if(f&&!previous&&(f.full.daysLogged<7||ids.includes('coverage')))add('Full days: '+f.full.daysLogged+
          (Number.isFinite(f.full.avgKcal)?'. Mean on full days: '+energy(f.full.avgKcal):''));
        if((ids.includes('coverage')||ids.includes('calories'))&&f&&f.full.daysLogged!==f.daysLogged&&Number.isFinite(f.avgKcal))
          add('Across '+f.daysLogged+' logged days including partial days: '+energy(f.avgKcal)+' daily.');
        if(ids.includes('calories')&&output.trend?.inBand===false&&!output.ffmFloorHeld&&!held&&calState!=='no confirmed change'){
          const trend=read('trend',0)?.text;
          if(trend)add('Body mass trend. '+trend);
        }
        if(ids.includes('calories')&&calState==='pending'&&preview?.newKcal&&a.target?.targetKcal){
          const delta=preview.newKcal-a.target.targetKcal;
          if(delta)add('Pending daily calorie target: '+energy(preview.newKcal)+', '+energy(Math.abs(delta))+(delta>0?' above':' below')+' the review target. This is a proposed target, not actual intake.');
        }
      }
      if(ids.includes('sets')&&setState==='pending'&&output.volumeSignal===0)add('One-week pause proposed. The scheduled plan remains in place unless accepted.');
      if(ids.includes('sets')&&setState==='accepted')add('Set change accepted. The new allocation is in the plan.');
      if(ids.includes('sets')&&stress)add('Recorded stress: '+a.stressScore+' out of 5.');
      if(ids.includes('sets')&&mixed&&ids.includes('sessions'))add(read('sessions',0)?.text);
      if(ids.includes('sets')&&setState==='pending'&&sets?.allocation?.length){
        const rows=sets.allocation;
        const before=sum(rows,'before'),after=sum(rows,'after');
        const moves=rows.filter(p=>p.held||p.before!==p.after);
        if(moves.length&&moves.length<=6)add('Proposed sets: '+before+' → '+after+' ('+Math.abs(after-before)+(after>=before?' more':' fewer')+'). '+
          moves.map(p=>p.muscle+' '+p.before+' → '+p.after+' ('+(p.held?'held':Math.abs(p.after-p.before)+(p.after>p.before?' more':' fewer'))+')').join(', '));
      }
      if(ids.includes('sets')&&ids.includes('food')&&stress&&output.volumeSignal===0){
        const matched=portions.length>0&&portions.every(p=>p.total===p.target*p.count);
        if(matched&&q&&!q.compare&&ids.length===2&&setState==='no confirmed change'&&!output.deloadSuggested){
          return [read('food',0).text,'Reported stress of '+a.stressScore+' out of 5 held your sets steady. Matching the food target did not override it.'];
        }
        if(setState==='no confirmed change')add('The recorded reason for holding sets was stress.'+(matched?' Matching the food target did not override it.':''));
      }
      if(ids.includes('status')&&mixed){
        add(read('status',0)?.text);
        if(!openingTopics){
          if(!ids.includes('calories'))add(read('calories',0)?.text);
          if(!ids.includes('sets'))add(read('sets',0)?.text);
        }
      }
      if(ids.includes('result')&&intervention?.kind==='calorie_target'&&comparable)add(read('trend',0)?.text);
    }

    if(!past&&ids.includes('result')&&comparable&&assessment.outcome==='improved'&&gap(earlier.rate)>gap(a.rate)){
      add('The gap closed by '+round(gap(earlier.rate)-gap(a.rate))+' percentage points.');
    }
    if(!past&&ids.includes('status')&&mixed&&['accepted','pending'].includes(calState)&&['pending','accepted'].includes(setState)){
      // Keep each choice, its own receipt, and its own reason in one citable fact.
      const cal=read('calories',0)?.text;
      const training=read('sets',0)?.text;
      if(cal&&training){
        const intake=ids.includes('food')?read('food',0)?.text||'The diary does not establish whether you met your target.':null;
        const kcalDelta=facts.find(f=>f.startsWith('Pending daily calorie target:'));
        const moved=facts.find(f=>f.startsWith('Proposed sets:'));
        // A question about the two decisions needs the totals and the two reasons.
        // Keep individual allocations available for questions about specific areas.
        const allocation=sets?.allocation;
        const compact=totalsOnly(q);
        const setFact=compact?'Proposed weekly sets across the areas shown: '+sum(allocation,'before')+' → '+sum(allocation,'after')+
          '. Training and recovery support the increase. The whole set change is waiting for your decision.':[training,moved].filter(Boolean).join(' ');
        const assessmentFacts=[
          ['Food target • '+calState+'.',intake,cal,kcalDelta].filter(Boolean).join(' '),
          'Sets • '+setState+'. '+setFact
        ];
        if(ids.every(id=>['food','calories','sets','status'].includes(id))&&assessmentFacts.every(t=>t.length<=900))
          return assessmentFacts;
      }
    }
    return facts;
  }
  function answer(q){
    const entry=localAnswer(q);
    // Offer a complementary question only when this review can actually answer it.
    const followUps=[];
    if(!hidden&&entry.context&&q.ids?.length&&!q.offset&&!(q.count>1)&&!q.compare&&output.hasEnoughData){
      const offer=(title,id)=>{
        const next={title,ids:[id],text:title.toLowerCase(),count:1,offset:0};
        if(!q.ids.includes(id)&&read(id,0,next)&&!suggestions.some(s=>s.title===title))followUps.push(next);
      };
      if(calState==='pending'&&setState==='pending'&&preview?.newKcal&&sets?.allocation?.length&&!scheduled&&!output.deloadSuggested){
        if(q.ids.some(id=>['choice','foodOnly','plan'].includes(id)))offer('What if I accept only the sets?','setsOnly');
        if(q.ids.some(id=>['setsOnly','choice','foodOnly'].includes(id)))offer('What if I leave both alone?','plan');
      }
      if(q.ids.includes('calories')&&mismatch&&f?.days.some(d=>!d.full)&&!q.ids.includes('coverage'))
        offer('Which days were missing or partial?','coverage');
      if(q.ids.includes('food')&&available(1)&&f?.days?.length===7){
        const title='How did my protein compare with last week?';
        const query=interpret(title);
        if(localAnswer(query).comparison)followUps.push({...query,title});
      }
    }
    const proof=evidence(entry,q);
    // Keep both decision states on screen even if the optional wording is rejected.
    if(proof&&!hidden&&!q.offset&&!q.compare&&!(q.count>1)&&q.ids?.includes('status')&&
       q.ids.every(id=>['status','sets','food','calories'].includes(id))&&
       calState==='accepted'&&totalsOnly(q)&&
       !['deload','dietBreak','dietBreakReturn'].some(k=>state(output,k,0)!=='no confirmed change')){
      const accepted=output.appliedAdjustments.calories;
      const prior=accepted.before?.targetKcal||a.target?.targetKcal;
      const next=accepted.newKcal;
      if(prior&&next&&(!live?.targetKcal||next===live.targetKcal)){
        const before=sum(sets.allocation,'before'),after=sum(sets.allocation,'after');
        const sections=[];
        if(q.ids.includes('food'))sections.push(read('food',0)?.text||'The diary does not establish whether you met your target.');
        if(/why|how come/.test(q.text||'')&&line(accepted.decisionNote))sections.push('Reason for the calorie change • '+line(accepted.decisionNote));
        sections.push('Your training and recovery support the extra sets. You still need to decide whether to accept them.');
        const cards=[['Daily target · accepted',energy(prior)+' → '+energy(next)],
          ['Weekly sets · pending',before+' → '+after]];
        if(!suggestions.some(s=>s.ids.includes('sets')))followUps.unshift({title:'Where would the extra sets go?',ids:['sets'],text:'where would the extra sets go?'});
        // These rows belong to the saved decision. They stay on screen when
        // the explanation changes and are not added to the provider request.
        const reviewFacts=[...cards];
        if(q.ids.includes('food')){
          const targetPeriods=periods(f);
          if(targetPeriods.length===1&&targetPeriods[0].target===prior&&targetPeriods[0].total===prior*7)
            reviewFacts.unshift(['7 full days · on target',energy(prior)+' a day on average']);
        }
        if(/trend/i.test(accepted.decisionNote||'')&&[a.rate,a.goal].every(Number.isFinite))
          reviewFacts.push(['Weekly body mass trend',round(a.rate)+'% against a goal of '+round(a.goal)+'%']);
        return {...entry,sections,highlights:cards,reviewFacts,followUps,evidence:proof,
          details:[...new Set([...entry.details,...read('calories',0).details,...read('sets',0).details])]};
      }
    }
    return {...entry,followUps,evidence:proof};
  }
  if(opening){
    opening.evidence=evidence(opening,null,sources);
    // Give the exact figures once, keeping the status and its explanation side by side.
    if(opening.sections&&highlights.length===2)
      opening.sections=opening.sections.map(t=>t.replace(/^(Food target|Sets) • [a-z]+ \([^)]+\)\.\s*/,'')).filter(Boolean);
    if(pendingIncrease&&opening.sections&&sources.includes('status')&&sources.includes('sets')){
      // Retain the saved evidence. Give the proposed split in plain language on screen.
      const extra=sum(sets.allocation,'after')-sum(sets.allocation,'before');
      opening.sections=opening.sections.map(t=>t===a.trainingNote&&/^Neither your training nor your recovery points to holding back/.test(t)
        ?'Your training and recovery support adding '+extra+(extra===1?' set':' sets')+' next week. You can decide on this separately.':t);
    }
    if(sources[0]==='coverage'&&sources.includes('calories')&&Number.isFinite(output.ffmFloorContext?.floorKcal)){
      opening.sections=['The coach included partial logs in its safety check. That brought the average to or below '+energy(output.ffmFloorContext.floorKcal)+', so it kept your target unchanged.'];
    }
    if(sources[0]==='sets'&&highlights.length===2)
      opening.sections=['The scheduled increase goes ahead unless you accept the pause for next week.'];
  }
  return {label:hidden?'Selected review':label(0),answer,suggestions,opening};
}
