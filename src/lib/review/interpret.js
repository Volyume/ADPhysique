import { validReview, checkReview } from '../../../supabase/functions/coach-question/composition.js';
import { call, isOffline, mayAskCoach, storeNow } from '../askCoach/client';
import { coachWordsAllowed } from '../askCoach/consent';
import { holdsContact } from '../askCoach/facts';
import { screenTopic } from '../askCoach/screenTopic';
import { WIRE_VERSION } from '../askCoach/limits';
import { isSignOutWiping } from '../sync/signOutGuard';
import { getSupabaseClient, hasLiveSession } from '../supabase';
import { topics } from './answers';
import { reviewFlags } from './flags';

export const eligible = async owner => (await mayAskCoach(owner)) &&
  !isSignOutWiping() && storeNow().user?.id === owner;

async function request(owner,payload,current) {
  if(!current() || await isOffline()
      || !(await coachWordsAllowed()) || !(await hasLiveSession()) || !(await eligible(owner))
      || storeNow().healthConsent!==true) return null;
  const client=getSupabaseClient();
  if(!client)return null;
  // The store can lag behind Supabase during sign-out or account replacement.
  // Once ownership changes, even a switch back must not revive the old response.
  let changed=false;
  const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'||session?.user?.id!==owner)changed=true;
  });
  const active=()=>!changed&&current()&&!isSignOutWiping()&&
    storeNow().user?.id===owner&&storeNow().healthConsent===true;
  try {
    const {data,error}=await client.auth.getUser();
    if(error||data?.user?.id!==owner||!(await eligible(owner))||!active())return null;
    const {status,body}=await call(client,{v:WIRE_VERSION,surface:'coach',...payload},active);
    if(status!==200||body?.v!==WIRE_VERSION||!active()||!(await coachWordsAllowed())||
       !(await hasLiveSession())||!(await eligible(owner))||!active())return null;
    return body;
  } finally {
    subscription.unsubscribe();
  }
}

export function canAssess(input){
  return reviewFlags.compose && validReview(input) && !holdsContact(input.question) &&
    !screenTopic(input.question,{question:true,weekly:true}) &&
    !input.facts.some(f=>screenTopic(f,{weekly:true})||holdsContact(f.replace(/\b\d{4}-\d{2}-\d{2}\b/g,'')));
}

export async function assess(owner,input,current) {
  if(!canAssess(input))return null;
  const body=await request(owner,{mode:'weekly-assess',input},current);
  const paragraphs=checkReview(input,body?.assessment);
  return paragraphs&&!paragraphs.some(p=>screenTopic(p.text,{weekly:true})||
    holdsContact(p.text.replace(/\b\d{4}-\d{2}-\d{2}\b/g,'')))?paragraphs:null;
}

export async function understand(owner, question, current) {
  if (!reviewFlags.interpret || !reviewFlags.typed || holdsContact(question)
      || screenTopic(question,{question:true,weekly:true}))return null;
  const body=await request(owner,{mode:'weekly-interpret',question},current);
  const plan=body?.plan;
  if(!plan || Object.keys(plan).sort().join(',')!=='ids,period' ||
     !['selected','previous','before','four','compare'].includes(plan.period) ||
     !Array.isArray(plan.ids) || !plan.ids.length || plan.ids.length>topics.length ||
     new Set(plan.ids).size!==plan.ids.length || !plan.ids.every(id=>topics.includes(id)))return null;
  return {ids:plan.ids,count:plan.period==='four'?4:1,compare:plan.period==='compare',
    offset:plan.period==='previous'?1:plan.period==='before'?2:0};
}
