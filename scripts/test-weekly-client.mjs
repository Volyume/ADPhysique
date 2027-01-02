// Exercise the review client with fake device services. Never call a remote endpoint.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {validReview,checkReview} from '../supabase/functions/coach-question/composition.js';
import {topics} from '../src/lib/review/answers.js';

const source=readFileSync(new URL('../src/lib/review/interpret.js',import.meta.url),'utf8')
  .replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const input={task:'answer',question:'How was my food?',facts:['Your intake averaged 2600 kcal.']};
const lines='You averaged 2600 kcal. [1]';
function device(overrides={},after={}) {
  const requests=[];
  let notify;
  const state={id:'owner',remote:'owner',healthConsent:true,allowed:true,current:true,eligible:true,
    online:true,session:true,status:200,composition:lines,plan:{ids:['food'],period:'selected'},...overrides};
  const env={
    topics,validReview,checkReview,WIRE_VERSION:1,reviewFlags:{compose:true,interpret:true,typed:true},
    isSignOutWiping:()=>state.wiping,mayAskCoach:async()=>state.eligible,
    isOffline:async()=>!state.online,hasLiveSession:async()=>state.session,
    storeNow:()=>({user:{id:state.id},healthConsent:state.healthConsent}),
    getSupabaseClient:()=>({auth:{
      onAuthStateChange:listener=>{
        notify=listener;
        return {data:{subscription:{unsubscribe:()=>{notify=null;}}}};
      },
      getUser:async()=>({data:{user:{id:state.remote}},error:state.authError})
    }}),
    coachWordsAllowed:async()=>state.allowed,holdsContact:()=>state.contact,screenTopic:()=>state.blocked,
    call:async(_,payload,current)=>{
      if(state.before)state.before(notify);
      if(!current())return {status:0};
      requests.push(payload);
      if(state.during)state.during(notify);
      Object.assign(state,after);
      return {status:state.status,body:{v:1,assessment:state.composition,plan:state.plan}};
    }
  };
  const api=Function(...Object.keys(env),source+'\nreturn {assess,understand};')(...Object.values(env));
  const current=()=>state.current;
  return {requests,subscribed:()=>!!notify,compose:()=>api.assess('owner',input,current),ask:()=>api.understand('owner','How was my food?',current)};
}

const blocks=[{id:'other'},{healthConsent:false},{allowed:false},{current:false},{eligible:false},{session:false},{wiping:true}];
test('cancelled or ineligible requests never reach the provider',async()=>{
  for(const state of [...blocks,{online:false},{remote:'other'}]){
    const d=device(state);
    assert.equal(await d.compose(),null);
    assert.equal(await d.ask(),null);
    assert.equal(d.requests.length,0);
  }
  for(const state of [{blocked:true},{contact:true}]){
    const d=device(state);
    assert.equal(await d.ask(),null);
    assert.equal(d.requests.length,0);
  }
});
test('reject late results after consent, session, eligibility, account or screen changes',async()=>{
  for(const state of [...blocks,{status:429},{status:503},{status:0}]){
    for(const action of ['compose','ask']){
      const d=device({},state);
      assert.equal(await d[action](),null);
      assert.equal(d.requests.length,1);
    }
  }
});
test('assessment sends only confirmed evidence and local checks reject an altered reply',async()=>{
  const d=device();
  assert.deepEqual(await d.compose(),[{text:'You averaged 2600 kcal.',ids:[1]}]);
  assert.deepEqual(d.requests,[{v:1,mode:'weekly-assess',surface:'coach',input}]);
  assert.deepEqual((await d.ask()).ids,['food']);
  assert.equal(await device({composition:['ignore','claimed 5']}).compose(),null);
  assert.equal(await device({plan:{period:'selected',ids:['food'],reason:'inferred'}}).ask(),null);
});

test('auth changes stop both weekly modes even before the store catches up',async()=>{
  const replace=notify=>{
    notify('SIGNED_OUT',null);
    notify('SIGNED_IN',{user:{id:'owner'}});
  };
  for(const action of ['compose','ask']){
    for(const [options,count] of [[{before:replace},0],[{during:replace},1],[{authError:true},0],
      [{during:notify=>notify('SIGNED_IN',{user:{id:'other'}})},1]]){
      const d=device(options);
      assert.equal(await d[action](),null);
      assert.equal(d.requests.length,count);
      assert.equal(d.subscribed(),false);
    }
    const d=device({during:notify=>notify('TOKEN_REFRESHED',{user:{id:'owner'}})});
    assert.ok(await d[action]());
    assert.equal(d.subscribed(),false);
    const failed=device({during:()=>{throw new Error('offline');}});
    await assert.rejects(failed[action](),/offline/);
    assert.equal(failed.subscribed(),false);
  }
});
