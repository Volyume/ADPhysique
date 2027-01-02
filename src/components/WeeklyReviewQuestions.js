import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import Type from './Type';
import useTheme from '../hooks/useTheme';
import { formatEnergy } from '../lib/format';
import { reviewFlags as flags } from '../lib/review/flags';
import { buildReview, interpret } from '../lib/review/answers';
import { screenTopic } from '../lib/askCoach/screenTopic';
import { assess, canAssess, eligible, understand } from '../lib/review/interpret';
import { askForCoachWords, subscribeCoachWords } from '../lib/askCoach/consent';

function Action({label,onPress,disabled=false,kind='link'}) {
  const {colors:c}=useTheme();
  const primary=kind==='primary', row=kind==='row';
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}}
    disabled={disabled} onPress={onPress}
    style={{minHeight:44,justifyContent:'center',opacity:disabled?0.55:1,
      backgroundColor:primary?c.primary:row?c.surface2:'transparent',paddingHorizontal:row?14:primary?16:0,
      paddingVertical:9,borderRadius:12,alignItems:primary?'center':'stretch'}}>
    <Type role={primary?'button':'action'} tone={primary?'onInk':'ink'} style={kind==='link'?{textDecorationLine:'underline'}:undefined}>{label}</Type>
  </Pressable>;
}

