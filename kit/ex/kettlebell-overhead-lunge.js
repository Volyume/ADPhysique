import {start,kbell,press,onArm,lungeKB,relaxedOut} from './_l_kb.js';
const kb=kbell();
start({primary:'quads',secondary:['glutes','front_delts'],first:'lower',cam:[28,5,19],update(r){lungeKB(r,'fwd',{pitch:[0,4],clav:{L:{e:15},R:{e:-2}},arm:(S,s)=>s>0?press(S,s,1,{z:-.05}):relaxedOut(S,s,18)});onArm(kb,'L')}});
