import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import Type from './Type';
import useTheme from '../hooks/useTheme';
import { formatEnergy } from '../lib/format';
import { reviewFlags as flags } from '../lib/review/flags';
import { buildReview, interpret } from '../lib/review/answers';
import { screenTopic } from '../lib/askCoach/screenTopic';
import { renderComposition, validSubjects } from '../../supabase/functions/coach-question/composition.js';
import { compose, eligible, understand } from '../lib/review/interpret';
import { askForCoachWords, subscribeCoachWords } from '../lib/askCoach/consent';

function Action({label,onPress,disabled=false}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={{minHeight:44,justifyContent:'center',opacity:disabled?0.5:1}}>
    <Type role="body">{label}</Type>
  </Pressable>;
}

function Reply({entry,ask,owner,hidden}) {
  const [alternative,setAlternative]=useState(null);
  const [show,setShow]=useState(false);
  const [working,setWorking]=useState(false);
  const [failed,setFailed]=useState(false);
  const version=useRef(0);
  const subjects=entry.parts?.map(p=>p.id);
  const enabled=flags.compose&&!hidden&&validSubjects(subjects);
  useEffect(()=>{
    const unsubscribe=subscribeCoachWords(next=>{
      if(next.off||!next.answered) {
        version.current++;
        setWorking(false);
        setAlternative(null);
        setShow(false);
      }
    });
    return ()=>{version.current++;unsubscribe();};
  },[owner,hidden,entry.text]);

  async function explain() {
    if(!enabled||working)return;
    const ticket=++version.current;
    const current=()=>ticket===version.current;
    setWorking(true);
    setFailed(false);
    try {
      if(!await eligible(owner)||!current()||!await askForCoachWords()||!current())return;
      const ok=await new Promise(resolve=>Alert.alert('Try AI wording?',
        'The service will see these labels. They may reveal what happened in your review. Your figures, question, diary and notes stay on your phone for this step. You can disable AI in Coach’s words.\n\n'+subjects.join(', '),
        [{text:'Cancel',style:'cancel',onPress:()=>resolve(false)},{text:'Send labels',onPress:()=>resolve(true)}]));
      if(!ok||!current())return;
      const lines=await compose(owner,subjects,current);
      if(!current())return;
      const text=renderComposition(entry.parts,lines);
      if(!text||text.replace(/\s+/g,' ')===entry.text.replace(/\s+/g,' '))setFailed(true);
      else {setAlternative(text);setShow(true);}
    }catch {if(current())setFailed(true);}
    finally {if(current())setWorking(false);}
  }

  const [open,setOpen]=useState(false);
  return <View style={{gap:6}}>
    {entry.question ? <Type role="sub">{entry.question}</Type> : null}
    <Type role="body">{enabled&&show&&alternative?alternative:entry.text}</Type>
    {enabled ? alternative ?
      <Action label={show?'Show original':'Show AI wording'} onPress={()=>setShow(!show)}/> :
      <Action label={working?'Checking wording…':'Try AI wording'} disabled={working} onPress={explain}/> : null}
    {enabled&&failed ? <Type role="sub">No verified alternative is available. You’re seeing the original answer.</Type>:null}
    {entry.choices?.map(id=><Action key={id} label={id} onPress={()=>ask(id)}/>)}
    {entry.details?.length ? <Action label={open?'Hide the figures':'Show the figures'} onPress={()=>setOpen(!open)}/> : null}
    {open ? entry.details.map((line,i)=><Type key={i} role="sub">{line}</Type>) : null}
  </View>;
}

function confirmInterpret(question,send) {
  Alert.alert('Use AI for this question?', 'Only the text below goes to the language service to identify what you mean. Keep names and private details out. Diary entries, saved notes and your plan stay here. You can turn this off in Coach’s words.\n\n'+question,[
    {text:'Cancel',style:'cancel'}, {text:'Send this question',onPress:send}
  ]);
}

