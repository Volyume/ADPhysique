import {start,V,lerp,link,out} from '../kit.js';
import {pose,dir,fk,stand,band,dhandle,hang} from './_e_arms.js';
const m=band(),h=dhandle(m),b=link(.1,m),F=V(1.95,.1,.5);link(.1,m).set(F,V(.3,.1,.5));link(.1,m).set(V(.3,.1,.5),V(-.1,.1,1.5));
start({primary:'biceps',secondary:['forearms'],cam:[21,5,29],update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.25),thumb:{R:.4},arm:(S,s)=>s<0?hang(S,s):fk(S,s,{u:dir(s,2,.12),fa:dir(s,lerp(12,136,r),lerp(.2,.05,r)),g:lerp(14,4,r)})});
 b.set(h.set(out.L.G,out.L.k,F),F)}});
