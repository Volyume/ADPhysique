import {score} from './score-weekly-review.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const rows=Array.from({length:390},(_,i)=>{
  const participant=Math.floor(i/13),n=i%13;
  const arm=['existing','local','ai'][(participant+n)%3];
  return {participant,case:n+1,arm,correct:true,critical:false,seconds:arm==='ai'?7:10,
    preferred:'ai',screens:1,evidence:true};
});
test('A synthetic pass requires complete paired coverage and no critical error',()=>{
  assert.equal(score(rows).meetsStudyThreshold,true);
  assert.equal(score(rows.slice(1)).meetsStudyThreshold,false);
  assert.equal(score(rows.map((r,i)=>({...r,critical:i===1}))).meetsStudyThreshold,false);
  assert.equal(score(rows.map(r=>({...r,seconds:10}))).meetsStudyThreshold,false);
  assert.equal(score(rows.map(r=>({...r,correct:r.arm!=='ai'}))).meetsStudyThreshold,false);
  assert.throws(()=>score([...rows,rows[0]]));
  assert.throws(()=>score([{...rows[0],question:'private'}]));
});
