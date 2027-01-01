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

export async function understand(owner, question) {
  if (!reviewFlags.interpret || !reviewFlags.typed || holdsContact(question)
      || screenTopic(question,{question:true,weekly:true}) || await isOffline()
      || !(await coachWordsAllowed()) || !(await hasLiveSession()) || !(await eligible(owner))
      || storeNow().healthConsent!==true) return null;
  const client=getSupabaseClient();
  if(!client || (await client.auth.getUser()).data?.user?.id!==owner || !(await eligible(owner))) return null;
  const {status,body}=await call(client,{v:WIRE_VERSION,mode:'weekly-interpret',surface:'coach',question});
  const plan=body?.plan;
  if(status!==200 || body.v!==WIRE_VERSION || !plan || !(await coachWordsAllowed()) ||
     !['selected','previous','before','four','compare'].includes(plan.period) ||
     !Array.isArray(plan.ids) || !plan.ids.length || plan.ids.length>topics.length ||
     new Set(plan.ids).size!==plan.ids.length || !plan.ids.every(id=>topics.includes(id)))return null;
  return {ids:plan.ids,count:plan.period==='four'?4:1,compare:plan.period==='compare',
    offset:plan.period==='previous'?1:plan.period==='before'?2:0};
}
