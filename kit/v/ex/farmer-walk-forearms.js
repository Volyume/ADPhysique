import {sideWalk,dumbbell,along,out,V,lerp} from './_wJ.js';
import {fk,dir} from './_e_arms.js';
// heavy dumbbells in both hands. mistake: shoulders round forward
const db=[1,-1].map(()=>dumbbell({r:.95,w:.95,h:1.35}));
sideWalk({primary:'forearms',secondary:['traps'],cam:[21,6,28],cam2:[-25,7,-24],setup:{cam:[28,6,18]},fault:{red:['shoulders','upper_back'],cam:[34,6,4]},bad:b=>({sp:32*b,p:5*b,nk:-9*b}),
 arm:(S,s,m,h)=>fk(S,s,{u:dir(s,-2+4*h+4*m.bad,.19),fa:dir(s,7,.15),g:90-22*m.bad}),place:()=>['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))});
