import {redArm} from './_vf.js';redArm(1);
import {start,V,kbell,press,onArm,lungeKB,relaxedOut} from './_l_kb.js';
const kb=kbell();
start({primary:'quads',secondary:['glutes','front_delts'],first:'lower',cam:[28,5,19],cam2:[-26,5,23],setup:{cam:[26,5,22]},fault:{red:['shoulders','lower_back'],cam:[34,5,2]},update(r,m){const b=m.bad,q=1-m.set;lungeKB(r,'fwd',{pitch:[0,4],add:{pitch:14*b,spine:16*b+8*q},clav:{L:{e:15*(1-q)},R:{e:-2}},arm:(S,s)=>s>0?(()=>{const P=press(S,s,1-q,{z:-.05});if(b>0){const d=P.G.clone().sub(S),l=d.length();P.G=S.clone().addScaledVector(d.normalize().lerp(V(.05,.70,.72),b).normalize(),l)}return P})():relaxedOut(S,s,18)});onArm(kb,'L')}});
