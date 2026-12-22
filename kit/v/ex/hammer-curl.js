import {start,V,lerp,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk,stand,vSlouch} from './_e_arms.js';
const db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:['forearms'],cam:[20,5,30],cam2:[-30,5,14],setup:{cam:[20,5,30]},fault:{red:['wrists','forearms'],cam:[8,5,34]},update(r,m){const b=m.bad,q=1-m.set;
 pose({...vSlouch({pelvis:V(0,8.55,0),clav:{e:-1}},q),leg:stand(1.25),arm:(S,s)=>fk(S,s,{u:dir(s,2,.16),fa:dir(s,lerp(13,136,r),lerp(.2,.06,r)),g:90-86*b})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
