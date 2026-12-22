import {start,V,lerp,link,out} from '../kit.js';
import {pose,dir,fk,stand,band,dhandle,hang,vHinge} from './_e_arms.js';
const m0=band(),h=dhandle(m0),b=link(.1,m0),F=V(1.95,.1,.5);link(.1,m0).set(F,V(.3,.1,.5));link(.1,m0).set(V(.3,.1,.5),V(-.1,.1,1.5));
start({primary:'biceps',secondary:['forearms'],cam:[21,5,29],cam2:[-10,5,34],setup:{cam:[21,5,29]},fault:{red:['lower_back','upper_back'],cam:[35,5,-5]},update(r,m){const e=m.bad,q=1-m.set,P=vHinge({pelvis:V(0,8.55,0),clav:{e:-1}},q);if(e){P.pelvis=V(0,8.5,1.0*e);P.pitch=-15*e;P.spine=-12*e;P.neck=10*e}
 pose({...P,leg:stand(1.25),thumb:{R:.4},arm:(S,s)=>s<0?hang(S,s):fk(S,s,{u:dir(s,2-6*e,.12),fa:dir(s,lerp(12,136,r)-8*e,lerp(.2,.05,r)),g:lerp(14,4,r)})});
 b.set(h.set(out.L.G,out.L.k,F),F)}});
