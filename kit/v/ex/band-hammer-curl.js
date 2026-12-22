import {start,V,lerp,link,out,mir} from '../kit.js';
import {pose,dir,fk,stand,band,dhandle} from './_e_arms.js';
const m=band(),h=[1,-1].map(()=>dhandle(m)),b=[1,-1].map(()=>link(.1,m)),u=link(.1,m);u.set(V(-1.85,.1,.45),V(1.85,.1,.45));
start({primary:'biceps',secondary:['forearms'],cam:[20,5,30],update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.15),arm:(S,s)=>fk(S,s,{u:dir(s,2,.13),fa:dir(s,lerp(12,136,r),lerp(.14,.04,r)),g:90})});
 ['L','R'].forEach((k,i)=>{const s=i?-1:1,F=V(1.85*s,.1,.45);b[i].set(h[i].set(out[k].G,out[k].k,F),F)})}});
