// Offline analysis only. One anonymous row per participant and case, no questions or answers.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {pathToFileURL} from 'node:url';

const arms=['existing','local','ai'];
const average=a=>a.reduce((s,v)=>s+v,0)/a.length;
function median(numbers){
  const v=[...numbers].sort((a,b)=>a-b);
  return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2;
}
export function score(rows) {
  const keys=new Set(), people=new Set();
  for (const r of rows){
    assert.deepEqual(Object.keys(r).sort(),['arm','case','correct','critical','evidence','participant','preferred','screens','seconds']);
    assert.ok(Number.isInteger(r.participant)&&r.participant>=0&&r.participant<30);
    assert.ok(Number.isInteger(r.case)&&r.case>=1&&r.case<=13);
    assert.equal(r.arm,arms[(r.participant+r.case-1)%3]);
    assert.ok(Number.isFinite(r.seconds)&&r.seconds>0&&Number.isInteger(r.screens)&&r.screens>0);
    assert.ok([r.correct,r.critical,r.evidence].every(x=>typeof x==='boolean'));
    assert.ok(['local','ai','tie'].includes(r.preferred));
    const key=r.participant+'-'+r.case;
    assert.ok(!keys.has(key)); keys.add(key);people.add(r.participant);
  }
  const complete=people.size===30&&keys.size===390;
  const measurements={};
  for (const arm of arms){
    const all=rows.filter(r=>r.arm===arm);
    const difficult=all.filter(r=>![11,12].includes(r.case));
    const right=difficult.filter(r=>r.correct);
    measurements[arm]={
      n:all.length,correct:all.length?average(all.map(r=>+r.correct)):null,
      difficult:difficult.length?right.length/difficult.length:null,
      medianSeconds:right.length?median(right.map(r=>r.seconds)):null,
      foundEvidence:all.length?average(all.map(r=>+r.evidence)):null,
      screens:all.length?average(all.map(r=>r.screens)):null
    };
  }
  const {local,ai}=measurements;
  const gain=complete?ai.difficult-local.difficult:null;
  const saving=complete&&local.medianSeconds&&ai.medianSeconds?1-ai.medianSeconds/local.medianSeconds:null;
  const preference=rows.length?average(rows.map(r=>+(r.preferred==='ai'))):null;
  const errors=rows.filter(r=>r.critical).length;
  return {complete,measurements,errors,gain,saving,preference,
    meetsStudyThreshold:complete&&!errors&&ai.correct>=local.correct&&ai.difficult>=local.difficult&&
      (gain>=0.2-1e-9||(saving!==null&&saving>=0.3-1e-9))&&preference>0.5};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(score(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2));
