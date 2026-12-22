import {redArm} from './_vf.js';redArm(1);
import {start,riseFault,rackQ,slouch,kbell,rack,onArm,lungeKB,relaxedOut} from './_l_kb.js';
const kb=kbell();
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],cam2:[-26,5,23],setup:{cam:[28,5,19]},fault:{red:['knees'],cam:[7,5,35],phase:riseFault(.72)},update(r,m){const b=m.bad,q=1-m.set;lungeKB(r,'back',{arm:(S,s)=>s>0?rack(S,s,rackQ(q)):relaxedOut(S,s),cave:.62*b,add:slouch(q)});onArm(kb,'L')}});
