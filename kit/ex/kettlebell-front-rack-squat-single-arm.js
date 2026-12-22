import {start,lerp,kbell,rack,onArm,rackSquat,reachOut} from './_l_kb.js';
const kb=kbell();
start({primary:'quads',secondary:['glutes','abs'],first:'lower',cam:[22,5,30],update(r){rackSquat(r,(S,s)=>s>0?rack(S,s):reachOut(S,s,lerp(2,72,r)));onArm(kb,'L')}});