function Reply({entry,ask,owner,hidden}) {
  const [alternative,setAlternative]=useState(null);
  const [show,setShow]=useState(false);
  const [preview,setPreview]=useState(Boolean(entry.previewExplanation));
  const [working,setWorking]=useState(false);
  const [failed,setFailed]=useState(false);
  const version=useRef(0);
  const {colors:c}=useTheme();
  const input={task:entry.question?'answer':'opening',question:entry.question||'What matters most in this weekly check-in and why?',facts:entry.evidence};
  const enabled=!hidden&&canAssess(input);
  const signature=JSON.stringify(input);
  useEffect(()=>{
    const unsubscribe=subscribeCoachWords(next=>{
      if(next.off||!next.answered) {
        version.current++;
        setWorking(false);
        setPreview(false);
        setAlternative(null);
        setShow(false);
      }
    });
    return ()=>{version.current++;unsubscribe();};
  },[owner,hidden,signature]);

  async function explain() {
    if(!enabled||working)return;
    const ticket=++version.current;
    const current=()=>ticket===version.current;
    setWorking(true);
    setFailed(false);
    try {
      if(!await eligible(owner)||!current())return;
      if(!await askForCoachWords()){
        if(current())Alert.alert('Coach’s words are off','You can still read your check-in and ask questions on this phone.');
        return;
      }
      if(!current())return;
      setPreview(false);
      const paragraphs=await assess(owner,input,current);
      if(!current())return;
      if(!paragraphs||paragraphs.map(p=>p.text).join(' ')===entry.text.replace(/\s+/g,' '))setFailed(true);
      else {setAlternative({paragraphs,signature});setShow(true);}
    }catch {if(current())setFailed(true);}
    finally {if(current())setWorking(false);}
  }

  const [open,setOpen]=useState(false);
  const ready=enabled&&alternative?.signature===signature;
  const active=ready&&show;
  const proof=active?alternative.paragraphs.flatMap(p=>p.ids).filter((id,i,all)=>all.indexOf(id)===i)
    .map(id=>'['+id+'] '+input.facts[id-1]):entry.details;
  return <View style={{gap:9,padding:16,borderRadius:18,backgroundColor:c.surface}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <View style={{height:14,width:4,borderRadius:2,backgroundColor:c.marker}}/>
      <Type role="labelStrong" style={{flexShrink:1}}>{entry.question||entry.headline||'Your week in context'}</Type>
    </View>
    {(active?entry.reviewFacts:entry.highlights)?.map(([title,value])=><View key={title} style={{padding:12,borderRadius:12,backgroundColor:c.surface2,gap:3}}>
      <Type role="sub" tone="muted">{title}</Type>
      <Type role="labelStrong">{value}</Type>
    </View>)}
    {active?alternative.paragraphs.map((p,i)=><Type key={i} role="body">{p.text+(/[.!?]$/.test(p.text)?'':'.')+(open?' '+p.ids.map(id=>'['+id+']').join(' '):'')}</Type>):
      (entry.sections||[entry.text]).map((line,i)=><Type key={i} role="body">{line}</Type>)}
    <View style={{flexDirection:'row',flexWrap:'wrap',columnGap:18}}>
      {proof?.length?<Action label={open?'Hide details':active?'What this is based on':'Show the figures'} onPress={()=>setOpen(!open)}/>:null}
      {enabled ? ready ?
        <Action label={active?'Hide explanation':'Show explanation'} onPress={()=>{setOpen(false);setShow(!show);}}/> :
        <Action label={working?'Checking…':entry.question?'Explain this answer':'Explain my week'} disabled={working||preview} onPress={()=>{setOpen(false);setPreview(true);}}/> : null}
    </View>
    {enabled&&preview&&!ready?<View style={{gap:8}}>
      <Type role="labelStrong">Share these details for an explanation?</Type>
      <Type role="sub" tone="muted">Only the question and details below go to Cloudflare’s language model. Your plan stays as it is.</Type>
      <Type role="body">{input.question}</Type>
      {input.facts.map((fact,i)=><Type key={i} role="sub">{fact}</Type>)}
      <Action kind="primary" label="Send and explain" onPress={explain} disabled={working}/>
      <Action label="Cancel" onPress={()=>{version.current++;setPreview(false);setWorking(false);}}/>
    </View>:null}
    {enabled&&failed&&!preview ? <Type role="sub" tone="muted">I couldn’t verify any more detail from this check-in.</Type>:null}
    {entry.choices?.map(id=><Action kind="row" key={id} label={id} onPress={()=>ask(id)}/>)}
    {open ? proof?.map((line,i)=><Type key={i} role="sub">{line}</Type>) : null}
  </View>;
}

function confirmInterpret(question,send) {
  Alert.alert('Send this question for help?', 'Only the text below goes to Cloudflare’s language model to identify what you mean. Keep names and private details out. Diary entries, saved notes and your plan stay here. You can turn this off in Coach’s words.\n\n'+question,[
    {text:'Cancel',style:'cancel'}, {text:'Send this question',onPress:send}
  ]);
}

function reviewDates(value){
  const match=/^(\d{4})-(\d{2})-(\d{2}) to (\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if(!match)return value;
  const [,y,m,d,year,month,day]=match;
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return Number(d)+(m===month&&y===year?'':' '+months[Number(m)-1])+(y===year?'':' '+y)+' – '+Number(day)+' '+months[Number(month)-1]+' '+year;
}

function Conversation({model,owner,hidden,navigation}) {
  const [value,setValue]=useState('');
  const [thread,setThread]=useState([]);
  const [allowed,setAllowed]=useState(false);
  const [busy,setBusy]=useState(false);

  const context=useRef({});
  const draft=useRef(0);
  const version=useRef(0);
  const mounted=useRef(false);
  const t=useTheme();
  useEffect(()=>{
    mounted.current=true;
    const ticket=++version.current;
    eligible(owner).then(ok=>{if(ticket===version.current)setAllowed(ok);}).catch(()=>{});
    const unsubscribe=subscribeCoachWords(()=>{version.current++;setBusy(false);});
    return ()=>{mounted.current=false;version.current++;unsubscribe();};
  },[owner]);
  if(!allowed)return null;
  async function ask(question,plan,interpretOnline=false) {
    if(!question || busy || !mounted.current)return;
    draft.current++;
    const ticket=++version.current;
    setBusy(true);
    try {
      if(!await eligible(owner)){setAllowed(false);return;}
      let query=plan||interpret(question,context.current);
      if(!plan && screenTopic(question.replace(/\bbody weight trend\b/gi,'trend'),{question:true,weekly:true})){
        query={stop:'I can explain food, recovery and training decisions from your check-in. I can’t assess that request.'};
      }
      if(interpretOnline && !hidden && !query.stop && !query.clarify && ticket===version.current) {
        const interpreted=await understand(owner,question,()=>ticket===version.current&&mounted.current).catch(()=>null);
        if(interpreted) {
          // A model may add a missing subject but must never displace an explicit date or a local follow-up.
          const relative=/compar|before|previous|last|ago|this week|that|did it/i.test(question);
          const ids=[...new Set([...(query.ids||[]),...interpreted.ids])];
          query={...interpreted,...(relative?query:{}),text:question.toLowerCase(),ids};
        }
        else if(!query.ids?.length)query={stop:'I couldn’t match that to your check-in. Try asking about your food, training or recovery.'};
      }
      const reply=model.answer(query);
      if(!await eligible(owner)){setAllowed(false);return;}
      if(ticket!==version.current)return;
      context.current=reply.context||context.current;
      const canPreview=!hidden&&canAssess({question,task:'answer',facts:reply.evidence});
      setThread(items=>[...items,{...reply,previewExplanation:canPreview&&interpretOnline,question:hidden?'':question}]);
      setValue('');
    }catch {
      if(ticket===version.current&&await eligible(owner).catch(()=>false))setThread(items=>[...items,{text:'I couldn’t verify that answer. Your review is still available.',details:[]}]);
    }
    finally { if(ticket===version.current)setBusy(false); }
  }
  async function submitQuestion(){
    const text=value.trim();
    if(!text||busy||!mounted.current)return;
    const local=interpret(text,context.current);
    // Keep recognised and sensitive questions on the phone. Ask before sending
    // unfamiliar wording for interpretation, then preview any facts separately.
    if(hidden||!flags.compose||!flags.interpret||local.stop||local.clarify||local.ids?.length||
       screenTopic(text,{question:true,weekly:true}))return ask(text);
    const revision=++draft.current;
    const current=()=>revision===draft.current&&mounted.current;
    try {
      if(!await eligible(owner)||!current())return;
      const allowed=await askForCoachWords();
      if(!current())return;
      if(!allowed)return ask(text);
      if(!await eligible(owner)||!current())return;
      const ticket=version.current;
      confirmInterpret(text,()=>{if(current()&&ticket===version.current)ask(text,null,true);});
    }catch {
      if(current())return ask(text);
    }
  }
  return <View style={{gap:10}}>
    {flags.summary && model.opening ? <Reply entry={model.opening} ask={ask} owner={owner} hidden={hidden}/> : null}
    {flags.typed || (flags.suggestions && model.suggestions.length>0) ? <>
      <Type role="labelStrong">Ask your coach</Type>
      <Type role="sub" tone="muted">{reviewDates(model.label)}</Type>
      {flags.suggestions ? model.suggestions.map(q=><Action kind="row" key={q.title} label={q.title} disabled={busy} onPress={()=>ask(q.title,q)}/>) : null}
      {thread.map((entry,i)=><Reply key={i} entry={entry} ask={ask} owner={owner} hidden={hidden}/>)}
      {flags.suggestions&&!hidden&&thread.length>0 ? thread[thread.length-1].followUps?.map(q=>
        <Action key={q.title} kind="row" label={q.title} disabled={busy} onPress={()=>ask(q.title,q)}/>) : null}
      {flags.typed ? <>
        <TextInput accessibilityLabel="Your check-in question" multiline maxLength={300}
          placeholder="Ask about this review" placeholderTextColor={t.colors.textMuted}
          style={{color:t.colors.textPrimary,fontSize:16,borderColor:t.colors.border,borderWidth:1,borderRadius:10,padding:12,minHeight:48}}
          value={value} onChangeText={text=>{draft.current++;setValue(text);}} editable={!busy}/>
        <Action kind="primary" label={busy?'Checking…':'Ask'} disabled={busy||!value.trim()} onPress={submitQuestion}/>
      </> : null}
      {thread.length>0 && navigation && !hidden && thread[thread.length-1].context?.ids?.some(id=>['food','calories','protein','fat','carbs','coverage','targets'].includes(id)) ? <View>
        <Action label="Open food diary" onPress={()=>navigation.navigate('DiaryTab',{screen:'Diary'})}/>
        <Action label="View current nutrition targets" onPress={()=>navigation.navigate('NutritionTargets')}/>
      </View> : null}
      {thread.length ? <Action label="Clear conversation" onPress={()=>{draft.current++;version.current++;setBusy(false);setThread([]);setValue('');context.current={};}}/> : null}
    </> : null}
  </View>;
}

export default function WeeklyReviewQuestions(props) {
  try {
    const model=buildReview({...props,energy:n=>formatEnergy(n,props.energyUnit,{withUnit:true})});
    if(!model)return null;
    const key=JSON.stringify([props.owner,props.hidden,props.output.reviewEvidence.revision,
      props.output.reviewEvidence.current.at,Object.values(props.output.appliedAdjustments||{}).map(x=>x?.appliedAt),
      Object.values(props.output.declinedAdjustments||{}).map(x=>x?.declinedAt),
      Object.values(props.output.reviewUndo||{}).map(x=>x?.at),props.energyUnit,props.offered,
      props.sets,props.preview?.newKcal,props.preview?.macros,props.live?.targetKcal,props.scheduled,props.assessment?.outcome,model.opening?.text]);
    return <Conversation key={key} navigation={props.navigation} model={model} owner={props.owner} hidden={props.hidden}/>;
  } catch {return null;}
}
