import {keepAmber} from './_vf.js';keepAmber({13:.4});
import {start,rackQ,slouch,lerp,kbell,rack,onArm,rackSquat,reachOut} from './_l_kb.js';
const kb=kbell();
start({primary:'quads',secondary:['glutes','abs'],first:'lower',cam:[22,5,30],cam2:[-28,6,20],setup:{cam:[22,5,30]},fault:{red:['hips','abs'],cam:[5,5,36]},update(r,m){const b=m.bad,q=1-m.set;rackSquat(r,(S,s)=>s>0?rack(S,s,rackQ(q)):reachOut(S,s,lerp(2,72,r)),{add:{...slouch(q),side:-24*b,roll:-7*b,x:.35*b}});onArm(kb,'L')}});
