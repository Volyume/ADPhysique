import {start,V,lerp,link,out,mir} from '../kit.js';
import {pose,dir,fk,stand,band,dhandle,vHinge} from './_e_arms.js';
const m0=band(),h=[1,-1].map(()=>dhandle(m0)),b=[1,-1].map(()=>link(.1,m0)),u=link(.1,m0);u.set(V(-1.85,.1,.45),V(1.85,.1,.45));
start({primary:'biceps',secondary:['forearms'],cam:[20,5,30],cam2:[-30,5,14],setup:{cam:[20,5,30]},fault:{red:['shoulders','front_delts'],cam:[32,5,13]},update(r,m){const e=m.bad,q=1-m.set;
 pose({...vHinge({pelvis:V(0,8.55,0),clav:{e:-1+4*e}},q),leg:stand(1.15),arm:(S,s)=>fk(S,s,{u:dir(s,2+54*e,.13),fa:dir(s,lerp(12,136,r)+20*e,lerp(.14,.04,r)),g:90})});
 ['L','R'].forEach((k,i)=>{const s=i?-1:1,F=V(1.85*s,.1,.45);b[i].set(h[i].set(out[k].G,out[k].k,F),F)})}});
