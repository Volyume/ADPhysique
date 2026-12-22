import {keepAmber} from './_vf.js';keepAmber({13:.95});
import {sideWalk,dumbbell,along,out,V,lerp} from './_wJ.js';
import {fk,dir} from './_e_arms.js';
// one dumbbell carried close at the right side like a suitcase, free arm relaxed. mistake: the trunk leans over the load
const db=dumbbell({r:.76,w:.85,h:1.35});
sideWalk({secondary:['traps','forearms'],cam:[-17,5,31],cam2:[24,7,-26],setup:{cam:[-27,6,18]},fault:{red:['abs','lower_back'],cam:[-3,5,36]},bad:b=>({side:24*b,hx:-.28*b}),
 arm:(S,s,m,h)=>s<0?fk(S,s,{u:dir(s,-2+4*h,.15),fa:dir(s,7,.10),g:90}):fk(S,s,{u:dir(s,-2-20*h,.14+.1*m.bad),fa:dir(s,12,.10+.1*m.bad),g:85,curl:.45}),place:()=>along(db,out.R.G,out.R.k)});
