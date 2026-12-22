import {keepAmber} from './_vf.js';keepAmber({13:.95});
import {sideWalk,dumbbell,along,out,V,lerp} from './_wJ.js';
import {fk,dir} from './_e_arms.js';
// heavy dumbbell in the left hand, right arm out a little for balance. mistake: the trunk tips towards the load
const db=dumbbell({r:.95,w:.95,h:1.35});
sideWalk({secondary:['traps','forearms'],cam:[9,5,34],cam2:[-20,7,-29],setup:{cam:[25,6,20]},fault:{red:['abs','lower_back'],cam:[4,5,36]},bad:b=>({side:-24*b,hx:.28*b,re:6*b}),
 arm:(S,s,m,h)=>s>0?fk(S,s,{u:dir(s,-2+4*h,.17),fa:dir(s,7,.13),g:90}):fk(S,s,{u:dir(s,-3-20*h,.30+.12*m.bad),fa:dir(s,14,.34+.2*m.bad),g:85,curl:.4}),place:()=>along(db,out.L.G,out.L.k)});