function Conversation({model,owner,hidden,navigation}) {
  const [value,setValue]=useState('');
  const [thread,setThread]=useState([]);
  const [allowed,setAllowed]=useState(false);
  const [busy,setBusy]=useState(false);

  const context=useRef({});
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
  async function ask(question,plan,ai=false) {
    if(!question || busy || !mounted.current)return;
    const ticket=++version.current;
    setBusy(true);
    try {
      if(!await eligible(owner)){setAllowed(false);return;}
      let query=plan||interpret(question,context.current);
      if(!plan && screenTopic(question.replace(/\bbody weight trend\b/gi,'trend'),{question:true,weekly:true})){
        query={stop:'I can explain food, recovery and training decisions from your check-in. I can’t assess that request.'};
      }
      if(ai && !hidden && !query.stop && !query.clarify && ticket===version.current) {

        const interpreted=await understand(owner,question,()=>ticket===version.current&&mounted.current).catch(()=>null);
        if(interpreted) {
          // A model may add a missing subject but must never displace an explicit date or a local follow-up.
          const relative=/before|previous|last|ago|this week|that|did it/i.test(question);
          const ids=[...new Set([...(query.ids||[]),...interpreted.ids])];
          query={...interpreted,...(relative?query:{}),text:question.toLowerCase(),ids};
        }
        else if(!query.ids?.length)query={stop:'AI is unavailable for this question. Your saved review and direct answers are still available.'};
      }
      const reply=model.answer(query);
      if(!await eligible(owner)){setAllowed(false);return;}
      if(ticket!==version.current)return;
      context.current=reply.context||context.current;
      setThread(items=>[...items,{...reply,question:hidden?'':question}]);
      setValue('');
    }catch { if(ticket===version.current)setAllowed(false); }
    finally { if(ticket===version.current)setBusy(false); }
  }
  async function chooseAi(){
    const text=value.trim();
    if(!await eligible(owner)||!mounted.current)return;
    if (!await askForCoachWords()) {
      Alert.alert('AI is off','You can still ask on this phone.');
      return;
    }
    if(!await eligible(owner)||!mounted.current)return;
    const current=version.current;
    confirmInterpret(text,()=>{if(current===version.current)ask(text,null,true);});
  }
  return <View style={{gap:8}}>
    {flags.summary && model.opening ? <Reply entry={model.opening} ask={ask} owner={owner} hidden={hidden}/> : null}
    {flags.typed || (flags.suggestions && model.suggestions.length>0) ? <>
      <Type role="body">Ask your coach</Type>
      <Type role="sub">{model.label}</Type>
      {flags.suggestions ? model.suggestions.map(q=><Action key={q.title} label={q.title} disabled={busy} onPress={()=>ask(q.title,q)}/>) : null}
      {thread.map((entry,i)=><Reply key={i} entry={entry} ask={ask} owner={owner} hidden={hidden}/>)}
      {flags.typed ? <>
        <TextInput accessibilityLabel="Your check-in question" multiline maxLength={300}
          placeholder="Ask about this review" placeholderTextColor={t.colors.textPrimary}
          style={{color:t.colors.textPrimary,borderColor:t.colors.textPrimary,borderWidth:1,borderRadius:10,padding:12,minHeight:48}}
          value={value} onChangeText={setValue} editable={!busy}/>
        <Action label={busy?'Checking…':'Ask on this phone'} disabled={busy||!value.trim()} onPress={()=>ask(value.trim())}/>
        {flags.interpret&&!hidden&&value.trim() ? <Action label="Try AI interpretation" disabled={busy} onPress={chooseAi}/> : null}
      </> : null}
      {thread.length && navigation && !hidden ? <View>
        <Action label="Open food diary" onPress={()=>navigation.navigate('DiaryTab',{screen:'Diary'})}/>
        <Action label="View current nutrition targets" onPress={()=>navigation.navigate('NutritionTargets')}/>
      </View> : null}
      {thread.length ? <Action label="Clear conversation" onPress={()=>{version.current++;setBusy(false);setThread([]);setValue('');context.current={};}}/> : null}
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
