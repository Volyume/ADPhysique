import {start,kbell,rack,onArm,lungeKB,relaxedOut} from './_l_kb.js';
const kb=kbell();
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],update(r){lungeKB(r,'back',{arm:(S,s)=>s>0?rack(S,s):relaxedOut(S,s)});onArm(kb,'L')}});
